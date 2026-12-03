const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");

const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const { createFakeDb } = require("./helpers/fakeDb");
const { stockIn, StockInError } = require("../services/stockIn");

const db = createFakeDb();
let product, vendor;

const productDoc = (over = {}) => ({
  name: "Double Sided PE Foam Tape", sku: "mb-pe-10", category: "Foam",
  width: 10, thickness: 1, standardRollLength: 100, purchasePrice: 50, sellingPrice: 80,
  ...over,
});
const base = () => ({
  productId: String(product._id), vendorId: String(vendor._id),
  numberOfRolls: 3, lengthPerRoll: 100,
});
const counts = () => ({
  rolls: db.dump(Roll).length, tx: db.dump(Transaction).length,
});

before(() => db.install());
after(() => db.uninstall());
beforeEach(async () => {
  db.reset();
  product = await db.seed(Product, productDoc());
  vendor = await db.seed(Vendor, { name: "Motobond Supplier Co" });
});

describe("Stock In: happy path", () => {
  test("creates one available roll + one STOCK_IN transaction per roll", async () => {
    const res = await stockIn({ ...base(), invoiceNumber: "INV-7", notes: "first lot" });
    assert.equal(res.rollsAdded, 3);
    assert.equal(res.totalLengthAdded, 300);

    const rolls = db.dump(Roll);
    const txs = db.dump(Transaction);
    assert.equal(rolls.length, 3);
    assert.equal(txs.length, 3);
    for (const r of rolls) {
      assert.equal(r.originalLength, 100);
      assert.equal(r.remainingLength, 100);
      assert.equal(r.status, "available");
      assert.equal(String(r.vendorId), String(vendor._id));
      assert.match(r.rollId, /^MB-PE-10-[0-9A-F]{6}-00[1-3]$/);
    }
    for (const t of txs) {
      assert.equal(t.type, "STOCK_IN");
      assert.equal(t.quantity, 100);
      assert.ok(rolls.some((r) => String(r._id) === String(t.rollId)));
      assert.match(t.notes, /Invoice: INV-7 \| Vendor: Motobond Supplier Co \| first lot/);
    }
  });

  test("roll IDs are unique across receipts", async () => {
    await stockIn({ ...base(), numberOfRolls: 50 });
    await stockIn({ ...base(), numberOfRolls: 50 });
    const ids = db.dump(Roll).map((r) => r.rollId);
    assert.equal(ids.length, 100);
    assert.equal(new Set(ids).size, 100);
  });

  test("accepts fractional lengths", async () => {
    await stockIn({ ...base(), numberOfRolls: 1, lengthPerRoll: 47.5 });
    assert.equal(db.dump(Roll)[0].remainingLength, 47.5);
  });
});

describe("Stock In: validation writes nothing", () => {
  const bad = [
    ["zero rolls", { numberOfRolls: 0 }],
    ["fractional rolls", { numberOfRolls: 2.5 }],
    ["rolls as string", { numberOfRolls: "3" }],
    ["too many rolls", { numberOfRolls: 501 }],
    ["zero length", { lengthPerRoll: 0 }],
    ["negative length", { lengthPerRoll: -5 }],
    ["NaN length", { lengthPerRoll: NaN }],
    ["bad product id", { productId: "nope" }],
    ["bad vendor id", { vendorId: "nope" }],
    ["rollIds wrong count", { rollIds: ["A"] }],
    ["rollIds duplicated", { rollIds: ["a", "A", "B"] }],
  ];
  for (const [label, over] of bad) {
    test(label, async () => {
      await assert.rejects(stockIn({ ...base(), ...over }), (e) => e instanceof StockInError && e.status === 400);
      assert.deepEqual(counts(), { rolls: 0, tx: 0 });
    });
  }

  test("unknown product -> 404, nothing written", async () => {
    await assert.rejects(
      stockIn({ ...base(), productId: String(new mongoose.Types.ObjectId()) }),
      (e) => e.status === 404 && /Product/.test(e.message)
    );
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
  });

  test("unknown vendor -> 404, nothing written", async () => {
    await assert.rejects(
      stockIn({ ...base(), vendorId: String(new mongoose.Types.ObjectId()) }),
      (e) => e.status === 404 && /Vendor/.test(e.message)
    );
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
  });

  test("deactivated product -> 400, nothing written", async () => {
    const inactive = await db.seed(Product, productDoc({ sku: "mb-off", isActive: false }));
    await assert.rejects(
      stockIn({ ...base(), productId: String(inactive._id) }),
      (e) => e.status === 400 && /deactivated/.test(e.message)
    );
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
  });
});

