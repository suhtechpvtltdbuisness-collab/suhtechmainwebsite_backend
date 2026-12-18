const { forSpec, build } = require('./builder');

const str = (name, o = {}) => ({ name, type: 'string', ...o });
const strArray = (name) => ({ name, type: 'array' });
const seo = {
  name: 'seo', type: 'object',
  children: [str('metaTitle', { max: 70 }), str('metaDescription', { max: 320 }), strArray('keywords'), str('ogImage', { max: 500 })],
};
const cta = (name) => ({ name, type: 'object', children: [str('label', { max: 60 }), str('url', { max: 500 })] });
const textBlock = (name) => ({ name, type: 'object', children: [str('title', { max: 200 }), str('description', { max: 2000 }), strArray('points')] });
const common = [{ name: 'sortOrder', type: 'int' }, { name: 'isActive', type: 'boolean' }];

const specs = {
  hero: [
    str('placement', { max: 40 }), str('badge', { max: 80 }), str('title', { required: true, max: 200 }),
    str('subtitle', { max: 300 }), str('description', { max: 2000 }), str('image', { max: 500 }),
    str('mobileImage', { max: 500 }), str('videoUrl', { max: 500 }), cta('primaryCta'), cta('secondaryCta'),
    { name: 'stats', type: 'array', children: [str('value', { max: 40 }), str('label', { max: 80 }), str('caption', { max: 160 })] },
    ...common,
  ],
  page: [
    str('title', { required: true, max: 200 }), str('slug', { max: 120 }), str('summary', { max: 1000 }),
    str('bannerImage', { max: 500 }),
    {
      name: 'sections', type: 'array',
      children: [
        str('key', { max: 60 }), str('eyebrow', { max: 100 }), str('title', { max: 250 }), str('subtitle', { max: 500 }),
        str('body'), str('image', { max: 500 }), { name: 'isActive', type: 'boolean' }, { name: 'sortOrder', type: 'int' },
        { name: 'items', type: 'array', children: [str('title', { max: 200 }), str('description', { max: 1500 }), str('icon', { max: 100 }), str('image', { max: 500 }), str('link', { max: 500 }), str('value', { max: 60 }), str('label', { max: 100 })] },
      ],
    },
    { name: 'content', type: 'object' }, seo, { name: 'isActive', type: 'boolean' },
  ],
  blog: [
    str('title', { required: true, max: 200 }), str('slug', { max: 120 }), str('excerpt', { max: 500 }),
    str('content', { required: true }), str('coverImage', { max: 500 }), str('category', { max: 80 }),
    strArray('tags'), str('author', { max: 100 }), { name: 'publishedAt', type: 'date' },
    { name: 'isFeatured', type: 'boolean' }, seo, { name: 'isActive', type: 'boolean' },
  ],
  service: [
    str('title', { required: true, max: 150 }), str('slug', { max: 120 }), str('shortDescription', { max: 400 }),
    str('overview'), str('icon', { max: 100 }), str('image', { max: 500 }), strArray('outcomes'),
    { name: 'process', type: 'array', children: [str('title', { max: 150 }), str('description', { max: 800 })] },
    strArray('technologies'), strArray('pricing'),
    { name: 'packages', type: 'array', children: [str('title', { max: 200 }), str('bestFor', { max: 200 }), str('price', { max: 60 }), str('billing', { max: 60 }), strArray('features'), { name: 'featured', type: 'boolean' }] },
    str('cardDescription', { max: 600 }), str('listSummary', { max: 600 }), str('featureHeading', { max: 200 }),
    str('featureDescription', { max: 600 }), str('pricingHeading', { max: 200 }), str('pricingDescription', { max: 600 }),
    { name: 'showProcess', type: 'boolean' },
    { name: 'faqs', type: 'array', children: [str('question', { max: 400 }), str('answer')] },
    seo, ...common,
  ],
  portfolio: [
    str('title', { required: true, max: 150 }), str('slug', { max: 120 }), str('client', { max: 150 }),
    str('category', { max: 80 }), str('description', { max: 600 }), str('content'), str('thumbnail', { max: 500 }),
    strArray('images'), strArray('technologies'),
    { name: 'metrics', type: 'array', children: [str('label', { max: 80 }), str('value', { max: 60 })] },
    str('projectUrl', { max: 500 }), str('cardTitle', { max: 200 }), str('subtitle', { max: 600 }),
    { name: 'cardFill', type: 'boolean' }, str('heroImage', { max: 500 }), str('heroBg', { max: 200 }), str('imageFit', { max: 10 }),
    str('primaryCta', { max: 60 }), textBlock('challenge'), textBlock('solution'),
    { name: 'completedOn', type: 'date' }, { name: 'isFeatured', type: 'boolean' },
    seo, ...common,
  ],
  testimonial: [
    str('name', { required: true, max: 100 }), str('designation', { max: 100 }), str('company', { max: 100 }),
    str('avatar', { max: 500 }), { name: 'rating', type: 'int', min: 1, max: 5 },
    str('message', { required: true, max: 1500 }), ...common,
  ],
  faq: [
    str('question', { required: true, max: 400 }), str('answer', { required: true }), str('category', { max: 80 }), ...common,
  ],
  job: [
    str('title', { required: true, max: 150 }), str('slug', { max: 120 }), str('department', { max: 80 }),
    str('location', { max: 100 }),
    str('type', { enum: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Remote'] }),
    str('experience', { max: 60 }), str('salary', { max: 80 }), str('description', { required: true }),
    strArray('responsibilities'), strArray('requirements'), strArray('skills'),
    { name: 'applyEmail', type: 'email' }, { name: 'deadline', type: 'date' }, ...common,
  ],
  contactAdmin: [
    str('status', { enum: ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'] }),
    str('notes', { max: 3000 }), { name: 'isRead', type: 'boolean' },
  ],
  mediaUpdate: [str('title', { max: 150 }), str('alt', { max: 250 }), str('folder', { max: 60 }), { name: 'isActive', type: 'boolean' }],
  settings: [
    str('siteName', { max: 100 }), str('tagline', { max: 250 }), str('logo', { max: 500 }), str('logoDark', { max: 500 }),
    str('favicon', { max: 500 }), str('footerText', { max: 500 }), str('gstNumber', { max: 40 }),
    { name: 'maintenanceMode', type: 'boolean' }, { name: 'leadEmailAlerts', type: 'boolean' },
    { name: 'contact', type: 'object', children: [str('email', { max: 150 }), str('supportEmail', { max: 150 }), str('phone', { max: 40 }), str('whatsapp', { max: 40 }), str('address', { max: 500 }), str('mapUrl', { max: 800 }), str('workingHours', { max: 150 })] },
    { name: 'social', type: 'object', children: ['facebook', 'instagram', 'linkedin', 'twitter', 'youtube', 'github'].map((n) => str(n, { max: 300 })) },
    { name: 'seo', type: 'object', children: [str('metaTitle', { max: 70 }), str('metaDescription', { max: 320 }), strArray('keywords'), str('ogImage', { max: 500 }), str('googleAnalyticsId', { max: 40 })] },
  ],
};

const modules = Object.fromEntries(['hero', 'page', 'blog', 'service', 'portfolio', 'testimonial', 'faq', 'job'].map((k) => [k, forSpec(specs[k])]));

module.exports = {
  ...modules,
  contactAdmin: forSpec(specs.contactAdmin),
  mediaUpdate: forSpec(specs.mediaUpdate),
  settings: build(specs.settings, true),
  // Public forms
  contactSubmit: build([
    str('name', { required: true, max: 100, min: 2 }),
    { name: 'email', type: 'email', required: true },
    str('phone', { max: 25 }), str('subject', { max: 200 }), str('service', { max: 100 }),
    str('message', { required: true, max: 3000, min: 5 }),
  ]),
  newsletter: build([{ name: 'email', type: 'email', required: true }]),
  status: build([{ name: 'isActive', type: 'boolean' }, { name: 'isRead', type: 'boolean' }], true),
  login: build([{ name: 'email', type: 'email', required: true }, str('password', { required: true, max: 128 })]),
  changePassword: build([
    str('currentPassword', { required: true, max: 128 }),
    str('newPassword', { required: true, min: 8, max: 128 }),
  ]),
  profile: build([str('name', { max: 80 }), { name: 'email', type: 'email' }], true),
};
