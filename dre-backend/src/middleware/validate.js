const { validationResult } = require('express-validator');
const { AppError } = require('../utils/helpers');

// Run after express-validator checks — throws structured error if invalid
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const err = new Error('Validation failed');
    err.statusCode = 422;
    err.code = 'ERR_VALIDATION';
    err.array = () => errors.array();
    return next(err);
  }
  next();
};

module.exports = { validate };
