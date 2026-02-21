// Custom API Error class
class AppError extends Error {
  constructor(message, statusCode, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code || `ERR_${statusCode}`;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

// Standard success response
const sendSuccess = (res, data, statusCode = 200, meta = null) => {
  const response = { success: true, data };
  if (meta) response.meta = meta;
  return res.status(statusCode).json(response);
};

// Standard error response
const sendError = (res, message, statusCode = 500, code = null, details = null) => {
  const response = {
    success: false,
    error: {
      code: code || `ERR_${statusCode}`,
      message,
    },
  };
  if (details) response.error.details = details;
  return res.status(statusCode).json(response);
};

// Pagination helper
const paginate = (page, limit) => {
  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 10));
  const skip = (pageNum - 1) * limitNum;
  return { pageNum, limitNum, skip };
};

const paginationMeta = (total, pageNum, limitNum) => ({
  total,
  page: pageNum,
  limit: limitNum,
  totalPages: Math.ceil(total / limitNum),
  hasNextPage: pageNum < Math.ceil(total / limitNum),
  hasPrevPage: pageNum > 1,
});

module.exports = { AppError, sendSuccess, sendError, paginate, paginationMeta };
