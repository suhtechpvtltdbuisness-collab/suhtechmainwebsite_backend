/** Every successful response has the shape { success, message, data }. */
const send = (res, status, message, data = null) =>
  res.status(status).json({ success: true, message, data });

exports.ok = (res, data, message = 'Success') => send(res, 200, message, data);
exports.created = (res, data, message = 'Created successfully') => send(res, 201, message, data);

/** List responses: data = { items: [...], pagination: { total, page, limit, pages } } */
exports.list = (res, items, { total, page, limit }, message = 'Fetched successfully') =>
  send(res, 200, message, {
    items,
    pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) },
  });
