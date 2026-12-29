const AppError = require("../utils/AppError");

const notFound = (req, res, next) => {
  next(new AppError(`Cannot find ${req.method} ${req.originalUrl}.`, 404));
};

module.exports = notFound;
