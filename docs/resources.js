/** Single source of truth for the generated docs (Postman collection + README API reference). */
const ts = { createdAt: '2026-01-15T10:30:00.000Z', updatedAt: '2026-01-15T10:30:00.000Z' };
const id = (n) => `65f1c0a0e4b0a1b2c3d4e5f${n}`;

const modules = [
  {
    key: 'heroes', title: 'Hero / Banners', label: 'Hero', admin: '/admin/heroes', pub: '/public/heroes', slug: false,
    search: 'title, subtitle, badge', filters: ['isActive', 'placement'], pubFilters: ['placement (home, about, services...)'],
    create: { placement: 'home', badge: 'Next-Gen IT Solutions', title: 'We build fast, scalable web products', subtitle: 'Websites, apps and DevOps.', image: '/uploads/hero.jpg', primaryCta: { label: 'Get a quote', url: '/contact' }, secondaryCta: { label: 'Our work', url: '/portfolio' }, stats: [{ value: '150+', label: 'Projects' }], sortOrder: 1, isActive: true },
  },
  {
    key: 'pages', title: 'Pages / Sections', label: 'Page', admin: '/admin/pages', pub: '/public/pages', slug: true,
    search: 'title, slug, summary', filters: ['isActive'], pubFilters: [],
    note: 'A page is identified by its `slug` (e.g. `about`, `services`, `privacy-policy`) and holds ordered `sections`; each section has free text plus an `items[]` list (cards, bullets, counters). `content` is a free-form object for page-specific data.',
    create: { title: 'About', slug: 'about', summary: 'Who we are', bannerImage: '/uploads/about.jpg', sections: [{ key: 'mission', eyebrow: 'Our mission', title: 'Technology that grows businesses', body: 'We are a team of...', sortOrder: 1, isActive: true, items: [{ title: 'Quality', description: 'We care.', icon: 'star' }] }], content: {}, seo: { metaTitle: 'About SUH Tech', metaDescription: 'Learn about us' }, isActive: true },
  },
  {
    key: 'blogs', title: 'Blogs / Articles', label: 'Blog', admin: '/admin/blogs', pub: '/public/blogs', slug: true,
    search: 'title, excerpt, author, tags, category', filters: ['isActive (false = draft)', 'category', 'author', 'isFeatured', 'tags'], pubFilters: ['category', 'author', 'isFeatured', 'tags'],
    note: 'Blogs default to `isActive: false` (draft). `publishedAt` is set automatically the first time a blog is activated. Reading a blog via the public slug endpoint increments `views`.',
    create: { title: 'Why Next.js?', excerpt: 'A short intro', content: '<p>Full HTML content</p>', coverImage: '/uploads/cover.jpg', category: 'Development', tags: ['nextjs', 'react'], author: 'SUH Tech Team', isFeatured: false, seo: { metaTitle: 'Why Next.js?' }, isActive: true },
  },
  {
    key: 'services', title: 'Services', label: 'Service', admin: '/admin/services', pub: '/public/services', slug: true,
    search: 'title, shortDescription, slug, technologies', filters: ['isActive'], pubFilters: [],
    create: { title: 'Web Development', shortDescription: 'Fast SEO-ready sites', overview: 'Long text...', icon: 'code', image: '/uploads/web.jpg', outcomes: ['Higher conversions'], process: [{ title: 'Discover', description: 'We learn your goals' }], technologies: ['Next.js', 'Node.js'], pricing: ['Starting at ₹25,000'], faqs: [{ question: 'How long?', answer: '3-6 weeks' }], sortOrder: 1, isActive: true },
  },
  {
    key: 'portfolio', title: 'Portfolio / Projects', label: 'Portfolio project', admin: '/admin/portfolio', pub: '/public/portfolio', slug: true,
    search: 'title, client, description, technologies', filters: ['isActive', 'category', 'isFeatured'], pubFilters: ['category', 'isFeatured'],
    create: { title: 'E-commerce Platform', client: 'Acme Co', category: 'Web', description: 'A headless storefront', thumbnail: '/uploads/p1.jpg', images: ['/uploads/p1-a.jpg'], technologies: ['Next.js'], metrics: [{ label: 'Conversion', value: '+32%' }], projectUrl: 'https://example.com', completedOn: '2025-11-01', isFeatured: true, sortOrder: 1, isActive: true },
  },
  {
    key: 'testimonials', title: 'Testimonials', label: 'Testimonial', admin: '/admin/testimonials', pub: '/public/testimonials', slug: false,
    search: 'name, company, message, designation', filters: ['isActive', 'rating'], pubFilters: ['rating'],
    create: { name: 'Priya Sharma', designation: 'CEO', company: 'Acme Co', avatar: '/uploads/priya.jpg', rating: 5, message: 'Delivered on time.', sortOrder: 1, isActive: true },
  },
  {
    key: 'faqs', title: 'FAQs', label: 'FAQ', admin: '/admin/faqs', pub: '/public/faqs', slug: false,
    search: 'question, answer, category', filters: ['isActive', 'category'], pubFilters: ['category'],
    create: { question: 'Do you offer maintenance?', answer: 'Yes, monthly plans.', category: 'General', sortOrder: 1, isActive: true },
  },
  {
    key: 'jobs', title: 'Jobs / Careers', label: 'Job', admin: '/admin/jobs', pub: '/public/jobs', slug: true,
    search: 'title, department, location, skills', filters: ['isActive', 'department', 'type', 'location'], pubFilters: ['department', 'type', 'location'],
    create: { title: 'Full Stack Developer', department: 'Engineering', location: 'Bengaluru', type: 'Full-time', experience: '2-4 years', salary: '₹8-12 LPA', description: 'Build and ship features.', responsibilities: ['Write code'], requirements: ['Node.js'], skills: ['React'], applyEmail: 'jobs@suhtech.in', deadline: '2026-03-31', isActive: true },
  },
];

const withMeta = (m, n = 1) => ({ id: id(n), ...m.create, ...(m.slug ? { slug: m.create.slug || m.create.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') } : {}), ...ts });
const pagination = { total: 1, page: 1, limit: 10, pages: 1 };

module.exports = { modules, ts, id, withMeta, pagination };
