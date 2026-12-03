/**
 * REAL MONGODB INTEGRATION TEST over HTTP (not the stand-in database).
 *
 *   npm run test:atlas        needs MONGO_URI in .env (Atlas replica set, so transactions work)
 *
 * SAFETY
 *  - Skipped unless ATLAS_TEST=1 and MONGO_URI are set, so `npm test` never touches a database.
 *  - Uses a throw-away database named motobond_test_http_<timestamp>. It refuses to run against
 *    `motobond_inventory` and only ever drops the database it created itself.
 *  - The connection string is never printed.
 *
 * It mounts the real route files, sends real HTTP requests, and verifies the outcome by reading
 * MongoDB directly (Model queries), so a passing run proves the data really persisted.
 * Damaged rolls cannot be created through the API yet (no endpoint), so that one fixture is
 * written straight to the database and is labelled as such below.
 */
require("dotenv").config();
const dns = require("node:dns");
const { describe, before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");

const enabled = process.env.ATLAS_TEST === "1" && !!process.env.MONGO_URI;
const suite = enabled ? describe : describe.skip;

suite("LIVE MongoDB over HTTP: products, vendors, stock in, cutting, inventory, dashboard", () => {
  const dbName = `motobond_test_http_${Date.now()}`;
  let Product, Vendor, Roll, Transaction, server, base;

  const call = async (method, p, body) => {
    const r = await fetch(base + p, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, body: await r.json() };
  };
  const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: expected ${b}, got ${a}`);
  const payload = (sku, over = {}) => ({
    name: `Tape ${sku}`, sku, category: "Foam", brand: "TestBrand", width: 12, thickness: 1.5,
    standardRollLength: 100, purchasePrice: 200, sellingPrice: 300, minimumStock: 0, ...over,
  });

  before(async () => {
    assert.notEqual(dbName, "motobond_inventory", "refusing to test against the real database");
    dns.setServers(["8.8.8.8", "8.8.4.4"]); // same Atlas DNS workaround as config/db.js
    await mongoose.connect(process.env.MONGO_URI, { dbName });
    assert.equal(mongoose.connection.name, dbName);
    delete process.env.PRICE_BASIS; // value is computed on the default per-roll basis below

    Product = require("../../models/Product");
    Vendor = require("../../models/Vendor");
    Roll = require("../../models/Roll");
    Transaction = require("../../models/Transaction");
    for (const M of [Product, Vendor, Roll, Transaction]) {
      await M.createCollection().catch(() => {}); // transactions need the collections to exist
      await M.init(); // build the unique indexes (sku, rollId)
    }

    const { notFound, errorHandler } = require("../../middleware/errorHandler");
    const app = express();
    app.use(express.json());
    app.use("/api/products", require("../../routes/productRoutes"));
    app.use("/api/vendors", require("../../routes/vendorRoutes"));
    app.use("/api/stock-in", require("../../routes/stockIn"));
    app.use("/api/inventory", require("../../routes/inventoryRoutes"));
    app.use("/api/dashboard", require("../../routes/dashboardRoutes"));
    app.use("/api/low-stock", require("../../routes/lowStockRoutes"));
    app.use("/api/cutting", require("../../routes/cutting"));
    app.use("/api/transactions", require("../../routes/transactionRoutes"));
    app.use("/api/rolls", require("../../routes/rollRoutes"));
    app.use("/api", notFound);
    app.use(errorHandler);
    await new Promise((r) => { server = app.listen(0, r); });
    base = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    if (server) server.close();
    try {
      // Only ever drop the database this run created.
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } catch (e) { console.warn("Could not drop", dbName, e.message); }
    await mongoose.disconnect();
  });

  // Shared state, built up in order (tests below run sequentially).
  let vendorA, vendorB, foam, acrylic, foamRolls = [];

  describe("1. Products and vendors persist in MongoDB", () => {
    test("create vendor -> 201 and the document is really stored; email lowercased", async () => {
      const r = await call("POST", "/vendors", { name: "Alpha Traders", contactPerson: "Ravi", phone: "+91 98765 43210", email: "Sales@Alpha.COM" });
      assert.equal(r.status, 201);
      vendorA = r.body.data;
      const stored = await Vendor.findById(vendorA._id).lean();
      assert.equal(stored.name, "Alpha Traders");
      assert.equal(stored.email, "sales@alpha.com");
      vendorB = (await call("POST", "/vendors", { name: "Beta Supplies" })).body.data;
      assert.equal(await Vendor.countDocuments(), 2);
    });

    test("invalid vendor input -> 400 and nothing is stored", async () => {
      assert.equal((await call("POST", "/vendors", { name: "" })).status, 400);
      assert.equal((await call("POST", "/vendors", { name: "X", email: "not-an-email" })).status, 400);
      assert.equal((await call("POST", "/vendors", { name: "X", phone: "abc" })).status, 400);
      assert.equal(await Vendor.countDocuments(), 2);
    });

    test("edit vendor persists; get by id and search return it", async () => {
      const r = await call("PUT", `/vendors/${vendorA._id}`, { contactPerson: "Ravi Kumar" });
      assert.equal(r.status, 200);
      assert.equal((await Vendor.findById(vendorA._id).lean()).contactPerson, "Ravi Kumar");
      assert.equal((await call("GET", `/vendors/${vendorA._id}`)).body.data.name, "Alpha Traders");
      const s = await call("GET", "/vendors?search=alph");
      assert.deepEqual(s.body.data.map((v) => v.name), ["Alpha Traders"]);
    });

    test("create product -> 201, stored with an uppercased SKU", async () => {
      const r = await call("POST", "/products", payload("mb-foam-1", { minimumStock: 5 }));
      assert.equal(r.status, 201);
      foam = r.body.data;
      const stored = await Product.findById(foam._id).lean();
      assert.equal(stored.sku, "MB-FOAM-1");
      assert.equal(stored.isActive, true);
      assert.equal(stored.minimumStock, 5);
      acrylic = (await call("POST", "/products", payload("MB-ACR-1", { category: "Acrylic", name: "Acrylic Tape", purchasePrice: 400 }))).body.data;
      assert.equal(await Product.countDocuments(), 2);
    });

    test("duplicate SKU (any case) -> 409 and the real unique index holds", async () => {
      const r = await call("POST", "/products", payload("Mb-Foam-1"));
      assert.equal(r.status, 409);
      assert.equal(await Product.countDocuments({ sku: "MB-FOAM-1" }), 1);
      // The database itself must refuse a duplicate even if the controller check were bypassed.
      await assert.rejects(Product.create(payload("MB-FOAM-1")), (e) => e.code === 11000);
      assert.equal(await Product.countDocuments(), 2);
    });

    test("invalid product input -> 400 and nothing is stored", async () => {
      const bad = [
        payload("BAD-1", { name: "" }),
        payload("BAD-2", { width: 0 }),
        payload("BAD-3", { purchasePrice: -1 }),
        payload("BAD-4", { sellingPrice: "abc" }),
        payload("BAD-5", { minimumStock: 1.5 }),
        payload("bad sku with spaces"),
      ];
      for (const b of bad) assert.equal((await call("POST", "/products", b)).status, 400, JSON.stringify(b));
      assert.equal(await Product.countDocuments(), 2);
    });

    test("edit product persists; taking another SKU -> 409; search and category filter work", async () => {
      const r = await call("PUT", `/products/${foam._id}`, { name: "PE Foam Tape 12mm", sellingPrice: 350 });
      assert.equal(r.status, 200);
      const stored = await Product.findById(foam._id).lean();
      assert.equal(stored.name, "PE Foam Tape 12mm");
      assert.equal(stored.sellingPrice, 350);
      assert.equal(stored.purchasePrice, 200, "fields that were not sent stay unchanged");
      assert.equal((await call("PUT", `/products/${foam._id}`, { sku: "MB-ACR-1" })).status, 409);
      assert.deepEqual((await call("GET", "/products?search=pe%20foam")).body.data.map((p) => p.sku), ["MB-FOAM-1"]);
      assert.deepEqual((await call("GET", "/products?search=mb-acr")).body.data.map((p) => p.sku), ["MB-ACR-1"]);
      assert.deepEqual((await call("GET", "/products?category=acrylic")).body.data.map((p) => p.sku), ["MB-ACR-1"]);
    });

    test("deactivate keeps the record; reactivate restores it", async () => {
      const temp = (await call("POST", "/products", payload("MB-TEMP-1"))).body.data;
      assert.equal((await call("DELETE", `/products/${temp._id}`)).status, 200);
      assert.equal((await Product.findById(temp._id).lean()).isActive, false);
      assert.equal((await call("GET", "/products?isActive=false")).body.data.length, 1);
      assert.equal((await call("PUT", `/products/${temp._id}`, { isActive: true })).status, 200);
      assert.equal((await Product.findById(temp._id).lean()).isActive, true);
      await Product.deleteOne({ _id: temp._id }); // fixture cleanup (unreferenced)
    });
  });

  describe("2. Stock In creates rolls and STOCK_IN transactions", () => {
    test("receive 3 x 100 m -> 3 unique rolls, 3 transactions, all linked and consistent", async () => {
      const r = await call("POST", "/stock-in", { productId: foam._id, vendorId: vendorA._id, numberOfRolls: 3, lengthPerRoll: 100, invoiceNumber: "INV-1" });
      assert.equal(r.status, 201);
      assert.equal(r.body.rollsAdded, 3);
      assert.equal(r.body.totalLengthAdded, 300);
      foamRolls = r.body.rollIds;
      assert.equal(new Set(foamRolls).size, 3, "roll IDs are unique");

      const rolls = await Roll.find({ productId: foam._id }).lean();
      assert.equal(rolls.length, 3);
      for (const roll of rolls) {
        assert.equal(roll.originalLength, 100);
        assert.equal(roll.remainingLength, 100);
        assert.equal(roll.status, "available");
        assert.equal(String(roll.vendorId), String(vendorA._id));
      }
      const txs = await Transaction.find({ type: "STOCK_IN", productId: foam._id }).lean();
      assert.equal(txs.length, 3);
      const rollObjectIds = new Set(rolls.map((x) => String(x._id)));
      for (const t of txs) {
        assert.ok(rollObjectIds.has(String(t.rollId)), "each transaction points at a real roll");
        assert.equal(t.quantity, 100);
        assert.match(t.notes, /INV-1/);
      }
    });

    test("a second receipt from another vendor never reuses a roll ID", async () => {
      const r = await call("POST", "/stock-in", { productId: acrylic._id, vendorId: vendorB._id, numberOfRolls: 2, lengthPerRoll: 50 });
      assert.equal(r.status, 201);
      const all = (await Roll.find({}).lean()).map((x) => x.rollId);
      assert.equal(all.length, 5);
      assert.equal(new Set(all).size, 5);
    });

    test("invalid or missing fields -> 400 and nothing is written", async () => {
      const rollsBefore = await Roll.countDocuments();
      const txBefore = await Transaction.countDocuments();
      const base0 = { productId: foam._id, vendorId: vendorA._id, numberOfRolls: 1, lengthPerRoll: 10 };
      const cases = [
        { ...base0, numberOfRolls: 0 }, { ...base0, numberOfRolls: -2 }, { ...base0, numberOfRolls: 1.5 },
        { ...base0, numberOfRolls: 501 }, { ...base0, lengthPerRoll: 0 }, { ...base0, lengthPerRoll: -5 },
        { ...base0, lengthPerRoll: "ten" }, { ...base0, vendorId: undefined }, { ...base0, productId: undefined },
        { ...base0, productId: "not-an-id" },
      ];
      for (const c of cases) assert.equal((await call("POST", "/stock-in", c)).status, 400, JSON.stringify(c));
      assert.equal((await call("POST", "/stock-in", { ...base0, productId: String(new mongoose.Types.ObjectId()) })).status, 404);
      assert.equal((await call("POST", "/stock-in", { ...base0, vendorId: String(new mongoose.Types.ObjectId()) })).status, 404);
      assert.equal(await Roll.countDocuments(), rollsBefore);
      assert.equal(await Transaction.countDocuments(), txBefore);
    });

    test("a deactivated product cannot receive stock", async () => {
      const p = (await call("POST", "/products", payload("MB-OFF-1"))).body.data;
      await call("DELETE", `/products/${p._id}`);
      const before = await Roll.countDocuments();
      assert.equal((await call("POST", "/stock-in", { productId: p._id, vendorId: vendorA._id, numberOfRolls: 1, lengthPerRoll: 10 })).status, 400);
      assert.equal(await Roll.countDocuments(), before);
    });
  });

  describe("3. Tape cutting updates the same roll and records a CUT", () => {
    const cut = (rollId, cutLength, over = {}) => call("POST", "/cutting", { productId: String(foam._id), rollId, cutLength, ...over });

    test("cut 35 m from a 100 m roll -> 65 m on the SAME roll, one CUT transaction", async () => {
      const rollsBefore = await Roll.countDocuments();
      const r = await cut(foamRolls[0], 35, { notes: "Door badge" });
      assert.equal(r.status, 201);
      assert.equal(r.body.data.roll.remainingLength, 65);
      const stored = await Roll.findOne({ rollId: foamRolls[0] }).lean();
      assert.equal(stored.remainingLength, 65);
      assert.equal(stored.status, "available");
      assert.equal(stored.originalLength, 100);
      assert.equal(await Roll.countDocuments(), rollsBefore, "no new roll is created by a cut");
      const txs = await Transaction.find({ type: "CUT", rollId: stored._id }).lean();
      assert.equal(txs.length, 1);
      assert.equal(txs[0].quantity, 35);
      assert.equal(txs[0].notes, "Door badge");
    });

    test("zero, negative, non-numeric and excessive lengths are rejected and change nothing", async () => {
      const txBefore = await Transaction.countDocuments({ type: "CUT" });
      for (const len of [0, -5, "abc", null, 66, 1000, 0.001]) {
        const r = await cut(foamRolls[0], len);
        assert.equal(r.status, 400, `length ${JSON.stringify(len)}`);
      }
      assert.equal((await Roll.findOne({ rollId: foamRolls[0] }).lean()).remainingLength, 65);
      assert.equal(await Transaction.countDocuments({ type: "CUT" }), txBefore);
    });

    test("unknown roll -> 404; roll of another product -> 400; both change nothing", async () => {
      const txBefore = await Transaction.countDocuments({ type: "CUT" });
      assert.equal((await cut("NO-SUCH-ROLL", 1)).status, 404);
      const acrRoll = (await Roll.findOne({ productId: acrylic._id }).lean()).rollId;
      assert.equal((await cut(acrRoll, 1)).status, 400);
      assert.equal(await Transaction.countDocuments({ type: "CUT" }), txBefore);
    });

    test("cutting exactly what is left marks the roll exhausted; it can no longer be cut", async () => {
      const r = await cut(foamRolls[0], 65);
      assert.equal(r.status, 201);
      assert.equal(r.body.data.roll.status, "exhausted");
      const stored = await Roll.findOne({ rollId: foamRolls[0] }).lean();
      assert.equal(stored.remainingLength, 0);
      assert.equal(stored.status, "exhausted");
      assert.equal((await cut(foamRolls[0], 1)).status, 409);
    });

    test("decimal cuts do not drift (99.99 - 3 x 33.33 = 0)", async () => {
      const rec = await call("POST", "/stock-in", { productId: foam._id, vendorId: vendorA._id, numberOfRolls: 1, lengthPerRoll: 99.99 });
      const id = rec.body.rollIds[0];
      for (let i = 0; i < 3; i++) assert.equal((await cut(id, 33.33)).status, 201);
      const stored = await Roll.findOne({ rollId: id }).lean();
      assert.equal(stored.remainingLength, 0);
      assert.equal(stored.status, "exhausted");
    });

    test("CONCURRENCY: 8 parallel cuts of 30 m on one 100 m roll never over-cut or lose a record", async () => {
      const rec = await call("POST", "/stock-in", { productId: foam._id, vendorId: vendorA._id, numberOfRolls: 1, lengthPerRoll: 100 });
      const id = rec.body.rollIds[0];
      const results = await Promise.all(Array.from({ length: 8 }, () => cut(id, 30)));

      const ok = results.filter((r) => r.status === 201).length;
      for (const r of results) assert.ok([201, 400, 409].includes(r.status), `unexpected status ${r.status}: ${JSON.stringify(r.body)}`);
      assert.ok(ok >= 1 && ok <= 3, `${ok} cuts succeeded; at most 3 x 30 m fit in 100 m`);

      const stored = await Roll.findOne({ rollId: id }).lean();
      const cutTxs = await Transaction.find({ type: "CUT", rollId: stored._id }).lean();
      assert.equal(cutTxs.length, ok, "exactly one CUT record per successful cut");
      const cutTotal = cutTxs.reduce((s, t) => s + t.quantity, 0);
      near(stored.remainingLength, 100 - cutTotal, "remaining = original - sum of recorded cuts");
      assert.ok(stored.remainingLength >= 0, "never negative");
    });
  });

  describe("4. Inventory: roll details, statuses, usable stock, low stock", () => {
    test("roll lookup and per-product roll list show real vendor, lengths and status", async () => {
      const found = await call("GET", `/rolls?rollId=${foamRolls[1].toLowerCase()}`);
      assert.equal(found.status, 200);
      assert.equal(found.body.data.product.sku, "MB-FOAM-1");
      assert.equal(found.body.data.vendor.name, "Alpha Traders");
      assert.equal(found.body.data.remainingLength, 100);
      assert.equal((await call("GET", "/rolls?rollId=NOPE")).status, 404);

      const inv = await call("GET", `/inventory/${foam._id}?status=exhausted`);
      assert.equal(inv.status, 200);
      assert.ok(inv.body.data.rolls.length >= 2, "exhausted rolls are listed");
      assert.ok(inv.body.data.rolls.every((r) => r.status === "exhausted" && r.isUsable === false));
    });

    test("damaged rolls (fixture written straight to the DB) are listed but excluded from usable stock", async () => {
      const before = (await call("GET", `/inventory/${acrylic._id}`)).body.data.summary;
      const victim = await Roll.findOne({ productId: acrylic._id, status: "available" });
      await Roll.updateOne({ _id: victim._id }, { $set: { status: "damaged" } });

      const after = await call("GET", `/inventory/${acrylic._id}`);
      assert.equal(after.body.data.summary.availableRolls, before.availableRolls - 1);
      near(after.body.data.summary.totalRemainingLength, before.totalRemainingLength - victim.remainingLength, "metres");
      assert.equal(after.body.data.rolls.length, 2, "the damaged roll is still listed");
      assert.equal((await call("GET", `/inventory/${acrylic._id}?status=damaged`)).body.data.rolls.length, 1);
      assert.equal((await call("POST", "/cutting", { productId: String(acrylic._id), rollId: victim.rollId, cutLength: 1 })).status, 409);
    });

    test("usable-stock numbers equal what MongoDB itself holds", async () => {
      const inv = await call("GET", "/inventory?isActive=true");
      for (const row of inv.body.data) {
        const rolls = await Roll.find({ productId: row.productId, status: "available", remainingLength: { $gt: 0 } }).lean();
        assert.equal(row.availableRolls, rolls.length, `${row.sku} roll count`);
        near(row.totalRemainingLength, rolls.reduce((s, r) => s + r.remainingLength, 0), `${row.sku} metres`);
      }
    });

    test("low stock: appears below the minimum, clears once stock reaches it", async () => {
      // MB-FOAM-1 has minimumStock 5. Usable rolls so far: foam roll 2 and 3 (100 m each) + the concurrency roll if any left.
      let low = (await call("GET", "/low-stock")).body.data.find((p) => p.sku === "MB-FOAM-1");
      const usableNow = (await call("GET", `/inventory/${foam._id}`)).body.data.summary.availableRolls;
      assert.ok(usableNow < 5, "precondition: below minimum");
      assert.ok(low, "product is listed as low stock");
      assert.equal(low.shortfall, 5 - usableNow);

      assert.equal((await call("POST", "/stock-in", { productId: foam._id, vendorId: vendorA._id, numberOfRolls: 5 - usableNow, lengthPerRoll: 100 })).status, 201);
      low = (await call("GET", "/low-stock")).body.data.find((p) => p.sku === "MB-FOAM-1");
      assert.equal(low, undefined, "exactly the minimum is not low");
    });
  });

  describe("5. Dashboard, history and vendor purchases equal the database", () => {
    test("dashboard totals match values computed directly from MongoDB", async () => {
      const d = (await call("GET", "/dashboard?recentLimit=5")).body.data;

      const rolls = await Roll.find({ status: "available", remainingLength: { $gt: 0 } }).lean();
      const products = await Product.find({}).lean();
      const price = new Map(products.map((p) => [String(p._id), p.purchasePrice]));

      assert.equal(d.totalActiveProducts, await Product.countDocuments({ isActive: true }));
      assert.equal(d.totalAvailableRolls, rolls.length);
      near(d.totalUsableMetres, rolls.reduce((s, r) => s + r.remainingLength, 0), "usable metres");
      near(d.totalStockValue, rolls.reduce((s, r) => s + price.get(String(r.productId)) * (r.remainingLength / r.originalLength), 0), "stock value (per-roll basis)");
      assert.equal(d.valuation.basis, "per_roll");

      const latest = await Transaction.find({}).sort({ createdAt: -1, _id: -1 }).limit(5).lean();
      assert.deepEqual(d.recentMovements.map((m) => m.id), latest.map((t) => String(t._id)));
      assert.equal(d.recentMovements.length, 5);

      // The vendor tile on the Admin dashboard uses this list's count.
      assert.equal((await call("GET", "/vendors")).body.count, await Vendor.countDocuments());
    });

    test("low-stock count on the dashboard equals the low-stock list", async () => {
      const d = (await call("GET", "/dashboard")).body.data;
      const list = (await call("GET", "/low-stock")).body;
      assert.equal(d.lowStockCount, list.count);
    });

    test("history total equals the number of stored transactions; type filters add up", async () => {
      const total = await Transaction.countDocuments();
      assert.equal((await call("GET", "/transactions?limit=100")).body.total, total);
      const sIn = (await call("GET", "/transactions?type=STOCK_IN")).body.total;
      const cuts = (await call("GET", "/transactions?type=CUT")).body.total;
      assert.equal(sIn, await Transaction.countDocuments({ type: "STOCK_IN" }));
      assert.equal(cuts, await Transaction.countDocuments({ type: "CUT" }));
      assert.equal(sIn + cuts, total);
    });

    test("vendor purchase history equals that vendor's STOCK_IN records", async () => {
      const r = await call("GET", `/vendors/${vendorA._id}/purchases`);
      assert.equal(r.status, 200);
      const txs = await Transaction.find({ vendorId: vendorA._id, type: "STOCK_IN" }).lean();
      assert.equal(r.body.data.summary.totalRolls, txs.length);
      near(r.body.data.summary.totalLength, txs.reduce((s, t) => s + t.quantity, 0), "purchased metres");
      assert.equal(r.body.data.products.reduce((s, p) => s + p.rolls, 0), txs.length);
      assert.ok(r.body.data.recent.every((m) => m.type === "STOCK_IN" && m.vendorName === "Alpha Traders"));
      assert.equal((await call("GET", `/vendors/${vendorB._id}/purchases`)).body.data.summary.totalRolls, 2);
    });
  });
});
