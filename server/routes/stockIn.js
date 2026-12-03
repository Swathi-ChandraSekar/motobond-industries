const express = require("express");
const { stockIn, StockInError } = require("../services/stockIn");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const result = await stockIn(req.body);
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof StockInError) {
      return res.status(err.status).json({ message: err.message, errors: err.details });
    }
    if (err && err.name === "ValidationError") {
      return res.status(400).json({
        message: "Validation failed",
        errors: Object.values(err.errors).map((e) => e.message),
      });
    }
    if (err && err.code === 11000) {
      return res.status(409).json({ message: "Duplicate roll ID; nothing was saved" });
    }
    console.error("Stock In error:", err);
    res.status(500).json({ message: "Could not record stock. Nothing was saved." });
  }
});

module.exports = router;
