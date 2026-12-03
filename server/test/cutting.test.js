/**
 * Tape cutting tests.
 * STAND-IN DATABASE: these run against test/helpers/fakeDb.js (in-memory, with simulated
 * Mongo transactions), NOT against MongoDB Atlas. See test/live/atlas.test.js for the
 * optional real-database run.
 */
const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const express = require("express");

const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const { createFakeDb } = require("./helpers/fakeDb");
const { cutRoll, CuttingError } = require("../services/cutting");
const { notFound, errorHandler } = require("../middleware/errorHandler");

const db = createFakeDb();
let product, other, vendor, roll;

const productDoc = (over = {}) => ({
  name: "Double Sided PE Foam Tape", sku: "mb-pe-10", category: "Foam",
  width: 10, thickness: 1, standardRollLength: 100, purchasePrice: 50, sellingPrice: 80, ...over,
});
const rollDoc = (over = {}) => ({
  rollId: "MB-PE-10-AAA111-001", productId: product._id, vendorId: vendor._id,
  originalLength: 100, remainingLength: 100, status: "available", ...over,
});
const req = (over = {}) => ({ productId: String(product._id), rollId: roll.rollId, cutLength: 35, ...over });
const rolls = () => db.dump(Roll);
const txs = () => db.dump(Transaction);

before(() => db.install());
after(() => db.uninstall());
beforeEach(async () => {
  db.reset();
  vendor = await db.seed(Vendor, { name: "Motobond Supplier Co" });
  product = await db.seed(Product, productDoc());
  other = await db.seed(Product, productDoc({ name: "Acrylic Tape", sku: "mb-ac-20" }));
  roll = await db.seed(Roll, rollDoc());
});

describe("Cutting: success", () => {
  test("100 m roll, cut 35 m -> same roll keeps 65 m and stays available", async () => {
    const res = await cutRoll({ ...req(), notes: "  Job 42  " });

    const r = rolls();
    assert.equal(r.length, 1, "no new roll is created");
    assert.equal(r[0].remainingLength, 65);
    assert.equal(r[0].originalLength, 100);
    assert.equal(r[0].status, "available");

    const t = txs();
    assert.equal(t.length, 1);
    assert.equal(t[0].type, "CUT");
    assert.equal(t[0].quantity, 35);
    assert.equal(t[0].notes, "Job 42");
    assert.equal(String(t[0].rollId), String(roll._id));
    assert.equal(String(t[0].productId), String(product._id));

    // response carries the updated roll details
    assert.equal(res.roll.rollId, "MB-PE-10-AAA111-001");
    assert.equal(res.roll.remainingLength, 65);
    assert.equal(res.roll.originalLength, 100);
    assert.equal(res.roll.status, "available");
    assert.equal(res.roll.isUsable, true);
    assert.equal(res.roll.product.sku, "MB-PE-10");
    assert.equal(res.roll.vendor.name, "Motobond Supplier Co");
    assert.equal(res.transaction.type, "CUT");
    assert.equal(res.transaction.quantity, 35);
    assert.equal(res.transaction.id, String(t[0]._id));
  });

  test("cutting exactly the remaining length marks the roll exhausted", async () => {
    await cutRoll(req({ cutLength: 40 }));
    const res = await cutRoll(req({ cutLength: 60 }));
    assert.equal(rolls()[0].remainingLength, 0);
    assert.equal(rolls()[0].status, "exhausted");
    assert.equal(res.roll.status, "exhausted");
    assert.equal(res.roll.isUsable, false);
    assert.equal(txs().length, 2);
  });

  test("decimal lengths do not drift (99.99 - 3 x 33.33 = 0 exactly)", async () => {
    await db.seed(Roll, rollDoc({ rollId: "MB-PE-10-AAA111-002", originalLength: 99.99, remainingLength: 99.99 }));
    for (let i = 0; i < 3; i++) await cutRoll(req({ rollId: "MB-PE-10-AAA111-002", cutLength: 33.33 }));
    const r = rolls().find((x) => x.rollId === "MB-PE-10-AAA111-002");
    assert.equal(r.remainingLength, 0);
    assert.equal(r.status, "exhausted");
  });

  test("roll ID is matched case-insensitively and trimmed", async () => {
    const res = await cutRoll(req({ rollId: "  mb-pe-10-aaa111-001 " }));
    assert.equal(res.roll.rollId, "MB-PE-10-AAA111-001");
  });
});

