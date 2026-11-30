// The Bookshelf (cssclasses: bs-page) and the TBR / Fave / Trash / Audiobook dashes,
// written the way your Bookshelf note's queries write it.
import { html, join, none, img, hasPic, trusted } from '../html.js';
import { note, B, L } from '../note.js';
import { R, books, uniq, by, lc, parse } from '../rows.js';
import { shelfCard, matcher, bookBlob, aLink } from '../parts.js';
import { search } from '../uistate.js';

// the search callout at the top of the shelf
export const searchCallout = (title, key, placeholder) => B.callout('bs-search', {
  content: html`<div class="bs-ttl">${title}</div><div class="bs-moons">☾ ✦ ☽</div>${B.search(key, search[key] || '', placeholder)}`,
});

// ---------------------------------------------------------------- the TBR picker ("Fate's pick")
let seed = Math.random();
export const reshuffle = () => { seed = Math.random(); };
function zone() {
  const rows = books().map(R).filter((x) => x.st === 'tbr');
  const h = (x) => { let s = 0; for (const c of x.id + x.name) s = (s * 31 + c.charCodeAt(0)) % 99991; return s; };
  const base = Math.floor(seed * 99989);
  const sh = rows.slice().sort(by((x) => ((h(x) * (1 + base)) + base) % 99991));
  const gAll = uniq(rows.flatMap((x) => x.gs)).sort();
  const tAll = uniq(rows.flatMap((x) => x.ts)).sort();
  const nG = gAll.length;
  const bn = (x, ctx, n) => html`<div class="tp"><span class="tp-cvw">${hasPic(x.cover) ? img(x.cover, 'class="tp-cv" alt=""') : html`<span class="tp-cv tp-nocv">✦</span>`}</span><span class="tp-i"><span class="tp-k">✦ Fate's pick${ctx} ✦</span><a class="internal-link tp-t" href="${L.book(x.b)}">${x.name}</a>${x.aus.length ? html`<span class="tp-a">by ${join(x.aus.map((a) => aLink(L.author(a), a, 'tp-au')), html` &amp; `)}</span>` : none}${x.tag ? html`<span class="tp-tl">“${x.tag.replace(/\*\*|__/g, '')}”</span>` : none}<span class="tp-tags">${x.gs.map((g) => aLink(L.genre(g), g, 'tp-tag g'))}${x.ts.slice(0, 4).map((t) => aLink(L.trope(t), t, 'tp-tag'))}</span><span class="tp-n">one of <b>${n}</b> TBR ${n === 1 ? 'book' : 'books'}${x.tp > 0 ? ` · ${x.tp} pages` : ''}</span></span></div>`;
  const ctxs = [{ i: 0, l: '', m: sh },
    ...gAll.map((g) => ({ i: 1 + gAll.filter((y) => y < g).length, l: ` · ${g}`, m: sh.filter((x) => x.gs.includes(g)) })),
    ...tAll.map((t) => ({ i: 1 + nG + tAll.filter((y) => y < t).length, l: ` · ${t}`, m: sh.filter((x) => x.ts.includes(t)) }))];
  const chains = ctxs.map((c) => html`<div class="tp-ch i${c.i}">${c.m.slice(0, c.i === 0 ? 10 : 5).map((x) => html`<details class="tp-d" name="tp-d${c.i}"><summary></summary>${bn(x, c.l, c.m.length)}</details>`)}</div>`);
  const count = (f) => rows.filter(f).length;
  return B.list([html`<div class="tp-zone"><div class="bs-bar tp-bar"><div class="bs-pw tp-pw-g"><details class="bs-pick" name="tp-tag"><summary></summary></details><div class="bs-alm"><div class="bs-dbox"><b>All</b><details class="bs-y tp-it i0" name="tp-tag"><summary>Any genre<small>${rows.length}</small></summary></details></div><div class="bs-dbox bs-wide"><b>Genres</b><div class="bs-list">${gAll.map((g) => html`<details class="bs-y tp-it i${1 + gAll.filter((y) => y < g).length}" name="tp-tag"><summary>${g}<small>${count((x) => x.gs.includes(g))}</small></summary></details>`)}</div></div></div></div><div class="bs-pw tp-pw-t"><details class="bs-pick" name="tp-tag"><summary></summary></details><div class="bs-alm"><div class="bs-dbox"><b>All</b><details class="bs-y tp-it i0" name="tp-tag"><summary>Any trope<small>${rows.length}</small></summary></details></div><div class="bs-dbox bs-wide"><b>Tropes</b><div class="bs-list">${tAll.map((t) => html`<details class="bs-y tp-it i${1 + nG + tAll.filter((y) => y < t).length}" name="tp-tag"><summary>${t}<small>${count((x) => x.ts.includes(t))}</small></summary></details>`)}</div></div></div></div></div>${chains}</div>`]);
}

