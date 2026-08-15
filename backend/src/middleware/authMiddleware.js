const asyncHandler = require('express-async-handler');
const { verifyToken } = require('../utils/jwt');
const { failure } = require('../utils/apiResponse');
const User = require('../models/User');

// Verifies the JWT and attaches the full, fresh user document to req.user.
// Any frontend (guest/owner/admin) can use this - role checks happen in
// separate middleware below so protection stays composable.
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return failure(res, 401, 'Not authorized. No token provided.');
  }

  const token = authHeader.split(' ')[1];

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (err) {
    return failure(res, 401, 'Not authorized. Invalid or expired token.');
  }

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    return failure(res, 401, 'Not authorized. User no longer exists or is inactive.');
  }

  req.user = user;
  next();
});

// Usage: authorize('owner', 'admin')
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return failure(res, 403, 'Forbidden. You do not have access to this resource.');
  }
  next();
};

// Extra guard for owner-only endpoints: role must be owner AND application approved.
const requireApprovedOwner = (req, res, next) => {
  if (req.user.role !== 'owner' || !req.user.isApprovedOwner) {
    return failure(res, 403, 'Forbidden. Approved Owner Partner access required.');
  }
  next();
};

module.exports = { protect, authorize, requireApprovedOwner };
