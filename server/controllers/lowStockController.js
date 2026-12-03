const { sendError } = require("../utils/http");
const svc = require("../services/inventoryService");

// GET /api/low-stock
// Active products whose usable roll count is below their minimumStock.
exports.getLowStock = async (req, res) => {
  try {
    const data = await svc.getLowStockProducts();
    res.status(200).json({ count: data.length, data });
  } catch (err) {
    sendError(res, err);
  }
};
