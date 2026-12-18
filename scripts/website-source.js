/** Reads the built-in content literals out of the website/admin source files. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');

/** Source text of the array/object literal assigned to `const <name> =`. */
function literal(src, name) {
  const m = new RegExp(`const ${name}\\s*=\\s*`).exec(src);
  if (!m) throw new Error(`const ${name} not found`);
  const start = m.index + m[0].length;
  let depth = 0;
  for (let i = start; i < src.length; i += 1) {
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') {
      for (i += 1; src[i] !== c; i += 1) if (src[i] === '\\') i += 1;
    } else if (c === '/' && src[i + 1] === '/') {
      i = src.indexOf('\n', i);
    } else if (c === '/' && src[i + 1] === '*') {
      i = src.indexOf('*/', i) + 1;
    } else if (c === '{' || c === '[') depth += 1;
    else if (c === '}' || c === ']') {
      depth -= 1;
      if (!depth) return src.slice(start, i + 1);
    }
  }
  throw new Error(`const ${name} is not closed`);
}

/** Evaluates that literal. `scope` supplies identifiers it refers to (icons, images). */
function read(file, name, scope = {}) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const code = `(${literal(src, name)})`;
  const sandbox = { ...scope };
  for (;;) {
    try {
      // round-trip so the result belongs to this realm and drops non-data values
      return JSON.parse(JSON.stringify(vm.runInNewContext(code, sandbox)));
    } catch (e) {
      const missing = /^(\w+) is not defined/.exec(e.message);
      if (!missing) throw e;
      sandbox[missing[1]] = missing[1];
    }
  }
}

module.exports = { read };
