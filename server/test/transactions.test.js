/** Transaction history tests. STAND-IN DATABASE (test/helpers/fakeDb.js), not MongoDB Atlas. */
const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const { createFakeDb } = require("./helpers/fakeDb");
const { stockIn } = require("../services/stockIn");
const { cutRoll } = require("../services/cutting");
const { notFound, errorHandler } = require("../middleware/errorHandler");

const db = createFakeDb();
let server, base, foam, acrylic, vendorA, vendorB;

before(async () => {
  db.install();
  const app = express();
  app.use(express.json());
  app.use("/api/transactions", require("../routes/transactionRoutes"));
  app.use("/api/dashboard", require("../routes/dashboardRoutes"));
  app.use("/api", notFound);
  app.use(errorHandler);
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server.close(); db.uninstall(); });

const get = async (q = "") => {
  const r = await fetch(`${base}/transactions${q}`);
  return { status: r.status, body: await r.json() };
};
const prod = (o) => ({
  category: "Foam", width: 10, thickness: 1, standardRollLength: 100, purchasePrice: 50, sellingPrice: 80, ...o,
});

/**
 * Real operations through the real services:
 *   Foam    <- 2 x 100 m from Alpha Traders (invoice INV-100)   => 2 STOCK_IN
 *   Acrylic <- 1 x 50 m from Beta Supplies                       => 1 STOCK_IN
 *   Foam roll 1 cut 35 m (note "Door badge")                     => 1 CUT
 */
let foamRollIds;
beforeEach(async () => {
  db.reset();
  vendorA = await db.seed(Vendor, { name: "Alpha Traders" });
  vendorB = await db.seed(Vendor, { name: "Beta Supplies" });
  foam = await db.seed(Product, prod({ name: "PE Foam Tape", sku: "foam-1" }));
  acrylic = await db.seed(Product, prod({ name: "Acrylic Tape", sku: "acr-1", category: "Acrylic" }));
  const a = await stockIn({ productId: String(foam._id), vendorId: String(vendorA._id), numberOfRolls: 2, lengthPerRoll: 100, invoiceNumber: "INV-100" });
  await stockIn({ productId: String(acrylic._id), vendorId: String(vendorB._id), numberOfRolls: 1, lengthPerRoll: 50 });
  foamRollIds = a.rollIds;
  await cutRoll({ productId: String(foam._id), rollId: foamRollIds[0], cutLength: 35, notes: "Door badge" });
});

describe("GET /api/transactions: real records", () => {
  test("returns every transaction, newest first, with readable fields", async () => {
    const r = await get();
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 4);
    assert.equal(r.body.count, 4);
    assert.equal(r.body.page, 1);
    assert.equal(r.body.totalPages, 1);
    const rows = r.body.data;
    assert.equal(rows[0].type, "CUT", "the latest operation comes first");

    const cut = rows[0];
    assert.equal(cut.quantity, 35);
    assert.equal(cut.productName, "PE Foam Tape");
    assert.equal(cut.sku, "FOAM-1");
    assert.equal(cut.rollId, foamRollIds[0]);
    assert.equal(cut.vendorName, null, "vendor only applies to STOCK_IN");
    assert.equal(cut.notes, "Door badge");
    assert.ok(!Number.isNaN(new Date(cut.createdAt).getTime()));

    const ins = rows.filter((x) => x.type === "STOCK_IN");
    assert.equal(ins.length, 3);
    assert.ok(ins.every((x) => x.quantity > 0 && x.rollId && x.vendorName && x.productName && x.sku));
    assert.deepEqual(new Set(ins.map((x) => x.vendorName)), new Set(["Alpha Traders", "Beta Supplies"]));
  });

  test("rows match what is really in the database", async () => {
    const rows = (await get()).body.data;
    const stored = db.dump(Transaction);
    assert.deepEqual(new Set(rows.map((x) => x.id)), new Set(stored.map((t) => String(t._id))));
  });

  test("shares its row shape with the dashboard's recent movements", async () => {
    const hist = (await get()).body.data[0];
    const dash = (await (await fetch(`${base}/dashboard`)).json()).data.recentMovements[0];
    assert.deepEqual(Object.keys(hist).sort(), Object.keys(dash).sort());
  });

  test("empty database -> empty page, not an error", async () => {
    db.reset();
    const r = await get();
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data, []);
    assert.equal(r.body.total, 0);
    assert.equal(r.body.totalPages, 0);
  });
});

describe("GET /api/transactions: type filter", () => {
  test("CUT / STOCK_IN return only that type", async () => {
    const cuts = (await get("?type=CUT")).body;
    assert.equal(cuts.total, 1);
    assert.ok(cuts.data.every((x) => x.type === "CUT"));
    const ins = (await get("?type=STOCK_IN")).body;
    assert.equal(ins.total, 3);
    assert.ok(ins.data.every((x) => x.type === "STOCK_IN"));
  });
  test("ADJUSTMENT with none recorded -> empty", async () => {
    assert.equal((await get("?type=ADJUSTMENT")).body.total, 0);
  });
  test("an empty type means all types", async () => {
    assert.equal((await get("?type=")).body.total, 4);
  });
  test("unknown type -> 400", async () => {
    assert.equal((await get("?type=DELETE")).status, 400);
  });
});

