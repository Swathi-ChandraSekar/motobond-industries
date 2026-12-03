const mongoose = require("mongoose");
const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");

const MAX_ROLLS_PER_RECEIPT = 500;

class StockInError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "StockInError";
    this.status = status;
    this.details = details;
  }
}

const isId = (v) => typeof v === "string" && mongoose.isValidObjectId(v);

function validateInput(input) {
  const errors = [];
  const { productId, vendorId, numberOfRolls, lengthPerRoll, rollIds } = input;

  if (!isId(productId)) errors.push("productId must be a valid id");
  if (!isId(vendorId)) errors.push("vendorId must be a valid id");

  if (
    !Number.isInteger(numberOfRolls) ||
    numberOfRolls < 1 ||
    numberOfRolls > MAX_ROLLS_PER_RECEIPT
  ) {
    errors.push(
      `numberOfRolls must be a whole number between 1 and ${MAX_ROLLS_PER_RECEIPT}`
    );
  }
  if (
    typeof lengthPerRoll !== "number" ||
    !Number.isFinite(lengthPerRoll) ||
    lengthPerRoll <= 0
  ) {
    errors.push("lengthPerRoll must be a number greater than 0");
  }
  if (rollIds !== undefined) {
    if (
      !Array.isArray(rollIds) ||
      rollIds.length !== numberOfRolls ||
      rollIds.some((r) => typeof r !== "string" || !r.trim())
    ) {
      errors.push("rollIds, if given, must be one non-empty string per roll");
    } else if (new Set(rollIds.map((r) => r.trim().toUpperCase())).size !== rollIds.length) {
      errors.push("rollIds contains duplicates");
    }
  }
  return errors;
}

function generateRollIds(sku, count) {
  const batch = new mongoose.Types.ObjectId().toString().slice(-6).toUpperCase();
  return Array.from(
    { length: count },
    (_, i) => `${sku}-${batch}-${String(i + 1).padStart(3, "0")}`
  );
}

/**
 * Receive `numberOfRolls` rolls of `lengthPerRoll` metres for a product.
 * Creates one Roll and one STOCK_IN Transaction per roll, all-or-nothing.
 */
async function stockIn(input = {}) {
  const errors = validateInput(input);
  if (errors.length) throw new StockInError(400, "Validation failed", errors);

  const { productId, vendorId, numberOfRolls, lengthPerRoll, invoiceNumber, notes } = input;

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const product = await Product.findById(productId).session(session).lean();
      if (!product) throw new StockInError(404, "Product not found");
      if (!product.isActive) throw new StockInError(400, "Product is deactivated");

      const vendor = await Vendor.findById(vendorId).session(session).lean();
      if (!vendor) throw new StockInError(404, "Vendor not found");

      const rollIds = input.rollIds || generateRollIds(product.sku, numberOfRolls);
      const note = [
        invoiceNumber ? `Invoice: ${String(invoiceNumber).trim()}` : null,
        `Vendor: ${vendor.name}`,
        notes ? String(notes).trim() : null,
      ]
        .filter(Boolean)
        .join(" | ");

      const rollDocs = rollIds.map((rollId) => ({
        _id: new mongoose.Types.ObjectId(),
        rollId,
        productId: product._id,
        vendorId: vendor._id,
        originalLength: lengthPerRoll,
        remainingLength: lengthPerRoll,
        status: "available",
      }));
      const txDocs = rollDocs.map((r) => ({
        productId: product._id,
        rollId: r._id,
        vendorId: vendor._id,
        type: "STOCK_IN",
        quantity: lengthPerRoll,
        notes: note,
      }));

      await Roll.insertMany(rollDocs, { session });
      await Transaction.insertMany(txDocs, { session });

      // Assigned inside the callback: Mongo may re-run it on a transient error.
      result = {
        productId: String(product._id),
        sku: product.sku,
        rollsAdded: rollDocs.length,
        lengthPerRoll,
        totalLengthAdded: rollDocs.length * lengthPerRoll,
        rollIds: rollDocs.map((r) => r.rollId.toUpperCase()),
      };
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { stockIn, StockInError, MAX_ROLLS_PER_RECEIPT };
