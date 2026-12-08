import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import hant from '../dapp/i18n/zh-Hant.js';
import hans from '../dapp/i18n/zh-Hans.js';
import { t, translateTemplate } from '../dapp/i18n/text.js';
import { CHROME_PAGES, markI18n } from '../build/chrome.mjs';

const script = readFileSync(new URL('../dapp/i18n/pinned.js', import.meta.url), 'utf8');
const inline = '<script>const markup = \'<span>Bridge</span>\';</script><style>/* <span>Farm</span> */</style>';
assert.equal(markI18n(inline), inline, 'static marking never edits inline scripts or styles');
assert.equal(markI18n('<span>Bridge</span>'), '<span data-i18n="Bridge">Bridge</span>');
const fixture = `<header class="top"><div class="top-r"></div></header>
<main><input id="ui-copy" placeholder="Optional" title="Activity" aria-label="Activity" value="Activity"><input id="recipient-addr" placeholder="Optional" title="Activity" value="0x123"><span id="ui-tooltip" title="Unknown tooltip">Farm</span><button id="action" value="Bridge" data-action="Bridge"><span>Bridge</span></button><a role="button" id="action-link" href="#Bridge">Bridge</a><form><span id="form-copy">Bridge</span></form><div role="dialog" id="dialog-copy">Bridge</div><span role="status" id="status-copy">Reading…</span><h1 data-i18n="Bridge">Bridge</h1><p id="dynamic">Public pool</p><p id="spaced">  Farm\n</p>
<a id="link" href="/bridge/" data-action="Bridge"><svg></svg><span>Bridge</span></a>
<div id="guards"><input value="Bridge" placeholder="Farm"><textarea>Bridge</textarea><select><option value="Farm">Farm</option></select>

<output>Farm</output><div contenteditable="true">Bridge</div><code>Bridge</code><pre>Farm</pre>
<span class="num">Farm</span><span id="recipient-address">Bridge</span><span data-address="x">Farm</span>
<span id="transaction-receipt">Bridge</span><span data-i18n-ignore>Farm</span><span translate="no">Farm</span>
<p>123.45</p><p>0x123abc</p><p>bc1qxyz</p><p>TAC</p><p>cBTC</p><p>cUSD</p><p>Tacit</p><p>Farm 123</p><p>Unknown Farm copy</p></div></main>`;
function boot(saved, blocked = false) {
  const dom = new JSDOM(fixture, { url: 'https://tacit.test/', runScripts: 'outside-only' });
  if (saved) dom.window.localStorage.setItem('tacit.ui.language', saved);
  if (blocked) Object.defineProperty(dom.window, 'localStorage', { get() { throw new Error('denied'); } });
  const observers = [];
  const Observer = dom.window.MutationObserver;
  dom.window.MutationObserver = class extends Observer {
    constructor(callback) { super(callback); observers.push(this); }
  };
  const close = dom.window.close.bind(dom.window);
  dom.window.close = () => { for (const observer of observers) observer.disconnect(); close(); };
  dom.window.eval(script);
  return dom;
}
const dom = boot();
const { document: doc } = dom.window;
const choose = code => doc.querySelector(`[data-language="${code}"]`).click();
const tick = () => new Promise(resolve => dom.window.setTimeout(resolve, 0));
let clicks = 0;
const action = doc.querySelector('#action');
action.addEventListener('click', () => clicks++);
const guard = doc.querySelector('#guards').outerHTML;
const linkAttrs = [...doc.querySelector('#link').attributes].map(a => [a.name, a.value]);
assert.equal(doc.documentElement.lang, 'en');
assert.equal(doc.querySelector('h1').textContent, 'Bridge');
choose('zh-Hant');
assert.equal(doc.documentElement.lang, 'zh-Hant');
assert.equal(action.textContent, '跨鏈橋');
assert.equal(doc.querySelector('#ui-copy').value, 'Activity');
assert.equal(doc.querySelector('#ui-copy').placeholder, hant.Optional);
assert.equal(doc.querySelector('#ui-copy').title, hant.Activity);
assert.equal(doc.querySelector('#recipient-addr').placeholder, 'Optional');
assert.equal(doc.querySelector('#recipient-addr').value, '0x123');
assert.equal(doc.querySelector('#ui-tooltip').title, 'Unknown tooltip');
assert.equal(action.value, 'Bridge');
assert.equal(action.dataset.action, 'Bridge');
action.click(); assert.equal(clicks, 1);
assert.equal(doc.querySelector('#action-link').getAttribute('href'), '#Bridge');
assert.equal(doc.querySelector('#form-copy').textContent, '跨鏈橋');
assert.equal(doc.querySelector('#dialog-copy').textContent, '跨鏈橋');
assert.equal(doc.querySelector('h1').textContent, '跨鏈橋');
assert.equal(doc.querySelector('#dynamic').textContent, '公開流動性池');
assert.equal(doc.querySelector('#spaced').textContent, '  流動性挖礦\n');
assert.equal(doc.querySelector('#guards').outerHTML, guard);
assert.deepEqual([...doc.querySelector('#link').attributes].map(a => [a.name, a.value]), linkAttrs);
assert.ok(doc.querySelector('#link svg'));
assert.equal(dom.window.localStorage.getItem('tacit.ui.language'), 'zh-Hant');
choose('zh-Hans');
assert.equal(doc.querySelector('h1').textContent, '跨链桥');
assert.equal(doc.querySelector('#dynamic').textContent, '公开流动性池');
doc.querySelector('#dynamic').firstChild.data = 'Private pool';
await tick();
assert.equal(doc.querySelector('#dynamic').textContent, '隐私流动性池');
doc.querySelector('h1').firstChild.data = 'Swap';
await tick();
assert.equal(doc.querySelector('h1').textContent, '兑换', 'stale static marker cannot override renderer');
const added = doc.createElement('p');
added.textContent = 'Farm';
doc.querySelector('main').append(added);
await tick();
assert.equal(added.textContent, '流动性挖矿');
choose('en');
assert.equal(doc.querySelector('h1').textContent, 'Swap');
assert.equal(doc.querySelector('#dynamic').textContent, 'Private pool');
assert.equal(added.textContent, 'Farm');
assert.equal(doc.querySelector('#guards').outerHTML, guard);
const toggle = doc.querySelector('.i18n-toggle');
toggle.click();
assert.equal(toggle.getAttribute('aria-expanded'), 'true');
toggle.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
assert.equal(toggle.getAttribute('aria-expanded'), 'false');
assert.equal(doc.activeElement, toggle);
for (const [saved, blocked, expected] of [['zh-Hant', false, 'zh-Hant'], ['bad', false, 'en'], [null, true, 'en']]) {
  const other = boot(saved, blocked);
  assert.equal(other.window.document.documentElement.lang, expected);
  other.window.document.querySelector('[data-language="zh-Hans"]').click();
  assert.equal(other.window.document.documentElement.lang, 'zh-Hans');
  await new Promise(resolve => other.window.setTimeout(resolve, 0));
  other.window.close();
}
assert.deepEqual(Object.keys(hant), Object.keys(hans));
for (const [key, value] of Object.entries(hant)) {
  const digits = text => (text.match(/[\p{N}]+(?:[.,][\p{N}]+)*/gu) || []).sort();
  assert.deepEqual(digits(value), digits(key), key);
  assert.deepEqual(digits(hans[key]), digits(key), key);
  for (const symbol of ['Tacit', 'TAC', 'cBTC', 'cUSD', 'tETH', 'SPX']) {
    const count = s => s.split(symbol).length - 1;
    assert.equal(count(value), count(key), key);
    assert.equal(count(hans[key]), count(key), key);
  }
}
for (const page of [...Object.keys(CHROME_PAGES), 'tac/index.html', 'spx/index.html', 'trade/tac/index.html']) {
  const html = readFileSync(new URL('../dapp/' + page, import.meta.url), 'utf8');
  assert.equal((html.match(/src="\/i18n\/i18n.js/g) || []).length, 1, page);
  assert.ok(html.includes('data-i18n="Bridge"'), page);
  assert.match(html, /script-src[^;]*'self'/, page);
}
assert.equal(doc.querySelector('#ui-copy').placeholder, 'Optional');
const number = '1,234.000001';
const rendered = t('{n} TAC a day', { n: number }, 'zh-Hant');
assert.ok(rendered.includes(number));
assert.equal(translateTemplate(rendered, 'en'), number + ' TAC a day');
assert.equal(t('Unknown {n}', { n: number }, 'zh-Hans'), 'Unknown ' + number);
assert.equal(translateTemplate('0x123abc', 'zh-Hant'), null);
dom.window.close();
console.log('i18n: language cycling, persistence, mutation updates, safety guards, dictionary parity and shared-page wiring passed');
