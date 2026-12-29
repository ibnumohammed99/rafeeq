const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const env = require("../config/env");

const JWT_ISSUER = "rafeeq-api";
const JWT_AUDIENCE = "rafeeq-client";
const ACCESS_TOKEN_EXPIRY = "15m";

// Generate a signed JWT access token.
const generateAccessToken = ({ userId, sessionId }) => {
  return jwt.sign(
    {
      sid: sessionId.toString(),
    },
    env.accessTokenSecret,
    {
      subject: userId.toString(),
      expiresIn: ACCESS_TOKEN_EXPIRY,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    },
  );
};

// Verify a JWT access token.
const verifyAccessToken = (token) => {
  return jwt.verify(token, env.accessTokenSecret, {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
};

// Generate a cryptographically secure refresh token.
const generateRefreshToken = () => {
  return crypto.randomBytes(32).toString("base64url");
};

// Hash a refresh token using SHA-256.
const hashRefreshToken = (token) => {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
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
