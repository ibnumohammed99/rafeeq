const express = require("express");
const { rateLimit } = require("express-rate-limit");

const env = require("../config/env");

const authController = require("../controllers/auth.controller");

const authMiddleware = require("../middleware/auth.middleware");
const csrfMiddleware = require("../middleware/csrf.middleware");
const validate = require("../middleware/validate.middleware");

const { registerSchema, loginSchema } = require("../validators/auth.validator");

const router = express.Router();

// Keep production limits strict while allowing integration tests
// to create multiple independent test accounts.
const registrationLimit = env.nodeEnv === "test" ? 100 : 5;

// Registration rate limiter.
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: registrationLimit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

// Login rate limiter.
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

// Refresh token rate limiter.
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

// Register a new account.
// Origin validation is applied globally.
router.post(
  "/register",
  registrationLimiter,
  validate(registerSchema),
  authController.register,
);

// Authenticate an existing user.
// Origin validation is applied globally.
router.post(
  "/login",
  loginLimiter,
  validate(loginSchema),
  authController.login,
);

// Refresh authentication tokens.
// CSRF validation is performed inside the refresh service.
router.post("/refresh", refreshLimiter, authController.refresh);

// Get the currently authenticated user.
router.get("/me", authMiddleware, authController.getMe);

// Obtain the session-bound CSRF token.
router.get("/csrf-token", authMiddleware, authController.getCsrfToken);

// Log out the current user.
// Authentication must run before CSRF validation.
router.post("/logout", authMiddleware, csrfMiddleware, authController.logout);

module.exports = router;
