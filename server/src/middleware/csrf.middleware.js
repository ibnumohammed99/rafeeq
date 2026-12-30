const AppError = require("../utils/AppError");
const { verifyCsrfToken } = require("../utils/csrf");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Validate CSRF tokens for state-changing requests.
const validateCsrf = (req, res, next) => {
  // Safe methods do not require CSRF tokens.
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Require an authenticated session.
  const sessionId = req.auth?.sessionId;

  if (!sessionId) {
    return next(new AppError("CSRF validation failed.", 403));
  }

  // Read the CSRF token from the request header.
  const csrfToken = req.get("X-CSRF-Token");

  // Verify the token against the authenticated session.
  if (!verifyCsrfToken(String(sessionId), csrfToken)) {
    return next(new AppError("CSRF validation failed.", 403));
  }

  next();
};

module.exports = validateCsrf;
