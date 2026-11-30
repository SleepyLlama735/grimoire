// The side rail: a thin column of moons down the left edge. Names show on hover;
// Pages, Edit and Add open little menus beside it.
import { h } from './util.js?v=202611302108';
import { railState, CONTENTS_LIST } from './note.js?v=202611302108';
import { act } from './actions.js?v=202611302108';

const ADD = [['A book', 'add-book'], ['A reading session', 'add-log'], ['A quote', 'add-quote'], ['A book boyfriend or girlfriend', 'add-heart'], ['A manhwa', 'add-manhwa']];
const here = () => location.hash.replace(/^#\/?/, '').split('/')[0];

function tip(text) { return h('span', { class: 'v-rtip' }, text); }
function flyout(icon, label, cls, build) {
  const d = h('details', { class: 'v-rm ' + cls },
    h('summary', { class: 'v-ri', 'aria-label': label }, h('span', { class: 'v-rg', 'aria-hidden': 'true' }, icon), tip(label)),
    h('div', { class: 'v-rlist' }, h('div', { class: 'v-rh' }, `✦ ${label} ✦`), ...build()));
  d.addEventListener('toggle', () => { if (d.open) for (const o of document.querySelectorAll('.v-rail details[open]')) if (o !== d) o.open = false; });
  return d;
}
const actLink = ([l, k]) => (k ? h('a', { href: '#', 'data-act': k }, l) : h('div', { class: 'v-rh v-rsub' }, l.replace(/✦/g, '').trim()));

export function drawRail(show) {
  let rail = document.getElementById('v-rail');
  if (!rail) {
    rail = h('nav', { id: 'v-rail', class: 'v-rail', 'aria-label': 'Navigation' });
    document.body.appendChild(rail);
    rail.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      e.preventDefault(); rail.querySelectorAll('details[open]').forEach((d) => (d.open = false)); act(a.dataset.act, a);
    });
    rail.addEventListener('click', (e) => { if (e.target.closest('.v-rlist a[href^="#/"]')) rail.querySelectorAll('details[open]').forEach((d) => (d.open = false)); });
  }
  document.body.classList.toggle('has-rail', !!show);
  if (!show) { rail.replaceChildren(); return; }
  const cur = here(), acts = railState.actions || [];
  rail.replaceChildren(...[
    h('button', { type: 'button', class: 'v-ri', 'data-act': 'back', 'aria-label': 'Back' }, h('span', { class: 'v-rg', 'aria-hidden': 'true' }, '↩'), tip('Back')),
    h('a', { href: '#/', class: 'v-ri' + (cur === '' ? ' is-here' : ''), 'aria-label': 'Home' }, h('span', { class: 'v-rg', 'aria-hidden': 'true' }, '☾'), tip('Home')),
    flyout('✦', 'Pages', 'v-rpages', () => CONTENTS_LIST.filter(([href]) => href !== '#/settings').map(([href, t]) => h('a', { href, class: href.slice(2) === cur ? 'is-here' : '' }, t))),
    acts.length ? flyout('✎', 'Edit this page', 'v-redit', () => acts.map(actLink)) : null,
    flyout('＋', 'Add', 'v-radd', () => ADD.map(actLink)),
    h('span', { class: 'v-rgap' }),
    h('a', { href: '#/settings', class: 'v-ri' + (cur === 'settings' ? ' is-here' : ''), 'aria-label': 'Settings' }, h('span', { class: 'v-rg', 'aria-hidden': 'true' }, '⚙'), tip('Settings')),
  ].filter(Boolean));
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.v-rail details[open]').forEach((d) => (d.open = false)); });
