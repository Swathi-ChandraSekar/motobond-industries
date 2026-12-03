require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { buildCorsOptions } = require("./config/cors");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

// CORS: set CLIENT_URL to the deployed frontend origin(s), comma-separated (see config/cors.js).
// If CLIENT_URL is empty every origin is allowed, which is only appropriate for local development.
const corsConfig = buildCorsOptions(process.env);
if (!corsConfig.restricted && process.env.NODE_ENV === "production") {
  console.warn("CORS warning: CLIENT_URL is not set, so any website can call this API. Set it to your Vercel URL.");
}
app.use(cors(corsConfig.options));
app.use(express.json());

// Register all models so Mongoose creates collections and unique indexes (SKU, rollId)
require("./models/Product");
require("./models/Vendor");
require("./models/Roll");
require("./models/Transaction");

connectDB();

// Always answers 200 while the server is up (Render uses this to see the service is alive).
// `database` shows whether MongoDB is connected, so a bad MONGO_URI / Atlas allow-list is visible at a glance.
const DB_STATES = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
app.get("/api/health", (req, res) => {
  res.json({
    message: "Motobond API is running",
    database: DB_STATES[mongoose.connection.readyState] || "unknown",
  });
});

app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/vendors", require("./routes/vendorRoutes"));
app.use("/api/stock-in", require("./routes/stockIn"));
app.use("/api/inventory", require("./routes/inventoryRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/low-stock", require("./routes/lowStockRoutes"));
app.use("/api/cutting", require("./routes/cutting"));
app.use("/api/transactions", require("./routes/transactionRoutes"));
app.use("/api/rolls", require("./routes/rollRoutes"));

// Must stay after all routes
app.use("/api", notFound);
app.use(errorHandler);

// Render provides PORT; 5000 is the local default.
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});