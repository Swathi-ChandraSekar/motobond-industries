/**
 * OPTIONAL real-database test: runs against MongoDB Atlas (a replica set, so transactions work).
 *
 *   npm run test:atlas        (needs MONGO_URI in .env or the environment)
 *
 * It is SKIPPED unless ATLAS_TEST=1 and MONGO_URI are set, so `npm test` never touches Atlas.
 * It uses a throw-away database named motobond_test_<timestamp> (never your real
 * `motobond_inventory` data) and drops it at the end.
 *
 * Unlike the stand-in tests, this proves the real driver accepts the queries/options
 * (findOneAndUpdate returnDocument, create with session, $in filters, skip/limit)
 * and that real transactions commit and abort.
 */
require("dotenv").config();
const dns = require("node:dns");
const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const enabled = process.env.ATLAS_TEST === "1" && !!process.env.MONGO_URI;
const suite = enabled ? describe : describe.skip;

suite("LIVE MongoDB Atlas: stock in -> cut -> history -> lookup", () => {
  let Product, Vendor, Roll, Transaction, stockIn, cutRoll, product, vendor, rollIds;
  const dbName = `motobond_test_${Date.now()}`;

  before(async () => {
    dns.setServers(["8.8.8.8", "8.8.4.4"]); // same Atlas DNS workaround as config/db.js
    await mongoose.connect(process.env.MONGO_URI, { dbName });
    Product = require("../../models/Product");
    Vendor = require("../../models/Vendor");
    Roll = require("../../models/Roll");
    Transaction = require("../../models/Transaction");
    ({ stockIn } = require("../../services/stockIn"));
    ({ cutRoll } = require("../../services/cutting"));
    for (const M of [Product, Vendor, Roll, Transaction]) {
      await M.createCollection().catch(() => {}); // transactions need the collections to exist
      await M.init(); // build unique indexes (sku, rollId)
    }
    vendor = await Vendor.create({ name: "Live Test Vendor" });
    product = await Product.create({
      name: "Live Test Tape", sku: "LIVE-1", category: "Foam", width: 10, thickness: 1,
      standardRollLength: 100, purchasePrice: 50, sellingPrice: 80,
    });
    const res = await stockIn({ productId: String(product._id), vendorId: String(vendor._id), numberOfRolls: 2, lengthPerRoll: 100 });
    rollIds = res.rollIds;
  });

  after(async () => {
    try { await mongoose.connection.dropDatabase(); } catch (e) { console.warn("Could not drop", dbName, e.message); }
    await mongoose.disconnect();
  });

  const cut = (over) => cutRoll({ productId: String(product._id), rollId: rollIds[0], cutLength: 35, ...over });

  test("cut 35 m from a 100 m roll leaves 65 m on the same roll", async () => {
    const res = await cut({ notes: "live" });
    assert.equal(res.roll.remainingLength, 65);
    const stored = await Roll.findOne({ rollId: rollIds[0] }).lean();
    assert.equal(stored.remainingLength, 65);
    assert.equal(await Roll.countDocuments({ productId: product._id }), 2);
  });

  test("cutting more than is left is rejected and changes nothing", async () => {
    await assert.rejects(cut({ cutLength: 66 }), (e) => e.status === 400);
    assert.equal((await Roll.findOne({ rollId: rollIds[0] }).lean()).remainingLength, 65);
  });

  test("a roll of a different product is rejected", async () => {
    const other = await Product.create({
      name: "Other", sku: "LIVE-2", category: "PET", width: 5, thickness: 1,
      standardRollLength: 50, purchasePrice: 10, sellingPrice: 20,
    });
    await assert.rejects(cut({ productId: String(other._id) }), (e) => e.status === 400);
  });

  test("cutting the remaining 65 m exhausts the roll, which then cannot be cut", async () => {
    const res = await cut({ cutLength: 65 });
    assert.equal(res.roll.status, "exhausted");
    assert.equal((await Roll.findOne({ rollId: rollIds[0] }).lean()).remainingLength, 0);
    await assert.rejects(cut({ cutLength: 1 }), (e) => e.status === 409);
  });

  test("real transactions exist: 2 STOCK_IN + 2 CUT", async () => {
    assert.equal(await Transaction.countDocuments({ type: "STOCK_IN" }), 2);
    assert.equal(await Transaction.countDocuments({ type: "CUT" }), 2);
  });

  test("history controller path works on the real driver (search, type, paging)", async () => {
    const { getTransactions } = require("../../controllers/transactionController");
    const run = async (query) => {
      let out;
      const res = { status() { return this; }, json(b) { out = b; return this; } };
      await getTransactions({ query }, res);
      return out;
    };
    const all = await run({});
    assert.equal(all.total, 4);
    assert.equal((await run({ type: "CUT" })).total, 2);
    assert.equal((await run({ search: "live-1" })).total, 4);
    assert.equal((await run({ search: rollIds[1] })).total, 1);
    assert.equal((await run({ limit: "3", page: "2" })).data.length, 1);
  });

  test("roll lookup works on the real driver", async () => {
    const { lookupRoll } = require("../../controllers/rollController");
    let status, body;
    const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; } };
    await lookupRoll({ query: { rollId: rollIds[1].toLowerCase() } }, res);
    assert.equal(status, 200);
    assert.equal(body.data.product.sku, "LIVE-1");
    await lookupRoll({ query: { rollId: "NOPE" } }, res);
    assert.equal(status, 404);
  });
});
