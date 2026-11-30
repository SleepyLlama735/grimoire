// Where the library lives.
// Signed in: one file (library.json) in the person's OWN Google Drive, in the
// hidden app folder only this app can see. Nothing is kept on the device
// or on any server of yours: the library is held in memory while the app is open.
// If you choose "keep me signed in", this device remembers only your Google sign-in pass
// (it runs out after about an hour) and which account to use: never any of your library.
// Every save first keeps the previous version (up to 30 of them) in the same
// hidden folder, so nothing is ever lost and any earlier version can be restored.

import { CLIENT_ID } from './config.js?v=202611302135';
import { uid, todayISO } from './util.js?v=202611302135';

const SCOPE_APP = 'https://www.googleapis.com/auth/drive.appdata';
const SCOPE_FILE = 'https://www.googleapis.com/auth/drive.file';   // only files this app makes: the visible copy in a "Grimoire" folder
const SCOPE = `${SCOPE_APP} ${SCOPE_FILE}`;
const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';
const MAIN = 'library.json';
const KEEP_VERSIONS = 30;

export const blank = () => ({
  version: 1,
  settings: { title: 'The Grimoire', goals: {}, bellDays: 5 },
  books: [], authors: {}, series: {}, quotes: [], manhwa: [],
});

let token = null, tokenExp = 0, tokenClient = null;

// ---- "keep me signed in on this device": the sign-in pass + which account, nothing else
const KEY = 'grimoire.signin';
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window: just don't remember */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } },
};
export const remembered = () => { const s = store.get(); return s?.keep ? s : null; };
function rememberPass() {
  const s = store.get();
  if (s?.keep) store.set({ ...s, t: token, exp: tokenExp });
}
export function setKeep(on) {
  if (!on) { store.clear(); return; }
  store.set({ keep: true, email: state.email || '', t: token, exp: tokenExp });
}
let mainId = null, mainModified = null;
let canMirror = true, lastMirror = 0;
let demo = false;
let saveTimer = null, saving = false, dirty = false;
const listeners = new Set();
const coverCache = new Map();

export const state = { lib: blank(), status: 'idle', email: '' };
export const isDemo = () => demo;
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(kind) { for (const fn of listeners) fn(kind); }
function setStatus(s) { state.status = s; emit('status'); }

// ---------------------------------------------------------------- sign in
export function loadGoogle() {
  return new Promise((res, rej) => {
    if (window.google?.accounts?.oauth2) return res();
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client';
    sc.async = true; sc.onload = () => res(); sc.onerror = () => rej(new Error('Could not reach Google. Check your connection.'));
    document.head.appendChild(sc);
  });
}
async function requestToken(prompt, hint = remembered()?.email || '') {
  await loadGoogle();   // a remembered sign-in opens without Google's script, so fetch it when a new pass is needed
  return new Promise((res, rej) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.error) return rej(new Error(r.error_description || r.error));
        canMirror = window.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE_FILE);
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE_APP)) return rej(new Error('The app needs permission to keep your library in your Google Drive.'));
        token = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) - 120) * 1000; rememberPass(); res();
      },
      error_callback: (e) => rej(new Error(e?.type === 'popup_closed' ? 'The Google window was closed before signing in.' : 'Google sign-in did not finish.')),
    });
    tokenClient.requestAccessToken(hint ? { prompt, login_hint: hint } : { prompt });
  });
}
export async function signIn(keep = false) {
  await loadGoogle();
  await requestToken('');
  if (keep) store.set({ keep: true, email: '', t: token, exp: tokenExp });
  else store.clear();
  await whoAmI();
  await openLibrary();
}
// Opening again on a device that remembers you: use the pass if it hasn't run out yet.
export async function resume() {
  const s = remembered();
  if (!s?.t || !(s.exp > Date.now() + 60000)) return false;
  token = s.t; tokenExp = s.exp; state.email = s.email || '';
  try { await openLibrary(); loadGoogle().catch(() => {}); return true; } catch { token = null; tokenExp = 0; return false; }
}
async function whoAmI() {
  try {
    const u = (await (await api(`${API}/about?fields=user(emailAddress)`)).json()).user;
    state.email = u?.emailAddress || '';
    const s = store.get(); if (s?.keep) store.set({ ...s, email: state.email });
  } catch { /* the account name is only a nicety */ }
}
// The pass runs out after about an hour. Google only lets the app ask for a new one when you
// tap something, so a tap in the last 10 minutes quietly renews it (no account picker).
let renewing = false;
document.addEventListener('pointerdown', () => {
  if (demo || !token || renewing || Date.now() < tokenExp - 10 * 60000 || !window.google?.accounts?.oauth2) return;
  renewing = true;
  requestToken('').catch(() => {}).finally(() => { renewing = false; });
}, true);
export function signOut() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  store.clear();
  token = null; state.lib = blank(); mainId = null;
  for (const u of coverCache.values()) URL.revokeObjectURL(u);
  coverCache.clear();
  location.hash = ''; location.reload();
}
async function ensureToken() {
  if (demo) return;
  if (token && Date.now() < tokenExp) return;
  await requestToken('');
}

