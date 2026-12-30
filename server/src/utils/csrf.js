const crypto = require("crypto");

const env = require("../config/env");

const CSRF_TOKEN_PREFIX = "rafeeq:csrf:v1:";

const SESSION_ID_PATTERN = /^[a-f0-9]{24}$/;
const CSRF_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

// Generate a session-bound CSRF token.
const generateCsrfToken = (sessionId) => {
  if (typeof sessionId !== "string" || !SESSION_ID_PATTERN.test(sessionId)) {
    throw new TypeError("Invalid session ID.");
  }

  return crypto
    .createHmac("sha256", env.csrfTokenSecret)
    .update(`${CSRF_TOKEN_PREFIX}${sessionId}`)
    .digest("base64url");
};

// Verify a submitted CSRF token against its session.
const verifyCsrfToken = (sessionId, submittedToken) => {
  if (
    typeof submittedToken !== "string" ||
    !CSRF_TOKEN_PATTERN.test(submittedToken)
  ) {
    return false;
  }

  let expectedToken;

  try {
    expectedToken = generateCsrfToken(sessionId);
  } catch {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedToken, "ascii");
  const submittedBuffer = Buffer.from(submittedToken, "ascii");

  if (expectedBuffer.length !== submittedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, submittedBuffer);
};

module.exports = {
  generateCsrfToken,
  verifyCsrfToken,
};
