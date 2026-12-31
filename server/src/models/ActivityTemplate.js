const mongoose = require("mongoose");
const { CATEGORY_VALUES } = require("../constants/categories");

// Validate a real calendar date in YYYY-MM-DD format.
const isValidDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date
  );
};

// Schedule subdocument.
const scheduleSchema = new mongoose.Schema(
  {
    frequency: {
      type: String,
      enum: ["daily", "weekly", "selected_days", "once"],
      default: "daily",
    },

    daysOfWeek: {
      type: [Number],
      default: [],
      validate: [
        {
          validator: (days) =>
            days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6),
          message: "Days of week must be integers between 0 and 6.",
        },
        {
          validator: (days) => new Set(days).size === days.length,
          message: "Days of week cannot contain duplicates.",
        },
      ],
    },

    onceDate: {
      type: String,
      default: null,
      validate: {
        validator: (date) => date === null || isValidDate(date),
        message: "One-time date must be a valid YYYY-MM-DD date.",
      },
    },

    preferredTime: {
      type: String,
      default: null,
      validate: {
        validator: (time) =>
          time === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
        message: "Preferred time must use HH:mm format.",
      },
    },
  },
  { _id: false },
);

// Validate combinations of schedule fields.
scheduleSchema.pre("validate", function () {
  const days = this.daysOfWeek || [];

  if (this.frequency === "daily") {
    if (days.length > 0) {
      this.invalidate(
        "daysOfWeek",
        "Daily activities must not specify individual weekdays.",
      );
    }

    if (this.onceDate !== null) {
      this.invalidate(
        "onceDate",
        "Daily activities must not have a one-time date.",
      );
    }
  }

  if (this.frequency === "weekly") {
    if (days.length !== 1) {
      this.invalidate(
        "daysOfWeek",
        "Weekly activities must specify exactly one weekday.",
      );
    }

    if (this.onceDate !== null) {
      this.invalidate(
        "onceDate",
        "Weekly activities must not have a one-time date.",
      );
    }
  }

  if (this.frequency === "selected_days") {
    if (days.length === 0) {
      this.invalidate(
        "daysOfWeek",
        "Selected-days activities must specify at least one weekday.",
      );
    }

    if (this.onceDate !== null) {
      this.invalidate(
        "onceDate",
        "Selected-days activities must not have a one-time date.",
      );
    }
  }

  if (this.frequency === "once") {
    if (days.length > 0) {
      this.invalidate(
        "daysOfWeek",
        "One-time activities must not specify recurring weekdays.",
      );
    }

    if (!this.onceDate) {
      this.invalidate("onceDate", "One-time activities must specify a date.");
    }
  }
});

// Main activity template schema.
const activityTemplateSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Activity owner is required."],
    },

    name: {
      type: String,
      required: [true, "Activity name is required."],
      trim: true,
      minlength: [2, "Activity name must be at least 2 characters."],
      maxlength: [100, "Activity name cannot exceed 100 characters."],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters."],
      default: "",
    },

    category: {
      type: String,
      required: [true, "Activity category is required."],
      enum: {
        values: CATEGORY_VALUES,
        message: "Please select a valid activity category.",
      },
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

    unit: {
      type: String,
      required: [true, "Activity unit is required."],
      enum: ["count", "pages", "minutes", "rakah", "days", "boolean"],
    },

    // A user-selected organizational label,
    // not an automatically assigned religious ruling.
    obligation: {
      type: String,
      enum: ["fard", "sunnah", "nafl", "personal"],
      default: "personal",
    },

    schedule: {
      type: scheduleSchema,
      default: () => ({}),
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

// Boolean activities represent a single completion state.
activityTemplateSchema.pre("validate", function () {
  if (this.unit === "boolean" && this.target !== 1) {
    this.invalidate(
      "target",
      "Boolean activities must have a target of exactly 1.",
    );
  }
});

// Support efficient retrieval of a user's active activities.
activityTemplateSchema.index({ user: 1, isActive: 1 });

const ActivityTemplate = mongoose.model(
  "ActivityTemplate",
  activityTemplateSchema,
);

module.exports = ActivityTemplate;
