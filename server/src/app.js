const express = require("express");
const cors = require("cors");

const env = require("./config/env");
const healthRoutes = require("./routes/health.routes");

const app = express();

// CORS configuration
app.use(
  cors({
    origin: env.clientUrl,
  }),
);

// Global middleware
app.use(express.json());

// API routes
app.use("/api/health", healthRoutes);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "The requested resource was not found.",
  });
});

module.exports = app;
