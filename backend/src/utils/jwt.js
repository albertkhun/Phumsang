const jwt = require('jsonwebtoken');
const env = require('../config/env');

// options.expiresIn overrides the default session length; null = never expires.
const signToken = (payload, { expiresIn = env.jwtExpiresIn, ...options } = {}) =>
  jwt.sign(payload, env.jwtSecret, expiresIn === null ? options : { ...options, expiresIn });

const verifyToken = (token) => jwt.verify(token, env.jwtSecret);

module.exports = { signToken, verifyToken };
