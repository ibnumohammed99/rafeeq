const http = require("http");
const mongoose = require("mongoose");

const env = require("../src/config/env");
const app = require("../src/app");

const { connectDB, disconnectDB } = require("../src/config/database");

// Import all application models.
const models = [
  require("../src/models/User"),
  require("../src/models/UserPreference"),
  require("../src/models/Session"),
  require("../src/models/RefreshTokenHistory"),
  require("../src/models/ActivityTemplate"),
  require("../src/models/DailyPlan"),
  require("../src/models/DailyReflection"),
];

const TEST_DATABASE_NAME = "rafeeq_test";

// Verify environment configuration before connecting.
const verifyTestConfiguration = () => {
  if (env.nodeEnv !== "test") {
    throw new Error("Integration tests require NODE_ENV=test.");
  }

  const uriMatch = env.mongodbUri.match(
    /^mongodb(?:\+srv)?:\/\/[^/?#]+\/([^/?#]*)/i,
  );

  if (!uriMatch) {
    throw new Error("Invalid integration-test MongoDB URI.");
  }

  let databaseName;

  try {
    databaseName = decodeURIComponent(uriMatch[1]);
  } catch {
    throw new Error("Invalid test database name encoding.");
  }

  if (databaseName !== TEST_DATABASE_NAME) {
    throw new Error(
      `Database safety check failed. Expected '${TEST_DATABASE_NAME}'.`,
    );
  }
};

// Verify the actual connected database.
const verifyTestDatabase = () => {
  if (
    mongoose.connection.name !== TEST_DATABASE_NAME ||
    mongoose.connection.db?.databaseName !== TEST_DATABASE_NAME
  ) {
    throw new Error(
      "Database safety check failed. Connected database is not the test database.",
    );
  }
};

// Verify MongoDB transaction support.
const verifyTransactionSupport = async () => {
  const result = await mongoose.connection.db.admin().command({
    hello: 1,
  });

  const supportsTransactions =
    Boolean(result.setName) || result.msg === "isdbgrid";

  if (!supportsTransactions) {
    throw new Error(
      "Integration tests require a MongoDB replica set or sharded cluster.",
    );
  }
};

// Initialize all application indexes.
const initializeIndexes = async () => {
  await Promise.all(models.map((model) => model.init()));
};

// Remove test documents while preserving collections and indexes.
const clearDatabase = async () => {
  verifyTestDatabase();

  await Promise.all(models.map((model) => model.deleteMany({})));
};

// Start the Express application on an available local port.
const startTestServer = async () => {
  const server = http.createServer(app);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();

  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Unable to determine the integration server address.");
  }

  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  };
};

// Close the HTTP server safely.
const closeTestServer = async (server) => {
  if (!server?.listening) return;

  server.closeAllConnections();

  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) return reject(error);
      resolve();
    });
  });
};

// Initialize the complete integration environment.
const setupIntegration = async () => {
  let server;

  // Fail before any database connection if configuration is unsafe.
  verifyTestConfiguration();

  try {
    await connectDB(env.mongodbUri);

    verifyTestDatabase();

    await initializeIndexes();

    await verifyTransactionSupport();

    await clearDatabase();

    server = await startTestServer();

    let closed = false;

    return {
      baseUrl: server.baseUrl,

      resetDatabase: clearDatabase,

      close: async () => {
        if (closed) return;

        closed = true;

        try {
          await closeTestServer(server.server);
        } finally {
          await disconnectDB();
        }
      },
    };
  } catch (error) {
    try {
      await closeTestServer(server?.server);
    } finally {
      await disconnectDB().catch(() => {});
    }

    throw error;
  }
};

module.exports = {
  setupIntegration,
};
