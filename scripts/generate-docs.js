/**
 * Generates:
 *   docs/SUHTech-API.postman_collection.json   (import in Postman; run "Admin Login" first - it stores {{token}})
 *   docs/API.md                                (full endpoint reference)
 *   README.md                                  (API section between the <!-- API:START/END --> markers)
 */
const fs = require('fs');
const path = require('path');
const { modules, ts, id, withMeta, pagination } = require('../docs/resources');

const V = '/api/v1';
const endpoints = []; // { group, section, name, method, path, auth, desc, query, body, formData, response, status, test }

const ok = (message, data) => ({ success: true, message, data });
const err = (message, errors) => ({ success: false, message, ...(errors ? { errors } : {}) });
const add = (e) => endpoints.push({ status: 200, auth: false, query: [], ...e });

const LIST_QUERY = (m, pub) => [
  ['page', 'Page number (default 1)'], ['limit', 'Items per page (default 10, max 100)'],
  ['search', `Case-insensitive search in: ${m.search}`], ['sortBy', 'Field to sort by, e.g. createdAt, title, sortOrder'], ['order', 'asc | desc (default desc)'],
  ...(pub ? m.pubFilters : m.filters).map((f) => [f.split(' ')[0], `Filter by ${f}`]),
  ...(pub ? [] : [['from / to', 'createdAt date range (YYYY-MM-DD)']]),
];

// ---------------- Admin auth ----------------
const admin = { id: id(0), name: 'SUH Tech Admin', email: 'admin@suhtech.in', role: 'superadmin', isActive: true, lastLoginAt: ts.createdAt, ...ts };
const tokenData = { token: 'eyJhbGciOiJIUzI1NiIs...', tokenType: 'Bearer', expiresIn: '1d', admin };
add({ group: 'Admin', section: 'Auth', name: 'Admin Login', method: 'POST', path: '/admin/auth/login', desc: 'Returns a JWT. Send it on every other admin request as `Authorization: Bearer <token>`. Rate limited to 10 attempts / 15 min.', body: { email: 'admin@suhtech.in', password: 'ChangeMe@123' }, response: ok('Login successful', tokenData), test: 'pm.collectionVariables.set("token", pm.response.json().data.token);', errorSample: [401, err('Invalid email or password')] });
add({ group: 'Admin', section: 'Auth', name: 'Get My Profile', method: 'GET', path: '/admin/auth/me', auth: true, desc: 'Current admin profile (also use it to validate a stored token on page load).', response: ok('Profile fetched', admin) });
add({ group: 'Admin', section: 'Auth', name: 'Update My Profile', method: 'PUT', path: '/admin/auth/me', auth: true, body: { name: 'New Name', email: 'new@suhtech.in' }, response: ok('Profile updated', admin) });
add({ group: 'Admin', section: 'Auth', name: 'Change Password', method: 'PUT', path: '/admin/auth/change-password', auth: true, desc: 'Min 8 characters. All existing tokens are revoked and a **new token is returned** - store it.', body: { currentPassword: 'ChangeMe@123', newPassword: 'NewStr0ng@Pass' }, response: ok('Password changed. Use the new token from now on.', tokenData), test: 'pm.collectionVariables.set("token", pm.response.json().data.token);' });
add({ group: 'Admin', section: 'Auth', name: 'Admin Logout', method: 'POST', path: '/admin/auth/logout', auth: true, desc: 'Revokes every token issued to this admin (the frontend should also delete its stored token).', response: ok('Logged out successfully', null) });
add({ group: 'Admin', section: 'Dashboard', name: 'Dashboard Stats', method: 'GET', path: '/admin/dashboard', auth: true, desc: 'Counts for every module, lead breakdown by status, leads per month (last 6) and the 5 newest enquiries.', response: ok('Dashboard stats fetched', { content: { blogs: { total: 12, active: 9, inactive: 3 }, services: { total: 6, active: 6, inactive: 0 }, '...': '...' }, leads: { total: 40, new: 8, unread: 5, byStatus: { New: 8, Qualified: 12 }, monthly: [{ year: 2026, month: 1, leads: 14 }], recent: [] } }) });

