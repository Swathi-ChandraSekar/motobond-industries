const express = require("express");
const c = require("../controllers/lowStockController");

const router = express.Router();

router.get("/", c.getLowStock);

module.exports = router;
