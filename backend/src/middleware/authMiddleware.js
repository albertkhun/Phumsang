const asyncHandler = require('express-async-handler');
const { verifyToken } = require('../utils/jwt');
const { failure } = require('../utils/apiResponse');
const { User } = require('../models');
const userCache = require('../services/userCache');

// The user's row, from the short in-process cache when it has it.
const findUser = async (id) => {
  const cached = userCache.get(id);
  if (cached) return User.build(cached, { isNewRecord: false, raw: true });
  const user = await User.findByPk(id);
  if (user) userCache.set(id, user.get({ plain: true }));
  return user;
};

const bearerToken = (req) => {
  const header = req.headers.authorization;
  return header && header.startsWith('Bearer ') ? header.split(' ')[1] : null;
};

// Resolves the JWT to an active user. Returns null + sends a 401 on failure.
const loadUser = async (token, res) => {
  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (err) {
    failure(res, 401, 'Not authorized. Invalid or expired token.');
    return null;
  }

  const user = await findUser(decoded.id);
  if (!user || !user.isActive) {
    failure(res, 401, 'Not authorized. User no longer exists or is inactive.');
    return null;
  }
  return user;
};

// Verifies the JWT and attaches the full, fresh user record to req.user.
// Any frontend (guest/owner/admin) can use this - role checks happen in
// separate middleware below so protection stays composable.
const protect = asyncHandler(async (req, res, next) => {
  const token = bearerToken(req);
  if (!token) return failure(res, 401, 'Not authorized. No token provided.');

  const user = await loadUser(token, res);
  if (!user) return undefined;

  req.user = user;
  return next();
});

// For endpoints that work both logged in and as a guest (e.g. booking).
// No token → req.user stays undefined. A token that is present but invalid
// still returns 401, so a stale session is never silently treated as a guest.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = bearerToken(req);
  if (!token) return next();

  const user = await loadUser(token, res);
  if (!user) return undefined;

  req.user = user;
  return next();
});

// Usage: authorize('owner', 'admin')
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return failure(res, 403, 'Forbidden. You do not have access to this resource.');
  }
  return next();
};

// Extra guard for owner-only endpoints: role must be owner AND application approved.
const requireApprovedOwner = (req, res, next) => {
  if (req.user.role !== 'owner' || !req.user.isApprovedOwner) {
    return failure(res, 403, 'Forbidden. Approved Owner Partner access required.');
  }
  return next();
};

module.exports = { protect, optionalAuth, authorize, requireApprovedOwner };
