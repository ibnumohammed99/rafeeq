const AppError = require("../utils/AppError");

// Validate request body using a Zod schema.
const validate = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => issue.message)
        .join(" ");

      return next(new AppError(message, 400));
    }

    // Replace request body with validated and normalized data.
    req.body = result.data;

    next();
  };
};

module.exports = validate;
