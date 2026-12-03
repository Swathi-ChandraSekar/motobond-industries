const Product = require("../models/Product");
const Roll = require("../models/Roll");
const Transaction = require("../models/Transaction");
const { validateProductInput } = require("../utils/validators");
const { isValidId, escapeRegex, sendError } = require("../utils/http");

const skuTaken = (sku, excludeId) => {
  const filter = { sku };
  if (excludeId) filter._id = { $ne: excludeId };
  return Product.findOne(filter).lean();
};
const duplicateSku = (res, sku) =>
  res.status(409).json({ message: `SKU '${sku}' already exists. Use a different SKU.` });

// GET /api/products?search=&category=&isActive=true|false
exports.getProducts = async (req, res) => {
  try {
    const { search, category, isActive } = req.query;
    const filter = {};

    if (search !== undefined) {
      if (typeof search !== "string") return res.status(400).json({ message: "search must be text" });
      if (search.trim()) {
        const rx = new RegExp(escapeRegex(search.trim()), "i");
        filter.$or = [{ name: rx }, { sku: rx }];
      }
    }
    if (category !== undefined) {
      if (typeof category !== "string") return res.status(400).json({ message: "category must be text" });
      if (category.trim()) filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, "i");
    }
    if (isActive !== undefined) {
      if (isActive !== "true" && isActive !== "false") {
        return res.status(400).json({ message: "isActive must be 'true' or 'false'" });
      }
      filter.isActive = isActive === "true";
    }

    const products = await Product.find(filter).sort({ name: 1 }).lean();
    res.status(200).json({ count: products.length, data: products });
  } catch (err) {
    sendError(res, err);
  }
};

// GET /api/products/:id
exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid product ID" });

    const product = await Product.findById(id).lean();
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.status(200).json({ data: product });
  } catch (err) {
    sendError(res, err);
  }
};

// POST /api/products
exports.createProduct = async (req, res) => {
  try {
    const { errors, data } = validateProductInput(req.body);
    if (errors.length) return res.status(400).json({ message: "Validation failed", errors });

    if (await skuTaken(data.sku)) return duplicateSku(res, data.sku);

    const product = await Product.create(data);
    res.status(201).json({ message: "Product created", data: product });
  } catch (err) {
    // Two requests with the same SKU at the same moment: the unique index catches the second
    sendError(res, err, { duplicateMessage: "SKU already exists. Use a different SKU." });
  }
};

// PUT /api/products/:id  (send only the fields to change)
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid product ID" });

    const { errors, data } = validateProductInput(req.body, { partial: true });
    if (errors.length) return res.status(400).json({ message: "Validation failed", errors });

    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: "Product not found" });

    if (data.sku && data.sku !== product.sku && (await skuTaken(data.sku, product._id))) {
      return duplicateSku(res, data.sku);
    }

    product.set(data);
    await product.save();
    res.status(200).json({ message: "Product updated", data: product });
  } catch (err) {
    sendError(res, err, { duplicateMessage: "SKU already exists. Use a different SKU." });
  }
};

// DELETE /api/products/:id             -> deactivate (default, keeps history intact)
// DELETE /api/products/:id?permanent=true -> remove, only if no roll/transaction uses it
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: "Invalid product ID" });

    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: "Product not found" });

    if (req.query.permanent === "true") {
      const [rolls, transactions] = await Promise.all([
        Roll.countDocuments({ productId: product._id }),
        Transaction.countDocuments({ productId: product._id }),
      ]);
      if (rolls || transactions) {
        return res.status(409).json({
          message:
            `Cannot permanently delete '${product.sku}': it is used by ${rolls} roll(s) and ` +
            `${transactions} transaction(s). Deactivate it instead (DELETE without ?permanent=true).`,
          references: { rolls, transactions },
        });
      }
      await Product.deleteOne({ _id: product._id });
      return res.status(200).json({ message: "Product permanently deleted" });
    }

    if (!product.isActive) {
      return res.status(200).json({ message: "Product is already deactivated", data: product });
    }
    product.isActive = false;
    await product.save();
    res.status(200).json({
      message: "Product deactivated. Existing rolls and history are kept.",
      data: product,
    });
  } catch (err) {
    sendError(res, err);
  }
};
