// The Quote Vault (qd-vault) and its two dashboards: the Night Sky (qd-page qd-sky)
// and Sealed Lines (qd-page qd-seals), built like your quote notes.
import { md } from '../parts.js?v=202611302108';
import { html, join, none } from '../html.js?v=202611302108';
import { note, B, L } from '../note.js?v=202611302108';
import { lib } from '../store.js?v=202611302108';
import { lc } from '../rows.js?v=202611302108';
import { search } from '../uistate.js?v=202611302108';
import { TAGS } from './book.js?v=202611302108';

const ORDER = ['badass', 'cute', 'faves', 'heartbreaking', 'holy-shit', 'lol', 'relateable', 'book-boyfriend', 'yearning', 'devoted', 'possessive', 'tension', 'ominous', 'foreshadowing', 'profound'];
const bookOf = (q) => (q.bookId ? lib().books.find((b) => b.id === q.bookId) : null);
const lines = (s) => join(String(s || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => md(p)), html`<br><br>`);
function subLine(q) {
  const b = bookOf(q);
  const author = q.author || (b ? (b.authors || [])[0] : '');
  return html`${b ? html`<a class="internal-link" href="${L.book(b)}">${b.title}</a>` : q.book || none} ${author ? html`<a class="internal-link" href="${L.author(author)}">${author}</a>` : none} ${(q.tags || []).map((t) => html`<a href="#${t}" class="tag" target="_blank" rel="noopener nofollow">#${t}</a> `)}`;
}
const quoteLi = (q) => html`<li data-line="0" dir="auto" data-act="edit-quote:${q.id}"><span class="list-bullet"></span>${lines(q.text)}<ul class="has-list-bullet"><li dir="auto"><span class="list-bullet"></span>${subLine(q)}</li>${q.comment ? html`<li dir="auto" class="qd-cmt" tabindex="0"><span class="list-bullet"></span>${md(q.comment)}</li>` : none}</ul></li>`;
const vaultBlocks = (starred = false) => [
  B.div(html`<div class="qv"><div class="qd-ttl">The Quote Vault</div><div class="qd-moons">☾ ✦ ☽</div><div class="qd-sub">every quote lives here once; the dashboards show them</div></div>`),
  html`<div class="el-ul"><ul class="has-list-bullet">${lib().quotes.filter((q) => q.text && (!starred || (q.tags || []).some(Boolean))).map(quoteLi)}</ul></div>`,
];
const ACTS = [['✦ Switch view ✦'], ['The night sky', 'go:#/quotes'], ['Sealed lines', 'go:#/quotes/seals'], ['The quote vault', 'go:#/quotes/vault']];

export function quoteVault() {
  return note({ cls: 'qd-vault', actions: ACTS, blocks: vaultBlocks() });
}

export function quoteDash(kind = 'sky') {
  const term = lc((search.quotes || '').trim());
  const hits = term ? lib().quotes.filter((q) => { const b = bookOf(q); return lc([q.text, b?.title, q.book, q.author, ...(b?.authors || []), ...(q.tags || []).map((t) => '#' + t), q.comment].join(' ')).includes(term); }) : [];
  const results = term ? B.list(hits.map((q) => html`<span class="qd-hq">${lines(q.text)}</span><span class="qd-hs">${subLine(q)}</span><span class="qd-hcm">${md(q.comment || '')}</span>`)) : B.list([]);
  const head = kind === 'sky'
    ? html`<div class="qd-in"><div class="qd-ttl">The Night Sky</div><div class="qd-moons">☾ ✦ ☽</div><div class="qd-sub">every line that stayed with you</div></div>`
    : html`<div class="qd-in"><div class="qd-ttl">Sealed Lines</div><div class="qd-moons">☾ ✦ ☽</div><div class="qd-sub">break a seal to read what's inside</div></div>`;
  const picks = kind === 'sky'
    ? html`<div class="qd-pills"><details class="qd-pill qd-pick t-all" name="qd"><summary>All</summary></details>${ORDER.map((t) => html`<details class="qd-pill qd-pick t-${t}" name="qd"><summary>${TAGS[t]}</summary></details>`)}</div>`
    : html`<div class="qd-grid">${ORDER.map((t) => html`<details class="qd-seal qd-pick t-${t}" name="qd"><summary><span class="qd-wax"></span><span class="qd-name">${TAGS[t]}</span></summary></details>`)}</div><details class="qd-all qd-pick t-all" name="qd"><summary>✦ Read every quote</summary></details><div class="qd-hop"><details class="qd-mini qd-pick t-all" name="qd"><summary title="Every quote"></summary></details>${ORDER.map((t) => html`<details class="qd-mini qd-pick t-${t}" name="qd"><summary title="${TAGS[t]}"></summary></details>`)}</div><details class="qd-shut" name="qd"><summary></summary></details>`;
  const content = html`${head}${B.search('quotes', search.quotes || '', 'Seek a word · a book · an author…')}${results}${picks}${B.embed('qd-vault', join(vaultBlocks(true)))}`;
  return note({ cls: `qd-page qd-${kind === 'sky' ? 'sky' : 'seals'}`, actions: ACTS, blocks: [B.callout('qd-dash', { content })] });
}

// comments float above the page rather than inside the card: inside the columns they used to
// get cut off, land at the top of the next column, or nudge the cards about
let bubble = null, owner = null;
const hideBubble = () => { bubble?.remove(); bubble = null; owner = null; };
function showBubble(li) {
  if (owner === li) return;
  hideBubble(); owner = li;
  bubble = document.createElement('div');
  bubble.className = 'qd-float';
  bubble.innerHTML = li.innerHTML;
  bubble.querySelector('.list-bullet')?.remove();
  document.body.append(bubble);
  const r = li.getBoundingClientRect();
  const pillTop = r.bottom + 14, mid = r.left + r.width / 2;
  const w = bubble.offsetWidth, hgt = bubble.offsetHeight;
  const left = Math.max(10, Math.min(innerWidth - w - 10, mid - w / 2));
  const above = pillTop - hgt - 12;
  bubble.style.setProperty('left', left + 'px');
  bubble.style.setProperty('top', (above > 8 ? above : pillTop + 46) + 'px');
  bubble.style.setProperty('--ax', (mid - left) + 'px');
  bubble.classList.toggle('below', above <= 8);
}
if (!window.__qdFloat) {
  window.__qdFloat = true;
  document.addEventListener('pointerover', (e) => { const li = e.target.closest?.('li.qd-cmt'); if (li) showBubble(li); else if (owner && !e.target.closest?.('.qd-float')) hideBubble(); });
  document.addEventListener('focusin', (e) => { const li = e.target.closest?.('li.qd-cmt'); if (li) showBubble(li); });
  document.addEventListener('click', (e) => { const li = e.target.closest?.('li.qd-cmt'); if (li) { e.stopPropagation(); showBubble(li); } }, true);
  addEventListener('scroll', hideBubble, true);
  addEventListener('hashchange', hideBubble);
}
