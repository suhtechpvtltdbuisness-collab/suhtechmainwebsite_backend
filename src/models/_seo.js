module.exports = {
  metaTitle: { type: String, trim: true, maxlength: 70 },
  metaDescription: { type: String, trim: true, maxlength: 320 },
  keywords: [{ type: String, trim: true }],
  ogImage: { type: String, trim: true },
};
