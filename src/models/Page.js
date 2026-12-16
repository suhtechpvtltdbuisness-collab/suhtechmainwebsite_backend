const mongoose = require('mongoose');
const json = require('./plugins/toJSON');
const slug = require('./plugins/slug');
const seo = require('./_seo');

const itemSchema = new mongoose.Schema(
  { title: String, description: String, icon: String, image: String, link: String, value: String, label: String },
  { _id: false }
);

const sectionSchema = new mongoose.Schema(
  {
    key: { type: String, trim: true }, // e.g. "mission", "team"
    eyebrow: String,
    title: String,
    subtitle: String,
    body: String, // plain text or HTML
    image: String,
    items: [itemSchema], // cards, bullet points, counters...
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

/** A website page (About, Services intro, Privacy...) made of ordered sections. `slug` is the page key. */
const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, trim: true },
    bannerImage: { type: String, trim: true },
    sections: [sectionSchema],
    content: { type: mongoose.Schema.Types.Mixed, default: {} }, // free-form extras for page-specific data
    seo,
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, minimize: false }
);
schema.plugin(slug);
schema.plugin(json);
module.exports = mongoose.model('Page', schema);
