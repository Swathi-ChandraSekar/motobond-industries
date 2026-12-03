const Product = require("../models/Product");
const Roll = require("../models/Roll");
const Vendor = require("../models/Vendor");
const Transaction = require("../models/Transaction");
const { escapeRegex, sendError } = require("../utils/http");
const svc = require("../services/inventoryService");

const TYPES = ["STOCK_IN", "CUT", "ADJUSTMENT"];
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// "2026-12-01" -> that UTC day (start for `from`, end for `to`); full ISO datetimes are used as given.
function parseDate(raw, endOfDay) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const value = raw.trim();
  const d = DATE_ONLY.test(value)
    ? new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`)
    : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parsePositiveInt(raw, name, fallback, max) {
  if (raw === undefined) return { value: fallback };
  if (typeof raw !== "string" || !/^\d+$/.test(raw) || +raw < 1 || (max && +raw > max)) {
    return { error: `${name} must be a whole number from 1${max ? ` to ${max}` : ""}` };
  }
  return { value: +raw };
}

// GET /api/transactions?search=&type=&from=&to=&page=1&limit=20
// Real transaction records, newest first.
//   search : product name, SKU, roll ID, vendor name or notes (partial, case-insensitive)
//   type   : STOCK_IN | CUT | ADJUSTMENT
//   from/to: YYYY-MM-DD (UTC day) or a full ISO date-time, both ends inclusive
exports.getTransactions = async (req, res) => {
  try {
    const { search, type, from, to } = req.query;

    const page = parsePositiveInt(req.query.page, "page", 1);
    if (page.error) return res.status(400).json({ message: page.error });
    const limit = parsePositiveInt(req.query.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);
    if (limit.error) return res.status(400).json({ message: limit.error });

    const filter = {};

    if (type !== undefined && type !== "") {
      if (typeof type !== "string" || !TYPES.includes(type)) {
        return res.status(400).json({ message: `type must be one of: ${TYPES.join(", ")}` });
      }
      filter.type = type;
    }

    const fromDate = from === undefined || from === "" ? null : parseDate(from, false);
    const toDate = to === undefined || to === "" ? null : parseDate(to, true);
    if (from !== undefined && from !== "" && !fromDate) return res.status(400).json({ message: "from is not a valid date" });
    if (to !== undefined && to !== "" && !toDate) return res.status(400).json({ message: "to is not a valid date" });
    if (fromDate && toDate && fromDate > toDate) return res.status(400).json({ message: "from must not be after to" });
    if (fromDate || toDate) {
      filter.createdAt = {};
      if (fromDate) filter.createdAt.$gte = fromDate;
      if (toDate) filter.createdAt.$lte = toDate;
    }

    if (search !== undefined) {
      if (typeof search !== "string") return res.status(400).json({ message: "search must be text" });
      if (search.length > 100) return res.status(400).json({ message: "search is too long" });
      if (search.trim()) {
        const rx = new RegExp(escapeRegex(search.trim()), "i");
        const [products, rolls, vendors] = await Promise.all([
          Product.find({ $or: [{ name: rx }, { sku: rx }] }).select("_id").lean(),
          Roll.find({ rollId: rx }).select("_id").lean(),
          Vendor.find({ name: rx }).select("_id").lean(),
        ]);
        filter.$or = [
          { productId: { $in: products.map((p) => p._id) } },
          { rollId: { $in: rolls.map((r) => r._id) } },
          { vendorId: { $in: vendors.map((v) => v._id) } },
          { notes: rx },
        ];
      }
    }

    const [total, txs] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page.value - 1) * limit.value)
        .limit(limit.value)
        .lean(),
    ]);
    const data = await svc.buildMovements(txs);

    res.status(200).json({
      count: data.length,
      total,
      page: page.value,
      limit: limit.value,
      totalPages: Math.ceil(total / limit.value),
      data,
    });
  } catch (err) {
    sendError(res, err);
  }
};
