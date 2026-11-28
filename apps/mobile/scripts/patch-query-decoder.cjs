// Compatibility adapter for query-string 7 and the patched ESM decoder 0.5.1.
// Remove when Expo Router no longer depends on query-string 7.
const fs = require('node:fs');
const path = require('node:path');
const manifest = require.resolve('query-string/package.json');
const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
if (pkg.version !== '7.1.3') throw new Error('Reassess query-string adapter for ' + pkg.version);
const entry = path.join(path.dirname(manifest), 'index.js');
const original = "const decodeComponent = require('decode-uri-component');";
const replacement = "const decoder = require('decode-uri-component');\nconst decodeComponent = decoder.default || decoder;";
let source = fs.readFileSync(entry, 'utf8');
if (!source.includes(replacement)) {
  if (!source.includes(original)) throw new Error('Unexpected query-string source');
  fs.writeFileSync(entry, source.replace(original, replacement));
}
const assert = require('node:assert/strict');
const qs = require(entry);
assert.equal(qs.parse('name=Mar%C3%ADa+Jos%C3%A9').name, 'María José');
assert.equal(qs.stringify({name:'María José'}), 'name=Mar%C3%ADa%20Jos%C3%A9');
assert.equal(qs.parse('x=%ZZ').x, '%ZZ');
assert.deepEqual(qs.parse('x=a&x=b').x,['a','b']);
const malformed = '%E0%A4'.repeat(2000);
assert.equal(typeof qs.parse('x='+malformed).x, 'string');
console.log('QUERY_DECODER_COMPATIBILITY=PASS');
