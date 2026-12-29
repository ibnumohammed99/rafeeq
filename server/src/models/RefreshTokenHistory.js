const mongoose = require("mongoose");

const refreshTokenHistorySchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // SHA-256 hash of a previously consumed refresh token.
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
      match: /^[a-f0-9]{64}$/,
    },

    consumedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    // Retain replay evidence until the session's absolute expiration.
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Retrieve token history belonging to a session.
refreshTokenHistorySchema.index({
  session: 1,
  consumedAt: -1,
});

// Automatically remove expired token-history records.
// TTL cleanup is asynchronous.
refreshTokenHistorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshTokenHistory = mongoose.model(
  "RefreshTokenHistory",
  refreshTokenHistorySchema,
);

module.exports = RefreshTokenHistory;