// ---------------- Admin + public CRUD modules ----------------
modules.forEach((m, i) => {
  const item = withMeta(m, i + 1);
  const itemId = item.id;
  const g = 'Admin';
  const s = m.title;
  const note = m.note ? `${m.note}\n\n` : '';
  add({ group: g, section: s, name: `List ${m.title}`, method: 'GET', path: m.admin, auth: true, desc: `${note}Paginated list (includes inactive items).`, query: LIST_QUERY(m, false), response: ok(`${m.label} list fetched`, { items: [item], pagination }) });
  add({ group: g, section: s, name: `Create ${m.label}`, method: 'POST', path: m.admin, auth: true, desc: 'Required fields are validated (422 with a field list on failure).', body: m.create, status: 201, response: ok(`${m.label} created`, item), errorSample: [422, err('Validation failed', [{ field: 'title', message: 'title is required' }])] });
  add({ group: g, section: s, name: `Get ${m.label}`, method: 'GET', path: `${m.admin}/:id`, auth: true, response: ok(`${m.label} fetched`, item), errorSample: [404, err(`${m.label} not found`)] });
  add({ group: g, section: s, name: `Update ${m.label}`, method: 'PUT', path: `${m.admin}/:id`, auth: true, desc: 'Partial update: send only the fields you want to change.', body: { ...Object.fromEntries(Object.entries(m.create).slice(0, 2)) }, response: ok(`${m.label} updated`, item) });
  add({ group: g, section: s, name: `Toggle ${m.label} Status`, method: 'PATCH', path: `${m.admin}/:id/status`, auth: true, desc: 'No body = flip `isActive`. Or send `{ "isActive": true|false }` to set it explicitly.', body: { isActive: false }, response: ok(`${m.label} deactivated`, { ...item, isActive: false }) });
  add({ group: g, section: s, name: `Delete ${m.label}`, method: 'DELETE', path: `${m.admin}/:id`, auth: true, response: ok(`${m.label} deleted`, { id: itemId }) });

  add({ group: 'Public', section: s, name: `List ${m.title} (public)`, method: 'GET', path: m.pub, desc: 'Only `isActive: true` items.', query: LIST_QUERY(m, true), response: ok(`${m.label} list fetched`, { items: [item], pagination }) });
  if (m.slug) add({ group: 'Public', section: s, name: `Get ${m.label} by slug`, method: 'GET', path: `${m.pub}/:slug`, desc: 'Accepts the slug (or the id). 404 if missing or inactive.', response: ok(`${m.label} fetched`, item), errorSample: [404, err(`${m.label} not found`)] });
});

// ---------------- Enquiries ----------------
const lead = { id: id(9), name: 'Ravi Kumar', email: 'ravi@example.com', phone: '+91 98765 43210', subject: 'Website quote', service: 'Web Development', message: 'I need a website for my business.', source: 'Website', status: 'New', notes: '', isRead: false, ...ts };
const LS = 'Contact / Enquiries';
add({ group: 'Admin', section: LS, name: 'List Enquiries', method: 'GET', path: '/admin/contacts', auth: true, desc: 'Form submissions are created only through the public contact endpoint.', query: [['page', ''], ['limit', ''], ['search', 'name, email, phone, subject, message'], ['status', 'New | Contacted | Qualified | Converted | Lost'], ['isRead', 'true | false'], ['source', ''], ['service', ''], ['from / to', 'Date range']], response: ok('Enquiry list fetched', { items: [lead], pagination }) });
add({ group: 'Admin', section: LS, name: 'Get Enquiry', method: 'GET', path: '/admin/contacts/:id', auth: true, response: ok('Enquiry fetched', lead) });
add({ group: 'Admin', section: LS, name: 'Update Enquiry (status / notes)', method: 'PUT', path: '/admin/contacts/:id', auth: true, desc: 'Only `status`, `notes` and `isRead` can be changed.', body: { status: 'Qualified', notes: 'Call back Monday', isRead: true }, response: ok('Enquiry updated', { ...lead, status: 'Qualified', isRead: true }) });
add({ group: 'Admin', section: LS, name: 'Toggle Enquiry Read', method: 'PATCH', path: '/admin/contacts/:id/status', auth: true, desc: 'Flips `isRead` (or send `{ "isRead": true }`).', body: { isRead: true }, response: ok('Enquiry isRead set to true', { ...lead, isRead: true }) });
add({ group: 'Admin', section: LS, name: 'Delete Enquiry', method: 'DELETE', path: '/admin/contacts/:id', auth: true, response: ok('Enquiry deleted', { id: lead.id }) });
add({ group: 'Public', section: LS, name: 'Submit Contact Form', method: 'POST', path: '/public/contact', desc: 'Rate limited (10 / hour / IP). `website` is a hidden honeypot field: leave it out (or empty) in the real form; bots that fill it are silently ignored.', body: { name: 'Ravi Kumar', email: 'ravi@example.com', phone: '+91 98765 43210', subject: 'Website quote', service: 'Web Development', message: 'I need a website for my business.' }, status: 201, response: ok('Thank you! We have received your message and will get back to you shortly.', null), errorSample: [422, err('Validation failed', [{ field: 'email', message: 'email must be a valid email' }])] });

