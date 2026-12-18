const mongoose = require('mongoose');
const json = require('./plugins/toJSON');
const slug = require('./plugins/slug');
const seo = require('./_seo');

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    client: { type: String, trim: true },
    category: { type: String, trim: true, index: true },
    description: { type: String, trim: true, maxlength: 600 },
    content: { type: String },
    thumbnail: { type: String, trim: true },
    images: [{ type: String, trim: true }],
    technologies: [{ type: String, trim: true }],
    metrics: [{ label: String, value: String, _id: false }],
    projectUrl: { type: String, trim: true },
    cardTitle: { type: String, trim: true },
    subtitle: { type: String, trim: true },
    cardFill: Boolean,
    heroImage: { type: String, trim: true },
    heroBg: { type: String, trim: true },
    imageFit: { type: String, trim: true },
    primaryCta: { type: String, trim: true },
    challenge: { title: String, description: String, points: [String] },
    solution: { title: String, description: String, points: [String] },
    completedOn: Date,
    isFeatured: { type: Boolean, default: false },
    seo,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
schema.plugin(slug);
schema.plugin(json);
module.exports = mongoose.model('Portfolio', schema);
