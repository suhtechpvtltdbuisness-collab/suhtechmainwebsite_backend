const express = require('express');
const { protect } = require('../../middlewares/auth');
const { loginLimiter } = require('../../middlewares/rateLimiters');
const { uploadFiles } = require('../../middlewares/upload');
const V = require('../../validators/specs');
const vb = require('../../validators/builder');
const m = require('../../controllers/modules');
const auth = require('../../controllers/auth.controller');
const settings = require('../../controllers/settings.controller');
const media = require('../../controllers/media.controller');
const newsletter = require('../../controllers/newsletter.controller');
const dashboard = require('../../controllers/dashboard.controller');
const crudRoutes = require('./crud.routes');

const router = express.Router();

// ---- Auth (login is the only public admin route) ----
router.post('/auth/login', loginLimiter, V.login, auth.login);
router.use(protect); // everything below requires a valid JWT

router.post('/auth/logout', auth.logout);
router.get('/auth/me', auth.me);
router.put('/auth/me', V.profile, auth.updateProfile);
router.put('/auth/change-password', V.changePassword, auth.changePassword);

router.get('/dashboard', dashboard.stats);

// ---- Settings (singleton) ----
router.get('/settings', settings.get);
router.put('/settings', V.settings, settings.update);

// ---- Media ----
router.post('/media/upload', uploadFiles, media.upload);
router.get('/media', m.media.adminList);
router.get('/media/:id', vb.idParam, m.media.adminGet);
router.put('/media/:id', vb.idParam, V.mediaUpdate.update, m.media.adminUpdate);
router.patch('/media/:id/status', vb.idParam, V.status, m.media.adminToggle);
router.delete('/media/:id', vb.idParam, media.remove);

// ---- Content modules ----
router.use('/heroes', crudRoutes(m.hero, V.hero));
router.use('/pages', crudRoutes(m.page, V.page));
router.use('/blogs', crudRoutes(m.blog, V.blog));
router.use('/services', crudRoutes(m.service, V.service));
router.use('/portfolio', crudRoutes(m.portfolio, V.portfolio));
router.use('/testimonials', crudRoutes(m.testimonial, V.testimonial));
router.use('/faqs', crudRoutes(m.faq, V.faq));
router.use('/jobs', crudRoutes(m.job, V.job));

// ---- Enquiries: view / update status+notes / mark read / delete (no create) ----
router.use('/contacts', crudRoutes(m.contact, V.contactAdmin, { create: false }));

// ---- Newsletter subscribers ----
router.use('/newsletter', crudRoutes(newsletter.crud, { create: [], update: V.status }, { create: false }));

module.exports = router;
