const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");

const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const { createFakeDb } = require("./helpers/fakeDb");
const { notFound, errorHandler } = require("../middleware/errorHandler");

const db = createFakeDb();
let server, base;

before(async () => {
  db.install();
  const app = express(); // mirrors server.js wiring
  app.use(express.json());
  app.use("/api/products", require("../routes/productRoutes"));
  app.use("/api/vendors", require("../routes/vendorRoutes"));
  app.use("/api", notFound);
  app.use(errorHandler);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.uninstall(); });
beforeEach(() => db.reset());

const call = async (method, path, body, raw) => {
  const r = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: raw !== undefined ? raw : body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null };
};

const prod = (o = {}) => ({
  name: "Double Sided PE Foam Tape", sku: "mb-pe-10", category: "Foam",
  width: 10, thickness: 1, standardRollLength: 100, purchasePrice: 50, sellingPrice: 80, ...o,
});
const newId = () => String(new mongoose.Types.ObjectId());

describe("Products", () => {
  test("POST creates (201), uppercases/trims SKU, applies defaults", async () => {
    const r = await call("POST", "/products", prod({ sku: "  mb-pe-10 ", name: " Foam " }));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.sku, "MB-PE-10");
    assert.equal(r.body.data.name, "Foam");
    assert.equal(r.body.data.isActive, true);
    assert.equal(r.body.data.minimumStock, 0);
    assert.equal(db.dump(Product).length, 1);
  });

  test("POST duplicate SKU -> 409 (case-insensitive), nothing extra saved", async () => {
    await call("POST", "/products", prod());
    const r = await call("POST", "/products", prod({ sku: "MB-pe-10", name: "Other" }));
    assert.equal(r.status, 409);
    assert.match(r.body.message, /MB-PE-10.*already exists/);
    assert.equal(db.dump(Product).length, 1);
  });

  test("POST duplicate SKU from a race (unique index) -> 409 too", async () => {
    await db.seed(Product, prod({ sku: "RACE-1" }));
    // bypass the pre-check by making findOne miss once
    const orig = Product.findOne;
    Product.findOne = () => ({ lean: async () => null });
    const r = await call("POST", "/products", prod({ sku: "race-1" }));
    Product.findOne = orig;
    assert.equal(r.status, 409);
  });

  const bad = [
    ["missing name", { name: undefined }, /Product name is required/],
    ["blank name", { name: "   " }, /Product name cannot be empty/],
    ["missing sku", { sku: undefined }, /SKU is required/],
    ["bad sku chars", { sku: "A B$" }, /SKU may only contain/],
    ["missing category", { category: undefined }, /Category is required/],
    ["width as string", { width: "10" }, /Width \(mm\) must be a number/],
    ["zero width", { width: 0 }, /Width \(mm\) must be greater than 0/],
    ["negative thickness", { thickness: -1 }, /Thickness \(mm\) must be greater than 0/],
    ["zero roll length", { standardRollLength: 0 }, /Standard roll length \(m\) must be greater than 0/],
    ["negative price", { purchasePrice: -5 }, /Purchase price cannot be negative/],
    ["missing selling price", { sellingPrice: undefined }, /Selling price is required/],
    ["fractional min stock", { minimumStock: 1.5 }, /Minimum stock must be a whole number/],
    ["isActive as string", { isActive: "yes" }, /isActive must be true or false/],
    ["NaN-ish via null", { width: null }, /Width \(mm\) must be a number/],
  ];
  for (const [label, over, re] of bad) {
    test(`POST 400: ${label}`, async () => {
      const r = await call("POST", "/products", prod(over));
      assert.equal(r.status, 400);
      assert.ok(r.body.errors.some((e) => re.test(e)), JSON.stringify(r.body));
      assert.equal(db.dump(Product).length, 0);
    });
  }

  test("POST 400 reports every problem at once", async () => {
    const r = await call("POST", "/products", { name: "", sku: "", width: -1 });
    assert.equal(r.status, 400);
    assert.ok(r.body.errors.length >= 5);
  });

  test("POST 400 on malformed JSON and on non-object body", async () => {
    const a = await call("POST", "/products", undefined, "{bad json");
    assert.equal(a.status, 400);
    assert.match(a.body.message, /not valid JSON/);
    const b = await call("POST", "/products", undefined, "[1,2]");
    assert.equal(b.status, 400);
  });

  test("POST ignores unknown / protected fields", async () => {
    const r = await call("POST", "/products", prod({ _id: newId(), createdAt: "2000-01-01", hacker: 1 }));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.hacker, undefined);
    assert.notEqual(r.body.data.createdAt, "2000-01-01");
  });

  test("GET all: sorted by name, with search/category/isActive filters", async () => {
    await db.seed(Product, prod({ name: "Zeta Tape", sku: "Z-1", category: "Foam" }));
    await db.seed(Product, prod({ name: "Alpha Tape", sku: "A-1", category: "Acrylic" }));
    await db.seed(Product, prod({ name: "Mid Tape", sku: "M-9", category: "Foam", isActive: false }));

    let r = await call("GET", "/products");
    assert.equal(r.status, 200);
    assert.equal(r.body.count, 3);
    assert.deepEqual(r.body.data.map((p) => p.name), ["Alpha Tape", "Mid Tape", "Zeta Tape"]);

    r = await call("GET", "/products?search=m-9");
    assert.deepEqual(r.body.data.map((p) => p.sku), ["M-9"]);
    r = await call("GET", "/products?search=alpha");
    assert.equal(r.body.count, 1);
    r = await call("GET", "/products?category=foam");
    assert.equal(r.body.count, 2);
    r = await call("GET", "/products?isActive=false");
    assert.deepEqual(r.body.data.map((p) => p.sku), ["M-9"]);
    r = await call("GET", "/products?isActive=maybe");
    assert.equal(r.status, 400);
  });

  test("GET search treats regex characters as plain text", async () => {
    await db.seed(Product, prod({ sku: "A-1" }));
    const r = await call("GET", "/products?search=" + encodeURIComponent(".*"));
    assert.equal(r.status, 200);
    assert.equal(r.body.count, 0);
    const r2 = await call("GET", "/products?search=a&search=b");
    assert.equal(r2.status, 400);
  });

  test("GET by id: 200 / 404 / 400", async () => {
    const p = await db.seed(Product, prod());
    assert.equal((await call("GET", `/products/${p._id}`)).status, 200);
    assert.equal((await call("GET", `/products/${newId()}`)).status, 404);
    assert.equal((await call("GET", "/products/abc")).status, 400);
  });

  test("PUT updates only the sent fields", async () => {
    const p = await db.seed(Product, prod());
    const r = await call("PUT", `/products/${p._id}`, { sellingPrice: 99, brand: "3M" });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.sellingPrice, 99);
    assert.equal(r.body.data.brand, "3M");
    assert.equal(r.body.data.name, "Double Sided PE Foam Tape");
    assert.equal(db.dump(Product)[0].sellingPrice, 99);
  });

  test("PUT keeping the same SKU is fine; taking another product's SKU -> 409", async () => {
    const a = await db.seed(Product, prod({ sku: "A-1" }));
    await db.seed(Product, prod({ sku: "B-1", name: "B" }));
    assert.equal((await call("PUT", `/products/${a._id}`, { sku: "a-1", name: "A renamed" })).status, 200);
    const r = await call("PUT", `/products/${a._id}`, { sku: "b-1" });
    assert.equal(r.status, 409);
    assert.equal(db.dump(Product).find((p) => p.name === "A renamed").sku, "A-1");
  });

  test("PUT errors: bad id 400, unknown 404, invalid value 400, empty body 400", async () => {
    const p = await db.seed(Product, prod());
    assert.equal((await call("PUT", "/products/zzz", { name: "x" })).status, 400);
    assert.equal((await call("PUT", `/products/${newId()}`, { name: "x" })).status, 404);
    const r = await call("PUT", `/products/${p._id}`, { width: -3 });
    assert.equal(r.status, 400);
    assert.equal(db.dump(Product)[0].width, 10);
    const e = await call("PUT", `/products/${p._id}`, {});
    assert.equal(e.status, 400);
    assert.match(e.body.errors[0], /No updatable fields/);
  });

  test("PUT can reactivate a deactivated product", async () => {
    const p = await db.seed(Product, prod({ isActive: false }));
    const r = await call("PUT", `/products/${p._id}`, { isActive: true });
    assert.equal(r.body.data.isActive, true);
  });

  test("DELETE deactivates (keeps the record), repeat is harmless", async () => {
    const p = await db.seed(Product, prod());
    const r = await call("DELETE", `/products/${p._id}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.isActive, false);
    assert.equal(db.dump(Product).length, 1);
    assert.equal(db.dump(Product)[0].isActive, false);
    const again = await call("DELETE", `/products/${p._id}`);
    assert.equal(again.status, 200);
    assert.match(again.body.message, /already deactivated/);
  });

  test("DELETE referenced product still works as deactivate, history untouched", async () => {
    const p = await db.seed(Product, prod());
    const v = await db.seed(Vendor, { name: "V" });
    const roll = await db.seed(Roll, { rollId: "R-1", productId: p._id, vendorId: v._id, originalLength: 100, remainingLength: 100 });
    await db.seed(Transaction, { productId: p._id, rollId: roll._id, vendorId: v._id, type: "STOCK_IN", quantity: 100 });
    const r = await call("DELETE", `/products/${p._id}`);
    assert.equal(r.status, 200);
    assert.equal(db.dump(Roll).length, 1);
    assert.equal(db.dump(Transaction).length, 1);
  });

  test("DELETE ?permanent=true: blocked (409) when referenced, allowed when not", async () => {
    const used = await db.seed(Product, prod({ sku: "USED" }));
    const free = await db.seed(Product, prod({ sku: "FREE" }));
    const v = await db.seed(Vendor, { name: "V" });
    const roll = await db.seed(Roll, { rollId: "R-1", productId: used._id, vendorId: v._id, originalLength: 10, remainingLength: 10 });
    await db.seed(Transaction, { productId: used._id, rollId: roll._id, type: "STOCK_IN", quantity: 10 });

    const blocked = await call("DELETE", `/products/${used._id}?permanent=true`);
    assert.equal(blocked.status, 409);
    assert.deepEqual(blocked.body.references, { rolls: 1, transactions: 1 });
    assert.equal(db.dump(Product).length, 2);

    const ok = await call("DELETE", `/products/${free._id}?permanent=true`);
    assert.equal(ok.status, 200);
    assert.deepEqual(db.dump(Product).map((p) => p.sku), ["USED"]);
  });

  test("DELETE errors: bad id 400, unknown 404", async () => {
    assert.equal((await call("DELETE", "/products/x")).status, 400);
    assert.equal((await call("DELETE", `/products/${newId()}`)).status, 404);
  });
});

describe("Vendors", () => {
  test("POST creates (201) with defaults; email lowercased", async () => {
    const r = await call("POST", "/vendors", { name: " Acme Tapes ", email: "SALES@Acme.com", phone: "+91 98765 43210" });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.name, "Acme Tapes");
    assert.equal(r.body.data.email, "sales@acme.com");
    assert.equal(r.body.data.contactPerson, "");
  });

  const bad = [
    ["missing name", {}, /Vendor name is required/],
    ["blank name", { name: " " }, /Vendor name cannot be empty/],
    ["name not text", { name: 5 }, /Vendor name must be text/],
    ["bad email", { name: "V", email: "nope" }, /valid email/],
    ["bad phone", { name: "V", phone: "abc" }, /Phone must be/],
    ["name too long", { name: "x".repeat(151) }, /at most 150/],
  ];
  for (const [label, body, re] of bad) {
    test(`POST 400: ${label}`, async () => {
      const r = await call("POST", "/vendors", body);
      assert.equal(r.status, 400);
      assert.ok(r.body.errors.some((e) => re.test(e)), JSON.stringify(r.body));
      assert.equal(db.dump(Vendor).length, 0);
    });
  }

  test("GET all sorted, search by name/contact; GET by id 200/404/400", async () => {
    const b = await db.seed(Vendor, { name: "Beta Supply", contactPerson: "Ravi" });
    await db.seed(Vendor, { name: "Alpha Adhesives" });
    let r = await call("GET", "/vendors");
    assert.deepEqual(r.body.data.map((v) => v.name), ["Alpha Adhesives", "Beta Supply"]);
    r = await call("GET", "/vendors?search=ravi");
    assert.equal(r.body.count, 1);
    assert.equal((await call("GET", `/vendors/${b._id}`)).status, 200);
    assert.equal((await call("GET", `/vendors/${newId()}`)).status, 404);
    assert.equal((await call("GET", "/vendors/1")).status, 400);
  });

  test("PUT partial update, can clear optional fields; errors handled", async () => {
    const v = await db.seed(Vendor, { name: "V", phone: "12345678", email: "a@b.co" });
    const r = await call("PUT", `/vendors/${v._id}`, { phone: "", name: "V2" });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.phone, "");
    assert.equal(r.body.data.email, "a@b.co");
    assert.equal((await call("PUT", `/vendors/${v._id}`, { email: "bad" })).status, 400);
    assert.equal((await call("PUT", `/vendors/${newId()}`, { name: "x" })).status, 404);
    assert.equal((await call("PUT", "/vendors/zz", { name: "x" })).status, 400);
    assert.equal((await call("PUT", `/vendors/${v._id}`, {})).status, 400);
  });

  test("DELETE removes an unreferenced vendor", async () => {
    const v = await db.seed(Vendor, { name: "V" });
    const r = await call("DELETE", `/vendors/${v._id}`);
    assert.equal(r.status, 200);
    assert.equal(db.dump(Vendor).length, 0);
  });

  test("DELETE blocked (409) when referenced by a roll or only by a transaction", async () => {
    const p = await db.seed(Product, prod());
    const byRoll = await db.seed(Vendor, { name: "ByRoll" });
    const byTx = await db.seed(Vendor, { name: "ByTx" });
    const roll = await db.seed(Roll, { rollId: "R-1", productId: p._id, vendorId: byRoll._id, originalLength: 10, remainingLength: 10 });
    await db.seed(Transaction, { productId: p._id, rollId: roll._id, vendorId: byTx._id, type: "STOCK_IN", quantity: 10 });

    const a = await call("DELETE", `/vendors/${byRoll._id}`);
    assert.equal(a.status, 409);
    assert.deepEqual(a.body.references, { rolls: 1, transactions: 0 });
    const b = await call("DELETE", `/vendors/${byTx._id}`);
    assert.equal(b.status, 409);
    assert.equal(db.dump(Vendor).length, 2);
    assert.equal((await call("DELETE", `/vendors/${newId()}`)).status, 404);
    assert.equal((await call("DELETE", "/vendors/q")).status, 400);
  });
});

describe("Misc", () => {
  test("unknown /api route -> JSON 404", async () => {
    const r = await call("GET", "/nothing");
    assert.equal(r.status, 404);
    assert.match(r.body.message, /Route not found/);
  });
  test("unexpected DB failure -> 500 with a safe message", async () => {
    db.failWrite({ model: "Product", onNth: 1, error: new Error("secret internal detail") });
    const r = await call("POST", "/products", prod());
    assert.equal(r.status, 500);
    assert.doesNotMatch(JSON.stringify(r.body), /secret internal detail/);
  });
});
