const mongoose = require('mongoose');
const json = require('./plugins/toJSON');

/** Singleton document (key = "main") holding global site settings. */
const schema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    siteName: { type: String, trim: true, default: 'SUH Tech' },
    tagline: { type: String, trim: true },
    logo: { type: String, trim: true },
    logoDark: { type: String, trim: true },
    favicon: { type: String, trim: true },
    footerText: { type: String, trim: true },
    contact: {
      email: { type: String, trim: true },
      supportEmail: { type: String, trim: true },
      phone: { type: String, trim: true },
      whatsapp: { type: String, trim: true },
      address: { type: String, trim: true },
      mapUrl: { type: String, trim: true },
      workingHours: { type: String, trim: true },
    },
    social: {
      facebook: String, instagram: String, linkedin: String, twitter: String, youtube: String, github: String,
    },
    seo: {
      metaTitle: { type: String, trim: true },
      metaDescription: { type: String, trim: true },
      keywords: [{ type: String, trim: true }],
      ogImage: { type: String, trim: true },
      googleAnalyticsId: { type: String, trim: true },
    },
    gstNumber: { type: String, trim: true },
    maintenanceMode: { type: Boolean, default: false },
    leadEmailAlerts: { type: Boolean, default: true }, // admin-only, not exposed publicly
  },
  { timestamps: true }
);
schema.plugin(json);

schema.statics.getSingleton = async function getSingleton() {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
};

module.exports = mongoose.model('Setting', schema);
