const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const sign = (admin) => jwt.sign({ id: admin.id, tv: admin.tokenVersion }, jwtSecret, { expiresIn: jwtExpiresIn });
const tokenPayload = (admin) => ({ token: sign(admin), tokenType: 'Bearer', expiresIn: jwtExpiresIn, admin });

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const admin = await Admin.findOne({ email }).select('+password');
  // Same message for unknown email / wrong password so accounts can't be enumerated.
  if (!admin || !(await admin.matchPassword(password))) throw ApiError.unauthorized('Invalid email or password');
  if (!admin.isActive) throw ApiError.forbidden('This account has been disabled');
  admin.lastLoginAt = new Date();
  await admin.save();
  ok(res, tokenPayload(admin), 'Login successful');
});

/** Stateless JWT: logout bumps tokenVersion so every previously issued token stops working. */
exports.logout = asyncHandler(async (req, res) => {
  req.admin.tokenVersion += 1;
  await req.admin.save();
  ok(res, null, 'Logged out successfully');
});

exports.me = (req, res) => ok(res, req.admin, 'Profile fetched');

exports.updateProfile = asyncHandler(async (req, res) => {
  ['name', 'email'].forEach((k) => { if (req.body[k]) req.admin[k] = req.body[k]; });
  await req.admin.save();
  ok(res, req.admin, 'Profile updated');
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const admin = await Admin.findById(req.admin.id).select('+password');
  if (!(await admin.matchPassword(currentPassword))) throw ApiError.badRequest('Current password is incorrect');
  if (currentPassword === newPassword) throw ApiError.badRequest('New password must be different from the current one');
  admin.password = newPassword;
  admin.tokenVersion += 1; // signs out other devices
  await admin.save();
  ok(res, tokenPayload(admin), 'Password changed. Use the new token from now on.');
});
