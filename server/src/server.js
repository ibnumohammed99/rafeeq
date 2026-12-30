const app = require("./app");
const env = require("./config/env");

const { connectDB, disconnectDB } = require("./config/database");

// Start the server after connecting to MongoDB.
const startServer = async () => {
  try {
    await connectDB(env.mongodbUri);

    const server = app.listen(env.port, () => {
      console.log(`Rafeeq API is running on port ${env.port}`);
      console.log(`Environment: ${env.nodeEnv}`);
      console.log(`Health check: http://localhost:${env.port}/api/health`);
    });

    return server;
  } catch (error) {
    console.error("Server startup failed:", error.message);

    await disconnectDB().catch(() => {});

    process.exitCode = 1;
  }
};

startServer();
