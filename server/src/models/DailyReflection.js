const mongoose = require("mongoose");

const dailyReflectionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reflection owner is required."],
    },

    localDate: {
      type: String,
      required: [true, "Reflection date is required."],
      validate: {
        validator: (date) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

          const parsedDate = new Date(`${date}T00:00:00.000Z`);

          return (
            !Number.isNaN(parsedDate.getTime()) &&
            parsedDate.toISOString().slice(0, 10) === date
          );
        },
        message: "Reflection date must be a valid date in YYYY-MM-DD format.",
      },
    },

    mood: {
      type: String,
      enum: ["great", "good", "okay", "difficult", "challenging"],
      default: null,
    },

    gratitude: {
      type: String,
      trim: true,
      maxlength: [500, "Gratitude note cannot exceed 500 characters."],
      default: "",
    },

    reflection: {
      type: String,
      trim: true,
      maxlength: [2000, "Reflection cannot exceed 2000 characters."],
      default: "",
    },

    tomorrowIntention: {
      type: String,
      trim: true,
      maxlength: [500, "Tomorrow's intention cannot exceed 500 characters."],
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

// A user can have only one reflection per local date.
dailyReflectionSchema.index({ user: 1, localDate: 1 }, { unique: true });

const DailyReflection = mongoose.model(
  "DailyReflection",
  dailyReflectionSchema,
);

module.exports = DailyReflection;
