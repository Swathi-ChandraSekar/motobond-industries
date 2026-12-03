const express = require("express");
const c = require("../controllers/transactionController");

const router = express.Router();

router.get("/", c.getTransactions);

module.exports = router;
