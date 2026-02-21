const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendSuccess, sendError, AppError } = require('../utils/helpers');

// Helper: generate tokens
const generateTokens = (userId) => {
  const accessToken = jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
  const refreshToken = jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });
  return { accessToken, refreshToken };
};

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, phone } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return sendError(res, 'An account with this email already exists', 409, 'ERR_DUPLICATE_EMAIL');
    }

    const user = await User.create({ firstName, lastName, email, password, phone });

    const { accessToken, refreshToken } = generateTokens(user._id);

    // Store refresh token
    await User.findByIdAndUpdate(user._id, {
      $push: { refreshTokens: refreshToken },
    });

    return sendSuccess(
      res,
      {
        user: {
          id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
        },
        accessToken,
        refreshToken,
      },
      201
    );
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password +refreshTokens');
    if (!user || !user.isActive) {
      return sendError(res, 'Invalid email or password', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const { accessToken, refreshToken } = generateTokens(user._id);

    // Store refresh token (keep max 5 sessions)
    const tokens = (user.refreshTokens || []).slice(-4);
    tokens.push(refreshToken);
    await User.findByIdAndUpdate(user._id, { refreshTokens: tokens });

    return sendSuccess(res, {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
      },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/refresh
const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return sendError(res, 'Refresh token is required', 400, 'ERR_NO_REFRESH_TOKEN');
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      return sendError(res, 'Invalid or expired refresh token', 401, 'ERR_INVALID_REFRESH_TOKEN');
    }

    const user = await User.findById(decoded.id).select('+refreshTokens');
    if (!user || !user.isActive) {
      return sendError(res, 'User not found', 401, 'ERR_USER_NOT_FOUND');
    }

    // Token rotation: verify it's in the stored list
    if (!user.refreshTokens.includes(refreshToken)) {
      // Possible token reuse attack — revoke all sessions
      await User.findByIdAndUpdate(user._id, { refreshTokens: [] });
      return sendError(res, 'Refresh token reuse detected. Please log in again.', 401, 'ERR_TOKEN_REUSE');
    }

    // Rotate: remove old, add new
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user._id);
    const updatedTokens = user.refreshTokens.filter((t) => t !== refreshToken);
    updatedTokens.push(newRefreshToken);

    await User.findByIdAndUpdate(user._id, { refreshTokens: updatedTokens });

    return sendSuccess(res, { accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/logout
const logout = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken && req.user) {
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { refreshTokens: refreshToken },
      });
    }

    return sendSuccess(res, { message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    return sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, refresh, logout, getMe };
