const mongoose = require("mongoose");
const { CATEGORY_VALUES } = require("../constants/categories");
const { isValidTimezone } = require("../utils/timezone");

// An activity snapshot embedded inside a daily plan.
const plannedActivitySchema = new mongoose.Schema(
  {
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ActivityTemplate",
      default: null,
    },

    activityName: {
      type: String,
      required: [true, "Activity name is required."],
      trim: true,
      minlength: [2, "Activity name must be at least 2 characters."],
      maxlength: [100, "Activity name cannot exceed 100 characters."],
    },

    category: {
      type: String,
      required: [true, "Activity category is required."],
      enum: {
        values: CATEGORY_VALUES,
        message: "Please select a valid activity category.",
      },
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters."],
      default: "",
    },

    target: {
      type: Number,
      required: [true, "Activity target is required."],
      min: [1, "Activity target must be at least 1."],
      validate: {
        validator: Number.isFinite,
        message: "Activity target must be a finite number.",
      },
    },

    completed: {
      type: Number,
      default: 0,
      min: [0, "Completed progress cannot be negative."],
      validate: [
        {
          validator: Number.isFinite,
          message: "Completed progress must be a finite number.",
        },
        {
          validator: function (value) {
            return value <= this.target;
          },
          message: "Completed progress cannot exceed the target.",
        },
      ],
    },

    unit: {
      type: String,
      required: [true, "Activity unit is required."],
      enum: ["count", "pages", "minutes", "rakah", "days", "boolean"],
    },

    // A user-selected organizational label, not a religious ruling.
    obligation: {
      type: String,
      enum: ["fard", "sunnah", "nafl", "personal"],
      default: "personal",
    },

    scheduledTime: {
      type: String,
      default: null,
      validate: {
        validator: (time) =>
          time === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
        message: "Scheduled time must use HH:mm format.",
      },
    },

    status: {
      type: String,
      enum: ["pending", "completed", "partial", "skipped"],
      default: "pending",
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: false },
);

// Validate consistency between progress, status, and completion time.
plannedActivitySchema.pre("validate", function () {
  const { target, completed, status, completedAt, unit } = this;

  // Boolean activities can only have a target of 1.
  if (unit === "boolean" && target !== 1) {
    this.invalidate("target", "Boolean activities must have a target of 1.");
  }

  // Boolean progress can only be 0 or 1.
  if (unit === "boolean" && completed !== 0 && completed !== 1) {
    this.invalidate(
      "completed",
      "Boolean activity progress must be either 0 or 1.",
    );
  }

  if (status === "pending") {
    if (completed !== 0) {
      this.invalidate(
        "completed",
        "Pending activities must have zero completed progress.",
      );
    }

    if (completedAt !== null) {
      this.invalidate(
        "completedAt",
        "Pending activities cannot have a completion timestamp.",
      );
    }
  }

  if (status === "completed") {
    if (completed !== target) {
      this.invalidate(
        "completed",
        "Completed activities must reach their target.",
      );
    }

    if (!completedAt) {
      this.invalidate(
        "completedAt",
        "Completed activities must have a completion timestamp.",
      );
    }
  }

  if (status === "partial") {
    if (!(completed > 0 && completed < target)) {
      this.invalidate(
        "completed",
        "Partial activities must have progress greater than zero and less than the target.",
      );
    }

    if (completedAt !== null) {
      this.invalidate(
        "completedAt",
        "Partially completed activities cannot have a completion timestamp.",
      );
    }
  }

  if (status === "skipped") {
    if (completed !== 0) {
      this.invalidate(
        "completed",
        "Skipped activities must have zero completed progress.",
      );
    }

    if (completedAt !== null) {
      this.invalidate(
        "completedAt",
        "Skipped activities cannot have a completion timestamp.",
      );
    }
  }
});

// Main daily plan schema.
const dailyPlanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Plan owner is required."],
    },

    localDate: {
      type: String,
      required: [true, "Plan date is required."],
      validate: {
        validator: (date) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

          const parsedDate = new Date(`${date}T00:00:00.000Z`);

          return (
            !Number.isNaN(parsedDate.getTime()) &&
            parsedDate.toISOString().slice(0, 10) === date
          );
        },
        message: "Plan date must be a valid date in YYYY-MM-DD format.",
      },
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

    source: {
      type: String,
      enum: ["generated", "manual", "mixed"],
      default: "manual",
    },

    ramadanDay: {
      type: Number,
      default: null,
      min: [1, "Ramadan day must be at least 1."],
      max: [30, "Ramadan day cannot exceed 30."],
      validate: {
        validator: (day) => day === null || Number.isInteger(day),
        message: "Ramadan day must be a whole number.",
      },
    },

    activities: {
      type: [plannedActivitySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

// A user can have only one daily plan per local date.
dailyPlanSchema.index({ user: 1, localDate: 1 }, { unique: true });

const DailyPlan = mongoose.model("DailyPlan", dailyPlanSchema);

module.exports = DailyPlan;
