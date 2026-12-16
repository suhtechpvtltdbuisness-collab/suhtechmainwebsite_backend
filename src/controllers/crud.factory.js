const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created, list } = require('../utils/response');
const { buildListQuery } = require('../utils/apiFeatures');

const PROTECTED = ['_id', 'id', '__v', 'createdAt', 'updatedAt'];
const pick = (obj, fields) => (fields ? Object.fromEntries(fields.filter((f) => f in obj).map((f) => [f, obj[f]])) : { ...obj });
const strip = (obj) => { PROTECTED.forEach((k) => delete obj[k]); return obj; };
const isObjectId = (v) => /^[a-f\d]{24}$/i.test(v);

/**
 * Builds the standard admin + public handlers for a Mongoose model.
 *
 * options:
 *   label           "Blog"                       used in messages
 *   searchFields    fields matched by ?search=
 *   filterFields    { field: 'string'|'boolean'|'number' } allowed as ?field=value
 *   defaultSort     default sort for lists
 *   statusField     field flipped by PATCH /:id/status (default "isActive")
 *   writableFields  whitelist for create/update body (default: whole body)
 *   publicFilter    extra filter for public reads (merged with {isActive:true})
 *   publicSelect    fields hidden from public responses, e.g. '-notes'
 *   trackViews      increment `views` on public single read
 */
module.exports = function createCrud(Model, opts = {}) {
  const {
    label = Model.modelName,
    searchFields = [],
    filterFields = {},
    defaultSort = { createdAt: -1 },
    statusField = 'isActive',
    writableFields,
    publicFilter = {},
    publicSelect = '',
    trackViews = false,
  } = opts;
  const hasSlug = !!Model.schema.path('slug');
  const lq = (query, extra = {}) => buildListQuery(query, { schema: Model.schema, searchFields, filterFields: { ...filterFields, ...extra }, defaultSort });

  const find = (filter, select) => {
    const q = Model.findOne(filter);
    return select ? q.select(select) : q;
  };

  // ------------------------------ ADMIN ------------------------------
  const adminList = asyncHandler(async (req, res) => {
    const { filter, sort, skip, limit, page } = lq(req.query);
    const [items, total] = await Promise.all([Model.find(filter).sort(sort).skip(skip).limit(limit), Model.countDocuments(filter)]);
    list(res, items, { total, page, limit }, `${label} list fetched`);
  });

  const adminGet = asyncHandler(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    ok(res, doc, `${label} fetched`);
  });

  const adminCreate = asyncHandler(async (req, res) => {
    const doc = await Model.create(strip(pick(req.body, writableFields)));
    created(res, doc, `${label} created`);
  });

  const adminUpdate = asyncHandler(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    doc.set(strip(pick(req.body, writableFields)));
    await doc.save(); // save() so validators + slug/published hooks run
    ok(res, doc, `${label} updated`);
  });

  const adminToggle = asyncHandler(async (req, res) => {
    const doc = await Model.findById(req.params.id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    const explicit = req.body && typeof req.body[statusField] === 'boolean' ? req.body[statusField] : undefined;
    doc[statusField] = explicit !== undefined ? explicit : !doc[statusField];
    await doc.save();
    ok(res, doc, `${label} ${statusField === 'isActive' ? (doc[statusField] ? 'activated' : 'deactivated') : `${statusField} set to ${doc[statusField]}`}`);
  });

  const adminRemove = asyncHandler(async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    ok(res, { id: doc.id }, `${label} deleted`);
  });

  // ------------------------------ PUBLIC ------------------------------
  const activeFilter = () => ({ isActive: true, ...publicFilter });

  const publicList = asyncHandler(async (req, res) => {
    const { filter, sort, skip, limit, page } = lq(req.query);
    const final = { ...filter, ...activeFilter() };
    const q = Model.find(final).sort(sort).skip(skip).limit(limit);
    if (publicSelect) q.select(publicSelect);
    const [items, total] = await Promise.all([q, Model.countDocuments(final)]);
    list(res, items, { total, page, limit }, `${label} list fetched`);
  });

  const publicGet = asyncHandler(async (req, res) => {
    const key = req.params.slug;
    const where = isObjectId(key) ? { _id: key } : hasSlug ? { slug: key.toLowerCase() } : null;
    if (!where) throw ApiError.notFound(`${label} not found`);
    const filter = { ...where, ...activeFilter() };
    const doc = trackViews
      ? await Model.findOneAndUpdate(filter, { $inc: { views: 1 } }, { returnDocument: 'after' }).select(publicSelect || '')
      : await find(filter, publicSelect);
    if (!doc) throw ApiError.notFound(`${label} not found`);
    ok(res, doc, `${label} fetched`);
  });

  return { adminList, adminGet, adminCreate, adminUpdate, adminToggle, adminRemove, publicList, publicGet };
};
