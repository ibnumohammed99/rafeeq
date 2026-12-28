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

// Centralized environment configuration
const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port,
};

module.exports = env;
