const express = require("express");
const c = require("../controllers/vendorController");

const router = express.Router();

router.get("/", c.getVendors);
router.get("/:id", c.getVendorById);
router.get("/:id/purchases", c.getVendorPurchases);
router.post("/", c.createVendor);
router.put("/:id", c.updateVendor);
router.delete("/:id", c.deleteVendor);

module.exports = router;
