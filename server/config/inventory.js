/**
 * Inventory settings.
 *
 * PRICE_BASIS decides how Product.purchasePrice is read when valuing stock:
 *   per_roll  (default) - the price is for one full roll. A roll with 35 of
 *                         100 m left is worth 35% of the price.
 *   per_metre           - the price is for one metre of tape.
 * Change it by setting PRICE_BASIS in the environment; nothing in .env is
 * required, and an invalid or missing value falls back to per_roll.
 */
const PRICE_BASES = ["per_roll", "per_metre"];

const getPriceBasis = () =>
  PRICE_BASES.includes(process.env.PRICE_BASIS) ? process.env.PRICE_BASIS : "per_roll";

module.exports = { PRICE_BASES, getPriceBasis };