async function api(url, opts = {}, retry = true) {
  await ensureToken();
  const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
  if (r.status === 401 && retry) { token = null; tokenExp = 0; return api(url, opts, false); }
  if (!r.ok) {
    const why = { 401: 'Your Google sign-in ran out. Sign in again and try once more.', 403: 'Google Drive wouldn\'t allow that (it may be full, or the app\'s permission was removed). Sign out, sign back in and try again.',
      404: 'That file couldn\'t be found in your Drive any more.', 413: 'That file is too big for Drive to take.', 429: 'Google Drive is busy. Wait a minute and try again.' }[r.status];
    throw new Error(why || `Google Drive said no (error ${r.status}). Try again in a moment.`);
  }
  return r;
}
async function list(q, fields = 'files(id,name,modifiedTime,size)') {
  const p = new URLSearchParams({ spaces: 'appDataFolder', q, fields, pageSize: '1000', orderBy: 'modifiedTime desc' });
  return (await (await api(`${API}/files?${p}`)).json()).files || [];
}
async function upload(name, body, mime, id) {
  const meta = id ? {} : { name, parents: ['appDataFolder'] };
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  fd.append('file', body instanceof Blob ? body : new Blob([body], { type: mime }));
  const url = id ? `${UP}/files/${id}?uploadType=multipart&fields=id,modifiedTime` : `${UP}/files?uploadType=multipart&fields=id,modifiedTime`;
  return (await api(url, { method: id ? 'PATCH' : 'POST', body: fd })).json();
}
async function download(id) { return api(`${API}/files/${id}?alt=media`); }
async function remove(id) { await api(`${API}/files/${id}`, { method: 'DELETE' }); }

// ---------------------------------------------------------------- open + save
export async function openLibrary() {
  setStatus('loading');
  const files = await list(`name = '${MAIN}'`);
  if (files.length) {
    mainId = files[0].id; mainModified = files[0].modifiedTime;
    const data = await (await download(mainId)).json();
    state.lib = migrate(data);
  } else {
    state.lib = blank();
    const r = await upload(MAIN, JSON.stringify(state.lib), 'application/json');
    mainId = r.id; mainModified = r.modifiedTime;
  }
  setStatus('ready'); emit('lib');
  mirrorToDrive().catch(() => {});
}

export function startDemo(data) {
  demo = true; state.lib = migrate(data); setStatus('ready'); emit('lib');
}

function migrate(d) {
  const b = blank();
  const lib = { ...b, ...(d || {}) };
  lib.settings = { ...b.settings, ...(lib.settings || {}) };
  for (const k of ['books', 'quotes', 'manhwa', 'hearts', 'looseLog']) if (!Array.isArray(lib[k])) lib[k] = [];
  for (const k of ['authors', 'series', 'crowning']) if (!lib[k] || typeof lib[k] !== 'object') lib[k] = {};
  return lib;
}

