import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, relative, basename } from 'node:path';
import { JSDOM } from 'jsdom';
import { parse } from 'acorn';
import hant from '../dapp/i18n/zh-Hant.js';
import hans from '../dapp/i18n/zh-Hans.js';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const DAPP = resolve(ROOT, 'dapp');
const excluded = 'script,style,noscript,template,svg,code,pre,input,textarea,select,option,[contenteditable],[translate="no"],[data-i18n-ignore]';
const normalize = text => text.replace(/\s+/g, ' ').trim();
// Deliberately do not silently exclude unknown strings: the report is a review queue.
export function candidate(text) {
  return /[a-z]{2}/.test(text) && !/^(?:https?:\/\/\S+|\S+@\S+|(?:0x|bc1|tacit1)[a-z\d]+|[\w.-]+\.(?:js|json|sol|mjs))$/i.test(text);
}
export function inventory() {
  const records = [], parseErrors = [];
  const add = (file, kind, raw, location = '') => {
    const text = normalize(raw);
    if (candidate(text)) records.push({ file, kind, text, location, translated: Object.hasOwn(hant, text) && Object.hasOwn(hans, text) });
  };
  const scanJS = (source, file, inline = false) => {
    let ast;
    try { ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowReturnOutsideFunction: true }); }
    catch (error) { parseErrors.push({ file, message: error.message }); return; }
    const walk = (node, ancestors = []) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'Literal' && typeof node.value === 'string') {
        const parent = ancestors.at(-1);
        const context = ancestors.slice(-4).map(p => source.slice(p.start, Math.min(p.end, p.start + 100))).join(' ');
        const ui = /textContent|innerText|innerHTML|\bhtml`|\b(?:say|toast|alert|confirm|prompt|Error|setText|setSum)\s*\(|\b(?:label|title|description|message|placeholder|aria-label)\b/.test(context);
        if (ui && parent?.type !== 'ImportDeclaration' && !(parent?.type === 'Property' && parent.key === node)) {
          if (/<[a-z][^>]*>/i.test(node.value)) {
            const doc = new JSDOM(node.value).window.document;
            const walker = doc.createTreeWalker(doc.body, 4);
            while (walker.nextNode()) if (!walker.currentNode.parentElement.closest(excluded)) add(file, 'js-html', walker.currentNode.data, String(node.loc.start.line));
            doc.defaultView.close();
          } else if (/\s/.test(node.value) || /^[A-Z]/.test(node.value)) add(file, 'js', node.value, String(node.loc.start.line));
        }
      }
      if (node.type === 'TemplateLiteral') {
        const text = node.quasis.map((q, i) => (q.value.cooked || q.value.raw) + (i < node.expressions.length ? `{p${i}}` : '')).join('');
        if (/<[a-z]/i.test(text)) {
          const doc = new JSDOM(text).window.document;
          const walker = doc.createTreeWalker(doc.body, 4);
          while (walker.nextNode()) if (!walker.currentNode.parentElement.closest(excluded)) add(file, 'js-html', walker.currentNode.data, String(node.loc.start.line));
          for (const el of doc.querySelectorAll('[title],[aria-label],[placeholder]')) for (const attr of ['title','aria-label','placeholder']) if (el.hasAttribute(attr)) add(file, 'js-attribute', el.getAttribute(attr), String(node.loc.start.line));
          doc.defaultView.close();
        } else {
          const context = ancestors.slice(-3).map(p => source.slice(p.start, Math.min(p.end, p.start + 100))).join(' ');
          if (/textContent|innerText|say|toast|Error|title|label|description|message/.test(context)) add(file, 'template', text, String(node.loc.start.line));
        }
      }
      for (const [key, value] of Object.entries(node)) if (key !== 'loc') {
        if (Array.isArray(value)) for (const child of value) walk(child, [...ancestors, node]);
        else if (value && typeof value === 'object' && value.type) walk(value, [...ancestors, node]);
      }
    };
    walk(ast);
  };
  const files = readdirSync(DAPP, { recursive: true }).map(p => p.replaceAll('\\', '/')).filter(p => !p.startsWith('admin/')).sort();
  for (const file of files) {
    if (file.endsWith('.html')) {
      const doc = new JSDOM(readFileSync(resolve(DAPP, file), 'utf8')).window.document;
      const walker = doc.createTreeWalker(doc.body, 4);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.parentElement.closest(excluded)) add(file, 'html', node.data);
      }
      for (const el of doc.querySelectorAll('[title],[aria-label],[placeholder]')) for (const attr of ['title','aria-label','placeholder']) if (el.hasAttribute(attr)) add(file, attr, el.getAttribute(attr));
      if (doc.title) add(file, 'title', doc.title);
      for (const script of doc.querySelectorAll('script:not([src])')) if (!script.type || /javascript|module/.test(script.type)) scanJS(script.textContent, file, true);
      doc.defaultView.close();
    } else if (['app.js', 'main.js'].includes(basename(file)) && !file.includes('/vendor/')) scanJS(readFileSync(resolve(DAPP, file), 'utf8'), file);
  }
  return { records, parseErrors };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = inventory();
  const unique = [...new Set(result.records.filter(r => !r.translated).map(r => r.text))];
  const output = process.argv[2] || resolve(ROOT, 'i18n-inventory.json');
  writeFileSync(output, JSON.stringify({ ...result, missing: unique }, null, 2));
  console.log(JSON.stringify({ records: result.records.length, uniqueMissing: unique.length, parseErrors: result.parseErrors, output }));
}
