# Display language

English is the source text. The globe selects EN, 繁體中文 (Taiwan), or 简体中文
(mainland China), persisted in `localStorage['tacit.ui.language']` and reflected
in `<html lang>`. Storage failure does not prevent switching.

## Coverage

The existing build annotates dictionary-backed static text with `data-i18n` on
all non-admin HTML documents, including docs, classic, market variants, and
standalone tools. Shared chrome contains the globe; documents without chrome
use a floating globe. No new page is created. `dapp/admin/` is excluded.

`i18n.js` matches complete text nodes, including button and button-like link
labels, and observes renderer changes. It preserves the element and its event
handlers. `attributes.js` explicitly lists allowed copy for only `placeholder`,
`title`, and `aria-label`; an unknown attribute value stays English. Static
attributes also receive `data-i18n-attrs` for review.

`text.js` provides `t(key, parameters)` for reviewed presentation-only call sites.
The farm daily reward is a parameterized textContent label; the Praxis constant
confirmation uses the same helper. Parameters are substituted verbatim, without
parsing, rounding or formatting. Unknown messages remain English. Templates with
addresses, transaction details, signing warnings or unreviewed runtime expressions
remain English. Native dialogs do not pass through the DOM observer.

## GLOSSARY

| English | zh-Hant (Taiwan) | zh-Hans (mainland China) |
| --- | --- | --- |
| wallet | 錢包 | 钱包 |
| key / private key | 金鑰／私鑰 | 密钥／私钥 |
| passkey | 通行金鑰 | 通行密钥 |
| shield | 轉入隱私池 | 转入隐私池 |
| private / shielded | 隱私 | 隐私 |
| note | 票據 | 票据 |
| commitment | 承諾值 | 承诺值 |
| nullifier | 作廢標記 | 作废标记 |
| proof | 證明 | 证明 |
| reflection | 狀態映射 | 状态映射 |
| bridge | 跨鏈橋 | 跨链桥 |
| swap | 兌換 | 兑换 |
| liquidity / farm | 流動性／流動性挖礦 | 流动性／流动性挖矿 |
| stake / unstake | 質押／解除質押 | 质押／解除质押 |
| claim / redeem | 領取／贖回 | 领取／赎回 |
| mint / burn | 鑄造／銷毀 | 铸造／销毁 |
| slippage | 滑價 | 滑点 |
| signature / hash | 簽章／雜湊 | 签名／哈希 |
| relay / fee | 中繼／手續費 | 中继／手续费 |
| transaction / block | 交易／區塊 | 交易／区块 |

Tacit, TAC, cBTC, cUSD, tETH and SPX remain unchanged. Protocol identifiers,
contract names, code, addresses, URLs and asset symbols are not localized.

## Safety guards

- Text inside input, textarea, select, option, output, code, pre, SVG, scripts,
  styles, editable areas, or `data-i18n-ignore` / `translate="no"` is excluded.
- Sensitive selectors and ancestor IDs/classes cover addresses, amounts,
  balances, hashes, tx, signatures, signing, secrets, seeds, mnemonics, receipts,
  quotes, payloads and calldata. These guards also apply to allowed attributes.
- No writes to values, hrefs, data attributes, handlers, wallet state, transaction
  arguments, signing data, amounts, addresses or hashes. Display-only source
  constants may contain numbers; dictionary tests preserve their numeric tokens.
- User-provided content must be marked `data-i18n-ignore` by its renderer.
  The translator cannot infer provenance from plain text alone.
- Hash-only CSP pages load `pinned.js`, a generated bundle authorized by its
  exact SHA-256 CSP hash and matching SRI. They do not gain `script-src 'self'`.
  Same-origin module pages retain their existing policy. `server/`, `render.yaml`
  and `dapp/_headers` were checked for additional script restrictions.

## Checks and maintenance

Run `npm run build`, then `node tools/i18n-check.mjs`. Add `--browser` for browser
smoke checks; `CHROME_PATH` can point to a local Chrome executable. Full diagnostics
and the untranslated-copy report are written to `build/out/i18n-check/`, while
console output stays short. Browser checks stub transaction modules and never
submit transactions.

`tests/i18n-coverage.test.mjs` scans built HTML and app.js/main.js using a DOM and
JavaScript parser. It reports untranslated occurrences, including deliberate
English names, code examples and unsafe interpolations. It is a review queue,
not a claim of 100% coverage of arbitrary execution paths. Main-page dictionary
coverage cannot drop, and previously translated keys cannot silently disappear.
When deliberately changing source copy, inspect the report before explicitly
updating the baseline with `--update-baseline`; normal test runs never rewrite it.

`tests/i18n.test.mjs` checks locale cycling, mutations, text-only button changes,
handler preservation, attribute allowlists, unchanged input values and sensitive
fields, numeric template preservation, dictionary parity and page wiring.