describe("Stock In: rollback when it fails halfway", () => {
  test("transaction write fails on the 2nd of 3 -> no rolls, no transactions", async () => {
    const before = db.snapshot();
    db.failWrite({ model: "Transaction", onNth: 2 });
    await assert.rejects(stockIn(base()), /Simulated write failure/);
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
    assert.equal(db.snapshot(), before, "database must be byte-identical to before");
  });

  test("failure on the very first Roll write leaves nothing", async () => {
    db.failWrite({ model: "Roll", onNth: 1 });
    await assert.rejects(stockIn(base()), /Simulated write failure/);
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
  });

  test("failure on the LAST transaction write leaves nothing", async () => {
    db.failWrite({ model: "Transaction", onNth: 3 });
    await assert.rejects(stockIn(base()), /Simulated write failure/);
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
  });

  test("duplicate rollId mid-batch -> E11000, earlier rolls rolled back, existing roll untouched", async () => {
    await db.seed(Roll, {
      rollId: "X-2", productId: product._id, vendorId: vendor._id,
      originalLength: 100, remainingLength: 40, status: "available",
    });
    const before = db.snapshot();
    await assert.rejects(stockIn({ ...base(), rollIds: ["X-1", "X-2", "X-3"] }), (e) => e.code === 11000);
    assert.equal(db.snapshot(), before);
    const rolls = db.dump(Roll);
    assert.equal(rolls.length, 1);
    assert.equal(rolls[0].remainingLength, 40);
  });

  test("a failed receipt doesn't poison the next one", async () => {
    db.failWrite({ model: "Transaction", onNth: 1 });
    await assert.rejects(stockIn(base()));
    await stockIn(base());
    assert.deepEqual(counts(), { rolls: 3, tx: 3 });
  });
});

describe("Harness self-check (proves the stand-in can catch real bugs)", () => {
  test("a version that forgets { session } leaves orphan rolls behind", async () => {
    // Deliberately broken: same logic, but writes bypass the transaction.
    async function brokenStockIn(input) {
      const session = await mongoose.startSession();
      await session.withTransaction(async () => {
        const rolls = Array.from({ length: input.numberOfRolls }, (_, i) => ({
          rollId: `BAD-${i}`, productId: input.productId, vendorId: input.vendorId,
          originalLength: input.lengthPerRoll, remainingLength: input.lengthPerRoll,
        }));
        await Roll.insertMany(rolls); // <-- no { session }
        await Transaction.insertMany([], { session });
        throw new Error("boom");
      });
    }
    await assert.rejects(brokenStockIn(base()), /boom/);
    assert.equal(db.dump(Roll).length, 3, "harness correctly exposes the leak");
  });

  test("session writes are invisible outside until commit", async () => {
    const session = await mongoose.startSession();
    session.startTransaction();
    await Roll.insertMany([{
      rollId: "VIS-1", productId: product._id, vendorId: vendor._id,
      originalLength: 10, remainingLength: 10,
    }], { session });
    assert.equal(await Roll.countDocuments({}), 0);
    assert.equal(await Roll.countDocuments({}).session(session), 1);
    await session.commitTransaction();
    assert.equal(await Roll.countDocuments({}), 1);
  });
});

describe("POST /api/stock-in (HTTP)", () => {
  let server, url;
  before(async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/stock-in", require("../routes/stockIn"));
    await new Promise((r) => { server = app.listen(0, r); });
    url = `http://127.0.0.1:${server.address().port}/api/stock-in`;
  });
  after(() => server.close());

  const post = (body) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  test("201 on success", async () => {
    const r = await post(base());
    assert.equal(r.status, 201);
    assert.equal((await r.json()).rollsAdded, 3);
  });
  test("400 on invalid input with messages", async () => {
    const r = await post({ ...base(), lengthPerRoll: -1 });
    assert.equal(r.status, 400);
    assert.ok((await r.json()).errors.length);
  });
  test("404 on unknown product", async () => {
    const r = await post({ ...base(), productId: String(new mongoose.Types.ObjectId()) });
    assert.equal(r.status, 404);
  });
  test("409 on duplicate roll id, nothing saved", async () => {
    await post({ ...base(), numberOfRolls: 1, rollIds: ["DUP-1"] });
    const r = await post({ ...base(), numberOfRolls: 2, rollIds: ["NEW-1", "DUP-1"] });
    assert.equal(r.status, 409);
    assert.equal(db.dump(Roll).length, 1);
  });
  test("500 + nothing saved on mid-write crash", async () => {
    db.failWrite({ model: "Transaction", onNth: 2 });
    const r = await post(base());
    assert.equal(r.status, 500);
    assert.deepEqual(counts(), { rolls: 0, tx: 0 });
  });
});
