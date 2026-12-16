const mongoose = require('mongoose');
const json = require('./plugins/toJSON');

const schema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 400 },
    answer: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: 'General', index: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
schema.plugin(json);
module.exports = mongoose.model('Faq', schema);
