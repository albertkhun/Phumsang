const { failure } = require('../utils/apiResponse');

// Catches 404s for unmatched routes.
const notFound = (req, res, next) => {
  const error = new Error(`Route not found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

// Central error handler. Must be registered last in app.js.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Server error';

  // Model validation (e.g. min/max, isEmail, gallery size)
  if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    message = (err.errors || []).map((e) => e.message).join(', ');
  }

  // Unique index violation
  if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    const field = err.errors?.[0]?.path;
    message = `Duplicate value for field: ${field}`;
  }

  // A referenced record (homestay, user...) doesn't exist
  if (err.name === 'SequelizeForeignKeyConstraintError') {
    statusCode = 400;
    message = 'A referenced record does not exist.';
  }

  // eslint-disable-next-line no-console
  if (process.env.NODE_ENV !== 'production' || statusCode >= 500) console.error(err);

  // Don't leak SQL/driver details to clients in production.
  if (statusCode >= 500 && process.env.NODE_ENV === 'production' && !err.statusCode) {
    message = 'Server error';
  }

  return failure(res, statusCode, message);
};

module.exports = { notFound, errorHandler };
