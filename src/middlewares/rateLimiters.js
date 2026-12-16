const { rateLimit } = require('express-rate-limit');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

exports.apiLimiter = make(15 * 60 * 1000, 300, 'Too many requests, please try again later');
exports.loginLimiter = make(15 * 60 * 1000, 10, 'Too many login attempts, try again in 15 minutes');
exports.formLimiter = make(60 * 60 * 1000, 10, 'Too many submissions, please try again later');
