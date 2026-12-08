import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { inventory, ROOT } from '../tools/i18n-inventory.mjs';

const main = ['index.html', 'bridge/index.html', 'farm/index.html', 'btc/index.html', 'front/main.js', 'bridge/app.js', 'farm/app.js', 'btc/app.js'];
const result = inventory();
assert.deepEqual(result.parseErrors, [], 'UI source parsing must succeed');
const pages = Object.fromEntries(main.map(file => {
  const rows = result.records.filter(r => r.file === file);
  const keys = [...new Set(rows.map(r => r.text))].sort();
  const translated = [...new Set(rows.filter(r => r.translated).map(r => r.text))].sort();
  return [file, { total: keys.length, translated: translated.length, keys: translated }];
}));
const baselinePath = resolve(ROOT, 'tests/i18n-coverage-baseline.json');
const out = resolve(ROOT, 'build/out/i18n-check');
mkdirSync(out, { recursive: true });
writeFileSync(resolve(out, 'coverage.json'), JSON.stringify({ pages, untranslated: result.records.filter(r => !r.translated) }, null, 2) + '\n');
// Explicit maintenance command only; a normal test can never lower the baseline.
if (process.argv.includes('--update-baseline')) writeFileSync(baselinePath, JSON.stringify(pages, null, 2) + '\n');
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
for (const file of main) {
  const now = pages[file], before = baseline[file];
  assert.ok(now.total > 0, `${file}: missing source or scanner regression`);
  assert.ok(now.translated * before.total >= before.translated * now.total, `${file}: translation coverage regressed`);
  for (const key of before.keys) assert.ok(now.keys.includes(key), `${file}: translated copy removed or missing: ${key}`);
}
console.log(`Coverage checked for ${main.length} main HTML/JS sources; ${result.records.filter(r => !r.translated).length} untranslated occurrences reported in build/out/i18n-check/coverage.json (includes protocol names and unsafe templates).`);
