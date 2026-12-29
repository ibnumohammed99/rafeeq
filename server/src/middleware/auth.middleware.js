const mongoose = require("mongoose");

const User = require("../models/User");
const Session = require("../models/Session");

const AppError = require("../utils/AppError");

const { ACCESS_COOKIE_NAME } = require("../utils/cookies");

const { verifyAccessToken } = require("../utils/tokens");

// Reject requests without valid authentication.
const unauthorized = () =>
  new AppError("You are not authenticated. Please log in.", 401);

// Protect routes that require an authenticated user.
const protect = async (req, res, next) => {
  // Read the access token from the HTTP-only cookie.
  const accessToken = req.cookies[ACCESS_COOKIE_NAME];

  if (!accessToken) {
    return next(unauthorized());
  }

  let payload;

  // Verify JWT signature, issuer, audience, and expiration.
  try {
    payload = verifyAccessToken(accessToken);
  } catch {
    return next(unauthorized());
  }

  const userId = payload.sub;
  const sessionId = payload.sid;

  // Validate token identifiers before database queries.
  if (
    !userId ||
    !sessionId ||
    !mongoose.isValidObjectId(userId) ||
    !mongoose.isValidObjectId(sessionId)
  ) {
    return next(unauthorized());
  }

  const now = new Date();

  // Confirm that the session is active and within both expiry limits.
  const session = await Session.findOne({
    _id: sessionId,
    user: userId,
    revokedAt: null,
    expiresAt: {
      $gt: now,
    },
    absoluteExpiresAt: {
      $gt: now,
    },
  });

  if (!session) {
    return next(unauthorized());
  }

  // Confirm that the account still exists and is active.
  const user = await User.findOne({
    _id: userId,
    isActive: true,
  });

  if (!user) {
    return next(unauthorized());
  }

  // Attach safe user information to the request.
  req.user = {
    id: user._id,
    name: user.name,
    email: user.email,
  };

  req.auth = {
    sessionId: session._id,
  };

  next();
};

module.exports = protect;
