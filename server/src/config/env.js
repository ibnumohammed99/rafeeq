const path = require("path");
const dotenv = require("dotenv");

// Load environment variables from server/.env.
// Existing environment variables are preserved, allowing
// test-support/env.js to load .env.test first.
dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
});

// --------------------------------------------------
// Environment
// --------------------------------------------------

const allowedEnvironments = ["development", "test", "production"];

const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();

if (!allowedEnvironments.includes(nodeEnv)) {
  throw new Error("Invalid NODE_ENV configuration.");
}

const isProduction = nodeEnv === "production";

// --------------------------------------------------
// PORT
// --------------------------------------------------

const rawPort = process.env.PORT ?? "5000";

if (!/^\d+$/.test(rawPort)) {
  throw new Error("Invalid PORT configuration.");
}

const port = Number(rawPort);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid PORT configuration.");
}

// --------------------------------------------------
// CLIENT_URL
// --------------------------------------------------

const rawClientUrl = process.env.CLIENT_URL;

if (isProduction && !rawClientUrl) {
  throw new Error("CLIENT_URL must be explicitly configured in production.");
}

const clientUrl = rawClientUrl || "http://localhost:5173";

try {
  const parsedClientUrl = new URL(clientUrl);

  const isValidOrigin =
    ["http:", "https:"].includes(parsedClientUrl.protocol) &&
    parsedClientUrl.origin === clientUrl &&
    parsedClientUrl.username === "" &&
    parsedClientUrl.password === "" &&
    parsedClientUrl.pathname === "/" &&
    parsedClientUrl.search === "" &&
    parsedClientUrl.hash === "";

  if (!isValidOrigin) {
    throw new Error();
  }

  if (isProduction && parsedClientUrl.protocol !== "https:") {
    throw new Error();
  }
} catch {
  throw new Error("Invalid CLIENT_URL configuration.");
}

// --------------------------------------------------
// MONGODB_URI
// --------------------------------------------------

const mongodbUri = process.env.MONGODB_URI;

if (!mongodbUri || typeof mongodbUri !== "string") {
  throw new Error("MONGODB_URI is required.");
}

try {
  const parsedMongoUri = new URL(mongodbUri);

  if (
    !["mongodb:", "mongodb+srv:"].includes(parsedMongoUri.protocol) ||
    !parsedMongoUri.hostname
  ) {
    throw new Error();
  }
} catch {
  throw new Error("Invalid MONGODB_URI configuration.");
}

// --------------------------------------------------
// Authentication Secrets
// --------------------------------------------------

const MIN_SECRET_LENGTH_BYTES = 64;

const validateSecret = (secret, name) => {
  if (
    typeof secret !== "string" ||
    Buffer.byteLength(secret, "utf8") < MIN_SECRET_LENGTH_BYTES
  ) {
    throw new Error(
      `${name} must contain at least ${MIN_SECRET_LENGTH_BYTES} bytes.`,
    );
  }

  if (!secret.trim()) {
    throw new Error(`${name} cannot be empty.`);
  }

  return secret;
};

const accessTokenSecret = validateSecret(
  process.env.ACCESS_TOKEN_SECRET,
  "ACCESS_TOKEN_SECRET",
);

const csrfTokenSecret = validateSecret(
  process.env.CSRF_TOKEN_SECRET,
  "CSRF_TOKEN_SECRET",
);

if (accessTokenSecret === csrfTokenSecret) {
  throw new Error(
    "CSRF_TOKEN_SECRET must be different from ACCESS_TOKEN_SECRET.",
  );
}

// --------------------------------------------------
// Export
// --------------------------------------------------

const env = {
  nodeEnv,
  isProduction,
  port,
  clientUrl,
  mongodbUri,
  accessTokenSecret,
  csrfTokenSecret,
};

module.exports = Object.freeze(env);
