const { AppError } = require('../utils/helpers');

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let code = err.code || 'ERR_INTERNAL';
  let details = null;

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    statusCode = 422;
    code = 'ERR_VALIDATION';
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    code = 'ERR_DUPLICATE';
    const field = Object.keys(err.keyValue)[0];
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
  }

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'ERR_INVALID_ID';
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'ERR_INVALID_TOKEN';
    message = 'Invalid token';
  }
  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'ERR_TOKEN_EXPIRED';
    message = 'Token has expired';
  }

  // Express validator errors (passed through)
  if (err.array) {
    statusCode = 422;
    code = 'ERR_VALIDATION';
    message = 'Validation failed';
    details = err.array().map((e) => ({ field: e.path, message: e.msg }));
  }

  // Don't leak internal error details in production
  if (process.env.NODE_ENV === 'production' && !err.isOperational) {
    message = 'Something went wrong. Please try again.';
    code = 'ERR_INTERNAL';
  }

  const response = {
    success: false,
    error: { code, message },
  };
  if (details) response.error.details = details;
  if (process.env.NODE_ENV === 'development') response.error.stack = err.stack;

  return res.status(statusCode).json(response);
};

// 404 handler - catches unmatched routes
const notFound = (req, res, next) => {
  const error = new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404, 'ERR_NOT_FOUND');
  next(error);
};

module.exports = { errorHandler, notFound };
