const express = require("express");
const { cutRoll, CuttingError } = require("../services/cutting");

const router = express.Router();

// POST /api/cutting  { productId, rollId (human roll ID), cutLength (metres), notes? }
router.post("/", async (req, res) => {
  try {
    const result = await cutRoll(req.body || {});
    res.status(201).json({ message: "Cut recorded", data: result });
  } catch (err) {
    if (err instanceof CuttingError) {
      return res.status(err.status).json({ message: err.message, errors: err.details });
    }
    console.error("Cutting error:", err);
    res.status(500).json({ message: "Could not record the cut. Nothing was saved." });
  }
});

module.exports = router;
