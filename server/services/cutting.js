const mongoose = require("mongoose");
const Product = require("../models/Product");
const Vendor = require("../models/Vendor");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const { isValidId } = require("../utils/http");
const { serializeRoll, normaliseRollId, round2 } = require("./rollService");

const MAX_NOTES_LENGTH = 300;

class CuttingError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "CuttingError";
    this.status = status;
    this.details = details;
  }
}

function validateInput(input) {
  const errors = [];
  const { productId, rollId, cutLength, notes } = input;

  if (!isValidId(productId)) errors.push("productId must be a valid id");

  if (typeof rollId !== "string" || !rollId.trim()) {
    errors.push("rollId is required (the roll ID printed on the roll)");
  } else if (rollId.trim().length > 100) {
    errors.push("rollId is too long");
  }

  if (typeof cutLength !== "number" || !Number.isFinite(cutLength)) {
    errors.push("cutLength must be a number");
  } else if (cutLength <= 0) {
    errors.push("cutLength must be greater than 0");
  } else if (round2(cutLength) !== cutLength) {
    errors.push("cutLength can have at most 2 decimal places");
  }

  if (notes !== undefined && notes !== null) {
    if (typeof notes !== "string") errors.push("notes must be text");
    else if (notes.trim().length > MAX_NOTES_LENGTH) {
      errors.push(`notes must be at most ${MAX_NOTES_LENGTH} characters`);
    }
  }
  return errors;
}

/**
 * Cut `cutLength` metres from one roll, all-or-nothing.
 *
 * input: { productId (Mongo id), rollId (human roll ID), cutLength (metres), notes? }
 *
 * Inside ONE Mongo transaction it: checks product + roll, checks the roll belongs
 * to the product and is cuttable, updates the SAME roll's remainingLength
 * (marking it "exhausted" at 0) and writes a CUT transaction. If anything throws,
 * Mongo aborts and nothing is saved.
 */
async function cutRoll(input = {}) {
  const errors = validateInput(input);
  if (errors.length) throw new CuttingError(400, "Validation failed", errors);

  const { productId, cutLength } = input;
  const rollCode = normaliseRollId(input.rollId);
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const product = await Product.findById(productId).session(session).lean();
      if (!product) throw new CuttingError(404, "Product not found");

      const roll = await Roll.findOne({ rollId: rollCode }).session(session).lean();
      if (!roll) throw new CuttingError(404, `Roll '${rollCode}' not found`);

      if (String(roll.productId) !== String(product._id)) {
        throw new CuttingError(400, `Roll '${roll.rollId}' does not belong to product '${product.sku}'`);
      }
      if (roll.status === "damaged") {
        throw new CuttingError(409, `Roll '${roll.rollId}' is damaged and cannot be cut`);
      }
      if (roll.status === "exhausted") {
        throw new CuttingError(409, `Roll '${roll.rollId}' is exhausted and cannot be cut`);
      }

      const remaining = round2(roll.remainingLength);
      if (remaining <= 0) throw new CuttingError(409, `Roll '${roll.rollId}' has no tape left`);
      if (cutLength > remaining) {
        throw new CuttingError(
          400,
          `Cut length (${cutLength} m) is more than the ${remaining} m left on roll '${roll.rollId}'`
        );
      }

      const newRemaining = round2(remaining - cutLength);
      const newStatus = newRemaining === 0 ? "exhausted" : "available";

      // The filter repeats what we read (status + remainingLength): if another request
      // changed the roll in the meantime, nothing matches and we abort instead of
      // overwriting. Mongo also aborts one of two concurrent transactions on write conflict.
      const updated = await Roll.findOneAndUpdate(
        { _id: roll._id, status: "available", remainingLength: roll.remainingLength },
        { $set: { remainingLength: newRemaining, status: newStatus } },
        { returnDocument: "after", session }
      ).lean();
      if (!updated) {
        throw new CuttingError(409, "This roll was changed by someone else. Reload it and try again.");
      }

      const [tx] = await Transaction.create(
        [{ productId: product._id, rollId: roll._id, vendorId: null, type: "CUT", quantity: cutLength, notes }],
        { session }
      );

      const vendor = await Vendor.findById(roll.vendorId).session(session).lean();

      // Assigned inside the callback: Mongo may re-run it on a transient error.
      result = {
        roll: serializeRoll(updated, product, vendor),
        transaction: {
          id: String(tx._id),
          type: "CUT",
          quantity: cutLength,
          notes,
          createdAt: tx.createdAt,
        },
      };
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { cutRoll, CuttingError, MAX_NOTES_LENGTH };
