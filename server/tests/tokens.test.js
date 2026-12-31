const { test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

const env = require("../src/config/env");

const {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} = require("../src/utils/tokens");

const TEST_USER_ID = "507f1f77bcf86cd799439011";
const TEST_SESSION_ID = "507f1f77bcf86cd799439012";

const createSignedToken = (payload, options = {}) => {
  return jwt.sign(payload, env.accessTokenSecret, {
    algorithm: "HS256",
    issuer: "rafeeq-api",
    audience: "rafeeq-client",
    ...options,
  });
};

test("Authentication token utilities", async (t) => {
  await t.test("Generates a valid access token", () => {
    const token = generateAccessToken({
      userId: TEST_USER_ID,
      sessionId: TEST_SESSION_ID,
    });

    assert.equal(typeof token, "string");

    const payload = verifyAccessToken(token);

    assert.equal(payload.sub, TEST_USER_ID);
    assert.equal(payload.sid, TEST_SESSION_ID);
    assert.equal(typeof payload.iat, "number");
    assert.equal(typeof payload.exp, "number");
  });

  await t.test("Uses the expected 15-minute expiration", () => {
    const token = generateAccessToken({
      userId: TEST_USER_ID,
      sessionId: TEST_SESSION_ID,
    });

    const payload = verifyAccessToken(token);

    assert.equal(payload.exp - payload.iat, 15 * 60);
  });

  await t.test("Rejects malformed access tokens", () => {
    assert.throws(() => verifyAccessToken("invalid.token.value"));
  });

  await t.test("Rejects tokens signed using an unexpected algorithm", () => {
    const token = jwt.sign({ sid: TEST_SESSION_ID }, env.accessTokenSecret, {
      algorithm: "HS384",
      subject: TEST_USER_ID,
      issuer: "rafeeq-api",
      audience: "rafeeq-client",
      expiresIn: "15m",
    });

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects tokens without an expiration claim", () => {
    const token = createSignedToken(
      { sid: TEST_SESSION_ID },
      { subject: TEST_USER_ID },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects tokens without an issued-at claim", () => {
    const token = createSignedToken(
      { sid: TEST_SESSION_ID },
      {
        subject: TEST_USER_ID,
        noTimestamp: true,
        expiresIn: "15m",
      },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects tokens with an invalid user identifier", () => {
    const token = createSignedToken(
      { sid: TEST_SESSION_ID },
      { subject: "invalid-user-id", expiresIn: "15m" },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects tokens with an invalid session identifier", () => {
    const token = createSignedToken(
      { sid: "invalid-session-id" },
      { subject: TEST_USER_ID, expiresIn: "15m" },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects expired access tokens", () => {
    const token = createSignedToken(
      { sid: TEST_SESSION_ID },
      {
        subject: TEST_USER_ID,
        expiresIn: -1,
      },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects tokens with excessive lifetimes", () => {
    const token = createSignedToken(
      { sid: TEST_SESSION_ID },
      {
        subject: TEST_USER_ID,
        expiresIn: "20m",
      },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Rejects tokens issued too far in the future", () => {
    const futureIssuedAt = Math.floor(Date.now() / 1000) + 60;

    const token = createSignedToken(
      {
        sid: TEST_SESSION_ID,
        iat: futureIssuedAt,
      },
      {
        subject: TEST_USER_ID,
        expiresIn: "15m",
      },
    );

    assert.throws(() => verifyAccessToken(token));
  });

  await t.test("Generates cryptographically secure refresh tokens", () => {
    const token = generateRefreshToken();

    assert.equal(typeof token, "string");
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(Buffer.from(token, "base64url").length, 32);
  });

  await t.test("Generates unique refresh tokens", () => {
    const first = generateRefreshToken();
    const second = generateRefreshToken();

    assert.notEqual(first, second);
  });

  await t.test("Hashes refresh tokens using SHA-256", () => {
    const token = generateRefreshToken();
    const hash = hashRefreshToken(token);

    assert.match(hash, /^[a-f0-9]{64}$/);
  });

  await t.test("Produces deterministic refresh-token hashes", () => {
    const token = generateRefreshToken();

    assert.equal(hashRefreshToken(token), hashRefreshToken(token));
  });

  await t.test("Produces different hashes for different tokens", () => {
    const first = generateRefreshToken();
    const second = generateRefreshToken();

    assert.notEqual(hashRefreshToken(first), hashRefreshToken(second));
  });

  await t.test("Rejects malformed refresh tokens", () => {
    assert.throws(() => hashRefreshToken("invalid-token"), TypeError);
    assert.throws(() => hashRefreshToken(null), TypeError);
    assert.throws(() => hashRefreshToken(123), TypeError);
  });
});
