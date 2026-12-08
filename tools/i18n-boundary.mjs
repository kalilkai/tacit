import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

// Check the presentation boundary against the original language-switcher commit.
const base = process.argv[2];
assert.ok(base, 'Usage: node tools/i18n-boundary.mjs <review-base-commit>');
const files = execFileSync('git', ['diff', '--name-only', base, '--', 'dapp'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const scripts = html => [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/\bsrc\s*=/.test(m[1])).map(m => m[2].replaceAll('\r\n','\n'));
const attrs = html => {
  const dom = new JSDOM(html, { virtualConsole: new VirtualConsole() }), out=[];
  for(const el of dom.window.document.querySelectorAll('input,textarea,select,option,button,a,form')) {
    if(el.closest('[data-i18n-ignore]')) continue;
    out.push([el.tagName, ...['id','name','type','value','href','action','onclick','onchange','disabled','selected','checked'].map(name=>el.getAttribute(name)), ...[...el.attributes].filter(a=>a.name.startsWith('data-')&&!a.name.startsWith('data-i18n')).map(a=>[a.name,a.value])]);
  }
  dom.window.close(); return out;
};
for(const file of files) {
  assert.ok(!file.startsWith('dapp/admin/'), 'Admin page changed: '+file);
  if(!file.endsWith('.html')) continue;
  const before=execFileSync('git',['show',base+':'+file],{encoding:'utf8',maxBuffer:10*1024*1024}),after=readFileSync(file,'utf8');
  assert.deepEqual(scripts(after),scripts(before),file+': inline logic changed');
  assert.deepEqual(attrs(after),attrs(before),file+': control attributes changed');
}
for(const file of files.filter(f=>f.endsWith('.js')&&!f.startsWith('dapp/i18n/'))) {
  assert.ok(['dapp/farm/app.js','dapp/praxis/app.js'].includes(file),'Unexpected runtime change: '+file);
  const before=execFileSync('git',['show',base+':'+file],{encoding:'utf8'}).replaceAll('\r\n','\n');
  const after=readFileSync(file,'utf8').replaceAll('\r\n','\n').replace("import { t } from '../i18n/text.js';\n",'')
    .replace("t('{n} TAC a day', { n: tacTxt(f.perDay) })",'`${tacTxt(f.perDay)} TAC a day`')
    .replace("confirm(t('That does not look like a 0x address (0x and 40 letters or digits), so no TAC could be sent to it. Continue without one?'))","confirm('That does not look like a 0x address (0x and 40 letters or digits), so no TAC could be sent to it. Continue without one?')");
  assert.equal(after,before,file+': change beyond reviewed display expressions');
}
console.log('Presentation boundary: inline logic and control attributes unchanged; only two reviewed display expressions changed.');
