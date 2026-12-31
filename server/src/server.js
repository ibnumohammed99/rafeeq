const app = require("./app");
const env = require("./config/env");
const { connectDB, disconnectDB } = require("./config/database");

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let shutdownPromise;

const startServer = async () => {
  try {
    // Connect to MongoDB before accepting HTTP requests.
    await connectDB(env.mongodbUri);

    server = app.listen(env.port);

    // Wait until the HTTP server is actually listening.
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    console.log(`Rafeeq API is running on port ${env.port}`);
    console.log(`Environment: ${env.nodeEnv}`);
    console.log(`Health check: http://localhost:${env.port}/api/health`);

    // Handle errors occurring after successful startup.
    server.on("error", (error) => {
      console.error("HTTP server error:", error);

      process.exitCode = 1;
      void shutdown("HTTP server error");
    });

    // Register graceful shutdown handlers.
    process.on("SIGINT", () => {
      void shutdown("SIGINT");
    });

    process.on("SIGTERM", () => {
      void shutdown("SIGTERM");
    });

    return server;
  } catch (error) {
    console.error("Server startup failed:", error.message);

    process.exitCode = 1;

    await disconnectDB().catch((disconnectError) => {
      console.error("Database cleanup failed:", disconnectError.message);
    });
  }
};

const shutdown = (signal) => {
  // Prevent multiple shutdown procedures from running simultaneously.
  if (shutdownPromise) {
    console.warn("Shutdown already in progress.");
    return shutdownPromise;
  }

  shutdownPromise = performShutdown(signal);

  return shutdownPromise;
};

const performShutdown = async (signal) => {
  console.log(`\n${signal} received. Starting graceful shutdown...`);

  let shutdownTimedOut = false;

  const forceShutdownTimer = setTimeout(() => {
    shutdownTimedOut = true;

    console.error(
      `Graceful shutdown exceeded ${SHUTDOWN_TIMEOUT_MS}ms. Forcing shutdown.`,
    );

    // Close remaining HTTP connections if supported by the Node version.
    server?.closeAllConnections?.();

    // Last resort: do not allow a stuck process to remain alive.
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  try {
    // Stop accepting new connections and wait for active requests.
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });

        // Close idle keep-alive connections immediately.
        server.closeIdleConnections?.();
      });
    }

    // Disconnect MongoDB only after HTTP requests have finished.
    await disconnectDB();

    console.log("MongoDB disconnected successfully.");
    console.log("Graceful shutdown completed.");
  } catch (error) {
    console.error("Error during graceful shutdown:", error);
    process.exitCode = 1;
  } finally {
    clearTimeout(forceShutdownTimer);
  }

  if (shutdownTimedOut) {
    process.exitCode = 1;
  }
};

startServer();
