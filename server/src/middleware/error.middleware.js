const AppError = require("../utils/AppError");

// Handle Mongoose validation errors
const handleValidationError = (error) => {
  const message = Object.values(error.errors)
    .map((item) => item.message)
    .join(". ");

  return new AppError(message, 400);
};

// Handle duplicate MongoDB fields
const handleDuplicateKeyError = (error) => {
  const field = Object.keys(error.keyValue || {})[0];

  return new AppError(
    field
      ? `${field} already exists.`
      : "A record with this information already exists.",
    409,
  );
};

// Handle invalid MongoDB ObjectIds
const handleCastError = () => new AppError("Invalid resource identifier.", 400);

const errorHandler = (error, req, res, next) => {
  let operationalError = error;

  if (error.name === "ValidationError") {
    operationalError = handleValidationError(error);
  } else if (error.code === 11000) {
    operationalError = handleDuplicateKeyError(error);
  } else if (error.name === "CastError") {
    operationalError = handleCastError(error);
  }

  const statusCode = operationalError.statusCode || 500;

  const response = {
    success: false,
    message:
      operationalError.isOperational || process.env.NODE_ENV !== "production"
        ? operationalError.message
        : "Something went wrong. Please try again later.",
  };

  // Include stack traces only during development
  if (process.env.NODE_ENV !== "production") {
    response.stack = error.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = errorHandler;
