// ---------------------------------------------------------------- the pinned bar
// Once a page's big search box and pills scroll out of sight, a bar stays at the top of the screen with copies of them
// and a jump back to the top. The copies are clones of your own search box and pill rows, sat inside the same wrappers,
// so every theme dresses them exactly like the real ones. They don't do anything themselves: a pill press presses the
// real pill and typing goes into the real search box, so filtering, searching and the redraw work exactly as before.
// Only DOM methods are used here (cloneNode, textContent, append): nothing is built from strings.

let pinCaret = null;   // where the caret was in the pinned search box, so it keeps focus through the redraw typing causes
let pinPlace = null;
window.addEventListener('resize', () => { if (pinPlace) pinPlace(); });

// each page says where its pieces are and how to wrap the pill copies
const PAGES = {
  series: {
    label: 'Search series',
    wrap: (v) => v.querySelector('.gt-series'),
    anchor: (sh) => sh.querySelector('.bs-st'),
    grid: (sh) => sh.querySelector('.gt-sgrid'),
    build(sh, anchor) {   // div.bs.gt-series > div.gt-shead > [types, div.bs-bar > status]
      const types = sh.querySelector('.gt-types');
      const wrap = document.createElement('div');
      wrap.className = 'bs gt-series gt-pin-pills';
      const head = document.createElement('div');
      head.className = 'gt-shead';
      const barRow = document.createElement('div');
      barRow.className = 'bs-bar';
      const tCopy = types ? types.cloneNode(true) : null;
      const sCopy = anchor.cloneNode(true);
      barRow.append(sCopy);
      if (tCopy) head.append(tCopy);
      head.append(barRow);
      wrap.append(head);
      return { node: wrap, reals: [...(types ? types.querySelectorAll('details') : []), ...anchor.querySelectorAll('details')],
        copies: [...(tCopy ? tCopy.querySelectorAll('details') : []), ...sCopy.querySelectorAll('details')] };
    },
  },
  shelf: {
    label: 'Search the shelf',
    wrap: (v) => [...v.querySelectorAll('.bs-page .bs')].find((b) => b.querySelector(':scope > .bs-bar')),
    anchor: (sh) => sh.querySelector(':scope > .bs-bar'),
    grid: (sh) => sh.querySelector('.bs-grid'),
    build(sh, anchor) {   // div.bs > a copy of the whole pill bar (years, status, stars, formats)
      const wrap = document.createElement('div');
      wrap.className = 'bs gt-pin-pills gt-pin-shelf';
      const copy = anchor.cloneNode(true);
      wrap.append(copy);
      return { node: wrap, reals: [...anchor.querySelectorAll('details')], copies: [...copy.querySelectorAll('details')] };
    },
  },
};

export function pinBar(v, key) {
  const P = PAGES[key];
  const pv = v.querySelector('.markdown-preview-view');
  const sh = P && P.wrap(v);
  const box = v.querySelector(`input[data-search="${key}"]`);
  const call = box && box.closest('.callout');
  const anchor = sh && P.anchor(sh);
  if (!pv || !sh || !box || !call || !anchor) { pinPlace = null; return; }
  const bar = document.createElement('div');
  bar.className = 'gt-pin';
  bar.inert = true;
  // the search box: a copy of the real callout; its input only passes what you type on to the real one
  const sc = call.cloneNode(true);
  sc.classList.add('gt-pin-search');
  // keep just the search pill: the title and moons live in the same wrapper
  for (const el of sc.querySelectorAll('.bs-ttl, .bs-moons, .callout-title')) el.remove();
  const inp = sc.querySelector('input');
  inp.removeAttribute('data-search');
  inp.removeAttribute('id');
  inp.value = box.value;
  inp.setAttribute('aria-label', P.label);
  inp.addEventListener('input', () => {
    pinCaret = { key, s: inp.selectionStart, e: inp.selectionEnd };
    box.value = inp.value;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    pinCaret = { key, s: inp.selectionStart, e: inp.selectionEnd };
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  // leaving the box on purpose forgets the caret; the redraw that typing causes swaps the box out, so check after it
  inp.addEventListener('blur', () => setTimeout(() => { if (inp.isConnected && document.activeElement !== inp) pinCaret = null; }, 0));
  for (const b of sc.querySelectorAll('[data-seek]')) b.addEventListener('click', () => { pinCaret = null; });
  // the pills: copies of the real rows; pressing one presses the real one, and the copy follows the real one's state
  const { node, reals, copies } = P.build(sh, anchor);
  const grid = P.grid(sh);
  const toList = () => requestAnimationFrame(() => {
    if (!grid) return;
    const gap = grid.getBoundingClientRect().top - pv.getBoundingClientRect().top - bar.offsetHeight - 12;
    if (gap < 0) pv.scrollTop += gap;
  });
  const closeLists = () => copies.forEach((c, i) => { if (c.classList.contains('bs-pick') && reals[i]?.open) reals[i].querySelector(':scope > summary')?.click(); });
  copies.forEach((c, i) => {
    const real = reals[i];
    if (!real) return;
    c.removeAttribute('name');   // so opening a copy never closes a real pill
    c.open = real.open;
    real.addEventListener('toggle', () => { c.open = real.open; });
    const sum = c.querySelector(':scope > summary');
    const dropdown = c.classList.contains('bs-pick');   // the year picker only opens its list: no jump for that
    const inList = !!c.closest('.bs-alm');   // a year inside that list: once picked, the list folds away (the bar has no room for it)
    if (sum) sum.addEventListener('click', (e) => {
      e.preventDefault();
      real.querySelector(':scope > summary')?.click();
      if (inList) closeLists();
      if (!dropdown) toList();
    });
  });
  // back to the top of the page
  const up = document.createElement('button');
  up.type = 'button';
  up.className = 'gt-pin-up';
  up.textContent = '⇡ Top';
  up.setAttribute('aria-label', 'Back to the top of the page');
  up.addEventListener('click', () => { if (bar.contains(document.activeElement)) document.activeElement.blur(); pinCaret = null; pv.scrollTo({ top: 0, behavior: 'smooth' }); });
  const row = document.createElement('div');
  row.className = 'gt-pin-row';
  row.append(sc, up);
  bar.append(row, node);
  pv.append(bar);
  // keep the bar over the page's own column, and show it once the real pills have scrolled away
  pinPlace = () => {
    const r = pv.getBoundingClientRect();
    bar.style.setProperty('left', `${r.left}px`);
    bar.style.setProperty('width', `${pv.clientWidth}px`);
    bar.style.setProperty('top', `${Math.max(0, r.top)}px`);
  };
  const update = () => {
    // on once the real pills are behind the bar (or gone): then they'd only be covered by it anyway
    const away = anchor.getBoundingClientRect().bottom < pv.getBoundingClientRect().top + Math.max(4, bar.offsetHeight - 8);
    const show = away || document.activeElement === inp;
    bar.classList.toggle('on', show);
    bar.inert = !show;
    if (!show && bar.classList.contains('was-on')) closeLists();   // a year list left open folds away with the bar
    bar.classList.toggle('was-on', show);
  };
  pv.addEventListener('scroll', update, { passive: true });
  pinPlace();
  if (pinCaret && pinCaret.key === key) {
    bar.classList.add('on');
    bar.inert = false;
    inp.focus({ preventScroll: true });
    try { inp.setSelectionRange(pinCaret.s, pinCaret.e); } catch {}
  } else pinCaret = null;
  requestAnimationFrame(() => { pinPlace(); update(); });
}
