const mongoose = require('mongoose');
const json = require('./plugins/toJSON');

const schema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    subscribedAt: { type: Date, default: Date.now },
    unsubscribedAt: Date,
  },
  { timestamps: true }
);
schema.plugin(json);
module.exports = mongoose.model('Newsletter', schema);
