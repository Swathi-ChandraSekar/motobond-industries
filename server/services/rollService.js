/**
 * Shared roll presentation.
 *
 * Two different identifiers exist on a roll - do not mix them up:
 *   rollId : the human roll ID printed on the roll (e.g. "MB-PE-10-A1B2C3-001").
 *            Unique, always upper-case. This is what the API accepts from clients.
 *   id     : the MongoDB _id. Returned for convenience, never accepted as a roll ID.
 */
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function serializeRoll(roll, product, vendor) {
  return {
    id: String(roll._id),
    rollId: roll.rollId,
    status: roll.status,
    originalLength: roll.originalLength,
    remainingLength: round2(roll.remainingLength),
    isUsable: roll.status === "available" && roll.remainingLength > 0,
    product: product
      ? {
          productId: String(product._id),
          name: product.name,
          sku: product.sku,
          category: product.category,
          brand: product.brand || "",
          width: product.width,
          thickness: product.thickness,
          standardRollLength: product.standardRollLength,
          isActive: product.isActive,
        }
      : null,
    vendor: vendor ? { vendorId: String(vendor._id), name: vendor.name } : null,
    receivedAt: roll.createdAt,
    updatedAt: roll.updatedAt,
  };
}

const normaliseRollId = (value) => String(value).trim().toUpperCase();

module.exports = { serializeRoll, normaliseRollId, round2 };
