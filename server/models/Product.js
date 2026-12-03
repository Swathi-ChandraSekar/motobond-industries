const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    sku: {
      type: String,
      required: [true, "SKU is required"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
    },
    width: {
      type: Number, // in millimetres
      required: [true, "Width is required"],
      min: [0, "Width cannot be negative"],
    },
    thickness: {
      type: Number, // in millimetres
      required: [true, "Thickness is required"],
      min: [0, "Thickness cannot be negative"],
    },
    brand: {
      type: String,
      trim: true,
      default: "",
    },
    standardRollLength: {
      type: Number, // in metres
      required: [true, "Standard roll length is required"],
      min: [0, "Standard roll length cannot be negative"],
    },
    purchasePrice: {
      type: Number,
      required: [true, "Purchase price is required"],
      min: [0, "Purchase price cannot be negative"],
    },
    sellingPrice: {
      type: Number,
      required: [true, "Selling price is required"],
      min: [0, "Selling price cannot be negative"],
    },
    minimumStock: {
      type: Number, // minimum number of rolls before low-stock alert
      default: 0,
      min: [0, "Minimum stock cannot be negative"],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
