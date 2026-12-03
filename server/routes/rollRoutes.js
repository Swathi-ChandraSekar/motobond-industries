const express = require("express");
const c = require("../controllers/rollController");

const router = express.Router();

router.get("/", c.lookupRoll);

module.exports = router;
