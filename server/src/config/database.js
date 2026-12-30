const mongoose = require("mongoose");
const dns = require("dns");

// Configure DNS resolvers for MongoDB SRV lookup.
dns.setServers(["1.1.1.1", "1.0.0.1"]);

// Connect to MongoDB.
const connectDB = async (uri) => {
  if (!uri || typeof uri !== "string") {
    throw new Error("A valid MongoDB connection URI is required.");
  }

  await mongoose.connect(uri);

  console.log("MongoDB connected successfully.");
};

// Disconnect from MongoDB.
const disconnectDB = async () => {
  await mongoose.disconnect();
};

module.exports = {
  connectDB,
  disconnectDB,
};
