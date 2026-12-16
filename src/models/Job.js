const mongoose = require('mongoose');
const json = require('./plugins/toJSON');
const slug = require('./plugins/slug');

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    department: { type: String, trim: true, index: true },
    location: { type: String, trim: true },
    type: { type: String, enum: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Remote'], default: 'Full-time' },
    experience: { type: String, trim: true },
    salary: { type: String, trim: true },
    description: { type: String, required: true },
    responsibilities: [{ type: String, trim: true }],
    requirements: [{ type: String, trim: true }],
    skills: [{ type: String, trim: true }],
    applyEmail: { type: String, trim: true, lowercase: true },
    deadline: Date,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);
schema.plugin(slug);
schema.plugin(json);
module.exports = mongoose.model('Job', schema);
