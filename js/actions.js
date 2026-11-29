// What the app's own buttons do (add, edit, log, settings…).
import { lib, commit, book as getBook } from './store.js';
import { toast } from './util.js';
import { bookForm, logForm, editLogForm, quoteForm, manhwaForm, chapterForm, arcForm, goalForm, authorForm, seriesForm, pictureForm, pickBook, pickQuote } from './forms.js';
import { recapForm, charForm, loreForm, denForm, seriesQuoteForm, editionForm, subsForm, toggleSkip } from './forms2.js';
import { shutBell } from './pages/dashboard.js';
import { rerender } from './uistate.js';

const idx = (v) => (v === '' || v == null ? null : Number(v));
function pickManhwa(then) {
  const m = lib().manhwa;
  if (!m.length) return toast('Add a manhwa first ✦');
  if (m.length === 1) return then(m[0]);
  import('./ui.js').then(({ modal, field }) => import('./util.js').then(({ h }) => modal('Which series?', (close) => {
    const sel = h('select', { class: 'v-in' }, m.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '')).map((x) => h('option', { value: x.id }, x.title)));
    const form = h('form', { class: 'v-form', novalidate: true }, field('Series', sel), h('div', { class: 'v-actions' }, h('button', { type: 'submit', class: 'v-go' }, 'Next ☾')));
    form.addEventListener('submit', (e) => { e.preventDefault(); close(); then(m.find((x) => x.id === sel.value)); });
    return form;
  })));
}

export function act(key) {
  const [k, ...rest] = String(key).split(':');
  const a = rest.map((x) => decodeURIComponent(x));
  switch (k) {
    case 'back': history.length > 1 ? history.back() : (location.hash = '#/'); break;
    case 'go': location.hash = a.join(':'); break;
    case 'goal': goalForm(String(new Date().getFullYear())); break;
    case 'bell-ok': shutBell(); rerender(); break;
    case 'add-book': bookForm(null); break;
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