describe("GET /api/transactions: search", () => {
  const ids = async (q) => (await get(q)).body.data;

  test("by product name (partial, any case)", async () => {
    const rows = await ids("?search=acrylic");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].productName, "Acrylic Tape");
  });
  test("by SKU", async () => {
    assert.equal((await ids("?search=foam-1")).length, 3);
  });
  test("by roll ID", async () => {
    const rows = await ids(`?search=${foamRollIds[0].toLowerCase()}`);
    assert.equal(rows.length, 2, "its STOCK_IN and its CUT");
    assert.ok(rows.every((x) => x.rollId === foamRollIds[0]));
  });
  test("by vendor name", async () => {
    const rows = await ids("?search=beta");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].vendorName, "Beta Supplies");
  });
  test("by notes (invoice number / cut note)", async () => {
    assert.equal((await ids("?search=INV-100")).length, 2);
    assert.equal((await ids("?search=door%20badge")).length, 1);
  });
  test("no match -> empty list", async () => {
    const r = await get("?search=zzz-nothing");
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 0);
  });
  test("regex characters in the search are treated as plain text", async () => {
    const r = await get("?search=(.*");
    assert.equal(r.status, 200);
    assert.equal(r.body.total, 0);
  });
  test("search combines with the type filter", async () => {
    const rows = await ids("?search=foam-1&type=CUT");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].type, "CUT");
  });
});

describe("GET /api/transactions: date filter", () => {
  test("a range covering today returns everything", async () => {
    assert.equal((await get("?from=2000-01-01&to=2999-12-31")).body.total, 4);
  });
  test("from in the far future -> none", async () => {
    assert.equal((await get("?from=2999-01-01")).body.total, 0);
  });
  test("to in the far past -> none", async () => {
    assert.equal((await get("?to=2000-01-01")).body.total, 0);
  });
  test("full ISO date-times are accepted", async () => {
    assert.equal((await get(`?from=${encodeURIComponent("2000-01-01T00:00:00.000Z")}`)).body.total, 4);
    assert.equal((await get(`?to=${encodeURIComponent("2999-01-01T00:00:00.000Z")}`)).body.total, 4);
  });
  test("invalid date -> 400", async () => {
    assert.equal((await get("?from=not-a-date")).status, 400);
    assert.equal((await get("?to=2026-99-99")).status, 400);
  });
  test("from after to -> 400", async () => {
    assert.equal((await get("?from=2026-12-02&to=2026-12-01")).status, 400);
  });
});

describe("GET /api/transactions: pagination", () => {
  test("pages split the results without overlap", async () => {
    const p1 = (await get("?limit=3&page=1")).body;
    const p2 = (await get("?limit=3&page=2")).body;
    assert.equal(p1.total, 4);
    assert.equal(p1.totalPages, 2);
    assert.equal(p1.data.length, 3);
    assert.equal(p2.data.length, 1);
    const all = [...p1.data, ...p2.data].map((x) => x.id);
    assert.equal(new Set(all).size, 4);
    assert.equal(p1.data[0].type, "CUT");
  });
  test("a page past the end is empty but still 200", async () => {
    const r = await get("?limit=3&page=5");
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data, []);
    assert.equal(r.body.total, 4);
  });
  test("default limit is 20", async () => {
    assert.equal((await get()).body.limit, 20);
  });
  test("invalid page / limit -> 400", async () => {
    assert.equal((await get("?page=0")).status, 400);
    assert.equal((await get("?page=abc")).status, 400);
    assert.equal((await get("?limit=0")).status, 400);
    assert.equal((await get("?limit=101")).status, 400);
  });
  test("filters and pagination work together", async () => {
    const r = (await get("?type=STOCK_IN&limit=2&page=2")).body;
    assert.equal(r.total, 3);
    assert.equal(r.data.length, 1);
    assert.equal(r.data[0].type, "STOCK_IN");
  });
});

describe("History records cuts that really happened", () => {
  test("a new cut shows up at the top of the history", async () => {
    await cutRoll({ productId: String(foam._id), rollId: foamRollIds[1], cutLength: 10 });
    const r = await get();
    assert.equal(r.body.total, 5);
    assert.equal(r.body.data[0].type, "CUT");
    assert.equal(r.body.data[0].rollId, foamRollIds[1]);
    assert.equal(r.body.data[0].quantity, 10);
  });
  test("a rejected cut adds nothing", async () => {
    await assert.rejects(cutRoll({ productId: String(foam._id), rollId: foamRollIds[1], cutLength: 1000 }));
    assert.equal((await get()).body.total, 4);
    assert.equal(db.dump(Roll).find((x) => x.rollId === foamRollIds[1]).remainingLength, 100);
  });
});
