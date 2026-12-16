const mongoose = require('mongoose');
const json = require('./plugins/toJSON');
const slug = require('./plugins/slug');
const seo = require('./_seo');

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    excerpt: { type: String, trim: true, maxlength: 500 },
    content: { type: String, required: true },
    coverImage: { type: String, trim: true },
    category: { type: String, trim: true, index: true },
    tags: [{ type: String, trim: true }],
    author: { type: String, trim: true, default: 'SUH Tech Team' },
    publishedAt: Date,
    views: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    seo,
    isActive: { type: Boolean, default: false, index: true }, // false = draft
  },
  { timestamps: true }
);
schema.plugin(slug);
schema.plugin(json);
schema.pre('save', function setPublished() {
  if (this.isActive && !this.publishedAt) this.publishedAt = new Date();
});
module.exports = mongoose.model('Blog', schema);
