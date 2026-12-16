const mongoose = require('mongoose');
const json = require('./plugins/toJSON');
const { baseUrl } = require('../config/env');

const schema = new mongoose.Schema(
  {
    filename: { type: String, required: true, unique: true }, // name on disk
    originalName: { type: String, trim: true },
    title: { type: String, trim: true },
    alt: { type: String, trim: true },
    folder: { type: String, trim: true, default: 'general', index: true },
    mimeType: { type: String, index: true },
    size: Number, // bytes
    path: { type: String, required: true }, // e.g. /uploads/123-abc.png
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
schema.plugin(json);
schema.virtual('url').get(function url() {
  return `${baseUrl}${this.path}`;
});
module.exports = mongoose.model('Media', schema);
