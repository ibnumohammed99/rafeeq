const authService = require("../services/auth.service");

const {
  REFRESH_COOKIE_NAME,
  setAuthCookies,
  clearAuthCookies,
} = require("../utils/cookies");

const { generateCsrfToken } = require("../utils/csrf");

// Register a new user.
const register = async (req, res) => {
  const { name, email, password } = req.body;

  const result = await authService.register({
    name,
    email,
    password,
    userAgent: req.get("user-agent") || "",
    ipAddress: req.ip || "",
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);

  res.status(201).json({
    success: true,
    message: "Your Rafeeq account was created successfully.",
    data: {
      user: result.user,
    },
  });
};

// Authenticate an existing user.
const login = async (req, res) => {
  const { email, password } = req.body;

  const result = await authService.login({
    email,
    password,
    userAgent: req.get("user-agent") || "",
    ipAddress: req.ip || "",
  });

  setAuthCookies(res, result.accessToken, result.refreshToken);

  res.status(200).json({
    success: true,
    message: "You have logged in successfully.",
    data: {
      user: result.user,
    },
  });
};

// Get the currently authenticated user.
const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    message: "User information retrieved successfully.",
    data: {
      user: req.user,
    },
  });
};

// Generate a CSRF token for the authenticated session.
const getCsrfToken = async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");

  const csrfToken = generateCsrfToken(String(req.auth.sessionId));

  res.status(200).json({
    success: true,
    data: {
      csrfToken,
    },
  });
};

// Log out the current user.
const logout = async (req, res) => {
  await authService.logout({
    sessionId: req.auth.sessionId,
    userId: req.user.id,
  });

  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: "You have logged out successfully.",
  });
};

// Refresh authentication tokens.
const refresh = async (req, res) => {
  const refreshToken = req.cookies[REFRESH_COOKIE_NAME];

  if (!refreshToken) {
    return res.status(401).json({
      success: false,
      message: "Refresh token is missing. Please log in again.",
    });
  }

  const tokens = await authService.refresh({
    refreshToken,
    csrfToken: req.get("X-CSRF-Token"),
  });

  // Replace both authentication cookies.
  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

  res.status(200).json({
    success: true,
    message: "Your session has been refreshed successfully.",
  });
};

module.exports = {
  register,
  login,
  getMe,
  getCsrfToken,
  logout,
  refresh,
};
