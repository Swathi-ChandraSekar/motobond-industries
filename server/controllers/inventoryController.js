const Product = require("../models/Product");
const Roll = require("../models/Roll");
const Vendor = require("../models/Vendor");
const { isValidId, sendError } = require("../utils/http");
const svc = require("../services/inventoryService");

const ROLL_STATUS_FILTERS = ["available", "damaged", "exhausted", "all"];

// GET /api/inventory?search=&category=&isActive=true|false
// Every matching product with its usable roll count and remaining metres.
exports.getInventory = async (req, res) => {
  try {
    const parsed = svc.parseProductFilter(req.query);
    if (parsed.error) return res.status(400).json({ message: parsed.error });

    const [products, statsMap] = await Promise.all([
      Product.find(parsed.filter).sort({ name: 1 }).lean(),
      svc.getUsableStockByProduct(),
    ]);

    const data = products.map((p) => svc.buildInventoryRow(p, svc.statsFor(statsMap, p._id)));
    const totals = {
      availableRolls: data.reduce((s, r) => s + r.availableRolls, 0),
      totalRemainingLength: svc.round2(data.reduce((s, r) => s + r.totalRemainingLength, 0)),
    };
    res.status(200).json({ count: data.length, totals, data });
  } catch (err) {
    sendError(res, err);
  }
};

// GET /api/inventory/:productId?status=available|damaged|exhausted|all
// One product, its usable-stock summary, and its individual rolls.
// The summary always counts usable rolls only; `status` only filters the roll list.
exports.getProductInventory = async (req, res) => {
  try {
    const { productId } = req.params;
    if (!isValidId(productId)) return res.status(400).json({ message: "Invalid product ID" });

    const { status = "all" } = req.query;
    if (typeof status !== "string" || !ROLL_STATUS_FILTERS.includes(status)) {
      return res
        .status(400)
        .json({ message: `status must be one of: ${ROLL_STATUS_FILTERS.join(", ")}` });
    }

    const product = await Product.findById(productId).lean();
    if (!product) return res.status(404).json({ message: "Product not found" });

    const rollFilter = { productId: product._id };
    if (status !== "all") rollFilter.status = status;

    const [statsMap, rolls] = await Promise.all([
      svc.getUsableStockByProduct(productId),
      // "available" sorts before "damaged" and "exhausted"; oldest roll first within a status
      Roll.find(rollFilter).sort({ status: 1, createdAt: 1, _id: 1 }).lean(),
    ]);

    const vendorIds = [...new Set(rolls.map((r) => String(r.vendorId)))];
    const vendors = vendorIds.length
      ? await Vendor.find({ _id: { $in: vendorIds } }).select("name").lean()
      : [];
    const vendorName = new Map(vendors.map((v) => [String(v._id), v.name]));

    const stats = svc.statsFor(statsMap, product._id);
    const row = svc.buildInventoryRow(product, stats);

    res.status(200).json({
      data: {
        product: {
          productId: row.productId,
          name: row.name,
          sku: row.sku,
          category: row.category,
          brand: row.brand,
          width: row.width,
          thickness: row.thickness,
          standardRollLength: row.standardRollLength,
          minimumStock: row.minimumStock,
          isActive: row.isActive,
        },
        summary: {
          availableRolls: row.availableRolls,
          totalRemainingLength: row.totalRemainingLength,
          stockValue: row.stockValue,
          isLowStock: row.isLowStock,
          rollsListed: rolls.length,
          statusFilter: status,
        },
        rolls: rolls.map((r) => ({
          id: String(r._id),
          rollId: r.rollId,
          originalLength: r.originalLength,
          remainingLength: svc.round2(r.remainingLength),
          status: r.status,
          isUsable: r.status === "available" && r.remainingLength > 0,
          vendorId: String(r.vendorId),
          vendorName: vendorName.get(String(r.vendorId)) ?? null,
          receivedAt: r.createdAt,
          updatedAt: r.updatedAt,
        })),
      },
    });
  } catch (err) {
    sendError(res, err);
  }
};
