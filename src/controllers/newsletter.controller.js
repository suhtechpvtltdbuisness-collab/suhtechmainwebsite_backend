const Newsletter = require('../models/Newsletter');
const createCrud = require('./crud.factory');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');

exports.crud = createCrud(Newsletter, {
  label: 'Subscriber',
  searchFields: ['email'],
  filterFields: { isActive: 'boolean' },
  writableFields: ['isActive'],
  defaultSort: { subscribedAt: -1 },
});

exports.subscribe = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const existing = await Newsletter.findOne({ email });
  if (existing?.isActive) return ok(res, null, 'You are already subscribed');
  if (existing) {
    existing.set({ isActive: true, unsubscribedAt: undefined, subscribedAt: new Date() });
    await existing.save();
    return ok(res, null, 'Welcome back! You are subscribed again');
  }
  await Newsletter.create({ email });
  return created(res, null, 'Thanks for subscribing!');
});

exports.unsubscribe = asyncHandler(async (req, res) => {
  await Newsletter.updateOne({ email: req.body.email }, { isActive: false, unsubscribedAt: new Date() });
  ok(res, null, 'You have been unsubscribed'); // same reply whether or not the email existed
});
