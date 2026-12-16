const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { jwtSecret } = require('../config/env');

/** Requires "Authorization: Bearer <token>". Attaches the admin to req.admin. */
exports.protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) throw ApiError.unauthorized('Authentication required. Send "Authorization: Bearer <token>"');

  const payload = jwt.verify(token, jwtSecret); // throws on invalid/expired -> errorHandler
  const admin = await Admin.findById(payload.id);
  if (!admin || !admin.isActive) throw ApiError.unauthorized('Account not found or disabled');
  // Logout / password change bumps tokenVersion, which revokes every older token.
  if (admin.tokenVersion !== payload.tv) throw ApiError.unauthorized('Session expired, please log in again');

  req.admin = admin;
  next();
});

exports.restrictTo = (...roles) => (req, res, next) =>
  roles.includes(req.admin.role) ? next() : next(ApiError.forbidden('You do not have permission to do this'));
