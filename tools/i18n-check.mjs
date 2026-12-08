import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Keep full diagnostics on disk; only failing check summaries enter the review loop.
const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'build/out/i18n-check');
mkdirSync(out, { recursive: true });
const checks = [
  ['guards', ['tests/i18n.test.mjs']],
  ['coverage', ['tests/i18n-coverage.test.mjs']],
  ['build', ['build/build.mjs', '--verify-only']],
];
if (process.argv.includes('--browser')) checks.push(['browser', ['tests/i18n-browser.test.mjs']]);
const results = [];
for (const [name, args] of checks) {
  const run = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 180000, windowsHide: true });
  const log = `${run.stdout || ''}${run.stderr || ''}${run.error?.message || ''}`;
  const path = join(out, `${name}.log`);
  writeFileSync(path, log);
  const result = { name, passed: run.status === 0, log: path };
  results.push(result);
  console.log(`${result.passed ? 'PASS' : 'FAIL'} ${name}: ${path}`);
  if (!result.passed) console.log(log.split(/\r?\n/).filter(line => /Error:|AssertionError|stale|missing|regress/i.test(line)).slice(0, 6).join('\n'));
}
writeFileSync(join(out, 'summary.json'), JSON.stringify(results, null, 2) + '\n');
if (results.some(r => !r.passed)) process.exitCode = 1;
