/**
 * Shared inventory calculations used by the Inventory, Dashboard and
 * Low-Stock APIs, so all three always agree on what "usable stock" means.
 *
 * USABLE ROLL = status "available" AND remainingLength > 0.
 * Damaged and exhausted rolls never count toward roll counts, metres,
 * value or low-stock checks.
 */
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Roll = require("../models/Roll");
const Vendor = require("../models/Vendor");
const Transaction = require("../models/Transaction");
const { getPriceBasis } = require("../config/inventory");
const { escapeRegex } = require("../utils/http");

const USABLE_ROLL_MATCH = { status: "available", remainingLength: { $gt: 0 } };
const EMPTY_STATS = Object.freeze({ availableRolls: 0, totalRemainingLength: 0, rollEquivalents: 0 });

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * One aggregation over usable rolls, grouped by product.
 * Returns Map(productId string -> { availableRolls, totalRemainingLength, rollEquivalents }).
 * rollEquivalents = sum of remaining/original per roll (used for per-roll valuation).
 * Pass a productId (string) to limit it to one product.
 */
async function getUsableStockByProduct(productId) {
  const match = { ...USABLE_ROLL_MATCH };
  if (productId) match.productId = new mongoose.Types.ObjectId(productId); // aggregate() does not auto-cast ids

  const rows = await Roll.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$productId",
        availableRolls: { $sum: 1 },
        totalRemainingLength: { $sum: "$remainingLength" },
        rollEquivalents: {
          $sum: {
            $cond: [
              { $gt: ["$originalLength", 0] },
              { $divide: ["$remainingLength", "$originalLength"] },
              0,
            ],
          },
        },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
}

const statsFor = (map, productId) => map.get(String(productId)) || EMPTY_STATS;

// Cost value of the usable stock of one product (see config/inventory.js)
function stockValue(product, stats) {
  const price = product.purchasePrice || 0;
  return getPriceBasis() === "per_metre"
    ? price * stats.totalRemainingLength
    : price * stats.rollEquivalents;
}

// Low stock = active product with a minimum set, and fewer usable rolls than that minimum
const isLowStock = (product, stats) =>
  product.isActive === true && product.minimumStock > 0 && stats.availableRolls < product.minimumStock;

function buildInventoryRow(product, stats) {
  return {
    productId: String(product._id),
    name: product.name,
    sku: product.sku,
    category: product.category,
    brand: product.brand || "",
    width: product.width,
    thickness: product.thickness,
    standardRollLength: product.standardRollLength,
    minimumStock: product.minimumStock,
    isActive: product.isActive,
    availableRolls: stats.availableRolls,
    totalRemainingLength: round2(stats.totalRemainingLength),
    stockValue: round2(stockValue(product, stats)),
    isLowStock: isLowStock(product, stats),
  };
}

/** Low-stock products (active only), biggest shortfall first. */
async function getLowStockProducts() {
  const [products, statsMap] = await Promise.all([
    Product.find({ isActive: true, minimumStock: { $gt: 0 } }).lean(),
    getUsableStockByProduct(),
  ]);

  return products
    .map((p) => ({ p, stats: statsFor(statsMap, p._id) }))
    .filter(({ p, stats }) => isLowStock(p, stats))
    .map(({ p, stats }) => ({
      productId: String(p._id),
      name: p.name,
      sku: p.sku,
      category: p.category,
      availableRolls: stats.availableRolls,
      minimumStock: p.minimumStock,
      shortfall: p.minimumStock - stats.availableRolls,
      totalRemainingLength: round2(stats.totalRemainingLength),
    }))
    .sort((a, b) => b.shortfall - a.shortfall || a.name.localeCompare(b.name));
}

/** Latest transactions (STOCK_IN, CUT, ADJUSTMENT), newest first, with readable names. */
async function getRecentMovements(limit = 10) {
  const txs = await Transaction.find({}).sort({ createdAt: -1, _id: -1 }).limit(limit).lean();
  return buildMovements(txs);
}

/** Turns raw transaction docs into readable rows (product, roll ID and vendor names). */
async function buildMovements(txs) {
  if (!txs.length) return [];

  const ids = (key) => [...new Set(txs.map((t) => t[key]).filter(Boolean).map(String))];
  const [products, rolls, vendors] = await Promise.all([
    Product.find({ _id: { $in: ids("productId") } }).select("name sku").lean(),
    Roll.find({ _id: { $in: ids("rollId") } }).select("rollId").lean(),
    Vendor.find({ _id: { $in: ids("vendorId") } }).select("name").lean(),
  ]);
  const byId = (list) => new Map(list.map((x) => [String(x._id), x]));
  const P = byId(products), R = byId(rolls), V = byId(vendors);

  return txs.map((t) => ({
    id: String(t._id),
    type: t.type,
    quantity: t.quantity, // metres, always positive; `type` gives the direction
    productId: String(t.productId),
    productName: P.get(String(t.productId))?.name ?? null,
    sku: P.get(String(t.productId))?.sku ?? null,
    rollId: R.get(String(t.rollId))?.rollId ?? null,
    vendorName: t.vendorId ? V.get(String(t.vendorId))?.name ?? null : null,
    notes: t.notes || "",
    createdAt: t.createdAt,
  }));
}

/** Parses ?search= &category= &isActive= into a Mongo filter. Returns { error } or { filter }. */
function parseProductFilter(query) {
  const { search, category, isActive } = query;
  const filter = {};

  if (search !== undefined) {
    if (typeof search !== "string") return { error: "search must be text" };
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ name: rx }, { sku: rx }];
    }
  }
  if (category !== undefined) {
    if (typeof category !== "string") return { error: "category must be text" };
    if (category.trim()) filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, "i");
  }
  if (isActive !== undefined) {
    if (isActive !== "true" && isActive !== "false") return { error: "isActive must be 'true' or 'false'" };
    filter.isActive = isActive === "true";
  }
  return { filter };
}

module.exports = {
  USABLE_ROLL_MATCH,
  EMPTY_STATS,
  round2,
  getUsableStockByProduct,
  statsFor,
  stockValue,
  isLowStock,
  buildInventoryRow,
  getLowStockProducts,
  getRecentMovements,
  buildMovements,
  parseProductFilter,
};
