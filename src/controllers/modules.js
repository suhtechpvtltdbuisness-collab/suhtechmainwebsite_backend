const createCrud = require('./crud.factory');
const Hero = require('../models/Hero');
const Page = require('../models/Page');
const Blog = require('../models/Blog');
const Service = require('../models/Service');
const Portfolio = require('../models/Portfolio');
const Testimonial = require('../models/Testimonial');
const Faq = require('../models/Faq');
const Job = require('../models/Job');
const Contact = require('../models/Contact');
const Media = require('../models/Media');

const byOrder = { sortOrder: 1, createdAt: -1 };

module.exports = {
  hero: createCrud(Hero, { label: 'Hero', searchFields: ['title', 'subtitle', 'badge'], filterFields: { isActive: 'boolean', placement: 'string' }, defaultSort: byOrder }),
  page: createCrud(Page, { label: 'Page', searchFields: ['title', 'slug', 'summary'], filterFields: { isActive: 'boolean' }, defaultSort: { title: 1 } }),
  blog: createCrud(Blog, { label: 'Blog', searchFields: ['title', 'excerpt', 'author', 'tags', 'category'], filterFields: { isActive: 'boolean', category: 'string', author: 'string', isFeatured: 'boolean', tags: 'string' }, defaultSort: { publishedAt: -1, createdAt: -1 }, trackViews: true }),
  service: createCrud(Service, { label: 'Service', searchFields: ['title', 'shortDescription', 'slug', 'technologies'], filterFields: { isActive: 'boolean' }, defaultSort: byOrder }),
  portfolio: createCrud(Portfolio, { label: 'Portfolio project', searchFields: ['title', 'client', 'description', 'technologies'], filterFields: { isActive: 'boolean', category: 'string', isFeatured: 'boolean' }, defaultSort: byOrder }),
  testimonial: createCrud(Testimonial, { label: 'Testimonial', searchFields: ['name', 'company', 'message', 'designation'], filterFields: { isActive: 'boolean', rating: 'number' }, defaultSort: byOrder }),
  faq: createCrud(Faq, { label: 'FAQ', searchFields: ['question', 'answer', 'category'], filterFields: { isActive: 'boolean', category: 'string' }, defaultSort: byOrder }),
  job: createCrud(Job, { label: 'Job', searchFields: ['title', 'department', 'location', 'skills'], filterFields: { isActive: 'boolean', department: 'string', type: 'string', location: 'string' }, defaultSort: byOrder }),
  // Contacts: created only through the public form; admin can read, annotate (status/notes/isRead) and delete.
  contact: createCrud(Contact, {
    label: 'Enquiry',
    searchFields: ['name', 'email', 'phone', 'subject', 'message'],
    filterFields: { status: 'string', source: 'string', isRead: 'boolean', service: 'string' },
    statusField: 'isRead',
    writableFields: ['status', 'notes', 'isRead'],
  }),
  media: createCrud(Media, {
    label: 'Media file',
    searchFields: ['originalName', 'title', 'alt'],
    filterFields: { mimeType: 'string', folder: 'string', isActive: 'boolean' },
    writableFields: ['title', 'alt', 'folder', 'isActive'],
  }),
};
