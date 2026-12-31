const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const serverDirectory = path.resolve(__dirname, "..");

const validEnvironment = {
  ...process.env,
  NODE_ENV: "test",
  PORT: "5000",
  CLIENT_URL: "http://localhost:5173",
  MONGODB_URI: "mongodb://127.0.0.1:27017/rafeeq_test",
  ACCESS_TOKEN_SECRET: "a".repeat(64),
  CSRF_TOKEN_SECRET: "b".repeat(64),
};

const runEnvironmentCheck = (overrides = {}) => {
  const result = spawnSync(
    process.execPath,
    ["-e", "require('./src/config/env')"],
    {
      cwd: serverDirectory,
      env: {
        ...validEnvironment,
        ...overrides,
      },
      encoding: "utf8",
      timeout: 5000,
    },
  );

  if (result.error) {
    throw result.error;
  }

  return result;
};

test("Environment configuration validation", async (t) => {
  await t.test("Accepts valid configuration", () => {
    const result = runEnvironmentCheck();

    assert.equal(result.status, 0, result.stderr);
  });

  await t.test("Rejects unsupported NODE_ENV", () => {
    const result = runEnvironmentCheck({
      NODE_ENV: "staging",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects invalid PORT", () => {
    const result = runEnvironmentCheck({
      PORT: "70000",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Requires explicit CLIENT_URL in production", () => {
    const result = runEnvironmentCheck({
      NODE_ENV: "production",
      CLIENT_URL: "",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects HTTP CLIENT_URL in production", () => {
    const result = runEnvironmentCheck({
      NODE_ENV: "production",
      CLIENT_URL: "http://example.com",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Accepts HTTPS CLIENT_URL in production", () => {
    const result = runEnvironmentCheck({
      NODE_ENV: "production",
      CLIENT_URL: "https://example.com",
    });

    assert.equal(result.status, 0, result.stderr);
  });

  await t.test("Rejects CLIENT_URL containing a path", () => {
    const result = runEnvironmentCheck({
      CLIENT_URL: "https://example.com/app",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects CLIENT_URL containing a query string", () => {
    const result = runEnvironmentCheck({
      CLIENT_URL: "https://example.com?redirect=true",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects CLIENT_URL containing a fragment", () => {
    const result = runEnvironmentCheck({
      CLIENT_URL: "https://example.com#section",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects CLIENT_URL containing credentials", () => {
    const result = runEnvironmentCheck({
      CLIENT_URL: "https://user:password@example.com",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects CLIENT_URL with a trailing slash", () => {
    const result = runEnvironmentCheck({
      CLIENT_URL: "https://example.com/",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects unsupported MongoDB URI schemes", () => {
    const result = runEnvironmentCheck({
      MONGODB_URI: "http://localhost/database",
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Rejects insufficient secret length", () => {
    const result = runEnvironmentCheck({
      ACCESS_TOKEN_SECRET: "a".repeat(63),
    });

    assert.notEqual(result.status, 0);
  });

  await t.test("Measures secret length in UTF-8 bytes", () => {
    const result = runEnvironmentCheck({
      ACCESS_TOKEN_SECRET: String.fromCharCode(0x00e9).repeat(32),
    });

    assert.equal(result.status, 0, result.stderr);
  });

  await t.test("Rejects identical authentication secrets", () => {
    const result = runEnvironmentCheck({
      CSRF_TOKEN_SECRET: "a".repeat(64),
    });

    assert.notEqual(result.status, 0);
  });
});
