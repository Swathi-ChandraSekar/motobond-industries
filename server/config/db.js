
const dns = require("node:dns");

// Local-machine workaround: some home/office networks cannot resolve MongoDB Atlas "mongodb+srv" addresses,
// so outside production we ask Google's public DNS instead. In production (Render) the host's own DNS is
// used, because it resolves Atlas correctly and hard-coding a resolver there is an avoidable risk.
if (process.env.NODE_ENV !== "production") {
  dns.setServers(["8.8.8.8", "8.8.4.4"]);
}

const mongoose = require("mongoose");
const { redactSecrets } = require("../utils/redact");

const DB_NAME = "motobond_inventory";

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    console.error("MongoDB Error: MONGO_URI is not set (add it to .env locally, or to the Render environment variables)");
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      dbName: DB_NAME,
    });

    console.log(
      `MongoDB Connected Successfully: ${conn.connection.host}/${conn.connection.name}`
    );
  } catch (error) {
    // Never print the connection string or password, even if a driver message happens to contain it.
    console.error("MongoDB Error:", redactSecrets(error.message, [process.env.MONGO_URI]));
    if (error.name === "MongooseServerSelectionError") {
      console.error(
        "Hint: check Atlas > Network Access (the server's IP must be allowed) and the database user's username/password in MONGO_URI."
      );
    }
    process.exit(1);
  }
};

module.exports = connectDB;
