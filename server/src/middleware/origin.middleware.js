const AppError = require("../utils/AppError");
const env = require("../config/env");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Validate the request origin for state-changing API requests.
const validateOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const requestOrigin = req.get("Origin");

  if (!requestOrigin || requestOrigin !== env.clientUrl) {
    return next(new AppError("Request origin is not allowed.", 403));
  }

  next();
};

module.exports = validateOrigin;
