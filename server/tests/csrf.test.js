const test = require("node:test");
const assert = require("node:assert/strict");

const { generateCsrfToken, verifyCsrfToken } = require("../src/utils/csrf");

const SESSION_A = "507f1f77bcf86cd799439011";
const SESSION_B = "507f1f77bcf86cd799439012";

test("CSRF token tests", async (t) => {
  await t.test("Generates a valid CSRF token", () => {
    const token = generateCsrfToken(SESSION_A);

    assert.equal(typeof token, "string");
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  });

  await t.test("Generates deterministic tokens for the same session", () => {
    const first = generateCsrfToken(SESSION_A);
    const second = generateCsrfToken(SESSION_A);

    assert.equal(first, second);
  });

  await t.test("Generates different tokens for different sessions", () => {
    const tokenA = generateCsrfToken(SESSION_A);
    const tokenB = generateCsrfToken(SESSION_B);

    assert.notEqual(tokenA, tokenB);
  });

  await t.test("Accepts a valid token", () => {
    const token = generateCsrfToken(SESSION_A);

    assert.equal(verifyCsrfToken(SESSION_A, token), true);
  });

  await t.test("Rejects a token belonging to another session", () => {
    const token = generateCsrfToken(SESSION_A);

    assert.equal(verifyCsrfToken(SESSION_B, token), false);
  });

  await t.test("Rejects an altered token", () => {
    const token = generateCsrfToken(SESSION_A);

    const alteredToken = `${token.startsWith("A") ? "B" : "A"}${token.slice(1)}`;

    assert.equal(verifyCsrfToken(SESSION_A, alteredToken), false);
  });

  await t.test("Rejects malformed tokens", () => {
    assert.equal(verifyCsrfToken(SESSION_A, ""), false);
    assert.equal(verifyCsrfToken(SESSION_A, "invalid"), false);
    assert.equal(verifyCsrfToken(SESSION_A, null), false);
    assert.equal(verifyCsrfToken(SESSION_A, 123), false);
  });

  await t.test("Rejects invalid session IDs during generation", () => {
    assert.throws(() => generateCsrfToken("invalid"), {
      name: "TypeError",
    });

    assert.throws(() => generateCsrfToken(null), {
      name: "TypeError",
    });
  });

  await t.test("Rejects invalid session IDs during verification", () => {
    assert.equal(verifyCsrfToken("invalid", "invalid"), false);
    assert.equal(verifyCsrfToken(null, "invalid"), false);
  });
});
