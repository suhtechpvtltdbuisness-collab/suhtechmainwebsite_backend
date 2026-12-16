const Setting = require('../models/Setting');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

const FIELDS = ['siteName', 'tagline', 'logo', 'logoDark', 'favicon', 'footerText', 'gstNumber', 'maintenanceMode', 'leadEmailAlerts', 'contact', 'social', 'seo'];

/** Flattens nested objects to dot-paths so a partial update (e.g. only social.twitter) doesn't wipe siblings. */
const flatten = (obj, prefix = '', out = {}) => {
  Object.entries(obj).forEach(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  });
  return out;
};

exports.get = asyncHandler(async (req, res) => ok(res, await Setting.getSingleton(), 'Settings fetched'));

exports.update = asyncHandler(async (req, res) => {
  const body = Object.fromEntries(FIELDS.filter((f) => f in req.body).map((f) => [f, req.body[f]]));
  await Setting.getSingleton();
  const doc = await Setting.findOneAndUpdate({ key: 'main' }, { $set: flatten(body) }, { returnDocument: 'after', runValidators: true });
  ok(res, doc, 'Settings updated');
});

exports.publicGet = asyncHandler(async (req, res) => ok(res, await Setting.getSingleton().then((s) => s.toJSON()).then(({ leadEmailAlerts, key, ...rest }) => rest), 'Settings fetched'));
