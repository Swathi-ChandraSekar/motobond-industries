const mongoose = require("mongoose");

const rollSchema = new mongoose.Schema(
  {
    rollId: {
      type: String,
      required: [true, "Roll ID is required"],
      unique: true,
      trim: true,
      uppercase: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: [true, "Vendor is required"],
    },
    originalLength: {
      type: Number, // in metres
      required: [true, "Original length is required"],
      min: [0, "Original length cannot be negative"],
    },
    remainingLength: {
      type: Number, // in metres
      required: [true, "Remaining length is required"],
      min: [0, "Remaining length cannot be negative"],
    },
    status: {
      type: String,
      enum: {
        values: ["available", "damaged", "exhausted"],
        message: "Status must be available, damaged or exhausted",
      },
      default: "available",
    },
  },
  { timestamps: true }
);

// A roll can never hold more tape than it started with
rollSchema.pre("validate", function () {
  if (this.remainingLength > this.originalLength) {
    this.invalidate(
      "remainingLength",
      "Remaining length cannot exceed original length"
    );
  }
});

// Speeds up "show me available rolls for this product"
rollSchema.index({ productId: 1, status: 1 });

module.exports = mongoose.model("Roll", rollSchema);
