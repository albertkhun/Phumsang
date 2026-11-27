const { validationResult } = require('express-validator');
const { failure } = require('../utils/apiResponse');

// Drop this after any express-validator chain in a route definition.
// The first specific error becomes the message so forms can show it directly.
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const list = errors.array();
    const first = list.find((e) => e.msg && e.msg !== 'Invalid value');
    return failure(res, 422, first ? first.msg : 'Validation failed', list);
  }
  next();
};

module.exports = validate;
