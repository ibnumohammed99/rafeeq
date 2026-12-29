const express = require("express");
const { rateLimit } = require("express-rate-limit");

const authController = require("../controllers/auth.controller");
const authMiddleware = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");

const { registerSchema, loginSchema } = require("../validators/auth.validator");

const router = express.Router();

// Registration rate limiter
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

// Login rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

// Refresh token rate limiter
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many refresh attempts. Please try again later.",
  },
});

// Register a new account
router.post(
  "/register",
  registrationLimiter,
  validate(registerSchema),
  authController.register,
);

// Authenticate an existing account
router.post(
  "/login",
  loginLimiter,
  validate(loginSchema),
  authController.login,
);

// Refresh authentication tokens
// No access-token middleware: the access token may have expired.
router.post("/refresh", refreshLimiter, authController.refresh);

// Get the currently authenticated user
router.get("/me", authMiddleware, authController.getMe);

// Log out the current user
router.post("/logout", authMiddleware, authController.logout);

module.exports = router;
