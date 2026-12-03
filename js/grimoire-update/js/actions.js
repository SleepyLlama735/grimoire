// What the app's own buttons do (add, edit, log, settings…).
import { lib, commit, book as getBook } from './store.js?v=202612011845';
import { toast } from './util.js?v=202612011845';
import { bookForm, logForm, editLogForm, quoteForm, manhwaForm, chapterForm, arcForm, goalForm, authorForm, seriesForm, pictureForm, pickBook, pickQuote } from './forms.js?v=202612011845';
import { recapForm, charForm, loreForm, denForm, seriesQuoteForm, editionForm, subsForm, toggleSkip, heartForm } from './forms2.js?v=202612011845';
import { search } from './uistate.js?v=202612011845';
import { monthBooks } from './pages/crowning.js?v=202612011845';
import { shutBell } from './pages/dashboard.js?v=202612011845';
import { rerender } from './uistate.js?v=202612011845';

const idx = (v) => (v === '' || v == null ? null : Number(v));
function pickManhwa(then) {
  const m = lib().manhwa;
  if (!m.length) return toast('Add a manhwa first ✦');
  if (m.length === 1) return then(m[0]);
  import('./ui.js?v=202612011845').then(({ modal, field }) => import('./util.js?v=202612011845').then(({ h }) => modal('Which series?', (close) => {
    const sel = h('select', { class: 'v-in' }, m.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '')).map((x) => h('option', { value: x.id }, x.title)));
    const form = h('form', { class: 'v-form', novalidate: true }, field('Series', sel), h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Next ☾')));
    form.addEventListener('submit', (e) => { e.preventDefault(); close(); then(m.find((x) => x.id === sel.value)); });
    return form;
  })));
}

export function act(key) {
  const [k, ...rest] = String(key).split(':');
  const a = rest.map((x) => { try { return decodeURIComponent(x); } catch { return ''; } });
  switch (k) {
    case 'back': history.length > 1 ? history.back() : (location.hash = '#/'); break;
    case 'go': location.hash = a.join(':'); break;
    case 'kin': import('./kindred.js?v=202612011845').then((m) => m.kindredPop(a[0])); break;
    case 'kinf': import('./kindred.js?v=202612011845').then((m) => m.kinAct(a)); break;
    case 'goal': goalForm(/^\d{4}$/.test(a[0] || '') ? a[0] : String(new Date().getFullYear())); break;
    case 'bell-ok': shutBell(); rerender(); break;
    case 'add-book': bookForm(null); break;
    case 'add-heart': heartForm(null, a[0] ? { bookId: a[0] } : {}); break;
    case 'edit-heart': heartForm(a[0]); break;
    case 'heart-sort': search.hearts = a[0] || ''; rerender(); break;
    case 'crown-win': {
      const [Y, slot, id] = a; const L0 = lib(); L0.crowning ||= {}; const c = (L0.crowning[Y] ||= {});
      if (slot.startsWith('r1-')) { (c.r1 ||= {})[slot.slice(3)] = c.r1[slot.slice(3)] === id ? null : id; }
      else c[slot] = c[slot] === id ? null : id;
      commit(); if (slot === 'final' && c.final) toast('Crowned ♛'); break;
    }
    case 'crown-pick': {
      const [Y, m] = a; const cand = new Set(monthBooks(Y, Number(m)).map((x) => x.id));
      pickBook(`${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(m) - 1]}'s pick`, (id) => {
        const L0 = lib(); L0.crowning ||= {}; const c = (L0.crowning[Y] ||= {}); (c.picks ||= {})[m] = id; commit();
      }, (b) => cand.has(b.id), 'Finished that month');
      break;
    }
    case 'crown-reset': { const L0 = lib(); if (L0.crowning?.[a[0]]) { delete L0.crowning[a[0]]; commit(); toast('Bracket cleared'); } break; }
    case 'add-book-by': bookForm(null, { authors: [a[0]] }); break;
    case 'add-upcoming': bookForm(null, { status: 'upcoming' }); break;
    case 'add-log': logForm(); break;
    case 'add-quote': quoteForm(null); break;
    case 'add-manhwa': manhwaForm(null); break;
    case 'edit-book': bookForm(getBook(a[0])); break;
    case 'log-book': logForm(a[0]); break;
    case 'edit-log': editLogForm(a[0], a[1]); break;
    case 'quote-book': quoteForm(null, a[0]); break;
    case 'pick-quote': pickQuote(a[0]); break;
    case 'edit-quote': { const q = lib().quotes.find((x) => x.id === a[0]); if (q) quoteForm(q); break; }
    case 'fave-quote': { const q = lib().quotes.find((x) => x.id === a[0]); if (q) { q.fave = !q.fave; commit(); } break; }
    case 'pic-book': pictureForm(a[0]); break;
    case 'edit-pic': pictureForm(a[0], a[1]); break;
    case 'edit-author': authorForm(a[0]); break;
    case 'edit-series': seriesForm(a[0]); break;
    case 'recap': recapForm(a[0], idx(a[1])); break;
    case 'char': charForm(a[0], idx(a[1])); break;
    case 'lore': loreForm(a[0], idx(a[1])); break;
    case 'den': denForm(a[0], idx(a[1])); break;
    case 'who': import('./pages/series.js?v=202612011845').then((m) => m.whoPop(a[0], a[1], idx(a[2]), idx(a[3]))); break;
    case 'squote': seriesQuoteForm(a[0], idx(a[1])); break;
    case 'add-sale': editionForm(null); break;
    case 'edit-edition': editionForm(a[0], a[1]); break;
    case 'edit-subs': subsForm(); break;
    case 'skip-box': toggleSkip(a[0], a[1]); break;
    case 'edit-manhwa': manhwaForm(lib().manhwa.find((x) => x.id === a[0])); break;
    case 'log-chapters': a[0] ? chapterForm(lib().manhwa.find((x) => x.id === a[0])) : pickManhwa(chapterForm); break;
    case 'add-arc': arcForm(lib().manhwa.find((x) => x.id === a[0])); break;
    default: console.warn('no action', key);
  }
}
export { pickBook };
