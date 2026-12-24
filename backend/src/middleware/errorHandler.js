const env = require('../config/env');

// Express 5 error-handling middleware (must keep 4 arguments)
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal Server Error';
  let details;

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload in request body.';
  } else if (err.name === 'SequelizeValidationError') {
    statusCode = 400;
    message = 'Validation failed.';
    details = err.errors.map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    const fields = err.errors.map((e) => e.path).filter(Boolean);
    message = fields.length
      ? `A record with the same ${fields.join(', ')} already exists.`
      : 'Resource already exists.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  }

  if (statusCode >= 500 && !env.isProduction) {
    console.error('[ERROR]', err);
  } else if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}: ${message}`);
    message = 'Internal Server Error';
  }

  const payload = {
    error: {
      message,
      statusCode,
    },
  };

  if (details) {
    payload.error.details = details;
  }

  if (!env.isProduction && err.stack && statusCode >= 500) {
    payload.error.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};

module.exports = errorHandler;
