const mongoose = require("mongoose");
const { isValidTimezone } = require("../utils/timezone");

const userPreferenceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required."],
      unique: true,
    },

    language: {
      type: String,
      enum: ["en", "am", "om"],
      default: "en",
    },

    timezone: {
      type: String,
      required: [true, "Timezone is required."],
      trim: true,
      default: "UTC",
      validate: {
        validator: isValidTimezone,
        message: "Please provide a valid timezone identifier.",
      },
    },

    theme: {
      type: String,
      enum: ["light", "dark", "system"],
      default: "system",
    },

    notifications: {
      enabled: {
        type: Boolean,
        default: true,
      },

      morningReminder: {
        type: Boolean,
        default: true,
      },

      eveningReminder: {
        type: Boolean,
        default: true,
      },

      unfinishedActivityReminder: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  },
);

const UserPreference = mongoose.model("UserPreference", userPreferenceSchema);

module.exports = UserPreference;
