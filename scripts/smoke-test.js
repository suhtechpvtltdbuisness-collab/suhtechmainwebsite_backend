/** End-to-end check against an in-memory MongoDB. Run: npm run test:smoke */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'smoke-secret';
process.env.MONGODB_URI = 'unused';
process.env.UPLOAD_DIR = require('os').tmpdir() + '/suh-smoke-uploads';
process.env.CORS_ORIGINS = 'http://localhost:3000';

const assert = require('assert');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

(async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  process.env.ADMIN_EMAIL = 'admin@test.com';
  process.env.ADMIN_PASSWORD = 'Passw0rd!x';
  const Admin = require('../src/models/Admin');
  await Admin.create({ name: 'T', email: 'admin@test.com', password: 'Passw0rd!x', role: 'superadmin' });

  const app = require('../src/app');
  const server = app.listen(0);
  const base = `http://localhost:${server.address().port}/api/v1`;
  let token = '';
  let n = 0;
  const call = async (method, path, body, { auth = true, form } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
      body: form || (body ? JSON.stringify(body) : undefined),
    });
    return { status: res.status, body: await res.json() };
  };
  const check = (name, cond, extra) => { n += 1; if (!cond) { console.error(`FAIL ${name}`, extra ? JSON.stringify(extra) : ''); process.exitCode = 1; } else console.log(`ok  ${name}`); };

  // auth
  let r = await call('GET', '/admin/blogs', null, { auth: false });
  check('admin route rejects no token', r.status === 401 && r.body.success === false);
  r = await call('POST', '/admin/auth/login', { email: 'admin@test.com', password: 'wrong' }, { auth: false });
  check('bad login 401', r.status === 401);
  r = await call('POST', '/admin/auth/login', { email: 'nope', password: 'x' }, { auth: false });
  check('login validation 422', r.status === 422 && r.body.errors?.length);
  r = await call('POST', '/admin/auth/login', { email: 'admin@test.com', password: 'Passw0rd!x' }, { auth: false });
  token = r.body.data?.token;
  check('login ok', r.status === 200 && token && !r.body.data.admin.password);
  r = await call('GET', '/admin/auth/me');
  check('me', r.status === 200 && r.body.data.email === 'admin@test.com');

  // generic CRUD on every module
  const samples = {
    heroes: { title: 'Hero 1', placement: 'home' },
    pages: { title: 'About Us', sections: [{ key: 'm', title: 'Mission', items: [{ title: 'x' }] }] },
    blogs: { title: 'Hello World', content: '<p>x</p>', category: 'Dev', tags: ['a'] },
    services: { title: 'Web Dev', technologies: ['Node'] },
    portfolio: { title: 'Project A', category: 'Web' },
    testimonials: { name: 'Ann', message: 'Great', rating: 5 },
    faqs: { question: 'Q?', answer: 'A.' },
    jobs: { title: 'Dev', description: 'Build', type: 'Full-time' },
  };
  const ids = {};
  for (const [mod, data] of Object.entries(samples)) {
    r = await call('POST', `/admin/${mod}`, data);
    check(`${mod} create`, r.status === 201 && r.body.data.id, r.body);
    const id = (ids[mod] = r.body.data?.id);
    r = await call('POST', `/admin/${mod}`, {});
    check(`${mod} create validation 422`, r.status === 422, r.body);
    r = await call('GET', `/admin/${mod}/${id}`);
    check(`${mod} get`, r.status === 200);
    r = await call('PUT', `/admin/${mod}/${id}`, { sortOrder: 3 });
    check(`${mod} partial update`, r.status === 200, r.body);
    r = await call('GET', `/admin/${mod}?page=1&limit=5&search=${encodeURIComponent(Object.values(data)[0])}&sortBy=createdAt&order=asc`);
    check(`${mod} list/search/pagination`, r.status === 200 && r.body.data.items.length === 1 && r.body.data.pagination.total === 1, r.body);
    r = await call('PATCH', `/admin/${mod}/${id}/status`);
    const flipped = r.body.data?.isActive;
    check(`${mod} toggle`, r.status === 200 && typeof flipped === 'boolean');
    r = await call('GET', `/admin/${mod}?isActive=${flipped}`);
    check(`${mod} filter isActive`, r.body.data.items.length === 1);
    r = await call('PATCH', `/admin/${mod}/${id}/status`, { isActive: true });
    check(`${mod} set active`, r.body.data?.isActive === true);
    r = await call('GET', `/admin/${mod}/not-an-id`);
    check(`${mod} invalid id 422`, r.status === 422);
  }
  r = await call('POST', '/admin/blogs', { title: 'Hello World', content: 'dup' });
  check('slug uniqueness', r.body.data?.slug === 'hello-world-2', r.body);

  // public
  r = await call('GET', '/public/blogs/hello-world', null, { auth: false });
  check('public blog by slug + views', r.status === 200 && r.body.data.views === 1, r.body);
  await call('PATCH', `/admin/services/${ids.services}/status`, { isActive: false });
  r = await call('GET', '/public/services', null, { auth: false });
  check('public hides inactive', r.status === 200 && r.body.data.items.length === 0);
  r = await call('GET', '/public/services/web-dev', null, { auth: false });
  check('public inactive by slug 404', r.status === 404);
  for (const p of ['heroes', 'pages', 'testimonials', 'faqs', 'jobs', 'portfolio', 'blogs', 'settings']) {
    r = await call('GET', `/public/${p}`, null, { auth: false });
    check(`public ${p}`, r.status === 200 && r.body.success === true);
  }
  r = await call('GET', '/public/pages/about-us', null, { auth: false });
  check('public page by slug', r.status === 200 && r.body.data.sections.length === 1);
  r = await call('GET', '/public/settings', null, { auth: false });
  check('public settings hides admin fields', !('leadEmailAlerts' in r.body.data));

  // contact + newsletter
  r = await call('POST', '/public/contact', { name: 'A' }, { auth: false });
  check('contact validation', r.status === 422);
  r = await call('POST', '/public/contact', { name: 'Ravi Kumar', email: 'ravi@x.com', message: 'Need a website', status: 'Converted' }, { auth: false });
  check('contact submit', r.status === 201);
  r = await call('POST', '/public/contact', { name: 'Bot', email: 'b@x.com', message: 'spam spam', website: 'http://spam' }, { auth: false });
  check('honeypot', r.status === 201);
  r = await call('GET', '/admin/contacts');
  check('contacts list (bot dropped, status not injectable)', r.body.data.pagination.total === 1 && r.body.data.items[0].status === 'New', r.body);
  const cid = r.body.data.items[0].id;
  r = await call('PUT', `/admin/contacts/${cid}`, { status: 'Qualified', notes: 'call back', name: 'Hacked' });
  check('contact update only status/notes', r.body.data.status === 'Qualified' && r.body.data.name === 'Ravi Kumar');
  r = await call('PATCH', `/admin/contacts/${cid}/status`);
  check('contact mark read', r.body.data.isRead === true);
  r = await call('GET', '/admin/contacts?status=Qualified&isRead=true');
  check('contact filters', r.body.data.items.length === 1);
  r = await call('POST', '/admin/contacts', { name: 'x' });
  check('admin cannot create contacts', r.status === 404 || r.status === 405);
  r = await call('DELETE', `/admin/contacts/${cid}`);
  check('contact delete', r.status === 200);
  r = await call('POST', '/public/newsletter/subscribe', { email: 'Sub@Example.com' }, { auth: false });
  check('subscribe', r.status === 201);
  r = await call('POST', '/public/newsletter/subscribe', { email: 'sub@example.com' }, { auth: false });
  check('subscribe duplicate', r.status === 200);
  r = await call('POST', '/public/newsletter/unsubscribe', { email: 'sub@example.com' }, { auth: false });
  r = await call('GET', '/admin/newsletter?isActive=false');
  check('unsubscribed listed inactive', r.body.data.items.length === 1);

  // settings
  r = await call('PUT', '/admin/settings', { social: { twitter: 'https://x.com/suh' } });
  r = await call('PUT', '/admin/settings', { social: { facebook: 'https://fb.com/suh' }, contact: { phone: '123' } });
  check('settings deep merge', r.body.data.social.twitter && r.body.data.social.facebook && r.body.data.contact.phone === '123', r.body);

  // media
  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'logo.png');
  fd.append('folder', 'brand');
  r = await call('POST', '/admin/media/upload', null, { form: fd });
  check('media upload', r.status === 201 && r.body.data.url?.includes('/uploads/'), r.body);
  const mid = r.body.data?.id;
  const fileRes = await fetch(r.body.data.url.replace(/^https?:\/\/[^/]+/, `http://localhost:${server.address().port}`));
  check('uploaded file served', fileRes.status === 200);
  const bad = new FormData();
  bad.append('file', new Blob(['<script>'], { type: 'text/html' }), 'x.html');
  r = await call('POST', '/admin/media/upload', null, { form: bad });
  check('media rejects html', r.status === 400, r.body);
  r = await call('PUT', `/admin/media/${mid}`, { alt: 'Logo' });
  check('media update', r.body.data.alt === 'Logo');
  r = await call('DELETE', `/admin/media/${mid}`);
  check('media delete', r.status === 200);

  // dashboard, password, logout
  r = await call('GET', '/admin/dashboard');
  check('dashboard', r.status === 200 && r.body.data.content.blogs.total === 2, r.body);
  r = await call('PUT', '/admin/auth/change-password', { currentPassword: 'bad', newPassword: 'NewPassw0rd!' });
  check('change-password wrong current', r.status === 400);
  const oldToken = token;
  r = await call('PUT', '/admin/auth/change-password', { currentPassword: 'Passw0rd!x', newPassword: 'NewPassw0rd!' });
  token = r.body.data?.token;
  check('change-password ok', r.status === 200 && token);
  const saved = token; token = oldToken;
  r = await call('GET', '/admin/auth/me');
  check('old token revoked after password change', r.status === 401);
  token = saved;
  r = await call('POST', '/admin/auth/logout');
  check('logout', r.status === 200);
  r = await call('GET', '/admin/auth/me');
  check('token revoked after logout', r.status === 401);
  r = await call('GET', '/nope', null, { auth: false });
  check('404 json', r.status === 404 && r.body.success === false);

  // every documented endpoint must resolve to a real route (never the "Route not found" 404)
  token = (await call('POST', '/admin/auth/login', { email: 'admin@test.com', password: 'NewPassw0rd!' }, { auth: false })).body.data.token;
  const { endpoints } = require('./generate-docs');
  const missing = [];
  for (const e of endpoints) {
    const p = e.path.replace(':id', '65f1c0a0e4b0a1b2c3d4e5f0').replace(':slug', 'x');
    const res = await call(e.method, p, e.body && !e.formData ? {} : undefined, { auth: e.auth });
    if (res.status === 404 && /^Route not found/.test(res.body.message)) missing.push(`${e.method} ${e.path}`);
  }
  check(`all ${endpoints.length} documented endpoints exist`, missing.length === 0, missing);

  console.log(`\n${n} checks, ${process.exitCode ? 'FAILURES' : 'all passed'}`);
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
})().catch((e) => { console.error(e); process.exit(1); });
