/**
 * Optional: loads clearly-labelled DEMO products and vendors (server/sample-data/*.json) so a fresh
 * database is not empty. Safe to re-run: existing SKUs / vendor names are skipped, nothing is overwritten
 * or deleted. Rolls are NOT created here: add stock through the Stock In page so roll IDs, STOCK_IN
 * history and inventory stay consistent.
 *
 *   node scripts/seed-sample-data.js --dry-run   # validate only, no database needed
 *   node scripts/seed-sample-data.js --confirm   # write to the database named in MONGO_URI
 */
require("dotenv").config();
const path = require("node:path");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Vendor = require("../models/Vendor");

const products = require(path.join(__dirname, "../sample-data/products.json"));
const vendors = require(path.join(__dirname, "../sample-data/vendors.json"));

async function validateAll() {
  const problems = [];
  for (const [Model, rows] of [[Product, products], [Vendor, vendors]]) {
    for (const [i, row] of rows.entries()) {
      try {
        await new Model(row).validate();
      } catch (err) {
        problems.push(`${Model.modelName}[${i}]: ${Object.values(err.errors || {}).map((e) => e.message).join("; ") || err.message}`);
      }
    }
  }
  return problems;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const problems = await validateAll();
  if (problems.length) {
    console.error("Sample data is invalid:\n" + problems.join("\n"));
    process.exit(1);
  }
  console.log(`Sample data is valid (${products.length} products, ${vendors.length} vendors).`);
  if (args.has("--dry-run") || !args.has("--confirm")) {
    console.log("Nothing written. Re-run with --confirm to write to the database in MONGO_URI.");
    return;
  }
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is not set (add it to server/.env).");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI, { dbName: "motobond_inventory" });
  let added = 0;
  let skipped = 0;
  for (const row of products) {
    const exists = await Product.findOne({ sku: row.sku.toUpperCase() });
    if (exists) skipped++;
    else { await Product.create(row); added++; }
  }
  for (const row of vendors) {
    const exists = await Vendor.findOne({ name: row.name });
    if (exists) skipped++;
    else { await Vendor.create(row); added++; }
  }
  console.log(`Done: ${added} added, ${skipped} already present (skipped).`);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("Seed failed:", e.message);
  process.exit(1);
});