// ---------------- Newsletter ----------------
const sub = { id: id(8), email: 'sub@example.com', isActive: true, subscribedAt: ts.createdAt, ...ts };
const NS = 'Newsletter';
add({ group: 'Admin', section: NS, name: 'List Subscribers', method: 'GET', path: '/admin/newsletter', auth: true, query: [['page', ''], ['limit', ''], ['search', 'email'], ['isActive', 'true | false']], response: ok('Subscriber list fetched', { items: [sub], pagination }) });
add({ group: 'Admin', section: NS, name: 'Get Subscriber', method: 'GET', path: '/admin/newsletter/:id', auth: true, response: ok('Subscriber fetched', sub) });
add({ group: 'Admin', section: NS, name: 'Toggle Subscriber Status', method: 'PATCH', path: '/admin/newsletter/:id/status', auth: true, body: { isActive: false }, response: ok('Subscriber deactivated', { ...sub, isActive: false }) });
add({ group: 'Admin', section: NS, name: 'Delete Subscriber', method: 'DELETE', path: '/admin/newsletter/:id', auth: true, response: ok('Subscriber deleted', { id: sub.id }) });
add({ group: 'Public', section: NS, name: 'Subscribe', method: 'POST', path: '/public/newsletter/subscribe', body: { email: 'sub@example.com' }, status: 201, response: ok('Thanks for subscribing!', null) });
add({ group: 'Public', section: NS, name: 'Unsubscribe', method: 'POST', path: '/public/newsletter/unsubscribe', body: { email: 'sub@example.com' }, response: ok('You have been unsubscribed', null) });

// ---------------- Settings ----------------
const settings = { id: id(7), siteName: 'SUH Tech', tagline: 'Web App Development & DevOps', logo: '/uploads/logo.png', logoDark: '', favicon: '/uploads/favicon.ico', footerText: '© 2026 SUH Tech', contact: { email: 'reply@suhtech.in', supportEmail: '', phone: '+91-8178939033', whatsapp: '+91-8178939033', address: 'Bengaluru, India', mapUrl: '', workingHours: 'Mon-Sat 10am-7pm' }, social: { facebook: 'https://facebook.com/suhtech', instagram: '', linkedin: 'https://linkedin.com/company/suhtech', twitter: '', youtube: '', github: '' }, seo: { metaTitle: 'SUH Tech', metaDescription: '...', keywords: ['web development'], ogImage: '/uploads/og.png', googleAnalyticsId: '' }, gstNumber: '', maintenanceMode: false, leadEmailAlerts: true, ...ts };
const { leadEmailAlerts, ...publicSettings } = settings;
add({ group: 'Admin', section: 'Site Settings', name: 'Get Settings', method: 'GET', path: '/admin/settings', auth: true, desc: 'Singleton document; created automatically on first read.', response: ok('Settings fetched', settings) });
add({ group: 'Admin', section: 'Site Settings', name: 'Update Settings', method: 'PUT', path: '/admin/settings', auth: true, desc: 'Partial & deep-merged: sending `{"social":{"twitter":"..."}}` leaves the other social links untouched.', body: { siteName: 'SUH Tech', logo: '/uploads/logo.png', contact: { phone: '+91-8178939033' }, social: { twitter: 'https://twitter.com/suhtech' }, seo: { metaTitle: 'SUH Tech' }, maintenanceMode: false }, response: ok('Settings updated', settings) });
add({ group: 'Public', section: 'Site Settings', name: 'Get Site Settings (public)', method: 'GET', path: '/public/settings', desc: 'Logo, contact info, social links, SEO defaults. Admin-only flags are removed.', response: ok('Settings fetched', publicSettings) });

