const test = require("node:test");
const assert = require("node:assert/strict");

const validateCsrf = require("../src/middleware/csrf.middleware");
const { generateCsrfToken } = require("../src/utils/csrf");

const SESSION_A = "507f1f77bcf86cd799439011";
const SESSION_B = "507f1f77bcf86cd799439012";

const createRequest = ({
  method = "POST",
  sessionId = SESSION_A,
  csrfToken,
} = {}) => ({
  method,
  auth: sessionId ? { sessionId } : undefined,
  get: (header) => {
    if (header.toLowerCase() === "x-csrf-token") {
      return csrfToken;
    }

    return undefined;
  },
});

const createResponse = () => ({});

const runMiddleware = (req) => {
  let nextCalled = false;
  let nextError;

  validateCsrf(req, createResponse(), (error) => {
    nextCalled = true;
    nextError = error;
  });

  return { nextCalled, nextError };
};

test("CSRF middleware tests", async (t) => {
  await t.test("Allows GET without a CSRF token", () => {
    const result = runMiddleware(createRequest({ method: "GET" }));

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError, undefined);
  });

  await t.test("Allows HEAD without a CSRF token", () => {
    const result = runMiddleware(createRequest({ method: "HEAD" }));

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError, undefined);
  });

  await t.test("Allows OPTIONS without a CSRF token", () => {
    const result = runMiddleware(createRequest({ method: "OPTIONS" }));

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError, undefined);
  });

  await t.test("Rejects requests without an authenticated session", () => {
    const result = runMiddleware(
      createRequest({
        sessionId: undefined,
      }),
    );

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError.statusCode, 403);
    assert.equal(result.nextError.message, "CSRF validation failed.");
  });

  await t.test("Rejects requests without a CSRF token", () => {
    const result = runMiddleware(createRequest());

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError.statusCode, 403);
  });

  await t.test("Rejects invalid CSRF tokens", () => {
    const result = runMiddleware(
      createRequest({
        csrfToken: "invalid-token",
      }),
    );

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError.statusCode, 403);
  });

  await t.test("Rejects tokens belonging to another session", () => {
    const token = generateCsrfToken(SESSION_B);

    const result = runMiddleware(
      createRequest({
        sessionId: SESSION_A,
        csrfToken: token,
      }),
    );

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError.statusCode, 403);
  });

  await t.test("Accepts a valid token for the authenticated session", () => {
    const token = generateCsrfToken(SESSION_A);

    const result = runMiddleware(
      createRequest({
        sessionId: SESSION_A,
        csrfToken: token,
      }),
    );

    assert.equal(result.nextCalled, true);
    assert.equal(result.nextError, undefined);
  });
});