// every change goes through here: the screen updates at once, the save follows
export function commit() {
  emit('lib');
  if (demo) return;
  dirty = true; setStatus('pending');
  clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200);
}
async function save() {
  if (saving) { saveTimer = setTimeout(save, 800); return; }
  saving = true; dirty = false; setStatus('saving');
  try {
    // keep the version that's in Drive now, before replacing it
    const meta = await (await api(`${API}/files/${mainId}?fields=modifiedTime`)).json();
    const prev = await (await download(mainId)).text();
    await upload(`version-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, prev, 'application/json');
    if (meta.modifiedTime !== mainModified) console.info('Library changed on another device since it was opened; that version was kept in Versions.');
    const r = await upload(MAIN, JSON.stringify(state.lib), 'application/json', mainId);
    mainModified = r.modifiedTime;
    pruneVersions().catch(() => {});
    if (Date.now() - lastMirror > 5 * 60e3) mirrorToDrive().catch(() => {});
    setStatus(dirty ? 'pending' : 'saved');
  } catch (e) {
    dirty = true; setStatus('error');
    clearTimeout(saveTimer); saveTimer = setTimeout(save, 15000);   // keeps trying
  } finally { saving = false; }
}
async function pruneVersions() {
  const v = await list(`name contains 'version-'`);
  // keep the newest ones, plus the first version of each day for the last month
  const keep = new Set(v.slice(0, KEEP_VERSIONS).map((f) => f.id));
  const seenDay = new Set();
  for (const f of v) { const d = f.modifiedTime.slice(0, 10); if (!seenDay.has(d)) { seenDay.add(d); if (seenDay.size <= 31) keep.add(f.id); } }
  for (const f of v) if (!keep.has(f.id)) await remove(f.id);
}
export const hasUnsaved = () => dirty || saving;

// ---------------------------------------------------------------- versions
export async function listVersions() {
  if (demo) return [];
  return list(`name contains 'version-'`);
}
export async function restoreVersion(id) {
  const data = await (await download(id)).json();
  state.lib = migrate(data); commit();
}

// ---------------------------------------------------------------- covers
// A photo is shrunk on the device and kept in the same hidden Drive folder.
export async function saveCover(file) {
  const blob = await shrink(file, 700);
  if (demo) return { blob: URL.createObjectURL(blob) };
  const r = await upload(`cover-${uid()}.jpg`, blob, 'image/jpeg');
  return { driveId: r.id };
}
export async function deleteCover(c) { if (!demo && c?.driveId) { try { await remove(c.driveId); } catch {} } }
export async function coverURL(c) {
  if (!c) return '';
  if (c.blob) return c.blob;
  if (c.url) return c.url;
  if (!c.driveId || demo) return '';
  if (coverCache.has(c.driveId)) return coverCache.get(c.driveId);
  const p = download(c.driveId).then((r) => r.blob()).then((b) => URL.createObjectURL(b));
  p.catch(() => coverCache.delete(c.driveId));   // a failed fetch (say, an expired pass) is tried again next time, not remembered as broken
  coverCache.set(c.driveId, p);
  return p;
}
function shrink(file, max) {
  return new Promise((res, rej) => {
    if (/heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name || '')) return rej(new Error('That\'s an iPhone HEIC photo, which this browser can\'t open. Save it as a JPG or PNG first (or upload it from your phone), then try again.'));
    if (!/^image\//.test(file.type)) return rej(new Error('That file isn\'t a picture. Try a JPG, PNG or WebP.'));
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that picture.'))), 'image/jpeg', 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('This browser couldn\'t open that picture. Try saving it as a JPG or PNG first.')); };
    img.src = u;
  });
}

// ---------------------------------------------------------------- delete everything
export async function wipeAll() {
  if (demo) { state.lib = blank(); emit('lib'); return; }
  const all = await list(`'appDataFolder' in parents`);
  for (const f of all) await remove(f.id);
  signOut();
}

// ---------------------------------------------------------------- shortcuts
export const lib = () => state.lib;
export const book = (id) => state.lib.books.find((b) => b.id === id);
export const today = todayISO;

// ---------------------------------------------------------------- a copy you can see in your Drive
// The real library lives in the hidden app folder. A copy is also kept in "My Drive › Grimoire"
// (at most every 5 minutes), so it can be opened, downloaded or checked from Drive itself.
const MIRROR_FOLDER = 'Grimoire', MIRROR_FILE = 'Grimoire library.json';
async function driveFind(q) {
  const p = new URLSearchParams({ spaces: 'drive', q: q + ' and trashed = false', fields: 'files(id,webViewLink)', pageSize: '5' });
  return (await (await api(`${API}/files?${p}`)).json()).files || [];
}
export async function mirrorToDrive(force = false) {
  if (demo || !token || (!canMirror && !force)) return null;
  try {
    let folder = (await driveFind(`name = '${MIRROR_FOLDER}' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents`))[0];
    if (!folder) folder = await (await api(`${API}/files?fields=id,webViewLink`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: MIRROR_FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json();
    const file = (await driveFind(`name = '${MIRROR_FILE}' and '${folder.id}' in parents`))[0];
    const meta = file ? {} : { name: MIRROR_FILE, parents: [folder.id] };
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    fd.append('file', new Blob([JSON.stringify(state.lib, null, 1)], { type: 'application/json' }));
    const url = file ? `${UP}/files/${file.id}?uploadType=multipart&fields=id,webViewLink` : `${UP}/files?uploadType=multipart&fields=id,webViewLink`;
    await api(url, { method: file ? 'PATCH' : 'POST', body: fd });
    lastMirror = Date.now(); canMirror = true;
    return folder.webViewLink || 'https://drive.google.com/drive/my-drive';
  } catch (e) { canMirror = false; throw e; }
}
export const mirrorInfo = () => ({ ok: canMirror && !!lastMirror, last: lastMirror });
// ask Google again, this time including the "files this app makes" permission
export async function allowMirror() { await requestToken('consent'); return mirrorToDrive(true); }
// how full the Drive is
export async function driveStorage() {
  if (demo || !token) return null;
  return (await (await api(`${API}/about?fields=storageQuota`)).json()).storageQuota || null;
}
