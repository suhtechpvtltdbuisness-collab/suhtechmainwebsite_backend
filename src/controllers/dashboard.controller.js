const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const M = require('../models/Contact');
const Blog = require('../models/Blog');
const Service = require('../models/Service');
const Portfolio = require('../models/Portfolio');
const Testimonial = require('../models/Testimonial');
const Faq = require('../models/Faq');
const Job = require('../models/Job');
const Hero = require('../models/Hero');
const Page = require('../models/Page');
const Media = require('../models/Media');
const Newsletter = require('../models/Newsletter');

const split = async (Model) => {
  const [total, active] = await Promise.all([Model.countDocuments(), Model.countDocuments({ isActive: true })]);
  return { total, active, inactive: total - active };
};

exports.stats = asyncHandler(async (req, res) => {
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCMonth(since.getUTCMonth() - 5);
  since.setUTCHours(0, 0, 0, 0);

  const [content, leadsTotal, leadsNew, leadsUnread, leadsByStatus, monthly, recentLeads] = await Promise.all([
    Promise.all([Hero, Page, Blog, Service, Portfolio, Testimonial, Faq, Job, Media, Newsletter].map(split)),
    M.countDocuments(),
    M.countDocuments({ status: 'New' }),
    M.countDocuments({ isRead: false }),
    M.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    M.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, leads: { $sum: 1 } } },
      { $sort: { '_id.y': 1, '_id.m': 1 } },
    ]),
    M.find().sort({ createdAt: -1 }).limit(5),
  ]);

  const keys = ['heroes', 'pages', 'blogs', 'services', 'portfolio', 'testimonials', 'faqs', 'jobs', 'media', 'subscribers'];
  ok(res, {
    content: Object.fromEntries(keys.map((k, i) => [k, content[i]])),
    leads: {
      total: leadsTotal,
      new: leadsNew,
      unread: leadsUnread,
      byStatus: Object.fromEntries(leadsByStatus.map((s) => [s._id, s.count])),
      monthly: monthly.map((m) => ({ year: m._id.y, month: m._id.m, leads: m.leads })),
      recent: recentLeads,
    },
  }, 'Dashboard stats fetched');
});
