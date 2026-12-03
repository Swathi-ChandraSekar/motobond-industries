const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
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
  const app = express(); // same wiring as server.js (verified by the "server.js wiring" test)
  app.use(express.json());
  app.use("/api/products", require("../routes/productRoutes"));
  app.use("/api/vendors", require("../routes/vendorRoutes"));
  app.use("/api/stock-in", require("../routes/stockIn"));
  app.use("/api/inventory", require("../routes/inventoryRoutes"));
  app.use("/api/dashboard", require("../routes/dashboardRoutes"));
  app.use("/api/low-stock", require("../routes/lowStockRoutes"));
  app.use("/api", notFound);
  app.use(errorHandler);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.uninstall(); delete process.env.PRICE_BASIS; });
beforeEach(() => { db.reset(); delete process.env.PRICE_BASIS; });

const call = async (method, p, body) => {
  const r = await fetch(base + p, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
const get = (p) => call("GET", p);
const newId = () => String(new mongoose.Types.ObjectId());

const prod = (o = {}) => ({
  name: "Tape", sku: "T-1", category: "Foam", width: 10, thickness: 1,
  standardRollLength: 100, purchasePrice: 50, sellingPrice: 80, minimumStock: 0, ...o,
});
const roll = (p, v, rollId, original, remaining, status = "available") => ({
  rollId, productId: p._id, vendorId: v._id, originalLength: original, remainingLength: remaining, status,
});

/**
 * Hand-checkable dataset
 *  Alpha (A-1, active, 50/roll, min 3): usable 100->65, 100->100  => 2 rolls, 165 m, value 82.50
 *      ignored: exhausted(0), damaged(80), "available" but 0 m
 *  Beta  (B-1, active, 200/roll, min 1): usable 50->50           => 1 roll,  50 m, value 200
 *  Gamma (C-1, INACTIVE, 100/roll, min 5): usable 100->100       => 1 roll, 100 m, value 100
 *  Delta (D-1, active, min 0): no rolls
 */
async function seedScenario() {
  const V = await db.seed(Vendor, { name: "Vendor One" });
  const A = await db.seed(Product, prod({ name: "Alpha Foam", sku: "A-1", purchasePrice: 50, minimumStock: 3 }));
  const B = await db.seed(Product, prod({ name: "Beta Acrylic", sku: "B-1", category: "Acrylic", purchasePrice: 200, minimumStock: 1 }));
  const C = await db.seed(Product, prod({ name: "Gamma PET", sku: "C-1", category: "PET", purchasePrice: 100, minimumStock: 5, isActive: false }));
  const D = await db.seed(Product, prod({ name: "Delta Cloth", sku: "D-1", category: "Cloth", purchasePrice: 10, minimumStock: 0 }));
  const r1 = await db.seed(Roll, roll(A, V, "A-001", 100, 65));
  const r2 = await db.seed(Roll, roll(A, V, "A-002", 100, 100));
  await db.seed(Roll, roll(A, V, "A-003", 100, 0, "exhausted"));
  await db.seed(Roll, roll(A, V, "A-004", 100, 80, "damaged"));
  await db.seed(Roll, roll(A, V, "A-005", 100, 0, "available"));
  const r6 = await db.seed(Roll, roll(B, V, "B-001", 50, 50));
  await db.seed(Roll, roll(C, V, "C-001", 100, 100));
  return { V, A, B, C, D, r1, r2, r6 };
}

describe("Inventory list: GET /api/inventory", () => {
  test("counts and metres use usable rolls only; every product is listed", async () => {
    await seedScenario();
    const r = await get("/inventory");
    assert.equal(r.status, 200);
    assert.equal(r.body.count, 4);
    const by = Object.fromEntries(r.body.data.map((x) => [x.sku, x]));
    assert.equal(by["A-1"].availableRolls, 2);
    assert.equal(by["A-1"].totalRemainingLength, 165);
    assert.equal(by["A-1"].stockValue, 82.5);
    assert.equal(by["B-1"].availableRolls, 1);
    assert.equal(by["B-1"].totalRemainingLength, 50);
    assert.equal(by["C-1"].availableRolls, 1, "stock of a deactivated product still exists");
    assert.equal(by["C-1"].isActive, false);
    assert.equal(by["D-1"].availableRolls, 0);
    assert.equal(by["D-1"].totalRemainingLength, 0);
    assert.deepEqual(r.body.totals, { availableRolls: 4, totalRemainingLength: 315 });
  });

  test("sorted by name, with the fields the UI needs", async () => {
    await seedScenario();
    const r = await get("/inventory");
    assert.deepEqual(r.body.data.map((x) => x.name), ["Alpha Foam", "Beta Acrylic", "Delta Cloth", "Gamma PET"]);
    for (const k of ["productId", "name", "sku", "category", "width", "thickness", "standardRollLength",
      "minimumStock", "isActive", "availableRolls", "totalRemainingLength", "isLowStock"]) {
      assert.ok(k in r.body.data[0], `missing ${k}`);
    }
    assert.equal(r.body.data[0].isLowStock, true); // Alpha: 2 < 3
    assert.equal(r.body.data[1].isLowStock, false); // Beta: 1 is not < 1
    assert.equal(r.body.data[3].isLowStock, false); // Gamma is inactive
  });

  test("search by name or SKU (case-insensitive, regex chars are literal), category, isActive", async () => {
    await seedScenario();
    assert.deepEqual((await get("/inventory?search=alpha")).body.data.map((x) => x.sku), ["A-1"]);
    assert.deepEqual((await get("/inventory?search=b-1")).body.data.map((x) => x.sku), ["B-1"]);
    assert.equal((await get("/inventory?search=" + encodeURIComponent(".*"))).body.count, 0);
    assert.deepEqual((await get("/inventory?category=acrylic")).body.data.map((x) => x.sku), ["B-1"]);
    assert.deepEqual((await get("/inventory?isActive=false")).body.data.map((x) => x.sku), ["C-1"]);
    const active = await get("/inventory?isActive=true");
    assert.equal(active.body.count, 3);
    assert.equal(active.body.totals.availableRolls, 3);
  });

  test("bad query values -> 400", async () => {
    assert.equal((await get("/inventory?isActive=maybe")).status, 400);
    assert.equal((await get("/inventory?search=a&search=b")).status, 400);
  });

  test("empty database -> 200 with empty list", async () => {
    const r = await get("/inventory");
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { count: 0, totals: { availableRolls: 0, totalRemainingLength: 0 }, data: [] });
  });

  test("metres are rounded (0.1 + 0.2 = 0.3)", async () => {
    const V = await db.seed(Vendor, { name: "V" });
    const P = await db.seed(Product, prod());
    await db.seed(Roll, roll(P, V, "F-1", 1, 0.1));
    await db.seed(Roll, roll(P, V, "F-2", 1, 0.2));
    assert.equal((await get("/inventory")).body.data[0].totalRemainingLength, 0.3);
  });
});

describe("Inventory detail: GET /api/inventory/:productId", () => {
  test("lists every roll with vendor and status; summary counts usable rolls only", async () => {
    const { A } = await seedScenario();
    const r = await get(`/inventory/${A._id}`);
    assert.equal(r.status, 200);
    const { product, summary, rolls } = r.body.data;
    assert.equal(product.sku, "A-1");
    assert.equal(summary.availableRolls, 2);
    assert.equal(summary.totalRemainingLength, 165);
    assert.equal(summary.stockValue, 82.5);
    assert.equal(summary.isLowStock, true);
    assert.equal(summary.rollsListed, 5);

    // available first (oldest first), then damaged, then exhausted
    assert.deepEqual(rolls.map((x) => x.rollId), ["A-001", "A-002", "A-005", "A-004", "A-003"]);
    const first = rolls[0];
    assert.equal(first.originalLength, 100);
    assert.equal(first.remainingLength, 65);
    assert.equal(first.status, "available");
    assert.equal(first.isUsable, true);
    assert.equal(first.vendorName, "Vendor One");
    assert.equal(rolls.find((x) => x.rollId === "A-005").isUsable, false, "available but 0 m is not usable");
    assert.equal(rolls.find((x) => x.rollId === "A-004").isUsable, false);
    assert.equal(rolls.find((x) => x.rollId === "A-003").isUsable, false);
  });

  test("?status= filters the list but never the summary", async () => {
    const { A } = await seedScenario();
    const dam = await get(`/inventory/${A._id}?status=damaged`);
    assert.deepEqual(dam.body.data.rolls.map((x) => x.rollId), ["A-004"]);
    assert.equal(dam.body.data.summary.availableRolls, 2);
    assert.equal(dam.body.data.summary.totalRemainingLength, 165);
    const av = await get(`/inventory/${A._id}?status=available`);
    assert.equal(av.body.data.rolls.length, 3);
    assert.equal((await get(`/inventory/${A._id}?status=all`)).body.data.rolls.length, 5);
  });

  test("only this product's rolls and stats are returned", async () => {
    const { B } = await seedScenario();
    const r = await get(`/inventory/${B._id}`);
    assert.deepEqual(r.body.data.rolls.map((x) => x.rollId), ["B-001"]);
    assert.equal(r.body.data.summary.availableRolls, 1);
  });

  test("product with no rolls -> zeros and an empty list", async () => {
    const { D } = await seedScenario();
    const r = await get(`/inventory/${D._id}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.summary.availableRolls, 0);
    assert.deepEqual(r.body.data.rolls, []);
  });

  test("400 bad id / bad status, 404 unknown product", async () => {
    const { A } = await seedScenario();
    assert.equal((await get("/inventory/abc")).status, 400);
    assert.equal((await get(`/inventory/${A._id}?status=lost`)).status, 400);
    assert.equal((await get(`/inventory/${newId()}`)).status, 404);
  });
});

describe("Low stock: GET /api/low-stock", () => {
  test("returns active products below their minimum, with the required fields", async () => {
    await seedScenario();
    const r = await get("/low-stock");
    assert.equal(r.status, 200);
    assert.equal(r.body.count, 1);
    const x = r.body.data[0];
    assert.equal(x.name, "Alpha Foam");
    assert.equal(x.sku, "A-1");
    assert.equal(x.availableRolls, 2);
    assert.equal(x.minimumStock, 3);
    assert.equal(x.shortfall, 1);
  });

  test("equal to the minimum is NOT low; minimum 0 is never low; inactive products are skipped", async () => {
    await seedScenario(); // Beta 1/1, Delta 0/0, Gamma inactive 1/5
    const skus = (await get("/low-stock")).body.data.map((x) => x.sku);
    assert.ok(!skus.includes("B-1"));
    assert.ok(!skus.includes("D-1"));
    assert.ok(!skus.includes("C-1"));
  });

  test("damaged, exhausted and empty rolls do not count toward the minimum", async () => {
    const V = await db.seed(Vendor, { name: "V" });
    const P = await db.seed(Product, prod({ minimumStock: 2 }));
    await db.seed(Roll, roll(P, V, "X-1", 100, 100));
    await db.seed(Roll, roll(P, V, "X-2", 100, 50, "damaged"));
    await db.seed(Roll, roll(P, V, "X-3", 100, 0, "exhausted"));
    await db.seed(Roll, roll(P, V, "X-4", 100, 0, "available"));
    const r = await get("/low-stock");
    assert.equal(r.body.count, 1);
    assert.equal(r.body.data[0].availableRolls, 1); // 4 rolls exist, only 1 usable
  });

  test("out-of-stock product (0 rolls) is included; biggest shortfall first", async () => {
    const V = await db.seed(Vendor, { name: "V" });
    const small = await db.seed(Product, prod({ name: "Small gap", sku: "S-1", minimumStock: 2 }));
    await db.seed(Product, prod({ name: "Empty", sku: "E-1", minimumStock: 4 }));
    await db.seed(Roll, roll(small, V, "S-001", 10, 10));
    const r = await get("/low-stock");
    assert.deepEqual(r.body.data.map((x) => [x.sku, x.availableRolls, x.shortfall]), [["E-1", 0, 4], ["S-1", 1, 1]]);
  });

  test("empty database -> 200, empty list", async () => {
    assert.deepEqual((await get("/low-stock")).body, { count: 0, data: [] });
  });
});

describe("Dashboard: GET /api/dashboard", () => {
  test("totals match the hand-calculated dataset", async () => {
    await seedScenario();
    const r = await get("/dashboard");
    assert.equal(r.status, 200);
    const d = r.body.data;
    assert.equal(d.totalActiveProducts, 3); // Alpha, Beta, Delta (Gamma is inactive)
    assert.equal(d.totalAvailableRolls, 4); // 2 + 1 + 1
    assert.equal(d.totalUsableMetres, 315); // 165 + 50 + 100
    assert.equal(d.totalStockValue, 382.5); // 82.5 + 200 + 100 (per-roll, pro-rated)
    assert.equal(d.lowStockCount, 1);
    assert.equal(d.lowStockProducts[0].sku, "A-1");
    assert.deepEqual(d.valuation, { basis: "per_roll", priceField: "purchasePrice" });
  });

  test("dashboard totals equal the sum of the inventory list (they never disagree)", async () => {
    await seedScenario();
    const inv = await get("/inventory");
    const dash = (await get("/dashboard")).body.data;
    assert.equal(dash.totalAvailableRolls, inv.body.totals.availableRolls);
    assert.equal(dash.totalUsableMetres, inv.body.totals.totalRemainingLength);
    const invValue = inv.body.data.reduce((s, x) => s + x.stockValue, 0);
    assert.equal(dash.totalStockValue, invValue);
  });

  test("PRICE_BASIS=per_metre values stock as price x metres; invalid value falls back", async () => {
    await seedScenario();
    process.env.PRICE_BASIS = "per_metre";
    const d = (await get("/dashboard")).body.data;
    assert.equal(d.totalStockValue, 50 * 165 + 200 * 50 + 100 * 100);
    assert.equal(d.valuation.basis, "per_metre");
    process.env.PRICE_BASIS = "nonsense";
    assert.equal((await get("/dashboard")).body.data.valuation.basis, "per_roll");
  });

  test("recent movements: newest first, STOCK_IN and CUT with readable names, limit works", async () => {
    const { A, B, V, r1, r6 } = await seedScenario();
    await db.seed(Transaction, { productId: A._id, rollId: r1._id, vendorId: V._id, type: "STOCK_IN", quantity: 100, notes: "lot 1" });
    await db.seed(Transaction, { productId: A._id, rollId: r1._id, type: "CUT", quantity: 35, notes: "job 12" });
    await db.seed(Transaction, { productId: B._id, rollId: r6._id, vendorId: V._id, type: "STOCK_IN", quantity: 50 });
    await db.seed(Transaction, { productId: B._id, rollId: r6._id, type: "ADJUSTMENT", quantity: 2 });

    const d = (await get("/dashboard")).body.data;
    assert.deepEqual(d.recentMovements.map((m) => m.type), ["ADJUSTMENT", "STOCK_IN", "CUT", "STOCK_IN"]);
    const cut = d.recentMovements[2];
    assert.equal(cut.quantity, 35);
    assert.equal(cut.productName, "Alpha Foam");
    assert.equal(cut.sku, "A-1");
    assert.equal(cut.rollId, "A-001");
    assert.equal(cut.vendorName, null);
    assert.equal(cut.notes, "job 12");
    assert.equal(d.recentMovements[3].vendorName, "Vendor One");

    const two = (await get("/dashboard?recentLimit=2")).body.data.recentMovements;
    assert.deepEqual(two.map((m) => m.type), ["ADJUSTMENT", "STOCK_IN"]);
  });

  test("recentLimit validation", async () => {
    for (const bad of ["0", "51", "abc", "-1", "2.5", ""]) {
      assert.equal((await get(`/dashboard?recentLimit=${bad}`)).status, 400, `recentLimit=${bad}`);
    }
    assert.equal((await get("/dashboard?recentLimit=50")).status, 200);
  });

  test("empty database -> zeros, not an error", async () => {
    const d = (await get("/dashboard")).body.data;
    assert.equal(d.totalActiveProducts, 0);
    assert.equal(d.totalAvailableRolls, 0);
    assert.equal(d.totalUsableMetres, 0);
    assert.equal(d.totalStockValue, 0);
    assert.equal(d.lowStockCount, 0);
    assert.deepEqual(d.recentMovements, []);
  });

  test("a damaged roll or an exhausted roll changes nothing in the totals", async () => {
    const V = await db.seed(Vendor, { name: "V" });
    const P = await db.seed(Product, prod());
    await db.seed(Roll, roll(P, V, "OK-1", 100, 100));
    const before = (await get("/dashboard")).body.data;
    await db.seed(Roll, roll(P, V, "BAD-1", 100, 100, "damaged"));
    await db.seed(Roll, roll(P, V, "GONE-1", 100, 0, "exhausted"));
    const after = (await get("/dashboard")).body.data;
    for (const k of ["totalAvailableRolls", "totalUsableMetres", "totalStockValue"]) assert.equal(after[k], before[k]);
  });
});

describe("End to end with Stock In (Phase 3B -> 3C)", () => {
  test("stock received shows up in inventory, dashboard, low-stock and history; low-stock clears at the minimum", async () => {
    const V = await db.seed(Vendor, { name: "Acme" });
    const P = await db.seed(Product, prod({ name: "PE Foam", sku: "PE-10", purchasePrice: 400, minimumStock: 5 }));
    const body = (n) => ({ productId: String(P._id), vendorId: String(V._id), numberOfRolls: n, lengthPerRoll: 50 });

    assert.equal((await get("/low-stock")).body.count, 1); // 0 of 5

    assert.equal((await call("POST", "/stock-in", body(3))).status, 201);
    let low = (await get("/low-stock")).body;
    assert.equal(low.count, 1);
    assert.equal(low.data[0].availableRolls, 3);
    assert.equal(low.data[0].shortfall, 2);

    assert.equal((await call("POST", "/stock-in", body(2))).status, 201);
    assert.equal((await get("/low-stock")).body.count, 0); // 5 of 5 -> no longer low

    const inv = (await get(`/inventory/${P._id}`)).body.data;
    assert.equal(inv.summary.availableRolls, 5);
    assert.equal(inv.summary.totalRemainingLength, 250);
    assert.equal(inv.rolls.length, 5);
    assert.ok(inv.rolls.every((x) => x.vendorName === "Acme" && x.originalLength === 50 && x.remainingLength === 50));

    const d = (await get("/dashboard")).body.data;
    assert.equal(d.totalAvailableRolls, 5);
    assert.equal(d.totalUsableMetres, 250);
    assert.equal(d.totalStockValue, 2000); // 5 full rolls x 400
    assert.equal(d.recentMovements.length, 5);
    assert.ok(d.recentMovements.every((m) => m.type === "STOCK_IN" && m.productName === "PE Foam"));
  });

  test("a failed stock-in changes none of the numbers", async () => {
    const V = await db.seed(Vendor, { name: "Acme" });
    const P = await db.seed(Product, prod({ minimumStock: 2 }));
    db.failWrite({ model: "Transaction", onNth: 2 });
    const r = await call("POST", "/stock-in", { productId: String(P._id), vendorId: String(V._id), numberOfRolls: 3, lengthPerRoll: 100 });
    assert.equal(r.status, 500);
    const d = (await get("/dashboard")).body.data;
    assert.equal(d.totalAvailableRolls, 0);
    assert.deepEqual(d.recentMovements, []);
  });
});

describe("server.js wiring", () => {
  const server_js = fs.readFileSync(path.join(__dirname, "..", "server.js"), "utf8");
  const mounts = {
    "/api/products": "./routes/productRoutes",
    "/api/vendors": "./routes/vendorRoutes",
    "/api/stock-in": "./routes/stockIn",
    "/api/inventory": "./routes/inventoryRoutes",
    "/api/dashboard": "./routes/dashboardRoutes",
    "/api/low-stock": "./routes/lowStockRoutes",
  };
  for (const [url, file] of Object.entries(mounts)) {
    test(`${url} is registered, and its route file exists`, () => {
      assert.ok(server_js.includes(`app.use("${url}", require("${file}"))`), `${url} not mounted in server.js`);
      assert.ok(fs.existsSync(path.join(__dirname, "..", file + ".js")));
    });
  }
  test("connection + model registration + error handlers are intact, routes come before notFound", () => {
    assert.match(server_js, /connectDB\(\);/);
    assert.match(server_js, /require\("\.\/models\/Roll"\)/);
    const last = server_js.lastIndexOf('app.use("/api/low-stock"');
    assert.ok(last < server_js.indexOf('app.use("/api", notFound)'));
    assert.ok(server_js.indexOf('app.use("/api", notFound)') < server_js.indexOf("app.use(errorHandler)"));
  });
});
