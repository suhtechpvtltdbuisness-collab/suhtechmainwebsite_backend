const mongoose = require('mongoose');
const json = require('./plugins/toJSON');

const cta = { label: { type: String, trim: true }, url: { type: String, trim: true } };

const schema = new mongoose.Schema(
  {
    placement: { type: String, default: 'home', trim: true, lowercase: true, index: true }, // home, about, services...
    badge: { type: String, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    subtitle: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true, maxlength: 2000 },
    image: { type: String, trim: true },
    mobileImage: { type: String, trim: true },
    videoUrl: { type: String, trim: true },
    primaryCta: cta,
    secondaryCta: cta,
    stats: [{ value: String, label: String, caption: String, _id: false }],
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
schema.plugin(json);
module.exports = mongoose.model('Hero', schema);
