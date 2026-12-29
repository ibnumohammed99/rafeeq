const path = require("path");
const dotenv = require("dotenv");

// Load environment variables from server/.env
dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
});

// Validate PORT
const rawPort = process.env.PORT ?? "5000";
const port = Number(rawPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid PORT configuration.");
}

// Validate CLIENT_URL
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

try {
  new URL(clientUrl);
} catch {
  throw new Error("Invalid CLIENT_URL configuration.");
}

// Validate MONGODB_URI
const mongodbUri = process.env.MONGODB_URI;

if (!mongodbUri || !mongodbUri.startsWith("mongodb")) {
  throw new Error("Invalid or missing MONGODB_URI configuration.");
}

// Validate ACCESS_TOKEN_SECRET
const accessTokenSecret = process.env.ACCESS_TOKEN_SECRET;

if (!accessTokenSecret || accessTokenSecret.length < 64) {
  throw new Error("ACCESS_TOKEN_SECRET must contain at least 64 characters.");
}

// Centralized environment configuration
const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port,
  clientUrl,
  mongodbUri,
  accessTokenSecret,
};

module.exports = env;