describe("Cutting: rejected lengths change nothing", () => {
  const bad = [
    ["zero", { cutLength: 0 }, /greater than 0/],
    ["negative", { cutLength: -5 }, /greater than 0/],
    ["a string", { cutLength: "10" }, /must be a number/],
    ["NaN", { cutLength: NaN }, /must be a number/],
    ["missing", { cutLength: undefined }, /must be a number/],
    ["3 decimal places", { cutLength: 1.234 }, /2 decimal/],
  ];
  for (const [name, over, msg] of bad) {
    test(`${name} -> 400`, async () => {
      const before = db.snapshot();
      await assert.rejects(cutRoll(req(over)), (e) => {
        assert.ok(e instanceof CuttingError);
        assert.equal(e.status, 400);
        assert.match(e.details.join(" "), msg);
        return true;
      });
      assert.equal(db.snapshot(), before);
    });
  }

  test("more than the roll has -> 400, roll untouched", async () => {
    await cutRoll(req({ cutLength: 70 })); // 30 m left
    const before = db.snapshot();
    await assert.rejects(cutRoll(req({ cutLength: 30.01 })), (e) => e.status === 400 && /more than the 30 m left/.test(e.message));
    assert.equal(db.snapshot(), before);
    assert.equal(rolls()[0].remainingLength, 30);
  });

  test("notes longer than 300 characters -> 400", async () => {
    await assert.rejects(cutRoll(req({ notes: "x".repeat(301) })), (e) => e.status === 400);
    assert.equal(txs().length, 0);
  });
});

describe("Cutting: unusable rolls", () => {
  test("damaged roll -> 409, nothing written", async () => {
    await db.seed(Roll, rollDoc({ rollId: "DMG-1", status: "damaged", remainingLength: 50 }));
    const before = db.snapshot();
    await assert.rejects(cutRoll(req({ rollId: "DMG-1", cutLength: 10 })), (e) => e.status === 409 && /damaged/.test(e.message));
    assert.equal(db.snapshot(), before);
  });

  test("exhausted roll -> 409, nothing written", async () => {
    await db.seed(Roll, rollDoc({ rollId: "EXH-1", status: "exhausted", remainingLength: 0 }));
    const before = db.snapshot();
    await assert.rejects(cutRoll(req({ rollId: "EXH-1", cutLength: 1 })), (e) => e.status === 409 && /exhausted/.test(e.message));
    assert.equal(db.snapshot(), before);
  });

  test("an exhausted roll cannot be cut again after its last cut", async () => {
    await cutRoll(req({ cutLength: 100 }));
    await assert.rejects(cutRoll(req({ cutLength: 1 })), (e) => e.status === 409);
    assert.equal(txs().length, 1);
  });
});

describe("Cutting: invalid identifiers", () => {
  const notFoundId = () => String(new mongoose.Types.ObjectId());

  test("malformed productId -> 400", async () => {
    await assert.rejects(cutRoll(req({ productId: "abc" })), (e) => e.status === 400 && /productId/.test(e.details.join()));
  });
  test("a 12-character string is not accepted as a productId", async () => {
    await assert.rejects(cutRoll(req({ productId: "abcdefghijkl" })), (e) => e.status === 400);
  });
  test("unknown productId -> 404", async () => {
    await assert.rejects(cutRoll(req({ productId: notFoundId() })), (e) => e.status === 404 && /Product/.test(e.message));
  });
  test("missing / blank rollId -> 400", async () => {
    await assert.rejects(cutRoll(req({ rollId: undefined })), (e) => e.status === 400);
    await assert.rejects(cutRoll(req({ rollId: "   " })), (e) => e.status === 400);
  });
  test("unknown rollId -> 404", async () => {
    await assert.rejects(cutRoll(req({ rollId: "NOPE-1" })), (e) => e.status === 404 && /NOPE-1/.test(e.message));
  });
  test("the roll's MongoDB _id is NOT accepted as a roll ID", async () => {
    await assert.rejects(cutRoll(req({ rollId: String(roll._id) })), (e) => e.status === 404);
    assert.equal(rolls()[0].remainingLength, 100);
  });
  test("roll belonging to a different product -> 400, nothing written", async () => {
    const before = db.snapshot();
    await assert.rejects(cutRoll(req({ productId: String(other._id) })), (e) => e.status === 400 && /does not belong/.test(e.message));
    assert.equal(db.snapshot(), before);
  });
  test("calling with no body -> 400", async () => {
    await assert.rejects(cutRoll(), (e) => e.status === 400);
  });
});

