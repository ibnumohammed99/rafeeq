const test = require("node:test");
const assert = require("node:assert/strict");

const validateOrigin = require("../src/middleware/origin.middleware");
const AppError = require("../src/utils/AppError");
const env = require("../src/config/env");

const CLIENT_ORIGIN = env.clientUrl;
const MALICIOUS_ORIGIN = "https://malicious.example.com";

// Create a mock Express request.
const createRequest = (method, origin) => ({
  method,
  get: (header) => {
    assert.equal(header, "Origin");
    return origin;
  },
});

// Execute middleware and capture its result.
const executeMiddleware = (method, origin) => {
  const req = createRequest(method, origin);

  let nextCalled = false;
  let receivedError = null;

  const next = (error) => {
    nextCalled = true;
    receivedError = error || null;
  };

  validateOrigin(req, {}, next);

  return {
    nextCalled,
    error: receivedError,
  };
};

test("Origin validation middleware tests", async (t) => {
  await t.test("Allows requests from the configured client origin", () => {
    const result = executeMiddleware("POST", CLIENT_ORIGIN);

    assert.equal(result.nextCalled, true);
    assert.equal(result.error, null);
  });

  await t.test("Rejects requests from malicious origins", () => {
    const result = executeMiddleware("POST", MALICIOUS_ORIGIN);

    assert.equal(result.nextCalled, true);
    assert.ok(result.error instanceof AppError);
    assert.equal(result.error.statusCode, 403);
    assert.equal(result.error.message, "Request origin is not allowed.");
  });

  await t.test("Rejects requests with missing Origin headers", () => {
    const result = executeMiddleware("POST", undefined);

    assert.equal(result.nextCalled, true);
    assert.ok(result.error instanceof AppError);
    assert.equal(result.error.statusCode, 403);
  });

  await t.test("Rejects requests with null Origin", () => {
    const result = executeMiddleware("POST", "null");

    assert.equal(result.nextCalled, true);
    assert.ok(result.error instanceof AppError);
    assert.equal(result.error.statusCode, 403);
  });

  await t.test("Rejects origins with a different port", () => {
    const result = executeMiddleware("POST", "http://localhost:9999");

    assert.equal(result.nextCalled, true);
    assert.ok(result.error instanceof AppError);
    assert.equal(result.error.statusCode, 403);
  });

  await t.test("Rejects origins with a different protocol", () => {
    const result = executeMiddleware(
      "POST",
      CLIENT_ORIGIN.replace("http://", "https://"),
    );

    assert.equal(result.nextCalled, true);
    assert.ok(result.error instanceof AppError);
    assert.equal(result.error.statusCode, 403);
  });

  await t.test("Allows GET requests without Origin", () => {
    const result = executeMiddleware("GET", undefined);

    assert.equal(result.nextCalled, true);
    assert.equal(result.error, null);
  });

  await t.test("Allows HEAD requests without Origin", () => {
    const result = executeMiddleware("HEAD", undefined);

    assert.equal(result.nextCalled, true);
    assert.equal(result.error, null);
  });

  await t.test("Allows OPTIONS requests without Origin", () => {
    const result = executeMiddleware("OPTIONS", undefined);

    assert.equal(result.nextCalled, true);
    assert.equal(result.error, null);
  });
});
