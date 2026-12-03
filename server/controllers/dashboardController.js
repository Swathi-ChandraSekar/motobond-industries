const Product = require("../models/Product");
const { sendError } = require("../utils/http");
const { getPriceBasis } = require("../config/inventory");
const svc = require("../services/inventoryService");

const DEFAULT_RECENT = 10;
const MAX_RECENT = 50;

// GET /api/dashboard?recentLimit=10
exports.getDashboard = async (req, res) => {
  try {
    let recentLimit = DEFAULT_RECENT;
    if (req.query.recentLimit !== undefined) {
      const raw = req.query.recentLimit;
      if (typeof raw !== "string" || !/^\d+$/.test(raw) || +raw < 1 || +raw > MAX_RECENT) {
        return res.status(400).json({ message: `recentLimit must be a whole number from 1 to ${MAX_RECENT}` });
      }
      recentLimit = +raw;
    }

    const [products, statsMap, lowStockProducts, recentMovements] = await Promise.all([
      Product.find({}).select("isActive purchasePrice").lean(),
      svc.getUsableStockByProduct(),
      svc.getLowStockProducts(),
      svc.getRecentMovements(recentLimit),
    ]);

    // Totals come from usable rolls only (available and > 0 m), across all products
    let totalAvailableRolls = 0;
    let totalUsableMetres = 0;
    for (const s of statsMap.values()) {
      totalAvailableRolls += s.availableRolls;
      totalUsableMetres += s.totalRemainingLength;
    }
    const totalStockValue = products.reduce(
      (sum, p) => sum + svc.stockValue(p, svc.statsFor(statsMap, p._id)),
      0
    );

    res.status(200).json({
      data: {
        totalActiveProducts: products.filter((p) => p.isActive).length,
        totalAvailableRolls,
        totalUsableMetres: svc.round2(totalUsableMetres),
        totalStockValue: svc.round2(totalStockValue),
        lowStockCount: lowStockProducts.length,
        lowStockProducts,
        recentMovements,
        valuation: { basis: getPriceBasis(), priceField: "purchasePrice" },
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    sendError(res, err);
  }
};
