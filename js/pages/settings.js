// Settings: your Style Settings choices (vault theme, light theme + palette, backdrop,
// classic plum), the dashboard name, goals, the sale bell, versions and leaving.
import { h, toast } from '../util.js?v=202611301635';
import { html } from '../html.js?v=202611301635';
import { note, B } from '../note.js?v=202611301635';
import { lib, commit, isDemo, listVersions, restoreVersion, signOut, wipeAll, remembered, setKeep } from '../store.js?v=202611301635';
import { field, textIn, btn, confirmBox, chips } from '../ui.js?v=202611301635';
import { THEMES, PALETTES } from '../themes.js?v=202611301635';
import { subsForm } from '../forms2.js?v=202611301635';

const box = (title, ...kids) => h('section', { class: 'v-set' }, h('div', { class: 'v-ct' }, title), ...kids);

export function settingsPage() {
  return {
    html: note({ cls: 'bs-page', blocks: [B.div(html`<div class="bs v-settings-page"><div class="bs-ttl">Settings</div><div class="bs-moons">☾ ✦ ☽</div><div id="v-settings"></div></div>`)] }),
    after: (root) => root.querySelector('#v-settings').replaceChildren(build()),
  };
}

function build() {
  const L = lib(); const S = L.settings;
  const set = (k, v) => { S[k] = v; commit(); };

  const theme = chips(THEMES, S.theme || 'vault-indigo'); theme.addEventListener('change', () => set('theme', theme.get()));
  const light = chips([['yes', '☀ Light theme']], S.light ? ['yes'] : [], true); light.addEventListener('change', () => set('light', light.get().length > 0));
  const pal = chips(PALETTES, S.palette || 'vault-pal-rose'); pal.addEventListener('change', () => set('palette', pal.get()));
  const extras = chips([['nobd', 'Turn off the page backdrop'], ['plum', 'Classic plum book + series pages']], [S.noBackdrop ? 'nobd' : '', S.plumClassic ? 'plum' : ''].filter(Boolean), true);
  extras.addEventListener('change', () => { S.noBackdrop = extras.get().includes('nobd'); S.plumClassic = extras.get().includes('plum'); commit(); });

  const title = textIn(S.title, 'The reading grimoire');
  title.addEventListener('change', () => { set('title', title.value.trim()); toast('Saved ✦'); });
  const bell = textIn(S.bellDays ?? 5, '5', 'number', { min: 0, max: 60 });
  bell.addEventListener('change', () => { set('bellDays', Number(bell.value) || 0); toast('Saved ✦'); });
  const y = String(new Date().getFullYear());
  const goal = textIn(S.goals?.[y] ?? '', 'How many books', 'number', { min: 0 });
  goal.addEventListener('change', () => { S.goals = { ...(S.goals || {}), [y]: Number(goal.value) || 0 }; commit(); toast('Saved ✦'); });

  const versions = h('div', { class: 'v-versions' }, h('p', { class: 'v-p' }, isDemo() ? 'Versions are kept once you sign in with Google.' : 'Looking…'));
  if (!isDemo()) listVersions().then((v) => versions.replaceChildren(
    v.length ? h('ul', { class: 'v-vlist' }, v.slice(0, 40).map((f) => h('li', null,
      h('span', null, `${new Date(f.modifiedTime).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`),
      btn('Go back to this', async () => { if (await confirmBox('Put your library back the way it was at this time? (What you have now is kept as a version too.)', 'Go back to it')) { await restoreVersion(f.id); toast('Your library is back to that version ✦'); location.hash = '#/'; } }, 'v-btn small ghost'))))
      : h('p', { class: 'v-p' }, 'No earlier versions yet. One is kept every time you make a change.'))).catch((e) => versions.replaceChildren(h('p', { class: 'v-p' }, e.message)));

  return h('div', { class: 'v-settings' },
    box('Vault theme', h('p', { class: 'v-p small' }, 'Colours for every page.'), theme, field('', extras)),
    box('Light theme', light, h('p', { class: 'v-p small' }, 'Sits over the dark theme above; switch it off to go straight back.'), field('Light theme colours', pal)),
    box('Your grimoire', field('Name on the dashboard', title), field(`Books to read in ${y}`, goal), field('Ring the sale bell this many days before a sale', bell), btn('Subscription boxes ✦', () => subsForm(), 'v-btn ghost')),
    box('Where your books live',
      h('p', { class: 'v-p' }, isDemo() ? 'This is the demo: nothing you change here is kept anywhere.'
        : 'Your library is kept in a private, hidden folder in your own Google Drive. Only this app can open it; nobody else (including whoever shared the app with you) can see it. Nothing from your library is stored on this phone or computer.'),
      h('p', { class: 'v-p small' }, `${L.books.length} books · ${L.quotes.length} quotes · ${L.manhwa.length} manhwa`),
      ...(isDemo() ? [] : [(() => {
        const cb = h('input', { type: 'checkbox', checked: !!remembered() });
        cb.addEventListener('change', () => { setKeep(cb.checked); toast(cb.checked ? 'This device will keep you signed in ✦' : 'This device has forgotten your sign-in'); });
        return h('label', { class: 'v-keep' }, cb, h('span', {}, 'Keep me signed in on this device (remembers only your sign-in, never your library)'));
      })()])),
    box('Earlier versions', h('p', { class: 'v-p small' }, 'A copy is kept before every change, so a mistake can always be undone.'), versions),
    box('Leaving',
      h('div', { class: 'v-row v-center' },
        isDemo() ? null : btn('Sign out', () => signOut(), 'v-btn ghost'),
        btn('Delete everything', async () => {
          if (await confirmBox('This deletes your whole library, every cover and every earlier version from your Google Drive. It can\'t be undone.', 'Delete everything') &&
              await confirmBox('Really? Every book, quote and manhwa will be gone for good.', 'Yes, delete it all')) { await wipeAll(); }
        }, 'v-btn danger'))));
}