// ---------------- Media ----------------
const media = { id: id(6), filename: '1768473000000-a1b2c3d4e5f6.png', originalName: 'logo.png', title: '', alt: 'Company logo', folder: 'brand', mimeType: 'image/png', size: 20480, path: '/uploads/1768473000000-a1b2c3d4e5f6.png', url: 'http://localhost:5000/uploads/1768473000000-a1b2c3d4e5f6.png', isActive: true, ...ts };
const MS = 'Media Uploads';
add({ group: 'Admin', section: MS, name: 'Upload File(s)', method: 'POST', path: '/admin/media/upload', auth: true, desc: '`multipart/form-data`. Field `file` = one file (response is an object), field `files` = up to 10 files (response is an array). Optional text fields: `folder`, `alt`. Allowed: JPG, PNG, WEBP, GIF, AVIF, ICO, PDF - max 5 MB each (configurable). **Use `data.url` (or `data.path`) as the value of image fields in other modules.**', formData: [['file', 'file', 'The image'], ['folder', 'text', 'brand'], ['alt', 'text', 'Company logo']], status: 201, response: ok('1 file(s) uploaded', media), errorSample: [400, err('Unsupported file type "text/html". Allowed: JPG, PNG, WEBP, GIF, AVIF, ICO, PDF')] });
add({ group: 'Admin', section: MS, name: 'List Media', method: 'GET', path: '/admin/media', auth: true, query: [['page', ''], ['limit', ''], ['search', 'originalName, title, alt'], ['folder', ''], ['mimeType', 'e.g. image/png'], ['isActive', '']], response: ok('Media file list fetched', { items: [media], pagination }) });
add({ group: 'Admin', section: MS, name: 'Get Media', method: 'GET', path: '/admin/media/:id', auth: true, response: ok('Media file fetched', media) });
add({ group: 'Admin', section: MS, name: 'Update Media (alt/title/folder)', method: 'PUT', path: '/admin/media/:id', auth: true, body: { alt: 'Company logo', title: 'Logo', folder: 'brand' }, response: ok('Media file updated', media) });
add({ group: 'Admin', section: MS, name: 'Toggle Media Status', method: 'PATCH', path: '/admin/media/:id/status', auth: true, body: { isActive: false }, response: ok('Media file deactivated', { ...media, isActive: false }) });
add({ group: 'Admin', section: MS, name: 'Delete Media', method: 'DELETE', path: '/admin/media/:id', auth: true, desc: 'Deletes the record **and** the file on disk.', response: ok('Media file deleted', { id: media.id }) });

// ================= render =================
const fullPath = (p) => `${V}${p}`;
const pretty = (o) => JSON.stringify(o, null, 2);
const sections = [...new Set(endpoints.map((e) => `${e.group}|${e.section}`))];