// ---------------------------------------------------------------- the shelf
function theShelf({ openFormat = null, bindings = false } = {}) {
  const q = search.shelf || '';
  const mt = matcher(q, bookBlob);
  const ty = new Date().getFullYear();
  const tys = String(ty);
  const ms = (s) => (s ? parse(s).getTime() : 0);
  const rows = books().map(R).filter((x) => x.st !== 'trash').map((x) => ({ x, rank: x.st === 'upcoming' ? 2 : x.rgs.length === 0 ? 1 : 0, sk: x.st === 'upcoming' ? -ms(x.rel) : ms(x.lastDate) }))
    .sort((a, b) => a.rank - b.rank || b.sk - a.sk || a.x.name.localeCompare(b.x.name)).map((r) => r.x);
  const years = uniq(rows.flatMap((x) => x.yrs)).sort().reverse();
  const decs = uniq(years.map((y) => y.slice(0, 3)));
  const fmtsAll = uniq(rows.flatMap((x) => x.fmts)).sort();
  const hasQ = !!mt;
  const nHit = mt ? rows.filter(mt).length : rows.length;
  const fIdx = (f) => fmtsAll.filter((y) => y < f).length;
  const cs = rows.map((x) => ({ x, h: shelfCard(x, { ty, search: mt, fmtClass: x.fmts.map((f) => 'f' + fIdx(f)).join(' ') }) }));
  const nUp = rows.filter((x) => x.st === 'upcoming').length;
  const openF = openFormat ? fmtsAll.find((f) => openFormat.test(f)) : null;
  const shelf = html`<div class="bs"><div class="bs-sub"><b>${rows.filter((x) => x.st !== 'upcoming').length}</b> books on the shelf · <b>${rows.filter((x) => x.fv).length}</b> favourites${nUp > 0 ? html` · <b>${nUp}</b> upcoming` : none}</div>${hasQ ? html`<div class="bs-hit">${nHit > 0 ? html`<b>${nHit}</b> ${nHit === 1 ? 'book matches' : 'books match'}` : 'No books match'} “${q}” · clear the box to see everything</div>` : none}<div class="bs-bar"><div class="bs-pw"><details class="bs-pick" name="bs-yp"><summary></summary></details><div class="bs-alm"><div class="bs-dbox"><b>All time</b><details class="bs-y bs-all" name="bs-year"><summary>All years<small>${rows.length}</small></summary></details></div>${decs.map((d) => html`<div class="bs-dbox"><b>${d}0s</b>${years.filter((y) => y.startsWith(d)).map((y) => html`<details class="bs-y bs-yr o${ty - Number(y)}" name="bs-year"${y === tys && !hasQ && !openF && !bindings ? html` open` : none}><summary>${y}<small>${rows.filter((x) => x.yrs.includes(y)).length}</small></summary></details>`)}</div>`)}</div></div><div class="bs-st"><details class="bs-s s-all" name="bs-status"><summary>All</summary></details><details class="bs-s s-finished" name="bs-status"><summary>✦ Finished</summary></details><details class="bs-s s-reading" name="bs-status"><summary>☾ Reading</summary></details><details class="bs-s s-tbr" name="bs-status"><summary>✧ TBR</summary></details><details class="bs-s s-upcoming" name="bs-status"><summary>☽ Upcoming</summary></details><details class="bs-s s-dnf" name="bs-status"><summary>✘ DNF</summary></details><details class="bs-s s-fave" name="bs-status"><summary>♡ Faves</summary></details><details class="bs-s s-rr" name="bs-status"><summary>↻ Re-reads</summary></details></div>${bindings ? html`<div class="bs-fr"><details class="bs-fall" name="bs-fmt"><summary>Any format<small>${rows.length}</small></summary></details>${fmtsAll.map((f) => html`<details class="bs-y bs-fm f${fIdx(f)}" name="bs-fmt"${f === openF ? html` open` : none}><summary>${fmtIcon(f)}${f}<small>${rows.filter((x) => x.fmts.includes(f)).length}</small></summary></details>`)}</div>` : html`<div class="bs-rt"><details class="bs-r r-all" name="bs-rate"><summary>Any ★</summary></details><details class="bs-r r5" name="bs-rate"><summary>★ 5</summary></details><details class="bs-r r4" name="bs-rate"><summary>★ 4</summary></details><details class="bs-r r3" name="bs-rate"><summary>★ 3</summary></details><details class="bs-r r2" name="bs-rate"><summary>★ 2 &amp; under</summary></details><details class="bs-r r0" name="bs-rate"><summary>Unrated</summary></details></div>`}<div class="bs-ord"><b>Order by</b><details class="bs-o o-recent" name="bs-sort"><summary>Most recent</summary></details><details class="bs-o o-pct" name="bs-sort"><summary>Highest %</summary></details><details class="bs-o o-last" name="bs-sort"><summary>Last read</summary></details><details class="bs-o o-fast" name="bs-sort"><summary>Fastest</summary></details></div></div><div class="bs-grid g-main">${cs.map((c) => c.h)}</div><div class="bs-grid g-pct">${cs.filter((c) => c.x.st === 'reading').sort(by((c) => -c.x.pct)).map((c) => c.h)}</div><div class="bs-grid g-fast">${cs.filter((c) => c.x.st === 'finished').sort(by((c) => -c.x.pph)).map((c) => c.h)}</div><div class="bs-more">${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => html`<details class="bs-m m${i}"><summary>Load 25 more ✦</summary></details>`)}<details class="bs-m bs-mall"><summary>Show all ${rows.length}</summary></details></div></div>`;
  return B.list([shelf]);
}

