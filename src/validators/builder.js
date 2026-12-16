const { body, param } = require('express-validator');
const validate = require('../middlewares/validate');

/**
 * Field spec:  { name, type, required, max, min, enum, children }
 * types: string | email | boolean | int | number | date | array | object
 * `partial: true` (used for PUT/PATCH) makes every field optional.
 */
function chain(prefix, f, partial) {
  const name = prefix ? `${prefix}.${f.name}` : f.name;
  let c = body(name);

  if (f.required && !partial) c = c.exists({ checkNull: true }).withMessage(`${f.name} is required`).bail().notEmpty().withMessage(`${f.name} is required`).bail();
  else c = c.optional({ values: 'null' }); // undefined/null skipped; empty string allowed -> validated below

  switch (f.type || 'string') {
    case 'string':
      c = c.isString().withMessage(`${f.name} must be text`).bail().trim();
      if (f.enum) c = c.isIn(f.enum).withMessage(`${f.name} must be one of: ${f.enum.join(', ')}`);
      if (f.max) c = c.isLength({ max: f.max }).withMessage(`${f.name} must be at most ${f.max} characters`);
      if (f.min) c = c.isLength({ min: f.min }).withMessage(`${f.name} must be at least ${f.min} characters`);
      break;
    case 'email':
      c = c.trim().isEmail().withMessage(`${f.name} must be a valid email`).normalizeEmail({ gmail_remove_dots: false });
      break;
    case 'boolean':
      c = c.isBoolean().withMessage(`${f.name} must be true or false`).bail().toBoolean();
      break;
    case 'int':
      c = c.isInt({ min: f.min, max: f.max }).withMessage(`${f.name} must be a whole number${f.min != null ? ` (min ${f.min}${f.max != null ? `, max ${f.max}` : ''})` : ''}`).bail().toInt();
      break;
    case 'number':
      c = c.isFloat().withMessage(`${f.name} must be a number`).bail().toFloat();
      break;
    case 'date':
      c = c.optional({ values: 'falsy' }).isISO8601().withMessage(`${f.name} must be an ISO date (YYYY-MM-DD)`);
      break;
    case 'array':
      c = c.isArray({ max: f.max || 100 }).withMessage(`${f.name} must be an array`);
      break;
    case 'object':
      c = c.isObject().withMessage(`${f.name} must be an object`);
      break;
    default:
      break;
  }

  const out = [c];
  (f.children || []).forEach((child) => {
    out.push(...chain(`${name}${f.type === 'array' ? '.*' : ''}`, child, true));
  });
  return out;
}

const build = (spec, partial = false) => [...spec.flatMap((f) => chain('', f, partial)), validate];

/** Returns { create, update } middleware arrays for a module spec. */
const forSpec = (spec) => ({ create: build(spec, false), update: build(spec, true) });

const idParam = [param('id').isMongoId().withMessage('Invalid id'), validate];

module.exports = { build, forSpec, idParam };
