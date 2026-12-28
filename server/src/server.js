const app = require("./app");
const env = require("./config/env");
const connectDB = require("./config/database");

// Start the server after connecting to MongoDB
const startServer = async () => {
  try {
    await connectDB();

    app.listen(env.port, () => {
      console.log(`Rafeeq API is running on port ${env.port}`);
      console.log(`Environment: ${env.nodeEnv}`);
      console.log(`Health check: http://localhost:${env.port}/api/health`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
