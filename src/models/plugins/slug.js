const slugify = require('../../utils/slugify');

/** Adds a unique `slug` generated from `source` (default "title") when none is given. */
module.exports = function slugPlugin(schema, { source = 'title' } = {}) {
  schema.add({ slug: { type: String, unique: true, index: true, trim: true, lowercase: true } });

  schema.pre('validate', async function setSlug() {
    let base;
    if (this.isModified('slug') && this.slug) base = slugify(this.slug);
    else if (!this.slug && this[source]) base = slugify(this[source]);
    if (!base) return;

    let candidate = base;
    let n = 1;
    // eslint-disable-next-line no-await-in-loop
    while (await this.constructor.exists({ slug: candidate, _id: { $ne: this._id } })) {
      n += 1;
      candidate = `${base}-${n}`;
    }
    this.slug = candidate;
  });
};
