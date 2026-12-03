/** Roll lookup tests. STAND-IN DATABASE (test/helpers/fakeDb.js), not MongoDB Atlas. */
const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const { createFakeDb } = require("./helpers/fakeDb");
const { notFound, errorHandler } = require("../middleware/errorHandler");

const db = createFakeDb();
let server, base, product, vendor, roll;

before(async () => {
  db.install();
  const app = express();
  app.use(express.json());
  app.use("/api/rolls", require("../routes/rollRoutes"));
  app.use("/api", notFound);
  app.use(errorHandler);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.uninstall(); });
beforeEach(async () => {
  db.reset();
  vendor = await db.seed(Vendor, { name: "Motobond Supplier Co" });
  product = await db.seed(Product, {
    name: "Double Sided PE Foam Tape", sku: "mb-pe-10", category: "Foam", brand: "3M",
    width: 10, thickness: 1, standardRollLength: 100, purchasePrice: 50, sellingPrice: 80,
  });
  roll = await db.seed(Roll, {
    rollId: "MB-PE-10-AAA111-001", productId: product._id, vendorId: vendor._id,
    originalLength: 100, remainingLength: 65,
  });
});

const get = async (q) => {
  const r = await fetch(`${base}/rolls${q}`);
  return { status: r.status, body: await r.json() };
};

describe("GET /api/rolls?rollId=", () => {
  test("returns the roll with product, vendor, lengths and status", async () => {
    const r = await get("?rollId=MB-PE-10-AAA111-001");
    assert.equal(r.status, 200);
    const d = r.body.data;
    assert.equal(d.rollId, "MB-PE-10-AAA111-001");
    assert.equal(d.id, String(roll._id));
    assert.equal(d.originalLength, 100);
    assert.equal(d.remainingLength, 65);
    assert.equal(d.status, "available");
    assert.equal(d.isUsable, true);
    assert.equal(d.product.productId, String(product._id));
    assert.equal(d.product.name, "Double Sided PE Foam Tape");
    assert.equal(d.product.sku, "MB-PE-10");
    assert.equal(d.product.brand, "3M");
    assert.equal(d.vendor.name, "Motobond Supplier Co");
  });

  test("is case-insensitive and ignores surrounding spaces", async () => {
    const r = await get("?rollId=%20mb-pe-10-aaa111-001%20");
    assert.equal(r.status, 200);
    assert.equal(r.body.data.rollId, "MB-PE-10-AAA111-001");
  });

  test("404 with a clear message when the roll does not exist", async () => {
    const r = await get("?rollId=DOES-NOT-EXIST");
    assert.equal(r.status, 404);
    assert.match(r.body.message, /DOES-NOT-EXIST/);
  });

  test("the MongoDB _id is not a roll ID -> 404", async () => {
    assert.equal((await get(`?rollId=${roll._id}`)).status, 404);
  });

  test("400 when rollId is missing, blank or repeated", async () => {
    assert.equal((await get("")).status, 400);
    assert.equal((await get("?rollId=")).status, 400);
    assert.equal((await get("?rollId=%20%20")).status, 400);
    assert.equal((await get("?rollId=A&rollId=B")).status, 400);
  });

  test("damaged and exhausted rolls are returned with their status (and not usable)", async () => {
    await db.seed(Roll, { rollId: "DMG-1", productId: product._id, vendorId: vendor._id, originalLength: 100, remainingLength: 40, status: "damaged" });
    await db.seed(Roll, { rollId: "EXH-1", productId: product._id, vendorId: vendor._id, originalLength: 100, remainingLength: 0, status: "exhausted" });
    const d = (await get("?rollId=DMG-1")).body.data;
    assert.equal(d.status, "damaged");
    assert.equal(d.isUsable, false);
    const e = (await get("?rollId=EXH-1")).body.data;
    assert.equal(e.status, "exhausted");
    assert.equal(e.remainingLength, 0);
    assert.equal(e.isUsable, false);
  });
});
