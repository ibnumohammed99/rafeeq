const mongoose = require("mongoose");
const dns = require("dns");
const env = require("./env");

// Configure DNS resolvers for MongoDB SRV lookup
dns.setServers(["1.1.1.1", "1.0.0.1"]);

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(env.mongodbUri);

    console.log("MongoDB connected successfully.");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
