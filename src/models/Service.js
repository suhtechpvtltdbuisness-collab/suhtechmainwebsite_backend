const mongoose = require('mongoose');
const json = require('./plugins/toJSON');
const slug = require('./plugins/slug');
const seo = require('./_seo');

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    shortDescription: { type: String, trim: true, maxlength: 400 },
    overview: { type: String, trim: true },
    icon: { type: String, trim: true },
    image: { type: String, trim: true },
    outcomes: [{ type: String, trim: true }],
    process: [{ title: String, description: String, _id: false }],
    technologies: [{ type: String, trim: true }],
    pricing: [{ type: String, trim: true }],
    faqs: [{ question: String, answer: String, _id: false }],
    seo,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
schema.plugin(slug);
schema.plugin(json);
module.exports = mongoose.model('Service', schema);
