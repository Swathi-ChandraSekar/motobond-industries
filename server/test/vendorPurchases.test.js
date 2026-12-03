/** Vendor purchase-history tests. STAND-IN DATABASE (test/helpers/fakeDb.js), not MongoDB Atlas. */
const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");

const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const { createFakeDb } = require("./helpers/fakeDb");
const { stockIn } = require("../services/stockIn");
const { cutRoll } = require("../services/cutting");
const { notFound, errorHandler } = require("../middleware/errorHandler");

const db = createFakeDb();
let server, base, foam, acrylic, vendorA, vendorB, vendorIdle;

before(async () => {
  db.install();
  const app = express();
  app.use(express.json());
  app.use("/api/vendors", require("../routes/vendorRoutes"));
  app.use("/api", notFound);
  app.use(errorHandler);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.uninstall(); });

const get = async (p) => {
  const r = await fetch(base + p);
  return { status: r.status, body: await r.json() };
};
const prod = (o) => ({
  category: "Foam", width: 10, thickness: 1, standardRollLength: 100, purchasePrice: 50, sellingPrice: 80, ...o,
});

/**
 * Alpha: Foam 2 x 100 m, then Acrylic 1 x 40 m  => 3 rolls, 240 m, 2 products
 * Beta : Foam 1 x 50 m                           => 1 roll, 50 m
 * Idle : nothing bought
 * A CUT on an Alpha roll must NOT appear in purchase history.
 */
beforeEach(async () => {
  db.reset();
  vendorA = await db.seed(Vendor, { name: "Alpha Traders" });
  vendorB = await db.seed(Vendor, { name: "Beta Supplies" });
  vendorIdle = await db.seed(Vendor, { name: "Idle Vendor" });
  foam = await db.seed(Product, prod({ name: "PE Foam Tape", sku: "foam-1" }));
  acrylic = await db.seed(Product, prod({ name: "Acrylic Tape", sku: "acr-1", category: "Acrylic" }));
  const a = await stockIn({ productId: String(foam._id), vendorId: String(vendorA._id), numberOfRolls: 2, lengthPerRoll: 100 });
  await stockIn({ productId: String(acrylic._id), vendorId: String(vendorA._id), numberOfRolls: 1, lengthPerRoll: 40 });
  await stockIn({ productId: String(foam._id), vendorId: String(vendorB._id), numberOfRolls: 1, lengthPerRoll: 50 });
  await cutRoll({ productId: String(foam._id), rollId: a.rollIds[0], cutLength: 10 });
});

describe("GET /api/vendors/:id/purchases", () => {
  test("summarises real STOCK_IN records for the vendor only", async () => {
    const r = await get(`/vendors/${vendorA._id}/purchases`);
    assert.equal(r.status, 200);
    const d = r.body.data;
    assert.equal(d.vendor.name, "Alpha Traders");
    assert.equal(d.summary.totalRolls, 3);
    assert.equal(d.summary.totalLength, 240);
    assert.equal(d.summary.productsPurchased, 2);
    assert.ok(d.summary.lastPurchaseAt && d.summary.firstPurchaseAt);
  });

  test("groups purchases by product, most metres first", async () => {
    const d = (await get(`/vendors/${vendorA._id}/purchases`)).body.data;
    assert.deepEqual(d.products.map((p) => [p.sku, p.rolls, p.totalLength]), [["FOAM-1", 2, 200], ["ACR-1", 1, 40]]);
  });

  test("recent purchases are readable STOCK_IN rows (cuts excluded)", async () => {
    const d = (await get(`/vendors/${vendorA._id}/purchases`)).body.data;
    assert.equal(d.recent.length, 3);
    assert.ok(d.recent.every((m) => m.type === "STOCK_IN" && m.vendorName === "Alpha Traders"));
    assert.ok(d.recent.every((m) => m.productName && m.rollId));
  });

  test("a different vendor sees only its own purchases", async () => {
    const d = (await get(`/vendors/${vendorB._id}/purchases`)).body.data;
    assert.equal(d.summary.totalRolls, 1);
    assert.equal(d.summary.totalLength, 50);
  });

  test("a vendor with no purchases returns an empty, valid summary", async () => {
    const r = await get(`/vendors/${vendorIdle._id}/purchases`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data.summary, { totalRolls: 0, totalLength: 0, productsPurchased: 0, lastPurchaseAt: null, firstPurchaseAt: null });
    assert.deepEqual(r.body.data.products, []);
    assert.deepEqual(r.body.data.recent, []);
  });

  test("rejects a malformed id (400) and an unknown vendor (404)", async () => {
    assert.equal((await get("/vendors/not-an-id/purchases")).status, 400);
    assert.equal((await get(`/vendors/${new mongoose.Types.ObjectId()}/purchases`)).status, 404);
  });
});
