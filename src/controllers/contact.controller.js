const Contact = require('../models/Contact');
const asyncHandler = require('../utils/asyncHandler');
const { created } = require('../utils/response');
const { sendLeadEvent } = require('../utils/metaCapi');

/** Public contact-form submission. `website` is a honeypot: bots fill it, humans never see it. */
exports.submit = asyncHandler(async (req, res) => {
  const thanks = 'Thank you! We have received your message and will get back to you shortly.';
  if (req.body.website) return created(res, null, thanks); // silently drop bots

  const { name, email, phone, subject, service, message } = req.body;
  await Contact.create({ name, email, phone, subject, service, message, ipAddress: req.ip });
  sendLeadEvent(req.body.meta); // not awaited: the visitor does not wait for Meta
  return created(res, null, thanks);
});
