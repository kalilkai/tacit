import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import { buildSync } from 'esbuild';
import hant from '../dapp/i18n/zh-Hant.js';
import attributes from '../dapp/i18n/attributes.js';

const normalize = text => text.replace(/\s+/g, ' ').trim();
const escape = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const skipped = new Set(['script','style','noscript','template','svg','code','pre','textarea','select','option','title']);
export function markI18n(html) {
  const doc = parse(html, { sourceCodeLocationInfo: true }), edits = [];
  const walk = node => {
    if (skipped.has(node.tagName)) return;
    const attrs = node.attrs || [], loc = node.sourceCodeLocation;
    if (attrs.some(a => a.name === 'data-i18n-ignore' || a.name === 'contenteditable' || a.name === 'translate' && a.value === 'no')) return;
    if (loc?.startTag) {
      let add = '';
      const text = (node.childNodes || []).find(n => n.nodeName === '#text' && Object.hasOwn(hant, normalize(n.value)));
      if (text && !attrs.some(a => a.name === 'data-i18n')) add += ` data-i18n="${escape(normalize(text.value))}"`;
      const allowed = attrs.filter(a => attributes[a.name]?.includes(normalize(a.value))).map(a => a.name);
      if (allowed.length && !attrs.some(a => a.name === 'data-i18n-attrs')) add += ` data-i18n-attrs="${allowed.join(' ')}"`;
      if (add) {
        const end = loc.startTag.endOffset - (html[loc.startTag.endOffset - 2] === '/' ? 2 : 1);
        edits.push({ end, add });
      }
    }
    for (const child of node.childNodes || []) walk(child);
  };
  walk(doc);
  for (const { end, add } of edits.sort((a,b) => b.end-a.end)) html = html.slice(0,end) + add + html.slice(end);
  return html;
}

// Hash-only pages retain a hash-only script policy. Their i18n asset is bundled
// (no imported modules) and authorized by its exact integrity hash, not 'self'.
export function siteI18n(dapp, write) {
  const drift = [];
  const bundle = buildSync({ entryPoints: [join(dapp,'i18n/i18n.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020' }).outputFiles[0].text;
  const bundlePath = join(dapp,'i18n/pinned.js');
  if (!existsSync(bundlePath) || readFileSync(bundlePath,'utf8') !== bundle) {
    drift.push('i18n/pinned.js does not match its source');
    if (write) writeFileSync(bundlePath,bundle);
  }
  const integrity = 'sha256-' + createHash('sha256').update(bundle).digest('base64');
  const css = readFileSync(join(dapp,'i18n/i18n.css'),'utf8').trim();
  const token = createHash('sha256').update(readFileSync(join(dapp,'i18n/i18n.js'))).digest('hex').slice(0,8);
  for (const rel of readdirSync(dapp,{recursive:true}).map(p=>p.replaceAll('\\','/')).filter(p=>p.endsWith('.html')&&!p.startsWith('admin/'))) {
    const file = join(dapp,rel), before=readFileSync(file,'utf8');
    // The SPX hero/below fragments are included by the existing build, not pages.
    if (!/<html\b/i.test(before)) continue;
    let after = before;
    if (!after.includes('<!-- chrome:head:begin')) {
      const previous = /<script src="\/i18n\/pinned.js" integrity="([^"]+)"/.exec(after)?.[1];
      if (previous) after = after.replace(` '${previous}'`, '');
      after = after.replace(/\n?<!-- i18n:begin -->[\s\S]*?<!-- i18n:end -->\n?/g,'\n');
      const csp = /<meta[^>]+http-equiv="Content-Security-Policy"[^>]+content="([^"]+)"/i.exec(after);
      const self = csp ? /script-src[^;]*'self'/.test(csp[1]) : true;
      let script;
      if (self) script = `<script type="module" src="/i18n/i18n.js?cb=${token}"></script>`;
      else {
        let policy = csp[1];
        policy = /(?:^|;\s*)script-src(?:\s|;|$)/.test(policy) ? policy.replace(/script-src([^;]*)/, (_, rest) => `script-src${rest} '${integrity}'`) : `script-src '${integrity}'; ${policy}`;
        after = after.replace(csp[1], policy);
        script = `<script src="/i18n/pinned.js" integrity="${integrity}" defer></script>`;
      }
      after = after.replace('</head>', `<!-- i18n:begin -->\n<style>\n${css}\n</style>\n${script}\n<!-- i18n:end -->\n</head>`);
    }
    after = markI18n(after);
    if (after !== before) {
      drift.push(`${rel} i18n markup is stale`);
      if (write) writeFileSync(file,after);
    }
  }
  return drift;
}
