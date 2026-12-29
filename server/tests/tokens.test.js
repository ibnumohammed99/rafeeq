const {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} = require("../src/utils/tokens");

const assert = require("node:assert/strict");

console.log("\nRunning authentication token tests...\n");

// Test 1: Generate access token
const accessToken = generateAccessToken({
  userId: "507f1f77bcf86cd799439011",
  sessionId: "507f1f77bcf86cd799439012",
});

assert.equal(typeof accessToken, "string");
console.log("PASS: Access token generated.");

// Test 2: Verify access token
const decoded = verifyAccessToken(accessToken);

assert.equal(decoded.sub, "507f1f77bcf86cd799439011");
assert.equal(decoded.sid, "507f1f77bcf86cd799439012");
console.log("PASS: Access token verified.");

// Test 3: Reject invalid token
assert.throws(() => verifyAccessToken("invalid.token.value"));
console.log("PASS: Invalid access token rejected.");

// Test 4: Generate refresh token
const refreshToken = generateRefreshToken();

assert.equal(typeof refreshToken, "string");
assert.equal(Buffer.from(refreshToken, "base64url").length, 32);
console.log("PASS: Secure refresh token generated.");

// Test 5: Refresh tokens must be unique
const anotherRefreshToken = generateRefreshToken();

assert.notEqual(refreshToken, anotherRefreshToken);
console.log("PASS: Refresh tokens are unique.");

// Test 6: Hash refresh token
const hashedToken = hashRefreshToken(refreshToken);

assert.match(hashedToken, /^[a-f0-9]{64}$/);
console.log("PASS: Refresh token hashed using SHA-256.");

// Test 7: Same token must produce same hash
assert.equal(hashRefreshToken(refreshToken), hashedToken);
console.log("PASS: Hashing is deterministic.");

// Test 8: Different tokens must produce different hashes
assert.notEqual(
  hashRefreshToken(refreshToken),
  hashRefreshToken(anotherRefreshToken),
);
console.log("PASS: Different tokens produce different hashes.");

console.log("\n8/8 authentication token tests passed! 🎉");
