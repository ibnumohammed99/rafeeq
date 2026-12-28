const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required."],
      trim: true,
      minlength: [2, "Name must be at least 2 characters."],
      maxlength: [100, "Name cannot exceed 100 characters."],
    },

    email: {
      type: String,
      required: [true, "Email is required."],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, "Email cannot exceed 254 characters."],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please provide a valid email address.",
      ],
    },

    passwordHash: {
      type: String,
      required: [true, "Password hash is required."],
      select: false,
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

// Virtual field for plain-text password input.
userSchema.virtual("password").set(function (password) {
  this._password = password;
});

// Hash the password before schema validation.
userSchema.pre("validate", async function () {
  if (this._password === undefined) return;

  if (typeof this._password !== "string" || this._password.length < 8) {
    this.invalidate("password", "Password must be at least 8 characters.");
    return;
  }

  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(this._password, salt);

  // Remove the temporary plain-text password.
  this._password = undefined;
});

// Compare a candidate password with the stored hash.
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) {
    throw new Error(
      "Password hash is not available. Select +passwordHash before comparing passwords.",
    );
  }

  return bcrypt.compare(candidatePassword, this.passwordHash);
};

const User = mongoose.model("User", userSchema);

module.exports = User;