// a little line icon for each format (same thin-line style as the status pills)
const ICO = {
  audio: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z"/>',
  ku: '<path d="M12 12c-2-2.7-4-4-6-4a4 4 0 0 0 0 8c2 0 4-1.3 6-4zm0 0c2 2.7 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.3-6 4z"/>',
  ebook: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 18h6"/>',
  library: '<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z"/>',
  hard: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  paper: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  box: '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>',
  other: '<path d="M12 3l2.2 6.8H21l-5.5 4 2.1 6.7L12 16.5 6.4 20.5l2.1-6.7L3 9.8h6.8z"/>',
};
export function fmtIcon(f) {
  const s = String(f).toLowerCase();
  const k = /audio/.test(s) ? 'audio' : /unlimited|\bku\b/.test(s) ? 'ku' : /kindle|ebook|e-book|kobo|digital/.test(s) ? 'ebook' : /library/.test(s) ? 'library'
    : /hard/.test(s) ? 'hard' : /paper/.test(s) ? 'paper' : /fairyloot|owlcrate|box|sub|special|edition|signed/.test(s) ? 'box' : 'other';
  return trusted(`<svg class="bs-fi" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`);
}

// kind: '' (bookshelf), 'tbr', 'fave', 'dnf', 'audio', 'bindings'
export function shelfPage(kind = '') {
  const bindings = kind === 'bindings' || kind === 'audio';
  const cls = 'bs-page' + (kind === 'tbr' ? ' bs-open-tbr' : kind === 'fave' ? ' bs-open-fave' : kind === 'dnf' ? ' bs-open-dnf' : bindings ? ' bs-bindings' : '');
  return note({
    cls,
    blocks: bindings
      ? [searchCallout('The Bindings', 'shelf', 'Search title · author · format'), theShelf({ openFormat: kind === 'audio' ? /audio/i : null, bindings: true })]
      : [searchCallout('The Bookshelf', 'shelf', 'Search title · author · series · trope'), zone(), theShelf()],
  });
}
