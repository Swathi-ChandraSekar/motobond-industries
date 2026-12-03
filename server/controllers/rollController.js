const Roll = require("../models/Roll");
const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const { sendError } = require("../utils/http");
const { serializeRoll, normaliseRollId } = require("../services/rollService");

// GET /api/rolls?rollId=MB-PE-10-A1B2C3-001
// Looks a roll up by its unique human roll ID (case-insensitive). Any status is returned,
// so the caller can see that a roll is damaged or exhausted.
exports.lookupRoll = async (req, res) => {
  try {
    const { rollId } = req.query;
    if (typeof rollId !== "string" || !rollId.trim()) {
      return res.status(400).json({ message: "rollId query parameter is required" });
    }
    const code = normaliseRollId(rollId);

    const roll = await Roll.findOne({ rollId: code }).lean();
    if (!roll) return res.status(404).json({ message: `Roll '${code}' not found` });

    const [product, vendor] = await Promise.all([
      Product.findById(roll.productId).lean(),
      Vendor.findById(roll.vendorId).lean(),
    ]);
    res.status(200).json({ data: serializeRoll(roll, product, vendor) });
  } catch (err) {
    sendError(res, err);
  }
};
