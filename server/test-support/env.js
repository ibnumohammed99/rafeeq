const path = require("path");
const dotenv = require("dotenv");

// Never allow integration tests to run in production mode.
if (process.env.NODE_ENV?.trim().toLowerCase() === "production") {
  throw new Error("Integration tests cannot run in production mode.");
}

// Load test-only environment variables.
const result = dotenv.config({
  path: path.resolve(__dirname, "../.env.test"),
  override: true,
});

if (result.error) {
  throw new Error("Unable to load the test environment configuration.");
}

// Read the dedicated test database URI.
const mongodbTestUri = process.env.MONGODB_TEST_URI;

if (!mongodbTestUri) {
  throw new Error("MONGODB_TEST_URI is required for integration tests.");
}

// Validate MongoDB URI structure and extract database name.
const uriMatch = mongodbTestUri.match(
  /^mongodb(?:\+srv)?:\/\/[^/?#]+\/([^/?#]*)/i,
);

if (!uriMatch) {
  throw new Error("Invalid MONGODB_TEST_URI configuration.");
}

let databaseName;

try {
  databaseName = decodeURIComponent(uriMatch[1]);
} catch {
  throw new Error("Invalid database name encoding in MONGODB_TEST_URI.");
}

if (!databaseName) {
  throw new Error("A database name is required in MONGODB_TEST_URI.");
}

// Restrict integration tests to the dedicated test database.
if (databaseName !== "rafeeq_test") {
  throw new Error(
    "Integration tests may only connect to the 'rafeeq_test' database.",
  );
}

// Validate dedicated test authentication secrets.
const accessTokenSecret = process.env.ACCESS_TOKEN_SECRET;
const csrfTokenSecret = process.env.CSRF_TOKEN_SECRET;

if (
  typeof accessTokenSecret !== "string" ||
  Buffer.byteLength(accessTokenSecret, "utf8") < 64
) {
  throw new Error(
    "Test ACCESS_TOKEN_SECRET must contain at least 64 UTF-8 bytes.",
  );
}

if (
  typeof csrfTokenSecret !== "string" ||
  Buffer.byteLength(csrfTokenSecret, "utf8") < 64
) {
  throw new Error(
    "Test CSRF_TOKEN_SECRET must contain at least 64 UTF-8 bytes.",
  );
}

if (accessTokenSecret === csrfTokenSecret) {
  throw new Error("Test authentication secrets must be different.");
}

// Force the application to use the isolated test environment.
process.env.NODE_ENV = "test";
process.env.MONGODB_URI = mongodbTestUri;

module.exports = Object.freeze({
  nodeEnv: "test",
  mongodbUri: mongodbTestUri,
  databaseName,
  accessTokenSecret,
  csrfTokenSecret,
});
