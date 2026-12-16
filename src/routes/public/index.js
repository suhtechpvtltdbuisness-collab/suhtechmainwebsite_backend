const express = require('express');
const V = require('../../validators/specs');
const { formLimiter } = require('../../middlewares/rateLimiters');
const m = require('../../controllers/modules');
const settings = require('../../controllers/settings.controller');
const contact = require('../../controllers/contact.controller');
const newsletter = require('../../controllers/newsletter.controller');

const router = express.Router();

// Read-only, no auth. Only isActive:true content is ever returned.
const readOnly = (path, c, { bySlug = true } = {}) => {
  router.get(path, c.publicList);
  if (bySlug) router.get(`${path}/:slug`, c.publicGet);
};

router.get('/settings', settings.publicGet);
readOnly('/heroes', m.hero, { bySlug: false });   // ?placement=home
readOnly('/pages', m.page);                        // /pages/about
readOnly('/blogs', m.blog);                        // ?category= &tags= &isFeatured=
readOnly('/services', m.service);
readOnly('/portfolio', m.portfolio);
readOnly('/testimonials', m.testimonial, { bySlug: false });
readOnly('/faqs', m.faq, { bySlug: false });       // ?category=
readOnly('/jobs', m.job);

// Forms (rate limited)
router.post('/contact', formLimiter, V.contactSubmit, contact.submit);
router.post('/newsletter/subscribe', formLimiter, V.newsletter, newsletter.subscribe);
router.post('/newsletter/unsubscribe', formLimiter, V.newsletter, newsletter.unsubscribe);

module.exports = router;
