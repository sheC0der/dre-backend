const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/helpers');

// Verify access token
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'Access token required', 401, 'ERR_NO_TOKEN');
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return sendError(res, 'Access token has expired', 401, 'ERR_TOKEN_EXPIRED');
      }
      return sendError(res, 'Invalid access token', 401, 'ERR_INVALID_TOKEN');
    }

    const user = await User.findById(decoded.id).select('-refreshTokens');
    if (!user || !user.isActive) {
      return sendError(res, 'User not found or deactivated', 401, 'ERR_USER_NOT_FOUND');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

// Role-based access control
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Not authenticated', 401, 'ERR_NOT_AUTHENTICATED');
    }
    if (!roles.includes(req.user.role)) {
      return sendError(
        res,
        `Access denied. Required roles: ${roles.join(', ')}`,
        403,
        'ERR_FORBIDDEN'
      );
    }
    next();
  };
};

// Optional auth — attaches user if token present, but doesn't block
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return next();

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user && user.isActive) req.user = user;
  } catch (_) {
    // Silently ignore invalid/expired token for optional auth
  }
  next();
};

module.exports = { authenticate, authorize, optionalAuth };
