const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // SHA-256 hash of the currently active refresh token.
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
      match: /^[a-f0-9]{64}$/,
    },

    userAgent: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    ipAddress: {
      type: String,
      trim: true,
      maxlength: 45,
      default: "",
    },

    // Sliding expiration: extended after successful refresh.
    expiresAt: {
      type: Date,
      required: true,
    },

    // Fixed expiration: never extended after login.
    absoluteExpiresAt: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Automatically remove sessions after idle expiration.
// Authentication must still explicitly validate expiration.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Session = mongoose.model("Session", sessionSchema);

module.exports = Session;
