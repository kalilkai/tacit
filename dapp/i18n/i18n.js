import { dictionaries, normalize, translateTemplate } from './text.js';
import attributeCopy from './attributes.js';

// Presentation only: never write HTML, form values or application state.
const storageKey = 'tacit.ui.language';
const originals = new WeakMap();
const attributeOriginals = new WeakMap();
const sensitiveSelectors = 'script,style,noscript,template,svg,code,pre,[contenteditable],[role="textbox"],[data-i18n-ignore],[translate="no"],.num,.amt,.address,.hash,[data-live],[data-address],[data-amount],[data-tx],[data-hash]';
const excluded = sensitiveSelectors + ',input,textarea,select,option,output';
const sensitive = /(?:address|amount|balance|hash|signature|signing|secret|seed|mnemonic|receipt|rcpt|quote|payload|calldata|txid|transaction|(?:^|[-_\s])(?:tx|addr|sig)(?:$|[-_\s]))/i;
const attributeNames = ['placeholder', 'title', 'aria-label'];
let language = 'en';
try {
  const saved = localStorage.getItem(storageKey);
  if (Object.hasOwn(dictionaries, saved)) language = saved;
} catch { /* Storage can be unavailable in private browsing. */ }

function safe(parent, attributes = false) {
  if (!parent || parent.closest(attributes ? sensitiveSelectors : excluded)) return false;
  for (let el = parent; el && el !== document.body; el = el.parentElement) {
    if (sensitive.test(el.id + ' ' + el.className + ' ' + (el.getAttribute('name') || ''))) return false;
  }
  return true;
}

function translate(node) {
  if (!safe(node.parentElement)) return;
  const current = node.data;
  const prior = originals.get(node);
  // A renderer may replace the same Text node with a new message.
  const source = prior && current === prior.rendered ? prior.source : current;
  const marked = node.parentElement.getAttribute('data-i18n');
  // Static markers identify English copy, but must not overwrite fresh renderer output.
  const key = normalize(marked === source.trim() ? marked : source);
  const template = translateTemplate(current.trim(), language);
  // Complete reviewed strings only; a numeric value/address alone is never a key.
  if (!key || (template === null && !Object.hasOwn(dictionaries['zh-Hant'], key))) return;
  const replacement = template ?? dictionaries[language][key] ?? source.trim();
  const rendered = source.match(/^\s*/)[0] + replacement + source.match(/\s*$/)[0];
  originals.set(node, { source, rendered });
  if (current !== rendered) node.data = rendered;
}

function translateAttributes(el) {
  if (!safe(el, true)) return;
  const saved = attributeOriginals.get(el) || {};
  for (const name of attributeNames) {
    if (!el.hasAttribute(name)) continue;
    const current = el.getAttribute(name), prior = saved[name];
    const source = prior && current === prior.rendered ? prior.source : current;
    const key = normalize(source);
    // Both the attribute name and its complete English copy must be allowlisted.
    if (!attributeCopy[name]?.includes(key)) continue;
    const rendered = dictionaries[language][key] || source;
    saved[name] = { source, rendered };
    if (current !== rendered) el.setAttribute(name, rendered);
  }
  attributeOriginals.set(el, saved);
}

function scan(root) {
  if (root.nodeType === Node.TEXT_NODE) return translate(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  translateAttributes(root);
  for (const el of root.querySelectorAll('[placeholder],[title],[aria-label]')) translateAttributes(el);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translate(walker.currentNode);
}

const observer = new MutationObserver((records) => {
  observer.disconnect();
  for (const record of records) {
    if (record.type === 'attributes') translateAttributes(record.target);
    else if (record.type === 'characterData') translate(record.target);
    else for (const node of record.addedNodes) scan(node);
  }
  observe();
});
function observe() { observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attributeNames }); }

function setLanguage(next) {
  language = next;
  document.documentElement.lang = language;
  try { localStorage.setItem(storageKey, language); } catch { /* Keep working without persistence. */ }
  observer.disconnect();
  scan(document.body);
  if (document.querySelector('title')) scan(document.querySelector('title'));
  for (const button of document.querySelectorAll('[data-language]')) button.setAttribute('aria-pressed', String(button.dataset.language === language));
  observe();
}

const host = document.querySelector('header.top .top-r, header .top-r, header, body');
if (host) {
  const picker = document.createElement('div');
  picker.className = 'i18n-picker' + (host === document.body ? ' i18n-floating' : '');
  picker.setAttribute('data-i18n-ignore', '');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'i18n-toggle';
  toggle.textContent = '🌐';
  toggle.setAttribute('aria-label', 'Language / 語言 / 语言');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'i18n-options');
  const options = document.createElement('div');
  options.id = 'i18n-options';
  options.hidden = true;
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', 'Language / 語言 / 语言');
  const close = () => { options.hidden = true; toggle.setAttribute('aria-expanded', 'false'); };
  for (const [code, label] of [['en', 'EN'], ['zh-Hant', '繁體中文'], ['zh-Hans', '简体中文']]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = code;
    button.dataset.language = code;
    button.textContent = label;
    button.addEventListener('click', () => { setLanguage(code); close(); toggle.focus(); });
    options.append(button);
  }
  toggle.addEventListener('click', () => { options.hidden = !options.hidden; toggle.setAttribute('aria-expanded', String(!options.hidden)); });
  picker.addEventListener('keydown', (event) => { if (event.key === 'Escape') { close(); toggle.focus(); } });
  picker.addEventListener('focusout', (event) => { if (event.relatedTarget && !picker.contains(event.relatedTarget)) close(); });
  document.addEventListener('click', (event) => { if (!picker.contains(event.target)) close(); });
  picker.append(toggle, options);
  host.append(picker);
}
setLanguage(language);
