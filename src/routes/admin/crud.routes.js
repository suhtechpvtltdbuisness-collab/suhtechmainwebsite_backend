const express = require('express');
const v = require('../../validators/builder');

/**
 * Standard admin router for a module.
 *   GET    /            list (page, limit, search, sortBy, order, <filters>)
 *   POST   /            create             (skip with create:false)
 *   GET    /:id         read one
 *   PUT    /:id         update (partial body allowed)
 *   PATCH  /:id/status  toggle active/inactive (or set it: { "isActive": true })
 *   DELETE /:id         delete
 */
module.exports = (c, validators, { create = true } = {}) => {
  const r = express.Router();
  r.get('/', c.adminList);
  if (create) r.post('/', validators.create, c.adminCreate);
  r.get('/:id', v.idParam, c.adminGet);
  r.put('/:id', v.idParam, validators.update, c.adminUpdate);
  r.patch('/:id/status', v.idParam, require('../../validators/specs').status, c.adminToggle);
  r.delete('/:id', v.idParam, c.adminRemove);
  return r;
};