// ---- Postman ----
const toItem = (e) => {
  const pmPath = e.path.split('/').filter(Boolean).map((p) => (p.startsWith(':') ? p : p));
  const headers = [];
  if (!e.formData && e.body) headers.push({ key: 'Content-Type', value: 'application/json' });
  const item = {
    name: e.name,
    request: {
      method: e.method,
      header: headers,
      ...(e.auth ? { auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{token}}', type: 'string' }] } } : { auth: { type: 'noauth' } }),
      url: {
        raw: `{{baseUrl}}${e.path}`, host: ['{{baseUrl}}'], path: pmPath,
        ...(e.path.includes(':') ? { variable: pmPath.filter((p) => p.startsWith(':')).map((p) => ({ key: p.slice(1), value: p === ':slug' ? 'my-slug' : '<id>' })) } : {}),
        ...(e.query.length ? { query: e.query.map(([k, d]) => ({ key: k, value: '', description: d, disabled: true })).filter((q) => !q.key.includes('/')) } : {}),
      },
      description: e.desc || '',
      ...(e.formData ? { body: { mode: 'formdata', formdata: e.formData.map(([key, type, value]) => (type === 'file' ? { key, type: 'file', src: [] } : { key, type: 'text', value })) } }
        : e.body ? { body: { mode: 'raw', raw: pretty(e.body), options: { raw: { language: 'json' } } } } : {}),
    },
    response: [{ name: 'Success', originalRequest: { method: e.method, url: { raw: `{{baseUrl}}${e.path}` } }, status: 'OK', code: e.status, _postman_previewlanguage: 'json', header: [{ key: 'Content-Type', value: 'application/json' }], body: pretty(e.response) },
      ...(e.errorSample ? [{ name: `Error ${e.errorSample[0]}`, originalRequest: { method: e.method, url: { raw: `{{baseUrl}}${e.path}` } }, status: 'Error', code: e.errorSample[0], _postman_previewlanguage: 'json', header: [], body: pretty(e.errorSample[1]) }] : [])],
  };
  if (e.test) item.event = [{ listen: 'test', script: { type: 'text/javascript', exec: [e.test] } }];
  return item;
};
const collection = {
  info: { name: 'SUH Tech API v1', description: 'Run **Admin Login** first - it saves the JWT into the `token` collection variable used by all admin requests. Change `baseUrl` for production.', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable: [{ key: 'baseUrl', value: `http://localhost:5000${V}` }, { key: 'token', value: '' }],
  item: ['Admin', 'Public'].map((g) => ({
    name: g,
    item: sections.filter((s) => s.startsWith(`${g}|`)).map((s) => ({ name: s.split('|')[1], item: endpoints.filter((e) => `${e.group}|${e.section}` === s).map(toItem) })),
  })),
};
fs.writeFileSync(path.join(__dirname, '../docs/SUHTech-API.postman_collection.json'), pretty(collection));

// ---- Markdown ----
let md = '';
for (const g of ['Admin', 'Public']) {
  md += `\n### ${g === 'Admin' ? '🔒 Admin APIs  (`/api/v1/admin/...`, JWT required except login)' : '🌐 Public APIs  (`/api/v1/public/...`, no auth, active content only)'}\n`;
  for (const s of sections.filter((x) => x.startsWith(`${g}|`))) {
    md += `\n#### ${s.split('|')[1]}\n`;
    for (const e of endpoints.filter((x) => `${x.group}|${x.section}` === s)) {
      md += `\n<details>\n<summary><code>${e.method}</code> <code>${fullPath(e.path)}</code> - ${e.name}</summary>\n\n`;
      if (e.desc) md += `${e.desc}\n\n`;
      md += `**Auth:** ${e.auth ? 'Bearer token required' : 'none'}\n\n`;
      if (e.query.length) md += `**Query params**\n\n| Param | Description |\n|---|---|\n${e.query.map(([k, d]) => `| \`${k}\` | ${d} |`).join('\n')}\n\n`;
      if (e.formData) md += `**Body** (\`multipart/form-data\`)\n\n| Field | Type | Example |\n|---|---|---|\n${e.formData.map(([k, t, v]) => `| \`${k}\` | ${t} | ${v} |`).join('\n')}\n\n`;
      else if (e.body) md += `**Request body**\n\n\`\`\`json\n${pretty(e.body)}\n\`\`\`\n\n`;
      md += `**Response ${e.status}**\n\n\`\`\`json\n${pretty(e.response)}\n\`\`\`\n\n`;
      if (e.errorSample) md += `**Response ${e.errorSample[0]}**\n\n\`\`\`json\n${pretty(e.errorSample[1])}\n\`\`\`\n\n`;
      md += '</details>\n';
    }
  }
}
md = `\n_${endpoints.length} endpoints. Generated by \`npm run docs\` - do not edit by hand._\n${md}`;
fs.writeFileSync(path.join(__dirname, '../docs/API.md'), `# SUH Tech API Reference\n${md}`);

const readmePath = path.join(__dirname, '../README.md');
if (fs.existsSync(readmePath)) {
  const r = fs.readFileSync(readmePath, 'utf8');
  const out = r.replace(/<!-- API:START -->[\s\S]*<!-- API:END -->/, () => `<!-- API:START -->\n${md}\n<!-- API:END -->`);
  fs.writeFileSync(readmePath, out);
}
console.log(`Generated docs for ${endpoints.length} endpoints`);
module.exports = { endpoints };
