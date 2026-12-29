const env = require("../config/env");

const isProduction = env.nodeEnv === "production";

const ACCESS_COOKIE_NAME = "rafeeq_access";
const REFRESH_COOKIE_NAME = "rafeeq_refresh";

const commonCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax",
  path: "/",
};

const accessCookieOptions = {
  ...commonCookieOptions,
  maxAge: 15 * 60 * 1000,
};

const refreshCookieOptions = {
  ...commonCookieOptions,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// Set authentication cookies
const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, accessCookieOptions);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions);
};

// Clear authentication cookies
const clearAuthCookies = (res) => {
  res.clearCookie(ACCESS_COOKIE_NAME, commonCookieOptions);
  res.clearCookie(REFRESH_COOKIE_NAME, commonCookieOptions);
};

module.exports = {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  accessCookieOptions,
  refreshCookieOptions,
  setAuthCookies,
  clearAuthCookies,
};
