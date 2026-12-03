const express = require("express");
const c = require("../controllers/inventoryController");

const router = express.Router();

router.get("/", c.getInventory);
router.get("/:productId", c.getProductInventory);

module.exports = router;
