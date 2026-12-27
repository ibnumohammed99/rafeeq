const express = require("express");

const healthRoutes = require("./routes/health.routes");

const app = express();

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
