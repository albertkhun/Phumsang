const { validationResult } = require('express-validator');
const { failure } = require('../utils/apiResponse');

// Drop this after any express-validator chain in a route definition.
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return failure(res, 422, 'Validation failed', errors.array());
  }
  next();
};

module.exports = validate;
