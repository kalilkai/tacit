# Display language

English is the source of truth. `i18n.js` loads independent Taiwan Traditional
Chinese and mainland Simplified Chinese dictionaries. Exact English text is the
key; unknown text stays English. Tacit, TAC, cBTC and cUSD stay unchanged.

The shared `build/chrome.mjs` header assets load the switcher on all 34 existing
pages using the site chrome (including the generated front-page aliases). No
standalone page or framework is added. Initial copy coverage focuses on the
front/landing page, navigation/footer, bridge, farm and BTC page headings,
explanations and read-only pool labels; this is not a complete site translation.

The globe opens EN / 繁體中文 / 简体中文. English is the default. Selection uses
only `localStorage['tacit.ui.language']` and `<html lang>`. Storage failures do
not prevent switching. Keyboard focus, Escape and outside clicks are supported.

Static dictionary-backed copy receives `data-i18n` markers during the existing
build. Inline scripts/styles are excluded. Runtime text nodes are matched in
full, with original whitespace and English retained for switching back. A
MutationObserver handles added/replaced text without replacing DOM elements or
event handlers, and disconnects during its own writes to avoid loops.

## Safety boundary

- No existing application/transaction JavaScript is edited.
- Never translate inputs, textareas, selects, options, outputs, buttons, forms,
  editable text, dialogs, status regions, numeric/live fields, or containers
  identified as addresses, amounts, balances, hashes, signing, secrets, receipts,
  quotes, transaction payloads or calldata.
- No interpolation or substring replacement; source strings containing digits
  are skipped. No attribute, value, href, amount, address, hash or signing-data
  rewriting. Only the switcher's own controls and the document language change
  attributes. Transaction controls intentionally remain English.
- Use `data-i18n-ignore` or `translate="no"` for additional sensitive/user-provided
  content. New dictionary entries must be display copy, never user data.

`server/` and root `render.yaml` do not declare CSP headers. Existing page CSPs
allow same-origin scripts/styles (`'self'`), including both dictionary imports;
`dapp/_headers` sets frame ancestry only. No CSP permissions are widened.

## Checks

Run `node tests/i18n.test.mjs` and `npm run build:verify`. After changing assets
or dictionaries, run `npm run build` to refresh shared markup/fingerprints.
Browser smoke: `node tests/i18n-browser.test.mjs`; set `CHROME_PATH` to a local
Chrome executable if Playwright's Chromium is unavailable. The smoke test serves
the real HTML, chrome and i18n assets under page CSPs with transaction modules
stubbed; it does not exercise or submit transactions.
