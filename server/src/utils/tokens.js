const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const env = require("../config/env");

const JWT_ISSUER = "rafeeq-api";
const JWT_AUDIENCE = "rafeeq-client";
const JWT_ALGORITHM = "HS256";

const ACCESS_TOKEN_EXPIRY = "15m";
const ACCESS_TOKEN_EXPIRY_SECONDS = 15 * 60;
const CLOCK_TOLERANCE_SECONDS = 5;

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;
const REFRESH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

// Generate a signed JWT access token.
const generateAccessToken = ({ userId, sessionId }) => {
  return jwt.sign(
    {
      sid: sessionId.toString(),
    },
    env.accessTokenSecret,
    {
      algorithm: JWT_ALGORITHM,
      subject: userId.toString(),
      expiresIn: ACCESS_TOKEN_EXPIRY,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    },
  );
};

// Verify a JWT access token.
const verifyAccessToken = (token) => {
  const payload = jwt.verify(token, env.accessTokenSecret, {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    clockTolerance: CLOCK_TOLERANCE_SECONDS,
  });

  // Require a valid JWT payload.
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Invalid access token payload.");
  }

  const { sub, sid, iat, exp } = payload;

  // Validate user and session identifiers.
  if (
    typeof sub !== "string" ||
    !OBJECT_ID_PATTERN.test(sub) ||
    typeof sid !== "string" ||
    !OBJECT_ID_PATTERN.test(sid)
  ) {
    throw new Error("Invalid access token identifiers.");
  }

  // Require valid issued-at and expiration timestamps.
  if (!Number.isSafeInteger(iat) || !Number.isSafeInteger(exp) || exp <= iat) {
    throw new Error("Invalid access token timestamps.");
  }

  const now = Math.floor(Date.now() / 1000);

  // Reject tokens issued too far in the future.
  if (iat > now + CLOCK_TOLERANCE_SECONDS) {
    throw new Error("Access token issued in the future.");
  }

  // Enforce the intended maximum access-token lifetime.
  if (exp - iat > ACCESS_TOKEN_EXPIRY_SECONDS) {
    throw new Error("Access token lifetime exceeds the allowed limit.");
  }

  return payload;
};

// Generate a cryptographically secure refresh token.
const generateRefreshToken = () => {
  return crypto.randomBytes(32).toString("base64url");
};

// Hash a refresh token using SHA-256.
const hashRefreshToken = (token) => {
  if (typeof token !== "string" || !REFRESH_TOKEN_PATTERN.test(token)) {
    throw new TypeError("Invalid refresh token.");
  }

  return crypto.createHash("sha256").update(token).digest("hex");
};

module.exports = {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashRefreshToken,
};
