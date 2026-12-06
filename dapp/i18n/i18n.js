import hant from './zh-Hant.js';
import hans from './zh-Hans.js';

// Presentation only: never write attributes, HTML, form values or application state.
const dictionaries = { en: {}, 'zh-Hant': hant, 'zh-Hans': hans };
const storageKey = 'tacit.ui.language';
const originals = new WeakMap();
const excluded = 'script,style,noscript,template,svg,code,pre,input,textarea,select,option,output,button,form,[contenteditable],[role="textbox"],[role="dialog"],[role="status"],[data-i18n-ignore],[translate="no"],.num,.amt,.address,.hash,[data-live],[data-address],[data-amount],[data-tx],[data-hash]';
const sensitive = /(?:address|amount|balance|hash|signature|signing|secret|seed|mnemonic|receipt|rcpt|quote|payload|calldata|txid|transaction)/i;
let language = 'en';
try {
  const saved = localStorage.getItem(storageKey);
  if (Object.hasOwn(dictionaries, saved)) language = saved;
} catch { /* Storage can be unavailable in private browsing. */ }

function safe(parent) {
  if (!parent || parent.closest(excluded)) return false;
  for (let el = parent; el && el !== document.body; el = el.parentElement) {
    if (sensitive.test(el.id + ' ' + el.className)) return false;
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
  const key = marked === source.trim() ? marked : source.trim();
  // No interpolation, substrings, numeric strings, addresses or token symbols.
  if (!key || /\d/.test(key) || !Object.hasOwn(hant, key)) return;
  const replacement = dictionaries[language][key] || key;
  const rendered = source.slice(0, source.indexOf(key)) + replacement + source.slice(source.indexOf(key) + key.length);
  originals.set(node, { source, rendered });
  if (current !== rendered) node.data = rendered;
}

function scan(root) {
  if (root.nodeType === Node.TEXT_NODE) return translate(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translate(walker.currentNode);
}

const observer = new MutationObserver((records) => {
  observer.disconnect();
  for (const record of records) {
    if (record.type === 'characterData') translate(record.target);
    else for (const node of record.addedNodes) scan(node);
  }
  observe();
});
function observe() { observer.observe(document.body, { childList: true, subtree: true, characterData: true }); }

function setLanguage(next) {
  language = next;
  document.documentElement.lang = language;
  try { localStorage.setItem(storageKey, language); } catch { /* Keep working without persistence. */ }
  observer.disconnect();
  scan(document.body);
  for (const button of document.querySelectorAll('[data-language]')) button.setAttribute('aria-pressed', String(button.dataset.language === language));
  observe();
}

const host = document.querySelector('header.top .top-r');
if (host) {
  const picker = document.createElement('div');
  picker.className = 'i18n-picker';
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
