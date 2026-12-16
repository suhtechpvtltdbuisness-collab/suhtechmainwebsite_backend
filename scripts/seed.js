/**
 * npm run seed            -> creates/updates the default admin + empty site settings
 * npm run seed:sample     -> same, plus sample content (heroes, services, FAQs...) for frontend development
 */
require('../src/config/env');
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const Admin = require('../src/models/Admin');
const Setting = require('../src/models/Setting');

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@suhtech.in').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe@123';
  let admin = await Admin.findOne({ email });
  if (admin) {
    console.log(`Admin already exists: ${email} (password left unchanged)`);
    return;
  }
  admin = await Admin.create({ name: process.env.ADMIN_NAME || 'SUH Tech Admin', email, password, role: 'superadmin' });
  console.log(`Admin created: ${admin.email}  (password from ADMIN_PASSWORD - change it after first login)`);
}

async function seedSettings() {
  const s = await Setting.getSingleton();
  if (!s.siteName || s.siteName === 'SUH Tech') {
    s.set({
      siteName: 'SUH Tech', tagline: 'Web App Development & DevOps Services',
      contact: { email: 'reply@suhtech.in', phone: '+91-8178939033', whatsapp: '+91-8178939033', address: 'Bengaluru, India' },
      seo: { metaTitle: 'SUH Tech | Web App Development & DevOps', metaDescription: 'Web, app and DevOps services for growing businesses.' },
    });
    await s.save();
  }
  console.log('Site settings ready');
}

async function seedSample() {
  const Hero = require('../src/models/Hero');
  const Service = require('../src/models/Service');
  const Faq = require('../src/models/Faq');
  const Testimonial = require('../src/models/Testimonial');
  const Page = require('../src/models/Page');
  const Blog = require('../src/models/Blog');
  const Portfolio = require('../src/models/Portfolio');
  const Job = require('../src/models/Job');

  const once = async (Model, filter, data) => (await Model.exists(filter)) || Model.create(data);

  await once(Hero, { placement: 'home' }, {
    placement: 'home', badge: 'Next-Gen IT Solutions', title: 'We build fast, scalable web products',
    subtitle: 'Websites, apps and DevOps for growing businesses.',
    primaryCta: { label: 'Get a free quote', url: '/contact' }, secondaryCta: { label: 'See our work', url: '/portfolio' },
    stats: [{ value: '150+', label: 'Projects delivered' }, { value: '8+', label: 'Years experience' }],
  });
  await once(Service, { slug: 'web-development' }, {
    title: 'Web Development', shortDescription: 'Fast, SEO-ready websites and web apps.',
    technologies: ['Next.js', 'Node.js', 'MongoDB'], outcomes: ['Higher conversions', 'Better SEO'],
    process: [{ title: 'Discover', description: 'We learn your goals.' }, { title: 'Build', description: 'Agile delivery.' }],
    faqs: [{ question: 'How long does a website take?', answer: 'Typically 3-6 weeks.' }],
  });
  await once(Faq, { question: 'Do you offer maintenance plans?' }, { question: 'Do you offer maintenance plans?', answer: 'Yes, monthly plans with SLA.', category: 'General' });
  await once(Testimonial, { name: 'Priya Sharma' }, { name: 'Priya Sharma', designation: 'CEO', company: 'Acme Co', rating: 5, message: 'Delivered on time and exceeded expectations.' });
  await once(Page, { slug: 'about' }, {
    title: 'About', summary: 'Who we are',
    sections: [{ key: 'mission', title: 'Our mission', body: 'Build technology that helps businesses grow.', sortOrder: 1 }],
  });
  await once(Blog, { slug: 'why-nextjs' }, { title: 'Why Next.js?', excerpt: 'Short intro.', content: '<p>Next.js gives you SSR, SSG and more.</p>', category: 'Development', tags: ['nextjs'], isActive: true });
  await once(Portfolio, { slug: 'ecommerce-platform' }, { title: 'E-commerce Platform', client: 'Acme Co', category: 'Web', description: 'A headless storefront.', technologies: ['Next.js'], isFeatured: true });
  await once(Job, { slug: 'full-stack-developer' }, { title: 'Full Stack Developer', department: 'Engineering', location: 'Bengaluru', type: 'Full-time', description: 'Build and ship features.', skills: ['Node.js', 'React'] });
  console.log('Sample content ready');
}

(async () => {
  await connectDB();
  await seedAdmin();
  await seedSettings();
  if (process.argv.includes('--sample')) await seedSample();
  await mongoose.connection.close();
})().catch((e) => { console.error(e); process.exit(1); });
