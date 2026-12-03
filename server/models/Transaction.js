const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    rollId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roll",
      required: [true, "Roll is required"],
    },
    // Only relevant for STOCK_IN, so it is optional
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      default: null,
    },
    type: {
      type: String,
      required: [true, "Transaction type is required"],
      enum: {
        values: ["STOCK_IN", "CUT", "ADJUSTMENT"],
        message: "Type must be STOCK_IN, CUT or ADJUSTMENT",
      },
    },
    // Length in metres. Always positive; the `type` tells the direction.
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [0, "Quantity cannot be negative"],
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    // Transactions are a log: only createdAt is needed, never updated.
    timestamps: { createdAt: true, updatedAt: false },
  }
);

transactionSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Transaction", transactionSchema);
