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

  // A photo multer refused: too big, too many, or an unexpected field.
  if (err.name === 'MulterError') {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message =
      {
        LIMIT_FILE_SIZE: 'This photo is too large. Please choose a smaller one.',
        LIMIT_FILE_COUNT: 'Too many photos. Please choose fewer.',
        LIMIT_UNEXPECTED_FILE: 'Too many photos. Please choose fewer.',
      }[err.code] || 'The upload could not be read. Please try again.';
  }

  // Text longer than its column, or a value the column can't hold.
  if (['ER_DATA_TOO_LONG', 'ER_WARN_DATA_OUT_OF_RANGE'].includes(err.parent?.code)) {
    statusCode = 400;
    message = 'One of the values is too long or too large.';
  }

  // The database is out of reach or too busy right now: worth trying again.
  const busy =
    ['SequelizeConnectionAcquireTimeoutError', 'SequelizeConnectionError', 'SequelizeConnectionRefusedError', 'SequelizeHostNotReachableError'].includes(err.name) ||
    ['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(err.parent?.code);
  if (busy) {
    statusCode = 503;
    message = 'Phumsang is very busy right now. Please try again in a moment.';
    err.statusCode = 503; // the message is safe to show
    if (!res.headersSent) res.set('Retry-After', '5');
  }

  // eslint-disable-next-line no-console
  if (process.env.NODE_ENV !== 'production' || statusCode >= 500) console.error(err);

  // Don't leak SQL/driver details to clients in production.
  if (statusCode >= 500 && process.env.NODE_ENV === 'production' && !err.statusCode) {
    message = 'Server error';
  }

  // Part of a file already went out: nothing more can be said.
  if (res.headersSent) return res.destroy();
  return failure(res, statusCode, message);
};

module.exports = { notFound, errorHandler };
