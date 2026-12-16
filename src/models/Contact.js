const mongoose = require('mongoose');
const json = require('./plugins/toJSON');

const STATUSES = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    subject: { type: String, trim: true, maxlength: 200 },
    service: { type: String, trim: true },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    source: { type: String, trim: true, default: 'Website' },
    status: { type: String, enum: STATUSES, default: 'New', index: true },
    notes: { type: String, trim: true }, // internal, admin-only
    isRead: { type: Boolean, default: false, index: true },
    ipAddress: String,
  },
  { timestamps: true }
);
schema.plugin(json);
schema.statics.STATUSES = STATUSES;
module.exports = mongoose.model('Contact', schema);
