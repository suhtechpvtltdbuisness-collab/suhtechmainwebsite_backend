/**
 * Turns query-string params into a Mongo filter / sort / pagination.
 *
 *   ?page=1&limit=10          pagination (limit max 100)
 *   ?search=react             case-insensitive match on the module's searchFields
 *   ?sortBy=createdAt&order=desc
 *   ?<filterField>=value      only fields whitelisted by the module (booleans/numbers cast)
 *   ?from=2026-01-01&to=...   createdAt date range
 */
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const cast = (value, type) => {
  if (type === 'boolean') return value === 'true' || value === '1' ? true : value === 'false' || value === '0' ? false : undefined;
  if (type === 'number') return Number.isNaN(Number(value)) ? undefined : Number(value);
  return value;
};

function buildListQuery(query, { schema, searchFields = [], filterFields = {}, defaultSort = { createdAt: -1 }, maxLimit = 100 }) {
  const str = (v) => (typeof v === 'string' ? v.trim() : undefined);

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), maxLimit);

  const filter = {};

  const search = str(query.search);
  if (search && searchFields.length) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = searchFields.map((f) => ({ [f]: rx }));
  }

  Object.entries(filterFields).forEach(([field, type]) => {
    const raw = str(query[field]);
    if (raw === undefined || raw === '') return;
    const value = cast(raw, type);
    if (value !== undefined) filter[field] = value;
  });

  const from = str(query.from);
  const to = str(query.to);
  if ((from && !Number.isNaN(Date.parse(from))) || (to && !Number.isNaN(Date.parse(to)))) {
    filter.createdAt = {};
    if (from && !Number.isNaN(Date.parse(from))) filter.createdAt.$gte = new Date(from);
    if (to && !Number.isNaN(Date.parse(to))) {
      const end = new Date(to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(to)) end.setUTCHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  let sort = defaultSort;
  const sortBy = str(query.sortBy);
  if (sortBy && (schema.path(sortBy) || ['createdAt', 'updatedAt'].includes(sortBy))) {
    sort = { [sortBy]: str(query.order) === 'asc' ? 1 : -1 };
  }

  return { filter, sort, page, limit, skip: (page - 1) * limit };
}

module.exports = { buildListQuery };
