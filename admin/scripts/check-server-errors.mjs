// Fails when an API error message (ApiErrors.Fail in api/src) has no Arabic in src/locales/serverErrors.ar.ts.
// Run: npm run check:errors
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (['bin', 'obj'].includes(e.name) ? [] : walk(join(dir, e.name))) : e.name.endsWith('.cs') ? [join(dir, e.name)] : []);

const catalog = readFileSync(new URL('../src/locales/serverErrors.ar.ts', import.meta.url), 'utf8');
const keys = new Set([...catalog.matchAll(/^ {2}(['"])(.*?)\1: /gm)].map((m) => m[2].replace(/\\'/g, "'")));
const missing = new Set();
for (const file of walk(new URL('../../api/src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  for (const m of readFileSync(file, 'utf8').matchAll(/ApiErrors\.Fail\(\s*\d+\s*,\s*"((?:[^"\\]|\\.)*)"/g))
    if (!keys.has(m[1])) missing.add(m[1]);
}
if (missing.size) {
  console.error(`No Arabic for ${missing.size} API message(s):\n` + [...missing].map((x) => `  ${x}`).join('\n'));
  process.exit(1);
}
console.log(`All API messages have Arabic (${keys.size}).`);