describe("Cutting: rollback when a write fails", () => {
  test("CUT transaction insert fails -> the roll keeps its full length", async () => {
    const before = db.snapshot();
    db.failWrite({ model: "Transaction", onNth: 1 });
    await assert.rejects(cutRoll(req()), /Simulated write failure/);
    assert.equal(db.snapshot(), before);
    assert.equal(rolls()[0].remainingLength, 100);
    assert.equal(txs().length, 0);
  });

  test("roll update fails -> no CUT transaction is left behind", async () => {
    const before = db.snapshot();
    db.failWrite({ model: "Roll", onNth: 1 });
    await assert.rejects(cutRoll(req()), /Simulated write failure/);
    assert.equal(db.snapshot(), before);
  });

  test("a failed cut does not poison the next one", async () => {
    db.failWrite({ model: "Transaction", onNth: 1 });
    await assert.rejects(cutRoll(req()));
    await cutRoll(req());
    assert.equal(rolls()[0].remainingLength, 65);
    assert.equal(txs().length, 1);
  });

  test("harness self-check: an update that forgets { session } leaks (so the tests above are meaningful)", async () => {
    async function brokenCut() {
      const session = await mongoose.startSession();
      await session.withTransaction(async () => {
        await Roll.updateOne({ _id: roll._id }, { $set: { remainingLength: 65 } }); // <-- no { session }
        throw new Error("boom");
      });
    }
    await assert.rejects(brokenCut(), /boom/);
    assert.equal(rolls()[0].remainingLength, 65, "harness correctly exposes the leak");
  });
});

describe("POST /api/cutting (HTTP)", () => {
  let server, url;
  before(async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/cutting", require("../routes/cutting"));
    app.use("/api/inventory", require("../routes/inventoryRoutes"));
    app.use("/api", notFound);
    app.use(errorHandler);
    await new Promise((r) => { server = app.listen(0, r); });
    url = `http://127.0.0.1:${server.address().port}/api`;
  });
  after(() => server.close());

  const post = async (body) => {
    const r = await fetch(`${url}/cutting`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const inventory = async () => (await (await fetch(`${url}/inventory/${product._id}`)).json()).data;

  test("201 with the updated roll details", async () => {
    const r = await post(req({ notes: "Door badge" }));
    assert.equal(r.status, 201);
    assert.equal(r.body.data.roll.remainingLength, 65);
    assert.equal(r.body.data.roll.rollId, "MB-PE-10-AAA111-001");
    assert.equal(r.body.data.transaction.type, "CUT");
  });

  test("inventory reflects the cut immediately (what the frontend refetches)", async () => {
    await post(req({ cutLength: 35 }));
    let inv = await inventory();
    assert.equal(inv.summary.availableRolls, 1);
    assert.equal(inv.summary.totalRemainingLength, 65);
    assert.equal(inv.rolls[0].remainingLength, 65);

    await post(req({ cutLength: 65 }));
    inv = await inventory();
    assert.equal(inv.summary.availableRolls, 0);
    assert.equal(inv.summary.totalRemainingLength, 0);
    assert.equal(inv.rolls[0].status, "exhausted");
  });

  test("400 for a bad length, with messages", async () => {
    const r = await post(req({ cutLength: -1 }));
    assert.equal(r.status, 400);
    assert.ok(r.body.errors.length);
  });
  test("400 for a roll that is too short", async () => {
    assert.equal((await post(req({ cutLength: 101 }))).status, 400);
  });
  test("404 for an unknown roll, 404 for an unknown product", async () => {
    assert.equal((await post(req({ rollId: "NOPE" }))).status, 404);
    assert.equal((await post(req({ productId: String(new mongoose.Types.ObjectId()) }))).status, 404);
  });
  test("409 for a damaged roll", async () => {
    await db.seed(Roll, rollDoc({ rollId: "DMG-9", status: "damaged" }));
    assert.equal((await post(req({ rollId: "DMG-9", cutLength: 1 }))).status, 409);
  });
  test("500 and nothing saved when a write crashes midway", async () => {
    const before = db.snapshot();
    db.failWrite({ model: "Transaction", onNth: 1 });
    const r = await post(req());
    assert.equal(r.status, 500);
    assert.match(r.body.message, /Nothing was saved/);
    assert.equal(db.snapshot(), before);
  });
  test("malformed JSON -> 400 JSON error", async () => {
    const r = await fetch(`${url}/cutting`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
    assert.equal(r.status, 400);
  });
});
