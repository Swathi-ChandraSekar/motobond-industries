const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const Product = require("../models/Product");
const svc = require("../services/inventoryService");
const { validateVendorInput } = require("../utils/validators");
const { isValidId, escapeRegex, sendError } = require("../utils/http");

// GET /api/vendors?search=
exports.getVendors = async (req, res) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search !== undefined) {
      if (typeof search !== "string") return res.status(400).json({ message: "search must be text" });
      if (search.trim()) {
        const rx = new RegExp(escapeRegex(search.trim()), "i");
        filter.$or = [{ name: rx }, { contactPerson: rx }];
      }
    }
    const vendors = await Vendor.find(filter).sort({ name: 1 }).lean();
    res.status(200).json({ count: vendors.length, data: vendors });
  } catch (err) {
    sendError(res, err);
  }
};

// GET /api/vendors/:id
exports.getVendorById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid vendor ID" });

    const vendor = await Vendor.findById(id).lean();
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });
    res.status(200).json({ data: vendor });
  } catch (err) {
    sendError(res, err);
  }
};

// POST /api/vendors
exports.createVendor = async (req, res) => {
  try {
    const { errors, data } = validateVendorInput(req.body);
    if (errors.length) return res.status(400).json({ message: "Validation failed", errors });

    const vendor = await Vendor.create(data);
    res.status(201).json({ message: "Vendor created", data: vendor });
  } catch (err) {
    sendError(res, err);
  }
};

// PUT /api/vendors/:id  (send only the fields to change)
exports.updateVendor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid vendor ID" });

    const { errors, data } = validateVendorInput(req.body, { partial: true });
    if (errors.length) return res.status(400).json({ message: "Validation failed", errors });

    const vendor = await Vendor.findById(id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    vendor.set(data);
    await vendor.save();
    res.status(200).json({ message: "Vendor updated", data: vendor });
  } catch (err) {
    sendError(res, err);
  }
};

// DELETE /api/vendors/:id  (blocked if any roll or transaction references the vendor)
exports.deleteVendor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid vendor ID" });

    const vendor = await Vendor.findById(id);
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    const [rolls, transactions] = await Promise.all([
      Roll.countDocuments({ vendorId: vendor._id }),
      Transaction.countDocuments({ vendorId: vendor._id }),
    ]);
    if (rolls || transactions) {
      return res.status(409).json({
        message:
          `Cannot delete vendor '${vendor.name}': it is linked to ${rolls} roll(s) and ` +
          `${transactions} transaction(s). Purchase history must be kept.`,
        references: { rolls, transactions },
      });
    }

    await Vendor.deleteOne({ _id: vendor._id });
    res.status(200).json({ message: "Vendor deleted" });
  } catch (err) {
    sendError(res, err);
  }
};

const RECENT_PURCHASES = 20;

// GET /api/vendors/:id/purchases
// Vendor-wise purchase history built from real STOCK_IN transactions (one per roll):
//   summary : total rolls / metres bought, number of products, first and last purchase
//   products: what was bought from this vendor, grouped by product (most metres first)
//   recent  : the latest purchases as readable rows, newest first
exports.getVendorPurchases = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid vendor ID" });

    const vendor = await Vendor.findById(id).lean();
    if (!vendor) return res.status(404).json({ message: "Vendor not found" });

    const txs = await Transaction.find({ vendorId: vendor._id, type: "STOCK_IN" })
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    const productIds = [...new Set(txs.map((t) => String(t.productId)))];
    const products = productIds.length
      ? await Product.find({ _id: { $in: productIds } }).lean()
      : [];
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const grouped = new Map();
    let totalLength = 0;
    for (const t of txs) {
      totalLength += t.quantity;
      const key = String(t.productId);
      const g = grouped.get(key) || { rolls: 0, totalLength: 0, lastPurchasedAt: t.createdAt };
      g.rolls += 1;
      g.totalLength += t.quantity;
      if (t.createdAt > g.lastPurchasedAt) g.lastPurchasedAt = t.createdAt;
      grouped.set(key, g);
    }

    const productRows = [...grouped.entries()]
      .map(([productId, g]) => {
        const p = byId.get(productId);
        return {
          productId,
          name: p ? p.name : null,
          sku: p ? p.sku : null,
          category: p ? p.category : null,
          rolls: g.rolls,
          totalLength: svc.round2(g.totalLength),
          lastPurchasedAt: g.lastPurchasedAt,
        };
      })
      .sort((a, b) => b.totalLength - a.totalLength || String(a.name).localeCompare(String(b.name)));

    res.status(200).json({
      data: {
        vendor,
        summary: {
          totalRolls: txs.length,
          totalLength: svc.round2(totalLength),
          productsPurchased: productRows.length,
          // txs are newest first
          lastPurchaseAt: txs.length ? txs[0].createdAt : null,
          firstPurchaseAt: txs.length ? txs[txs.length - 1].createdAt : null,
        },
        products: productRows,
        recent: await svc.buildMovements(txs.slice(0, RECENT_PURCHASES)),
      },
    });
  } catch (err) {
    sendError(res, err);
  }
};
