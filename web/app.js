// All Tracker UI. Hash router + stale-while-revalidate cache; every page renders from cache first, then refreshes.
// skipped: framework, virtual DOM, state lib. Pages are functions returning HTML; events use delegation via data-act.

// ---------- helpers
export const $ = (s, r = document) => r.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ICONS = {
  play: '<path d="M8 5.5v13l10-6.5z"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>',
  folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>', refresh: '<path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  terminal: '<path d="m5 7 5 5-5 5M12 18h7"/>', save: '<path d="M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7"/>', upload: '<path d="M12 20V8m0 0-4 4m4-4 4 4M5 4h14"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  share: '<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>', compare: '<path d="M8 4v16M16 4v16M4 8h8M12 16h8"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>', val: '<path d="M4 5l8 14 3-5M14 5h6l-4 7"/>',
  hex: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 8v8"/>', bag: '<path d="M5 8h14l-1.2 12H6.2zM9 8V6.5a3 3 0 0 1 6 0V8"/>', person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 0-5-5l2.5 2.5-1 2-2 1z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
export const ib = (n, act, title, extra = '') => `<button class="ib" data-act="${act}" title="${title}" aria-label="${title}" ${extra}>${icon(n)}</button>`;
const ago = t => { const s = (Date.now() - t) / 1e3; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago'; };
// toLocale*String(…, options) builds a new Intl formatter on every call (slow in loops): keep one per option set.
const fmtC = {}, fmtD = o => (fmtC[JSON.stringify(o)] ??= new Intl.DateTimeFormat([], o)), fmtN = o => (fmtC['n' + JSON.stringify(o)] ??= new Intl.NumberFormat([], o));
const date = t => fmtD({ month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(t);
const f = (v, d = 0) => (v == null || Number.isNaN(+v) ? '—' : (+v).toFixed(d));
const kd = (k, d) => f(k / Math.max(d, 1), 2);
const sum = (a, fn) => a.reduce((s, x) => s + (fn(x) || 0), 0);
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function toast(msg, opt = {}) {
  if (opt.bad && !navigator.onLine) return; // offline: the bar says it once, not one red toast per failed call
  const el = document.createElement('div');
  el.className = 'toast' + (opt.bad ? ' bad' : '');
  el.innerHTML = esc(msg) + (opt.action ? ` <button class="btn" style="margin-left:10px;height:26px">${esc(opt.action.label)}</button>` : '');
  if (opt.action) el.querySelector('button').onclick = () => { opt.action.fn(); el.remove(); };
  const box = $('#toasts'); box.append(el); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), opt.ms || 3800);
}
export async function copy(text, msg = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt('Copy:', text); }
}

// ---------- settings
const DEF = { cs2Id: '', leetifyKey: '', valName: '', valAccs: [], valRegion: 'eu', henrikKey: '', ownLeet: false, ownHen: false, dlId: '', trackCs2: 'leetify', trackVal: 'trackergg', trackDl: 'statlocker', refresh: 60, resetHour: 5, autoUpdate: true, autoLive: true, discord: false, discordId: '', musicDead: false, phone: false, phoneLook: { oled: false, size: 0, tab: 'live', hide: [] }, edgeLook: { oled: false, size: 0, tab: 'live', hide: [] }, res: { on: false, games: [{ name: 'CS2', exe: 'cs2.exe', w: 1280, h: 960, hz: 0, stretch: true, on: true }, { name: 'Valorant', exe: 'VALORANT-Win64-Shipping.exe', w: 1280, h: 960, hz: 0, stretch: true, on: false }] }, theme: 'dark', repKeepDays: 0, accent: 'blue', density: 'comfortable', corners: 'round', sideMini: false, luLive: true, vComp: true, vStrength: true, vDuo: true, vInstalock: true, vParty: true, valIds: {}, dlCounter: true, autostart: false, notify: true, accentHex: '#0a84ff', zoom: 1, glow: true, motion: true, home: '#/', hideNav: [], layouts: {}, hideTiles: {}, friends: [], goals: [] };
export const S = { ...DEF, ...(JSON.parse(localStorage.getItem('at2') || 'null') ?? JSON.parse(localStorage.getItem('at') || '{}')) };
const ACCENTS = { blue: 'Blue', purple: 'Purple', pink: 'Pink', orange: 'Orange', green: 'Green', teal: 'Teal', graphite: 'Graphite', custom: 'Custom…' };
const ACCENT_HEX = { purple: '#a970ff', pink: '#ff375f', orange: '#ff9f0a', green: '#30d158', teal: '#40c8e0', graphite: '#8e8e93' };
const theme = () => {
  const r = document.documentElement;
  r.dataset.theme = S.theme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : S.theme;
  r.style.setProperty('--blue', S.accent === 'custom' ? S.accentHex : ACCENT_HEX[S.accent] || ''); // empty = theme default blue
  window.ipc?.postMessage(r.dataset.theme); // desktop app: title bar follows theme
  r.classList.toggle('compact', S.density === 'compact'); r.classList.toggle('mini', !!S.sideMini || innerWidth < 1000); r.classList.toggle('square', S.corners === 'square'); r.classList.toggle('still', !S.motion); r.style.zoom = S.zoom; // small window: icon sidebar
};
// 0.5.2: live extras became default on (no extra API calls); saved settings hold the old off values, so switch them on once.
if (!S.vxOn) { Object.assign(S, { vComp: true, vStrength: true, vDuo: true, vInstalock: true, vParty: true, vxOn: 1 }); localStorage.setItem('at2', JSON.stringify(S)); }
export const saveS = () => { lsSet('at2', JSON.stringify(S), 'settings'); theme(); };
theme(); matchMedia('(prefers-color-scheme: light)').onchange = theme; addEventListener('resize', () => document.documentElement.classList.toggle('mini', !!S.sideMini || innerWidth < 1000));

// ---------- network + cache
export const isApp = location.host === '127.0.0.1:3417';
export const api = (path, body) => fetch('/api' + path, { method: body ? 'POST' : 'GET', headers: { 'X-AT': '1' }, body: body && JSON.stringify(body) })
  .then(async r => { if (!r.ok) throw new Error(await r.text()); return (r.headers.get('content-type') || '').includes('json') ? r.json() : r.text(); });
// PC app: built-in API keys unless "use my own key" is on, and the Steam account signed in on this PC fills empty IDs.
const APP = isApp ? await api('/app').catch(() => ({})) : {};
if (isApp) api('/autostart', S.autostart).catch(() => {}); // Run key follows the setting (also points it at a moved exe)
const key = g => { const [own, mine, b] = g === 'cs2' ? [S.ownLeet, S.leetifyKey] : [S.ownHen, S.henrikKey]; return (own || !APP.keys?.[g] ? mine : '') || APP.keys?.[g] || ''; };
// Valorant accounts: the active one (S.valName) plus every other one added or seen in the Riot Client.
// Adds an alt by Riot ID without making it the active account.
const addValAcc = n => { n = (n || '').trim(); if (!n) return; if (!/^[^#]{3,16}#[^#]{2,5}$/.test(n)) return toast('Use name#tag, like Player#EUW', { bad: true }); S.valAccs = [...valAccs(), n]; saveS(); toast('Added ' + n); route(true); };
// Riot ID changed (same PUUID, new name#tag): carry the account, its saved matches, shop history and saved Riot login over to the new name.
function valRename(from, to) {
  if (same(from, to)) return;
  const sw = n => (same(n, from) ? to : n), mv = (a, b) => { const v = localStorage.getItem(a); if (v == null) return; if (localStorage.getItem(b) == null) localStorage.setItem(b, v); localStorage.removeItem(a); };
  const ho = HK('valorant', from), hn = HK('valorant', to);
  try { localStorage.setItem(hn, JSON.stringify({ ...JSON.parse(localStorage.getItem(ho) || '{}'), ...JSON.parse(localStorage.getItem(hn) || '{}') })); localStorage.removeItem(ho); } catch {}
  for (const k of ['atShop:', 'atOwned:', 'atItems:', 'atNight:']) mv(k + from.toLowerCase(), k + to.toLowerCase());
  for (const o of [S.vpPrice, S.riotNick]) if (o?.[from.toLowerCase()]) { o[to.toLowerCase()] ??= o[from.toLowerCase()]; delete o[from.toLowerCase()]; }
  if (seen['valorant:' + from.toLowerCase()]) { seen['valorant:' + to.toLowerCase()] ??= seen['valorant:' + from.toLowerCase()]; delete seen['valorant:' + from.toLowerCase()]; localStorage.setItem('atSeen', JSON.stringify(seen)); }
  S.valAccs = S.valAccs.map(sw); S.valName = sw(S.valName);
  for (const k in S.valIds) if (same(S.valIds[k], from)) S.valIds[k] = to;
  saveS(); if (isApp) api('/riot/rename', [from, to]).then(() => riotLoad?.(), () => {});
  toast(`Riot ID changed: ${from} is now ${to}`);
}
// After a Riot ID change: the account's current name#tag, '' if the old name is gone but can't be linked, undefined if it still exists.
// PUUID from earlier sightings, else the one player in a saved match who isn't in its others-list.
async function valNewName(nt, gone) {
  const h = { Authorization: key('valorant') }, [n, t] = nt.split('#').map(encodeURIComponent);
  if (!gone) try { await get(`${HEN}/v1/account/${n}/${t}`, h); return; } catch (e) { if (e.message !== 'Not found') return; }
  let pu = Object.keys(S.valIds).find(k => same(S.valIds[k], nt));
  const x = !pu && hist('valorant', nt).find(m => m.pl?.length);
  if (x) pu = await get(`${HEN}/v2/match/${x.id}`, h).then(r => r.data.players.all_players.find(p => !x.pl.some(([q]) => q === p.puuid))?.puuid).catch(() => null);
  const cur = pu && await get(`${HEN}/v1/by-puuid/account/${pu}`, h).then(r => r.data).catch(() => null);
  return cur?.name && !same(`${cur.name}#${cur.tag}`, nt) ? `${cur.name}#${cur.tag}` : '';
}
// Tab label: the name alone, or name#tag when two accounts share the name.
const accLabel = (n, list = valAccs()) => list.filter(x => same(x.split('#')[0], n.split('#')[0])).length > 1 ? n : n.split('#')[0];
// Saved accounts whose Riot ID no longer exists: moved to the new name when it can be found (checked once a day), else listed for a merge.
let valGone = [];
async function valCheckGone() {
  if (!key('valorant')) return;
  const linked = new Set(Object.values(S.valIds).map(n => n.toLowerCase()));
  const r = await Promise.all(valAccs().filter(n => !linked.has(n.toLowerCase()) && !same(n, S.valName)).map(n => fetchC('vgone:' + n.toLowerCase(), () => valNewName(n).then(v => v ?? null), 86400).then(v => [n, v]).catch(() => [n, null])));
  for (const [n, to] of r) if (to) valRename(n, to);
  valGone = r.filter(([, v]) => v === '').map(([n]) => n);
  if (r.some(([, v]) => v != null) && location.hash.startsWith('#/valorant')) route(true);
}
setTimeout(valCheckGone, 15000);
const validId = n => /^[^#]+#[^#]+$/.test((n || '').trim()); // name#tag, both parts present
const valAccs = () => [...new Map([...S.valAccs, S.valName].filter(validId).map(n => [n.toLowerCase(), n])).values()];
if (APP.steam) { S.cs2Id ||= APP.steam; S.dlId ||= APP.steam; }
// Clean up a bare "#" saved by older versions while the Riot Client was signing in.
for (const k of Object.keys(localStorage)) if (/^at(Shop|Owned|Items|Night):#?$|^atHist:valorant:#$/.test(k)) localStorage.removeItem(k);
if (!validId(S.valName) && S.valName) S.valName = valAccs()[0] || '';
S.valAccs = S.valAccs.filter(validId); for (const k in S.valIds) if (!validId(S.valIds[k])) delete S.valIds[k];
S.valAccs = valAccs(); saveS();
const henCalls = []; // HenrikDev call times (last hour), shown in Settings
// HenrikDev allows a fixed number of calls per minute per key. Its X-RateLimit headers say how many are left:
// calls wait for a free one instead of failing with "Rate limited" (H.fly = calls in flight).
const H = { left: 30, reset: 0, fly: 0, told: 0 };
async function henSlot() {
  for (const t0 = Date.now(); Date.now() - t0 < 9e4;) {
    if (Date.now() >= H.reset && H.left <= 0 && !H.fly) H.left = 1; // window over: one call, its headers give the real count
    if (H.left > 0) return (H.left--, H.fly++);
    if (Date.now() - H.told > 3e4) { H.told = Date.now(); toast('Valorant: waiting for the HenrikDev rate limit…'); }
    await sleep(Math.min(Math.max(H.reset - Date.now(), 400), 6e4));
  }
  throw new Error('Rate limited, try again in a minute');
}
const henHeaders = r => {
  const rem = r.headers.get('x-ratelimit-remaining'), rs = +r.headers.get('x-ratelimit-reset');
  if (rem != null) { H.left = +rem - H.fly; H.reset = Date.now() + (rs > 1e9 ? rs * 1e3 - Date.now() : rs * 1e3); } // reset: seconds left, or a unix time
};
async function get(url, headers, again) {
  const hen = url.startsWith(HEN);
  if (hen) { await henSlot(); henCalls.push(Date.now()); while (henCalls[0] < Date.now() - 36e5) henCalls.shift(); }
  let r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) }).finally(() => hen && H.fly--);
  if (hen) henHeaders(r);
  // Rate limited anyway (another app on the same key, or no headers): wait as told, then try once more.
  if (r.status === 429 && !again) {
    const rs = +r.headers.get('retry-after') || +r.headers.get('x-ratelimit-reset') || 60, wait = Math.min(Math.max(rs > 1e9 ? rs * 1e3 - Date.now() : rs * 1e3, 1e3), 6e4); // reset: seconds left, or a unix time
    if (hen) { H.left = 0; H.reset = Date.now() + wait; } else await sleep(wait);
    return get(url, headers, true);
  }
  // Leetify works keyless (lower rate limit): a bad or expired key shouldn't break CS2 stats.
  if ((r.status === 401 || r.status === 403) && url.startsWith(LEET) && headers) r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  const svc = hen ? 'HenrikDev (Valorant)' : url.startsWith(LEET) ? 'Leetify (CS2)' : url.startsWith(DLA) ? 'deadlock-api (Deadlock)' : new URL(url).host;
  if (r.status === 401 || r.status === 403) throw new Error(`${svc} rejected the API key (${r.status})`);
  if (r.status === 404) throw new Error('Not found');
  if (r.status === 429) throw new Error('Rate limited, try again in a minute');
  if (!r.ok) throw new Error(`${svc} answered HTTP ${r.status}: try again later`);
  return r.json();
}
const mem = {}, inflight = {};
// Full Valorant matches (every round and kill) only make the match page open at once: keep the newest 30 in memory, not
// every match of every player looked up while the app sits in the tray. An older one is fetched again when opened.
let vmIds = [];
const vmKeep = id => { vmIds = vmIds.filter(x => x !== id).concat(id); while (vmIds.length > 30) delete mem['valmatch:' + vmIds.shift()]; };
function cget(k) {
  if (mem[k]) return mem[k];
  try { const v = JSON.parse(localStorage.getItem('c:' + k)); if (v) return (mem[k] = v); } catch { /* corrupt entry: refetch */ }
  return null;
}
function cset(k, data, persist) {
  mem[k] = { t: Date.now(), data };
  if (!persist) return;
  try { localStorage.setItem('c:' + k, JSON.stringify(mem[k])); }
  catch { clearCache(); } // quota full: cache is disposable
}
function clearCache() { Object.keys(localStorage).filter(k => k.startsWith('c:')).forEach(k => localStorage.removeItem(k)); }
// Saves that must not throw: storage full drops the disposable API cache and tries once more.
function lsSet(k, v, what = 'data') { try { localStorage.setItem(k, v); } catch { clearCache(); try { localStorage.setItem(k, v); } catch { setTimeout(() => toast(`Storage full: ${what} not saved`, { bad: true })); } } } // hoisted: saveS runs at start-up
function fetchC(k, fn, ttl, persist = true, force = false) {
  const c = cget(k);
  if (!force && c && Date.now() - c.t < ttl * 1e3) return Promise.resolve(c.data);
  return (inflight[k] ??= fn().then(d => (cset(k, d, persist), d)).finally(() => delete inflight[k]));
}
// Paint from cache instantly, then again with fresh data. Returns false if nothing could be shown.
async function swr(ctx, k, fn, ttl, paint, persist = true) {
  const c = cget(k);
  if (c) paint(c.data);
  if (c && Date.now() - c.t < ttl * 1e3) return markSync(c.t);
  try { const d = await fetchC(k, fn, ttl, persist, !!c); if (ctx.alive()) { if (!c || JSON.stringify(d) !== JSON.stringify(c.data)) paint(d); markSync(Date.now()); } } // same data: no second full repaint
  catch (e) { if (!ctx.alive()) return; if (c) { toast('Refresh failed: ' + errText(e), { bad: true }); markSync(c.t); } else paintErr(e); }
}
let lastSync = 0;
const markSync = t => { lastSync = t; syncText(); };
const syncText = () => { $('#sync').textContent = lastSync ? 'synced ' + ago(lastSync) : ''; $('#refreshBtn').hidden = $('#editBtn').hidden = !/^#\/(cs2|valorant|deadlock|p\/.*)?$|^$/.test(location.hash); if ($('#editBtn').hidden && editMode) { editMode = false; $('#editBtn').classList.remove('on'); } };
setInterval(() => !document.hidden && !window.trayed && syncText(), 5000); // display only: skip while nobody can see it
// A bare "Not found" from get(), said for what this page was looking up.
const notFound = () => { const [, p, g, id] = location.hash.match(/^#\/(p\/)?(cs2|valorant|deadlock)(?:\/([^/]+))?/) || [], who = p && id ? decodeURIComponent(id) : S.valName;
  return /\/match\//.test(location.hash) ? 'Match not found: the stats service has no details for it (yet).'
    : g === 'valorant' ? `No Valorant player ${who}: check the name and tag. Riot IDs change when a player renames.`
    : g === 'cs2' ? `Leetify has no profile for ${p ? 'this Steam account' : 'your Steam account'}: the player may not use Leetify, or the profile is private.`
    : g === 'deadlock' ? `No Deadlock data for ${p ? 'this Steam ID' : 'your Steam ID'}.` : 'Not found'; };
const errText = e => /fetch|network|timed? ?out|abort/i.test(e.message) ? 'No connection to the stats service: check your internet' : e.message === 'Not found' ? notFound() : e.message;
function paintErr(e) {
  const key = /API key/.test(e.message), vm = location.hash.match(/^#\/valorant\/match\/([\w-]+)$/)?.[1];
  view().innerHTML = `<div class="panel empty"><div class="err">${esc(errText(e))}</div>
    ${key ? '<div class="hint" style="margin-top:6px">In Settings, switch off "use my own key" to use the built-in key, or paste a new key.</div>' : ''}
    <div class="row-flex" style="justify-content:center;margin-top:10px"><button class="btn pri" data-act="retry">Try again</button>${vm ? `<a class="btn" href="https://tracker.gg/valorant/match/${esc(vm)}" target="_blank" rel="noopener">${icon('ext')} Open on tracker.gg</a>` : ''}${key || /set up|ID/.test(e.message) ? '<a class="btn" href="#/settings">Open settings</a>' : ''}</div></div>`;
}

// ---------- games + trackers
const LEET = 'https://api-public.cs-prod.leetify.com', HEN = 'https://api.henrikdev.xyz/valorant', DLA = 'https://api.deadlock-api.com/v1';
export const GAMES = { cs2: { name: 'CS2', c: 'var(--cs2)', ic: 'target' }, valorant: { name: 'Valorant', c: 'var(--valorant)', ic: 'val' }, deadlock: { name: 'Deadlock', c: 'var(--deadlock)', ic: 'hex' } };
const kfmt = v => v == null ? '—' : (v / 1000).toFixed(1) + 'k';
// Steam64, account ID, or a pasted steamcommunity.com/profiles/<Steam64> or [U:1:<id>] link.
const id3 = v => { v = String(v).trim(); const s64 = v.match(/7656119\d{10}/)?.[0]; return s64 ? String(BigInt(s64) - 76561197960265728n) : v.match(/^\[?U:1:(\d+)\]?$/)?.[1] || v; };
const steam64 = v => /^\d{17}$/.test(v) ? v : String(BigInt(v) + 76561197960265728n);
const TRACKERS = {
  cs2: { leetify: ['Leetify', id => `https://leetify.com/app/profile/${id}`], csstats: ['csstats.gg', id => `https://csstats.gg/player/${id}`], trackergg: ['tracker.gg', id => `https://tracker.gg/cs2/profile/steam/${id}/overview`],
    cswatch: ['cswatch.in', id => `https://cswatch.in/player/${id}`], faceitfinder: ['FaceitFinder', id => `https://www.faceitfinder.com/profile/${id}`], steam: ['Steam profile', id => `https://steamcommunity.com/profiles/${id}`] },
  valorant: { trackergg: ['tracker.gg', id => `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(id)}/overview`], opgg: ['op.gg', id => `https://op.gg/valorant/profile/${encodeURIComponent(id.replace('#', '-'))}`],
    blitz: ['Blitz.gg', id => `https://blitz.gg/valorant/profile/${encodeURIComponent(id.replace('#', '-'))}`], vstats: ['vstats.gg', id => `https://www.vstats.gg/player/${encodeURIComponent(id)}`] },
  deadlock: { statlocker: ['Statlocker', id => `https://statlocker.gg/profile/${id3(id)}`], dltracker: ['Deadlock Tracker', id => `https://deadlocktracker.gg/player/${id3(id)}`], tracklock: ['Tracklock', id => `https://tracklock.gg/players/${id3(id)}`] },
};
const trackerKey = { cs2: 'trackCs2', valorant: 'trackVal', deadlock: 'trackDl' };
const tracker = (g, id) => { const t = TRACKERS[g][S[trackerKey[g]]] || Object.values(TRACKERS[g])[0]; return { name: t[0], url: t[1](id) }; };
const myId = g => ({ cs2: S.cs2Id, valorant: S.valName, deadlock: S.dlId })[g];
const ready = g => ({ cs2: S.cs2Id && key('cs2'), valorant: S.valName.includes('#') && key('valorant'), deadlock: S.dlId })[g];

let heroes, items;
// Names cached a week. Assets host is flaky: fall back to the API mirror, then stale cache. Failures are not memoized.
const asset = (k, url, alt, map, reset) => fetchC(k, () => get(url).catch(() => get(alt)).then(map), 7 * 86400).catch(() => cget(k)?.data || (reset(), {}));
// Shop upgrades only (abilities and weapons share the id space).
const itemMap = () => (items ??= asset('dlitems', 'https://assets.deadlock-api.com/v2/items', `${DLA}/assets/items/by-type/upgrade`,
  a => Object.fromEntries(a.filter(i => i.type === 'upgrade').map(i => [i.id, { n: i.name, c: i.cost, s: i.item_slot_type }])), () => (items = null)));
const heroMap = () => (heroes ??= asset('dlheroes', 'https://assets.deadlock-api.com/v2/heroes', `${DLA}/assets/heroes`,
  a => Object.fromEntries(a.map(h => [h.id, h.name])), () => (heroes = null)));
// Match ratings are fractions (0.0257 = +2.57); profile ranks.leetify is already scaled (-0.92), so pass scaled=true.
const fmtLeet = (r, scaled) => { if (r == null) return '—'; const v = scaled ? r : r * 100; return (v >= 0 ? '+' : '') + v.toFixed(2); };

// Each provider returns one normalized shape:
// profile: { name, avatar, rank, rankSub, tiles:[[label,value,unit,sub]], trend:{label,values}, matches:[{id,t,res,title,sub,k,d,a,score,stat}], mates:[{id,name,n}] }
// match:   { title, sub, teams:[{name,score,won,players:[{id,name,sub,cols:[]}]}], cols:[], link, replay }
// Round-level Valorant stats for one player from a match's rounds + kills. Pure; no requests.
const BUY = ['Pistol', 'Eco', 'Force buy', 'Full buy'];
function valDeep(g, puuid) {
  const me = g.players.all_players.find(p => p.puuid === puuid); if (!me || !g.rounds?.length) return null;
  const team = me.team, roster = t => g.players.all_players.filter(p => p.team === t).map(p => p.puuid);
  const kills = g.kills || g.rounds.flatMap((r, i) => r.player_stats.flatMap(ps => ps.kill_events.map(k => ({ ...k, round: i }))));
  const o = { n: g.rounds.length, fb: 0, fd: 0, kast: 0, cl: 0, clw: 0, clx: [0, 0, 0, 0, 0].map(() => [0, 0]), mk: [0, 0, 0], pl: 0, df: 0, buy: BUY.map(() => [0, 0]), rounds: [] };
  g.rounds.forEach((r, i) => {
    const ks = kills.filter(k => k.round === i).sort((a, b) => a.kill_time_in_round - b.kill_time_in_round), won = r.winning_team === team;
    const alive = { [team]: new Set(roster(team)), other: new Set(g.players.all_players.filter(p => p.team !== team).map(p => p.puuid)) };
    let clutch = 0, myK = 0, died = null, traded = false, assist = false;
    for (const k of ks) {
      (k.victim_team === team ? alive[team] : alive.other).delete(k.victim_puuid);
      if (k.killer_puuid === puuid) myK++;
      if (k.assistants?.some(a => a.assistant_puuid === puuid)) assist = true;
      if (k.victim_puuid === puuid) died = k;
      else if (died && k.victim_puuid === died.killer_puuid && k.kill_time_in_round - died.kill_time_in_round <= 5000) traded = true;
      if (!clutch && alive[team].size === 1 && alive[team].has(puuid) && alive.other.size) clutch = alive.other.size;
    }
    if (ks[0]?.killer_puuid === puuid) o.fb++; else if (ks[0]?.victim_puuid === puuid) o.fd++;
    if (myK || assist || !died || traded) o.kast++;
    if (clutch) { o.cl++; if (won) o.clw++; o.clx[Math.min(clutch, 5) - 1][0] += won; o.clx[Math.min(clutch, 5) - 1][1]++; } // [won, tries] per 1v1..1v5
    if (myK >= 3) o.mk[Math.min(myK, 5) - 3]++;
    if (r.plant_events?.planted_by?.puuid === puuid) o.pl++;
    if (r.defuse_events?.defused_by?.puuid === puuid) o.df++;
    const eco = r.player_stats.filter(ps => ps.player_team === team).map(ps => ps.economy?.loadout_value || 0), avg = sum(eco, x => x) / Math.max(eco.length, 1);
    const b = i === 0 || i === 12 ? 0 : avg < 2000 ? 1 : avg < 3900 ? 2 : 3; o.buy[b][0] += won; o.buy[b][1]++;
    o.rounds.push({ won, end: r.end_type, k: myK, died: !!died, clutch: clutch && won ? clutch : 0, plant: r.bomb_planted, defuse: r.bomb_defused, b });
  });
  return o;
}
// Kills by weapon for one player; ability/utility kills have no weapon name.
function weapons(g, puuid) {
  const o = {}, ks = g.kills || g.rounds?.flatMap(r => r.player_stats.flatMap(ps => ps.kill_events)) || [];
  for (const k of ks) if (k.killer_puuid === puuid) { const w = k.damage_weapon_name || 'Abilities'; o[w] = (o[w] || 0) + 1; }
  return o;
}
// Sums per-match valDeep results into readout tiles.
function valDeepTiles(ds) {
  ds = ds.filter(Boolean); if (!ds.length) return null;
  const t = k => sum(ds, d => d[k]), n = t('n'), buy = BUY.map((_, i) => [sum(ds, d => d.buy[i][0]), sum(ds, d => d.buy[i][1])]);
  return [['KAST', f(t('kast') / n * 100), '%', 'kill, assist, survive or trade'], ['First bloods', t('fb'), '', `${t('fd')} first deaths · ${f(t('fb') / Math.max(t('fb') + t('fd'), 1) * 100)}% won`],
    ['Clutches', `${t('clw')}/${t('cl')}`, '', 'last alive, round won'], ['Multi-kills', sum(ds, d => d.mk[0] + d.mk[1] + d.mk[2]), '', `3K ${sum(ds, d => d.mk[0])} · 4K ${sum(ds, d => d.mk[1])} · Ace ${sum(ds, d => d.mk[2])}`],
    ['Plants', t('pl'), '', `${t('df')} defuses`], ...buy.map(([w, c], i) => [BUY[i] + ' rounds', c ? f(w / c * 100) : '—', c ? '%' : '', `won ${w} of ${c}`])];
}
// Per-match chart metrics per game: [label, fn, digits]. Shared by recent profile data and saved history.
const SER = {
  cs2: [['Rating', m => m.raw * 100, 2], ['K/D', m => m.k / Math.max(m.d, 1), 2], ['ADR', m => m.adr], ['HS %', m => m.hs * 100]],
  valorant: [['ACS', m => m.acs], ['K/D', m => m.k / Math.max(m.d, 1), 2], ['ADR', m => m.adr], ['HS %', m => m.shots[0] / Math.max(m.shots[0] + m.shots[1] + m.shots[2], 1) * 100]],
  deadlock: [['Souls/min', m => m.spm], ['K/D', m => m.k / Math.max(m.d, 1), 2], ['KDA', m => (m.k + m.a) / Math.max(m.d, 1), 2], ['Last hits', m => m.lh]],
};
const sers = (g, ms) => SER[g].map(([l, fn, dg]) => ser(ms, l, fn, dg));
const P = {
  cs2: {
    async profile(id) {
      const h = { Authorization: 'Bearer ' + key('cs2') };
      // Only the matches call has kills/deaths. It fails more often (rate limit, timeout): retry once, then keep the last good matches.
      const msGet = () => get(`${LEET}/v3/profile/matches?steam64_id=${id}`, h);
      let msErr;
      const [p, ms] = await Promise.all([get(`${LEET}/v3/profile?steam64_id=${id}`, h), msGet().catch(() => new Promise(r => setTimeout(r, 2000)).then(msGet)).catch(e => (msErr = e, null))]);
      const old = !ms?.length && cget(`prof:cs2:${id}`)?.data?.matches?.filter(m => m.k != null);
      const names = {}, prem = Object.fromEntries((p.recent_matches || []).filter(m => m.rank_type === 'premier' && m.rank > 0).map(m => [m.id, m.rank]));
      const every = ms?.length ? ms.map(m => {
        m.stats.forEach(s => (names[s.steam64_id] = s.name));
        const me = m.stats.find(s => s.steam64_id === id) || {}, mine = m.team_scores.find(t => t.team_number === me.initial_team_number)?.score, theirs = m.team_scores.find(t => t.team_number !== me.initial_team_number)?.score;
        return { id: m.id, t: Date.parse(m.finished_at), res: mine > theirs ? 'W' : mine < theirs ? 'L' : 'T', title: (m.map_name || '').replace(/^de_/, ''), sub: m.data_source,
          k: me.total_kills, d: me.total_deaths, a: me.total_assists, score: `${mine ?? '?'}:${theirs ?? '?'}`, stat: fmtLeet(me.leetify_rating), raw: me.leetify_rating,
          adr: me.total_damage / Math.max(me.rounds_count, 1), hs: me.total_hs_kills / Math.max(me.total_kills, 1), rank: prem[m.id] };
      }) : null, matches = every ? every.slice(0, 30) : old?.length ? old : (p.recent_matches || []).map(m => ({ id: m.id, t: Date.parse(m.finished_at), res: m.outcome === 'win' ? 'W' : m.outcome === 'loss' ? 'L' : 'T', title: (m.map_name || '').replace(/^de_/, ''),
        sub: m.data_source, score: (m.score || []).join(':'), stat: fmtLeet(m.leetify_rating), raw: m.leetify_rating, rank: m.rank_type === 'premier' ? m.rank : null }));
      if (every && id === S.cs2Id) saveOlder('cs2', every); // stats use the last 30, the Matches tab lists all
      const n = matches.filter(m => m.k != null), wr = p.winrate > 1 ? p.winrate : p.winrate * 100;
      const faceit = p.ranks?.faceit ? 'lvl ' + p.ranks.faceit : p.ranks?.faceit_elo ? p.ranks.faceit_elo + ' elo' : '';
      // The profile can load while the match list is empty: say why instead of showing blank stats.
      const note = matches.length ? '' : p.privacy_mode && p.privacy_mode !== 'public' ? `Leetify sent no matches: this profile is ${p.privacy_mode}. Set it to public in Leetify's privacy settings.`
        : msErr ? `Leetify did not send the matches: ${errText(msErr)}` : 'Leetify sent no recent matches. Open the profile on Leetify and check that new matches are being imported there.';
      return {
        note, name: p.name, rank: p.ranks?.premier ? p.ranks.premier.toLocaleString() : faceit ? 'Faceit ' + faceit : 'Unranked', rankSub: [p.ranks?.premier && 'Premier', faceit && 'Faceit ' + faceit].filter(Boolean).join(' · ') || 'Unranked',
        tiles: [...(p.ranks?.premier || !faceit ? [['Premier', p.ranks?.premier?.toLocaleString() ?? '—', '', p.ranks?.premier ? 'rating' : 'not ranked']] : []),
          ...(faceit ? [['Faceit', p.ranks.faceit_elo?.toLocaleString() ?? '—', '', p.ranks.faceit ? 'level ' + p.ranks.faceit : 'elo']] : []), ['Leetify', fmtLeet(p.ranks?.leetify, true), '', 'rating'],
          ['K/D', n.length ? kd(sum(n, m => m.k), sum(n, m => m.d)) : '—', '', `last ${n.length}`], ['ADR', n.length ? f(sum(n, m => m.adr) / n.length) : '—', '', `last ${n.length}`],
          ['HS', n.length ? f(sum(n, m => m.hs) / n.length * 100) : '—', n.length ? '%' : '', 'of kills'], ['Win rate', f(wr), '%', `${p.total_matches ?? '—'} matches`],
          ['Aim', f(p.rating?.aim), '', 'Leetify'], ['Utility', f(p.rating?.utility), '', 'Leetify']],
        series: sers('cs2', matches),
        skills: p.stats && {
          rings: [['Aim', p.rating?.aim], ['Positioning', p.rating?.positioning], ['Utility', p.rating?.utility]],
          side: [['Clutch', fmtLeet(p.rating?.clutch)], ['Opening', fmtLeet(p.rating?.opening)], ['CT side', fmtLeet(p.rating?.ct_leetify)], ['T side', fmtLeet(p.rating?.t_leetify)]],
          // [label, value, unit, worst, best, digits]: best < worst means lower is better
          bars: [['Reaction time', p.stats.reaction_time_ms, 'ms', 800, 300], ['Preaim', p.stats.preaim, '°', 25, 0, 1], ['Spray accuracy', p.stats.spray_accuracy, '%', 0, 100],
            ['Counter-strafing', p.stats.counter_strafing_good_shots_ratio, '%', 0, 100], ['Head accuracy', p.stats.accuracy_head, '%', 0, 60], ['Accuracy (spotted)', p.stats.accuracy_enemy_spotted, '%', 0, 70],
            ['Trade kills', p.stats.trade_kills_success_percentage, '%', 0, 100], ['Deaths traded', p.stats.traded_deaths_success_percentage, '%', 0, 100],
            ['CT opening duels', p.stats.ct_opening_duel_success_percentage, '%', 0, 100], ['T opening duels', p.stats.t_opening_duel_success_percentage, '%', 0, 100],
            ['Flash blind time', p.stats.flashbang_hit_foe_avg_duration, 's', 0, 5, 1], ['Flashes into kills', p.stats.flashbang_leading_to_kill, '%', 0, 30], ['HE damage', p.stats.he_foes_damage_avg, '', 0, 20, 1],
            ['Utility on death', p.stats.utility_on_death_avg, '$', 600, 0]],
        },
        matches, mates: (p.recent_teammates || []).slice(0, 8).map(t => ({ id: t.steam64_id, name: names[t.steam64_id] || t.steam64_id, n: t.recent_matches_count })),
      };
    },
    async match(id) {
      const m = await get(`${LEET}/v2/matches/${id}`, { Authorization: 'Bearer ' + key('cs2') });
      const teams = [...new Set(m.stats.map(s => s.initial_team_number))].map(tn => {
        const score = m.team_scores.find(t => t.team_number === tn)?.score, other = m.team_scores.find(t => t.team_number !== tn)?.score;
        return { name: `Team ${tn === 2 ? 'A' : 'B'}`, score, won: score > other, players: m.stats.filter(s => s.initial_team_number === tn).sort((a, b) => b.leetify_rating - a.leetify_rating).map(s => ({
          id: s.steam64_id, name: s.name, sid64: s.steam64_id, cols: ['…', '…', s.total_kills, s.total_deaths, s.total_assists, f(s.total_damage / Math.max(s.rounds_count, 1)), f(s.total_hs_kills / Math.max(s.total_kills, 1) * 100) + '%', s.mvps, fmtLeet(s.leetify_rating)] })) };
      });
      return { title: (m.map_name || '').replace(/^de_/, ''), sub: `${date(Date.parse(m.finished_at))} · ${m.data_source}${m.has_banned_player ? ' · banned player' : ''}`, teams,
        cols: ['Premier', 'Faceit', 'K', 'D', 'A', 'ADR', 'HS', 'MVP', 'Rating'], link: { name: 'Leetify', url: `https://leetify.com/app/match-details/${m.id}` } };
    },
  },
  valorant: {
    async profile(nt) {
      const [n, t] = nt.split('#').map(encodeURIComponent), h = { Authorization: key('valorant') };
      const pu = Object.keys(S.valIds).find(k => same(S.valIds[k], nt)), mine = valAccs().some(a => same(a, nt));
      const acc = await get(`${HEN}/v1/account/${n}/${t}`, h).then(r => r.data).catch(async e => {
        // Renamed since we last saw it: move the account over to its new name and load that.
        const to = mine && e.message === 'Not found' && await valNewName(nt, true);
        if (!to) throw e;
        valRename(nt, to); setTimeout(() => route(true));
        throw new Error(`Riot ID changed to ${to}: reloading`);
      });
      if (mine && acc.puuid && S.valIds[acc.puuid] !== nt) { const old = S.valIds[acc.puuid]; S.valIds[acc.puuid] = nt; saveS(); if (old && !same(old, nt) && valAccs().some(a => same(a, old))) valRename(old, nt); }
      const reg = acc.region || S.valRegion;
      const [mmr, ms, hist] = await Promise.all([get(`${HEN}/v2/mmr/${reg}/${n}/${t}`, h).catch(() => ({})), get(`${HEN}/v3/matches/${reg}/${n}/${t}?size=10&mode=competitive`, h), get(`${HEN}/v1/mmr-history/${reg}/${n}/${t}`, h).catch(() => ({}))]);
      // Deathmatch-style modes have one "round", which wrecks ACS/ADR/win rate: keep round-based matches, topping up from all modes if competitive is thin.
      const roundBased = g => g?.metadata?.rounds_played > 1 && g.teams?.red && g.players?.all_players; // HenrikDev sometimes sends half-empty matches (metadata: null)
      ms.data = (ms.data || []).filter(roundBased);
      if (ms.data.length < 5) {
        const all = await get(`${HEN}/v3/matches/${reg}/${n}/${t}?size=10`, h).catch(() => ({ data: [] })), seen = new Set(ms.data.map(g => g.metadata.matchid));
        ms.data = [...ms.data, ...(all.data || []).filter(g => roundBased(g) && !seen.has(g.metadata.matchid))].sort((a, b) => b.metadata.game_start - a.metadata.game_start);
      }
      const me = nt.toLowerCase(), names = {}, rrBy = Object.fromEntries((hist.data || []).filter(x => x.match_id).map(x => [x.match_id, x.mmr_change_to_last_game]));
      const matches = (ms.data || []).map(g => {
        cset('valmatch:' + g.metadata.matchid, g, false); vmKeep(g.metadata.matchid);
        const p = g.players.all_players.find(p => `${p.name}#${p.tag}`.toLowerCase() === me) || { stats: {} }, team = g.teams?.[p.team?.toLowerCase()] || {}, r = g.metadata.rounds_played || 1;
        g.players.all_players.forEach(x => { if (x.puuid !== p.puuid && x.team === p.team) names[`${x.name}#${x.tag}`] = (names[`${x.name}#${x.tag}`] || 0) + 1; });
        return { id: g.metadata.matchid, t: g.metadata.game_start * 1000, res: team.has_won ? 'W' : team.has_won === false ? (team.rounds_won === team.rounds_lost ? 'T' : 'L') : 'T', title: `${g.metadata.map} · ${p.character}`,
          sub: g.metadata.mode, k: p.stats.kills, d: p.stats.deaths, a: p.stats.assists, score: `${team.rounds_won ?? '?'}:${team.rounds_lost ?? '?'}`, acs: p.stats.score / r, stat: f(p.stats.score / r),
          adr: p.damage_made / r, rr: rrBy[g.metadata.matchid], shots: [p.stats.headshots, p.stats.bodyshots, p.stats.legshots], card: p.assets?.card?.small, pl: g.players.all_players.filter(x => x.puuid !== p.puuid).map(x => [x.puuid, x.team === p.team ? 1 : 0]), deep: (({ rounds, ...d }) => d)(valDeep(g, p.puuid) || {}), wep: weapons(g, p.puuid) };
      });
      const c = mmr.data?.current_data || {}, sh = [0, 1, 2].map(i => sum(matches, m => m.shots[i]));
      const elo = (hist.data || []).map(x => x.elo).reverse();
      return {
        name: `${acc.name}#${acc.tag}`, avatar: acc.card?.small || matches[0]?.card, banner: acc.card?.wide, rank: c.currenttierpatched || 'Unranked', rankSub: c.ranking_in_tier != null ? `${c.ranking_in_tier} RR · level ${acc.account_level}` : `level ${acc.account_level}`,
        tiles: [['Rank', c.currenttierpatched || 'Unranked', '', c.ranking_in_tier != null ? c.ranking_in_tier + ' RR' : '', rankImg(c.currenttierpatched)], ['Peak', mmr.data?.highest_rank?.patched_tier || '—', '', await peakWhen(mmr.data?.highest_rank?.season) || 'all time', rankImg(mmr.data?.highest_rank?.patched_tier)],
          ['K/D', kd(sum(matches, m => m.k), sum(matches, m => m.d)), '', `last ${matches.length}`], ['ACS', f(sum(matches, m => m.acs) / Math.max(matches.length, 1)), '', `last ${matches.length}`],
          ['ADR', f(sum(matches, m => m.adr) / Math.max(matches.length, 1)), '', `last ${matches.length}`], ['HS', f(sh[0] / Math.max(sh[0] + sh[1] + sh[2], 1) * 100), '%', 'of hits'],
          ['Win rate', f(matches.filter(m => m.res === 'W').length / Math.max(matches.length, 1) * 100), '%', `last ${matches.length}`], ['Last game', c.mmr_change_to_last_game != null ? (c.mmr_change_to_last_game > 0 ? '+' : '') + c.mmr_change_to_last_game : '—', c.mmr_change_to_last_game != null ? 'RR' : '', 'rank change']].map(t => matches.length || !['K/D', 'ACS', 'ADR', 'HS', 'Win rate'].includes(t[0]) ? t : [t[0], '—', '', 'no recent matches']), // no fake 0.00
        series: [...(elo.length > 1 ? [{ label: 'Rank rating', dg: 0, pts: (hist.data || []).map(x => ({ v: x.elo, res: x.mmr_change_to_last_game > 0 ? 'W' : 'L', title: `${x.currenttierpatched} ${x.ranking_in_tier} RR`, t: x.date_raw * 1000 })).reverse() }] : []),
          ...sers('valorant', matches)],
        skills: matches.length && { hits: sh, bars: [['ACS', sum(matches, m => m.acs) / matches.length, '', 0, 400], ['ADR', sum(matches, m => m.adr) / matches.length, '', 0, 250],
          ['Kills per match', sum(matches, m => m.k) / matches.length, '', 0, 30, 1], ['KDA', (sum(matches, m => m.k) + sum(matches, m => m.a)) / Math.max(sum(matches, m => m.d), 1), '', 0, 4, 2],
          ['Assists per match', sum(matches, m => m.a) / matches.length, '', 0, 12, 1], ['Deaths per match', sum(matches, m => m.d) / matches.length, '', 25, 8, 1]] },
        matches, rr: (hist.data || []).map(x => ({ t: x.date_raw * 1000, d: x.mmr_change_to_last_game })), rrIn: c.ranking_in_tier, peak: mmr.data?.highest_rank?.patched_tier,
        acts: Object.entries(mmr.data?.by_season || {}).filter(([, v]) => v?.number_of_games && !v.error).map(([s, v]) => ({ s, n: v.number_of_games, w: v.wins, r: v.final_rank_patched })).reverse(),
        mates: Object.entries(names).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ id, name: id, n })),
      };
    },
    async match(id) {
      const g = cget('valmatch:' + id)?.data || (await get(`${HEN}/v2/match/${id}`, { Authorization: key('valorant') })).data;
      if (!g?.metadata || !g.players?.all_players) throw new Error('HenrikDev has no details for this match yet. Try again later.');
      const r = g.metadata.rounds_played || 1;
      // Premade groups: party ids shared by 2+ players get a number.
      const pc = {}; g.players.all_players.forEach(p => (pc[p.party_id] = (pc[p.party_id] || 0) + 1));
      const parties = Object.keys(pc).filter(k => pc[k] > 1);
      const teams = ['red', 'blue'].filter(t => g.teams?.[t]).map(t => ({ name: t === 'red' ? 'Attackers start' : 'Defenders start', score: g.teams[t].rounds_won, won: g.teams[t].has_won,
        players: g.players.all_players.filter(p => p.team.toLowerCase() === t).sort((a, b) => b.stats.score - a.stats.score).map(p => { const dp = valDeep(g, p.puuid) || {}; return {
          id: `${p.name}#${p.tag}`, name: `${p.name}#${p.tag}`, sub: `${p.character} · lvl ${p.level}`, icon: p.assets?.agent?.small, puuid: p.puuid, party: parties.indexOf(p.party_id) + 1,
          cols: [{ t: p.currenttier_patched || '—', h: rankCell(p.currenttier_patched) }, '…', p.stats.kills, p.stats.deaths, p.stats.assists, f(p.stats.score / r), f(p.damage_made / r), f(p.stats.headshots / Math.max(p.stats.headshots + p.stats.bodyshots + p.stats.legshots, 1) * 100) + '%',
            dp.n ? f(dp.kast / dp.n * 100) + '%' : '—', dp.fb ?? '—'] }; }) }));
      // Round view from your side; for other people's matches, from the top scorer's.
      const who = g.players.all_players.find(p => `${p.name}#${p.tag}`.toLowerCase() === S.valName.toLowerCase()) || [...g.players.all_players].sort((a, b) => b.stats.score - a.stats.score)[0], dp = valDeep(g, who.puuid);
      return { title: g.metadata.map, sub: `${date(g.metadata.game_start * 1000)} · ${g.metadata.mode} · ${g.metadata.cluster || ''}`, teams, cols: ['Rank', 'Peak', 'K', 'D', 'A', 'ACS', 'ADR', 'HS', 'KAST', 'FK'], region: g.metadata.region,
        rounds: dp && { who: `${who.name}#${who.tag}`, list: dp.rounds, tiles: valDeepTiles([dp]).slice(0, 4) },
        link: { name: 'tracker.gg', url: `https://tracker.gg/valorant/match/${id}` } };
    },
  },
  deadlock: {
    async profile(raw) {
      const id = id3(raw);
      // Stored history lags for accounts not friends with deadlock-api's bot: after a game, refetch from Steam once (1 per hour per IP).
      if (!/^\d+$/.test(id)) throw new Error('Deadlock: Steam ID not recognised. Use your Steam64 ID (7656119…), account ID, or steamcommunity.com/profiles/… link in settings.');
      const canForce = () => Date.now() - (+localStorage.atDlForce || 0) > 36e5, refetch = () => (localStorage.atDlForce = Date.now(), dlForce = false, get(`${DLA}/players/${id}/match-history?force_refetch=true`));
      const histGet = () => (dlForce && canForce() ? refetch().catch(() => get(`${DLA}/players/${id}/match-history`)) : get(`${DLA}/players/${id}/match-history`))
        .then(h => h.length || !canForce() ? h : refetch().catch(() => h)); // nothing stored yet: ask deadlock-api to pull it from Steam
      const [hist, prof, rank, hm] = await Promise.all([histGet(), get(`${DLA}/players/steam?account_ids=${id}`).catch(() => []), get(`${DLA}/players/${id}/rank`).catch(() => null), heroMap()]);
      if (!hist.length) throw new Error(`Deadlock: no matches found for account ${id}${prof[0]?.personaname ? ` (${prof[0].personaname})` : ''}. deadlock-api only has matches it has collected, and pulling from Steam is limited to once an hour. Check the Steam ID, then try again after your next match.`);
      const p = prof[0] || {};
      const every = hist.map(x => ({ id: x.match_id, t: x.start_time * 1000, res: x.player_team === x.match_result ? 'W' : 'L', title: hm[x.hero_id] || 'Hero ' + x.hero_id, sub: `${Math.round(x.match_duration_s / 60)} min${x.game_mode === 4 ? ' · Street Brawl' : ''}`, mode: x.game_mode,
        k: x.player_kills, d: x.player_deaths, a: x.player_assists, score: (x.net_worth / 1000).toFixed(1) + 'k', stat: f(x.net_worth / (x.match_duration_s / 60)), spm: x.net_worth / (x.match_duration_s / 60), hero: x.hero_id,
        lh: x.last_hits, den: x.denies, lvl: x.hero_level, min: x.match_duration_s / 60 })), all = every.slice(0, 30);
      if (raw === S.dlId) saveOlder('deadlock', every);
      const matches = all.filter(x => x.mode !== 4); // Street Brawl: fixed souls and short games, would skew every average
      const heroCount = {}; matches.forEach(x => (heroCount[x.title] = (heroCount[x.title] || 0) + 1));
      const main = Object.entries(heroCount).sort((a, b) => b[1] - a[1])[0];
      return {
        name: p.personaname || 'Player ' + id, avatar: p.avatarmedium, rank: main ? main[0] : '—', rankSub: `${hist.length} matches tracked`, badge: rank?.badge || 0,
        tiles: [['K/D', kd(sum(matches, x => x.k), sum(matches, x => x.d)), '', `last ${matches.length}`], ['KDA', f((sum(matches, x => x.k) + sum(matches, x => x.a)) / Math.max(sum(matches, x => x.d), 1), 2), '', `last ${matches.length}`],
          ['Win rate', f(matches.filter(x => x.res === 'W').length / Math.max(matches.length, 1) * 100), '%', `last ${matches.length}`], ['Souls/min', f(sum(matches, x => x.spm) / Math.max(matches.length, 1)), '', 'average'],
          ['Main', main ? main[0] : '—', '', main ? `${main[1]} of last ${matches.length}` : ''], ['Badge', rank?.rank ? `${rank.rank}.${rank.subrank}` : '—', '', 'ranked']],
        series: sers('deadlock', matches),
        skills: matches.length && { bars: [['Souls per minute', sum(matches, x => x.spm) / matches.length, '', 0, 2000], ['Last hits per minute', sum(matches, x => x.lh / x.min) / matches.length, '', 0, 12, 1],
          ['Denies per match', sum(matches, x => x.den) / matches.length, '', 0, 30, 1], ['Hero level', sum(matches, x => x.lvl) / matches.length, '', 0, 36, 1],
          ['Kills per match', sum(matches, x => x.k) / matches.length, '', 0, 20, 1], ['Assists per match', sum(matches, x => x.a) / matches.length, '', 0, 30, 1],
          ['Deaths per match', sum(matches, x => x.d) / matches.length, '', 15, 2, 1], ['Match length', sum(matches, x => x.min) / matches.length, 'min', 60, 20]] },
        matches: all, mates: [],
      };
    },
    async match(id) {
      const [md, hm, im] = await Promise.all([get(`${DLA}/matches/${id}/metadata`), heroMap(), itemMap()]);
      const mi = md.match_info || md, ids = mi.players.map(p => p.account_id).filter(Boolean); // 0 = private profile
      const [steam, party] = await Promise.all([get(`${DLA}/players/steam?account_ids=${ids.join(',')}`).catch(() => []), dlParties(ids, `min_match_id=${id}&max_match_id=${id}`)]);
      const names = Object.fromEntries(steam.map(p => [p.account_id, p.personaname]));
      const min = mi.duration_s / 60;
      const teams = [0, 1].map(t => ({ name: `Team ${t + 1}`, won: mi.winning_team === t, score: (sum(mi.players.filter(p => p.team === t), p => p.net_worth) / 1000).toFixed(0) + 'k',
        players: mi.players.filter(p => p.team === t).sort((a, b) => b.net_worth - a.net_worth).map(p => ({ id: String(p.account_id), name: names[p.account_id] || (p.account_id ? 'Player ' + p.account_id : 'Private profile'), sub: hm[p.hero_id] || 'Hero ' + p.hero_id, party: party[p.account_id],
          cols: [p.kills, p.deaths, p.assists, (p.net_worth / 1000).toFixed(1) + 'k', f(p.net_worth / min), p.last_hits, p.level, kfmt(p.stats?.at(-1)?.player_damage), kfmt(p.stats?.at(-1)?.player_healing)] })) }));
      const nm = p => names[p.account_id] || hm[p.hero_id] || 'Player ' + p.account_id, mine = myId('deadlock') && id3(myId('deadlock'));
      const who = mi.players.find(p => String(p.account_id) === mine) || [...mi.players].sort((a, b) => b.net_worth - a.net_worth)[0];
      return { title: `Match ${id}`, sub: `${date(mi.start_time * 1000)} · ${Math.round(min)} min${mi.game_mode === 4 ? ' · Street Brawl' : ''}`, teams, cols: ['K', 'D', 'A', 'Souls', 'SPM', 'LH', 'Lvl', 'Dmg', 'Heal'],
        souls: { dur: mi.duration_s, lines: mi.players.map(p => ({ n: [nm(p), hm[p.hero_id]].filter(Boolean).join(' · '), t: p.team, me: p === who, pts: [[0, 0], ...(p.stats || []).map(s => [s.time_stamp_s, s.net_worth])] })) },
        build: { brawl: mi.game_mode === 4, who: [nm(who), hm[who.hero_id]].filter(Boolean).join(' · '), hero: who.hero_id, known: Object.keys(im).length > 0, items: (who.items || []).filter(i => im[i.item_id]).map(i => [i.game_time_s, im[i.item_id].n, i.sold_time_s, im[i.item_id].s, i.item_id]) },
        link: { name: 'Statlocker', url: `https://statlocker.gg/match/${id}` }, replay: { game: 'deadlock', id } };
    },
  },
};

// ---------- rendering pieces
const view = () => $('#view');
function head(title, crumbs = [], accent = 'var(--blue)') {
  // Section icon beside the title, in the page's accent colour (same icons as the sidebar).
  const ic = { '': 'grid', live: 'pulse', cs2: 'target', valorant: 'val', shop: 'bag', deadlock: 'hex', players: 'person', p: 'person', compare: 'compare', replays: 'film', tools: 'wrench', achievements: 'star', settings: 'gear' }[location.hash.split('/')[1] || ''];
  $('#title').innerHTML = (ic ? `<span class="tile">${icon(ic)}</span>` : '') + esc(title);
  $('#crumb').innerHTML = crumbs.map(([t, h]) => h ? `<a href="${h}">${esc(t)}</a>` : esc(t)).join(' <span class="dim">›</span> ');
  document.documentElement.style.setProperty('--accent', accent);
  document.title = title + ' · All Tracker';
}
const readouts = (all, key) => {
  const hid = (key && S.hideTiles[key]) || [], tiles = editMode ? all : all.filter(t => !hid.includes(t[0]));
  return `<div class="readouts" style="--n:${tiles.length % 4 === 0 || tiles.length > 6 ? 4 : tiles.length % 3 === 0 ? 3 : Math.min(tiles.length, 4)}">${tiles.map(([k, v, u, s, img]) => `<div class="ro${hid.includes(k) ? ' off' : ''}">${editMode && key ? `<button class="ib tile-t" data-act="tile-toggle" data-key="${esc(key)}" data-k="${esc(k)}" title="${hid.includes(k) ? 'Show' : 'Hide'} tile" aria-label="${hid.includes(k) ? 'Show' : 'Hide'} ${esc(k)}">${icon(hid.includes(k) ? 'eyeoff' : 'eye')}</button>` : ''}<div class="k">${esc(k)}</div><div><div class="v">${img || ''}${esc(v)}${u ? `<small>${esc(u)}</small>` : ''}</div><div class="s">${s ? esc(s) : '&nbsp;'}</div></div></div>`).join('')}</div>`; // empty sub keeps values in line
};
// ---------- customisable layout: per-page section order + hidden sections, edited in place.
let editMode = false;
const lay = key => ((S.layouts[key] ??= { order: [], hidden: [] }));
function blocks(key, list) { // list: [[id, label, html]]; empty html = section not available
  const L = lay(key), at = id => { const i = L.order.indexOf(id); return i < 0 ? 100 + list.findIndex(b => b[0] === id) : i; };
  let si = 0; const items = list.filter(b => b[2]).sort((a, b) => at(a[0]) - at(b[0])).map(([id, label, html]) => {
    const off = L.hidden.includes(id); if (off && !editMode) return '';
    return `<section class="blk${off ? ' off' : ''}" style="--i:${si++}" data-blk="${id}"${editMode ? ' draggable="true"' : ''}>${editMode ? `<div class="blk-bar"><span class="grip" title="Drag to move">${icon('grip')}</span><b>${esc(label)}</b><span class="grow"></span>${ib('up', 'blk-up', 'Move up')}${ib('down', 'blk-down', 'Move down')}<button class="btn" data-act="blk-hide">${icon(off ? 'eye' : 'eyeoff')} ${off ? 'Show' : 'Hide'}</button></div>` : ''}${html}</section>`;
  }).join('');
  return `${editMode ? `<div class="edit-bar">${icon('sliders')}<span class="grow">Customising: drag sections or use the arrows, hide what you don't need, tap the eye on a stat tile to hide it.</span><button class="btn" data-act="lay-reset" data-key="${key}">Reset</button><button class="btn pri" data-act="lay-edit">Done</button></div>` : ''}<div class="blks" data-lay="${key}">${items}</div>`;
}
const saveOrder = el => { const box = el.closest('.blks'); lay(box.dataset.lay).order = [...box.children].map(x => x.dataset.blk); saveS(); };
let dragEl = null;
document.addEventListener('dragstart', e => { dragEl = e.target.closest?.('.blk[draggable]'); if (dragEl) { dragEl.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', e => {
  const t = e.target.closest?.('.blk'); if (!dragEl || !t || t === dragEl || t.parentNode !== dragEl.parentNode) return;
  e.preventDefault(); const r = t.getBoundingClientRect(); t.parentNode.insertBefore(dragEl, e.clientY > r.top + r.height / 2 ? t.nextSibling : t);
});
document.addEventListener('dragend', () => { if (dragEl) { dragEl.classList.remove('drag'); saveOrder(dragEl); dragEl = null; } });
const formStrip = ms => ms.length ? `<div class="form" title="Oldest to newest">${ms.slice(0, 20).reverse().map(m => `<i class="${m.res}"></i>`).join("")}</div>` : `<div class="dim" style="font-size:12px;padding:8px 0">No matches yet</div>`;
// Per-match metric series, oldest first. Points with missing data are dropped.
const ser = (ms, label, fn, dg = 0) => ({ label, dg, pts: ms.map(m => ({ v: fn(m), res: m.res, title: m.title, t: m.t })).filter(x => Number.isFinite(x.v)).reverse() });
// Interactive performance chart: metric tabs, area line, W/L dots, hover readout. Dots are HTML so they stay round on a stretched SVG.
function chart(series = []) {
  series = series.filter(x => x.pts.length > 1);
  if (!series.length) return '<div class="dim" style="font-size:12px;padding:18px 0">Not enough matches yet</div>';
  return `<div class="pc"><div class="row-flex" style="justify-content:space-between;margin-bottom:10px"><div class="seg pc-tabs">${series.map((x, i) => `<button data-i="${i}" class="${i ? '' : 'on'}">${esc(x.label)}</button>`).join('')}</div><div class="pc-sum mono"></div></div><div class="pc-plot"></div></div>`;
}
function wireChart(series = []) {
  const el = view().querySelector('.pc'); if (!el) return;
  series = series.filter(x => x.pts.length > 1);
  const draw = i => {
    const { pts, dg } = series[i], vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.12 || 1, y0 = lo - pad, y1 = hi + pad;
    const X = j => (j / (pts.length - 1)) * 100, Y = v => 100 - ((v - y0) / (y1 - y0)) * 100, avg = vs.reduce((a, b) => a + b, 0) / vs.length;
    const d = pts.map((p, j) => `${j ? 'L' : 'M'}${X(j).toFixed(2)} ${Y(p.v).toFixed(2)}`).join('');
    const last = vs.at(-1), half = Math.floor(vs.length / 2), delta = vs.slice(half).reduce((a, b) => a + b, 0) / (vs.length - half) - vs.slice(0, half).reduce((a, b) => a + b, 0) / Math.max(half, 1);
    el.querySelector('.pc-sum').innerHTML = `avg <b>${avg.toFixed(dg)}</b> · best <b>${hi.toFixed(dg)}</b> · <span class="${delta >= 0 ? 'w' : 'l'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(dg)}</span> <span class="dim">recent vs earlier</span>`;
    el.querySelector('.pc-plot').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="pcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <line class="avg" x1="0" x2="100" y1="${Y(avg)}" y2="${Y(avg)}" vector-effect="non-scaling-stroke"/><path d="${d}L100 100L0 100Z" fill="url(#pcg)"/><path class="ln" d="${d}" vector-effect="non-scaling-stroke"/></svg>
      <span class="pc-y" style="top:0">${hi.toFixed(dg)}</span><span class="pc-y" style="bottom:0">${lo.toFixed(dg)}</span>
      ${pts.map((p, j) => `<i class="pc-dot ${p.res}" style="left:${X(j)}%;top:${Y(p.v)}%" data-j="${j}"></i>`).join('')}<div class="pc-tip" hidden></div><div class="pc-cur" hidden></div>`;
    const plot = el.querySelector('.pc-plot'), tip = plot.querySelector('.pc-tip'), cur = plot.querySelector('.pc-cur');
    plot.onmousemove = e => {
      const r = plot.getBoundingClientRect(), j = Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)), p = pts[Math.max(0, Math.min(pts.length - 1, j))];
      plot.querySelectorAll('.pc-dot.on').forEach(x => x.classList.remove('on')); plot.querySelector(`[data-j="${pts.indexOf(p)}"]`)?.classList.add('on');
      cur.hidden = tip.hidden = false; cur.style.left = X(pts.indexOf(p)) + '%';
      tip.innerHTML = `<b>${p.v.toFixed(dg)}</b> <span class="${p.res === 'W' ? 'w' : p.res === 'L' ? 'l' : 'dim'}">${p.res}</span><br><span class="dim">${esc(p.title || '')} · ${ago(p.t)}</span>`;
      tip.style.left = Math.min(Math.max(X(pts.indexOf(p)), 12), 88) + '%';
    };
    plot.onmouseleave = () => { cur.hidden = tip.hidden = true; plot.querySelectorAll('.pc-dot.on').forEach(x => x.classList.remove('on')); };
  };
  el.querySelector('.pc-tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('.pc-tabs button').forEach(x => x.classList.toggle('on', x === b)); draw(+b.dataset.i); };
  draw(0);
}
// Skills panel: Apple-style rings (CS2), hit-zone body (Valorant), gauge bars (all).
function skillsPanel(sk) {
  if (!sk) return '';
  const ring = (v, i) => { const r = 54 - i * 14, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(v ?? 0, 100)) / 100; return `<circle r="${r}" class="trk" style="--rc:var(--ring${i})" stroke-width="11"/><circle r="${r}" class="arc" style="--rc:var(--ring${i});--c:${c.toFixed(1)};--o:${(c * (1 - pct)).toFixed(1)}" stroke-width="11" stroke-dasharray="${c.toFixed(1)}"/>`; };
  const vis = sk.rings ? `<div class="rings"><svg viewBox="-64 -64 128 128">${sk.rings.map(([, v], i) => ring(v, i)).join('')}</svg>
      <div class="ring-l">${sk.rings.map(([l, v], i) => `<div><span style="color:var(--ring${i})">${esc(l)}</span><b>${f(v)}</b></div>`).join('')}</div></div>
      <div class="side">${sk.side.map(([l, v]) => `<div><span class="dim">${esc(l)}</span><b class="${String(v).startsWith('-') ? 'l' : 'w'}">${esc(v)}</b></div>`).join('')}</div>`
    : sk.hits ? (() => { const t = Math.max(sk.hits[0] + sk.hits[1] + sk.hits[2], 1), pc = sk.hits.map(x => x / t * 100), op = v => (0.18 + (v / 100) * 0.82).toFixed(2);
      return `<div class="body"><svg viewBox="0 0 100 170"><circle cx="50" cy="20" r="15" style="opacity:${op(pc[0] * 2.2)}"/><rect x="28" y="40" width="44" height="62" rx="12" style="opacity:${op(pc[1])}"/><rect x="31" y="106" width="16" height="58" rx="8" style="opacity:${op(pc[2] * 4)}"/><rect x="53" y="106" width="16" height="58" rx="8" style="opacity:${op(pc[2] * 4)}"/></svg>
        <div class="ring-l">${['Head', 'Body', 'Legs'].map((l, i) => `<div><span class="dim">${l}</span><b>${pc[i].toFixed(1)}%</b></div>`).join('')}<div class="hint">${t.toLocaleString()} hits, last matches</div></div></div>`; })() : '';
  const bars = sk.bars.filter(b => Number.isFinite(b[1])).map(([l, v, u, worst, best, dg = 0]) => { const fr = Math.max(0, Math.min((v - worst) / (best - worst), 1));
    return `<div class="sb"><div class="row-flex" style="justify-content:space-between"><span>${esc(l)}</span><b class="mono">${u === '$' ? '$' + v.toFixed(0) : v.toFixed(dg) + (u ? `<small>${u}</small>` : '')}</b></div><div class="sb-t"><i style="width:${(fr * 100).toFixed(1)}%;background:${fr >= 0.6 ? 'var(--win)' : fr >= 0.35 ? 'var(--orange)' : 'var(--loss)'}"></i></div></div>`; }).join('');
  return `<div class="sec"><span class="label">Skills</span><span class="dim" style="font-size:12px">bar colour: green strong · orange average · red needs work</span></div>
    <div class="skills${vis ? '' : ' novis'}">${vis ? `<div class="panel pad vis">${vis}</div>` : ''}<div class="panel pad sbs">${bars}</div></div>`;
}
// Win rate, streaks and recent W/L under the form strip.
function formStats(ms) {
  if (!ms.length) return '';
  const run = r => { let best = 0, n = 0; for (const m of ms) { n = m.res === r ? n + 1 : 0; best = Math.max(best, n); } return best; };
  const cur = ms.findIndex(m => m.res !== ms[0].res), cn = cur < 0 ? ms.length : cur, w = ms.filter(m => m.res === 'W').length, l = ms.filter(m => m.res === 'L').length;
  const last5 = ms.slice(0, 5).filter(m => m.res === 'W').length;
  return `<div class="fs"><div class="fs-big"><b>${Math.round(w / Math.max(w + l, 1) * 100)}<small>%</small></b><span class="dim">win rate · last ${ms.length} · ${w}W ${l}L</span></div>
    <div class="side"><div><span class="dim">Current</span><b class="${ms[0].res === 'W' ? 'w' : 'l'}">${cn}${ms[0].res}</b></div><div><span class="dim">Last 5</span><b>${last5}-${Math.min(ms.length, 5) - last5}</b></div>
      <div><span class="dim">Best win run</span><b class="w">${run('W')}</b></div><div><span class="dim">Worst loss run</span><b class="l">${run('L')}</b></div></div></div>`;
}
// Count numbers up on first paint of a page.
let countTok = -1;
function countUp() {
  if (countTok === tok) return; countTok = tok;
  view().querySelectorAll('.ro .v').forEach(el => {
    const n = el.firstChild; if (!n || n.nodeType !== 3) return;
    const m = n.textContent.match(/^([+-]?)([\d,]+)(?:\.(\d+))?$/); if (!m) return;
    const end = +(m[2].replace(/,/g, '') + (m[3] ? '.' + m[3] : '')), dg = m[3]?.length || 0, comma = m[2].includes(','), t0 = performance.now();
    const step = t => { const k = Math.min((t - t0) / 650, 1), v = end * (1 - Math.pow(1 - k, 3)); n.textContent = m[1] + (comma ? Math.round(v).toLocaleString() : v.toFixed(dg)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
// Valorant: RR change instead of mode (always competitive) plus HS%. Deadlock: lobby badge, filled in by dlMatchExtras. K/D/A coloured by K/D.
// Filter bar for the full match list: map / agent / hero (parts of the title), result, time. Filters the rows in place.
function matchFilter(g, ms) {
  if (ms.length < 5) return '';
  const parts = [...new Set(ms.flatMap(m => (m.title || '').split(' · ')))].filter(Boolean).sort();
  const sel = (k, opts) => `<select class="in" data-mf="${k}" aria-label="${{ ttl: 'Map, agent or hero', res: 'Result', days: 'Period' }[k]}">${opts.map(([v, t]) => `<option value="${esc(v)}"${ml[k] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  return `<div class="row-flex mf" style="margin-bottom:10px">${sel('ttl', [['', g === 'deadlock' ? 'All heroes' : g === 'valorant' ? 'All maps & agents' : 'All maps'], ...parts.map(p => [p, p])])}
    ${sel('res', [['', 'Wins and losses'], ['W', 'Wins'], ['L', 'Losses']])}${sel('days', [['', 'All time'], ['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days']])}<span class="dim mono mf-n" style="font-size:12px"></span></div>`;
}
// Matches tab: every match known, 50 rows at a time. Filters run on the data, so they also find matches further down. Survives a background refresh.
const ML_N = 50;
let ml = { ttl: '', res: '', days: '' };
function matchList(g, ms, me) {
  const k = g + ':' + (me ? myId(g) : ms[0]?.id); ml = ml.k === k ? { ...ml, ms } : { k, g, ms, me, n: ML_N, ttl: '', res: '', days: '' };
  return `${matchFilter(g, ms)}<div id="mlist">${mlRows()}</div>${g === 'valorant' && me ? '<div class="row-flex" style="margin-top:12px"><button class="btn" data-act="ml-old">Load older matches</button><span class="hint">Gets every competitive match HenrikDev has saved for you.</span></div>' : ''}`;
}
const mlOn = () => { const since = ml.days === '1' ? sessionStart() : Date.now() - ml.days * 864e5;
  return ml.ms.filter(m => (!ml.ttl || (m.title || '').split(' · ').includes(ml.ttl)) && (!ml.res || m.res === ml.res) && (!ml.days || m.t >= since)); };
function mlRows() {
  const on = mlOn();
  return (on.length || !ml.ms.length ? matchTable(ml.g, on.slice(0, ml.n), statLabel[ml.g], on) : '<div class="panel empty">No match fits these filters</div>')
    + (on.length > ml.n ? `<div class="row-flex" style="justify-content:center;margin-top:12px"><button class="btn" data-act="ml-more">Show ${Math.min(ML_N, on.length - ml.n)} more</button><span class="dim">${ml.n} of ${on.length}</span></div>` : '');
}
const wl = ms => { const n = r => ms.filter(m => m.res === r).length; return [n('W'), n('L')]; };
function mlPaint() {
  const el = $('#mlist'); if (!el) return;
  el.innerHTML = mlRows(); mlCount(); if (ml.g === 'deadlock' && lastProf?.g === 'deadlock') dlMatchExtras(id3(ml.me ? myId('deadlock') : decodeURIComponent(location.hash.split('/')[3])), lastProf.d.matches, ml.me);
}
const mlCount = () => { const el = $('.mf-n'); if (!el) return; const on = mlOn(), [W, L] = wl(on), k = on.filter(m => m.k != null);
  el.textContent = `${on.length} match${on.length === 1 ? '' : 'es'} · ${W}W ${L}L${W + L ? ` · ${Math.round(W / (W + L) * 100)}%` : ''}${k.length ? ` · ${kd(sum(k, m => m.k), sum(k, m => m.d))} K/D` : ''}`; };
// HenrikDev's stored matches (official schema: meta, stats, teams) in this app's row format. Round and weapon details aren't in there.
const storedRow = (x, rr = {}) => {
  const s = x.stats, side = s.team?.toLowerCase(), us = x.teams?.[side], them = x.teams?.[side === 'red' ? 'blue' : 'red'], r = us + them;
  if (!(r > 1)) return null; // no rounds: deathmatch or a half-saved match
  return { id: x.meta.id, t: Date.parse(x.meta.started_at), res: us > them ? 'W' : us < them ? 'L' : 'T', title: `${x.meta.map?.name} · ${s.character?.name}`, sub: x.meta.mode, k: s.kills, d: s.deaths, a: s.assists,
    score: `${us}:${them}`, acs: s.score / r, stat: f(s.score / r), adr: s.damage?.made / r, rr: rr[x.meta.id], shots: [s.shots?.head || 0, s.shots?.body || 0, s.shots?.leg || 0] };
};
// Pages are saved as they arrive, so an error or a closed page loses nothing. Matches already saved stay as they are (they hold more), only a missing RR is filled in.
// shortcut: 20 pages of 100, raise when someone has more than 2,000 stored matches.
async function valOlder(b) {
  const acc = S.valName, [n, t] = acc.split('#').map(encodeURIComponent), h = { Authorization: key('valorant') }, n0 = hist('valorant', acc).length;
  b.disabled = true;
  try {
    const reg = await get(`${HEN}/v1/account/${n}/${t}`, h).then(r => r.data?.region || S.valRegion);
    const rr = await get(`${HEN}/v1/stored-mmr-history/${reg}/${n}/${t}`, h).then(r => Object.fromEntries((r.data || []).map(x => [x.match_id, x.last_mmr_change])), () => ({}));
    saveHist('valorant', hist('valorant', acc).filter(m => m.rr == null && rr[m.id] != null).map(m => ({ ...m, rr: rr[m.id] })), acc);
    for (let page = 1, left = 1; left > 0 && page <= 20; page++) {
      const r = await get(`${HEN}/v1/stored-matches/${reg}/${n}/${t}?mode=competitive&size=100&page=${page}`, h);
      saveOlder('valorant', (r.data || []).map(x => storedRow(x, rr)).filter(Boolean), acc);
      left = r.data?.length ? r.results?.after ?? 0 : 0; b.textContent = left ? `Loading… ${left} left` : 'Done';
    }
    const k = hist('valorant', acc).length - n0; toast(k ? `Added ${k} older match${k === 1 ? '' : 'es'}` : 'No older matches: you already have everything HenrikDev saved');
  } catch (e) { const k = hist('valorant', acc).length - n0; toast(`${errText(e)}${k ? ` (${k} older matches were added)` : ''}. Press the button again to continue.`, { bad: true, ms: 8000 }); }
  b.disabled = false; b.textContent = 'Load older matches';
  if (S.valName === acc && /^#\/valorant$/.test(location.hash)) route(true, true);
}
// Settings search: a section whose title or text matches shows whole; otherwise only its matching rows.
document.addEventListener('input', e => {
  if (e.target.id !== 'setQ') return;
  $('.set-wrap')?.classList.toggle('searching', !!e.target.value.trim());
  const q = e.target.value.trim().toLowerCase(), has = el => el.textContent.toLowerCase().includes(q) || [...el.querySelectorAll('input[placeholder],option')].some(i => (i.placeholder || i.textContent).toLowerCase().includes(q));
  view().querySelectorAll('.set').forEach(st => {
    const head = has(st.firstElementChild), rows = [...st.querySelectorAll('.fields > .field, .fields > label.field, .fields > div.field')];
    rows.forEach(r => (r.hidden = !!q && !head && !has(r)));
    st.hidden = !!q && !head && !rows.some(r => !r.hidden) && !has(st);
  });
});
document.addEventListener('change', e => { const k = e.target.dataset?.mf; if (!k) return; ml[k] = e.target.value; ml.n = ML_N; mlPaint(); });
// `all`: group the rows by day, with each day's result counted over all of its matches, also those not shown yet.
function matchTable(g, ms, statLabel, all) {
  if (!ms.length) return '<div class="panel empty">No matches yet</div>';
  const v = g === 'valorant', dl = g === 'deadlock', hs = m => m.shots ? Math.round(m.shots[0] / Math.max(m.shots[0] + m.shots[1] + m.shots[2], 1) * 100) + '%' : '—';
  const mid = v && ms.some(m => m.rr != null) ? ['RR', m => m.rr == null ? `<span class="dim"><span class="hide-s">${esc(m.sub)}</span></span>` : `<b class="${m.rr > 0 ? 'w' : m.rr < 0 ? 'l' : ''}">${m.rr > 0 ? '+' : ''}${m.rr}</b>`] : [dl ? 'Length' : 'Mode', m => esc(m.sub)];
  const rrc = mid[0] === 'RR' ? ' hide-s' : ''; // phones: RR instead of ACS
  const days = {}; for (const m of all || []) (days[playDay(m.t)] ??= []).push(m);
  let last; const dayRow = m => { const k = all && playDay(m.t); if (!k || k === last) return ''; last = k;
    const [W, L] = wl(days[k]), rr = days[k].filter(x => x.rr != null), n = sum(rr, x => x.rr), lb = k === playDay(Date.now()) ? 'Today' : k === playDay(daysBack(Date.now(), 1)) ? 'Yesterday' : new Date(k + 'T12:00').toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', ...(k.slice(0, 4) === playDay(Date.now()).slice(0, 4) ? {} : { year: 'numeric' }) });
    return `<tr class="day"><td colspan="9"><b>${lb}</b><span class="w">${W}W</span> <span class="l">${L}L</span>${rr.length ? `<span class="${n > 0 ? 'w' : n < 0 ? 'l' : 'dim'}">${n > 0 ? '+' : ''}${n} RR</span>` : ''}</td></tr>`; };
  return `<div class="panel tbl-wrap"><table class="tbl"><thead><tr><th></th><th>Match</th><th class="${rrc ? 'r' : 'hide-s'}">${mid[0]}</th>${dl ? '<th class="r hide-s">Lobby</th>' : ''}<th class="r">Score</th><th class="r">K / D / A</th><th class="r${rrc}">${statLabel}</th>${v ? '<th class="r hide-s">HS</th>' : ''}<th class="r hide-s">When</th></tr></thead><tbody>
    ${ms.map(m => `${dayRow(m)}<tr class="click" data-mid="${esc(m.id)}" data-res="${m.res}" data-t="${m.t}" data-ttl="${esc(m.title)}" data-k="${m.k ?? ''}" data-d="${m.d ?? ''}" data-href="#/${g}/match/${encodeURIComponent(m.id)}"><td class="res"><i class="${m.res}"></i></td><td class="main">${esc(m.title)}</td><td class="mut ${rrc ? 'r mono' : 'hide-s'}">${mid[1](m)}</td>${dl ? '<td class="r mono dim hide-s" data-c="lobby">…</td>' : ''}
      <td class="r mono">${esc(m.score)}</td><td class="r mono ${m.k == null ? '' : m.k / Math.max(m.d, 1) >= 1 ? 'kdw' : 'kdl'}" title="${m.k == null ? '' : kd(m.k, m.d) + ' K/D'}">${m.k ?? '—'} / ${m.d ?? '—'} / ${m.a ?? '—'}</td><td class="r mono${rrc}">${esc(m.stat)}</td>${v ? `<td class="r mono hide-s">${hs(m)}</td>` : ''}<td class="r dim hide-s">${ago(m.t)}</td></tr>`).join('')}</tbody></table></div>`;
}
const statLabel = { cs2: 'Rating', valorant: 'ACS', deadlock: 'SPM' };

// ---------- pages
function setupNeeded(g) {
  return `<div class="panel empty" style="--c:${GAMES[g].c}"><span class="tile tile-lg">${icon(GAMES[g].ic)}</span><div class="empty-t">${GAMES[g].name} account not set up</div><div class="hint" style="margin-top:6px">${{ cs2: 'Needs your Steam64 ID and a free Leetify API key.', valorant: 'Needs your Riot ID (name#tag) and a free HenrikDev API key.', deadlock: 'Needs your Steam ID. No key required.' }[g]}</div><a class="btn pri" href="#/settings">Open settings</a></div>`;
}

// ---------- friends: starred players, shown on Overview and Players with their latest rank and form.
const isFriend = (g, id) => S.friends.some(f => f.g === g && f.id === id);
function friendsGrid() {
  if (!S.friends.length) return '';
  return `<div class="ov fr">${S.friends.slice(0, 12).map(({ g, id, name }) => {
    const d = cget(`prof:${g}:${id}`)?.data, l20 = d?.matches.slice(0, 20) || [];
    return `<div class="gcard" style="--c:${GAMES[g].c}" data-href="#/p/${g}/${encodeURIComponent(id)}" title="Open ${esc(name)}"><div class="top"><span class="label" style="color:${GAMES[g].c}">${GAMES[g].name}</span>
      <span class="row-flex" style="gap:6px">${myId(g) ? `<button class="ib" data-act="compare" data-g="${g}" data-id="${esc(id)}" title="Compare with me" aria-label="Compare with me">${icon('compare')}</button>` : ''}<button class="ib star on" data-act="friend" data-g="${g}" data-id="${esc(id)}" data-name="${esc(name)}" title="Remove friend" aria-label="Remove friend">${icon('star')}</button></span></div>
      <div><div class="rank">${d ? (g === 'valorant' ? rankImg(d.rank) : '') + esc(d.rank) : '<span class="skel" style="display:block;width:60%;height:24px"></span>'}</div><div class="dim" style="font-size:12.5px">${esc(d?.name || name)}</div></div>
      ${d ? `<div class="nums"><div><span class="k">K/D</span><b>${l20.length ? kd(sum(l20, m => m.k), sum(l20, m => m.d)) : '—'}</b></div><div><span class="k">Win</span><b>${l20.length ? f(l20.filter(m => m.res === 'W').length / l20.length * 100) + '%' : '—'}</b></div><div><span class="k">Last</span><b>${l20[0] ? ago(l20[0].t) : '—'}</b></div></div>${formStrip(d.matches)}` : ''}</div>`;
  }).join('')}</div>`;
}
// Fetch friends' profiles (10 min cache) then repaint. Errors stay quiet: a friend's private profile shouldn't toast every refresh.
function loadFriends(ctx, repaint) {
  const due = S.friends.slice(0, 12).filter(x => x.g === 'deadlock' || ready(x.g));
  // One at a time: a dozen friends at once used up HenrikDev's per-minute limit before you opened anything.
  if (due.length) (async () => { for (const x of due) { if (!ctx.alive()) return; await fetchC(`prof:${x.g}:${x.id}`, () => P[x.g].profile(x.id), x.g === 'valorant' ? 3600 : 600).catch(() => {}); } ctx.alive() && repaint(); })();
}
function toggleFriend(b) {
  const { g, id, name } = b.dataset, on = isFriend(g, id);
  S.friends = on ? S.friends.filter(x => !(x.g === g && x.id === id)) : [{ g, id, name }, ...S.friends]; saveS();
  toast(on ? `Removed ${name} from friends` : `Added ${name} to friends`);
  if (b.closest('.fr')) return route(true);
  b.classList.toggle('on', !on); b.setAttribute('aria-pressed', !on); b.lastChild.textContent = on ? ' Add friend' : ' Friend';
}

// ---------- share card: PNG of the current profile, copied to the clipboard for Discord.
let lastProf = null, lastMatch = null;
// Match card for sharing: your row (or the top player's) as tiles, final score as the result line.
function matchCard(d, mine, mine3) {
  const ps = d.teams.flatMap(t => t.players.map(p => ({ ...p, t }))), who = ps.find(p => p.id.toLowerCase() === mine || p.id === mine3) || ps[0];
  if (!who) return null;
  const v = l => { const c = who.cols[d.cols.indexOf(l)]; return String(c?.t ?? c ?? '—'); }, other = d.teams.find(t => t !== who.t);
  const tiles = [['K / D / A', `${v('K')}/${v('D')}/${v('A')}`, '', ''], ...d.cols.filter(l => !['K', 'D', 'A', 'Rank', 'Peak', 'Premier', 'Faceit'].includes(l) && v(l) !== '—').slice(0, 3).map(l => [l, v(l), '', ''])];
  return { name: d.title, rankSub: `${who.name} · ${d.sub}`, tiles, matches: [], result: `${who.t.won ? 'WIN' : 'LOSS'}  ${who.t.score ?? ''}${other ? ' : ' + (other.score ?? '') : ''}`, win: who.t.won };
}
async function shareCard(src = lastProf) {
  if (!src?.d) return;
  const { g, d } = src, W = 1200, H = 630, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  const col = getComputedStyle(document.documentElement).getPropertyValue('--' + g).trim() || '#0a84ff', F = (w, px) => `${w} ${px}px -apple-system,"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif`;
  x.fillStyle = '#0b0b0d'; x.fillRect(0, 0, W, H);
  let gr = x.createRadialGradient(0, 0, 0, 0, 0, 900); gr.addColorStop(0, col + '66'); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  gr = x.createRadialGradient(W, H, 0, W, H, 700); gr.addColorStop(0, col + '26'); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  x.fillStyle = col; x.font = F(700, 26); x.fillText((src.label ?? GAMES[g].name).toUpperCase(), 64, 92);
  x.fillStyle = '#fff'; x.font = F(700, 68); x.fillText(d.name.slice(0, 26), 64, 170);
  x.fillStyle = 'rgba(235,235,245,.6)'; x.font = F(500, 28); x.fillText(String(d.rankSub || '').slice(0, 60), 64, 214);
  const hid = src.label ? [] : S.hideTiles[g] || [], tiles = d.tiles.filter(t => !hid.includes(t[0])).slice(0, 4), tw = (W - 128 - 3 * 20) / 4;
  tiles.forEach(([k, v, u, sub], i) => {
    const tx = 64 + i * (tw + 20); x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.roundRect(tx, 262, tw, 170, 22); x.fill();
    x.fillStyle = col; x.font = F(600, 22); x.fillText(k, tx + 24, 302);
    x.fillStyle = '#fff'; let px = 54; x.font = F(700, px); while (x.measureText(v + (u || '')).width > tw - 48 && px > 26) x.font = F(700, (px -= 2));
    x.fillText(v, tx + 24, 370); if (u) { const vw = x.measureText(v).width; x.fillStyle = 'rgba(235,235,245,.6)'; x.font = F(600, 24); x.fillText(u, tx + 30 + vw, 370); }
    x.fillStyle = 'rgba(235,235,245,.38)'; x.font = F(500, 20); x.fillText(String(sub || '').slice(0, 22), tx + 24, 404);
  });
  const ms = d.matches.slice(0, 20).reverse(), w = ms.filter(m => m.res === 'W').length, l = ms.filter(m => m.res === 'L').length;
  ms.forEach((m, i) => { x.fillStyle = m.res === 'W' ? '#30d158' : m.res === 'L' ? '#ff453a' : '#8e8e93'; const h = m.res === 'W' ? 54 : m.res === 'L' ? 34 : 24; x.beginPath(); x.roundRect(64 + i * 26, 540 - h, 16, h, 8); x.fill(); });
  if (ms.length) { x.fillStyle = '#fff'; x.font = F(700, 30); x.fillText(`${w}W ${l}L`, 64 + Math.max(ms.length, 1) * 26 + 18, 536); }
  else if (d.result) { x.fillStyle = d.win ? '#30d158' : '#ff453a'; x.font = F(700, 64); x.fillText(d.result, 64, 540); }
  x.fillStyle = 'rgba(235,235,245,.45)'; x.font = F(500, 22); x.textAlign = 'right'; x.fillText(`All Tracker · ${new Date().toLocaleDateString()}`, W - 64, H - 46); x.textAlign = 'left';
  if (ms.length) x.fillText('Form · last ' + ms.length, 64, 470);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), save = () => Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${d.name.replace(/[^\w#-]+/g, '_')}-${g}.png` }).click();
  const files = [new File([blob], `all-tracker-${g}.png`, { type: 'image/png' })]; // phones: the share sheet (WhatsApp, Discord, Photos…)
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files })) return navigator.share({ files }).catch(e => { if (e.name !== 'AbortError') save(); });
  // Clipboard writes can stall without focus; fall back to a file after 8 s.
  try { await Promise.race([navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]), sleep(8000).then(() => { throw new Error('timeout'); })]); toast('Stat card copied. Paste it in Discord.', { action: { label: 'Save image', fn: save } }); }
  catch { save(); toast('Stat card saved as an image'); }
}

// Per-map (and per-agent) win rate + K/D from match history, with plain-language insights.
function breakdown(g, ms) {
  if (ms.length < 3) return '';
  const groups = [[g === 'deadlock' ? 'Heroes' : 'Maps', m => m.title.split(' · ')[0]], ].map(([name, key]) => {
    const by = {};
    for (const m of ms) { const k = key(m); if (!k) continue; const r = (by[k] ??= { k, n: 0, w: 0, kills: 0, deaths: 0 }); r.n++; r.w += m.res === 'W'; r.kills += m.k || 0; r.deaths += m.d || 0; }
    return [name, Object.values(by).sort((a, b) => b.n - a.n || b.w / b.n - a.w / a.n)];
  });
  const tips = [], rated = groups[0][1].filter(r => r.n >= 3).sort((a, b) => b.w / b.n - a.w / a.n), what = g === 'deadlock' ? 'hero' : 'map', pct = r => Math.round(r.w / r.n * 100) + '%';
  if (rated.length && rated[0].w / rated[0].n >= 0.5) tips.push(['w', `Best ${what}: ${rated[0].k}, ${pct(rated[0])} wins in ${rated[0].n}`]);
  if (rated.length > 1 && rated.at(-1).w / rated.at(-1).n < 0.5) tips.push(['l', `Weakest ${what}: ${rated.at(-1).k}, ${pct(rated.at(-1))} wins in ${rated.at(-1).n}`]);
  const streak = ms.findIndex(m => m.res !== ms[0].res), sn = streak < 0 ? ms.length : streak;
  if (sn >= 3 && ms[0].res !== 'T') tips.push([ms[0].res === 'W' ? 'w' : 'l', `${sn}-${ms[0].res === 'W' ? 'win' : 'loss'} streak`]);
  return `<div class="sec"><span class="label">${groups.map(x => x[0]).join(' & ')}</span><span class="dim" style="font-size:12px">last ${ms.length} matches</span></div>
    ${tips.length ? `<div class="row-flex" style="margin-bottom:12px">${tips.map(([c, t]) => `<span class="tip ${c}">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="charts bd" style="--g:${groups.length}">${groups.map(([name, rows]) => `<div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>${{ Maps: 'Map', Agents: 'Agent', Heroes: 'Hero' }[name]}</th><th class="r">Games</th><th style="width:38%">Win rate</th><th class="r">K/D</th></tr></thead><tbody>
      ${rows.slice(0, 8).map(r => `<tr><td class="main">${esc(r.k)}</td><td class="r">${r.n}</td><td><div class="row-flex" style="gap:8px;flex-wrap:nowrap"><div class="bar grow"><i style="width:${r.w / r.n * 100}%;background:var(--${r.w / r.n >= 0.5 ? 'win' : 'loss'})"></i></div><span class="mono" style="width:36px;text-align:right">${pct(r)}</span></div></td><td class="r">${kd(r.kills, r.deaths)}</td></tr>`).join('')}
    </tbody></table></div>`).join('')}</div>`;
}

// Steam avatars, names and VAC flags (PC app only: the browser can't read steamcommunity.com). Fills [data-sid][data-k=av|name|vac].
const steamMem = {};
async function steamFill(g) {
  if (!isApp || g === 'valorant') return;
  const els = [...view().querySelectorAll('[data-sid]')], to64 = id => /^\d{17}$/.test(id) ? id : /^\d+$/.test(id) ? String(BigInt(id) + 76561197960265728n) : '';
  const ids = [...new Set(els.map(e => to64(e.dataset.sid)))].filter(i => i && !(i in steamMem));
  if (ids.length) Object.assign(steamMem, await api('/steam', ids).catch(() => ({})));
  for (const e of els) {
    const st = steamMem[to64(e.dataset.sid)]; if (!st || !e.isConnected) continue;
    if (e.dataset.k === 'av' && st.avatar) e.outerHTML = `<img class="${e.className}" src="${esc(st.avatar)}" alt="">`;
    else if (e.dataset.k === 'name' && st.name && e.textContent === e.dataset.sid) e.textContent = st.name;
    else if (e.dataset.k === 'vac' && st.vac) e.innerHTML = ' <span class="tag vac" title="VAC ban on record">VAC</span>';
  }
}

function gamePage(ctx, g, rawId, me) {
  const id = rawId && decodeURIComponent(rawId);
  head(me ? GAMES[g].name : 'Player', me ? [['Games'], [GAMES[g].name]] : [['Players', '#/players'], [GAMES[g].name]], GAMES[g].c);
  if (me && !ready(g)) return (view().innerHTML = setupNeeded(g));
  if (!me && g !== 'deadlock' && !key(g)) return (view().innerHTML = setupNeeded(g));
  view().innerHTML = `<div class="prof"><div class="av"></div><div><div class="skel" style="width:180px;height:18px"></div></div></div><div class="readouts">${'<div class="ro"><div class="skel" style="width:60%"></div></div>'.repeat(6)}</div>`;
  if (!me) remember(g, id);
  return swr(ctx, `prof:${g}:${id}`, () => P[g].profile(id), me ? S.refresh : 300, d => {
    if (me) checkNew(g, d);
    const all = me ? hist(g) : d.matches, ser0 = me && all.length > d.matches.length ? [...d.series.filter(x => !SER[g].some(([l]) => l === x.label)), ...sers(g, all.slice(0, 300))] : d.series;
    const series = g === 'cs2' ? [ser(all.filter(m => m.rank > 0).slice(0, 300), 'Premier', m => m.rank), ...ser0] : ser0;
    const tr = tracker(g, g === 'cs2' ? id : g === 'deadlock' ? id : d.name);
    const heroHtml = `
      <div class="prof hero${d.banner ? ' art' : ''}"${d.banner ? ` style="--art:url('${esc(d.banner)}')"` : ''}>${d.avatar ? `<img class="av" src="${esc(d.avatar)}" alt="">` : `<div class="av" data-sid="${esc(id)}" data-k="av"></div>`}
        <div><div class="name">${esc(d.name)}<span data-sid="${esc(id)}" data-k="vac"></span></div><div class="meta">${esc(d.rankSub)}</div></div>
        <div class="hrank">${g === 'valorant' ? rankImg(d.rank) : ''}<div><span class="dim">${g === 'deadlock' ? 'Main' : 'Rank'}</span><b>${esc(d.rank)}</b>${g === 'valorant' ? valNext(d) : ''}</div></div>
        <div class="acts">${me ? '' : `<button class="btn star${isFriend(g, id) ? ' on' : ''}" data-act="friend" data-g="${g}" data-id="${esc(id)}" data-name="${esc(d.name)}" aria-pressed="${isFriend(g, id)}">${icon('star')}<span> ${isFriend(g, id) ? 'Friend' : 'Add friend'}</span></button><button class="btn" data-act="compare" data-g="${g}" data-id="${esc(id)}">Compare with me</button>`}<button class="btn" data-act="share" title="Copy a stat card image">${icon('share')} Share</button><a class="btn" href="${esc(tr.url)}" target="_blank" rel="noopener">${icon('ext')} ${esc(tr.name)}</a></div></div>`;
    const list = [ // html as () => html: built only when its tab opens (or to see if a tab has anything)
      ['stats', 'Key stats', () => statBoard(g, d)],
      ['recent', 'Recent matches', () => d.matches.length ? `<div class="sec"><span class="label">Recent matches</span><button class="btn" data-act="gtab" data-g="${g}" data-t="matches">See all ${all.length}</button></div>${matchTable(g, d.matches.slice(0, 5), statLabel[g])}` : ''],
      ['deep', 'Round stats', () => g === 'valorant' ? roundPanel(all.filter(m => m.deep?.n).map(m => m.deep)) : ''],
      ['perf', 'Performance & form', () => `<div class="charts"><div class="panel pad"><div class="sec" style="margin:0 0 8px"><span class="label">Performance</span>${all !== d.matches ? `<span class="dim mono" style="font-size:11px">${Math.min(all.length, 300)} saved matches</span>` : ''}</div>${chart(series)}</div>
        <div class="panel pad"><div class="sec" style="margin:0 0 8px"><span class="label">Form · last ${Math.min(d.matches.length, 20)}</span><span class="mono mut" style="font-size:12px">${d.matches.slice(0, 20).filter(m => m.res === 'W').length}W ${d.matches.slice(0, 20).filter(m => m.res === 'L').length}L</span></div>${formStrip(d.matches)}${formStats(d.matches)}</div></div>`],
      ['rankplan', 'Rank goal', () => g === 'valorant' && me ? rankPlan(d) : ''],
      ['rrday', 'RR per day', () => g === 'valorant' && me ? rrDays(d.rr) : ''],
      ['premier', 'Premier rating', () => g === 'cs2' ? premierView(all) : ''],
      ['accounts', 'All accounts', () => g === 'valorant' && me && valAccs().length > 1 ? accountsView() : ''],
      ['patch', 'Patch notes', () => g === 'deadlock' && me && all.length ? ph('dlp', 'Patch notes') : ''],
      ['goals', 'Goals', () => me ? goalsView(g, d) : ''],
      ['skills', 'Skills', () => skillsPanel(d.skills)],
      ['builds', 'Usual builds', () => g === 'deadlock' && d.matches.length ? ph('dlb', 'Usual builds') : ''],
      ['records', 'All-time records', () => me ? records(g, all) : ''],
      ['activity', 'Activity', () => me ? activity(all) : ''],
      ['mappool', 'Map picks & bans', () => g !== 'deadlock' ? mapPool(all) : ''],
      ['maps', g === 'deadlock' ? 'Heroes' : 'Maps', () => breakdown(g, all)],
      ['arsenal', 'Agents', () => g === 'valorant' ? arsenal(all) : ''],
      ['weapons', 'Weapons', () => g === 'valorant' ? weaponPanel(all) : ''],
      ['clutch', 'Clutches', () => g === 'valorant' ? clutchPanel(all) : ''],
      ['pool', 'Agent pool', () => g === 'valorant' ? agentPool(all) : ''],
      ['acts', 'Acts', () => g === 'valorant' ? actsView(d.acts) : ''],
      ['tiers', 'Hero tiers', () => g === 'deadlock' ? heroTiers(all) : ''],
      ['rankcmp', 'Vs your rank', () => g === 'deadlock' && d.badge && d.matches.length ? ph('dlrc', 'Vs your rank') : ''],
      ['lanes', 'Lane matchups', () => g === 'deadlock' && d.matches.length ? ph('dll', 'Lane matchups') : ''],
      ['mastery', 'Hero mastery', () => g === 'deadlock' ? ph('dlm', 'Hero mastery') : ''],
      ['learn', 'Heroes at your rank', () => g === 'deadlock' && d.badge && d.matches.length ? ph('dlh', 'Heroes at your rank') : ''],
      ['inv', 'Inventory', () => g === 'cs2' && isApp ? '<div id="csinv"><div class="panel pad"><div class="skel" style="width:30%"></div></div></div>' : ''],
      ['matches', 'Matches', () => `<div class="sec"><span class="label">Matches</span><span class="dim mono" style="font-size:11px">tap a match for the full scoreboard<span class="hide-s"> · j/k to move</span></span></div>${matchList(g, me ? all : d.matches, me)}`],
      ['duo', 'Duo partners', () => g === 'valorant' && me ? ph('vduo', 'Duo partners') : ''],
      ['dlparty', 'Party mates', () => g === 'deadlock' && me ? ph('dlpm', 'Party mates') : ''],
      ['mates', 'Played with recently', () => d.mates?.length && !(g === 'valorant' && me) ? `<div class="sec"><span class="label">Played with recently</span></div><div class="row-flex">${d.mates.map(m => `<a class="btn" href="#/p/${g}/${encodeURIComponent(m.id)}">${icon('search')} <span data-sid="${esc(m.id)}" data-k="name">${esc(m.name)}</span> <span class="dim mono">${m.n}</span></a>`).join('')}</div>` : '']];
    // Tabs keep the page short: each tab shows its own sections (still reorderable/hideable inside the tab).
    const val = b => b && (typeof b[2] === 'function' ? (b[2] = b[2]()) : b[2]); // once per section
    const tabs = GTABS.filter(([, , ids]) => ids.some(x => val(list.find(b => b[0] === x)))), cur = tabs.find(t => t[0] === sessionStorage.getItem('atTab:' + g)) || tabs[0];
    const accs = me && g === 'valorant' ? `<div class="seg accs" aria-label="Valorant account">${valAccs().map(n => `<button class="${n === S.valName ? 'on' : ''}" data-act="valacc" data-n="${esc(n)}" title="${esc(n)}">${rankImg(cget('prof:valorant:' + n)?.data?.rank || cget('vacr:' + n.toLowerCase())?.data || '')}${esc(accLabel(n))}</button>`).join('')}<button data-act="valacc-new" title="Add an alt account">+ Add alt</button></div>${valGone.length ? `<div class="panel pad hint" style="margin-bottom:12px">${valGone.map(n => `<b>${esc(n)}</b> no longer exists on Riot. Renamed to <b>${esc(S.valName)}</b>? <button class="btn" data-act="val-merge" data-from="${esc(n)}" data-to="${esc(S.valName)}">Merge</button> <button class="btn" data-act="valacc-del" data-n="${esc(n)}">Remove</button>`).join('<br>')}</div>` : ''}` : '';
    view().innerHTML = accs + heroHtml + (d.note ? `<div class="panel pad err" role="status">${esc(d.note)} <a class="btn" style="margin-left:8px" href="${esc(TRACKERS.cs2.csstats[1](id))}" target="_blank" rel="noopener">${icon('ext')} Stats on csstats.gg</a></div>` : '') + `<div class="seg gtabs" role="tablist">${tabs.map(([t, l]) => `<button role="tab" aria-selected="${t === cur[0]}" class="${t === cur[0] ? 'on' : ''}" data-act="gtab" data-g="${g}" data-t="${t}">${l}</button>`).join('')}</div>`
      + blocks('g:' + g, list.filter(b => cur[2].includes(b[0])).map(b => [b[0], b[1], val(b)]));
    mlCount(); view().querySelector('.heat')?.scrollTo(1e5, 0); // narrow screens: start at the latest weeks
    lastProf = { g, d }; steamFill(g); wireChart(series); countUp(); if ($('#dlb')) fillAsync('dlb', dlBuilds(id3(id), d.matches)); if (g === 'deadlock') dlMatchExtras(id3(id), d.matches, !!me);
    if ($('#csinv')) csInv(id); if ($('#vduo')) fillAsync('vduo', valDuo(all));
    for (const [k, fn] of [['dlrc', () => dlRankCmp(d)], ['dll', () => dlLanes(id3(id), d.matches)], ['dlp', () => dlPatches(all)], ['dlh', () => dlLearn(d, all)], ['dlm', () => dlMastery(id3(id))], ['dlpm', () => dlParty(id3(id))]]) if ($('#' + k)) fillAsync(k, fn()); if (g === 'valorant') fillAccRanks(view());
  });
}

function matchPage(ctx, g, rawId) {
  const id = decodeURIComponent(rawId);
  head('Match', [['Games'], [GAMES[g].name, '#/' + g], ['Match']], GAMES[g].c);
  if (g !== 'deadlock' && !ready(g)) return (view().innerHTML = setupNeeded(g));
  view().innerHTML = '<div class="panel pad"><div class="skel" style="width:40%"></div></div>';
  const mine = String(myId(g) || '').toLowerCase(), mine3 = g === 'deadlock' && myId(g) ? id3(myId(g)) : '';
  return swr(ctx, `match2:${g}:${id}`, () => P[g].match(id), 86400, d => {
    head(d.title, [['Games'], [GAMES[g].name, '#/' + g], ['Match']], GAMES[g].c);
    view().innerHTML = `
      <div class="row-flex" style="margin-bottom:16px"><span class="mono mut">${esc(d.sub)}</span><span class="grow"></span>
        ${d.replay && isApp ? `<button class="btn" data-act="dl-match" data-id="${esc(d.replay.id)}">${icon('download')} Download replay</button>` : ''}
        <button class="btn" data-act="share-match" title="Copy a match card image">${icon('share')} Share</button>
        ${d.link ? `<a class="btn" href="${esc(d.link.url)}" target="_blank" rel="noopener">${icon('ext')} ${esc(d.link.name)}</a>` : ''}</div>
      ${roundsView(d.rounds)}
      ${d.teams.map(t => `<div class="sec"><span class="label">${esc(t.name)} <span class="${t.won ? 'w' : 'l'}" style="margin-left:8px">${t.won ? 'WIN' : 'LOSS'}</span></span><span class="mono" style="font-size:18px">${esc(t.score ?? '')}</span></div>
        <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Player</th>${d.cols.map(c => `<th class="r">${esc(c)}</th>`).join('')}<th></th></tr></thead><tbody>
        ${t.players.map(p => { const isMe = p.id.toLowerCase() === mine || p.id === mine3; return `<tr class="${p.id === '0' ? '' : 'click'}${isMe ? ' me' : ''}"${p.id === '0' ? '' : ` data-href="#/p/${g}/${encodeURIComponent(p.id)}" title="Look up ${esc(p.name)}"`}${p.puuid ? ` data-puuid="${esc(p.puuid)}"` : ''}${p.sid64 ? ` data-sid64="${esc(p.sid64)}"` : ''}>
          <td class="main">${p.icon ? `<img class="pav" src="${esc(p.icon)}" alt="">` : g === 'valorant' ? '' : `<span class="pav" data-sid="${esc(p.id)}" data-k="av"></span>`}${p.party ? `<span class="party p${p.party % 4}" title="Party ${p.party}">${p.party}</span>` : ''}${esc(p.name)}<span data-sid="${esc(p.id)}" data-k="vac"></span>${p.sub ? ` <span class="dim">· ${esc(p.sub)}</span>` : ''}${isMe ? ' <span class="tag">you</span>' : ''}</td>${p.cols.map((c, i) => `<td class="r mono" data-c="${esc(d.cols[i])}">${c?.h ?? esc(c)}</td>`).join('')}<td class="r dim">${icon('search').replace('<svg', '<svg width="13" height="13" style="stroke:currentColor;fill:none;stroke-width:1.6"')}</td></tr>`; }).join('')}
        </tbody></table></div>`).join('')}${soulsView(d.souls)}${buildView(d.build)}`;
    steamFill(g); if (g === 'valorant') valRanks(d.region); if (g === 'cs2') leetRanks(); if (d.build?.known && !d.build.brawl) dlTiming(d.build.hero); // Brawl buy times don't compare to normal games
    lastMatch = { g, d: matchCard(d, mine, mine3) };
  });
}

// Current (replaces rank-at-match) and peak rank per scoreboard player (one HenrikDev call each, cached 6h; 30 calls/min on a free key).
// When a peak rank was reached: act code -> start month ("e6a1" -> "Jan 2023"). Episode 10 is season V25, and so on; codes may use either number.
const actKey = s => { const [, n, a] = /(\d+)(?:-\d)?_?a(?:ct)?(\d)/i.exec(s || '') || []; return n && `${n > 20 ? n - 15 : +n}.${a}`; };
const actMap = () => fetchC('vactstart', () => get('https://valorant-api.com/v1/seasons').then(r => Object.fromEntries(r.data.map(x => [actKey(x.assetPath.split('/').pop()), Date.parse(x.startTime)]).filter(x => x[0]))), 7 * 86400).catch(() => ({}));
const peakWhen = async s => { const t = s && (await actMap())[actKey(s)]; return t ? new Date(t).toLocaleDateString('en', { month: 'short', year: 'numeric' }) : s || ''; };
async function valRanks(reg = S.valRegion, root = view()) {
  if (!key('valorant')) return;
  const pc = live.valorant?.pc && root.querySelector('.vlob'), ask = (k, fn) => pc ? Promise.resolve(cget(k)?.data) : fetchC(k, fn, 21600).catch(() => null); // lobby from the PC app: its ranks come along
  await smurfSum(root, Promise.all([...root.querySelectorAll('tr[data-puuid]')].map(async tr => {
    const m = await ask('vmmr:' + tr.dataset.puuid, () => get(`${HEN}/v2/by-puuid/mmr/${reg}/${tr.dataset.puuid}`, { Authorization: key('valorant') }).then(r => r.data));
    const c = m?.current_data || {}, set = (k, v, t) => { const td = tr.querySelector(`td[data-c="${k}"]`); if (td) { td.innerHTML = rankCell(v) + (v && td.closest('.vlob[data-state=MENUS]') && td.querySelector('img') ? `<small>${esc(v)}</small>` : ''); if (t) (td.querySelector('img') || td).title = t; } };
    const r0 = tr.querySelector('td[data-c="Rank"]'), then = r0?.querySelector('img')?.title || r0?.textContent;
    if (c.currenttierpatched) set('Rank', c.currenttierpatched, `${c.currenttierpatched} now${c.ranking_in_tier != null ? ', ' + c.ranking_in_tier + ' RR' : ''}${then && then !== '—' ? ` · ${then} at this match` : ''}`);
    const pk = m?.highest_rank, when = pk?.patched_tier && await peakWhen(pk.season);
    set('Peak', pk?.patched_tier, `${pk?.patched_tier} peak${when ? `, act from ${when}` : ''}`);
    if (when) tr.querySelector('td[data-c="Peak"]')?.insertAdjacentHTML('beforeend', `<small class="pk">${esc(when)}</small>`);
    // Live lobby only: recent K/D, then a smurf hint (low level with a high rank or K/D).
    tr.dataset.tier = tierIdx(c.currenttierpatched);
    const kdTd = tr.querySelector('td[data-c="K/D"]'); if (!kdTd) return;
    const s = await ask('vkd2:' + tr.dataset.puuid, () => get(`${HEN}/v1/by-puuid/stored-matches/${reg}/${tr.dataset.puuid}?size=10&mode=competitive`, { Authorization: key('valorant') }).then(r => (r.data || []).map(x => ({ ...x.stats, won: x.teams && x.stats?.team ? x.teams[x.stats.team.toLowerCase()] > x.teams[x.stats.team.toLowerCase() === 'red' ? 'blue' : 'red'] : null }))).then(a => ({ ag: agentForm(a), k: sum(a, x => x.kills), d: sum(a, x => x.deaths), n: a.length, hs: sum(a, x => x.shots?.head || 0), shots: sum(a, x => (x.shots?.head || 0) + (x.shots?.body || 0) + (x.shots?.leg || 0)) })));
    const kdv = s?.n ? s.k / Math.max(s.d, 1) : null; tr.dataset.kd = kdv ?? ''; tr.dataset.tier = tierIdx(c.currenttierpatched);
    if (S.vInstalock && tr.dataset.lock === 'locked' && tr.dataset.ag && !tr.dataset.me) instalockTag(tr, s?.ag?.[tr.dataset.ag]);
    if (kdv != null) { kdTd.textContent = kdv.toFixed(2); kdTd.className = `r mono ${kdv >= 1 ? 'w' : 'l'}`; kdTd.title = `last ${s.n} competitive`; }
    // Smurf check: two or more signs, or a very low level with a high rank. Signs and why go in the tag's tooltip.
    const lvl = +tr.dataset.level, tier = tierIdx(c.currenttierpatched), hs = s?.shots ? s.hs / s.shots * 100 : null;
    const why = [lvl && lvl < 60 && `level ${lvl}`, tier >= 15 && lvl && lvl < 100 && `${c.currenttierpatched} at level ${lvl}`, kdv >= 1.5 && `${kdv.toFixed(2)} K/D in last ${s.n}`,
      hs >= 30 && `${Math.round(hs)}% headshots`, s && s.n < 5 && `only ${s.n} competitive matches stored`].filter(Boolean);
    if (why.length >= 2 || (lvl && lvl < 30 && tier >= 12)) { tr.dataset.smurf = 1; tr.querySelector('td.main')?.insertAdjacentHTML('beforeend', ` <span class="tag smurf" title="${esc(why.join(' · '))}">smurf?</span>`); }
  })));
}
// Lobby summary above the table: how many possible smurfs per side.
async function smurfSum(root, done) {
  await done; lobbyExtras(root);
  const rows = [...root.querySelectorAll('tr[data-smurf]')]; root.querySelector('.smurf-sum')?.remove(); if (!rows.length) return;
  const ally = rows.filter(t => t.closest('[data-team="ally"]')).length, enemy = rows.length - ally;
  root.querySelector('.vlob')?.insertAdjacentHTML('beforebegin', `<div class="hint smurf-sum" style="margin:6px 0">Possible smurfs: ${[enemy && `${enemy} on the enemy team`, ally && `${ally} on your team`].filter(Boolean).join(', ')}. Hover the tag to see why.</div>`);
}
// CS2 scoreboard: each player's Premier rating and Faceit level from Leetify (cached 6h; private profiles stay —).
async function leetRanks(root = view()) {
  if (!key('cs2')) return;
  await Promise.all([...root.querySelectorAll('tr[data-sid64]')].map(async tr => {
    const r = await fetchC('lr:' + tr.dataset.sid64, () => get(`${LEET}/v3/profile?steam64_id=${tr.dataset.sid64}`, { Authorization: 'Bearer ' + key('cs2') }).then(p => ({ pr: p.ranks?.premier, fe: p.ranks?.faceit_elo, fl: p.ranks?.faceit })), 21600).catch(() => ({}));
    const set = (k, v, t) => { const td = tr.querySelector(`td[data-c="${k}"]`); if (td) { td.textContent = v ?? '—'; if (t) td.title = t; } };
    set('Premier', r.pr?.toLocaleString()); set('Faceit', r.fl ? 'lvl ' + r.fl : r.fe ? String(r.fe) : null, r.fe ? r.fe + ' elo' : '');
  }));
}
// Valorant rank badge from valorant-api.com, by name: tier numbers shifted when Ascendant was added (old peaks would get the wrong icon).
const rankImg = name => { const t = tierIdx(name) + 3; return t > 2 ? `<img class="rk" src="https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/${t}/smallicon.png" alt="" loading="lazy" onerror="this.remove()">` : ''; };
// Scoreboard cell: icon only, name on hover; plain text when there's no icon (unranked).
const rankCell = name => rankImg(name).replace('<img', `<img title="${esc(name)}"`) || esc(name || '—');
const END = { Eliminated: 'Elim', 'Bomb defused': 'Defuse', 'Bomb detonated': 'Spike', 'Round timer expired': 'Time' };
function roundsView(r) {
  if (!r) return '';
  return `<div class="sec"><span class="label">Rounds</span><span class="dim" style="font-size:12px">for ${esc(r.who)} · number = kills · ring = clutch</span></div>
    <div class="panel pad"><div class="rtl">${r.list.map((x, i) => `${i === 12 || (i >= 24 && i % 2 === 0) ? '<span class="rtl-gap"></span>' : ''}<div class="rd ${x.won ? 'W' : 'L'}${x.clutch ? ' cl' : ''}" title="Round ${i + 1}: ${x.won ? 'won' : 'lost'} · ${esc(x.end || '')} · ${BUY[x.b]} · ${x.k} kills${x.died ? ', died' : ', survived'}${x.clutch ? ` · 1v${x.clutch} clutch` : ''}">
      <b>${x.k || ''}</b><small>${END[x.end] || ''}</small><i>${i + 1}</i></div>`).join('')}</div></div>${readouts(r.tiles)}`;
}

const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function soulsView(s) {
  if (!s) return '';
  const max = Math.max(...s.lines.flatMap(l => l.pts.map(p => p[1])), 1), W = 600, H = 200;
  const line = l => `<polyline class="${l.me ? 'me' : ''}" style="stroke:var(--${l.t ? 'teal' : 'orange'})" points="${l.pts.map(([t, v]) => `${(t / s.dur * W).toFixed(1)},${(H - v / max * H).toFixed(1)}`).join(' ')}"><title>${esc(l.n)}: ${(l.pts.at(-1)[1] / 1000).toFixed(1)}k</title></polyline>`;
  return `<div class="sec"><span class="label">Souls over time</span><span class="dim" style="font-size:12px"><b style="color:var(--orange)">Team 1</b> · <b style="color:var(--teal)">Team 2</b> · thick line = ${esc(s.lines.find(l => l.me)?.n || '')} · hover a line</span></div>
    <div class="panel pad"><svg class="souls" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${[...s.lines.filter(l => !l.me), ...s.lines.filter(l => l.me)].map(line).join('')}</svg>
    <div class="row-flex mono dim" style="justify-content:space-between;font-size:11px"><span>0:00</span><span>peak ${(max / 1000).toFixed(1)}k</span><span>${mmss(s.dur)}</span></div></div>`;
}
function buildView(b) {
  if (!b) return '';
  return `<div class="sec"><span class="label">Item build</span><span class="dim" style="font-size:12px">${esc(b.who)} · in buy order</span></div>
    <div class="panel pad">${b.known ? `<div class="build">${b.items.map(([t, n, sold, slot, id]) => `<span class="it ${slot || ''}${sold ? ' sold' : ''}" data-id="${id}" data-t="${t}" title="${sold ? 'sold at ' + mmss(sold) : 'kept'}"><i class="mono">${mmss(t)}</i>${esc(n)}</span>`).join('') || '<span class="dim">No items</span>'}</div><div id="dlt" class="dim" style="font-size:12px;margin-top:10px"></div>` : '<span class="dim">Item names unavailable (assets.deadlock-api.com not reachable)</span>'}</div>`;
}

// Items bought in at least 30% of your games on each of your top heroes, in average buy order (deadlock-api analytics; lags a few hours).
async function dlBuilds(id, ms) {
  const cnt = {}; ms.forEach(m => (cnt[m.hero] ??= { h: m.hero, n: m.title, c: 0 }).c++);
  const top = Object.values(cnt).sort((a, b) => b.c - a.c).slice(0, 3), im = await itemMap();
  if (!Object.keys(im).length) return;
  const rows = await Promise.all(top.map(t => fetchC(`dlb:${id}:${t.h}`, () => get(`${DLA}/analytics/item-stats?account_id=${id}&hero_id=${t.h}`), 3600).catch(() => [])));
  // Top players (badge 100+) on the same heroes, last 30 days: their core items, marked when you buy them too.
  const since = Math.floor(Date.now() / 1e3) - 30 * 86400, pro = await Promise.all(top.map(t => fetchC(`dlbp:${t.h}`, () => get(`${DLA}/analytics/item-stats?hero_id=${t.h}&min_average_badge=100&min_unix_timestamp=${since}`), 86400).catch(() => [])));
  const html = top.map((t, i) => { const games = Math.max(...rows[i].map(r => r.matches), 1), its = rows[i].filter(r => im[r.item_id] && r.matches / games >= 0.3).sort((a, b) => a.avg_buy_time_s - b.avg_buy_time_s);
    const pg = Math.max(...pro[i].map(r => r.matches), 1), mine = new Set(its.map(r => r.item_id)), core = pro[i].filter(r => im[r.item_id] && r.matches / pg >= 0.3).sort((a, b) => a.avg_buy_time_s - b.avg_buy_time_s);
    const have = core.filter(r => mine.has(r.item_id)).length;
    return its.length ? `<details class="panel pad"><summary class="row-flex" style="justify-content:space-between;margin-bottom:10px"><b>${esc(t.n)}</b><span class="dim mono" style="font-size:12px">${games} games</span></summary><div class="build">${its.map(r => `<span class="it ${im[r.item_id].s || ''}" title="bought in ${Math.round(r.matches / games * 100)}% of games · ${Math.round(r.wins / r.matches * 100)}% win rate with it"><i class="mono">${mmss(r.avg_buy_time_s)}</i>${esc(im[r.item_id].n)}</span>`).join('')}</div>
      ${core.length ? `<div class="row-flex" style="justify-content:space-between;margin:14px 0 8px"><span class="dim" style="font-size:12px">Top players' core items</span><span class="dim mono" style="font-size:12px">you buy ${have} of ${core.length}</span></div><div class="build">${core.map(r => `<span class="it ${im[r.item_id].s || ''}${mine.has(r.item_id) ? ' have' : ' miss'}" title="top players buy it in ${Math.round(r.matches / pg * 100)}% of games · ${Math.round(r.wins / r.matches * 100)}% win rate${mine.has(r.item_id) ? ' · you buy it too' : ' · you usually skip it'}"><i class="mono">${mmss(r.avg_buy_time_s)}</i>${esc(im[r.item_id].n)}</span>`).join('')}</div>` : ''}</details>` : ''; }).join('');
  const el = $('#dlb'); if (el && html) setTimeout(() => el.querySelector('details')?.setAttribute('open', '')), el.innerHTML = `<div class="sec"><span class="label">Usual builds</span><span class="dim" style="font-size:12px">items in 30%+ of your games per hero · vs top players · average buy time</span></div><div class="builds">${html}</div>`;
}

// ---------- match history: the APIs only return recent matches, so every match of yours we see is kept locally (per game, newest first).
const HK = (g, acc = S.valName) => 'atHist:' + g + (g === 'valorant' && acc ? ':' + acc.toLowerCase() : ''); // one history per Valorant account
if (S.valName && localStorage.getItem('atHist:valorant')) { localStorage.setItem(HK('valorant'), localStorage.getItem('atHist:valorant')); localStorage.removeItem('atHist:valorant'); }
// Parsed once per saved version: parsing the whole history on every draw got slower the longer the app was used.
const histC = {};
const hist = (g, acc) => { const k = HK(g, acc), raw = localStorage.getItem(k) || '{}', c = histC[k]; if (c?.raw === raw) return c.ms.slice();
  try { const ms = Object.values(JSON.parse(raw)).sort((a, b) => b.t - a.t); histC[k] = { raw, ms }; return ms.slice(); } catch { return []; } };
function saveHist(g, ms, acc) {
  const h = Object.fromEntries(hist(g, acc).map(m => [m.id, m])); let n = 0;
  for (const m of ms) if (m.k != null && JSON.stringify(h[m.id]) !== JSON.stringify(m)) { h[m.id] = m; n++; } // new, or richer data than saved
  if (!n) return;
  // Round/weapon details only for the newest 300: older matches keep the stats, teammates (met before) and score.
  Object.values(h).sort((a, b) => b.t - a.t).slice(300).forEach(m => { delete m.deep; delete m.wep; delete m.card; });
  lsSet(HK(g, acc), JSON.stringify(h), 'match history');
}
// Adds matches that aren't saved yet and leaves saved ones alone.
const saveOlder = (g, ms, acc) => { const has = new Set(hist(g, acc).map(m => String(m.id))); saveHist(g, ms.filter(m => !has.has(String(m.id))), acc); };
const STAT = { cs2: ['Rating', m => m.raw * 100, 2], valorant: ['ACS', m => m.acs, 0], deadlock: ['Souls/min', m => m.spm, 0] };
function records(g, all) {
  if (all.length < 2) return '';
  const [label, fn, dg] = STAT[g], best = (fx, ms = all) => ms.filter(m => Number.isFinite(fx(m))).reduce((a, m) => (fx(m) > fx(a) ? m : a), ms.find(m => Number.isFinite(fx(m))) || all[0]);
  const at = m => `${m.title} · ${new Date(m.t).toLocaleDateString()}`, w = all.filter(m => m.res === 'W').length, l = all.filter(m => m.res === 'L').length;
  let run = 0, top = 0; for (const m of [...all].reverse()) { run = m.res === 'W' ? run + 1 : 0; top = Math.max(top, run); }
  const bs = best(fn), bk = best(m => m.k), bkd = best(m => m.k / Math.max(m.d, 1));
  const tot = [['Matches', all.length, 'since ' + new Date(all.at(-1).t).toLocaleDateString()], ['K/D', kd(sum(all, m => m.k), sum(all, m => m.d)), sum(all, m => m.k).toLocaleString() + ' kills'],
    ['Win rate', f(w / Math.max(w + l, 1) * 100) + '%', `${w}W ${l}L`], ['Avg ' + label, f(sum(all, fn) / all.filter(m => Number.isFinite(fn(m))).length, dg), 'per match']];
  const cur = all.findIndex(m => m.res !== 'W'), days = [...new Set(all.map(m => dayKey(m.t)))].map(s => +new Date(s)), D = 864e5;
  let dRun = 1, dTop = 1; for (let i = 1; i < days.length; i++) { dRun = Math.round((days[i - 1] - days[i]) / D) === 1 ? dRun + 1 : 1; dTop = Math.max(dTop, dRun); }
  let dNow = 0; if (days.length && Math.round((+new Date(new Date().toDateString()) - days[0]) / D) <= 1) for (dNow = 1; dNow < days.length && Math.round((days[dNow - 1] - days[dNow]) / D) === 1;) dNow++; // round: DST days are 23/25 h
  const recs = [['Best ' + label, f(fn(bs), dg), bs], ['Most kills', bk.k, bk], ['Best K/D', kd(bkd.k, bkd.d), bkd], ['Longest win streak', top + ' wins', null],
    ['Current win streak', (cur < 0 ? all.length : cur) + ' wins', null, 'from your last match'], ['Days in a row', dNow + (dNow === 1 ? ' day' : ' days'), null, `best ${dTop} days`], ['Goals reached', S.goals.filter(x => x.g === g && x.done).length, null, `of ${S.goals.filter(x => x.g === g).length} set`]];
  return `<div class="sec"><span class="label">All-time</span><span class="dim" style="font-size:12px">saved on this PC from every match the app has seen</span></div>
    <div class="rec"><div class="panel pad tot">${tot.map(([k, v, s]) => `<div><span class="dim">${esc(k)}</span><b>${esc(v)}</b><small class="dim">${esc(s)}</small></div>`).join('')}</div>
    <div class="panel recs">${recs.map(([k, v, m, sub]) => `<div class="${m ? 'click' : ''}"${m ? ` data-href="#/${g}/match/${encodeURIComponent(m.id)}"` : ''}>${icon('star')}<span>${esc(k)}</span><b class="mono">${esc(v)}</b><small class="dim">${m ? esc(at(m)) : esc(sub || 'saved matches')}</small></div>`).join('')}</div></div>`;
}
// Activity: year heatmap (colour = won/lost most that day, strength = games) + win rate by weekday and time of day.
const dayKey = t => new Date(t).toDateString();
const daysBack = (t, i) => { const d = new Date(t); d.setDate(d.getDate() - i); return +d; }; // same clock time i days earlier: 24 h steps skip or repeat a day around DST
function bucket(ms, fn, labels) {
  const b = labels.map(l => ({ l, n: 0, w: 0 }));
  for (const m of ms) { const r = b[fn(new Date(m.t))]; r.n++; r.w += m.res === 'W'; }
  const top = b.filter(r => r.n >= 3).reduce((a, r) => (!a || r.w / r.n > a.w / a.n ? r : a), null);
  return { top, html: b.map(r => `<div class="sb${r === top ? ' best' : ''}"><div class="row-flex" style="justify-content:space-between"><span>${r.l}</span><b class="mono">${r.n ? Math.round(r.w / r.n * 100) + '%' : '—'}<small> · ${r.n} games</small></b></div><div class="sb-t"><i style="width:${r.n ? (r.w / r.n * 100).toFixed(1) : 0}%;background:${r.n && r.w * 2 >= r.n ? 'var(--win)' : 'var(--loss)'}"></i></div></div>`).join('') };
}
function activity(all) {
  if (all.length < 5) return '';
  const day = {};
  for (const m of all) { const r = (day[dayKey(m.t)] ??= { n: 0, w: 0 }); r.n++; r.w += m.res === 'W'; }
  const max = Math.max(...Object.values(day).map(r => r.n)), end = new Date(), d = new Date(end);
  d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 7 * 52 - d.getDay()); // start on a Sunday, 53 columns
  let cells = '', played = 0; const fd = fmtD({ weekday: 'short', month: 'short', day: 'numeric' });
  for (; d <= end; d.setDate(d.getDate() + 1)) {
    const r = day[d.toDateString()], t = fd.format(d);
    if (r) played++;
    cells += r ? `<i style="--c:${r.w * 2 >= r.n ? 'var(--win)' : 'var(--loss)'};--o:${Math.round(30 + 70 * r.n / max)}%" title="${t}: ${r.n} game${r.n > 1 ? 's' : ''}, ${r.w}W ${r.n - r.w}L"></i>` : `<i title="${t}"></i>`;
  }
  const wd = bucket(all, x => (x.getDay() + 6) % 7, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']), tod = bucket(all, x => x.getHours() / 6 | 0, ['Night (0–6)', 'Morning (6–12)', 'Afternoon (12–18)', 'Evening (18–24)']);
  // Best and worst 2-hour window (5+ games each) by win rate.
  const hrs = [...Array(12)].map((_, i) => ({ h: i * 2, n: 0, w: 0 })); for (const m of all) { const x = hrs[new Date(m.t).getHours() >> 1]; x.n++; x.w += m.res === 'W'; }
  const ok = hrs.filter(x => x.n >= 5).sort((a, b) => b.w / b.n - a.w / a.n), hh = x => `${String(x.h).padStart(2, '0')}–${String((x.h + 2) % 24).padStart(2, '0')}`;
  const win2 = ok.length >= 2 ? ` Best window <b>${hh(ok[0])}</b> (${Math.round(ok[0].w / ok[0].n * 100)}% in ${ok[0].n}), worst <b>${hh(ok.at(-1))}</b> (${Math.round(ok.at(-1).w / ok.at(-1).n * 100)}% in ${ok.at(-1).n}).` : '';
  const best = wd.top && tod.top ? `You win most on <b>${wd.top.l}s</b> and in the <b>${tod.top.l.split(' ')[0].toLowerCase()}</b>.${win2}` : 'Play a few more games to find your best time.';
  return `<div class="sec"><span class="label">Activity</span><span class="dim" style="font-size:12px">${played} days played in the last year</span></div>
    <div class="panel pad"><div class="heat">${cells}</div><div class="heat-k dim"><span><i style="--c:var(--win);--o:100%"></i> won most</span><span><i style="--c:var(--loss);--o:100%"></i> lost most</span><span>stronger = more games</span></div></div>
    <div class="sec"><span class="label">Best time to play</span><span class="mut" style="font-size:13px">${best}</span></div>
    <div class="charts bd" style="--g:2"><div class="panel pad sbs one">${wd.html}</div><div class="panel pad sbs one">${tod.html}</div></div>`;
}
// Week recap: last 7 days vs the 7 before, per game, from saved history.
function weekRecap() {
  const now = Date.now(), wk = 7 * 864e5, dl = (a, b, dg, u = '') => b == null || a == null ? '' : `<span class="delta ${a >= b ? 'w' : 'l'}">${a >= b ? '▲' : '▼'} ${Math.abs(a - b).toFixed(dg)}${u}</span>`;
  const st = ms => ms.length ? { n: ms.length, wr: ms.filter(m => m.res === 'W').length / ms.length * 100, kd: sum(ms, m => m.k) / Math.max(sum(ms, m => m.d), 1) } : null;
  const rows = Object.keys(GAMES).filter(ready).map(g => {
    const h = hist(g), wm = h.filter(m => m.t > now - wk), a = st(wm), b = st(h.filter(m => m.t <= now - wk && m.t > now - 2 * wk));
    const best = wm.filter(m => m.res === 'W').sort((x, y) => (y.k - y.d) - (x.k - x.d))[0], pt = playWeek(g, now);
    return a || b ? `<tr class="click" data-href="#/${g}"><td><span class="tag gtag" style="--c:${GAMES[g].c}">${GAMES[g].name}</span></td><td class="mono r">${pt ? hm(pt) : '—'}</td><td class="mono r">${a?.n ?? 0} <small class="dim">/ ${b?.n ?? 0}</small></td><td class="mono r">${a ? f(a.wr) + '%' : '—'} ${dl(a?.wr, b?.wr, 0, '%')}</td><td class="mono r">${a ? f(a.kd, 2) : '—'} ${dl(a?.kd, b?.kd, 2)}</td><td class="dim hide-s">${best ? `${esc(best.title)} · ${best.k}/${best.d}/${best.a ?? 0}` : ''}</td></tr>` : '';
  }).join('');
  return rows ? `<div class="sec"><span class="label">This week</span><span class="dim" style="font-size:12px">last 7 days vs the 7 before</span><button class="btn" data-act="share-week">${icon('share')} Share</button></div><div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Game</th><th class="r">Played</th><th class="r">Matches</th><th class="r">Win rate</th><th class="r">K/D</th><th class="hide-s">Best win</th></tr></thead><tbody>${rows}</tbody></table></div>` : '';
}
// The last 7 days as a share picture: all games together, in the colour of the most played one.
function weekCard() {
  const now = Date.now(), by = Object.keys(GAMES).filter(ready).map(g => [g, hist(g).filter(m => m.t > now - 7 * 864e5)]).sort((a, b) => b[1].length - a[1].length), ms = by.flatMap(x => x[1]).sort((a, b) => b.t - a.t);
  if (!ms.length) return toast('No matches in the last 7 days');
  const [W, L] = wl(ms), rr = ms.filter(m => m.rr != null), n = sum(rr, m => m.rr), D = t => new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short' }), best = [...ms].sort((a, b) => (b.k - b.d) - (a.k - a.d))[0];
  return shareCard({ g: by[0][0], label: 'This week', d: { name: 'My week', rankSub: `${D(now - 7 * 864e5)} – ${D(now)} · ${by.filter(x => x[1].length).map(x => GAMES[x[0]].name).join(', ')}`, matches: ms,
    tiles: [['Matches', ms.length, '', `${W}W ${L}L`], ['Win rate', f(W / Math.max(W + L, 1) * 100), '%', ''], ['K/D', kd(sum(ms, m => m.k), sum(ms, m => m.d)), '', ''], rr.length ? ['RR', (n > 0 ? '+' : '') + n, '', 'Valorant'] : ['Best game', `${best.k}/${best.d}/${best.a ?? 0}`, '', best.title]] } });
}
// Play seconds for a game in the 7 days before `end`.
const playWeek = (g, end) => { const P = playGet(); return [...Array(7)].reduce((a, _, i) => a + (P[playDay(daysBack(end, i))]?.[g] || 0), 0); };
// Monday (first start of a new week): toast last week's totals once.
function mondayRecap() {
  const d = new Date(), mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7).toLocaleDateString('sv');
  if (S.recapWeek === mon) return;
  const first = !S.recapWeek; S.recapWeek = mon; saveS(); if (first) return; // no recap on the very first run
  const end = new Date(mon + 'T00:00').getTime(), ms = Object.keys(GAMES).filter(ready).flatMap(g => hist(g).filter(m => m.t < end && m.t >= daysBack(end, 7)));
  const play = Object.keys(GAMES).reduce((a, g) => a + playWeek(g, end - 1), 0);
  if (!ms.length && !play) return;
  const w = ms.filter(m => m.res === 'W').length;
  toast(`Last week: ${ms.length} match${ms.length === 1 ? '' : 'es'}, ${w}W ${ms.filter(m => m.res === 'L').length}L${play ? ' · ' + hm(play) + ' played' : ''}`, { ms: 20000, action: { label: 'See recap', fn: () => go('#/') } });
}
// CS2 Premier: current, peak and 30-day change from saved matches (Premier games carry the rating after the match).
function premierView(all) {
  const ms = all.filter(m => m.rank > 0); if (ms.length < 2) return '';
  const cur = ms[0].rank, peak = Math.max(...ms.map(m => m.rank)), old = ms.find(m => m.t < Date.now() - 30 * 864e5) || ms.at(-1), ch = cur - old.rank;
  return `<div class="sec"><span class="label">Premier rating</span><span class="dim" style="font-size:12px">${ms.length} Premier matches saved</span></div>` + readouts([['Now', cur.toLocaleString(), '', `${cur - ms[1].rank >= 0 ? '+' : ''}${(cur - ms[1].rank).toLocaleString()} last match`], ['Peak', peak.toLocaleString(), '', cur === peak ? 'you are at your peak' : (peak - cur).toLocaleString() + ' below'],
    ['30 days', (ch > 0 ? '+' : '') + ch.toLocaleString(), '', 'since ' + date(old.t)]]) + `<div class="panel pad" style="margin-top:12px">${spark(ms.slice(0, 60).map(m => m.rank).reverse())}</div>`;
}
// Valorant agents (with round stats) and kills by weapon.
function arsenal(ms) {
  if (ms.length < 2) return '';
  const by = {};
  for (const m of ms) { const a = m.title.split(' · ')[1]; if (!a) continue; const r = (by[a] ??= { a, n: 0, w: 0, k: 0, d: 0, acs: 0, kast: 0, rn: 0, fb: 0, fd: 0 }); r.n++; r.w += m.res === 'W'; r.k += m.k; r.d += m.d; r.acs += m.acs; if (m.deep?.n) { r.kast += m.deep.kast; r.rn += m.deep.n; r.fb += m.deep.fb; r.fd += m.deep.fd || 0; } }
  return `<div class="sec"><span class="label">Agents</span><span class="dim" style="font-size:12px">${ms.length} matches</span></div><div class="charts bd" style="--g:1">
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Agent</th><th class="r">G</th><th class="r">Win</th><th class="r">K/D</th><th class="r">ACS</th><th class="r">KAST</th><th class="r" title="first bloods per game">FB</th><th class="r" title="first deaths per game">FD</th><th class="r" title="first bloods / (first bloods + first deaths)">Opening</th></tr></thead><tbody>
      ${Object.values(by).sort((a, b) => b.n - a.n).slice(0, 10).map(r => `<tr><td class="main">${esc(r.a)}</td><td class="r">${r.n}</td><td class="r ${r.w / r.n >= 0.5 ? 'w' : 'l'}">${Math.round(r.w / r.n * 100)}%</td><td class="r">${kd(r.k, r.d)}</td><td class="r">${f(r.acs / r.n)}</td><td class="r">${r.rn ? f(r.kast / r.rn * 100) + '%' : '—'}</td><td class="r">${r.rn ? f(r.fb / r.n, 1) : '—'}</td><td class="r">${r.rn ? f(r.fd / r.n, 1) : '—'}</td><td class="r ${r.fb >= r.fd ? 'w' : 'l'}">${r.fb + r.fd ? Math.round(r.fb / (r.fb + r.fd) * 100) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div>
</div>`;
}
// Kills per weapon: total, share, matches it got a kill in, kills per such match; plus the Vandal vs Phantom call.
function weaponPanel(ms) {
  const by = {}; let tk = 0;
  for (const m of ms) for (const [w, n] of Object.entries(m.wep || {})) if (n > 0) { const x = (by[w] ??= { w, k: 0, g: 0, win: 0 }); x.k += n; x.g++; x.win += m.res === 'W'; tk += n; }
  const rows = Object.values(by).sort((a, b) => b.k - a.k); if (!rows.length) return '';
  const v = by.Vandal, p = by.Phantom, rifle = v?.g >= 3 && p?.g >= 3 ? (v.k / v.g > p.k / p.g ? v : p) : null;
  return `<div class="sec"><span class="label">Weapons</span><span class="dim" style="font-size:12px">${tk} kills · ${ms.filter(m => m.wep).length} matches${rifle ? ` · best rifle: <b>${rifle.w}</b> (${f(rifle.k / rifle.g, 1)} kills a match)` : ''}</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Weapon</th><th class="r">Kills</th><th style="width:30%">Share</th><th class="r" title="matches with a kill using it">Matches</th><th class="r">Kills / match</th><th class="r" title="win rate in those matches">Win</th></tr></thead><tbody>
      ${rows.slice(0, 12).map(x => `<tr><td class="main">${esc(x.w)}</td><td class="r mono">${x.k}</td><td><div class="bar"><i style="width:${(x.k / rows[0].k * 100).toFixed(1)}%"></i></div></td><td class="r">${x.g}</td><td class="r mono">${f(x.k / x.g, 1)}</td><td class="r ${x.win * 2 >= x.g ? 'w' : 'l'}">${Math.round(x.win / x.g * 100)}%</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- Valorant: all accounts (#1/#2), RR per day, agent pool, acts
const accStats = n => { const h = hist('valorant', n), w = h.filter(m => m.res === 'W').length; return { h, n: h.length, w, l: h.filter(m => m.res === 'L').length, k: sum(h, m => m.k), d: sum(h, m => m.d) }; };
function accountsView() {
  const rows = valAccs().map(n => [n, accStats(n)]), T = rows.reduce((a, [, s]) => ({ n: a.n + s.n, w: a.w + s.w, l: a.l + s.l, k: a.k + s.k, d: a.d + s.d }), { n: 0, w: 0, l: 0, k: 0, d: 0 });
  const tr = (name, s, extra = '') => `<td class="mono r">${s.n}</td><td class="mono r">${s.n ? f(s.w / Math.max(s.w + s.l, 1) * 100) + '%' : '—'}</td><td class="mono r">${s.n ? kd(s.k, s.d) : '—'}</td>${extra}`;
  return `<div class="sec"><span class="label">All accounts</span><span class="dim" style="font-size:12px">saved matches on this PC · click to switch</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Account</th><th class="r">Rank</th><th class="r">Matches</th><th class="r">Win rate</th><th class="r">K/D</th></tr></thead><tbody>
    ${rows.map(([n, s]) => `<tr class="click${n === S.valName ? ' me' : ''}" data-act="valacc" data-n="${esc(n)}"><td class="main">${esc(n)}${n === S.valName ? ' <span class="tag">active</span>' : ''}</td><td class="r"><span data-vacc="${esc(n)}"><b>…</b></span></td>${tr(n, s)}</tr>`).join('')}
    <tr class="sumrow"><td class="main"><b>All accounts</b></td><td></td>${tr('', T)}</tr></tbody></table></div>`;
}
// Rank per account: the active one from its cached profile, others from HenrikDev (account for region, then MMR; cached 6h).
async function fillAccRanks(root) {
  await Promise.all([...root.querySelectorAll('[data-vacc]')].map(async el => {
    const n = el.dataset.vacc, [a, t] = n.split('#').map(encodeURIComponent), h = { Authorization: key('valorant') };
    const r = cget('prof:valorant:' + n)?.data?.rank || await fetchC('vacr:' + n.toLowerCase(), async () => {
      const reg = (await get(`${HEN}/v1/account/${a}/${t}`, h)).data?.region || S.valRegion;
      return (await get(`${HEN}/v2/mmr/${reg}/${a}/${t}`, h)).data?.current_data?.currenttierpatched || 'Unranked';
    }, 21600).catch(() => '—');
    const b = el.querySelector('b'); if (b && el.isConnected) b.innerHTML = rankImg(r) + esc(r);
  }));
}
// Under the rank: peak, and RR left to the next rank (Immortal and up have no fixed steps).
const valNext = d => { const i = tierIdx(d.rank), nx = i >= 0 && i < tierIdx('Immortal 1') && d.rrIn != null ? `${100 - d.rrIn} RR to ${TIERS[i + 1]}` : '';
  const td = (d.rr || []).filter(x => x.t >= sessionStart()), rr = sum(td, x => x.d), today = td.length && `${rr > 0 ? '+' : ''}${rr} RR this session`;
  return nx || d.peak || today ? `<small class="dim" style="display:block;font-size:11px;margin-top:2px">${[today, nx, d.peak && d.peak !== d.rank && 'peak ' + d.peak].filter(Boolean).map(esc).join(' · ')}</small>` : ''; };
// Rank goal: wins needed to reach a picked rank at your usual RR per win (and losses as they come, at your usual loss).
function rankPlan(d) {
  const i = tierIdx(d.rank), wins = (d.rr || []).filter(x => x.d > 0), losses = (d.rr || []).filter(x => x.d < 0);
  if (i < 0 || d.rrIn == null) return '';
  const goal = Math.max(tierIdx(S.rankGoal || ''), i + 1), opts = TIERS.slice(i + 1, tierIdx('Immortal 1') + 1);
  if (!opts.length) return '';
  const g = Math.min(goal, tierIdx('Immortal 1')), need = (g - i) * 100 - d.rrIn, w = wins.length ? sum(wins, x => x.d) / wins.length : 20, l = losses.length ? -sum(losses, x => x.d) / losses.length : 15;
  const wr = wins.length + losses.length >= 5 ? wins.length / (wins.length + losses.length) : 0.5, perGame = wr * w - (1 - wr) * l;
  const games = perGame > 0 ? Math.ceil(need / perGame) : null;
  return `<div class="sec"><span class="label">Rank goal</span><span class="dim" style="font-size:12px">pick a rank · from your recent RR changes</span></div>
    <div class="panel pad rrnext"><div>${rankImg(d.rank)}<b>${esc(d.rank)}</b> <span class="mono">${d.rrIn} RR</span></div>
      <div class="bar grow" title="${Math.round(100 - need / (g - i))}% of the way"><i style="width:${(100 - need / (g - i)).toFixed(1)}%"></i></div>
      <select class="in" data-act="rank-goal" aria-label="Target rank">${opts.map(t => `<option ${TIERS.indexOf(t) === g ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <div><b class="mono">${need.toLocaleString()} RR</b> to go · <b>${Math.ceil(need / w)} wins</b> in a row at +${Math.round(w)}${games ? ` <span class="dim">· about ${games} games at your ${Math.round(wr * 100)}% win rate (−${Math.round(l)} per loss)</span>` : ' <span class="l">· at your current win rate you lose RR on average</span>'}</div></div>`;
}
function rrDays(rr = []) {
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return { d, v: 0, n: 0 }; });
  for (const x of rr) { const day = days.find(y => dayKey(y.d) === dayKey(x.t)); if (day) { day.v += x.d || 0; day.n++; } }
  if (!days.some(x => x.n)) return '';
  const max = Math.max(...days.map(x => Math.abs(x.v)), 1), net = sum(days, x => x.v);
  return `<div class="sec"><span class="label">RR per day</span><span class="mono ${net >= 0 ? 'w' : 'l'}" style="font-size:13px">${net > 0 ? '+' : ''}${net} RR in 14 days</span></div>
    <div class="panel pad rrd">${days.map(x => `<div title="${fmtD({ weekday: 'short', day: 'numeric', month: 'short' }).format(x.d)}: ${x.n ? (x.v > 0 ? '+' : '') + x.v + ' RR in ' + x.n + ' game' + (x.n > 1 ? 's' : '') : 'no ranked games'}"><span class="up">${x.v > 0 ? `<i class="w" style="height:${x.v / max * 100}%"></i>` : ''}</span><span class="dn">${x.v < 0 ? `<i class="l" style="height:${-x.v / max * 100}%"></i>` : ''}</span><small>${x.d.toLocaleDateString([], { weekday: 'narrow' })}</small></div>`).join('')}</div>`;
}
// Best agent per map from saved matches (2+ games on the agent, 3+ on the map).
function agentPool(ms) {
  const by = {};
  for (const m of ms) { const [map, ag] = m.title.split(' · '); if (!ag) continue; const r = ((by[map] ??= {})[ag] ??= { ag, n: 0, w: 0, acs: 0 }); r.n++; r.w += m.res === 'W'; r.acs += m.acs || 0; }
  const rows = Object.entries(by).map(([map, ags]) => { const a = Object.values(ags), n = sum(a, x => x.n), best = a.filter(x => x.n >= 2).sort((x, y) => y.w / y.n - x.w / x.n || y.acs / y.n - x.acs / x.n)[0]; return { map, n, best, most: a.sort((x, y) => y.n - x.n)[0] }; })
    .filter(r => r.n >= 3 && r.best).sort((a, b) => b.n - a.n);
  if (!rows.length) return '';
  return `<div class="sec"><span class="label">Agent pool</span><span class="dim" style="font-size:12px">your best agent on each map</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Map</th><th>Best agent</th><th class="r">Win</th><th class="r">ACS</th><th class="r">Games</th><th class="hide-s">Tip</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td class="main">${esc(r.map)}</td><td>${esc(r.best.ag)}</td><td class="r ${r.best.w / r.best.n >= 0.5 ? 'w' : 'l'}">${Math.round(r.best.w / r.best.n * 100)}%</td><td class="r mono">${f(r.best.acs / r.best.n)}</td><td class="r mono">${r.best.n} <small class="dim">/ ${r.n}</small></td>
      <td class="dim hide-s">${r.most.ag !== r.best.ag ? `You play ${esc(r.most.ag)} most here; ${esc(r.best.ag)} wins more` : 'Keep it up'}</td></tr>`).join('')}</tbody></table></div>`;
}
function actsView(acts = []) {
  if (!acts.length) return '';
  return `<div class="sec"><span class="label">Acts</span><span class="dim" style="font-size:12px">competitive, from Riot</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Act</th><th class="r">Final rank</th><th class="r">Games</th><th class="r">Wins</th><th class="r">Win rate</th></tr></thead><tbody>
    ${acts.map(a => `<tr><td class="main">${esc(a.s.toUpperCase().replace(/(\d)A/, '$1 A'))}</td><td class="r">${rankImg(a.r)}${esc(a.r || '—')}</td><td class="r mono">${a.n}</td><td class="r mono">${a.w ?? '—'}</td><td class="r mono ${a.w / a.n >= 0.5 ? 'w' : 'l'}">${a.w != null ? Math.round(a.w / a.n * 100) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}
// ---------- Deadlock: hero tiers, rank comparison, lane matchups, patch notes
function heroTiers(ms) {
  const by = {}; for (const m of ms) { const r = (by[m.title] ??= { h: m.title, n: 0, w: 0, spm: 0 }); r.n++; r.w += m.res === 'W'; r.spm += m.spm || 0; }
  const rated = Object.values(by).filter(r => r.n >= 3).map(r => ({ ...r, s: (r.w + 1) / (r.n + 2) })).sort((a, b) => b.s - a.s); // smoothed win rate: few games pull toward 50%
  if (rated.length < 2) return '';
  const T = [['S', 0.6, 'var(--orange)'], ['A', 0.53, 'var(--green)'], ['B', 0.47, 'var(--blue)'], ['C', -1, 'var(--gray)']], tier = r => T.find(t => r.s >= t[1]);
  return `<div class="sec"><span class="label">Hero tiers</span><span class="dim" style="font-size:12px">your heroes with 3+ games, by win rate</span></div>
    <div class="panel pad tiers">${T.map(([t, , c]) => { const hs = rated.filter(r => tier(r)[0] === t); return hs.length ? `<div class="tier"><b style="background:${c}">${t}</b><div class="tcards">${hs.map(r => `<div class="tcard" style="--c:${c}"><b>${esc(r.h)}</b><span class="mono">${Math.round(r.w / r.n * 100)}%</span><small class="dim">${r.w}W ${r.n - r.w}L · ${f(r.spm / r.n)} souls/min</small></div>`).join('')}</div></div>` : ''; }).join('')}</div>`;
}
// Where a value sits in deadlock-api's percentile table (1..99).
const pctOf = (v, p) => { const ks = [1, 5, 10, 25, 50, 75, 90, 95, 99]; if (v <= p.percentile1) return 1; for (let i = 1; i < ks.length; i++) { const a = p['percentile' + ks[i - 1]], b = p['percentile' + ks[i]]; if (v <= b) return ks[i - 1] + (ks[i] - ks[i - 1]) * (v - a) / Math.max(b - a, 1e-9); } return 99; };
async function dlRankCmp(d) {
  const b = d.badge, since = Math.floor(Date.now() / 1e3) - 30 * 86400;
  const mt = await fetchC(`dlm:${b}`, () => get(`${DLA}/analytics/player-stats/metrics?min_average_badge=${b - 3}&max_average_badge=${b + 3}&min_unix_timestamp=${since}`), 86400).catch(() => null);
  const ms = d.matches, el = $('#dlrc'); if (!mt || !el) return;
  const rows = [['Souls/min', sum(ms, m => m.spm) / ms.length, mt.net_worth_per_min, 0], ['K/D', sum(ms, m => m.k) / Math.max(sum(ms, m => m.d), 1), mt.kd, 2], ['Last hits', sum(ms, m => m.lh) / ms.length, mt.last_hits, 0], ['Deaths', sum(ms, m => m.d) / ms.length, mt.deaths, 1, true]].filter(r => r[2]);
  // Shown under a stat where you are in the bottom 40% for your badge.
  const TIP = { 'Souls/min': 'Farm between fights: clear jungle camps and boxes, and keep pushing a lane when no fight is up.', 'K/D': 'Fight next to teammates and pick fights when your big ability is ready.', 'Last hits': 'Last-hit every trooper in lane and shoot the orbs they drop to secure the souls.', Deaths: 'Watch the minimap, go back to heal below half health, and do not chase alone past mid.' };
  el.innerHTML = `<div class="sec"><span class="label">Vs your rank</span><span class="dim" style="font-size:12px">your last ${ms.length} vs players near badge ${Math.floor(b / 10)}.${b % 10}, last 30 days</span></div>
    <div class="panel pad sbs">${rows.map(([l, v, p, dg, low]) => { const pc = low ? 100 - pctOf(v, p) : pctOf(v, p); return `<div class="sb"><div class="row-flex" style="justify-content:space-between"><span>${l}</span><b class="mono">${f(v, dg)} <small class="dim">avg ${f(p.avg, dg)} · better than ${Math.round(pc)}%</small></b></div><div class="sb-t"><i style="width:${pc.toFixed(1)}%;background:${pc >= 50 ? 'var(--win)' : 'var(--loss)'}"></i></div>${pc < 40 ? `<div class="dim" style="font-size:12px;margin-top:4px">Tip: ${TIP[l]}</div>` : ''}</div>`; }).join('')}</div>`;
}
// For newer players: heroes that win most near your badge, and your main hero's hardest and easiest enemies (last 30 days).
async function dlLearn(d, all) {
  const b = d.badge, since = Math.floor(Date.now() / 1e3) - 30 * 86400, q = `min_average_badge=${b - 3}&max_average_badge=${b + 3}&min_unix_timestamp=${since}`;
  const [hs, cs, hm] = await Promise.all([fetchC(`dlhs:${b}`, () => get(`${DLA}/analytics/hero-stats?${q}`), 86400).catch(() => []), fetchC(`dlcs:${b}`, () => get(`${DLA}/analytics/hero-counter-stats?${q}`), 86400).catch(() => []), heroMap()]);
  const el = $('#dlh'); if (!el || !hs.length) return;
  const mine = {}; all.forEach(m => { const r = (mine[m.hero] ??= { n: 0, w: 0 }); r.n++; r.w += m.res === 'W'; });
  const tot = sum(hs, h => h.matches), wr = (w, n) => Math.round(w / n * 100) + '%', nm = id => esc(hm[id] || 'Hero ' + id);
  const best = hs.filter(h => h.matches >= tot * 0.01).sort((a, b) => b.wins / b.matches - a.wins / a.matches).slice(0, 6);
  const cnt = {}; d.matches.forEach(m => (cnt[m.hero] = (cnt[m.hero] || 0) + 1));
  const main = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0], vs = cs.filter(c => c.hero_id === main && c.matches_played >= 200).sort((a, b) => a.wins / a.matches_played - b.wins / b.matches_played);
  const chip = (id, w, n, cls, you) => `<span class="tag" title="${n} games at your rank"><b style="color:var(--${cls})">${wr(w, n)}</b> ${nm(id)}${you && mine[id] ? ` <span class="dim">you ${mine[id].w}W ${mine[id].n - mine[id].w}L</span>` : ''}</span>`;
  el.innerHTML = `<div class="sec"><span class="label">Heroes at your rank</span><span class="dim" style="font-size:12px">players near badge ${Math.floor(b / 10)}.${b % 10}, last 30 days</span></div>
    <div class="panel pad"><div class="dim" style="font-size:12px;margin-bottom:6px">Highest win rate</div><div class="row-flex">${best.map(h => chip(h.hero_id, h.wins, h.matches, 'win', true)).join('')}</div>
    ${vs.length >= 6 ? `<div class="dim" style="font-size:12px;margin:14px 0 6px">${nm(main)} struggles against</div><div class="row-flex">${vs.slice(0, 3).map(c => chip(c.enemy_hero_id, c.wins, c.matches_played, 'loss')).join('')}</div>
    <div class="dim" style="font-size:12px;margin:14px 0 6px">${nm(main)} does well against</div><div class="row-flex">${vs.slice(-3).reverse().map(c => chip(c.enemy_hero_id, c.wins, c.matches_played, 'win')).join('')}</div>` : ''}</div>`;
}
// Match page: when you finished each item top players also buy on this hero, vs their average (same cached data as Usual builds).
async function dlTiming(hero) {
  const since = Math.floor(Date.now() / 1e3) - 30 * 86400, pro = await fetchC(`dlbp:${hero}`, () => get(`${DLA}/analytics/item-stats?hero_id=${hero}&min_average_badge=100&min_unix_timestamp=${since}`), 86400).catch(() => []);
  const pg = Math.max(...pro.map(r => r.matches), 1), avg = Object.fromEntries(pro.filter(r => r.matches / pg >= 0.3).map(r => [r.item_id, r.avg_buy_time_s])), ds = [];
  document.querySelectorAll('.build .it[data-id]').forEach(e => { const a = avg[e.dataset.id]; if (a == null) return; const dt = e.dataset.t - a; ds.push(dt);
    e.insertAdjacentHTML('beforeend', ` <small class="${dt > 60 ? 'l' : dt < -60 ? 'w' : 'dim'}" title="top players: ${mmss(a)}">${dt >= 0 ? '+' : '−'}${mmss(Math.abs(dt))}</small>`); });
  const el = $('#dlt'); if (!el || !ds.length) return;
  const m = sum(ds, x => x) / ds.length;
  el.innerHTML = `${ds.length} core items vs top players on this hero: <b class="${m > 60 ? 'l' : 'w'}">${mmss(Math.abs(m))} ${m >= 0 ? 'later' : 'earlier'}</b> on average.${m > 120 ? ' Farm more between fights to get your items sooner.' : ''}`;
}
// All-time per hero from deadlock-api (every match it has, not only the ones saved here).
async function dlMastery(id) {
  const [rows, hm] = await Promise.all([fetchC(`dlhero:${id}`, () => get(`${DLA}/players/${id}/hero-stats`), 3600).catch(() => []), heroMap()]);
  const rs = rows.filter(r => r.matches_played).sort((a, b) => b.matches_played - a.matches_played).slice(0, 12), el = $('#dlm'); if (!rs.length || !el) return;
  const lvl = n => n >= 100 ? ['Master', 'orange'] : n >= 50 ? ['Expert', 'purple'] : n >= 20 ? ['Skilled', 'blue'] : n >= 5 ? ['Learning', 'green'] : ['New', 'gray'];
  el.innerHTML = `<div class="sec"><span class="label">Hero mastery</span><span class="dim" style="font-size:12px">all your matches on deadlock-api · Learning 5+, Skilled 20+, Expert 50+, Master 100+</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Hero</th><th class="r">Games</th><th style="width:28%">Win rate</th><th class="r">KDA</th><th class="r">Souls/min</th><th class="r hide-s">Hours</th></tr></thead><tbody>${rs.map(r => { const [t, c] = lvl(r.matches_played), wr = r.wins / r.matches_played;
      return `<tr><td class="main">${esc(hm[r.hero_id] || 'Hero ' + r.hero_id)} <span class="tag" style="color:var(--${c})">${t}</span></td><td class="r mono">${r.matches_played}</td><td><div class="row-flex" style="gap:8px;flex-wrap:nowrap"><div class="bar grow"><i style="width:${wr * 100}%;background:var(--${wr >= 0.5 ? 'win' : 'loss'})"></i></div><span class="mono" style="width:36px;text-align:right">${Math.round(wr * 100)}%</span></div></td>
        <td class="r mono">${f((r.kills + r.assists) / Math.max(r.deaths, 1), 2)}</td><td class="r mono">${f(r.networth_per_min)}</td><td class="r mono hide-s">${f(r.time_played / 3600, 1)}</td></tr>`; }).join('')}</tbody></table></div>`;
}
// Who you queue with: win rate per party mate (3+ games together).
async function dlParty(id) {
  const ms = await fetchC(`dlmate:${id}`, () => get(`${DLA}/players/${id}/mate-stats?same_party=true&min_matches_played=3`), 3600).catch(() => []);
  const rs = ms.sort((a, b) => b.matches_played - a.matches_played).slice(0, 10), el = $('#dlpm'); if (!rs.length || !el) return;
  const names = Object.fromEntries((await get(`${DLA}/players/steam?account_ids=${rs.map(r => r.mate_id).join(',')}`).catch(() => [])).map(p => [p.account_id, p.personaname]));
  const solo = cget(`prof:deadlock:${myId('deadlock')}`)?.data?.matches || [], base = solo.length ? solo.filter(m => m.res === 'W').length / solo.length : null;
  el.innerHTML = `<div class="sec"><span class="label">Party mates</span><span class="dim" style="font-size:12px">win rate when you queue together · 3+ games${base != null ? ` · your recent overall ${Math.round(base * 100)}%` : ''}</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Player</th><th class="r">Games</th><th style="width:40%">Win rate</th></tr></thead><tbody>${rs.map(r => { const wr = r.wins / r.matches_played;
      return `<tr class="click" data-href="#/p/deadlock/${r.mate_id}"><td class="main">${esc(names[r.mate_id] || 'Player ' + r.mate_id)}</td><td class="r mono">${r.matches_played}</td><td><div class="row-flex" style="gap:8px;flex-wrap:nowrap"><div class="bar grow"><i style="width:${wr * 100}%;background:var(--${wr >= 0.5 ? 'win' : 'loss'})"></i></div><span class="mono" style="width:36px;text-align:right">${Math.round(wr * 100)}%</span></div></td></tr>`; }).join('')}</tbody></table></div>`;
}
const DLB = ['Initiate', 'Seeker', 'Alchemist', 'Arcanist', 'Ritualist', 'Emissary', 'Archon', 'Oracle', 'Phantom', 'Ascendant', 'Eternus'];
const dlBadge = b => b ? `${DLB[Math.floor(b / 10) - 1] || 'Badge'} ${b % 10}` : '—';
// Matches table: each lobby's average badge (same cached batch as Lane matchups) and, for you, how many friends you queued with.
async function dlMatchExtras(id, ms, me) {
  if (!ms.length) return;
  const ids = ms.slice(0, 30).map(m => m.id).join(','), since = Math.floor(ms[Math.min(ms.length, 30) - 1].t / 1e3) - 60;
  const [md, mates] = await Promise.all([fetchC(`dll:${id}:${ms[0].id}`, () => get(`${DLA}/matches/metadata?match_ids=${ids}&include_player_info=true`), 86400, false).catch(() => []),
    me ? fetchC(`dlpm2:${id}:${ms[0].id}`, () => get(`${DLA}/players/${id}/mate-stats?same_party=true&min_unix_timestamp=${since}`), 3600, false).catch(() => []) : []]);
  const badge = Object.fromEntries(md.map(m => [String(m.match_id), m.average_badge])), party = {};
  for (const x of mates) for (const mid of x.matches || []) party[mid] = (party[mid] || 1) + 1;
  document.querySelectorAll('tr[data-mid]').forEach(tr => { const td = tr.querySelector('td[data-c="lobby"]'); if (td) td.textContent = dlBadge(badge[tr.dataset.mid]);
    const n = party[tr.dataset.mid], main = tr.querySelector('td.main'); if (n && main && !main.querySelector('.party')) main.insertAdjacentHTML('afterbegin', `<span class="party p${n % 4}" title="Queued with ${n - 1} friend${n > 2 ? 's' : ''}">${n}</span>`); });
}
async function dlLanes(id, ms) {
  const ids = ms.slice(0, 30).map(m => m.id).join(','), [md, hm] = await Promise.all([fetchC(`dll:${id}:${ms[0].id}`, () => get(`${DLA}/matches/metadata?match_ids=${ids}&include_player_info=true`), 86400, false).catch(() => []), heroMap()]);
  const by = {};
  for (const m of md) { const me = m.players?.find(p => p.account_id === +id); if (!me) continue; for (const p of m.players.filter(p => p.team !== me.team && p.assigned_lane === me.assigned_lane)) { const r = (by[p.hero_id] ??= { h: hm[p.hero_id] || 'Hero ' + p.hero_id, n: 0, w: 0 }); r.n++; r.w += me.player_match_outcome === 'Win'; } }
  const rows = Object.values(by).sort((a, b) => b.n - a.n || b.w - a.w).slice(0, 10), el = $('#dll'); if (!rows.length || !el) return;
  el.innerHTML = `<div class="sec"><span class="label">Lane matchups</span><span class="dim" style="font-size:12px">win rate against the heroes in your lane · last ${md.length} matches</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Enemy hero</th><th class="r">Games</th><th style="width:40%">Win rate</th></tr></thead><tbody>${rows.map(r => `<tr><td class="main">${esc(r.h)}</td><td class="r">${r.n}</td><td><div class="row-flex" style="gap:8px;flex-wrap:nowrap"><div class="bar grow"><i style="width:${r.w / r.n * 100}%;background:var(--${r.w / r.n >= 0.5 ? 'win' : 'loss'})"></i></div><span class="mono" style="width:36px;text-align:right">${Math.round(r.w / r.n * 100)}%</span></div></td></tr>`).join('')}</tbody></table></div>`;
}
// Lines from recent Deadlock news posts that name a hero you play.
async function dlPatches(all) {
  const cnt = {}; all.forEach(m => (cnt[m.title] = (cnt[m.title] || 0) + 1));
  const heroes = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]).filter(h => !/^Hero \d/.test(h));
  const posts = await fetchC('dlpatch', () => get(`${DLA.replace('/v1', '')}/v2/patches`).then(ps => ps.slice(0, 10).map(p => ({ t: p.title, d: p.pub_date, u: p.link, c: p.content }))), 86400).catch(() => []);
  const txt = h => { const e = document.createElement('div'); e.innerHTML = h.replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, '\n').replace(/<img[^>]*>/gi, ''); return e.textContent; };
  const re = heroes.length && new RegExp(`\\b(${heroes.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
  const hits = re ? posts.map(p => ({ ...p, lines: txt(p.c || '').split('\n').map(l => l.trim().replace(/^[-•*]\s*/, '')).filter(l => l && l.length < 300 && re.test(l)).slice(0, 6) })).filter(p => p.lines.length).slice(0, 3) : [];
  const el = $('#dlp'); if (!el) return;
  el.innerHTML = `<div class="sec"><span class="label">Patch notes</span><span class="dim" style="font-size:12px">changes to ${heroes.slice(0, 3).map(esc).join(', ') || 'your heroes'}</span></div>
    <div class="panel pad">${hits.length ? hits.map(p => `<div class="patch"><div class="row-flex" style="justify-content:space-between"><a href="${esc(p.u)}" target="_blank" rel="noopener"><b>${esc(p.t)}</b></a><span class="dim mono" style="font-size:12px">${new Date(p.d).toLocaleDateString()}</span></div><ul>${p.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('') : '<span class="dim">No changes to your heroes in the latest posts.</span>'}</div>`;
}

// Async sections: a skeleton under the title while loading, removed if the call brings nothing.
const ph = (id, label) => `<div id="${id}"><div class="sec"><span class="label">${label}</span></div><div class="panel pad"><div class="skel" style="width:40%"></div></div></div>`;
const fillAsync = (id, p) => Promise.resolve(p).catch(() => {}).finally(() => { const el = document.getElementById(id); if (el?.querySelector('.skel')) el.innerHTML = ''; });
const GTABS = [['overview', 'Overview', ['stats', 'recent', 'perf', 'rankplan', 'rrday', 'premier', 'accounts', 'patch', 'goals']], ['matches', 'Matches', ['matches', 'mates', 'duo', 'dlparty']], ['stats', 'Stats', ['mappool', 'deep', 'clutch', 'skills', 'arsenal', 'weapons', 'pool', 'tiers', 'rankcmp', 'learn', 'lanes', 'builds', 'maps']], ['inv', 'Inventory', ['inv']], ['all', 'All-time', ['records', 'mastery', 'acts', 'activity']]];
// CS2 Premier veto help: best maps to pick and worst to ban by win rate (Premier matches, else all), 3+ games each.
function mapPool(ms) {
  const prem = ms.filter(m => m.rank > 0), use = prem.length >= 10 ? prem : ms, by = {};
  for (const m of use) { const k = m.title?.split(' · ')[0]; if (!k) continue; const x = (by[k] ??= { m: k, n: 0, w: 0 }); x.n++; x.w += m.res === 'W'; } // Valorant titles are 'map · agent'
  const rows = Object.values(by).filter(x => x.n >= 3).sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n);
  if (rows.length < 2) return '';
  const pct = x => Math.round(x.w / x.n * 100) + '%', cap = t => t[0].toUpperCase() + t.slice(1), half = Math.min(2, Math.floor(rows.length / 2));
  const chip = (c, x) => `<span class="tip ${c}">${esc(cap(x.m))} ${pct(x)} · ${x.n} games</span>`;
  return `<div class="sec"><span class="label">Map picks & bans</span><span class="dim" style="font-size:12px">${use === prem ? 'Premier' : 'all'} matches, maps with 3+ games</span></div>
    <div class="panel pad"><div class="row-flex"><b style="width:44px">Pick</b>${rows.slice(0, half).map(x => chip('w', x)).join('')}</div><div class="row-flex" style="margin-top:8px"><b style="width:44px">Ban</b>${rows.slice(-half).reverse().map(x => chip('l', x)).join('')}</div></div>`;
}
// CS2 inventory value (PC app: Steam's inventory page has no CORS). Prices are Steam market averages in USD, shown in EUR too.
async function csInv(id) {
  const el = () => $('#csinv');
  const [d, rates] = await Promise.all([fetchC('csinv:' + id, () => api('/cs2inv', id), 3600).catch(e => ({ err: e.message })), fx()]);
  if (!el()) return;
  if (d.err) return (el().innerHTML = `<div class="panel empty">${esc(d.err)}</div>`);
  const usd = v => '$' + fmtN({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v), eur = v => rates.USD ? ' ≈ €' + (v / rates.USD).toLocaleString(undefined, { maximumFractionDigits: 2 }) : '';
  const priced = d.items.filter(x => x.p), top = priced[0];
  el().innerHTML = readouts([['Inventory value', usd(d.total), '', eur(d.total)], ['Items', d.items.reduce((t, x) => t + x.q, 0).toLocaleString(), '', `${priced.length} kinds with a market price`], ...(top ? [['Most valuable', usd(top.p), '', top.n]] : [])]) +
    `<div class="sec"><span class="label">Items</span><span class="dim">Steam market averages · updated a few times a day</span></div><div class="shop">${d.items.slice(0, 200).map(x => `<div class="skin" style="--c:${x.c ? '#' + esc(x.c) : 'var(--gray)'}">${x.i ? `<img src="https://community.akamai.steamstatic.com/economy/image/${esc(x.i)}/192fx192f" alt="" loading="lazy">` : ''}<b>${esc(x.n)}</b><span class="mono">${x.p ? usd(x.p) : 'no price'}${x.q > 1 ? ` × ${x.q} = ${usd(x.p * x.q)}` : ''}</span>${x.p ? `<span class="cash mono">${esc(eur(x.p * x.q).slice(3))}</span>` : ''}</div>`).join('')}</div>${d.items.length > 200 ? `<div class="hint">${d.items.length - 200} cheaper items not shown.</div>` : ''}`;
}
// ---------- stat board: 4 headline cards (value, trend vs earlier, sparkline) + compact chips for the rest.
const BIG = { cs2: ['K/D', 'ADR', 'HS', 'Win rate'], valorant: ['K/D', 'ACS', 'HS', 'Win rate'], deadlock: ['K/D', 'Souls/min', 'KDA', 'Win rate'] };
const SPK = { HS: 'HS %' };
function spark(vs) {
  if (vs.length < 2) return '';
  const lo = Math.min(...vs), hi = Math.max(...vs), Y = v => 28 - ((v - lo) / (hi - lo || 1)) * 24, d = vs.map((v, i) => `${i ? 'L' : 'M'}${(i / (vs.length - 1) * 100).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  return `<svg class="spk" viewBox="0 0 100 30" preserveAspectRatio="none"><path class="a" d="${d}L100 30L0 30Z"/><path class="l" d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}
function statBoard(g, d) {
  const hid = S.hideTiles[g] || [], tog = k => editMode ? `<button class="ib tile-t" data-act="tile-toggle" data-key="${g}" data-k="${esc(k)}" title="${hid.includes(k) ? 'Show' : 'Hide'}" aria-label="${hid.includes(k) ? 'Show' : 'Hide'} ${esc(k)}">${icon(hid.includes(k) ? 'eyeoff' : 'eye')}</button>` : '';
  const show = t => editMode || !hid.includes(t[0]), off = k => hid.includes(k) ? ' off' : '';
  const big = BIG[g].map(k => d.tiles.find(t => t[0] === k)).filter(Boolean).filter(show), chips = d.tiles.filter(t => !BIG[g].includes(t[0]) && (t[1] !== d.rank || t[0] === 'Peak')).filter(show);
  const res = [...d.matches].reverse(), cum = res.map((m, i) => res.slice(0, i + 1).filter(x => x.res === 'W').length / (i + 1) * 100);
  const vals = k => k === 'Win rate' ? cum : (d.series.find(x => x.label === (SPK[k] || k))?.pts || []).map(p => p.v);
  return `<div class="board">${big.map(([k, v, u, sub]) => { const vs = vals(k), n = Math.min(5, Math.floor(vs.length / 2)), avg = a => a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1);
    const dl = k === 'Win rate' ? null : n ? avg(vs.slice(-n)) - avg(vs.slice(0, -n)) : null, dg = d.series.find(x => x.label === (SPK[k] || k))?.dg ?? 0;
    return `<div class="big${off(k)}">${tog(k)}<div class="k">${esc(k)}</div><div class="v">${esc(v)}${u ? `<small>${esc(u)}</small>` : ''}</div>
      <div class="row-flex" style="gap:8px">${dl != null && Number.isFinite(dl) ? `<span class="delta ${dl >= 0 ? 'w' : 'l'}">${dl >= 0 ? '▲' : '▼'} ${Math.abs(dl).toFixed(dg)}</span><span class="dim">last ${n} vs before</span>` : `<span class="dim">${esc(sub)}</span>`}</div>${spark(vs)}</div>`; }).join('')}</div>
    ${chips.length ? `<div class="chips">${chips.map(([k, v, u, sub, img]) => `<div class="chip${off(k)}">${tog(k)}<span class="dim">${esc(k)}</span><b>${img || ''}${esc(v)}${u ? `<small>${esc(u)}</small>` : ''}</b>${sub ? `<small class="dim">${esc(sub)}</small>` : ''}</div>`).join('')}</div>` : ''}`;
}
// Valorant round stats as one panel: KAST ring, opening duels, clutches, multi-kills, win rate by buy.
// Economy line: how often your team forces or ecos, and whether forcing pays off vs saving.
function ecoTip(buy, n) {
  const [, eco, force, full] = buy, pc = (a, b) => b ? Math.round(a / b * 100) : 0;
  if (!force[2] && !eco[2]) return '';
  const tip = force[2] >= 5 && eco[2] >= 5 ? (pc(force[1], force[2]) > pc(eco[1], eco[2]) + 10 ? 'Forcing works for you: keep doing it when the team agrees.' : 'Forcing rarely pays off: saving for a full buy wins more.') : '';
  return `<div class="hint" style="margin:-4px 0 10px">Force buy in ${pc(force[2], n)}% of rounds (${pc(force[1], force[2])}% won), eco in ${pc(eco[2], n)}%, full buy in ${pc(full[2], n)}% (${pc(full[1], full[2])}% won). ${tip}</div>`;
}
// Duo partners: teammates from saved matches (3+ games together), best win rate first. Names from HenrikDev by puuid (cached a week).
async function valDuo(ms) {
  const by = {}; for (const m of ms) for (const [id, ally] of m.pl || []) if (ally) { const x = (by[id] ??= { id, n: 0, w: 0, k: 0, d: 0 }); x.n++; x.w += m.res === 'W'; x.k += m.k || 0; x.d += m.d || 0; }
  const top = Object.values(by).filter(x => x.n >= 3).sort((a, b) => b.w / b.n - a.w / a.n || b.n - a.n).slice(0, 8), el = () => $('#vduo');
  if (!el()) return; if (!top.length) return (el().innerHTML = '');
  const names = await Promise.all(top.map(x => fetchC('vname:' + x.id, () => get(`${HEN}/v1/by-puuid/account/${x.id}`, { Authorization: key('valorant') }).then(r => `${r.data.name}#${r.data.tag}`), 7 * 86400).catch(() => null)));
  const all = ms.filter(m => m.pl).length, wr = all ? ms.filter(m => m.pl && m.res === 'W').length / all * 100 : 0;
  if (el()) el().innerHTML = `<div class="sec"><span class="label">Duo partners</span><span class="dim" style="font-size:12px">teammates with 3+ games · your overall win rate ${Math.round(wr)}%</span></div>
    <div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Player</th><th class="r">Games</th><th class="r">Win rate</th><th class="r">Your K/D</th></tr></thead><tbody>${top.map((x, i) => `<tr${names[i] ? ` class="click" data-href="#/p/valorant/${encodeURIComponent(names[i])}"` : ''}><td class="main">${esc(names[i] || 'Unknown player')}${i === 0 && x.w / x.n * 100 > wr ? ' <span class="tag">best duo</span>' : ''}</td><td class="r">${x.n}</td><td class="r ${x.w / x.n * 100 >= wr ? 'w' : 'l'}">${Math.round(x.w / x.n * 100)}%</td><td class="r">${kd(x.k, x.d)}</td></tr>`).join('')}</tbody></table></div>`;
}
// Clutches by size (1v1..1v5) and by map. Older saved matches have no sizes, only totals.
function clutchPanel(ms) {
  const ds = ms.filter(m => m.deep?.clx); if (!ds.length) return '';
  const by = [0, 1, 2, 3, 4].map(i => [sum(ds, m => m.deep.clx[i][0]), sum(ds, m => m.deep.clx[i][1])]), maps = {};
  for (const m of ds) { const k = m.title.split(' · ')[0], x = (maps[k] ??= [0, 0]); x[0] += m.deep.clw; x[1] += m.deep.cl; }
  const best = Object.entries(maps).filter(([, x]) => x[1] >= 3).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1])[0];
  return `<div class="sec"><span class="label">Clutches</span><span class="dim" style="font-size:12px">${ds.length} matches${best ? ` · best on ${esc(best[0])} (${best[1][0]}/${best[1][1]})` : ''}</span></div>
    <div class="readouts" style="--n:5">${by.map(([w, n], i) => `<div class="ro"><div class="k">1v${i + 1}</div><div><div class="v">${w}<small>/${n}</small></div><div class="s">${n ? Math.round(w / n * 100) + '% won' : 'none yet'}</div></div></div>`).join('')}</div>`;
}
function roundPanel(ds) {
  if (!ds.length) return '';
  const t = k => sum(ds, d => d[k]), n = t('n'), kast = t('kast') / n * 100, fb = t('fb'), fd = t('fd'), cl = t('cl'), clw = t('clw'), mk = [0, 1, 2].map(i => sum(ds, d => d.mk[i]));
  const buy = BUY.map((b, i) => [b, sum(ds, d => d.buy[i][0]), sum(ds, d => d.buy[i][1])]), c = 2 * Math.PI * 42;
  const bar = (a, b) => `<div class="duo"><i class="w" style="flex:${a || 0.001}"></i><i class="l" style="flex:${b || 0.001}"></i></div>`;
  return `<div class="sec"><span class="label">Round stats</span><span class="dim" style="font-size:12px">${n} rounds · ${ds.length} matches</span></div>
  <div class="rp"><div class="panel pad rp-main">
    <div class="kast"><svg viewBox="-50 -50 100 100"><circle r="42" class="trk"/><circle r="42" class="arc" stroke-dasharray="${c.toFixed(1)}" style="--c:${c.toFixed(1)};--o:${(c * (1 - kast / 100)).toFixed(1)}"/></svg><div><b>${f(kast)}<small>%</small></b><span>KAST</span></div></div>
    <div class="rp-stats">
      <div><div class="row-flex" style="justify-content:space-between"><span>Opening duels</span><b>${f(fb / Math.max(fb + fd, 1) * 100)}%</b></div>${bar(fb, fd)}<small class="dim">${fb} first bloods · ${fd} first deaths</small></div>
      <div><div class="row-flex" style="justify-content:space-between"><span>Clutches</span><b>${clw}<small class="dim"> / ${cl}</small></b></div>${bar(clw, cl - clw)}<small class="dim">${f(clw / Math.max(cl, 1) * 100)}% won when last alive</small></div>
      <div><div class="row-flex" style="justify-content:space-between"><span>Multi-kills</span><span class="dim">${t('pl')} plants · ${t('df')} defuses</span></div><div class="mks">${['3K', '4K', 'Ace'].map((l, i) => `<span class="${i === 2 && mk[2] ? 'ace' : ''}"><b>${mk[i]}</b>${l}</span>`).join('')}</div></div>
    </div></div>
  <div class="panel pad rp-buy"><div class="row-flex" style="justify-content:space-between;margin-bottom:12px"><b>Win rate by buy</b><span class="dim" style="font-size:12px">your team's loadout</span></div>
    ${ecoTip(buy, n)}
    ${buy.map(([b, w, c]) => { const pc = c ? w / c * 100 : 0; return `<div class="sb"><div class="row-flex" style="justify-content:space-between"><span>${b}</span><b class="mono">${c ? Math.round(pc) + '<small>%</small>' : '—'} <small class="dim">${w}/${c}</small></b></div><div class="sb-t"><i style="width:${pc.toFixed(1)}%;background:${pc >= 55 ? 'var(--win)' : pc >= 45 ? 'var(--orange)' : 'var(--loss)'}"></i></div></div>`; }).join('')}
  </div></div>`;
}

// ---------- goals: target a stat tile (or Valorant rank); progress from your latest profile, toast once when reached.
const TIERS = ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Ascendant', 'Immortal'].flatMap(t => [1, 2, 3].map(n => `${t} ${n}`)).concat('Radiant');
const tierIdx = v => TIERS.findIndex(t => t.toLowerCase() === String(v).trim().toLowerCase());
const goalNum = (g, k, v) => g === 'valorant' && k === 'Rank' ? tierIdx(v) : parseFloat(String(v).replace(/,/g, ''));
const goalTiles = (g, d) => d.tiles.filter(([k, v]) => Number.isFinite(goalNum(g, k, v)) || (g === 'valorant' && k === 'Rank'));
const goalCur = (g, d, k) => { const t = d.tiles.find(x => x[0] === k); return t ? goalNum(g, k, t[1]) : NaN; };
function checkGoals(g, d) {
  let hit = false;
  for (const x of S.goals.filter(x => x.g === g && !x.done)) if (goalCur(g, d, x.k) >= goalNum(g, x.k, x.v)) { x.done = hit = Date.now(); toast(`Goal reached: ${GAMES[g].name} ${x.k} ${x.v}`, { ms: 8000 }); }
  if (hit) saveS();
}
function goalsView(g, d) {
  const mine = S.goals.map((x, i) => [x, i]).filter(([x]) => x.g === g), opts = goalTiles(g, d);
  return `<div class="sec"><span class="label">Goals</span><span class="dim" style="font-size:12px">progress from your recent matches</span></div>
    <div class="panel pad goals">${mine.map(([x, i]) => { const cur = goalCur(g, d, x.k), tgt = goalNum(g, x.k, x.v), rank = g === 'valorant' && x.k === 'Rank', pc = Math.max(0, Math.min(rank ? (cur + 1) / (tgt + 1) : cur / tgt, 1)) * 100;
      const left = x.by && !x.done ? Math.round((new Date(new Date(x.by).toDateString()) - new Date(new Date().toDateString())) / 864e5) : null, due = left == null ? '' : left < 0 ? ' <span class="tag" style="color:var(--loss)">overdue</span>' : ` <span class="tag">${left ? left + (left === 1 ? ' day' : ' days') + ' left' : 'due today'}</span>`;
      return `<div class="goal"><div class="row-flex" style="justify-content:space-between"><span><b>${esc(x.k)}</b> <span class="dim">to</span> <b>${esc(x.v)}</b>${x.by ? ` <span class="dim">by ${new Date(x.by).toLocaleDateString()}</span>` : ''}${x.done ? ' <span class="tag" style="color:var(--win)">reached</span>' : due}</span>
        <span class="row-flex" style="gap:8px"><span class="mono mut">${esc(rank ? TIERS[cur] || 'Unranked' : Number.isFinite(cur) ? String(cur) : '—')} · ${Math.round(pc)}%</span><button class="ib" data-act="goal-del" data-i="${i}" title="Remove goal" aria-label="Remove goal">${icon('x')}</button></span></div>
        <div class="sb-t"><i style="width:${pc.toFixed(1)}%;background:${pc >= 100 ? 'var(--win)' : 'var(--accent)'}"></i></div></div>`; }).join('') || '<div class="dim" style="margin-bottom:10px">No goals yet. Pick a stat and a target.</div>'}
      <div class="row-flex goal-add"><select class="in" id="gk" aria-label="Stat">${opts.map(([k]) => `<option>${esc(k)}</option>`).join('')}</select>
        <input class="in" id="gv" placeholder="Target, e.g. ${g === 'valorant' ? 'Immortal 1 or 1.2' : '1.2'}" list="gtiers" aria-label="Target"><datalist id="gtiers">${g === 'valorant' ? TIERS.map(t => `<option value="${t}">`).join('') : ''}</datalist>
        <input class="in" id="gd" type="date" aria-label="Deadline (optional)" title="Deadline (optional)" style="max-width:160px">
        <button class="btn pri" data-act="goal-add" data-g="${g}">Add goal</button></div></div>`;
}

const RECENT = 'atRecent';
function remember(g, id) {
  const r = JSON.parse(localStorage.getItem(RECENT) || '[]').filter(x => !(x.g === g && x.id === id));
  localStorage.setItem(RECENT, JSON.stringify([{ g, id }, ...r].slice(0, 12)));
}
function guessGame(q) {
  if (q.includes('#')) return 'valorant';
  if (/steamcommunity\.com\/profiles\/(\d{17})/.test(q) || /^\d{17}$/.test(q)) return null; // CS2 or Deadlock: ask
  if (/^\d{5,10}$/.test(q)) return 'deadlock';
  return 'deadlock'; // names: only Deadlock has a name search
}
function playersPage(ctx) {
  head('Players', [['Library'], ['Players']]);
  const recent = JSON.parse(localStorage.getItem(RECENT) || '[]');
  const g0 = sessionStorage.getItem('atPg') || 'cs2';
  view().innerHTML = `
    <div class="panel pad"><div class="row-flex">
      <div class="seg" id="pg">${Object.entries(GAMES).map(([g, x]) => `<button data-g="${g}" class="${g === g0 ? 'on' : ''}">${x.name}</button>`).join('')}</div>
      <input class="in grow" id="pq" placeholder="Steam64 ID, profile URL, name#tag or Deadlock name" autofocus>
      <button class="btn pri" data-act="lookup">${icon('search')} Look up</button></div>
      <div class="hint" style="margin-top:10px">CS2: Steam64 ID or steamcommunity.com/profiles/… link. Valorant: name#tag. Deadlock: Steam ID or player name. Teammates and enemies: open any match and click a player.</div>
      <div id="pres"></div></div>
    <div id="pfr">${S.friends.length ? `<div class="sec"><span class="label">Friends</span><span class="dim" style="font-size:12px">star a player on their page to add them</span></div>${friendsGrid()}` : ''}</div>
    <div id="plb">${leaderboard()}</div>
    <div class="sec"><span class="label">Compare two players</span><span class="dim" style="font-size:12px">uses the game picked above · leave the first empty for you</span></div>
    <div class="panel pad"><div class="row-flex"><input class="in grow" id="cmpA" list="cmpL" placeholder="You" autocomplete="off"><span class="dim">vs</span><input class="in grow" id="cmpB" list="cmpL" placeholder="Steam64 ID, name#tag or Deadlock ID" autocomplete="off"><button class="btn pri" data-act="cmp-go">${icon('compare')} Compare</button></div>
      <datalist id="cmpL">${[...S.friends, ...recent].filter((x, i, a) => a.findIndex(y => y.g === x.g && y.id === x.id) === i).map(x => `<option value="${esc(x.id)}" label="${esc((x.name || x.id) + ' · ' + GAMES[x.g].name)}">`).join('')}</datalist></div>
    ${recent.length ? `<div class="sec"><span class="label">Recent lookups</span><button class="btn" data-act="clear-recent">Clear</button></div>
      <div class="panel tbl-wrap"><table class="tbl"><tbody>${recent.map(r => `<tr class="click" data-href="#/p/${r.g}/${encodeURIComponent(r.id)}"><td style="width:110px"><span class="tag gtag" style="--c:${GAMES[r.g].c}">${GAMES[r.g].name}</span></td><td class="main mono">${esc(r.id)}</td><td class="r dim">${icon('search').replace('<svg', '<svg width="13" height="13" style="stroke:currentColor;fill:none;stroke-width:1.6"')}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  $('#pg').onclick = e => { const g = e.target.dataset.g; if (!g) return; sessionStorage.setItem('atPg', g); $('#pg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); };
  $('#pq').onkeydown = e => e.key === 'Enter' && lookup();
  const lbMe = Object.keys(GAMES).filter(g => ready(g) && myId(g)).map(g => fetchC(`prof:${g}:${myId(g)}`, () => P[g].profile(myId(g)), 600).catch(() => {}));
  loadFriends(ctx, () => { const el = $('#pfr'); if (el && S.friends.length) el.innerHTML = `<div class="sec"><span class="label">Friends</span><span class="dim" style="font-size:12px">star a player on their page to add them</span></div>${friendsGrid()}`; });
  Promise.allSettled(lbMe).then(() => ctx.alive() && $('#plb') && ($('#plb').innerHTML = leaderboard()));
}
// Friend leaderboard: you and your friends per game from cached profiles, last 20 matches, sortable.
const lbRank = (g, d) => g === 'cs2' ? parseInt(String(d.rank).replace(/\D/g, '')) || 0 : g === 'valorant' ? (tierIdx(d.rank) + 1) * 100 + (d.rrIn || 0) : d.badge || 0;
function leaderboard() {
  const g = sessionStorage.getItem('atLb') || Object.keys(GAMES).find(x => S.friends.some(f => f.g === x)) || 'cs2', by = sessionStorage.getItem('atLbBy') || 'rank';
  const ppl = [...(myId(g) ? [{ id: myId(g), me: true }] : []), ...S.friends.filter(f => f.g === g)].map(x => { const d = cget(`prof:${g}:${x.id}`)?.data, l = d?.matches.slice(0, 20) || [];
    return d && { ...x, d, rank: lbRank(g, d), kd: sum(l, m => m.k) / Math.max(sum(l, m => m.d), 1), wr: l.length ? l.filter(m => m.res === 'W').length / l.length * 100 : -1, n: l.length, rr: sum((d.rr || []).filter(y => y.t > Date.now() - 7 * 864e5), y => y.d || 0) }; }).filter(Boolean).sort((a, b) => b[by] - a[by]);
  if (!S.friends.length) return '';
  const th = (k, t) => `<th class="r"><button class="lb-h${by === k ? ' on' : ''}" data-act="lb-sort" data-k="${k}">${t}${by === k ? ' ▼' : ''}</button></th>`;
  return `<div class="sec"><span class="label">Leaderboard</span><div class="seg">${Object.entries(GAMES).map(([x, v]) => `<button class="${x === g ? 'on' : ''}" data-act="lb-game" data-g="${x}">${v.name}</button>`).join('')}</div></div>
    ${ppl.length ? `<div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Player</th>${th('rank', g === 'deadlock' ? 'Badge' : 'Rank')}${th('kd', 'K/D')}${th('wr', 'Win rate')}${g === 'valorant' ? th('rr', 'RR · 7 days') : ''}${th('n', 'Matches')}</tr></thead><tbody>
    ${ppl.map((x, i) => `<tr class="click${x.me ? ' me' : ''}" data-href="#/${x.me ? g : `p/${g}/${encodeURIComponent(x.id)}`}"><td class="mono dim">${i + 1}</td><td class="main">${esc(x.d.name)}${x.me ? ' <span class="tag">you</span>' : ''}</td>
      <td class="r">${g === 'valorant' ? rankImg(x.d.rank) + esc(x.d.rank) : g === 'deadlock' ? esc(x.d.tiles.find(t => t[0] === 'Badge')?.[1] || '—') : esc(x.d.rank)}</td><td class="r mono">${f(x.kd, 2)}</td><td class="r mono">${x.wr < 0 ? '—' : f(x.wr) + '%'}</td>${g === 'valorant' ? `<td class="r mono ${x.rr > 0 ? 'w' : x.rr < 0 ? 'l' : ''}">${x.rr > 0 ? '+' : ''}${x.rr}</td>` : ''}<td class="r mono">${x.n}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="panel pad hint">No ${GAMES[g].name} friends loaded yet. Star a player on their page to add them.</div>`}`;
}
async function lookup(q = $('#pq')?.value.trim(), g = sessionStorage.getItem('atPg') || 'cs2') {
  if (!q) return;
  const url = q.match(/(\d{17})/);
  if (q.includes('#')) g = 'valorant';
  if (g === 'valorant') return q.includes('#') ? go(`#/p/valorant/${encodeURIComponent(q)}`) : toast('Valorant needs name#tag', { bad: true });
  if (url) return go(`#/p/${g}/${url[1]}`);
  if (g === 'cs2') return toast('CS2 lookup needs a Steam64 ID or profile link', { bad: true });
  if (/^\d+$/.test(q)) return go(`#/p/deadlock/${q}`);
  const box = $('#pres');
  if (box) box.innerHTML = '<div class="skel" style="margin-top:14px;width:30%"></div>';
  try {
    const res = await get(`${DLA}/players/steam-search?search_query=${encodeURIComponent(q)}&limit=12`);
    if (box) box.innerHTML = res.length ? `<table class="tbl" style="margin-top:12px"><tbody>${res.map(p => `<tr class="click" data-href="#/p/deadlock/${p.account_id}"><td style="width:40px"><img src="${esc(p.avatar)}" width="24" height="24" style="border-radius:4px;display:block" alt=""></td><td class="main">${esc(p.personaname)}</td><td class="mono dim">${p.account_id}</td></tr>`).join('')}</tbody></table>` : '<div class="hint" style="margin-top:12px">No Deadlock players found</div>';
  } catch (e) { if (box) box.innerHTML = `<div class="err" style="margin-top:12px">${esc(e.message)}</div>`; }
}

function sessionStart() {
  const d = new Date(); d.setHours(S.resetHour, 0, 0, 0);
  if (d > new Date()) d.setDate(d.getDate() - 1);
  return d.getTime();
}
const ovErr = {}; // overview: why a game's card has no data (cleared when it loads)
function overview(ctx) {
  head('Overview', [['All Tracker']]);
  let paint = () => {
    if (!ctx.alive()) return;
    const since = sessionStart(), cards = [], recent = [], sessM = [];
    let sW = 0, sL = 0;
    const sess = Object.keys(GAMES).map(g => {
      const d = ready(g) && cget(`prof:${g}:${myId(g)}`)?.data;
      if (!ready(g)) { cards.push(`<a class="gcard" style="--c:${GAMES[g].c}" href="#/settings"><div class="top"><span class="label">${GAMES[g].name}</span><span class="tag">set up</span></div><div class="mut">Connect your account to see rank, K/D and matches here.</div><span class="btn" style="margin-top:auto;align-self:flex-start">${icon('gear')} Set up</span></a>`); return ''; }
      if (!d) { cards.push(`<a class="gcard" style="--c:${GAMES[g].c}" href="#/${g}"><div class="top"><span class="label">${GAMES[g].name}</span>${ovErr[g] ? '<span class="tag">not loaded</span>' : ''}</div>${ovErr[g] ? `<div class="mut">${esc(ovErr[g])}</div>` : '<div class="skel" style="width:50%;height:20px"></div><div class="skel"></div>'}</a>`); return ''; } // failed: say so, no endless shimmer
      const l20 = d.matches.slice(0, 20), s = d.matches.filter(m => m.t >= since), W = s.filter(m => m.res === 'W').length, L = s.filter(m => m.res === 'L').length;
      sW += W; sL += L; sessM.push(...s);
      d.matches.slice(0, 5).forEach(m => recent.push({ ...m, g }));
      cards.push(`<a class="gcard" style="--c:${GAMES[g].c}" href="#/${g}"><div class="top"><span class="label" style="color:${GAMES[g].c}">${GAMES[g].name}</span>${live[g] ? '<span class="live-h">live</span>' : `<span class="dim mono" style="font-size:11px">${l20[0] ? ago(l20[0].t) : ''}</span>`}</div>
        <div><div class="rank">${g === 'valorant' ? rankImg(d.rank) : ''}${esc(d.rank)}</div><div class="mono dim" style="font-size:12px">${esc(d.name)}</div></div>
        <div class="nums"><div><span class="k">K/D</span><b>${l20.length ? kd(sum(l20, m => m.k), sum(l20, m => m.d)) : '—'}</b></div><div><span class="k">Win</span><b>${l20.length ? f(l20.filter(m => m.res === 'W').length / l20.length * 100) + '%' : '—'}</b></div><div><span class="k" title="your last match">Last ${statLabel[g]}</span><b>${esc(l20[0]?.stat ?? '—')}</b></div>${isApp ? `<div><span class="k" title="counted while the app runs">Today</span><b>${hm(playGet()[playDay(Date.now())]?.[g] || 0)}</b></div>` : ''}</div>
        ${g === 'valorant' && valAccs().length > 1 ? `<div class="accrow">${valAccs().filter(n => n !== S.valName).map(n => `<span data-vacc="${esc(n)}" title="${esc(n)}">${esc(accLabel(n))} <b>…</b></span>`).join('')}</div>` : ''}
        ${formStrip(d.matches)}</a>`);
      const rr = g === 'valorant' && d.rr ? sum(d.rr.filter(x => x.t >= since), x => x.d) : null;
      return s.length ? `<tr><td><span class="tag gtag" style="--c:${GAMES[g].c}">${GAMES[g].name}</span></td><td class="mono r">${s.length}</td><td class="mono r"><span class="w">${W}</span> – <span class="l">${L}</span>${s.length - W - L ? ` – <span class="dim" title="draws">${s.length - W - L}</span>` : ''}</td><td class="mono r">${kd(sum(s, m => m.k), sum(s, m => m.d))}</td><td class="mono r">${rr == null ? '—' : `<span class="${rr >= 0 ? 'w' : 'l'}">${rr > 0 ? '+' : ''}${rr} RR</span>`}</td></tr>` : '';
    }).join('');
    recent.sort((a, b) => b.t - a.t); sessM.sort((a, b) => b.t - a.t);
    const ri = sessM.findIndex(m => m.res !== sessM[0].res), run = ri < 0 ? sessM.length : ri; // current streak this session, all games
    const mood = run >= 3 && sessM[0].res === 'L' ? `<div class="note l">${run} losses in a row. Take five: water, stretch, then queue again.</div>` : run >= 3 && sessM[0].res === 'W' ? `<div class="note w">${run} wins in a row. You're on fire, keep it going.</div>` : '';
    const none = !Object.keys(GAMES).some(ready);
    view().innerHTML = blocks('ov', [['cards', 'Game cards', none ? `<div class="panel welcome"><div class="brand-mark"></div><h2>Welcome to All Tracker</h2><p class="mut">Connect CS2, Valorant or Deadlock to see your rank, form, sessions and every match in one place.</p><div class="row-flex">${Object.keys(GAMES).map(g => `<a class="btn" style="--c:${GAMES[g].c}" href="#/settings"><i class="gdot"></i>${GAMES[g].name}</a>`).join('')}</div></div>` : `<div class="ov">${cards.join('')}</div>`],
      ['friends', 'Friends', S.friends.length ? `<div class="sec"><span class="label">Friends</span><a class="dim" href="#/players" style="font-size:12px">Players</a></div>${friendsGrid()}` : ''], ['session', 'Session', none ? '' : `
      <div class="sec"><span class="label">Session · since ${new Date(since).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span><span class="mono" style="font-size:12px"><span class="w">${sW}W</span> <span class="l">${sL}L</span>${sessM.length - sW - sL ? ` <span class="dim">${sessM.length - sW - sL}D</span>` : ''}</span></div>
      ${mood}${sess ? `<div class="panel tbl-wrap"><table class="tbl"><thead><tr><th>Game</th><th class="r">Matches</th><th class="r">W – L</th><th class="r">K/D</th><th class="r">Rank change</th></tr></thead><tbody>${sess}</tbody></table></div>` : '<div class="panel empty">No matches this session yet. Go play.</div>'}
`], ['week', 'This week', weekRecap()], ['badges', 'Achievements', badgesView()], ['recent', 'Recent activity', none ? '' : `
      <div class="sec"><span class="label">Recent activity</span></div>
      ${recent.length ? `<div class="panel tbl-wrap"><table class="tbl"><tbody>${recent.slice(0, 10).map(m => `<tr class="click" data-href="#/${m.g}/match/${encodeURIComponent(m.id)}"><td class="res"><i class="${m.res}"></i></td><td style="width:100px"><span class="tag gtag" style="--c:${GAMES[m.g].c}">${GAMES[m.g].name}</span></td><td class="main">${esc(m.title)}</td><td class="r mono">${esc(m.score)}</td><td class="r mono">${m.k ?? '—'}/${m.d ?? '—'}/${m.a ?? '—'}</td><td class="r dim">${ago(m.t)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="panel empty">Nothing yet</div>'}`]]);
  };
  const paint0 = paint; paint = () => { paint0(); fillAccRanks(view()); };
  paint(); loadFriends(ctx, paint);
  const due = Object.keys(GAMES).filter(ready);
  Promise.allSettled(due.map(g => fetchC(`prof:${g}:${myId(g)}`, () => P[g].profile(myId(g)), S.refresh).then(d => (checkNew(g, d), d)))).then(r => {
    r.forEach((x, i) => { delete ovErr[due[i]]; if (x.status === 'rejected') ovErr[due[i]] = /fetch|network|timed? ?out|abort/i.test(x.reason.message) ? 'No connection to the stats service' : x.reason.message.replace(GAMES[due[i]].name + ': ', ''); });
    paint(); markSync(Date.now());
    due.forEach(g => ovErr[g] && ctx.alive() && toast(`${GAMES[g].name}: ${ovErr[g]}`, { bad: true }));
  });
}

// ---------- achievements (Steam-style): progress from saved match history, play time and profiles.
// Each: [key, icon, title, description, tier, game|'', progress(X) -> [now, goal], hidden]. Unlock time is when the app first saw it.
// Tiers stand in for Steam's global unlock %, which the app can't know.
const TIER = { c: ['Common', '#8e8e93'], r: ['Rare', '#0a84ff'], e: ['Epic', '#bf5af2'], l: ['Legendary', '#ff9f0a'] };
const wins = ms => ms.filter(m => m.res === 'W').length, any = (ms, fn) => [ms.some(fn) ? 1 : 0, 1];
const ACH = [
  ['first', '🎯', 'First Blood', 'Win your first match', 'c', '', X => [Math.min(wins(X.all), 1), 1]],
  ['m10', '🎮', 'Warming Up', 'Play 10 matches', 'c', '', X => [X.all.length, 10]],
  ['m100', '🕹️', 'Regular', 'Play 100 matches', 'r', '', X => [X.all.length, 100]],
  ['m500', '🏟️', 'No-Lifer', 'Play 500 matches', 'e', '', X => [X.all.length, 500]],
  ['m1000', '👑', 'Living Legend', 'Play 1,000 matches', 'l', '', X => [X.all.length, 1000]],
  ['w50', '✌️', 'Winner', 'Win 50 matches', 'r', '', X => [wins(X.all), 50]],
  ['w250', '🏆', 'Champion', 'Win 250 matches', 'e', '', X => [wins(X.all), 250]],
  ['s5', '🔥', 'Hot Streak', 'Win 5 matches in a row', 'r', '', X => [streak(X.all), 5]],
  ['s10', '☄️', 'Unstoppable', 'Win 10 matches in a row', 'l', '', X => [streak(X.all), 10]],
  ['day10', '🏃', 'Marathon', 'Play 10 matches in one day', 'r', '', X => [Math.max(0, ...Object.values(X.perDay)), 10]],
  ['days30', '📅', 'Committed', 'Play on 30 different days', 'e', '', X => [Object.keys(X.perDay).length, 30]],
  ['h10', '⏱️', 'Getting Comfortable', 'Play 10 hours (counted by the app)', 'c', '', X => [Math.floor(X.sec / 3600), 10]],
  ['h100', '⌛', 'Dedicated', 'Play 100 hours (counted by the app)', 'e', '', X => [Math.floor(X.sec / 3600), 100]],
  ['all3', '🌐', 'All-Rounder', 'Win in CS2, Valorant and Deadlock', 'e', '', X => [['cs2', 'valorant', 'deadlock'].filter(g => X.by[g].some(m => m.res === 'W')).length, 3]],
  ['k30', '💥', 'Fragger', 'Get 30 kills in one match', 'r', '', X => any(X.all, m => m.k >= 30)],
  ['k40', '🌋', 'Massacre', 'Get 40 kills in one match', 'l', '', X => any(X.all, m => m.k >= 40)],
  ['kd3', '🧼', 'Clean Game', 'K/D of 3 or more with 15+ kills', 'r', '', X => any(X.all, m => m.k >= 15 && m.k / Math.max(m.d, 1) >= 3)],
  ['night', '🦉', 'Night Owl', 'Win a match between 2 and 5 AM', 'r', '', X => any(X.all, m => m.res === 'W' && new Date(m.t).getHours() >= 2 && new Date(m.t).getHours() < 5), true],
  ['ace', '🃏', 'Ace', 'Kill the whole enemy team in one round', 'e', 'valorant', X => any(X.by.valorant, m => m.deep?.mk?.[2])],
  ['k4x10', '🎰', 'Four of a Kind', 'Get 10 four-kill rounds', 'r', 'valorant', X => [sum(X.by.valorant, m => m.deep?.mk?.[1] || 0), 10]],
  ['c13', '🧊', 'Ice Cold', 'Win a 1v3 clutch', 'e', 'valorant', X => any(X.by.valorant, m => m.deep?.clx?.slice(2).some(x => x[0]))],
  ['c15', '😱', 'The Impossible', 'Win a 1v5 clutch', 'l', 'valorant', X => any(X.by.valorant, m => m.deep?.clx?.[4]?.[0]), true],
  ['ag5', '🎭', 'Flex Player', 'Win with 5 different agents', 'r', 'valorant', X => [new Set(X.by.valorant.filter(m => m.res === 'W').map(m => m.title.split(' · ')[1])).size, 5]],
  ['dia', '💎', 'Diamond Hands', 'Reach Diamond in Valorant', 'e', 'valorant', X => [Math.max(0, Math.min(tierIdx(X.prof.valorant?.rank || '') - 14, 1)), 1]],
  ['p15', '⭐', 'Premier Pro', 'Reach 15,000 Premier rating', 'e', 'cs2', X => [Math.min(Math.max(0, ...X.by.cs2.map(m => m.rank || 0)), 15000), 15000]],
  ['p20', '🌟', 'Premier Elite', 'Reach 20,000 Premier rating', 'l', 'cs2', X => [Math.min(Math.max(0, ...X.by.cs2.map(m => m.rank || 0)), 20000), 20000]],
  ['cs50', '🔫', 'Global Offensive', 'Win 50 CS2 matches', 'r', 'cs2', X => [wins(X.by.cs2), 50]],
  ['dl25', '🔮', 'Soul Collector', 'Win 25 Deadlock matches', 'r', 'deadlock', X => [wins(X.by.deadlock), 25]],
];
// Longest win streak in time order.
const streak = ms => { let best = 0, run = 0; for (const m of [...ms].sort((a, b) => a.t - b.t)) { run = m.res === 'W' ? run + 1 : 0; best = Math.max(best, run); } return best; };
// Every achievement with progress and unlock time; stores new unlocks and pops the Steam-style toast for them.
function achState() {
  const by = Object.fromEntries(Object.keys(GAMES).map(g => [g, hist(g)])), all = Object.values(by).flat(), perDay = {};
  for (const m of all) perDay[dayKey(m.t)] = (perDay[dayKey(m.t)] || 0) + 1;
  const X = { by, all, perDay, sec: sum(Object.values(playGet()), d => sum(Object.values(d), x => x)), prof: Object.fromEntries(Object.keys(GAMES).map(g => [g, cget(`prof:${g}:${myId(g)}`)?.data])) };
  const first = !S.ach, got = { ...(Array.isArray(S.badges) ? Object.fromEntries(S.badges.map(k => [k, 0])) : {}), ...S.ach }; // 0 = unlocked before dates were kept
  const list = ACH.map(([k, ic, t, desc, tier, g, fn, hidden]) => { const [n, goal] = fn(X), done = n >= goal; return { k, ic, t, desc, tier, g, hidden, n: Math.min(n, goal), goal, done, at: got[k] }; });
  const fresh = list.filter(a => a.done && !(a.k in got));
  if (first && !all.length) return list; // stats not loaded yet: wait, so what you already earned doesn't pop up all at once
  if (fresh.length || first) { fresh.forEach(a => (got[a.k] = Date.now())); S.ach = got; delete S.badges; saveS(); if (!first) { fresh.slice(0, 3).forEach((a, i) => setTimeout(() => achPop(a), i * 5500)); if (fresh.length > 3) toast(`+${fresh.length - 3} more achievements unlocked`, { action: { label: 'See all', fn: () => go('#/achievements') } }); } }
  list.forEach(a => (a.at = got[a.k]));
  return list;
}
// Bottom-right popup like Steam's overlay.
function achPop(a) {
  const el = document.createElement('div'); el.className = 'ach-pop'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="ach-ic" style="--t:${TIER[a.tier][1]}">${a.ic}</span><div><small>Achievement unlocked</small><b>${esc(a.t)}</b><span>${esc(a.desc)}</span></div>`;
  document.body.append(el); setTimeout(() => el.classList.add('out'), 5000); setTimeout(() => el.remove(), 5600);
}
const achRow = a => { const hid = a.hidden && !a.done, pct = a.goal ? a.n / a.goal * 100 : 0;
  return `<div class="ach${a.done ? ' on' : ''}"><span class="ach-ic" style="--t:${TIER[a.tier][1]}">${hid ? '❔' : a.ic}</span>
    <div class="ach-b"><b>${hid ? 'Hidden achievement' : esc(a.t)}</b><span>${hid ? 'Keep playing to find out.' : esc(a.desc)}</span>
      ${!a.done && !hid && a.goal > 1 ? `<div class="ach-p"><div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div><small class="mono">${a.n.toLocaleString()} / ${a.goal.toLocaleString()}</small></div>` : ''}</div>
    <div class="ach-r"><span class="ach-t" style="color:${TIER[a.tier][1]}">${TIER[a.tier][0]}</span>${a.g ? `<span class="tag gtag" style="--c:${GAMES[a.g].c}">${GAMES[a.g].name}</span>` : ''}
      <small class="dim">${a.done ? (a.at ? 'Unlocked ' + fmtD({ day: 'numeric', month: 'short', year: 'numeric' }).format(a.at) : 'Unlocked') : hid ? '' : Math.round(pct) + '%'}</small></div></div>`; };
const achHead = list => { const n = list.filter(a => a.done).length;
  return `<div class="panel pad ach-sum"><div><b>${n}</b> of ${list.length} achievements unlocked <span class="dim">(${Math.round(n / list.length * 100)}%)</span></div><div class="bar"><i style="width:${n / list.length * 100}%"></i></div></div>`; };
// Overview block: totals, latest unlocks and the closest ones to get.
function badgesView() {
  const list = achState(), recent = list.filter(a => a.done).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
  const near = list.filter(a => !a.done && !a.hidden).sort((a, b) => b.n / b.goal - a.n / a.goal).slice(0, 3);
  return `<div class="sec"><span class="label">Achievements</span><a class="dim" href="#/achievements" style="font-size:12px">See all ${list.length}</a></div>${achHead(list)}
    <div class="charts bd" style="--g:2;margin-top:10px"><div class="panel ach-list"><div class="ach-h">Recently unlocked</div>${recent.map(achRow).join('') || '<div class="hint pad">None yet. Win a match!</div>'}</div>
    <div class="panel ach-list"><div class="ach-h">Almost there</div>${near.map(achRow).join('')}</div></div>`;
}
function achPage(ctx, f = 'all') {
  head('Achievements', [['Library'], ['Achievements']], 'var(--orange)');
  const list = achState(), show = list.filter(a => f === 'all' || (f === 'done' ? a.done : f === 'todo' ? !a.done : a.g === f))
    .sort((a, b) => b.done - a.done || (b.done ? (b.at || 0) - (a.at || 0) : b.n / b.goal - a.n / a.goal));
  view().innerHTML = achHead(list) + `<div class="seg" style="margin:14px 0">${[['all', 'All'], ['done', 'Unlocked'], ['todo', 'Locked'], ['cs2', 'CS2'], ['valorant', 'Valorant'], ['deadlock', 'Deadlock']].map(([k, l]) => `<button class="${k === f ? 'on' : ''}" data-href="#/achievements${k === 'all' ? '' : '/' + k}">${l}</button>`).join('')}</div>
    <div class="panel ach-list">${show.map(achRow).join('') || '<div class="hint pad">Nothing here yet.</div>'}</div>
    <div class="hint" style="margin-top:10px">Counted from matches the app has saved and play time it measured. Unlock dates are when the app first saw them.</div>`;
}

// ---------- replays
let reps = [], rf = { q: '', game: 'all', sort: 'modified', desc: true }, editing = null, dlPoll;
// Starred replays are never auto-deleted. Keyed by game/dir/name.
const repKey = r => `${r.game}/${r.dir}/${r.name}`, stars = new Set(JSON.parse(localStorage.getItem('atStars') || '[]'));
const saveStars = () => lsSet('atStars', JSON.stringify([...stars]));
const oldReps = () => S.repKeepDays ? reps.filter(r => !stars.has(repKey(r)) && r.modified * 1000 < Date.now() - S.repKeepDays * 864e5) : [];
async function cleanReps(auto) {
  const old = oldReps(); if (!old.length) return auto || toast('Nothing to clean');
  if (!auto && !confirm(`Delete ${old.length} replays older than ${S.repKeepDays} days (${(sum(old, r => r.size) / 1e9).toFixed(1)} GB)? Starred replays are kept.`)) return;
  let n = 0; for (const r of old) n += await api('/replays/delete', r).then(() => 1, () => 0);
  toast(`Deleted ${n} old replay${n === 1 ? '' : 's'}, freed ${(sum(old, r => r.size) / 1e9).toFixed(1)} GB`);
  reps = await api('/replays').catch(() => reps); repList();
}
const cmdFor = r => `playdemo ${r.dir ? r.dir + '/' : ''}${r.name.replace(/\.dem$/, '')}`;
function replaysPage(ctx) {
  head('Replays', [['Library'], ['Replays']]);
  if (!isApp) return (view().innerHTML = '<div class="panel empty">The replay manager needs the All Tracker PC app (it reads your game folders).</div>');
  view().innerHTML = `
    <div class="panel pad"><div class="label" style="margin-bottom:10px">Download</div>
      <div class="row-flex"><input class="in grow" id="dlUrl" placeholder="Paste a demo link (replay###.valve.net/…) or a Deadlock match ID"><button class="btn pri" data-act="dl-url">${icon('download')} Download</button></div>
      <div class="hint" style="margin-top:8px">CS2: copy the demo download link from Leetify or the match page of your tracker. Deadlock: a match ID is enough. Files go to the game's replays folder.</div>
      <div id="dls"></div></div>
    <div class="sec"><span class="label" id="repSum">Library</span><div class="row-flex"><input class="in" id="rq" type="search" placeholder="Search" value="${esc(rf.q)}" style="width:220px">
      <div class="seg" id="rg">${['all', 'cs2', 'deadlock'].map(g => `<button data-g="${g}" class="${rf.game === g ? 'on' : ''}">${GAMES[g]?.name || 'All'}</button>`).join('')}</div></div></div>
    <div class="panel tbl-wrap" id="rl"><div class="pad"><div class="skel" style="width:30%"></div></div></div>
    <div class="hint" style="margin-top:10px">Copy command, then in game open the console and paste. Launch starts the game with the replay (close the game first).</div>
    <div class="sec"><span class="label">Cleanup</span></div>
    <div class="fields" style="max-width:none"><label class="field"><span>Auto-delete replays older than</span><select class="in" id="keep">${[[0, 'Never'], [7, '7 days'], [14, '14 days'], [30, '30 days'], [60, '60 days']].map(([v, t]) => `<option value="${v}" ${S.repKeepDays === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="field"><span class="hint">Starred replays are always kept. Runs when you open this page.</span><div class="row-flex" style="justify-content:flex-end"><span class="dim" id="oldN"></span><button class="btn" data-act="rep-clean">${icon('trash')} Clean now</button></div></div></div>`;
  $('#keep').onchange = e => { S.repKeepDays = +e.target.value; saveS(); repList(); };
  $('#rq').oninput = e => { rf.q = e.target.value; repList(); };
  $('#rg').onclick = e => { const g = e.target.dataset.g; if (!g) return; rf.game = g; $('#rg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); repList(); };
  $('#dlUrl').onkeydown = e => e.key === 'Enter' && dlUrl();
  loadReps(ctx); pollDl();
}
async function loadReps(ctx) {
  dlById = null;
  try { reps = await api('/replays'); } catch (e) { $('#rl').innerHTML = `<div class="pad err">${esc(e.message)}</div>`; return; }
  if (ctx.alive() && editing === null) repList();
  if (ctx.alive() && oldReps().length) cleanReps(true);
}
// Deadlock demos are named by match id: show hero and result from your saved matches.
let dlById = null;
const repLabel = r => { if (r.game !== 'deadlock') return ''; const id = (r.name.match(/(\d{6,})\.dem$/) || [])[1], m = id && (dlById ??= Object.fromEntries(hist('deadlock').map(x => [String(x.id), x])))[id];
  return m ? `<b>${esc(m.title)}</b> <span class="${m.res === 'W' ? 'w' : 'l'}">${m.res === 'W' ? 'Win' : 'Loss'}</span> · ` : ''; };
function repList() {
  const el = $('#rl'); if (!el) return;
  const gb = a => (sum(a, r => r.size) / 1e9).toFixed(1);
  $('#repSum').textContent = `Library · ${reps.length} replays · ${gb(reps)} GB`;
  const old = oldReps(); $('#oldN').textContent = old.length ? `${old.length} old · ${gb(old)} GB` : '';
  const q = rf.q.toLowerCase(), k = rf.sort, dir = rf.desc ? -1 : 1;
  const rows = reps.map((r, i) => ({ ...r, i })).filter(r => (rf.game === 'all' || r.game === rf.game) && r.name.toLowerCase().includes(q)).sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * dir);
  const th = (key, label, cls = '') => `<th class="sort ${cls} ${k === key ? 'on' : ''}" data-sort="${key}">${label}${k === key ? (rf.desc ? ' ↓' : ' ↑') : ''}</th>`;
  el.innerHTML = rows.length ? `<table class="tbl"><thead><tr><th></th>${th('name', 'Name')}${th('size', 'Size', 'r')}${th('modified', 'Date', 'r hide-s')}<th class="r">Actions</th></tr></thead><tbody>
    ${rows.map(r => `<tr data-i="${r.i}"> <td style="width:118px"><button class="ib star${stars.has(repKey(r)) ? ' on' : ''}" data-act="rep-star" title="Star (never auto-delete)" aria-label="Star" aria-pressed="${stars.has(repKey(r))}">${icon('star')}</button> <span class="tag gtag" style="--c:${GAMES[r.game].c}">${GAMES[r.game].name}</span></td>
      <td class="main">${editing === r.i ? `<input class="in" id="rn" value="${esc(r.name.replace(/\.dem$/, ''))}" style="width:100%;height:28px" aria-label="New name">` : `${repLabel(r)}<span title="${esc(r.name)}"${repLabel(r) ? ' class="dim"' : ''}>${esc(r.name.replace(/\.dem$/, ''))}</span>${r.dir ? ' <span class="dim">replays/</span>' : ''}`}</td>
      <td class="r mono">${(r.size / 1e6).toFixed(0)} MB</td><td class="r mono dim hide-s">${date(r.modified * 1000)}</td>
      <td><div class="acts"><button class="btn" data-act="rep-copy" title="Copy playdemo command">${icon('terminal')} Copy command</button>${ib('play', 'rep-play', 'Launch game with replay (game must be closed)')}${ib('edit', 'rep-rename', 'Rename')}${ib('folder', 'rep-show', 'Show in folder')}<button class="ib danger" data-act="rep-delete" title="Delete" aria-label="Delete">${icon('trash')}</button></div></td></tr>`).join('')}
    </tbody></table>` : `<div class="empty">${reps.length ? 'No replays match' : 'No replays found in your CS2 or Deadlock folders'}</div>`;
  const rn = $('#rn');
  if (rn) {
    rn.focus(); rn.select();
    rn.onkeydown = async e => {
      if (e.key === 'Escape') { editing = null; return repList(); }
      if (e.key !== 'Enter') return;
      try { const r = reps[editing], to = rn.value.trim(); await api('/replays/rename', { ...r, to }); if (stars.delete(repKey(r))) { stars.add(repKey({ ...r, name: to.endsWith('.dem') ? to : to + '.dem' })); saveStars(); } editing = null; toast('Renamed'); loadReps(ctxNow()); } catch (err) { toast(err.message, { bad: true }); }
    };
    rn.onblur = () => setTimeout(() => { if (editing !== null && document.activeElement !== rn) { editing = null; repList(); } }, 150);
  }
}
async function dlUrl() {
  const v = $('#dlUrl').value.trim();
  if (!v) return;
  try {
    if (/^\d+$/.test(v)) await dlMatch(v);
    else await api('/replays/download', { game: /\/1422450\//.test(v) ? 'deadlock' : 'cs2', url: v });
    $('#dlUrl').value = ''; toast('Download started'); pollDl();
  } catch (e) { toast(e.message, { bad: true }); }
}
async function dlMatch(id) {
  const s = await get(`${DLA}/matches/${id}/salts`);
  if (!s.demo_url) throw new Error('Replay not available for this match');
  await api('/replays/download', { game: 'deadlock', url: s.demo_url, name: `${id}.dem` });
}
async function pollDl() {
  clearTimeout(dlPoll);
  let list = [];
  try { list = await api('/downloads'); } catch { return; }
  const box = $('#dls'), active = list.some(d => d.state === 'downloading');
  if (box) box.innerHTML = list.slice().reverse().slice(0, 5).map(d => {
    const pct = d.state === 'done' ? 100 : d.total ? (d.done / d.total) * 100 : 0;
    return `<div class="dl"><div><div class="main" style="font-weight:500">${esc(d.name)}</div><div class="${d.state.startsWith('error') ? 'err' : 'dim mono'}" style="font-size:11px">${esc(d.state === 'downloading' ? `${(d.done / 1e6).toFixed(0)} / ${(d.total / 1e6).toFixed(0)} MB` : d.state)}</div></div>
      <div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="r mono dim" style="text-align:right">${f(pct)}%</div></div>`;
  }).join('');
  if (list.some(d => d.state === 'done' && !d.seen)) { d0: for (const d of list) if (d.state === 'done' && !seenDl.has(d.id)) { seenDl.add(d.id); toast(`Downloaded ${d.name}`); if ($('#rl')) loadReps(ctxNow()); break d0; } }
  if (active) dlPoll = setTimeout(pollDl, 1000);
}
const seenDl = new Set();

// ---------- tools
// CS2 music auto-pause: off by default. Pauses whatever plays (Spotify, browser…) while you're alive in a round.
function musicTool() {
  const html = `<div class="fields" style="max-width:none">
      <label class="field"><span>Music only when dead</span><input type="checkbox" class="switch" id="mOn" ${S.musicDead ? 'checked' : ''} ${isApp ? '' : 'disabled'}></label>
      <div class="field"><span>Status</span><span id="mState" class="mut"></span></div>
      <div class="field"><span>Test</span><div class="row-flex"><button class="btn" id="mPause">Pause music</button><button class="btn" id="mPlay">Resume music</button><span class="hint">Resume only restarts what this app paused.</span></div></div></div>
    <div class="panel pad" style="margin-top:14px"><div class="label">How it works</div><ul class="hint" style="margin:8px 0 0;padding-left:18px;line-height:1.7">
      <li>While you're alive in a live CS2 round, music from any app (Spotify, YouTube in a browser, …) is paused.</li>
      <li>It resumes when you die, the round ends, or you leave the match. Music you paused yourself stays paused.</li>
      <li>Uses CS2 Game State Integration (set up automatically) and Windows media controls. CS2 only: Valorant doesn't report deaths.</li></ul></div>`;
  return { html, mount() {
    musicState();
    if (!isApp) return ($('#mState').textContent = 'Needs the All Tracker PC app.');
    $('#mOn').onchange = e => { S.musicDead = e.target.checked; saveS(); if (!S.musicDead) music(false); musicState(); };
    $('#mPause').onclick = () => api('/media', 'pause').then(() => toast('Paused')).catch(e => toast(e.message, { bad: true }));
    $('#mPlay').onclick = () => api('/media', 'play').then(() => toast('Resumed what was paused')).catch(e => toast(e.message, { bad: true }));
  } };
}
const musicState = () => { const el = $('#mState'); if (!el || !isApp) return; el.textContent = !S.musicDead ? 'Off' : quiet ? 'Music paused: you\'re alive in a round' : live.cs2 ? 'Music playing: dead, round over or warmup' : 'On · waiting for a CS2 match'; };
function sensTool() {
  const YAW = { CS2: 0.022, Valorant: 0.07, Deadlock: 0.044, 'Apex Legends': 0.022, 'Overwatch 2': 0.0066, 'Call of Duty': 0.0066, 'Team Fortress 2': 0.022 };
  const st = JSON.parse(localStorage.getItem('atSens') || '{"g":"CS2","s":1.2,"dpi":800}');
  const html = `<div class="panel pad"><div class="row-flex">
      <label class="label">From</label><select class="in" id="sg">${Object.keys(YAW).map(g => `<option ${g === st.g ? 'selected' : ''}>${g}</option>`).join('')}</select>
      <label class="label">Sensitivity</label><input class="in mono" id="ss" type="number" step="0.001" value="${st.s}" style="width:110px">
      <label class="label">DPI</label><input class="in mono" id="sd" type="number" step="50" value="${st.dpi}" style="width:100px"></div>
      <div class="readouts" style="margin-top:14px" id="sro"></div></div>
    <div class="sec"><span class="label">Same feel in other games</span><span class="dim mono" style="font-size:11px">click a value to copy</span></div>
    <div class="panel tbl-wrap"><table class="tbl sens-out"><thead><tr><th>Game</th><th class="r">Sensitivity</th><th class="r">at DPI</th><th class="r">cm/360</th></tr></thead><tbody id="sout"></tbody></table></div>
    <div class="hint" style="margin-top:10px">Converted by yaw (degrees per count) so a full turn takes the same mouse distance. Deadlock yaw 0.044, Valorant 0.07, CS2 0.022.</div>`;
  return { html, mount() {
    const calc = () => {
      const g = $('#sg').value, s = +$('#ss').value || 0, dpi = +$('#sd').value || 0;
      localStorage.setItem('atSens', JSON.stringify({ g, s, dpi }));
      const deg = s * YAW[g] * dpi, cm = deg ? 360 / deg * 2.54 : 0;
      $('#sro').innerHTML = [['cm / 360', f(cm, 1)], ['in / 360', f(cm / 2.54, 1)], ['eDPI', f(s * dpi, 0)], ['Degrees / inch', f(deg, 1)]].map(([k, v]) => `<div class="ro"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
      $('#sout').innerHTML = Object.entries(YAW).filter(([n]) => n !== g).map(([n, y]) => { const v = (s * YAW[g] / y); return `<tr class="click" data-act="copy-val" data-v="${v.toFixed(4)}"><td>${n}</td><td class="r mono">${v.toFixed(v < 1 ? 4 : 3)}</td><td class="r mono dim">${dpi}</td><td class="r mono dim">${f(cm, 1)}</td></tr>`; }).join('');
    };
    ['sg', 'ss', 'sd'].forEach(i => ($('#' + i).oninput = calc));
    calc();
  } };
}
// ---------- Lineups: your own CS2 / Valorant lineups (where to stand, where to aim, how to throw), shown again on Live when that map comes up.
// IndexedDB, not localStorage: screenshots are too big for it. skipped: cloud sync, shared lineup packs, map overlays.
const LDB = new Promise((ok, no) => { const r = indexedDB.open('atLineups', 1); r.onupgradeneeded = () => r.result.createObjectStore('l', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ltx = (mode, fn) => LDB.then(db => new Promise((ok, no) => { const t = db.transaction('l', mode), r = fn(t.objectStore('l')); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); }));
let LU = []; // every lineup, with object URLs (pu, au) for its two pictures
const luLoad = () => ltx('readonly', s => s.getAll()).then(a => {
  LU.forEach(l => [l.pu, l.au].forEach(u => u && URL.revokeObjectURL(u)));
  LU = a.map(l => ({ ...l, pu: l.pos && URL.createObjectURL(l.pos), au: l.aim && URL.createObjectURL(l.aim) })).sort((x, y) => x.map.localeCompare(y.map) || x.title.localeCompare(y.title));
}).catch(() => {});
const luReady = luLoad();
const mapKey = m => String(m || '').toLowerCase().replace(/^(de|cs)_/, '').replace(/[^a-z0-9]/g, '');
const LU_MAPS = { cs2: ['Ancient', 'Anubis', 'Dust2', 'Inferno', 'Mirage', 'Nuke', 'Overpass', 'Train', 'Vertigo'], valorant: ['Abyss', 'Ascent', 'Bind', 'Breeze', 'Corrode', 'Fracture', 'Haven', 'Icebox', 'Lotus', 'Pearl', 'Split', 'Sunset'] };
const LU_SIDE = { cs2: ['T', 'CT'], valorant: ['Attack', 'Defense'] };
const LU_UTIL = { cs2: ['Smoke', 'Flash', 'Molotov', 'HE grenade', 'Decoy'], valorant: [] };
// CS2 private server for practising (paste in the console): infinite nades, trajectory preview, no round end.
const CS_PRAC = 'sv_cheats 1; mp_limitteams 0; mp_autoteambalance 0; bot_kick; mp_warmup_end; mp_freezetime 0; mp_roundtime_defuse 60; mp_buy_anywhere 1; mp_buytime 9999; mp_maxmoney 60000; mp_startmoney 60000; sv_infinite_ammo 1; ammo_grenade_limit_total 5; sv_grenade_trajectory_prac_pipreview 1; sv_showimpacts 1; mp_restartgame 1';
const luFor = (g, map, agent) => LU.filter(l => l.g === g && mapKey(l.map) === mapKey(map) && (!agent || !l.agent || l.agent.toLowerCase() === agent.toLowerCase()));
const luMeta = l => [l.map, l.side, l.agent, l.util].filter(Boolean).map(esc).join(' · ');
const luCard = (l, extra = '') => `<div class="lu-c" data-act="lu-view" data-id="${l.id}" title="Open">${l.au || l.pu ? `<img src="${l.au || l.pu}" alt="" loading="lazy">` : `<div class="lu-noimg">${icon('target')}</div>`}<b>${esc(l.title)}</b><span>${luMeta(l)}</span>${extra}</div>`;
// Live: lineups for the map (and Valorant agent) you are on now. Local only, no API calls.
const luStrip = (g, map, agent) => {
  const ls = S.luLive && map ? luFor(g, map, agent) : [];
  return ls.length ? `<div class="sec"><span class="label">Your lineups · ${esc(ls[0].map)}${agent ? ' · ' + esc(agent) : ''}</span><a class="dim" href="#/tools/lineups" style="font-size:12px">${ls.length} saved · practise</a></div><div class="lu-grid">${ls.map(luCard).join('')}</div>` : '';
};
function luView(id) {
  const l = LU.find(x => x.id === id), dl = $('#luDlg'); if (!l) return;
  dl.innerHTML = `<form method="dialog"><div class="row-flex" style="justify-content:space-between"><div><b style="font-size:18px">${esc(l.title)}</b><div class="dim">${GAMES[l.g].name} · ${luMeta(l)}</div></div><button class="ib" aria-label="Close">✕</button></div>
    <div class="lu-two">${l.pu ? `<figure><img src="${l.pu}" alt=""><figcaption>Stand here</figcaption></figure>` : ''}${l.au ? `<figure><img src="${l.au}" alt=""><figcaption>Aim here</figcaption></figure>` : ''}</div>
    ${l.throw ? `<p><b>Throw:</b> ${esc(l.throw)}</p>` : ''}${l.notes ? `<p class="lu-notes">${esc(l.notes)}</p>` : ''}
    <div class="row-flex">${l.setpos ? `<button type="button" class="btn" data-act="copy-val" data-v="${esc(l.setpos)}">Copy setpos</button>` : ''}${/^https:\/\//.test(l.video || '') ? `<a class="btn" href="${esc(l.video)}" target="_blank" rel="noopener">${icon('ext')} Video</a>` : ''}</div></form>`;
  dl.showModal();
}
// Screenshot (file, drop or paste) -> JPEG at most 1280 px wide, so hundreds of lineups fit.
const luShrink = async file => { const bm = await createImageBitmap(file), k = Math.min(1, 1280 / bm.width), c = Object.assign(document.createElement('canvas'), { width: Math.round(bm.width * k), height: Math.round(bm.height * k) });
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85)); };
function lineupTool() {
  const st = JSON.parse(sessionStorage.getItem('atLu') || '{"g":"valorant","map":""}'), save = () => sessionStorage.setItem('atLu', JSON.stringify(st));
  const html = `<div class="panel pad"><div class="row-flex">
      <div class="seg" id="lug">${Object.keys(LU_MAPS).map(g => `<button data-g="${g}" class="${st.g === g ? 'on' : ''}">${GAMES[g].name}</button>`).join('')}</div>
      <select class="in" id="lum"></select><input class="in grow" id="luq" placeholder="Search title, agent, utility…">
      <button class="btn pri" id="luAdd">+ Add lineup</button><button class="btn" id="luPrac">Practise</button></div>
      <div class="row-flex" style="margin-top:12px"><label class="row-flex hint"><input type="checkbox" class="switch" id="luLive" ${S.luLive ? 'checked' : ''}> Show on Live when the map comes up</label>
      <span class="grow"></span><button class="btn" id="luCfg" hidden>Copy CS2 practice config</button></div></div>
    <div id="luList" style="margin-top:16px"></div>`;
  return { html, mount() {
    const paint = () => {
      $('#lug').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.g === st.g)); $('#luCfg').hidden = st.g !== 'cs2';
      const all = LU.filter(l => l.g === st.g), maps = [...new Set([...LU_MAPS[st.g], ...all.map(l => l.map)])];
      $('#lum').innerHTML = `<option value="">All maps (${all.length})</option>` + maps.map(m => `<option value="${esc(m)}" ${m === st.map ? 'selected' : ''}>${esc(m)} (${all.filter(l => mapKey(l.map) === mapKey(m)).length})</option>`).join('');
      const q = $('#luq').value.trim().toLowerCase(), ls = all.filter(l => (!st.map || mapKey(l.map) === mapKey(st.map)) && (!q || [l.title, l.agent, l.util, l.side, l.notes].join(' ').toLowerCase().includes(q)));
      $('#luList').innerHTML = ls.length ? `<div class="lu-grid">${ls.map(l => luCard(l, `<div class="row-flex lu-act"><span class="dim mono" title="Practised: got it / tries">${l.ok || 0}/${l.tries || 0}</span><span class="grow"></span><button class="ib" data-lu-ed="${l.id}" title="Edit" aria-label="Edit">${icon('sliders')}</button><button class="ib danger" data-lu-del="${l.id}" title="Delete" aria-label="Delete">${icon('trash')}</button></div>`)).join('')}</div>`
        : `<div class="panel empty"><div class="empty-t">No lineups${st.map ? ' on ' + esc(st.map) : ''} yet</div><div class="hint">Press Add lineup. Take two screenshots in game (where you stand, where you aim) and paste them in with Ctrl+V.</div></div>`;
    };
    $('#lug').onclick = e => { const g = e.target.closest('[data-g]')?.dataset.g; if (g) { st.g = g; st.map = ''; save(); paint(); } };
    $('#lum').onchange = e => { st.map = e.target.value; save(); paint(); };
    $('#luq').oninput = paint;
    $('#luLive').onchange = e => { S.luLive = e.target.checked; saveS(); };
    $('#luCfg').onclick = () => copy(CS_PRAC, 'Practice config copied: paste it in the CS2 console on a local server');
    $('#luAdd').onclick = () => luEdit({ g: st.g, map: st.map }, paint);
    $('#luPrac').onclick = () => luPractise(LU.filter(l => l.g === st.g && (!st.map || mapKey(l.map) === mapKey(st.map))), paint);
    $('#luList').onclick = e => {
      const ed = e.target.closest('[data-lu-ed]'), del = e.target.closest('[data-lu-del]');
      if (ed) { e.stopPropagation(); luEdit(LU.find(l => l.id === ed.dataset.luEd), paint); }
      if (del && confirm('Delete this lineup?')) { e.stopPropagation(); ltx('readwrite', s => s.delete(del.dataset.luDel)).then(luLoad).then(paint); }
    };
    luReady.then(paint);
  } };
}
function luEdit(l, done) {
  const dl = $('#luDlg'), g = l.g, pics = { pos: l.pos || null, aim: l.aim || null };
  const f = (k, label, ph = '', list) => `<label class="field"><span>${label}</span><input class="in" name="${k}" value="${esc(l[k] || '')}" placeholder="${esc(ph)}"${list ? ` list="lu-${k}"` : ''}></label>`;
  const agents = g === 'valorant' ? Object.values(VAG || {}).sort() : [];
  dl.innerHTML = `<form method="dialog" id="luF"><div class="row-flex" style="justify-content:space-between"><b style="font-size:18px">${l.id ? 'Edit' : 'New'} ${GAMES[g].name} lineup</b><button class="ib" type="button" onclick="this.closest('dialog').close()" aria-label="Close">✕</button></div>
    <div class="fields" style="margin:14px 0">${f('title', 'Name', g === 'cs2' ? 'Xbox smoke from T spawn' : 'Sova recon A main')}${f('map', 'Map', '', 1)}
      <label class="field"><span>Side</span><select class="in" name="side"><option value="">Any</option>${LU_SIDE[g].map(s => `<option ${l.side === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      ${g === 'valorant' ? f('agent', 'Agent', 'Sova', 1) : ''}${f('util', g === 'cs2' ? 'Utility' : 'Ability', g === 'cs2' ? 'Smoke' : 'Recon Bolt', 1)}${f('throw', 'How to throw', g === 'cs2' ? 'Jump throw, left click' : '2 bounces, full charge')}
      ${g === 'cs2' ? f('setpos', 'Position (getpos)', 'setpos x y z;setang p y 0') : ''}${f('video', 'Video link', 'https://…')}
      <label class="field"><span>Notes</span><textarea class="in" name="notes" rows="2">${esc(l.notes || '')}</textarea></label></div>
    <div class="lu-two">${['pos', 'aim'].map(k => `<label class="lu-drop" data-pic="${k}" tabindex="0"><input type="file" accept="image/*" hidden><span>${k === 'pos' ? 'Where you stand' : 'Where you aim'}<br><small>click, drop or paste (Ctrl+V)</small></span></label>`).join('')}</div>
    <datalist id="lu-map">${LU_MAPS[g].map(m => `<option value="${m}">`).join('')}</datalist><datalist id="lu-util">${LU_UTIL[g].map(m => `<option value="${m}">`).join('')}</datalist><datalist id="lu-agent">${agents.map(m => `<option value="${esc(m)}">`).join('')}</datalist>
    <div class="row-flex" style="margin-top:14px;justify-content:flex-end"><button class="btn" type="button" onclick="this.closest('dialog').close()">Cancel</button><button class="btn pri" value="save">Save</button></div></form>`;
  let focus = 'pos';
  const show = k => { const d = dl.querySelector(`[data-pic="${k}"]`); d.style.backgroundImage = pics[k] ? `url("${URL.createObjectURL(pics[k])}")` : ''; d.classList.toggle('has', !!pics[k]); };
  const put = async (k, file) => { if (file?.type.startsWith('image/')) { pics[k] = await luShrink(file); show(k); } };
  dl.querySelectorAll('[data-pic]').forEach(d => { const k = d.dataset.pic; show(k);
    d.onfocus = d.onmouseenter = () => (focus = k);
    d.querySelector('input').onchange = e => put(k, e.target.files[0]);
    d.ondragover = e => e.preventDefault(); d.ondrop = e => { e.preventDefault(); put(k, e.dataTransfer.files[0]); }; });
  dl.onpaste = e => { const it = [...e.clipboardData.items].find(i => i.type.startsWith('image/')); if (it) { e.preventDefault(); put(focus, it.getAsFile()); focus = 'aim'; } };
  dl.onclose = () => { dl.onpaste = null; if (dl.returnValue !== 'save') return;
    const v = Object.fromEntries(new FormData($('#luF'))), rec = { ...v, id: l.id || crypto.randomUUID(), g, title: v.title.trim() || 'Untitled', map: v.map.trim() || 'Any map', ok: l.ok || 0, tries: l.tries || 0, pos: pics.pos, aim: pics.aim, t: l.t || Date.now() };
    ltx('readwrite', s => s.put(rec)).then(luLoad).then(() => { toast('Lineup saved'); done(); }).catch(e => toast('Could not save: ' + e.message, { bad: true }));
  };
  dl.returnValue = ''; dl.showModal();
}
// Practise: flash cards, least-known first. See where to stand, try to remember the aim, then reveal.
function luPractise(ls, done) {
  if (!ls.length) return toast('No lineups to practise here yet');
  const q = [...ls].sort((a, b) => (a.ok || 0) / Math.max(a.tries || 0, 1) - (b.ok || 0) / Math.max(b.tries || 0, 1) || Math.random() - 0.5), dl = $('#luDlg');
  let i = 0, good = 0;
  const card = () => { const l = q[i];
    if (!l) { dl.innerHTML = `<form method="dialog" style="text-align:center"><b style="font-size:20px">Done: ${good} of ${q.length} remembered</b><p class="dim">Lineups you missed come first next time.</p><button class="btn pri">Close</button></form>`; return; }
    dl.innerHTML = `<form method="dialog"><div class="row-flex" style="justify-content:space-between"><span class="dim mono">${i + 1} / ${q.length}</span><button class="ib" aria-label="Close">✕</button></div>
      <b style="font-size:18px">${esc(l.title)}</b><div class="dim">${luMeta(l)}</div>
      <div class="lu-two">${l.pu ? `<figure><img src="${l.pu}" alt=""><figcaption>Stand here</figcaption></figure>` : ''}<figure class="lu-hide" id="luAim">${l.au ? `<img src="${l.au}" alt="">` : '<div class="lu-noimg"></div>'}<figcaption>Aim here${l.throw ? ' · ' + esc(l.throw) : ''}</figcaption></figure></div>
      <div class="row-flex" style="justify-content:center;margin-top:12px" id="luBtns"><button type="button" class="btn pri" data-p="show">Show aim</button></div></form>`;
  };
  dl.onclick = e => { const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return;
    if (p === 'show') { $('#luAim').classList.remove('lu-hide'); $('#luBtns').innerHTML = '<button type="button" class="btn" data-p="again">Missed it</button><button type="button" class="btn pri" data-p="got">Got it</button>'; return; }
    const l = q[i]; l.tries = (l.tries || 0) + 1; if (p === 'got') { l.ok = (l.ok || 0) + 1; good++; }
    const { pu, au, ...rec } = l; ltx('readwrite', s => s.put(rec)).catch(() => {}); i++; card(); };
  dl.onclose = () => { dl.onclick = null; done(); };
  card(); dl.showModal();
}
const TOOLS = { lineups: ['Lineups', () => lineupTool()], crosshair: ['Crosshair studio', () => import('./crosshair.js').then(m => m.crosshairTool())], sens: ['Sensitivity converter', () => sensTool()], music: ['Music auto-pause', () => musicTool()], res: ['Stretched res', () => resTool()], phone: ['Phone view', () => phoneTool()] };
// Stretched res: per game resolution, applied by display.rs while that game is the window in front.
const RES_PRE = [[1280, 960, '4:3'], [1440, 1080, '4:3'], [1024, 768, '4:3'], [1280, 1024, '5:4'], [1680, 1050, '16:10'], [1600, 900, '16:9'], [1920, 1080, '16:9']];
const RES_GAMES = { CS2: 'cs2.exe', Valorant: 'VALORANT-Win64-Shipping.exe', Deadlock: 'project8.exe' };
const resSync = () => isApp && api('/res/auto', { on: S.res.on, games: S.res.games.filter(g => g.on) }).catch(() => {});
if (isApp) resSync();
let resModes = null;
function resTool() {
  const R = S.res, M = resModes, hzOf = (w, h) => [...new Set((M?.modes || []).filter(m => m[0] === w && m[1] === h).map(m => m[2]))];
  const known = (w, h) => !M?.modes?.length || M.modes.some(m => m[0] === w && m[1] === h);
  const row = (g, i) => `<div class="panel pad res-g" data-i="${i}"><div class="row-flex" style="justify-content:space-between"><div class="row-flex"><input type="checkbox" class="switch" data-r="on" ${g.on ? 'checked' : ''}><b style="font-size:16px">${esc(g.name)}</b><span class="dim mono" style="font-size:12px">${esc(g.exe)}</span></div>
      <div class="row-flex"><button class="btn" data-ract="test">Test 10 s</button>${g.name === 'Valorant' ? '<button class="btn" data-ract="valfix" title="Write the resolution to Valorant&#39;s GameUserSettings.ini now (also done by itself every few seconds while switching is on and Stretch is ticked)">Write to Valorant config</button>' : ''}<button class="ib danger" data-ract="del" title="Remove" aria-label="Remove">${icon('trash')}</button></div></div>
    <div class="res-pre">${RES_PRE.map(([w, h, a]) => `<button class="chip ${g.w === w && g.h === h ? 'on' : ''}" data-ract="pre" data-w="${w}" data-h="${h}"><b>${w}×${h}</b><span class="dim">${a}</span></button>`).join('')}</div>
    <div class="row-flex res-in"><label>Width <input class="in mono" data-r="w" type="number" min="640" value="${g.w}"></label><label>Height <input class="in mono" data-r="h" type="number" min="480" value="${g.h}"></label>
      <label>Refresh <select class="in" data-r="hz"><option value="0">Keep current</option>${hzOf(g.w, g.h).map(z => `<option value="${z}" ${g.hz === z ? 'selected' : ''}>${z} Hz</option>`).join('')}</select></label>
      <label class="row-flex"><input type="checkbox" data-r="stretch" ${g.stretch ? 'checked' : ''}> Stretch to fill (no black bars)</label></div>
    ${known(g.w, g.h) ? '' : `<div class="note l" style="margin:10px 0 0">Your graphics card doesn't list ${g.w}×${g.h}. Add it as a custom resolution in NVIDIA Control Panel or AMD Software first.</div>`}</div>`;
  const html = `<div class="fields" style="max-width:none"><label class="field"><span>Switch resolution automatically</span><input type="checkbox" class="switch" id="resOn" ${R.on ? 'checked' : ''} ${isApp ? '' : 'disabled'}></label>
      <div class="field"><span>Your monitor</span><span class="mono mut">${M?.native ? `${M.native[0]}×${M.native[1]} @ ${M.native[2]} Hz` : isApp ? '…' : 'Needs the All Tracker PC app.'}${M?.current && M.native && M.current.join() !== M.native.join() ? ` · now ${M.current[0]}×${M.current[1]}` : ''}</span><button class="btn" data-ract="reset">Back to normal now</button></div></div>
    <div class="sec"><span class="label">Games</span><span class="dim">the resolution is on only while that game is the window in front</span></div>
    <div class="res-list">${R.games.map(row).join('')}</div>
    <div class="row-flex" style="margin-top:12px">${Object.keys(RES_GAMES).filter(n => !R.games.some(g => g.name === n)).map(n => `<button class="btn" data-ract="add" data-n="${n}">+ ${n}</button>`).join('')}<button class="btn" data-ract="custom">+ Other game…</button></div>
    <div class="panel pad" style="margin-top:14px"><div class="label">How it works</div><ul class="hint" style="margin:8px 0 0;padding-left:18px;line-height:1.7">
      <li>When the game's window is in front, Windows switches to its resolution. Alt-tab out (or close the game) and it goes back after 2 seconds. If the app closes, Windows puts your normal resolution back by itself.</li>
      <li>Stretch: in NVIDIA Control Panel, Adjust desktop size and position, set Scaling to Full-screen and Perform scaling on GPU (AMD: GPU Scaling on, Scaling Mode Full panel). The app also asks Windows to stretch, but some drivers only follow their own setting.</li>
      <li>CS2: set the same resolution in video settings, Display Mode Fullscreen, Aspect Ratio 4:3. Valorant: with Stretch on, the app keeps Valorant's config file (GameUserSettings.ini) set to your resolution without black bars, also after Valorant overwrites it. Pick the same resolution in Valorant's video settings once.</li></ul></div>`;
  return { html, mount() {
    const save = () => { saveS(); resSync(); }, re = () => route(true);
    if (isApp && !M) api('/res').then(m => { resModes = m; if (location.hash === '#/tools/res') re(); }).catch(() => {});
    $('#resOn').onchange = e => { R.on = e.target.checked; save(); if (!R.on) api('/res/reset'); };
    view().onchange = e => { const el = e.target, k = el.dataset.r, g = R.games[el.closest('.res-g')?.dataset.i]; if (!k || !g) return;
      g[k] = el.type === 'checkbox' ? el.checked : +el.value; if (k === 'w' || k === 'h') g.hz = 0; save(); if (k !== 'on' && k !== 'stretch') re(); };
    view().onclick = e => { const b = e.target.closest('[data-ract]'); if (!b) return; const g = R.games[b.closest('.res-g')?.dataset.i], a = b.dataset.ract;
      if (a === 'pre') { g.w = +b.dataset.w; g.h = +b.dataset.h; g.hz = 0; save(); re(); }
      if (a === 'del') { R.games.splice(R.games.indexOf(g), 1); save(); re(); }
      if (a === 'add') { R.games.push({ name: b.dataset.n, exe: RES_GAMES[b.dataset.n], w: 1280, h: 960, hz: 0, stretch: true, on: true }); save(); re(); }
      if (a === 'custom') { const exe = prompt('Game exe name (Task Manager, Details tab), e.g. FortniteClient-Win64-Shipping.exe')?.trim(); if (!exe) return;
        R.games.push({ name: exe.replace(/\.exe$/i, ''), exe: /\.exe$/i.test(exe) ? exe : exe + '.exe', w: 1280, h: 960, hz: 0, stretch: true, on: true }); save(); re(); }
      if (a === 'reset') api('/res/reset').then(() => toast('Normal resolution back'));
      if (a === 'test') api('/res/test', g).then(() => { toast(`${g.w}×${g.h} for 10 seconds…`); setTimeout(() => api('/res/reset').then(() => toast('Back to normal')), 1e4); }).catch(err => toast(err.message, { bad: true }));
      if (a === 'valfix' && confirm(`Set Valorant to ${g.w}×${g.h} without black bars?\n\nClose Valorant first: it overwrites its config when it exits.`))
        api('/res/valfix', { w: g.w, h: g.h }).then(n => toast(`Valorant config updated (${n} account${n === 1 ? '' : 's'}). Pick ${g.w}×${g.h} in Valorant's video settings.`)).catch(err => toast(err.message, { bad: true }));
    };
  } };
}
async function toolsPage(ctx, tab = 'crosshair') {
  head(TOOLS[tab][0], [['Library'], ['Tools']], 'var(--tools)');
  const t = await TOOLS[tab][1](); // crosshair studio loads its modules on first open: none of them at startup
  if (!ctx.alive()) return;
  view().innerHTML = `<div class="seg" style="margin-bottom:16px">${Object.entries(TOOLS).map(([k, [l]]) => `<button data-href="#/tools/${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>${t.html}`;
  t.mount();
}

// ---------- Valorant shop: daily offers + night market from the Riot Client's own tokens; every new shop is kept per account.
const VP = '85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741';
let skins;
// Skin level uuid -> { n: name, i: image, c: rarity colour }.
// Level uuid -> { n name, i icon, c tier color, t tier, s skin uuid, b base level uuid, w weapon }.
const skinMap = () => (skins ??= asset('valskins4', 'https://valorant-api.com/v1/weapons', 'https://valorant-api.com/v1/weapons', async a => {
  const tiers = Object.fromEntries((await get('https://valorant-api.com/v1/contenttiers')).data.map(t => [t.uuid, t]));
  // Battle pass and agent contract skins (p: 1): they have tiers too, so only the contract reward lists tell them apart.
  const pass = new Set((await get('https://valorant-api.com/v1/contracts').catch(() => ({ data: [] }))).data.flatMap(k => (k.content?.chapters || []).flatMap(ch => [...ch.levels.map(l => l.reward), ...(ch.freeRewards || [])]))
    .filter(r => r?.type === 'EquippableSkinLevel').map(r => r.uuid));
  return Object.fromEntries(a.data.flatMap(w => w.skins.flatMap(s => { const t = tiers[s.contentTierUuid], p = s.levels.some(l => pass.has(l.uuid)) ? 1 : 0;
    return s.levels.map(l => [l.uuid, { n: s.displayName, i: l.displayIcon || s.displayIcon, c: t && '#' + t.highlightColor.slice(0, 6), t: t?.devName, s: s.uuid, b: s.levels[0].uuid, w: w.displayName, p }]); })));
}, () => (skins = null)));
// Real money: Riot's API has no cash prices, so VP is priced from a pack you set per account (presets below), and
// non-euro currencies convert to EUR at the ECB daily rate (frankfurter.dev, cached 12h).
const CUR = { EUR: '€', TRY: '₺', USD: '$', GBP: '£', PLN: 'zł ', SEK: 'kr ', BRL: 'R$' };
const VP_PRESETS = [['EU', 'EUR', 9.99, 1000], ['Turkey', 'TRY', 310, 1000]]; // Riot client prices, Dec 2026
const vpCfg = acc => S.vpPrice?.[(acc || '').toLowerCase()] || { cur: 'EUR', price: 9.99, vp: 1000 };
const fx = () => fetchC('fx:eur', () => get('https://api.frankfurter.dev/v1/latest?base=EUR').then(x => ({ ...x.rates, EUR: 1, day: x.date })), 43200).catch(() => ({ EUR: 1 }));
let vpFmt = null; // set per shop render: VP amount -> "€17.73" or "₺550 ≈ €10.00"
const moneyFmt = (cfg, rates) => v => { if (!v) return ''; const local = v * cfg.price / cfg.vp, sym = CUR[cfg.cur] || cfg.cur + ' ';
  const f = n => sym + fmtN({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return cfg.cur === 'EUR' ? f(local) : rates[cfg.cur] ? `${f(local)} ≈ €${(local / rates[cfg.cur]).toFixed(2)}` : f(local); };
const shopHist = acc => JSON.parse(localStorage.getItem('atShop:' + acc.toLowerCase()) || '[]');
// Saves the shop when its offers differ from the last one kept. Returns the history and today's [skin, price] offers.
const wishAlert = (where, acc, hits) => {
  if (!hits.length) return;
  toast(`★ Wishlist skin in your ${where} (${acc}): ${hits.join(', ')}`, { ms: 30000, action: { label: 'Open shop', fn: () => go('#/shop') } });
  if (!isApp) return;
  if (!document.hasFocus()) api('/notify', [`Wishlist skin in your ${where}`, hits.join(', ')]).catch(() => {});
  lkSnap().then(lkPush); // the shop first, so the phone has it when the alert is tapped
};
const saveShop = d => {
  const offers = (d.skins?.SingleItemStoreOffers || []).map(o => [o.Rewards?.[0]?.ItemID || o.OfferID, o.Cost?.[VP]]), ids = offers.map(o => o[0]);
  if (!validId(d.account)) return { hist: [], offers }; // no Riot ID yet (mid sign-in): show the offers, keep nothing
  if (d.puuid && d.account) { const old = S.valIds[d.puuid]; if (old && !same(old, d.account)) valRename(old, d.account); if (S.valIds[d.puuid] !== d.account) { S.valIds[d.puuid] = d.account; saveS(); } }
  const hist = shopHist(d.account);
  if (ids.length && hist[0]?.s.join() !== ids.join()) {
    hist.unshift({ t: Date.now(), s: ids, p: offers.map(o => o[1]) }); lsSet('atShop:' + d.account.toLowerCase(), JSON.stringify(hist.slice(0, 365)));
    // New shop: alert once for wishlisted skins in it.
    skinMap().then(m => { const hits = ids.filter(id => wish().some(w => w.id === m[id]?.s)).map(id => m[id].n); wishAlert('shop', d.account, hits); });
  }
  return { hist, offers };
};
// Kept from each live answer so alts and offline views work: prices (same for everyone), owned skins and night market per account.
const lsJ = (k, d) => JSON.parse(localStorage.getItem(k) || 'null') ?? d;
const keepExtra = d => { const a = d.account.toLowerCase(), n = d.night?.BonusStoreOffers;
  if (d.prices && Object.keys(d.prices).length) lsSet('atPrices', JSON.stringify(d.prices));
  if (d.owned?.length) lsSet('atOwned:' + a, JSON.stringify(d.owned));
  if (d.items) lsSet('atItems:' + a, JSON.stringify(d.items));
  if (!n?.length) return;
  const old = lsJ('atNight:' + a), o = n.map(x => [x.Offer?.Rewards?.[0]?.ItemID, x.DiscountCosts?.[VP], x.Offer?.Cost?.[VP], x.DiscountPercent]);
  lsSet('atNight:' + a, JSON.stringify({ end: Date.now() + d.night.BonusStoreRemainingDurationInSeconds * 1000, o }));
  if (old?.o.map(x => x[0]).join() !== o.map(x => x[0]).join()) skinMap().then(m => { const hits = o.filter(x => wish().some(w => w.id === m[x[0]]?.s)).map(x => m[x[0]].n); wishAlert('night market', d.account, hits); });
};
const shopLeft = s => s > 86400 ? `${Math.floor(s / 86400)}d ${Math.floor(s % 86400 / 3600)}h left` : s > 0 ? `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m left` : '';
// Time left that counts down on screen: `end` is a timestamp, refreshed below every 30 s.
const leftAt = end => end ? `<span data-left="${end}">${shopLeft((end - Date.now()) / 1000) || 'resets now: refresh'}</span>` : '';
setInterval(() => !document.hidden && document.querySelectorAll('[data-left]').forEach(el => (el.textContent = shopLeft((el.dataset.left - Date.now()) / 1000) || 'resets now: refresh')), 3e4);
const nightHtml = (acc, m, need = () => '') => { const n = lsJ('atNight:' + acc.toLowerCase()); if (!n || n.end < Date.now()) return '';
  const off = n.o.reduce((a, x) => a + ((x[2] - x[1]) || 0), 0);
  return `<div class="sec"><span class="label">Night market</span><span class="dim">${off.toLocaleString()} VP off in total · ${leftAt(n.end)}</span></div>
    <div class="shop">${n.o.map(([id, p, base, pct]) => skinCard(m, id, p, ` · <s>${(base ?? 0).toLocaleString()}</s>` + need(p), `−${pct}%`)).join('')}</div>`; };
const ownedSkins = (acc, m) => new Set(lsJ('atOwned:' + acc.toLowerCase(), []).map(id => m[id]?.s).filter(Boolean));
const needLive = acc => `<div class="panel empty">Nothing saved for ${esc(acc)} yet. Sign in to it in the Riot Client and open the shop once, or sign in with Riot in Settings to check it with the client closed.</div>`;
// Skins no longer sold (old bundles) have no store price: valued at their tier's usual price, melee about double.
// Battle pass and agent contract skins (p) and free skins (no tier) stay 0. shortcut: fixed tier prices, update if Riot changes them.
const TIER_VP = { Select: 875, Deluxe: 1275, Premium: 1775, Exclusive: 2175, Ultra: 2475 };
// Tier icon from valorant-api.com's media host (fixed ids, so the cached skin map needs no extra field).
const TIER_ID = { Select: '12683d76-48d7-84a3-4e09-6985794f0445', Deluxe: '0cebb8be-46d7-c12a-d306-e9907bfc5a25', Premium: '60bca009-4182-7998-dee7-b8a2558dc369', Exclusive: 'e046854e-406c-37f4-6607-19a9ba8426fc', Ultra: '411e4a55-4e59-7757-41f0-86a53f101bb5' };
const VP_IMG = `<img class="vpi" src="https://media.valorant-api.com/currencies/${VP}/displayicon.png" alt="">`;
const skinVP = (v, prices) => prices[v.b] || (v.p ? 0 : (TIER_VP[v.t] || 0) * (v.w === 'Melee' ? 2 : 1));
// Collection: owned skins per weapon plus buddies, cards, sprays and titles, valued at store prices.
const collectionView = (acc, m) => { const own = ownedSkins(acc, m), prices = lsJ('atPrices', {}); if (!own.size) return needLive(acc);
  const by = {}; let total = 0, est = 0, free = 0;
  const base = [...new Map(Object.values(m).filter(v => own.has(v.s)).map(v => [v.s, v])).values()];
  // Battle pass, agent and free skins (no price, no tier) are left out of counts and worth.
  base.forEach(v => { const p = skinVP(v, prices); if (!p) return void free++; (by[v.w] ??= []).push(v); total += p; if (!prices[v.b]) est++; });
  const items = lsJ('atItems:' + acc.toLowerCase(), {}), accs = Object.entries(items).map(([k, ids]) => { const paid = ids.filter(id => prices[id]); return [k, paid.length, paid.reduce((a, id) => a + prices[id], 0)]; });
  const accVP = accs.reduce((a, x) => a + x[2], 0), all = total + accVP, money = v => vpFmt && v ? '≈ ' + vpFmt(v) : '';
  return readouts([['Total worth', all.toLocaleString(), ' VP', money(all)], ['Skins', (base.length - free).toLocaleString(), '', `${total.toLocaleString()} VP ${money(total)}`], ['Accessories', accs.reduce((a, x) => a + x[1], 0).toLocaleString(), '', `${accVP.toLocaleString()} VP ${money(accVP)}`], ['Weapons with skins', Object.keys(by).length + '']]) +
    `<div class="hint" style="margin:8px 0">${accs.length ? accs.map(([k, n, v]) => `${n} bought ${k}${n === 1 ? '' : 's'}${v ? ` (${v.toLocaleString()} VP)` : ''}`).join(' · ') + '. ' : 'Open the shop once while signed in to count buddies, cards, sprays and titles. '}${est ? `${est} skins not in the store now are valued at their tier price.` : ''} Battle pass and free items are not counted${free ? ` (${free} skins)` : ''}.</div>` +
    Object.keys(by).sort().map(w => `<div class="sec"><span class="label">${esc(w)}</span><span class="dim">${by[w].length} · ${by[w].reduce((a, v) => a + skinVP(v, prices), 0).toLocaleString()} VP</span></div><div class="shop">${by[w].sort((a, b) => skinVP(b, prices) - skinVP(a, prices)).map(v => skinCard(m, v.b, skinVP(v, prices) || null, prices[v.b] ? '' : skinVP(v, prices) ? ' · est.' : '')).join('')}</div>`).join(''); };
// Price list: every skin the store sells, with filter by name and weapon.
const priceView = (acc, m) => { const prices = lsJ('atPrices', {}), own = ownedSkins(acc, m), w = new Set(wish().map(x => x.id));
  const rows = Object.entries(prices).filter(([id, p]) => m[id] && p).map(([id, p]) => ({ p, ...m[id] })).sort((a, b) => b.p - a.p || a.n.localeCompare(b.n));
  if (!rows.length) return needLive(acc);
  return `<div class="row-flex" style="margin-bottom:12px"><input class="in grow" id="plQ" placeholder="Filter skins…" aria-label="Filter skins" autocomplete="off"><select class="in" id="plW" aria-label="Weapon" style="max-width:180px"><option value="">All weapons</option>${[...new Set(rows.map(r => r.w))].sort().map(x => `<option>${esc(x)}</option>`).join('')}</select><span class="dim" id="plN">${rows.length} skins</span></div>
  <div class="panel tbl-wrap"><table class="tbl" id="plT"><tbody>${rows.map(r => `<tr data-n="${esc(r.n.toLowerCase())}" data-w="${esc(r.w)}"><td class="main"><span class="link" data-act="skin" data-id="${r.s}" role="button" tabindex="0" style="cursor:pointer"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:8px;background:${r.c || 'var(--gray)'}"></i>${w.has(r.s) ? '★ ' : ''}${esc(r.n)}</span>${own.has(r.s) ? ' <span class="dim">· owned</span>' : ''}</td><td class="dim">${esc(r.t || '')}</td><td class="r mono">${r.p.toLocaleString()} VP</td><td class="r mono dim">${vpFmt ? esc(vpFmt(r.p)) : ''}</td></tr>`).join('')}</tbody></table></div>`; };
document.addEventListener('input', e => { if (!/^pl[QW]$/.test(e.target.id)) return; const q = $('#plQ').value.toLowerCase(), wp = $('#plW').value; let n = 0;
  for (const tr of $('#plT').rows) { tr.hidden = !(tr.dataset.n.includes(q) && (!wp || tr.dataset.w === wp)); n += !tr.hidden; } $('#plN').textContent = n + ' skins'; });
// Shop stats from saved history. Odds: 4 daily slots drawn from store skins you don't own (Riot doesn't publish weights, so it's an estimate).
const statsView = (acc, m) => { const hist = shopHist(acc); if (!hist.length) return needLive(acc);
  const all = hist.flatMap(h => h.s), cnt = {}, tiers = {};
  all.forEach(id => { cnt[id] = (cnt[id] || 0) + 1; const t = m[id]?.t || 'Unknown'; tiers[t] = (tiers[t] || 0) + 1; });
  const own = ownedSkins(acc, m), pool = Object.keys(lsJ('atPrices', {})).filter(id => m[id] && !own.has(m[id].s)).length;
  const avg = Math.round(hist.reduce((a, h) => a + (h.p || []).reduce((x, y) => x + (y || 0), 0), 0) / hist.length);
  const last = id => hist.find(h => h.s.includes(id))?.t, top = Object.entries(cnt).filter(e => e[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return readouts([['Shops saved', hist.length + '', '', 'since ' + date(hist.at(-1).t)], ['Different skins', Object.keys(cnt).length + ''], ['Average shop', avg.toLocaleString(), ' VP', vpFmt ? '≈ ' + vpFmt(avg) : ''],
      ...(pool ? [['One skin per day', (400 / pool).toFixed(1), '%', `≈ once every ${Math.round(pool / 4)} days (estimate)`]] : [])]) +
    `<div class="sec"><span class="label">Tiers in your shops</span></div><div class="panel tbl-wrap"><table class="tbl"><tbody>${Object.entries(tiers).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<tr><td class="main">${esc(t)}</td><td class="r">${n}</td><td style="width:50%"><div class="bar"><i style="width:${n / all.length * 100}%"></i></div></td><td class="r mono">${Math.round(n / all.length * 100)}%</td></tr>`).join('')}</tbody></table></div>
    <div class="sec"><span class="label">Most repeated</span></div>${top.length ? `<div class="panel tbl-wrap"><table class="tbl"><tbody>${top.map(([id, n]) => `<tr><td class="main"><span class="link" data-act="skin" data-id="${m[id]?.s || ''}" role="button" tabindex="0" style="cursor:pointer">${esc(m[id]?.n || 'Unknown skin')}</span></td><td class="r">${n}×</td><td class="dim r">last ${date(last(id))}</td></tr>`).join('')}</tbody></table></div>` : '<div class="panel pad hint">No skin has shown up twice yet.</div>'}`; };
// Wishlist: skins (not levels) as [{ id: skin uuid, n: name }].
// Read once and kept (a shop page draws hundreds of cards); cleared on every write here and on writes from other app windows.
let wishC;
const wish = () => (wishC ??= JSON.parse(localStorage.getItem('atWish') || '[]'));
addEventListener('storage', () => (wishC = null));
const toggleWish = (id, n) => { const w = wish(), on = w.some(x => x.id === id); lsSet('atWish', JSON.stringify(on ? w.filter(x => x.id !== id) : [...w, { id, n }])); wishC = null; return !on; };
// Rarity-tinted card: tier icon, picture, name, VP price (+ real money), extra line; `badge` is a corner tag like the night market discount.
const skinCard = (m, id, price, extra = '', badge = '') => { const s = m[id] || { n: 'Unknown skin' }, w = s.s && wish().some(x => x.id === s.s), ti = TIER_ID[s.t];
  return `<div class="skin${w ? ' wished' : ''}" style="--c:${s.c || 'var(--gray)'}"${s.s ? ` data-act="skin" data-id="${s.s}" role="button" tabindex="0" title="${esc(s.n)}: see upgrades and animations"` : ''}>
    <div class="sk-pic">${badge ? `<i class="sk-badge">${esc(badge)}</i>` : ''}${ti ? `<img class="sk-tier" src="https://media.valorant-api.com/contenttiers/${ti}/displayicon.png" alt="${esc(s.t)}" title="${esc(s.t)}">` : ''}${w ? '<i class="star" title="On your wishlist">★</i>' : ''}${s.i ? `<img src="${esc(s.i)}" alt="" loading="lazy" decoding="async">` : ''}</div>
    <b>${esc(s.n)}</b><span class="mono">${price != null ? `<em class="vp">${VP_IMG}${price.toLocaleString()}</em>` : ''}${price && vpFmt ? `<span class="cash">${esc(vpFmt(price))}</span>` : ''}${extra}</span></div>`; };
// Riot Client login switcher: saved "Stay signed in" logins, swapped by the app (see system.rs).
let riotSaved = [];
const riotLoad = () => isApp ? api('/riot/accounts').then(v => ((riotSaved = v), riotPaint(), v)).catch(() => riotSaved) : Promise.resolve([]);
// id null = add account: client restarts signed out, the next new sign-in is saved by valMe.
let riotAdding = false, riotSwitching = null; // riotSwitching: { id (null = new account), t } until valMe sees a sign-in
const riotSwitchEnd = msg => { riotSwitching = null; riotPaint(); msg && toast(msg, { bad: true }); };
const riotSwitch = id => {
  if (riotSwitching) return toast('Already switching, wait for the Riot Client to sign in');
  riotAdding = id == null; riotSwitching = { id, t: Date.now() }; riotPaint();
  toast(id == null ? 'Riot Client restarts signed out: sign in to the new account with "Stay signed in" ticked' : `Switching the Riot Client to ${id}… it restarts`);
  const me = riotSwitching; // new accounts wait for the user to type a password, so only a saved login times out
  if (id != null) setTimeout(() => riotSwitching === me && riotSwitchEnd(`The Riot Client did not sign in to ${id}. Open it to check, or re-save that login.`), 9e4);
  return api('/riot/switch', id).catch(e => riotSwitchEnd(e.message));
};
// Account card data from HenrikDev: card picture, level, rank (cached 6h).
const riotInfo = n => fetchC('vinfo:' + n.toLowerCase(), async () => {
  const [a, t] = n.split('#').map(encodeURIComponent), h = { Authorization: key('valorant') }, acc = (await get(`${HEN}/v1/account/${a}/${t}`, h)).data || {};
  const mmr = await get(`${HEN}/v2/mmr/${acc.region || S.valRegion}/${a}/${t}`, h).catch(() => ({}));
  return { img: acc.card?.small, wide: acc.card?.wide, lvl: acc.account_level, rank: mmr.data?.current_data?.currenttierpatched || 'Unranked', rr: mmr.data?.current_data?.ranking_in_tier };
}, 21600).catch(() => ({}));
const riotOn = () => riotSeen && Date.now() - riotSeenAt < 6e4 ? riotSeen : ''; // valMe comes every 5-15s while the Riot Client runs
const riotName = n => S.riotNick?.[n.toLowerCase()] || n.split('#')[0];
const same = (a, b) => (a || '').toLowerCase() === (b || '').toLowerCase();
// Stop tracking a Valorant account (settings ×, or forgetting its saved login in the sidebar).
const valDrop = n => { S.valAccs = valAccs().filter(a => !same(a, n)); if (same(S.valName, n)) S.valName = S.valAccs[0] || ''; saveS(); };
// Sidebar: who is signed in, and a popover with a card per saved login.
async function riotPaint() {
  const btn = $('#riotMe'), pop = $('#riotPop'), on = riotOn(); if (!btn) return;
  btn.hidden = !isApp || !(on || riotSaved.length);
  if (btn.hidden) return;
  const me = on && await riotInfo(on);
  const sw = riotSwitching, swTo = sw && (sw.id ? riotName(sw.id) : 'New account');
  const av = (x, c = '') => x?.img ? `<img class="riot-av${c}" src="${esc(x.img)}" alt="">` : `<span class="riot-av${c}">${icon('person')}</span>`;
  btn.innerHTML = `<span class="riot-avw">${av(sw ? null : me)}<i class="riot-st${sw ? ' sw' : on ? ' on' : ''}"></i></span><span class="riot-t"><b>${esc(sw ? swTo : on ? riotName(on) : 'Riot Client')}</b><small>${sw ? 'switching…' : on ? 'signed in' : 'not running'}</small></span>${icon('up')}`;
  btn.title = on ? `Riot Client: ${on}. Click to switch account.` : 'Switch Riot account';
  if (!pop.matches(':popover-open')) return; // cards fill when opened
  const list = [...riotSaved, ...(on && !riotSaved.some(n => same(n, on)) ? [on] : [])], info = await Promise.all(list.map(riotInfo));
  const top = sw ? sw.id : on, ti = list.findIndex(n => same(n, top)), x0 = info[ti] || {}, saved = n => riotSaved.some(s => same(s, n));
  const nick = n => `<input class="riot-nick" data-nick="${esc(n)}" value="${esc(S.riotNick?.[n.toLowerCase()] || '')}" placeholder="${esc(n.split('#')[0])}" aria-label="Nickname for ${esc(n)}" title="Nickname: click to edit">`;
  const rank = (x, rr) => x.rank ? `<span class="riot-rk">${rankImg(x.rank)}<span><b>${esc(x.rank)}</b>${rr && x.rr != null && x.rank !== 'Unranked' ? `<small>${x.rr} RR</small>` : ''}</span></span>` : '';
  const forget = n => saved(n) ? `<button class="riot-x" data-act="riot-forget" data-n="${esc(n)}" title="Forget saved login" aria-label="Forget ${esc(n)}">${icon('x')}</button>` : '';
  // Top card: the signed-in account, or where a switch is going.
  const hero = !sw && !on ? '' : `<div class="riot-hero${x0.wide && !(sw && !sw.id) ? ' art' : ''}"${x0.wide ? ` style="--img:url('${esc(x0.wide)}')"` : ''}>
      <span class="riot-pill${sw ? ' sw' : ''}">${sw ? '<i class="riot-spin"></i>Switching…' : '<i></i>Signed in'}</span>${sw ? '' : forget(on)}
      <div class="riot-hero-m">${av(sw && !sw.id ? null : x0, ' lg')}<div class="riot-i">${sw && !sw.id ? '<b class="riot-nick">New account</b><small>Sign in to the Riot Client with "Stay signed in" ticked</small>' : `${nick(top)}<small>${esc(top)}${x0.lvl ? ` · level ${x0.lvl}` : ''}</small>`}</div>${sw && !sw.id ? '' : rank(x0, true)}</div>
      ${!sw && !saved(on) ? '<button class="btn pri riot-save" data-act="riot-save" title="Sign in with Stay signed in ticked first">Save this login</button>' : ''}</div>`;
  const rows = list.map((n, i) => [n, info[i]]).filter(([n]) => !same(n, top));
  pop.innerHTML = `<div class="riot-h"><b>Riot accounts</b><small>${riotSaved.length} saved</small></div>${hero}
    ${rows.length ? `<div class="riot-lbl">${top ? 'Switch to' : 'Saved logins'}</div><div class="riot-list">${rows.map(([n, x]) => `<div class="riot-row">${av(x)}<div class="riot-i">${nick(n)}<small>${esc(n)}${x.lvl ? ` · lvl ${x.lvl}` : ''}</small></div>${rank(x)}
      <button class="btn riot-go" data-act="riot-switch" data-n="${esc(n)}"${sw ? ' disabled' : ''}>Switch</button>${forget(n)}</div>`).join('')}</div>` : !top ? '<div class="riot-empty">Sign in to the Riot Client with "Stay signed in" ticked, then save the login here.</div>' : ''}
    <button class="riot-add" data-act="riot-add"${sw ? ' disabled' : ''}>${icon('plus')} Add account</button>
    <div class="riot-foot">Saved on this PC only, never passwords · switching closes Valorant and restarts the Riot Client · re-save if Riot signs one out</div>`;
}
document.addEventListener('toggle', e => e.target.id === 'riotPop' && e.newState === 'open' && riotPaint(), true);
document.addEventListener('change', e => { if (e.target.dataset?.act === 'rank-goal') { S.rankGoal = e.target.value; saveS(); route(true); } });
document.addEventListener('change', e => { const n = e.target.dataset?.nick; if (n == null) return; S.riotNick = { ...S.riotNick, [n.toLowerCase()]: e.target.value.trim() }; saveS(); riotPaint(); });
// Loadout and battle pass of the account signed in to the Riot Client. Names from valorant-api.com (cached a week).
let accLast;
const contractMap = () => fetchC('vcontracts', () => get('https://valorant-api.com/v1/contracts').then(r => Object.fromEntries(r.data.map(k => [k.uuid, { n: k.displayName, rel: k.content.relationType, act: k.content.relationUuid, xp: (k.content.chapters || []).flatMap(c => c.levels.map(l => l.xp)) }]))), 7 * 86400);
const seasonEnd = () => fetchC('vseasons', () => get('https://valorant-api.com/v1/seasons').then(r => Object.fromEntries(r.data.map(x => [x.uuid, Date.parse(x.endTime)]))), 7 * 86400);
const missionMap = () => fetchC('vmissions', () => get('https://valorant-api.com/v1/missions').then(r => Object.fromEntries(r.data.map(x => [x.uuid, { t: x.title || x.displayName || 'Mission', type: (x.type || '').split('::')[1], xp: x.xpGrant, need: x.progressToComplete }]))), 7 * 86400);
async function valAccView(ctx, sub, acc, d, m) {
  const el = () => ctx.alive() && $('#vacc');
  if (d.err || !same(acc, d.account)) return el() && (el().innerHTML = `<div class="panel empty">${d.err ? esc(d.err) : `Shows for the account signed in to the Riot Client (${esc(d.account)}). Sign in to ${esc(acc)} there to see it.`}</div>`);
  const a = await (accLast && Date.now() - accLast.t < 6e4 && same(accLast.d.account, acc) ? Promise.resolve(accLast.d) : riotAsk('valaccount').then(x => ((accLast = { t: Date.now(), d: x }), x))).catch(e => ({ err: e.message }));
  if (!el()) return;
  if (a.err) return (el().innerHTML = `<div class="panel empty">${esc(a.err)}</div>`);
  if (sub === 'loadout') {
    const guns = (a.loadout?.Guns || []).map(g => ({ g, v: m[String(g.SkinLevelID).toLowerCase()] })).filter(x => x.v).sort((x, y) => x.v.w.localeCompare(y.v.w));
    if (!guns.length) return (el().innerHTML = '<div class="panel empty">Riot sent no loadout. Try again in a minute.</div>');
    const prices = lsJ('atPrices', {}), worth = guns.reduce((t, x) => t + skinVP(x.v, prices), 0);
    return (el().innerHTML = readouts([['Equipped worth', worth.toLocaleString(), ' VP', vpFmt && worth ? '≈ ' + vpFmt(worth) : ''], ['Custom skins', guns.filter(x => !/^Standard /.test(x.v.n)).length + ' / ' + guns.length]]) +
      `<div class="sec"><span class="label">Equipped now</span><span class="dim">${esc(acc)}</span></div><div class="shop">${guns.map(x => skinCard(m, x.v.b, skinVP(x.v, prices) || null, ` · ${esc(x.v.w)}`)).join('')}</div>`);
  }
  const [K, E, M] = await Promise.all([contractMap(), seasonEnd(), missionMap()]).catch(() => [{}, {}, {}]);
  if (!el()) return;
  const cs = a.contracts?.Contracts || [], now = Date.now();
  const bp = cs.map(c => ({ c, k: K[c.ContractDefinitionID] })).filter(x => x.k?.rel === 'Season' && (E[x.k.act] || 0) > now).sort((x, y) => E[y.k.act] - E[x.k.act])[0];
  const prog = x => { const lvl = x.c.ProgressionLevelReached || 0, xp = x.k.xp, left = xp.slice(lvl).reduce((t, v) => t + v, 0) - (x.c.ProgressionTowardsNextLevel || 0); return { lvl, total: xp.length, left: Math.max(0, left) }; };
  let html = '';
  if (bp) { const p = prog(bp), days = Math.max(1, Math.ceil((E[bp.k.act] - now) / 864e5));
    html += readouts([['Battle pass', `${p.lvl} / ${p.total}`, '', bp.k.n], ['XP to finish', p.left.toLocaleString(), ' XP', p.left ? `${Math.ceil(p.left / days).toLocaleString()} XP a day` : 'done'], ['Days left', days + '', '', new Date(E[bp.k.act]).toLocaleDateString()]]) +
      `<div class="panel pad" style="margin-bottom:12px"><div class="bar"><i style="width:${p.total ? p.lvl / p.total * 100 : 0}%;background:var(--valorant)"></i></div></div>`; }
  else html += '<div class="panel pad hint" style="margin-bottom:12px">No battle pass found for the current act.</div>';
  const ag = K[a.contracts?.ActiveSpecialContract], agc = cs.find(c => c.ContractDefinitionID === a.contracts?.ActiveSpecialContract);
  if (ag && agc) { const p = prog({ c: agc, k: ag }); html += `<div class="sec"><span class="label">Agent contract</span></div><div class="panel pad"><div class="row-flex"><b>${esc(ag.n)}</b><span class="dim">level ${p.lvl} / ${p.total} · ${p.left.toLocaleString()} XP to go</span></div><div class="bar" style="margin-top:8px"><i style="width:${p.total ? p.lvl / p.total * 100 : 0}%;background:var(--valorant)"></i></div></div>`; }
  const ms = (a.contracts?.Missions || []).filter(x => !x.Complete).map(x => ({ x, d: M[x.ID] || { t: 'Mission' }, got: Object.values(x.Objectives || {})[0] || 0 })).sort((p, q) => Date.parse(p.x.ExpirationTime) - Date.parse(q.x.ExpirationTime));
  html += `<div class="sec"><span class="label">Missions</span><span class="dim">${ms.length} open</span></div>` + (ms.length ? `<div class="panel tbl-wrap"><table class="tbl"><tbody>${ms.map(({ x, d: md, got }) => `<tr><td class="main">${esc(md.t)}${md.type ? ` <span class="dim">· ${esc(md.type)}</span>` : ''}</td><td style="width:30%"><div class="bar"><i style="width:${md.need ? Math.min(100, got / md.need * 100) : 0}%;background:var(--valorant)"></i></div></td><td class="r mono">${got.toLocaleString()}${md.need ? ' / ' + md.need.toLocaleString() : ''}</td><td class="r mono dim">${md.xp > 0 ? md.xp.toLocaleString() + ' XP' : ''}</td><td class="r dim">${x.ExpirationTime && !x.ExpirationTime.startsWith('0001') ? shopLeft((Date.parse(x.ExpirationTime) - now) / 1000) : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="panel empty">All missions done.</div>');
  el().innerHTML = html;
}
let shopLast; // last store answer for 10 min (Refresh clears it): tab switches and wishlist stars don't re-ask Riot
// Web version: no Riot Client, so the shop asks Riot from this browser (riot.js) after you sign in on Riot's page.
const riotAsk = what => isApp ? api('/' + what, S.valRegion) : import('./riot.js').then(r => r[what](S.valRegion));
const riotSignIn = (R, err) => `${err ? `<b style="color:var(--txt)">${esc(err)}</b>` : ''}<ol style="margin:12px 0 0;padding-left:18px;display:grid;gap:12px">
  <li>Region: <select class="in" id="rsReg" aria-label="Region">${Object.entries({ eu: 'Europe', na: 'North America', ap: 'Asia Pacific', kr: 'Korea', latam: 'LATAM', br: 'Brazil' }).map(([v, t]) => `<option value="${v}" ${S.valRegion === v ? 'selected' : ''}>${t}</option>`).join('')}</select></li>
  <li><a class="btn pri" href="${esc(R.LOGIN)}" target="_blank" rel="noopener">Sign in with Riot</a></li>
  <li>You land on an empty playvalorant.com page. Copy its whole address, then come back here.</li>
  <li><button class="btn pri" data-act="rs-paste">Paste address</button> <input class="in" id="rsUrl" placeholder="or paste it here" aria-label="Address from Riot" autocomplete="off" spellcheck="false" style="width:150px"></li></ol>
  <p style="margin:10px 0 0">That address works as your login for 1 hour. Never send it to anyone. This site keeps it only in this tab, never your password, and forgets it when you close the tab.</p>`;
const riotPaste = text => import('./riot.js').then(R => { R.signIn(text); shopLast = accLast = null; route(true, true); }).catch(e => toast(e.message, { bad: true }));
document.addEventListener('input', e => { if (e.target.id === 'rsUrl' && e.target.value.includes('access_token')) riotPaste(e.target.value); });
document.addEventListener('change', e => { if (e.target.id === 'rsReg') { S.valRegion = e.target.value; saveS(); } });
async function shopPage(ctx, pick, sub = '') {
  head('Valorant shop', [['Library'], ['Valorant shop']], 'var(--valorant)');
  const R = isApp ? null : await import('./riot.js');
  const fresh = shopLast && Date.now() - shopLast.t < 6e5;
  // Skeleton cards on first load; a refresh keeps the shop on screen until the new one is in.
  if (!fresh && !$('#view .shop-top')) view().innerHTML = `<div class="skel" style="width:40%;height:30px;margin-bottom:22px"></div><div class="shop">${'<div class="skel" style="height:206px;border-radius:var(--r)"></div>'.repeat(4)}</div>`;
  const [d, m, , rates] = await Promise.all([(fresh ? Promise.resolve(shopLast.d) : riotAsk('valshop').then(d => ((shopLast = { t: Date.now(), d }), d))).catch(e => ({ err: e.message })), skinMap(), riotLoad(), fx()]);
  if (!ctx.alive()) return;
  if (!d.err) keepExtra(d);
  // Accounts: tracked ones plus any with a saved shop. Only the one signed in to the Riot Client has a live shop.
  if (!isApp && validId(d.account) && !S.valName) { S.valName = d.account; S.valAccs = valAccs(); saveS(); } // stats follow the account you signed in to
  if (!d.err) saveShop(d); // links the signed-in account's PUUID first, which renames it here if its Riot ID changed
  const saved = Object.keys(localStorage).filter(k => k.startsWith('atShop:')).map(k => k.slice(7)).filter(validId);
  const accs = [...new Map([...valAccs(), d.account].filter(Boolean).map(n => [n.toLowerCase(), n])).values()];
  saved.forEach(k => accs.some(n => n.toLowerCase() === k) || accs.push(k));
  // Names that no longer exist on Riot (renamed before the app knew the account): move them over, or offer a merge.
  // Shown from what's cached; checked in the background (HenrikDev can be slow or rate limited) and repainted when it changes.
  const chk = key('valorant') ? accs.filter(n => !same(n, d.account)) : [], was = chk.map(n => cget('vgone:' + n.toLowerCase())?.data ?? null);
  if (chk.length) Promise.all(chk.map((n, i) => fetchC('vgone:' + n.toLowerCase(), () => valNewName(n).then(v => v ?? null), 86400).catch(() => was[i]))) // failed check = no change, never a repaint loop
    .then(r => ctx.alive() && r.some((v, i) => v !== was[i]) && route(true, true));
  const gone = chk.map((n, i) => [n, was[i]]).filter(([, v]) => v != null);
  for (const [n, to] of gone) if (to) { valRename(n, to); return route(true, true); }
  const mergeTip = gone.length && d.account ? `<div class="panel pad hint" style="margin-bottom:12px">${gone.map(([n]) => `<b>${esc(n)}</b> no longer exists on Riot. Was it renamed to <b>${esc(d.account)}</b>? <button class="btn" data-act="val-merge" data-from="${esc(n)}" data-to="${esc(d.account)}">Merge into ${esc(d.account.split('#')[0])}</button>`).join('<br>')}</div>` : '';
  const acc = pick || d.account || S.valName || '', live = !d.err && acc.toLowerCase() === (d.account || '').toLowerCase();
  const cfg = vpCfg(acc), t0 = shopLast?.t || Date.now(); vpFmt = moneyFmt(cfg, rates);
  const sym = CUR[cfg.cur] || cfg.cur + ' ';
  const priceBtn = `<button class="ib" data-act="shop-reload" title="Reload from Riot (loaded ${ago(t0)})" aria-label="Reload shop">${icon('refresh')}</button>${isApp ? `<button class="btn" popovertarget="riotPop" title="Switch the account signed in to the Riot Client">${icon('person')} Switch account</button>` : R.signedIn() ? '<button class="btn" data-act="rs-out">Sign out</button>' : ''}<button class="btn" data-act="vp-price" data-acc="${esc(acc)}" title="Real-money price of VP for this account">${sym}${cfg.price} / ${cfg.vp.toLocaleString()} VP</button>`;
  const priceForm = `<div class="panel pad vpform" id="vpForm" hidden><div class="row-flex">
      <span class="label">Pack price for ${esc(acc)}</span><select class="in" id="vpCur">${Object.keys(CUR).map(c => `<option ${c === cfg.cur ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <input class="in mono" id="vpP" type="number" step="0.01" min="0.01" value="${cfg.price}" style="width:110px"><span class="dim">for</span><input class="in mono" id="vpN" type="number" step="1" min="1" value="${cfg.vp}" style="width:100px"><span class="dim">VP</span>
      <button class="btn pri" data-act="vp-save" data-acc="${esc(acc)}">Save</button></div>
    <div class="row-flex" style="margin-top:10px"><span class="hint">Presets:</span>${VP_PRESETS.map(([n, c, p, v]) => `<button class="btn" data-act="vp-preset" data-c="${c}" data-p="${p}" data-v="${v}">${n} · ${CUR[c]}${p} / ${v} VP</button>`).join('')}
      <span class="hint">Use the price your Riot client shows. Turkey prices apply to Turkey-registered accounts only.${rates.day ? ` Exchange rates: ECB, ${esc(rates.day)}.` : ''}</span></div></div>`;
  const tabs = accs.length > 1 ? `<div class="seg accs">${accs.map(n => `<button class="${n.toLowerCase() === acc.toLowerCase() ? 'on' : ''}" data-href="#/shop/${encodeURIComponent(n)}${sub && '/' + sub}" title="${esc(n)}">${esc(accLabel(n, accs))}${n.toLowerCase() === d.account?.toLowerCase() ? ' · live' : ''}</button>`).join('')}</div>` : '';
  const base = acc ? '#/shop/' + encodeURIComponent(acc) : '#/shop'; // no account yet: '#/shop//stats' would match no route
  const views = `<div class="seg" style="margin-bottom:16px">${[['', 'Shop'], ['collection', 'Collection'], ['loadout', 'Loadout'], ['pass', 'Battle pass'], ['prices', 'Price list'], ['stats', 'Stats']].map(([v, t]) => `<button class="${v === sub ? 'on' : ''}" data-href="${base}${v && '/' + v}">${t}</button>`).join('')}</div>`;
  if (sub === 'loadout' || sub === 'pass') { view().innerHTML = `${mergeTip}<div class="shop-top">${tabs}<div class="wallet">${priceBtn}</div></div>${priceForm}${views}<div id="vacc"><div class="panel pad"><div class="skel" style="width:30%"></div></div></div>`; return valAccView(ctx, sub, acc, d, m); }
  if (sub) return (view().innerHTML = `${mergeTip}<div class="shop-top">${tabs}<div class="wallet">${priceBtn}</div></div>${priceForm}${views}` + { collection: collectionView, prices: priceView, stats: statsView }[sub](acc, m));
  if (!live) {
    const hist = shopHist(acc), last = hist[0];
    const today = last?.t >= Math.floor(Date.now() / 864e5) * 864e5; // shops reset 00:00 UTC
    const why = !isApp && d.err ? (today ? `<details><summary>Today's shop is saved below. Sign in with Riot for your wallet and bundles</summary>${riotSignIn(R, d.err)}</details>` : riotSignIn(R, d.err)) : d.err ? esc(d.err) : `Live shop shows for the account signed in to ${isApp ? 'the Riot Client' : 'Riot here'} (${esc(d.account)}). Sign in to ${esc(acc)} there to check it now.`
      + (riotSaved.some(n => n.toLowerCase() === acc.toLowerCase()) ? ` <button class="btn pri" data-act="riot-switch" data-n="${esc(acc)}">Switch Riot Client to ${esc(acc.split('#')[0])}</button>` : '');
    return (view().innerHTML = `${mergeTip}<div class="shop-top">${tabs}<div class="wallet">${priceBtn}</div></div>${priceForm}${views}<div class="panel pad hint" style="margin-bottom:12px">${why}${isApp || R.signedIn() ? ' <button class="btn" data-act="shop-reload">Try again</button>' : ''}</div>` + (last ? `
      <div class="sec" style="margin-top:0"><span class="label">${today ? 'Today' : 'Last saved'} · ${esc(acc)}</span><span class="dim">${today ? leftAt(Math.ceil(Date.now() / 864e5) * 864e5) : date(last.t)}</span></div>
      <div class="shop">${last.s.map((id, i) => skinCard(m, id, last.p?.[i])).join('')}</div>${nightHtml(acc, m)}${wishPanel(m, hist)}${histTable(m, hist)}` : `${acc ? `<div class="panel empty">No saved shop for ${esc(acc)} yet.</div>` : ''}${nightHtml(acc, m)}${wishPanel(m, hist)}`));
  }
  const { hist, offers } = saveShop(d);
  const seen = id => hist.filter(h => h.s.includes(id)).length;
  const vp = d.wallet?.[VP];
  // Price line extra: how much VP is missing when the wallet can't cover it.
  const need = p => vp != null && p > vp ? ` · <span class="l">need ${(p - vp).toLocaleString()} more</span>` : '';
  const wallet = d.wallet ? `<div class="wallet">${[[VP, 'VP'], ['e59aa87c-4cbf-517a-5983-6e81511be9b7', 'Radianite'], ['85ca954a-41f2-ce94-9b45-8ca3dd39a00d', 'Kingdom Credits']].map(([k, l]) => `<span><img class="vpi" src="https://media.valorant-api.com/currencies/${k}/displayicon.png" alt=""><b class="mono">${(d.wallet[k] ?? 0).toLocaleString()}</b> ${l}${k === VP && d.wallet[k] ? ` <span class="dim">≈ ${esc(vpFmt(d.wallet[k]))}</span>` : ''}</span>`).join('')}${priceBtn}</div>` : `<div class="wallet">${priceBtn}</div>`;
  view().innerHTML = `${mergeTip}<div class="shop-top">${tabs}${wallet}</div>${priceForm}${views}
    <div class="sec" style="margin-top:0"><span class="label">Today · ${esc(d.account || 'your shop')}</span><span class="dim">${offers.length ? `${offers.reduce((a, o) => a + (o[1] || 0), 0).toLocaleString()} VP for all ${offers.length} · ` : ''}${leftAt(d.skins?.SingleItemOffersRemainingDurationInSeconds && t0 + d.skins.SingleItemOffersRemainingDurationInSeconds * 1e3)}</span></div>
    <div class="shop">${offers.map(([id, p]) => skinCard(m, id, p, (seen(id) > 1 ? ` · seen ${seen(id)}×` : '') + need(p))).join('') || '<span class="dim">No offers.</span>'}</div>
    <div id="bundles"></div>
    ${nightHtml(acc, m, need)}
${wishPanel(m, hist)}${histTable(m, hist)}`;
  bundlesPaint(m, d.bundles || [], t0, need, new Set((d.owned || []).map(x => String(x).toLowerCase())));
}
// Featured bundles: names/art from valorant-api.com (cached a week), skins as cards, other items counted.
const SKIN_T = 'e7c63390-eda7-46e0-bb7a-a6abdacd2433';
// Single-item prices: bundle discounts only apply to the whole bundle, one item costs its BasePrice.
const ACC_T = { 'dd3bf334-87f3-40bd-b043-682a57a8dc3a': 'Buddy', '3f296c07-64c3-494c-923b-fe692a4fa1bd': 'Card', 'd5f120f8-ff8c-4aac-92ea-f2b5acbe9475': 'Spray', 'de7caa6b-adf7-4588-bbd1-143831e786c6': 'Title', '3ad1b2b2-acdb-4524-852f-954a76ddae0a': 'Variant' };
async function bundlesPaint(m, bs, t0, need, owned = new Set()) {
  const el = $('#bundles'); if (!el || !bs.length) return;
  const info = await Promise.all(bs.map(b => fetchC('vbundle:' + b.DataAssetID, () => get('https://valorant-api.com/v1/bundles/' + b.DataAssetID).then(x => x.data), 7 * 86400).catch(() => ({}))));
  if (!el.isConnected) return;
  el.innerHTML = bs.map((b, i) => {
    const skins = (b.Items || []).filter(x => x.Item?.ItemTypeID === SKIN_T), acc = (b.Items || []).filter(x => x.Item?.ItemTypeID !== SKIN_T);
    const cost = b.TotalDiscountedCost?.[VP] ?? b.Items?.reduce((a, x) => a + (x.DiscountedPrice || 0), 0), base = b.TotalBaseCost?.[VP];
    // Owned skins: Riot takes their bundle price off the bundle. Only skins are checked (accessory ownership isn't fetched).
    const own = skins.filter(x => owned.has(x.Item.ItemID.toLowerCase())), pay = Math.max(0, cost - own.reduce((a, x) => a + (x.DiscountedPrice || 0), 0));
    const single = (b.Items || []).filter(x => !own.includes(x)).reduce((a, x) => a + (x.BasePrice || 0), 0);
    return `<div class="sec"><span class="label">Bundle · ${esc(info[i].displayName || 'Featured')}</span><span class="dim">${leftAt(b.DurationRemainingInSeconds && t0 + b.DurationRemainingInSeconds * 1e3)}</span></div>
      <div class="bundle panel"${info[i].displayIcon ? ` style="--img:url('${esc(info[i].displayIcon)}')"` : ''}><div class="bundle-h"><b class="mono">${cost ? cost.toLocaleString() + ' VP' : ''}</b>${cost && vpFmt ? ` <span class="cash mono">${esc(vpFmt(cost))}</span>` : ''}${base && base > cost ? ` <s class="dim">${base.toLocaleString()}</s>` : ''}${cost ? need(cost) : ''}${b.WholesaleOnly ? '<span class="dim"> · whole bundle only</span>' : ''}</div>
      ${own.length && cost ? `<div class="bundle-h"><span>You pay <b class="mono">${pay.toLocaleString()} VP</b>${vpFmt ? ` <span class="cash mono">${esc(vpFmt(pay))}</span>` : ''} <span class="dim">· you own ${own.length} of ${skins.length} skins</span>${need(pay)}</span></div>` : ''}
      ${cost && single > pay ? `<div class="hint">Bought one by one: ${single.toLocaleString()} VP · bundle saves ${(single - (own.length ? pay : cost)).toLocaleString()} VP</div>` : ''}
      <div class="shop">${skins.map(x => owned.has(x.Item.ItemID.toLowerCase()) ? skinCard(m, x.Item.ItemID, null, '<span class="tag">owned</span>') : b.WholesaleOnly ? skinCard(m, x.Item.ItemID, x.DiscountedPrice) : skinCard(m, x.Item.ItemID, x.BasePrice, (x.DiscountedPrice < x.BasePrice ? ` · ${x.DiscountedPrice.toLocaleString()} in bundle` : '') + need(x.BasePrice))).join('')}</div>
      ${acc.length ? `<div class="hint" style="margin-top:10px">${b.WholesaleOnly ? 'Also in it' : 'Bought one by one'}: ${acc.map(x => `${ACC_T[x.Item?.ItemTypeID] || 'Item'}${b.WholesaleOnly ? '' : ' ' + (x.BasePrice ?? 0).toLocaleString() + ' VP'}`).join(' · ')}</div>` : ''}</div>`;
  }).join('');
}
// Skin viewer: every upgrade level and chroma with its in-game video (or render when Riot has none). Fetched on open, not cached.
async function skinView(id) {
  const dl = $('#skinDlg');
  // Opens at once with a placeholder; the click that picked another skin meanwhile wins.
  dl.dataset.id = id; dl.innerHTML = '<div class="skel" style="width:45%;height:26px;margin-bottom:14px"></div><div class="sv-media skel" style="height:auto"></div>';
  if (!dl.open) dl.showModal();
  const s = (await get('https://valorant-api.com/v1/weapons/skins/' + id).catch(e => { if (dl.dataset.id === id) dl.close(); throw e; })).data;
  if (dl.dataset.id !== id || !dl.open) return;
  const lvl = s.levels.map((l, i) => ({ t: i ? `Level ${i + 1} · ${(l.levelItem || '').split('::')[1]?.replace(/([a-z])([A-Z])/g, '$1 $2') || 'Upgrade'}` : 'Base', v: l.streamedVideo, img: l.displayIcon || s.displayIcon }));
  const chr = s.chromas.map((c, i) => ({ t: c.displayName.replace(/^[\s\S]*\(|\)\s*$/g, '').replace(s.displayName, '').trim() || 'Standard', v: i ? c.streamedVideo : null, img: c.fullRender || c.displayIcon, sw: c.swatch }));
  const media = o => o.v ? `<video src="${esc(o.v)}" autoplay loop muted playsinline controls></video>` : `<img src="${esc(o.img || '')}" alt="">`;
  const wl = on => `<button class="btn${on ? ' pri' : ''}" id="svWish" aria-pressed="${on}">${on ? '★ On wishlist' : '☆ Add to wishlist'}</button>`;
  dl.innerHTML = `<form method="dialog"><button class="ib" aria-label="Close">${icon('x')}</button></form><div class="sv-top"><h2>${esc(s.displayName)}</h2>${wl(wish().some(x => x.id === id))}</div><div class="sv-media">${media(lvl.find(l => l.v) || lvl[0])}</div>
    <div class="label">Upgrades</div><div class="sv-row">${lvl.map((l, i) => `<button class="btn${l === (lvl.find(x => x.v) || lvl[0]) ? ' pri' : ''}" data-m="l${i}">${esc(l.t)}${l.v ? ' ▶' : ''}</button>`).join('')}</div>
    ${chr.length > 1 ? `<div class="label">Variants</div><div class="sv-row">${chr.map((c, i) => `<button class="btn sv-chroma" data-m="c${i}" title="${esc(c.t)}">${c.sw ? `<img src="${esc(c.sw)}" alt="">` : ''}${esc(c.t)}${c.v ? ' ▶' : ''}</button>`).join('')}</div>` : ''}`;
  dl.onclick = e => {
    if (e.target.closest('#svWish')) { e.target.closest('#svWish').outerHTML = wl(toggleWish(id, s.displayName)); if (location.hash.startsWith('#/shop')) route(true, true); return; }
    const b = e.target.closest('[data-m]'); if (!b) return;
    dl.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('pri', x === b)); const m = b.dataset.m;
    dl.querySelector('.sv-media').innerHTML = media((m[0] === 'l' ? lvl : chr)[+m.slice(1)]); };
}
// Outside the box closes the viewer (a click on its own padding is e.target === dialog too, so check the box).
$('#skinDlg').addEventListener('click', e => { const r = e.currentTarget.getBoundingClientRect(); if (e.target === e.currentTarget && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) e.currentTarget.close(); });
$('#skinDlg').addEventListener('close', e => { e.target.innerHTML = ''; e.target.dataset.id = ''; }); // stops the video
// Search box: every tiered skin (not Standard/Random), picking one opens the viewer with its ☆ button.
const wishFind = m => { const sk = {}; for (const v of Object.values(m)) if (v.c) sk[v.n] = v.s;
  return `<input class="in" id="wishFind" list="wishSkins" placeholder="Search any skin to add…" aria-label="Search skins" autocomplete="off" style="max-width:280px;margin-left:auto"><datalist id="wishSkins">${Object.keys(sk).sort().map(n => `<option value="${esc(n)}" data-id="${sk[n]}">`).join('')}</datalist>`; };
document.addEventListener('change', e => { if (e.target.id !== 'wishFind') return; const o = [...$('#wishSkins').options].find(o => o.value === e.target.value); if (o) { e.target.value = ''; skinView(o.dataset.id); } });
// Wishlist panel: every starred skin with when it was last in this account's shop.
const wishPanel = (m, hist) => { const w = wish(); if (!w.length) return `<div class="sec"><span class="label">Wishlist</span>${wishFind(m)}</div><div class="panel pad hint">Search a skin above, or click one in your shop, and press ☆ Add to wishlist. You get an alert when it shows up in your shop.</div>`;
  const last = id => hist.find(h => h.s.some(l => m[l]?.s === id));
  return `<div class="sec"><span class="label">Wishlist</span><span class="dim">${w.length} skin${w.length === 1 ? '' : 's'}</span>${wishFind(m)}</div>
  <div class="panel tbl-wrap"><table class="tbl"><tbody>${w.map(x => `<tr><td class="main"><span class="link" data-act="skin" data-id="${esc(x.id)}" role="button" tabindex="0" style="cursor:pointer">★ ${esc(x.n)}</span></td><td class="dim">${last(x.id) ? 'last in your shop ' + date(last(x.id).t) : 'not seen in your saved shops'}</td><td class="r"><button class="btn" data-act="wish-del" data-id="${esc(x.id)}">Remove</button></td></tr>`).join('')}</tbody></table></div>`; };
// Last week shown; older shops sit in a closed <details>, which the browser doesn't lay out or load pictures for until opened.
const histRows = (m, hs) => `<table class="tbl hist"><tbody>${hs.map(h => `<tr><td class="mono">${date(h.t)}</td><td><div class="shop mini">${h.s.map((id, i) => skinCard(m, id, h.p?.[i])).join('')}</div></td></tr>`).join('')}</tbody></table>`;
const histTable = (m, hist) => `<div class="sec"><span class="label">Shop history</span><span class="dim">${hist.length} shop${hist.length === 1 ? '' : 's'} saved</span></div>
  <div class="panel tbl-wrap">${histRows(m, hist.slice(0, 7))}${hist.length > 7 ? `<details class="hist-more"><summary>Show ${hist.length - 7} older shop${hist.length === 8 ? '' : 's'}</summary>${histRows(m, hist.slice(7))}</details>` : ''}</div>
  <div class="hint" style="margin-top:10px">Saved automatically while the app runs and you are signed in to the Riot Client (Valorant itself can stay closed), and each time you open this page.</div>`;

// ---------- settings
const SET_CATS = [['acc', 'Accounts', 'person'], ['look', 'Appearance', 'sliders'], ['play', 'Play & sessions', 'pulse'], ['share', 'Phone & Discord', 'share'], ['app', 'App & data', 'gear']];
// Settings: one category at a time (remembered for this run); a search shows matches from every category.
const setCat = k => { sessionStorage.setItem('atSet', k); const w = $('.set-wrap'); if (!w) return;
  w.querySelectorAll('[data-setcat]').forEach(b => b.classList.toggle('on', b.dataset.setcat === k)); w.querySelectorAll('.set').forEach(st => st.classList.toggle('off-cat', st.dataset.cat !== k)); };
document.addEventListener('click', e => { const b = e.target.closest('[data-setcat]'); if (!b) return; const q = $('#setQ'); if (q?.value) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); } setCat(b.dataset.setcat); });
function settingsPage(ctx) {
  head('Settings', [['All Tracker'], ['Settings']]);
  const sel = (k, opts) => `<select class="in" data-k="${k}">${Object.entries(opts).map(([v, l]) => `<option value="${v}" ${String(S[k]) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const inp = (k, ph, type = 'text') => `<input class="in" data-k="${k}" value="${esc(S[k])}" placeholder="${esc(ph)}" type="${type}" autocomplete="off" spellcheck="false">`;
  const tr = g => Object.fromEntries(Object.entries(TRACKERS[g]).map(([k, v]) => [k, v[0]]));
  // Built-in key: a switch; the key box shows only when using your own.
  const keyField = (g, own, k, label, ph) => !APP.keys?.[g] ? `<label class="field"><span>${label}</span>${inp(k, ph, 'password')}</label>`
    : `<label class="field"><span>Use my own key</span><input type="checkbox" class="switch" data-k="${own}" ${S[own] ? 'checked' : ''}></label>`
      + (S[own] ? `<label class="field"><span>${label}</span>${inp(k, ph, 'password')}</label>` : `<div class="field"><span>${label}</span><span class="hint">Built in</span></div>`);
  const cat = sessionStorage.getItem('atSet') || 'acc';
  view().innerHTML = `<div class="set-wrap" data-cat="${cat}"><nav class="set-nav"><input class="in" id="setQ" type="search" placeholder="Search settings" aria-label="Search settings" autocomplete="off">
    ${SET_CATS.map(([k, t, ic]) => `<button class="${k === cat ? 'on' : ''}" data-setcat="${k}">${icon(ic)}${t}</button>`).join('')}</nav><div class="set-body">
    <div class="set" data-cat="acc"><div><h3>CS2</h3><p>Stats from Leetify. Get a free key at leetify.com/app/developer.</p></div><div class="fields">
      <label class="field"><span>Steam64 ID</span>${inp('cs2Id', isApp ? 'found from Steam' : '7656119…')}</label>
      ${keyField('cs2', 'ownLeet', 'leetifyKey', 'Leetify API key', 'key')}
      <div class="field"><span></span><div class="row-flex"><button class="btn" data-act="test" data-g="cs2">Test connection</button><span id="t-cs2"></span></div></div></div></div>
    <div class="set" data-cat="acc"><div><h3>Valorant</h3><p>Stats from HenrikDev (free key via their Discord, docs.henrikdev.xyz). Live round score works in the PC app.</p></div><div class="fields">
      <label class="field"><span>Riot ID</span>${inp('valName', isApp ? 'found when the Riot Client is open' : 'name#tag')}</label>
      <div class="field"><span>Accounts</span><div class="row-flex">${valAccs().map(n => `<button class="btn${n === S.valName ? ' pri' : ''}" data-act="valacc-del" data-n="${esc(n)}" title="Stop tracking ${esc(n)}">${esc(n)} ×</button>`).join('') || '<span class="hint">Accounts you sign in to in the Riot Client are added automatically.</span>'}</div></div>
      <div class="field"><span>Add alt</span><div class="row-flex"><input class="in grow" id="valAdd" placeholder="name#tag" autocomplete="off" spellcheck="false"><button class="btn" data-act="valacc-add">Add</button></div></div>
      <div class="field"><span>Shop without Riot Client</span><div class="row-flex" id="rwState">${isApp ? '<span class="hint">…</span>' : '<a class="btn" href="#/shop">Open the shop to sign in</a>'}</div></div>
      <label class="field"><span>Region</span>${sel('valRegion', { eu: 'Europe', na: 'North America', ap: 'Asia Pacific', kr: 'Korea', latam: 'LATAM', br: 'Brazil' })}</label>
      ${keyField('valorant', 'ownHen', 'henrikKey', 'HenrikDev API key', 'HDEV-…')}
      <div class="field"><span></span><div class="row-flex"><button class="btn" data-act="test" data-g="valorant">Test connection</button><span id="t-valorant"></span></div></div></div></div>
    <div class="set" data-cat="acc"><div><h3>Deadlock</h3><p>Stats from deadlock-api.com. No key needed.</p></div><div class="fields">
      <label class="field"><span>Steam ID</span>${inp('dlId', 'Steam64 or account ID')}</label>
      <label class="field"><span>Counter-item alerts<br><small class="dim">beep when an enemy buys an item that beats your hero · only matches deadlock-api can watch (top 200)</small></span><input type="checkbox" class="switch" data-k="dlCounter" ${S.dlCounter ? 'checked' : ''}></label>
      <div class="field"><span></span><div class="row-flex"><button class="btn" data-act="test" data-g="deadlock">Test connection</button><span id="t-deadlock"></span></div></div></div></div>
    <div class="set" data-cat="acc"><div><h3>Trackers</h3><p>Where "open profile" buttons take you.</p></div><div class="fields">
      <label class="field"><span>CS2</span>${sel('trackCs2', tr('cs2'))}</label><label class="field"><span>Valorant</span>${sel('trackVal', tr('valorant'))}</label><label class="field"><span>Deadlock</span>${sel('trackDl', tr('deadlock'))}</label></div></div>
    <div class="set" data-cat="look"><div><h3>Appearance</h3><p>Theme, colour, text size and the sidebar.</p></div><div class="fields">
      <label class="field"><span>Appearance</span>${sel('theme', { dark: 'Dark', light: 'Light', system: 'Match system' })}</label>
      <label class="field"><span>Accent colour</span><div class="row-flex">${sel('accent', ACCENTS)}${S.accent === 'custom' ? `<input type="color" data-k="accentHex" value="${esc(S.accentHex)}" aria-label="Custom accent colour">` : ''}</div></label>
      <label class="field"><span>Text size</span>${sel('zoom', { 0.9: 'Small', 1: 'Normal', 1.1: 'Large', 1.2: 'Larger' })}</label>
      <label class="field"><span>Animations</span><input type="checkbox" class="switch" data-k="motion" ${S.motion ? 'checked' : ''}></label>
      <label class="field"><span>Start page</span>${sel('home', Object.fromEntries([['#/', 'Overview'], ['#/live', 'Live'], ...flatNav.filter(n => n[1] !== '#/').map(n => [n[1], n[0]])]))}</label>
      <div class="field"><span>Sidebar</span><div class="row-flex">${flatNav.filter(n => !['#/', '#/settings'].includes(n[1])).map(([t, h]) => `<label class="tag"><input type="checkbox" data-nav="${h}" ${S.hideNav.includes(h) ? '' : 'checked'}> ${esc(t)}</label>`).join('')}</div></div>
      <label class="field"><span>Density</span>${sel('density', { comfortable: 'Comfortable', compact: 'Compact' })}</label>
      <label class="field"><span>Corners</span>${sel('corners', { round: 'Rounded', square: 'Square' })}</label>
      <label class="field"><span>Icon-only sidebar</span><input type="checkbox" class="switch" data-k="sideMini" ${S.sideMini ? 'checked' : ''}></label>
      <div class="field"><span>Page layouts</span><div class="row-flex"><span class="hint grow">Use the customise button on the overview or a game page.</span><button class="btn" data-act="lay-reset-all">Reset all layouts</button></div></div>
    </div></div>
    <div class="set" data-cat="play"><div><h3>Play & sessions</h3><p>Refresh speed, when a session day starts, and reminders while you play.</p></div><div class="fields">
      <label class="field"><span>Open Live when a match starts</span><input type="checkbox" class="switch" data-k="autoLive" ${S.autoLive ? 'checked' : ''}></label>
      <label class="field"><span>Auto refresh${isApp ? '<br><small class="dim">while you play and 30 min after, else every 5 min</small>' : ''}</span>${sel('refresh', { 30: 'Every 30 seconds', 60: 'Every minute', 120: 'Every 2 minutes', 300: 'Every 5 minutes' })}</label>
      <label class="field"><span>Daily play limit<br><small class="dim">a reminder 15 min before and at the limit</small></span>${sel('playLimit', { 0: 'Off', 60: '1 hour', 90: '1.5 hours', 120: '2 hours', 180: '3 hours', 240: '4 hours', 300: '5 hours', 360: '6 hours' })}</label>
      <label class="field"><span>Session resets at</span>${sel('resetHour', Object.fromEntries([0, 3, 4, 5, 6, 8].map(h => [h, String(h).padStart(2, '0') + ':00'])))}</label>
      ${isApp ? `<label class="field"><span>Notify when a match is found<br><small class="dim">Windows notification: live stats ready</small></span><input type="checkbox" class="switch" data-k="notify" ${S.notify ? 'checked' : ''}></label>` : ''}
      <label class="field"><span>Tilt guard<br><small class="dim">suggest a break after 3 losses in a row today</small></span><input type="checkbox" class="switch" data-k="tilt" ${S.tilt !== false ? 'checked' : ''}></label>
      ${isApp ? `<label class="field"><span>Session summary<br><small class="dim">today's record when you close a game</small></span><input type="checkbox" class="switch" data-k="sessionSum" ${S.sessionSum !== false ? 'checked' : ''}></label>` : ''}</div></div>
    <div class="set" data-cat="play"><div><h3>Valorant live extras</h3><p>Shown in agent select and in game. No extra API calls: they reuse the rank and K/D lookups the live lobby already makes.</p><p class="mono" style="font-size:12px">HenrikDev calls: ${henCalls.filter(t => t > Date.now() - 6e4).length} last minute · ${henCalls.length} last hour${H.left <= 0 && Date.now() < H.reset ? ` · <b class="l">at the limit, next call in ${Math.ceil((H.reset - Date.now()) / 1e3)} s</b>` : ''}</p></div><div class="fields">
      ${[['vComp', 'Team comp check', 'missing roles in agent select, and your best agent for one on this map'], ['vStrength', 'Team strength', 'average rank, K/D and smurfs per team'], ['vDuo', 'Duo detector', 'who queued together, rank gaps that look boosted'], ['vInstalock', 'Instalock check', 'how a teammate does on the agent they locked'], ['vParty', 'Party rank check', 'in the menus: can your party queue competitive']]
        .map(([k, t, h]) => `<label class="field"><span>${t}<br><small class="dim">${h}</small></span><input type="checkbox" class="switch" data-k="${k}" ${S[k] ? 'checked' : ''}></label>`).join('')}</div></div>
    <div class="set" data-cat="share"><div><h3>${isApp ? 'Website on your phone' : 'PC app'}</h3><p>${isApp ? 'Sends your matches, shop, settings and the live match to your own website, encrypted so only your phone can read them.' : 'Shows the live match and everything your PC app has saved.'}</p></div><div class="fields" id="lkBox">${lkBox()}</div></div>
    ${isApp ? `<div class="set" data-cat="app"><div><h3>App</h3><p>Version, updates and starting with Windows. Updates come from GitHub releases.</p></div><div class="fields">
      <div class="field"><span>Version</span><span class="mono" id="ver">…</span></div>
      <label class="field"><span>Check on start</span><input type="checkbox" class="switch" data-k="autoUpdate" ${S.autoUpdate ? 'checked' : ''}></label>
      <label class="field"><span>Start with Windows<br><small class="dim">hidden in the tray</small></span><input type="checkbox" class="switch" data-k="autostart" ${S.autostart ? 'checked' : ''}></label>
      <div id="upd" class="upd"></div></div></div>
    <div class="set" data-cat="share"><div><h3>Phone live view</h3><p>Shows the Live card on your phone, for when you have no second monitor. The phone must be on the same Wi-Fi. Windows may ask to allow All Tracker on private networks: allow it.</p></div><div class="fields">
      ${phoneFields()}${S.phone && isApp ? `<div class="row-flex"><a class="btn" href="#/tools/phone">${icon('sliders')} Customize phone and Edge look</a></div>` : ''}</div></div>
    <div class="set" data-cat="share"><div><h3>Discord status</h3><p>Shows the game, map, score and your rank on your Discord profile while you play.</p></div><div class="fields">
      <label class="field"><span>Show on Discord</span><input type="checkbox" class="switch" data-k="discord" ${S.discord ? 'checked' : ''}></label>
      <label class="field"><span>Application ID</span>${inp('discordId', '123456789012345678')}</label>
      <div class="field"><span></span><span class="hint grow">Discord needs an app for the status name: open discord.com/developers/applications, press New Application, name it (e.g. "All Tracker", shown as "Playing All Tracker") and copy its Application ID here.</span><button class="btn" data-act="discord-test">Test</button></div></div></div>` : ''}
    <div class="set" data-cat="app"><div><h3>Data</h3><p>Back up or move your settings and crosshair library, or export your matches as a spreadsheet.</p></div><div class="fields"><div class="row-flex">
      <button class="btn" data-act="export">${icon('download')} Export</button><button class="btn" data-act="import">${icon('upload')} Import</button><button class="btn" data-act="csv" title="Every saved match, one row each, for Excel or Google Sheets">${icon('download')} Matches (CSV)</button><button class="btn" data-act="clear-cache">Clear cache</button></div></div></div></div></div>`;
  setCat(cat);
  view().oninput = view().onchange = e => {
    const nv = e.target.dataset.nav; if (nv) { S.hideNav = e.target.checked ? S.hideNav.filter(h => h !== nv) : [...S.hideNav, nv]; return saveS(), nav(); }
    const k = e.target.dataset.k; if (!k) return;
    S[k] = e.target.type === 'checkbox' ? e.target.checked : ['refresh', 'resetHour', 'zoom', 'playLimit'].includes(k) ? +e.target.value : e.target.value.trim();
    if (k === 'accent') { saveS(); return route(true); } // show or hide the colour picker
    if (k === 'ownLeet' || k === 'ownHen') { saveS(); return route(true); }
    if (k === 'autostart') { saveS(); return api('/autostart', S.autostart).catch(err => toast(err.message, { bad: true })); }
    if (k === 'discord' || k === 'discordId') { saveS(); return discordSync(); }
    if (k === 'phone') { saveS(); phoneLast = null; return phoneSync().then(() => route(true)); }
    if (k === 'valName' && e.type === 'change') { S.valAccs = valAccs(); saveS(); return route(true); } // finished typing: keep it in the account list
    saveS();
  };
  if (isApp) { if (APP.version) $('#ver').textContent = 'v' + APP.version; updPaint(); phoneSync(); riotWebPaint(); }
}
// Shop without the Riot Client: off until you sign in to Riot once (valorant.rs keeps the sign-in encrypted for your Windows account).
const RW_WARN = 'Sign in to Riot so the shop works without the Riot Client?\n\n' +
  '• You type your password on Riot\'s own page. All Tracker never sees it.\n' +
  '• All Tracker saves Riot\'s sign-in cookie on this PC, encrypted for your Windows account. It cannot be read on another PC or by another Windows user.\n' +
  '• Anyone or any program using your Windows account could still use that cookie to get into your Riot account. Only do this on your own PC.\n' +
  '• Riot does not officially support this. It can stop working if Riot changes its sign-in.\n\n' +
  'Sign out here, or change your Riot password, to cancel the saved sign-in at any time.';
async function riotWebPaint() {
  const el = $('#rwState'); if (!el) return;
  const r = await api('/riot/web').catch(() => ({}));
  if ($('#rwState')) $('#rwState').innerHTML = r.signed
    ? `<span class="pill on"><i></i>Signed in · saved encrypted on this PC</span><button class="btn" data-act="riot-web-out">Sign out</button>`
    : `<button class="btn" data-act="riot-web-in">Sign in with Riot…</button><span class="hint">Off. Shows the shop with the Riot Client closed.</span>`;
}
window.riotWeb = err => { toast(err || 'Signed in to Riot: the shop now works with the Riot Client closed', err ? { bad: true } : {}); riotWebPaint(); };
// Phone live view: renders the Live card (ranks filled in) off-screen and hands it to the app's network page (phone.rs).
let phoneLast = null, phoneUrl = '', phoneLob = {}, phoneQr = '', phoneSeen = null;
// Switch + QR card, shared by Settings and Tools. The switch's data-k="phone" is handled where it's shown.
const phoneFields = () => `<label class="field"><span>Share live data, stats and shop on my network</span><input type="checkbox" class="switch" data-k="phone" ${S.phone ? 'checked' : ''} ${isApp ? '' : 'disabled'}></label>
  ${S.phone ? `<div class="phone-box" id="phoneBox">${phoneBox()}</div>
  <div class="row-flex" style="padding:12px 0"><button class="btn" data-act="phone-edge">${icon('copy')} Copy iFrame code</button><span class="hint grow"><b>Corsair Xeneon Edge</b>: in iCUE add an iFrame widget to the Edge and paste this code. Pick what it shows under Look, Xeneon Edge.</span></div>` : ''}`;
function phoneTool() {
  const html = `<div class="fields" style="max-width:none">${phoneFields()}</div>${S.phone ? phoneLookPanel() : ''}
    <div class="panel pad" style="margin-top:14px"><div class="label">How it works</div><ul class="hint" style="margin:8px 0 0;padding-left:18px;line-height:1.7">
      <li>No second monitor? Turn this on and scan the code: your phone shows the Live card (score, players, ranks, smurf tags) while you play, plus your Valorant shop and your stats any time this PC is on.</li>
      <li>The phone must be on the same Wi-Fi. Windows may ask to allow All Tracker on private networks: allow it.</li>
      <li>Only devices with the link see it: live card, stats, last match, Valorant shop and music controls. Off by default; the link stays the same after restarts.</li></ul>${isApp ? '' : '<div class="hint" style="margin-top:8px">Needs the All Tracker PC app.</div>'}</div>`;
  return { html, mount: () => { view().onchange = e => { if (e.target.dataset.pl) return phoneLookSet(e.target); if (e.target.dataset.k !== 'phone') return; S.phone = e.target.checked; saveS(); phoneLast = null; phoneSync().then(() => route(true)); }; phoneSync(); } };
}
// Phone and Xeneon Edge look, set from the PC: sent with the live card, applied by the phone whenever it changes here (the phone's own ⚙ still works).
const PL_PARTS = [['score', 'Match score'], ['timer', 'Round timer and enemy buy (CS2)'], ['cstats', 'Your stats (CS2)'], ['players', 'Players and ranks'], ['today', 'Today'], ['map', 'Map record, last matches'], ['me', 'Your profile'], ['music', 'Music player'], ['tabs', 'Menu (Shop, Stats, Music, Last)'], ['pic', 'Map picture (Edge)'],
  ['cPeak', 'Table: peak rank'], ['cKD', 'Table: K/D'], ['rkn', 'Rank names and smurf reasons']];
const PL_LITE = ['tabs', 'pic', 'today', 'map', 'me', 'music']; // off with "Only live data"; same list as LITE in phone.rs
let plDev = 'phone';
function phoneLookPanel() {
  const L = { ...S[plDev + 'Look'], dev: plDev }, edge = plDev === 'edge', sel = (k, opts) => `<select class="input" data-pl="${k}">${opts.map(([v, t]) => `<option value="${v}" ${String(L[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const prev = phoneUrl && phoneUrl.replace(/\/\/[^:/]+:/, '//127.0.0.1:') + '&pv=1' + (edge ? '&edge=1' : '');
  return `<div class="sec"><span class="label">Look</span><span class="dim">changes show within 2 s, no need to touch the phone or Edge</span></div>
    <div class="pl-wrap${edge ? ' edge' : ''}"><div class="fields" style="max-width:none">
      <label class="field"><span>Device</span>${sel('dev', [['phone', 'Phone'], ['edge', 'Xeneon Edge']])}</label>
      <label class="field"><span>Only live data</span><input type="checkbox" class="switch" data-pl="lite" ${PL_LITE.every(h => L.hide.includes(h)) ? 'checked' : ''}></label>
      <label class="field"><span>Screen</span>${sel('tab', [['live', 'Live'], ['shop', 'Shop'], ['stats', 'Stats'], ['music', 'Music'], ['last', 'Last match']])}</label>
      <label class="field"><span>Text size</span>${sel('size', [[0, 'Normal'], [1, 'Bigger'], [2, 'Biggest']])}</label>
      <label class="field"><span>Pure black (OLED)</span><input type="checkbox" class="switch" data-pl="oled" ${L.oled ? 'checked' : ''}></label>
      ${PL_PARTS.map(([k, t]) => `<label class="field"><span>${t}</span><input type="checkbox" class="switch" data-pl="hide" value="${k}" ${L.hide.includes(k) ? '' : 'checked'}></label>`).join('')}</div>
    ${prev ? `<div class="pl-prev"><iframe src="${esc(prev)}" title="Preview"></iframe><span class="hint">Preview</span></div>` : ''}</div>`;
}
function phoneLookSet(i) {
  const L = S[plDev + 'Look'], k = i.dataset.pl;
  if (k === 'dev') { plDev = i.value; return route(true); }
  if (k === 'hide') L.hide = i.checked ? L.hide.filter(h => h !== i.value) : [...L.hide, i.value];
  else if (k === 'lite') { L.hide = [...L.hide.filter(h => !PL_LITE.includes(h)), ...(i.checked ? PL_LITE : [])]; L.tab = 'live'; }
  else L[k] = i.type === 'checkbox' ? i.checked : k === 'size' ? +i.value : i.value;
  view().querySelectorAll('[data-pl]').forEach(x => { const p = x.dataset.pl; if (p === 'hide') x.checked = !L.hide.includes(x.value); if (p === 'lite') x.checked = PL_LITE.every(h => L.hide.includes(h)); if (p === 'tab') x.value = L.tab; });
  saveS(); phoneSync();
}
// Settings card: QR to scan, the link, and whether a phone is watching (it polls every 2s).
const phoneBox = () => {
  const on = phoneSeen != null && phoneSeen < 6;
  return `<div class="phone-qr">${phoneQr || '<div class="skel" style="width:100%;height:100%"></div>'}</div>
    <div class="phone-i"><span class="pill ${on ? 'on' : ''}"><i></i>${on ? 'Phone connected' : 'Waiting for your phone'}</span>
      <ol><li>Connect your phone to the same Wi-Fi as this PC</li><li>Scan the code with the phone camera</li><li>Keep the page open while you play</li></ol>
      <div class="row-flex"><span class="mono phone-url">${esc(phoneUrl || '…')}</span><button class="btn" data-act="phone-copy">${icon('share')} Copy link</button></div>
      <span class="hint">Only devices with this link see it: live card, stats, last match, Valorant shop and music controls. The link stays the same after restarts.</span></div>`;
};
// Phone "Last match" tab: your newest saved match of any game, and today's games for that game.
function phoneLastMatch() {
  const [g, m] = Object.keys(GAMES).map(g => [g, hist(g)[0]]).filter(x => x[1]).sort((a, b) => b[1].t - a[1].t)[0] || [];
  if (!m) return '<div class="ph-last"><div class="ph-wait"><b>No saved matches yet</b><div>Play a match and it shows up here.</div></div></div>';
  const res = m.res === 'W' ? 'Win' : m.res === 'L' ? 'Loss' : 'Draw';
  return `<div class="ph-last"><div class="live-card" data-g="${g}"><div class="live-h">Last match · ${esc(GAMES[g].name)} · ${ago(m.t)}</div><div class="live-b"><span class="big">${esc(m.title)}</span><span class="big ${m.res === 'W' ? 'w' : m.res === 'L' ? 'l' : ''}">${res} ${esc(m.score || '')}</span></div></div>
    <div class="board" style="margin-top:12px"><div class="big"><div class="k">K / D / A</div><div class="v">${m.k ?? '—'}<small>/${m.d ?? '—'}/${m.a ?? '—'}</small></div><div class="dim" style="font-size:12px">${m.k != null ? kd(m.k, m.d) + ' K/D' : ''}</div></div>
      <div class="big"><div class="k">${esc(statLabel[g])}</div><div class="v">${esc(m.stat ?? '—')}</div><div class="dim" style="font-size:12px">${esc(m.sub || '')}</div></div>
      ${m.rank ? `<div class="big"><div class="k">Rating after</div><div class="v">${Number(m.rank).toLocaleString()}</div><div class="dim" style="font-size:12px">Premier</div></div>` : ''}</div>
    <div class="charts bd" style="--g:1;margin-top:16px">${liveSession(g)}</div></div>`;
}
// Phones can't hover: rank names under the icons and smurf reasons as text.
const RK_SHORT = { Ascendant: 'Asc', Immortal: 'Imm', Diamond: 'Dia', Platinum: 'Plat', Radiant: 'Rad' };
function phoneTouch(el) {
  // Agent and tags after the name go in one box: the Xeneon Edge shows it as a second line, phones keep it inline.
  el.querySelectorAll('.vlob td.main').forEach(td => { const n = [...td.childNodes], i = n.findIndex(x => x.nodeType === 3 && x.data.trim()), s = document.createElement('span'); s.className = 'esub'; s.append(...n.slice(i + 1)); td.append(s);
    if (s.firstElementChild?.matches('.dim')) s.firstElementChild.innerHTML = s.firstElementChild.innerHTML.replace(/^ · /, '<span class="sp"> · </span>'); });
  el.querySelectorAll('.vlob img.rk[title]').forEach(i => i.insertAdjacentHTML('afterend', `<small class="rkn">${esc((i.title.match(/^[A-Za-z]+(?: \d)?/)?.[0] || '').replace(/^\w+/, w => RK_SHORT[w] || w))}</small>`));
  el.querySelector('.smurf-sum')?.replaceChildren(el.querySelector('.smurf-sum').textContent.replace(' Hover the tag to see why.', ''));
  el.querySelectorAll('.vlob .tag.smurf[title]').forEach(t => t.closest('td').insertAdjacentHTML('beforeend', `<small class="rkn why">${esc(t.title)}</small>`));
}
// Your own profile tiles (rank, RR, peak, K/D, HS…) for the game being played, else the last one played.
function phoneMe(g) {
  g = g || Object.keys(GAMES).find(ready); const d = g && ready(g) && cget(`prof:${g}:${myId(g)}`)?.data;
  if (!d?.tiles) return '';
  return `<div class="ph-me"><div class="sec"><span class="label">You · ${GAMES[g].name}</span><span class="dim">${esc(d.name || '')}</span></div>
    <div class="board">${d.tiles.map(t => `<div class="big"><div class="k">${esc(t[0])}</div><div class="v">${t[4] || ''}${esc(t[1])}<small>${esc(t[2])}</small></div><div class="dim" style="font-size:12px">${esc(t[3])}</div></div>`).join('')}</div></div>`;
}
// Phone "Shop" tab: the newest saved shop and the running night market of each Valorant account.
let phShop = '', phShopAt = 0;
async function phoneShop() {
  const accs = Object.keys(localStorage).filter(k => k.startsWith('atShop:')).map(k => k.slice(7)).filter(n => validId(n) && shopHist(n)[0]).sort((a, b) => shopHist(b)[0].t - shopHist(a)[0].t);
  if (!accs.length) return '<div class="ph-wait"><b>No saved shop yet</b><div>On the PC, sign in to the Riot Client, or sign in with Riot in All Tracker\'s settings.</div></div>';
  const [m, rates] = await Promise.all([skinMap(), fx()]), reset = Math.ceil(Date.now() / 864e5) * 864e5, was = vpFmt; // shops reset 00:00 UTC
  try {
    return accs.map(n => { const h = shopHist(n)[0], today = h.t >= reset - 864e5; vpFmt = moneyFmt(vpCfg(n), rates);
      return `<div class="sec"><span class="label">${today ? 'Today' : 'Old shop'} · ${esc(valAccs().find(a => same(a, n)) || n)}</span><span class="dim">${today ? leftAt(reset) : 'saved ' + date(h.t)}</span></div>
        <div class="shop">${h.s.map((id, i) => skinCard(m, id, h.p?.[i])).join('')}</div>${nightHtml(n, m)}`; }).join('').replace(/ data-act="skin" data-id="[^"]*" role="button" tabindex="0"/g, ''); // cards don't open on the phone
  } finally { vpFmt = was; }
}
// Phone "Stats" tab: profile tiles, today and the last 5 matches of every game set up.
const phoneRecent = g => { const ms = hist(g).slice(0, 5); return ms.length ? `<div class="panel tbl-wrap" style="margin-top:12px"><table class="tbl"><tbody>${ms.map(x =>
  `<tr><td class="${x.res === 'W' ? 'w' : x.res === 'L' ? 'l' : ''}">${x.res === 'W' ? 'Win' : x.res === 'L' ? 'Loss' : 'Draw'}</td><td class="main">${esc(x.title)}</td><td class="r mono">${x.k ?? '-'}/${x.d ?? '-'}/${x.a ?? '-'}</td><td class="r dim">${ago(x.t)}</td></tr>`).join('')}</tbody></table></div>` : ''; };
const phoneStats = () => Object.keys(GAMES).filter(ready).map(g => { const me = phoneMe(g);
  return me && `<div class="ph-g">${me}<div class="charts bd" style="--g:1;margin-top:12px">${liveSession(g)}</div>${phoneRecent(g)}</div>`; }).join('')
  || '<div class="ph-wait"><b>No stats yet</b><div>Set up a game in All Tracker on the PC.</div></div>';
// Xeneon Edge score card: map or game picture, the score in big numbers, how close each side is to 13. Between matches: your rank and last match.
// hidden: only the Edge page shows it (phone.rs). Pictures: valorant-api.com maps, Steam's game art.
const steamArt = id => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/library_hero.jpg`, EDGE_ART = { cs2: steamArt(730), deadlock: steamArt(1422450) };
let vMaps = null;
function edgeHero(g, d) {
  if (!g) return '';
  if (g === 'valorant' && !vMaps) { vMaps = {}; fetchC('vmaps', () => get('https://valorant-api.com/v1/maps').then(r => Object.fromEntries(r.data.map(m => [m.displayName, m.splash]))), 604800).then(m => (vMaps = m), () => setTimeout(() => (vMaps = null), 6e4)); // failed: retry in a minute
  }
  const p = ready(g) && cget(`prof:${g}:${myId(g)}`)?.data, m = hist(g)[0], art = EDGE_ART[g] || vMaps[d?.title] || vMaps[m?.title.split(' · ')[0]] || '';
  const td = (p?.matches || []).filter(x => x.t >= sessionStart()), n = r => td.filter(x => x.res === r).length, today = `<div class="eh-d"><span>Today</span>${td.length ? `<span><b class="w">${n('W')}</b> won</span><span><b class="l">${n('L')}</b> lost</span><span><b>${kd(sum(td, x => x.k), sum(td, x => x.d))}</b> K/D</span>` : '<span>no matches yet</span>'}</div>`;
  const card = (tag, sub, body, idle = '') => `<div class="eh${idle}" hidden data-g="${g}" data-art="${esc(art)}"><div class="eh-t"><b>${tag}</b><span>${esc(sub)}</span></div>${body}${today}</div>`;
  if (!d) { const t = p?.tiles?.[0], rank = g === 'deadlock' ? p?.rank : t?.[1];
    return card(GAMES[g].name, 'waiting for a match', `<div class="eh-m">${(t?.[4] || '').replace('smallicon', 'largeicon')}${esc(p?.name || '')}</div><div class="eh-s one">${esc(rank && rank !== '—' ? rank : 'Ready')}</div>${g !== 'deadlock' && t?.[3] ? `<div class="eh-n">${esc(t[0])} · ${esc(t[3])}</div>` : ''}${m ? `<div class="eh-x">Last match: ${m.res === 'W' ? 'win' : m.res === 'L' ? 'loss' : 'draw'} ${esc(m.score || '')} · ${esc(m.title)} · ${ago(m.t)}</div>` : ''}`, ' idle'); }
  const [us, them] = d.big.split(' : ').map(Number), bar = v => `<span><i style="width:${Math.min(v / 13, 1) * 100}%"></i></span>`;
  return card(d.vstate === 'MENUS' ? 'PARTY' : 'LIVE', d.tag + liveAge(d), `<div class="eh-m">${esc(d.title)}</div>${Number.isFinite(them) ? `<div class="eh-s"><b class="${us > them ? 'w' : us < them ? 'l' : ''}">${us}</b><i></i><b class="them">${them}</b></div>` : `<div class="eh-s one">${esc(d.big === '—' ? 'Agent select' : d.big)}</div>`}
    ${d.goal ? `<div class="eh-p">${bar(us)}${bar(them)}</div>` : ''}<div class="eh-n ${d.goal?.[1] || ''}">${esc(d.goal ? d.goal[0] : g === 'deadlock' && d.note ? '' : d.sub)}</div>${d.note ? `<div class="eh-x">${esc(d.note)}</div>` : ''}`);
}
async function phoneSync() {
  if (!isApp || (!S.phone && phoneLast === 'off')) return;
  if (!S.phone) { phoneLast = 'off'; return api('/phone', { on: false }).catch(() => {}); }
  // Once a minute and never awaited: a slow skin list must not hold up the live score.
  if (Date.now() - phShopAt > 6e4) { phShopAt = Date.now(); phoneShop().then(h => (phShop = h)).catch(() => {}); }
  const g = liveGame(), d = g && live[g], el = document.createElement('div');
  el.innerHTML = `<div class="ph-live"></div><i hidden id="pl" data-l="${esc(JSON.stringify(S.phoneLook))}" data-e="${esc(JSON.stringify(S.edgeLook))}"></i><!--more-->` + phoneLastMatch() + `<div class="ph-shop">${phShop}</div><div class="ph-stats">${phoneStats()}</div>`; const lv = el.firstChild;
  const mg = g || Object.keys(GAMES).filter(x => hist(x)[0]).sort((a, b) => hist(b)[0].t - hist(a)[0].t)[0] || Object.keys(GAMES).find(ready); // idle: the game you played last
  if (d) { lv.innerHTML = `<div class="ph-main${d.vplayers || d.cs || d.players ? ' on' : ''}${d.cs ? ' cs' : d.players ? ' pl' : ''}"><div class="live-card" data-g="${g}">${liveHtml(d)}</div>${d.cs ? csLive(d.cs) : ''}</div><div class="ph-side"><div class="charts bd ph-today" style="--g:1;margin-top:16px">${liveSession(g)}</div>${d.menu ? '' : `<div class="charts bd ph-map" style="--g:1;margin-top:12px">${liveRecord(g, d.title)}</div>`}</div>`; if (d.vplayers) {
    // Ranks per lobby once: a new lobby (or new picks) re-asks, the score ticking doesn't.
    const k = JSON.stringify(d.vplayers), lob = lv.querySelector('.vlob');
    if (phoneLob.k === k) lob?.replaceWith(...Object.assign(document.createElement('div'), { innerHTML: phoneLob.h }).children);
    else { await valRanks(d.vreg, el); phoneTouch(el); phoneLob = { k, h: (el.querySelector('.vx')?.outerHTML || '') + (el.querySelector('.smurf-sum')?.outerHTML || '') + (el.querySelector('.vlob')?.outerHTML || '') }; }
  } }
  else if (mg) lv.innerHTML = `<div class="ph-side eo" hidden><div class="ph-today">${liveSession(mg)}</div>${phoneRecent(mg)}</div>`;
  lv.insertAdjacentHTML('beforeend', phoneMe(mg)); lv.insertAdjacentHTML('afterbegin', edgeHero(mg, d));
  // Posted every tick (localhost, cheap): the answer also says whether a phone is still polling.
  const r = await api('/phone', { on: true, html: el.innerHTML, qr: !!$('#phoneBox') }).catch(e => (toast('Phone view: ' + e.message, { bad: true }), (S.phone = false), saveS(), null));
  phoneLast = r ? 'on' : 'off'; phoneUrl = r?.url || ''; phoneQr = r?.qr || phoneQr; phoneSeen = r?.seen ?? null;
  const box = $('#phoneBox'), next = box && phoneBox(); if (box && box.innerHTML !== next) box.innerHTML = next;
}
if (isApp) setInterval(phoneSync, 2000);
async function testConn(g, out) {
  out.className = 'mono dim'; out.textContent = 'testing…';
  try { const d = await P[g].profile(myId(g)); cset(`prof:${g}:${myId(g)}`, d, true); out.className = 'ok'; out.textContent = 'OK · ' + d.name; }
  catch (e) { out.className = 'err'; out.textContent = e.message; }
}
// Updates: one state object painted into Settings › App (#upd) whenever it changes; the sidebar foot and a toast flag new versions.
let upd = { s: 'idle' };
const mb = n => (n / 1048576).toFixed(1);
function updPaint() {
  const el = $('#upd'); if (!el) return;
  const u = upd, when = u.at ? new Date(u.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const check = l => `<button class="btn" data-act="update-check">${icon('refresh')} ${l}</button>`;
  el.innerHTML = {
    idle: () => `<div class="upd-h"><span class="upd-dot"></span><div class="grow"><b>Updates</b><span>Not checked yet</span></div>${check('Check for updates')}</div>`,
    checking: () => `<div class="upd-h"><span class="upd-dot spin"></span><div class="grow"><b>Checking for updates…</b><span>Asking GitHub for the latest release</span></div></div>`,
    ok: () => `<div class="upd-h"><span class="upd-dot ok"></span><div class="grow"><b>You're up to date</b><span>v${esc(u.current)} is the latest version · checked ${when}</span></div>${check('Check again')}</div>`,
    new: () => `<div class="upd-h"><span class="upd-dot new"></span><div class="grow"><b>Version ${esc(u.latest.replace(/^v/, ''))} is available</b><span>You have v${esc(u.current)}${u.date ? ' · released ' + new Date(u.date).toLocaleDateString() : ''}</span></div>
        ${u.installable ? `<button class="btn pri" data-act="update-install">${icon('download')} Install and restart</button>` : `<a class="btn" href="${esc(u.url)}" target="_blank" rel="noopener">${icon('ext')} Release page</a>`}</div>
      ${u.changes?.length ? `<div class="upd-new"><div class="label">What's new</div><ul>${u.changes.slice(0, 10).map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}`,
    down: () => `<div class="upd-h"><span class="upd-dot new spin"></span><div class="grow"><b>Downloading ${esc(u.latest || 'update')}…</b><span>${u.total ? `${mb(u.done)} of ${mb(u.total)} MB` : mb(u.done) + ' MB'} · keep the app open</span></div></div>
      <div class="bar upd-bar"><i style="width:${u.total ? (u.done / u.total * 100).toFixed(1) : 5}%"></i></div>`,
    start: () => `<div class="upd-h"><span class="upd-dot new spin"></span><div class="grow"><b>Installing…</b><span>The app closes and opens again on the new version in a few seconds</span></div></div>`,
    err: () => `<div class="upd-h"><span class="upd-dot bad"></span><div class="grow"><b>${esc(u.what || 'Update failed')}</b><span class="err">${esc(u.error)}</span></div>${check('Try again')}</div>`,
  }[u.s]();
}
const setUpd = v => { upd = { ...upd, ...v }; updPaint(); };
async function updateCheck(silent) {
  if (!isApp || upd.s === 'checking' || upd.s === 'down' || upd.s === 'start') return;
  setUpd({ s: 'checking' });
  try {
    const u = await api('/update');
    if (u.error) return setUpd({ s: 'err', what: "Couldn't check for updates", error: u.error }), !silent && !$('#upd') && toast("Couldn't check for updates: " + u.error, { bad: true });
    setUpd({ ...u, s: u.newer ? 'new' : 'ok', at: Date.now() });
    if (u.newer) {
      $('#sideFoot').innerHTML = `v${esc(u.current)} · <a class="link" href="#/settings">update ${esc(u.latest)}</a>`;
      if (silent) toast(`Update ${u.latest} available`, { action: { label: 'See what\'s new', fn: () => go('#/settings') }, ms: 10000 });
    } else if (!silent && !$('#upd')) toast("You're up to date");
  } catch (e) { setUpd({ s: 'err', what: "Couldn't check for updates", error: e.message }); }
}
async function installUpdate() {
  setUpd({ s: 'down', done: 0, total: 0 });
  try { await api('/update/install', {}); } catch (e) { return setUpd({ s: 'err', what: 'Update failed', error: e.message }); }
  // Poll the background download until the installer takes over (the app then exits).
  const poll = async () => {
    const p = await api('/update/progress').catch(() => null);
    if (p?.state === 'downloading') setUpd({ s: 'down', done: p.done, total: p.total });
    else if (p?.state === 'starting' || !p) return setUpd({ s: 'start' }); // no answer = app already closing
    else if (p.state === 'error') return setUpd({ s: 'err', what: 'Update failed', error: p.error });
    setTimeout(poll, 300);
  };
  poll();
}

// ---------- live
const live = {}, liveT = {};
// Discord Rich Presence from the newest live game. Discord allows ~5 updates per 20 s, so changes go out at most every 15 s.
let dcSent = '', dcAt = 0, dcT, liveStart = {};
function discordSync(force) {
  if (!isApp || (!S.discord && !dcSent)) return;
  const g = S.discord && S.discordId && liveGame(), d = g && live[g], rank = g && cget(`prof:${g}:${myId(g)}`)?.data?.rank;
  const act = d ? { details: `${GAMES[g].name} · ${d.title}`.slice(0, 128), state: [d.big, rank && rank !== '—' && (g === 'deadlock' ? 'Main ' + rank : rank)].filter(Boolean).join(' · ').slice(0, 128), timestamps: { start: Math.floor((liveStart[g] || Date.now()) / 1e3) } } : null;
  const k = JSON.stringify(act); if (k === dcSent && !force) return;
  clearTimeout(dcT); const wait = 15e3 - (Date.now() - dcAt);
  if (wait > 0 && !force) return (dcT = setTimeout(discordSync, wait));
  dcAt = Date.now();
  return api('/discord', { id: S.discordId || '0', activity: act }).then(() => (dcSent = k), e => { dcSent = k; if (force || S.discord) toast('Discord: ' + e.message, { bad: true }); });
}
function setLive(g, data, ttl) {
  const started = data && !data.menu && (!live[g] || live[g].menu); // from nothing or from menus/party lobby
  if (data && (!live[g] || started)) liveStart[g] = Date.now(); // match clock starts at the match, not the party lobby
  if (data && !data.menu && g !== 'deadlock') data.since = liveStart[g]; // Deadlock shows its own match time
  if (started && S.autoLive && location.hash !== '#/live') go('#/live'); // match just started: Live is ready when you alt-tab
  if (started && S.notify && isApp && !document.hasFocus()) api('/notify', [`${GAMES[g].name} match found`, `Live stats ready · ${data.title}`]).catch(() => {}); // Windows toast; click opens the app
  data ? (live[g] = data, liveAt[g] = Date.now()) : delete live[g];
  clearTimeout(liveT[g]);
  if (data && ttl) liveT[g] = setTimeout(() => setLive(g), ttl);
  paintLive(); nav(); discordSync();
}
// First to 13. CS2 overtime: first to 16, 19… (MR3 halves). Valorant overtime: win by 2.
function matchGoal(g, us, them) {
  if (g === 'valorant' && us >= 12 && them >= 12) return us === them ? ['overtime · win by 2', ''] : [`overtime · match point: ${us > them ? 'you' : 'enemy'}`, us > them ? 'w' : 'l'];
  let to = 13; while (g === 'cs2' && us >= to - 1 && them >= to - 1) to += 3;
  const ot = to > 13 ? 'overtime · ' : '';
  return us === to - 1 || them === to - 1 ? [`${ot}match point: ${us === to - 1 ? 'you' : 'enemy'}`, us === to - 1 ? 'w' : 'l'] : [`${ot}first to ${to} · you need ${to - us}, they need ${to - them}`, ''];
}
const goalHtml = d => d.goal ? `<span class="mut ${d.goal[1]}">${esc(d.goal[0])}</span>` : '';
const liveAge = d => { const t = d.since && Date.now() - d.since; return t >= 6e4 ? ' · ' + hm(t / 1e3) + ' in' : ''; };
const liveHtml = d => `<div class="live-h">Live · ${esc(d.tag)}${liveAge(d)}</div><div class="live-b"><span class="big">${esc(d.title)}</span><span class="big">${esc(d.big)}</span><span class="mut">${esc(d.sub)}</span>${goalHtml(d)}${d.note ? `<span class="hint">${esc(d.note)}</span>` : ''}${(d.links || []).map(([t, u]) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${icon('ext')} ${esc(t)}</a>`).join('')}
    ${d.players ? `<span class="grow"></span><span class="row-flex">${d.players.map(p => `<a class="tag${p.name.includes(' · ally') ? ' al' : ''}" href="#/p/deadlock/${p.id}" title="Look up">${esc(p.name)}</a>`).join('')}</span>` : ''}</div>${d.vplayers ? valLobby(d) : ''}`;
function paintLive() {
  const g = (location.hash.match(/^#\/(cs2|valorant|deadlock)$/) || [])[1], d = g && live[g], el = $('#live');
  el.hidden = !d;
  if (d) el.innerHTML = liveHtml(d) + luStrip(g, d.lmap, d.lag);
  if (d?.vplayers) valRanks(d.vreg, el);
  if (location.hash === '#/live') livePaint();
  if (ovOn) ovSend();
  lkLive();
}
// Live page: every game at once; when idle, what each game needs for live data.
const liveAt = {}, liveGame = () => Object.keys(live).sort((a, b) => (liveAt[b] || 0) - (liveAt[a] || 0))[0];
const LIVE_HOW = {
  cs2: ['Start a CS2 match', 'Score, round, money, HP and your K/D/A, straight from the game. Needs the PC app running before CS2 starts (it installs a game-state config).'],
  valorant: ['Start Valorant', 'Map, mode and round score, plus every player\'s rank, peak, recent K/D, party and smurf hints from agent select on. Needs the PC app and the Riot Client.'],
  deadlock: ['Start Deadlock', 'Shows while you play (PC app), with every player and hero when your match is in the top 200 of the watch tab. Checked every 30 seconds. Players need your Steam ID in settings.'],
};
function livePage() { livePaint(); }
// Mini live window (PC app): always on top, shows the Live card. The app posts the card; the window polls it (main.rs).
let ovOn = false, ovLast = null;
const ovBtn = () => isApp ? `<button class="btn" data-act="overlay" title="Small always-on-top window with the Live card. Shows over games in borderless (windowed) fullscreen, not exclusive fullscreen.">${icon('ext')} ${ovOn ? 'Close mini window' : 'Mini live window'}</button>${ovOn ? `<button class="btn" data-act="ov-lock" title="${S.ovLock ? 'Give it a frame again to move or resize it' : 'No frame, see-through, clicks pass to the game'}">${S.ovLock ? 'Unlock to move' : 'Lock over game'}</button>
  <select class="in" data-ov="ovView" aria-label="Mini window shows" style="width:auto">${[['', 'Score only'], ['notes', 'Score + notes'], ['full', 'Whole Live card']].map(([v, t]) => `<option value="${v}" ${(S.ovView || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
  <label class="row-flex hint" style="gap:6px"><input type="checkbox" class="switch" data-ov="ovBoard" ${S.ovBoard ? 'checked' : ''}> CS2 round board</label>` : ''}` : '';
document.addEventListener('change', e => { const k = e.target.dataset?.ov; if (!k) return; S[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; saveS(); ovLast = null; });
// Locked = click-through, so it can only be unlocked from here (Live page or Ctrl K).
const ovLock = on => { S.ovLock = on; saveS(); api('/overlay/lock', on).catch(() => {}); if (location.hash === '#/live') livePaint(); };
window.ovState = on => { ovOn = on; ovLast = null; if (on && S.ovLock) api('/overlay/lock', true).catch(() => {}); if (location.hash === '#/live') livePaint(); };
// What the mini window shows: score only (default), score + notes, or the whole Live card; CS2's round board on its own switch.
const ovHtml = (g, d) => (S.ovView === 'full' ? `<div class="live-card" data-g="${g}">${liveHtml(d)}</div>`
  : `<div class="live-card" data-g="${g}"><div class="live-h">Live · ${esc(d.tag)}</div><div class="live-b"><span class="big">${esc(d.title)}</span><span class="big">${esc(d.big)}</span><span class="mut">${esc(d.sub)}</span>${goalHtml(d)}${S.ovView === 'notes' && d.note ? `<span class="hint">${esc(d.note)}</span>` : ''}</div></div>`)
  + (S.ovBoard && d.cs ? csLive(d.cs) : '');
// Sent on every live repaint (instant) and each second (minute counters); the app pushes it into the mini window.
const ovSend = () => { if (!ovOn) return; const g = liveGame(), d = g && live[g], h = d ? ovHtml(g, d) : '';
  if (h !== ovLast) api('/overlay/post', ovLast = h).catch(() => {}); };
if (isApp) setInterval(ovSend, 1000);
// Repaints come with every game update (CS2: up to 4 a second), so the page is kept in parts and only parts whose HTML
// changed are replaced: the mini-window controls keep focus and filled-in Valorant ranks don't flash.
function livePaint() {
  const el = view(), g = liveGame(), d = g && live[g];
  head(g ? 'Live · ' + GAMES[g].name : 'Live', [['All Tracker'], ['Live']], g ? GAMES[g].c : 'var(--green)');
  const parts = d ? [`<div class="live-card" data-g="${g}">${liveHtml(d)}</div>`, isApp ? `<div class="row-flex" style="margin:10px 0 0">${ovBtn()}</div>` : lkCfg() ? `<div style="margin:10px 0 0">${lkPill()}</div>` : '', d.cs ? csLive(d.cs) : '', luStrip(g, d.lmap, d.lag),
      `<div class="charts bd" style="--g:${d.menu ? 1 : 2};margin-top:22px">${d.menu ? '' : liveRecord(g, d.title)}${liveSession(g)}</div>`, playPanel()]
    : [`<div class="sec" style="margin-top:0"><span class="label">Not in a match</span><span class="dim" style="font-size:12px">live data appears here by itself when a match starts</span></div>
      <div class="ov">${Object.keys(GAMES).map(x => liveIdle(x)).join('')}</div>${isApp ? `<div class="row-flex" style="margin-top:14px"><a class="btn" href="#/tools/phone">${icon('share')} ${S.phone ? 'Phone view is on' : 'Show live data on your phone'}</a>${ovBtn()}<span class="hint">No second monitor? Scan a QR code and follow the match on your phone.</span></div>` : `<div class="row-flex" style="margin-top:14px">${lkCfg() ? lkPill() : '<button class="btn" data-act="lk-set">Connect your PC app</button><span class="hint">Then your live match shows here.</span>'}</div>`}`, playPanel()];
  let ps = el.querySelectorAll(':scope>[data-lv]');
  if (ps.length !== parts.length) { el.innerHTML = parts.map(() => '<div data-lv></div>').join(''); ps = el.children; }
  parts.forEach((h, i) => { if (ps[i].lv === h) return; ps[i].innerHTML = ps[i].lv = h; if (i === 0 && g === 'valorant') valRanks(live.valorant.vreg, ps[i]); });
}
// ---------- website link: the PC app sends its saved data and the live match to its phones, encrypted (web/sync.js, site/worker.js).
// One way: a new snapshot replaces the phone's settings, matches and shops from both sides are kept.
const LK_KEYS = /^at(2|XhLib|Wish|Prices|Play|(Hist|Shop|Items|Owned|Night):.*)$/, LK_OWN = ['zoom', 'density', 'sideMini', 'home', 'autoLive', 'phone']; // LK_OWN: the phone keeps its own
let lk = null, lkM = null, lkS = {}, lkTok = 0, lkQr = '', lkT = 0, lkAt = 0, lkSent = '', lkLob = '';
const lkCfg = () => lsJ('atSync'), lkUrl = c => `${c.url}/#/pair/${c.k}`;
// Phone alerts. PC: ask the website to push, now or when it is connected again.
let lkWant = false;
const lkPush = () => { lkWant = !!lkCfg() && !lk?.raw('push'); };
// Phone: give the website this browser's push address. Runs again on every connect, because the website may have dropped it.
async function lkSub() {
  const { pushManager: pm } = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
  let s = await pm.getSubscription(); if (s && localStorage.atPush !== lkS.key) { await s.unsubscribe(); s = null; } // made for another link
  s ??= await pm.subscribe({ userVisibleOnly: true, applicationServerKey: lkS.key });
  localStorage.atPush = lkS.key; lk?.raw('sub:' + s.endpoint); lkPaint();
}
// The website forgets the address at its next push: the push service then says it is gone.
async function lkUnsub() { if (!localStorage.atPush) return; localStorage.removeItem('atPush'); lkPaint(); await (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription())?.unsubscribe(); }
const lkAlerts = () => !lkS.key ? '' : !('PushManager' in window) ? '<span class="hint">Alerts for wishlist skins: on iPhone, add this site to the Home Screen (Share, Add to Home Screen), open it there and connect again.</span>'
  : `<div class="row-flex">${localStorage.atPush ? '<span class="pill on"><i></i>Wishlist alerts are on</span><button class="btn" data-act="lk-push-off">Turn off</button>' : '<button class="btn" data-act="lk-push">Alert me about wishlist skins</button>'}</div><span class="hint">A notification when a skin from the wishlist in your PC app is in your shop. The PC app must be running after the shop changes.</span>`;
async function lkStart() {
  const my = ++lkTok, c = lkCfg(); lk?.close(); lk = null; lkS = {}; lkPaint();
  if (!c) return;
  lkM ??= await import('./sync.js');
  if (isApp && !lkQr) lkQr = await api('/qr', lkUrl(c)).catch(() => '');
  const l = await lkM.connect({ k: c.k, url: isApp ? c.url : location.origin, role: isApp ? 'pc' : 'phone', on: s => my === lkTok && lkState(s), data: (t, o, v) => my === lkTok && lkData(t, o, v) });
  if (my !== lkTok) return l.close();
  lk = l; lkPaint();
}
function lkState(s) {
  const was = lkS, c = lkCfg(); lkS = s;
  if (isApp) {
    if (s.up && s.ver !== c.ver) lkSnap(true);
    if (s.up && lkWant) lkPush();
    if (s.phones > (was.phones || 0)) { lkSent = lkLob = ''; lkLive(); } // someone started watching: send all of it once
  } else {
    if (s.up && !was.up && s.key && localStorage.atPush) lkSub().catch(e => console.warn('alerts', e));
    if (s.gone) { lkUnsub().catch(() => {}); localStorage.removeItem('atSync'); toast('The PC app removed this link'); }
    else if (s.up && s.ver && s.ver !== c.ver) lk?.ask();
    if (!s.pc) { const on = Object.keys(live).filter(g => live[g].pc); on.forEach(g => delete live[g]); if (on.length || was.pc) { paintLive(); nav(); } }
    else if (!was.pc) paintLive();
  }
  lkPaint();
}
// PC: everything a phone needs, sent only when it changed. Play time ticks every minute, so it rides along but doesn't trigger a send.
async function lkSnap(force) {
  const c = lkCfg(); if (!isApp || !lk || !lkS.up || !c) return;
  const d = Object.fromEntries(Object.keys(localStorage).filter(k => LK_KEYS.test(k)).map(k => [k, localStorage.getItem(k)]));
  d.at2 = JSON.stringify({ ...S, leetifyKey: key('cs2'), henrikKey: key('valorant') }); // built-in keys aren't in the settings
  const h = await lkM.hash(JSON.stringify({ ...d, atPlay: 0 }));
  if ((!force && h === c.h) || lkCfg()?.k !== c.k) return;
  const ver = Date.now(), cache = Object.fromEntries(Object.keys(GAMES).filter(ready).map(g => `prof:${g}:${myId(g)}`).map(k => [k, cget(k)]).filter(x => x[1]));
  lsSet('atSync', JSON.stringify({ ...c, h, ver })); // before sending: the room answers with this version
  await lk.send(lkM.SNAP, { d, cache }, ver).catch(e => toast(e.message, { bad: true }));
}
// PC: the live match, at most once a second and only while a phone has the site open. Ranks go along once per lobby, so the phone asks HenrikDev nothing.
function lkLive() {
  if (!isApp || !lkS.phones || lkT) return;
  lkT = setTimeout(async () => {
    lkT = 0; lkAt = Date.now();
    const s = JSON.stringify(live); if (!lk || s === lkSent) return;
    lkSent = s; await lk.send(lkM.LIVE, { live, liveAt, now: Date.now() });
    const v = live.valorant, lob = v?.vplayers && JSON.stringify([v.vstate, v.vplayers.map(p => p.puuid)]);
    if (!lob || lob === lkLob) return;
    lkLob = lob; const el = document.createElement('div'); el.innerHTML = valLobby(v); await valRanks(v.vreg, el);
    if (lkLob === lob) lk?.send(lkM.LIVE, { ranks: Object.fromEntries(v.vplayers.flatMap(p => ['vmmr:' + p.puuid, 'vkd2:' + p.puuid]).map(k => [k, cget(k)]).filter(x => x[1])) });
  }, Math.max(0, lkAt + 1000 - Date.now()));
}
// Phone: one decrypted message from the PC.
function lkData(type, o, ver) {
  if (type === lkM.SNAP) return lkApply(o, ver);
  if (o.ranks) { Object.assign(mem, o.ranks); document.querySelectorAll('[data-lv]').forEach(x => (x.lv = null)); return paintLive(); }
  const skew = Date.now() - o.now, was = liveGame();
  for (const g of Object.keys(GAMES)) {
    const d = o.live[g]; if (!d) { delete live[g]; continue; }
    d.pc = 1; if (d.since) d.since += skew; if (d.cs?.clock?.end) d.cs.clock.end += skew; // the two clocks differ
    live[g] = d; liveAt[g] = o.liveAt[g];
  }
  if (S.autoLive && !was && Object.values(live).some(d => !d.menu) && location.hash !== '#/live') return go('#/live');
  paintLive(); nav();
}
function lkApply({ d, cache }, ver) {
  const own = Object.fromEntries(LK_OWN.map(k => [k, S[k]])), first = !lkCfg().ver, old = k => JSON.parse(localStorage.getItem(k) || 'null');
  for (const [k, v] of Object.entries(d)) {
    if (!LK_KEYS.test(k)) continue;
    if (k === 'at2') Object.assign(S, JSON.parse(v), own);
    else if (k.startsWith('atHist:')) lsSet(k, JSON.stringify({ ...old(k), ...JSON.parse(v) }), 'match history');
    // Both sides may have saved the same day's shop, at different times.
    else if (k.startsWith('atShop:')) lsSet(k, JSON.stringify([...JSON.parse(v), ...(old(k) || [])].filter((h, i, a) => a.findIndex(y => y.s.join() === h.s.join() && Math.abs(y.t - h.t) < 864e5) === i).sort((x, y) => y.t - x.t).slice(0, 365)));
    else lsSet(k, v);
  }
  for (const [k, e] of Object.entries(cache || {})) if (!(cget(k)?.t >= e.t)) { mem[k] = e; lsSet('c:' + k, JSON.stringify(e)); }
  wishC = null; saveS(); startLoop(); lsSet('atSync', JSON.stringify({ ...lkCfg(), ver }));
  if (first) toast('Connected: your PC data is here');
  if (!editMode && !document.activeElement?.matches('input,textarea,select')) route(true, true);
}
function lkPair(k) {
  const has = S.valName || S.cs2Id || S.dlId || lkCfg();
  if (isApp || (has && lkCfg()?.k !== k && !confirm('Connect this browser to the PC app that made this link? Its settings replace the ones here. Saved matches stay.'))) return location.replace('#/');
  if (lkCfg()?.k !== k) lsSet('atSync', JSON.stringify({ k }));
  location.replace('#/live'); lkStart(); // replace: the key doesn't stay in the browser history
}
const lkPill = () => { const on = isApp ? lkS.up : lkS.pc; return `<span class="pill ${on ? 'on' : ''}"><i></i>${isApp ? (!on ? 'Connecting to the website…' : lkS.phones ? 'Phone is watching' : 'Connected to the website') : on ? 'PC connected' : lkS.up ? 'PC app is off' : 'Connecting…'}</span>`; };
const lkBox = () => { const c = lkCfg();
  if (!isApp) return c ? `<div class="row-flex">${lkPill()}<button class="btn" data-act="lk-off">Disconnect</button></div><span class="hint">Settings, matches, shops and the live match come from your PC app. Changes made here don't go back to it.</span>${lkAlerts()}`
    : `<div class="row-flex"><button class="btn pri" data-act="lk-paste">Paste PC link</button><span class="hint">In the PC app: Settings, Website on your phone. Scan its code, or copy its link and paste it here.</span></div>`;
  if (!c) return `<label class="field"><span>Your website address</span><input class="in" id="lkUrl" placeholder="https://all-tracker.yourname.workers.dev" autocapitalize="off" spellcheck="false"></label>
    <div class="row-flex"><button class="btn pri" data-act="lk-on">Connect</button><span class="hint">Your own copy of the site, see Phone website in the guide.</span></div>`;
  return `<div class="phone-box"><div class="phone-qr">${lkQr || '<div class="skel" style="width:100%;height:100%"></div>'}</div><div class="phone-i">${lkPill()}
    <span>Scan this with the phone camera. Works anywhere, not only on your Wi-Fi.</span><span class="mono dim">${esc(c.url)}</span>
    <div class="row-flex"><button class="btn" data-act="lk-copy">${icon('share')} Copy link</button><button class="btn" data-act="lk-new">New link</button><button class="btn" data-act="lk-off">Disconnect</button></div>
    <span class="hint"><b>The link is a password:</b> anyone who has it sees your matches, shop, live match and API keys. Your Riot login is never sent. New link cuts off the old one.</span></div></div>`; };
const lkPaint = () => { if (!isApp && location.hash === '#/live') livePaint(); const el = $('#lkBox'), h = el && lkBox(); if (el && el.lv !== h && !$('#lkUrl')?.value) el.innerHTML = el.lv = h; };
async function lkAct(a) {
  const c = lkCfg(), set = async v => { lkQr = ''; v ? lsSet('atSync', JSON.stringify(v)) : localStorage.removeItem('atSync'); await lkStart(); };
  if (a === 'lk-push') { // ask first: iPhones allow the question only right after a tap
    if (await Notification.requestPermission() !== 'granted') return toast('Notifications are blocked. Allow them for this site in your phone settings.', { bad: true });
    return lkSub().then(() => toast('Wishlist alerts are on'), e => toast('Could not turn on alerts: ' + e.message, { bad: true }));
  }
  if (a === 'lk-push-off') return lkUnsub();
  if (a === 'lk-copy') return copy(lkUrl(c), 'Link copied. Keep it private');
  if (a === 'lk-paste') { const k = /#\/pair\/([\w-]{43})\s*$/.exec(prompt('Paste the link from the PC app') || '')?.[1]; return k ? lkPair(k) : toast('That is not a link from the PC app', { bad: true }); }
  if (a === 'lk-on') {
    let u; try { const v = $('#lkUrl').value.trim(); u = new URL(/^https?:/.test(v) ? v : 'https://' + v); } catch { /* checked below */ }
    if (!u || (u.protocol !== 'https:' && u.hostname !== 'localhost')) return toast('Enter the https:// address of your website', { bad: true });
    lkM ??= await import('./sync.js'); $('#lkUrl').value = ''; return set({ k: lkM.newKey(), url: u.origin });
  }
  if (!confirm(a === 'lk-new' ? 'Make a new link? Phones using the old one stop working until they scan the new code.' : isApp ? 'Disconnect the website? Its copy of your data is deleted and phones stop updating.' : 'Disconnect from the PC app? Data already here stays.')) return;
  if (isApp && !lk?.wipe()) toast('Website not reachable: its encrypted copy deletes itself after 30 days', { ms: 8000 });
  if (!isApp) await lkUnsub().catch(() => {});
  return set(a === 'lk-new' ? { k: lkM.newKey(), url: c.url } : null);
}
if (isApp) setInterval(lkSnap, 6e4);
// Phone: connected only while the page is on screen, so the PC sends nothing to a pocket.
else document.addEventListener('visibilitychange', () => { if (!lkCfg()) return; if (document.hidden) { lkTok++; lk?.close(); lk = null; } else lkStart(); });
// Play time: every minute the PC app adds the time since the last tick to each game that's running.
// Days start at the session reset hour. Kept 400 days in localStorage.
const playDay = t => new Date(t - S.resetHour * 36e5).toLocaleDateString('sv'); // YYYY-MM-DD
let playC = {};
const playGet = () => { const raw = localStorage.getItem('atPlay') || '{}'; if (playC.raw !== raw) playC = { raw, v: JSON.parse(raw) }; return playC.v; }; // shared: copy before changing it
let playLast = Date.now(), playOn = {}, playWarn = { day: '', n: 0 };
// Game closed: once its last match has had time to show up, sum up today's games.
function sessionToast(g) {
  const d = ready(g) && cget(`prof:${g}:${myId(g)}`)?.data, s = (d?.matches || []).filter(m => m.t >= sessionStart());
  if (!s.length || S.sessionSum === false) return;
  const W = s.filter(m => m.res === 'W').length, L = s.filter(m => m.res === 'L').length, best = [...s].sort((a, b) => (b.k - b.d) - (a.k - a.d))[0];
  const rr = g === 'valorant' && d.rr ? sum(d.rr.filter(x => x.t >= sessionStart()), x => x.d) : null;
  toast(`${GAMES[g].name} today: ${W}W ${L}L · ${kd(sum(s, m => m.k), sum(s, m => m.d))} K/D${rr != null ? ` · ${rr >= 0 ? '+' : ''}${rr} RR` : ''} · best ${best.title} ${best.k}/${best.d}/${best.a}`, { ms: 20000, action: { label: 'Open', fn: () => go('#/' + g) } });
}
const playedAt = {}; // game -> last minute it was running (background refresh pace)
function playTick() {
  const now = Date.now(), dt = Math.min(now - playLast, 12e4) / 1e3; playLast = now; // cap: sleep/hibernate gaps don't count
  const on = { cs2: now - gsiAt < 3e4, valorant: valOn, deadlock: dlWasIn }, P = structuredClone(playGet()), day = (P[playDay(now)] ??= {});
  for (const g in on) if (playOn[g] && !on[g]) setTimeout(() => refreshAll().then(() => sessionToast(g)), 9e4); // refresh first: pulls the match just played
  playOn = on;
  if (!Object.values(on).some(Boolean)) return;
  for (const g in on) if (on[g]) { day[g] = Math.round((day[g] || 0) + dt); playedAt[g] = now; }
  // Daily limit (minutes, 0 = off): a heads-up 15 min before, then at the limit. Once each per day.
  const lim = (+S.playLimit || 0) * 60, tot = sum(Object.values(day), x => x), dk = playDay(now), lvl = !lim ? 0 : tot >= lim ? 2 : tot >= lim - 900 ? 1 : 0;
  if (lvl && !(playWarn.day === dk && playWarn.n >= lvl)) {
    playWarn = { day: dk, n: lvl };
    toast(tot >= lim ? `Daily limit reached: ${hm(tot)} played today. Finish this match and call it a day.` : `15 minutes left of your ${hm(lim)} daily limit.`, { bad: tot >= lim, ms: 20000 });
    if (S.notify && !document.hasFocus()) api('/notify', ['All Tracker', tot >= lim ? `Daily limit reached: ${hm(tot)} today` : `15 minutes left of today's ${hm(lim)}`]).catch(() => {});
  }
  const keep = Object.keys(P).sort().slice(-400); lsSet('atPlay', JSON.stringify(Object.fromEntries(keep.map(k => [k, P[k]]))));
  if (location.hash === '#/live') livePaint();
}
if (isApp) setInterval(playTick, 6e4);
const hm = sec => sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.floor(sec % 3600 / 60)}m` : `${Math.floor(sec / 60)}m`;
function playPanel() {
  if (!isApp) return '';
  const P = playGet(), days = [...Array(30)].map((_, i) => playDay(daysBack(Date.now(), 29 - i))), gs = Object.keys(GAMES);
  const tot = (ds, g) => ds.reduce((a, d) => a + (P[d]?.[g] || 0), 0), week = days.slice(-7), max = Math.max(3600, ...days.map(d => gs.reduce((a, g) => a + (P[d]?.[g] || 0), 0)));
  const all = (ds) => gs.reduce((a, g) => a + tot(ds, g), 0);
  return `<div class="sec"><span class="label">Play time</span><span class="dim">today ${hm(all(days.slice(-1)))} · this week ${hm(all(week))} · 30 days ${hm(all(days))}</span></div>
    <div class="panel pad play"><div class="play-g">${gs.map(g => `<div style="--c:${GAMES[g].c}"><span class="dim">${GAMES[g].name}</span><b class="mono">${hm(tot(days.slice(-1), g))}</b><span class="hint">week ${hm(tot(week, g))}</span></div>`).join('')}</div>
    <div class="play-bars">${days.map(d => `<div title="${d}: ${gs.map(g => `${GAMES[g].name} ${hm(P[d]?.[g] || 0)}`).join(', ')}">${gs.map(g => P[d]?.[g] ? `<i style="height:${(P[d][g] / max * 100).toFixed(1)}%;background:${GAMES[g].c}"></i>` : '').join('')}</div>`).join('')}</div>
    <div class="play-x hint"><span>${days[0].slice(5)}</span><span>today</span></div>
    <div class="hint" style="margin-top:8px">Counted while the app runs and a game is open (CS2 via game-state data, Valorant via the Riot Client, Deadlock by its process).</div></div>`;
}
const pctW = ms => ms.length ? Math.round(ms.filter(m => m.res === 'W').length / ms.length * 100) + '%' : '—';
// Your saved record on the live map (CS2, Valorant) or hero (Deadlock).
function liveRecord(g, key) {
  const what = g === 'deadlock' ? 'hero' : 'map', ms = hist(g).filter(m => (g === 'valorant' ? m.title.split(' · ')[0] : m.title) === key), [label, fn, dg] = STAT[g];
  let extra = '';
  if (g === 'valorant' && ms.length) { const by = {}; ms.forEach(m => { const a = m.title.split(' · ')[1]; if (a) { const r = (by[a] ??= { a, n: 0, w: 0 }); r.n++; r.w += m.res === 'W'; } }); const b = Object.values(by).filter(r => r.n >= 2).sort((x, y) => y.w / y.n - x.w / x.n)[0]; if (b) extra = `<div class="mut" style="font-size:13px">Best agent here: <b>${esc(b.a)}</b> · ${Math.round(b.w / b.n * 100)}% in ${b.n}</div>`; }
  return `<div class="panel pad"><div class="row-flex" style="justify-content:space-between;margin-bottom:12px"><b>Your record on ${esc(key || 'this ' + what)}</b><span class="dim mono" style="font-size:12px">${ms.length} saved</span></div>
    ${ms.length ? `<div class="lstat"><div><span class="dim">Win rate</span><b>${pctW(ms)}</b></div><div><span class="dim">K/D</span><b>${kd(sum(ms, m => m.k), sum(ms, m => m.d))}</b></div><div><span class="dim">Avg ${label}</span><b>${f(sum(ms, fn) / Math.max(ms.filter(m => Number.isFinite(fn(m))).length, 1), dg)}</b></div></div>${formStrip(ms)}${extra}`
      : `<span class="dim">No saved matches on this ${what} yet.</span>`}</div>`;
}
// Today's session for one game (since the session reset hour).
function liveSession(g) {
  const d = ready(g) && cget(`prof:${g}:${myId(g)}`)?.data, since = sessionStart(), s = (d?.matches || []).filter(m => m.t >= since), W = s.filter(m => m.res === 'W').length, L = s.filter(m => m.res === 'L').length;
  const rr = g === 'valorant' && d?.rr ? sum(d.rr.filter(x => x.t >= since), x => x.d) : null, ri = s.findIndex(m => m.res !== s[0]?.res), run = s.length ? (ri < 0 ? s.length : ri) : 0;
  return `<div class="panel pad"><div class="row-flex" style="justify-content:space-between;margin-bottom:12px"><b>Today</b><span class="dim mono" style="font-size:12px">since ${new Date(since).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
    ${s.length ? `<div class="lstat">${isApp && playGet()[playDay(Date.now())]?.[g] >= 60 ? `<div><span class="dim">Played</span><b>${hm(playGet()[playDay(Date.now())][g])}</b></div>` : ''}<div><span class="dim">Record</span><b><span class="w">${W}</span>–<span class="l">${L}</span>${s.length - W - L ? `–<span class="dim">${s.length - W - L}</span>` : ''}</b></div><div><span class="dim">K/D</span><b>${kd(sum(s, m => m.k), sum(s, m => m.d))}</b></div>${rr != null ? `<div><span class="dim">RR</span><b class="${rr >= 0 ? 'w' : 'l'}">${rr > 0 ? '+' : ''}${rr}</b></div>` : `<div><span class="dim">Matches</span><b>${s.length}</b></div>`}</div>
      ${run >= 2 ? `<div class="note ${s[0].res === 'W' ? 'w' : 'l'}" style="margin:10px 0 0">${run} ${s[0].res === 'W' ? 'wins' : 'losses'} in a row${s[0].res === 'L' && run >= 3 ? ': maybe take a short break after this one' : ''}</div>` : ''}`
      : '<span class="dim">First match of the day. Good luck.</span>'}</div>`;
}
function liveIdle(g) {
  const d = ready(g) && cget(`prof:${g}:${myId(g)}`)?.data, m = d?.matches?.[0], s = (d?.matches || []).filter(x => x.t >= sessionStart());
  return `<div class="gcard" style="--c:${GAMES[g].c}"><div class="top"><span class="label" style="color:${GAMES[g].c}">${GAMES[g].name}</span><span class="tag">waiting</span></div>
    ${m ? `<div><span class="dim" style="font-size:12px">Last match · ${ago(m.t)}</span><div><b class="${m.res === 'W' ? 'w' : 'l'}">${m.res === 'W' ? 'Win' : m.res === 'L' ? 'Loss' : 'Draw'}</b> ${esc(m.title)} <span class="mono dim">${m.k ?? '-'}/${m.d ?? '-'}/${m.a ?? '-'}</span></div></div>
      <div class="mut" style="font-size:12.5px">Today: ${s.length ? `${s.filter(x => x.res === 'W').length}W ${s.filter(x => x.res === 'L').length}L` : 'no matches yet'}</div>` : ''}
    <div class="dim" style="font-size:12px">${LIVE_HOW[g][1]}</div></div>`;
}
// CS2 live: your numbers, health/armor/money and the round-by-round timeline from your side.
const CS_END = { elimination: 'Elim', bomb: 'Bomb', defuse: 'Defuse', time: 'Time' };
// Callouts: what the enemy can likely buy this round, from the round history and CS2's loss bonus
// (each half starts at 1 step; a loss adds a step, a win removes one; $1400 + $500 a step, max $3400). A guess: no enemy money in GSI.
function enemyBuy(rs, round, won) {
  if (round === 1 || round === 13) return ['Pistols', 'pistol round'];
  if (round > 24) return ['Full buy', 'overtime money'];
  const half = rs.filter(x => x.r < round && (round > 12 ? x.r > 12 : true)).map(x => !won(x)); // true = enemy won
  if (!half.length) return ['—', 'no rounds yet'];
  let c = 1; for (const w of half) c = w ? Math.max(c - 1, 0) : Math.min(c + 1, 5);
  const last = half.at(-1), streak = last ? 0 : half.length - half.findLastIndex(w => w) - 1, bonus = 1400 + 500 * Math.max(c - 1, 0);
  if (half.length === 1) return last ? ['SMGs / armor', 'they won pistol'] : ['Eco', 'they lost pistol'];
  if (last) return ['Full buy', 'they won last round'];
  if (streak === 1) return ['Eco or force', `lost once · $${bonus} loss bonus`];
  return c >= 4 ? ['Full buy', `${streak} losses · $${bonus} loss bonus`] : ['Force buy', `${streak} losses · $${bonus} loss bonus`];
}
const CS_PH = { freezetime: 'Buy time', live: 'Round', bomb: 'Bomb planted', defuse: 'Defusing', over: 'Round over', warmup: 'Warmup', paused: 'Paused', timeout_ct: 'CT timeout', timeout_t: 'T timeout' };
// Countdowns render as <b data-end=ms>; one timer updates them (the phone page runs the same loop, with the PC's clock).
const clockTxt = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
setInterval(() => !document.hidden && !window.trayed && document.querySelectorAll('[data-end]').forEach(e => (e.textContent = clockTxt(e.dataset.end - Date.now()))), 250);
function csLive({ team, st, hp, wins, round, own, clock, spec }) {
  // Sides swap after round 12 (MR12), then every 3 rounds in overtime.
  const swaps = r => [12, 24, ...Array.from({ length: 10 }, (_, i) => 27 + 3 * i)].filter(p => r <= p && p < round).length, side = r => swaps(r) % 2 ? (team === 'CT' ? 'T' : 'CT') : team;
  const rs = Object.entries(wins).map(([r, v]) => ({ r: +r, ct: v.startsWith('ct'), why: CS_END[Object.keys(CS_END).find(k => v.includes(k))] || '' })).sort((a, b) => a.r - b.r);
  const bar = (v, max, c) => `<div class="sb-t"><i style="width:${Math.max(0, Math.min(v / max, 1)) * 100}%;background:${c}"></i></div>`;
  const kdv = (st.kills ?? 0) / Math.max(st.deaths ?? 0, 1), eb = enemyBuy(rs, round, x => (x.ct ? 'CT' : 'T') === side(x.r)), bomb = clock?.ph === 'bomb' || clock?.ph === 'defuse';
  // Your next-round income: same loss-bonus steps as enemyBuy, from your side. Kill rewards and the T plant bonus come on top.
  let lc = 1; for (const x of rs.filter(x => x.r < round && (round > 12 ? x.r > 12 : true))) lc = (x.ct ? 'CT' : 'T') === side(x.r) ? Math.max(lc - 1, 0) : Math.min(lc + 1, 5);
  const pay = round === 12 || round === 24 ? 'last round of the half: money resets' : round < 24 ? `next: win +$3,250 · loss +$${(1400 + 500 * Math.min(lc, 4)).toLocaleString()}` : '';
  return `<div class="board callouts" style="margin-top:22px">
      <div class="big${bomb ? ' bomb' : ''}"><div class="k">${esc(CS_PH[clock?.ph] || 'Round timer')}</div><div class="v mono">${clock ? `<b data-end="${clock.end}">${clockTxt(clock.end - Date.now())}</b>` : '—'}</div><div class="dim" style="font-size:12px">${clock ? `round ${round}` : 'needs CS2 restarted once after this update'}</div></div>
      <div class="big"><div class="k">Enemy buy · guess</div><div class="v" style="font-size:26px">${esc(eb[0])}</div><div class="dim" style="font-size:12px">${esc(eb[1])}</div></div></div>
    ${spec ? `<div class="hint" style="margin-top:12px">Spectating <b>${esc(spec.name || 'teammate')}</b> · ${specRank[spec.sid] ? [specRank[spec.sid].pr && 'Premier ' + specRank[spec.sid].pr.toLocaleString(), specRank[spec.sid].fl && 'Faceit lvl ' + specRank[spec.sid].fl, specRank[spec.sid].fe && specRank[spec.sid].fe + ' elo'].filter(Boolean).join(' · ') || 'no Leetify rank' : 'loading rank…'}</div>` : ''}
    <div class="board" style="margin-top:12px">
      <div class="big"><div class="k">K / D / A</div><div class="v">${st.kills ?? 0}<small>/${st.deaths ?? 0}/${st.assists ?? 0}</small></div><div class="row-flex"><span class="delta ${kdv >= 1 ? 'w' : 'l'}">${kdv.toFixed(2)} K/D</span><span class="dim">${st.mvps ?? 0} MVP · score ${st.score ?? 0}</span></div></div>
      <div class="big hp"><div class="k">Health</div><div class="v">${hp.health ?? '—'}<small>HP</small></div>${bar(hp.health ?? 0, 100, (hp.health ?? 0) > 40 ? 'var(--win)' : 'var(--loss)')}<div class="dim" style="font-size:12px">${hp.armor ?? 0} armor${hp.helmet ? ' + helmet' : ''}${hp.flashed ? ' · flashed' : ''}${own ? '' : ' · you are dead (spectating)'}</div></div>
      <div class="big"><div class="k">Money</div><div class="v">$${(hp.money ?? 0).toLocaleString()}</div><div class="dim" style="font-size:12px">${hp.money >= 4500 ? 'full buy ready' : hp.money >= 2000 ? 'half buy' : 'eco round'} · gear $${(hp.equip_value ?? 0).toLocaleString()}</div>${pay ? `<div class="dim" style="font-size:12px">${pay}</div>` : ''}</div>
      <div class="big"><div class="k">This round</div><div class="v">${hp.round_kills ?? 0}<small>kills</small></div><div class="dim" style="font-size:12px">${hp.round_killhs ?? 0} headshot${hp.round_killhs === 1 ? '' : 's'}</div></div></div>
    ${rs.length ? `<div class="sec"><span class="label">Rounds</span><span class="dim" style="font-size:12px">green = your team won · ${team} side now</span></div>
      <div class="panel pad"><div class="rtl">${rs.map(x => { const won = (x.ct ? 'CT' : 'T') === side(x.r); return `${x.r === 13 || (x.r > 24 && (x.r - 25) % 3 === 0) ? '<span class="rtl-gap"></span>' : ''}<div class="rd ${won ? 'W' : 'L'}" title="Round ${x.r}: ${won ? 'won' : 'lost'} (${x.why || 'ended'}) as ${side(x.r)}"><b>${side(x.r)}</b><small>${x.why}</small><i>${x.r}</i></div>`; }).join('')}</div></div>` : ''}`;
}
// Live Valorant lobby: your team in agent select, both teams in game. Ranks fill in from HenrikDev (cached 6h per player).
let VAG = null, VROLE = {}; // agent uuid -> name, agent name -> role; loaded on first live lobby
// ---------- Valorant live extras (each one a switch in Settings, off by default)
const ROLES = ['Duelist', 'Initiator', 'Controller', 'Sentinel'];
// 1. Team comp: roles nobody on your team has picked yet, and your best agent for one on this map (your saved matches, no API).
function compTip(allies, map) {
  const have = new Set(allies.map(p => VROLE[VAG?.[String(p.agent).toLowerCase()]]).filter(Boolean)), miss = ROLES.filter(r => !have.has(r));
  if (!Object.keys(VROLE).length || !miss.length) return '';
  const by = {}; for (const m of hist('valorant').filter(m => !map || m.title?.startsWith(map + ' · '))) { const ag = m.title.split(' · ')[1], x = (by[ag] ??= { ag, n: 0, w: 0 }); x.n++; x.w += m.res === 'W'; }
  const best = Object.values(by).filter(x => miss.includes(VROLE[x.ag]) && x.n >= 2).sort((x, y) => y.w / y.n - x.w / x.n || y.n - x.n)[0];
  return `<div class="hint vx-comp">Team has no ${miss.map(r => `<b>${r}</b>`).join(' · no ')}${best ? ` · your best ${VROLE[best.ag]} on ${esc(map || 'any map')}: ${esc(best.ag)} ${Math.round(best.w / best.n * 100)}% (${best.n} games)` : ''}</div>`;
}
// Per agent from a player's last 10 competitive: [games, wins, kills, deaths].
const agentForm = a => { const o = {}; for (const x of a) { const n = x.character?.name || x.character; if (typeof n !== 'string') continue; const v = (o[n] ??= [0, 0, 0, 0]); v[0]++; v[1] += x.won ? 1 : 0; v[2] += x.kills || 0; v[3] += x.deaths || 0; } return o; };
// 16. Instalock check: how a teammate does on the agent they just locked.
const instalockTag = (tr, v) => { const td = tr.querySelector('td.main'); if (!td || td.querySelector('.vx-ag')) return;
  td.insertAdjacentHTML('beforeend', v ? ` <span class="tag vx-ag${v[0] < 2 || v[2] / Math.max(v[3], 1) < 0.8 ? ' l' : ''}" title="On ${esc(tr.dataset.ag)} in their last 10 competitive">${v[0]}× ${esc(tr.dataset.ag)} · ${Math.round(v[1] / v[0] * 100)}% · ${(v[2] / Math.max(v[3], 1)).toFixed(2)} K/D</span>` : ` <span class="tag vx-ag l" title="Not in their last 10 competitive">first time on ${esc(tr.dataset.ag)}?</span>`); };
// 2. Team strength, 8. duo detector, 18. party rank check: from ranks and K/D already on the rows (no extra API calls).
function lobbyExtras(root) {
  root.querySelectorAll('.vx').forEach(x => x.remove());
  const teams = [...root.querySelectorAll('[data-team]')].map(t => ({ ally: t.dataset.team === 'ally', rows: [...t.querySelectorAll('tr[data-puuid]')] })), out = [];
  const avgTier = rows => { const t = rows.map(r => +r.dataset.tier).filter(t => t >= 0); return t.length ? TIERS[Math.round(t.reduce((a, b) => a + b) / t.length)] : null; };
  const avgKd = rows => { const k = rows.map(r => parseFloat(r.dataset.kd)).filter(Number.isFinite); return k.length ? (k.reduce((a, b) => a + b) / k.length).toFixed(2) : '—'; };
  const party = root.querySelector('.vlob')?.dataset.state === 'MENUS' && teams[0]?.rows.length > 1;
  if (S.vStrength && teams.length === 2) out.push(`<div class="vx-str">${teams.map(t => `<div class="${t.ally ? 'w' : 'l'}"><span class="dim">${t.ally ? 'Your team' : 'Enemy'}</span> ${rankCell(avgTier(t.rows))} <b>${esc(avgTier(t.rows) || '?')}</b> · ${avgKd(t.rows)} K/D · ${t.rows.filter(r => r.dataset.smurf).length} smurf?</div>`).join('')}</div>`);
  if (S.vDuo) for (const t of teams.filter(t => !t.ally || teams.length === 2)) {
    const groups = {}; t.rows.forEach(r => r.dataset.party && (groups[r.dataset.party] ??= []).push(r));
    for (const g of Object.values(groups).filter(g => g.length > 1)) {
      const ti = g.map(r => +r.dataset.tier).filter(x => x >= 0), gap = ti.length > 1 ? Math.max(...ti) - Math.min(...ti) : 0, names = g.map(r => r.dataset.nm).join(' + ');
      out.push(`<div class="hint">${t.ally ? 'Party' : 'Enemy'} ${g.length === 2 ? 'duo' : g.length + '-stack'}: ${esc(names)}${gap >= 6 ? ` · <b class="l">${gap / 3 | 0} ranks apart: boosted account?</b>` : ''}${g.some(r => r.dataset.smurf) ? ' · <b class="l">includes a smurf?</b>' : ''}</div>`);
    }
  }
  if (S.vParty && party) out.push(partyCheck(teams[0].rows.map(r => +r.dataset.tier)));
  if (out.length) root.querySelector('.vlob')?.insertAdjacentHTML('beforebegin', `<div class="vx">${out.join('')}</div>`);
}
// Riot's competitive party rules: Iron/Bronze with up to Silver, then one rank group either way up to Platinum-Diamond;
// Immortal and up: solo, duo or 5-stack only; 5-stacks always allowed. shortcut: Riot publishes no exact table above Platinum, so Diamond+ only warns.
function partyCheck(tiers) {
  const n = tiers.length, known = tiers.filter(t => t >= 0), grp = t => Math.max(1, Math.floor(t / 3)); // Iron and Bronze count as one group
  if (n === 5) return '<div class="hint vx-party w">Party check: 5-stack can queue competitive at any ranks.</div>';
  if (n === 4) return '<div class="hint vx-party l">Party check: 4-player parties can\'t queue competitive. Add a fifth or drop one.</div>';
  if (known.length < n) return '<div class="hint vx-party">Party check: some ranks unknown.</div>';
  const hi = Math.max(...known), lo = Math.min(...known);
  if (hi >= 21 && n === 3) return '<div class="hint vx-party l">Party check: Immortal and up can only play solo, duo or 5-stack.</div>';
  if (grp(hi) - grp(lo) > 1) return `<div class="hint vx-party l">Party check: ${TIERS[lo]} and ${TIERS[hi]} are too far apart for competitive.</div>`;
  if (hi >= 15) return `<div class="hint vx-party">Party check: ${TIERS[lo]} to ${TIERS[hi]}. Diamond and up have stricter rank-gap rules: the Play button tells you for sure.</div>`;
  return `<div class="hint vx-party w">Party check: ${TIERS[lo]} to ${TIERS[hi]} can queue competitive together.</div>`;
}
// Players you met before, from saved matches of all your accounts: puuid -> { w/a: games with/against, ww/aw: your wins, last }.
let metMemo = { t: 0 };
const metMap = () => { if (Date.now() - metMemo.t < 6e4) return metMemo.m;
  const m = {}; for (const acc of valAccs()) for (const x of hist('valorant', acc)) for (const [id, ally] of x.pl || []) {
    const r = (m[id] ??= { w: 0, a: 0, ww: 0, aw: 0, last: x }); r[ally ? 'w' : 'a']++; if (x.res === 'W') r[ally ? 'ww' : 'aw']++; if (x.t > r.last.t) r.last = x; }
  return (metMemo = { t: Date.now(), m }).m; };
const metTag = r => r ? ` <span class="tag met${r.a > r.w ? ' foe' : ''}" title="${[r.w && `With you ${r.w}× (${r.ww}W ${r.w - r.ww}L)`, r.a && `Against you ${r.a}× (you won ${r.aw})`, `last: ${r.last.title.split(' · ')[0]}, ${new Date(r.last.t).toLocaleDateString()}`].filter(Boolean).join(' · ')}">met ${r.w + r.a}×</span>` : '';
function valLobby(d) {
  const met = metMap();
  if (!VAG) { VAG = {}; fetchC('vagents2', () => get('https://valorant-api.com/v1/agents?isPlayableCharacter=true').then(r => ({ n: Object.fromEntries(r.data.map(a => [a.uuid.toLowerCase(), a.displayName])), r: Object.fromEntries(r.data.map(a => [a.displayName, a.role?.displayName])) })), 604800).then(m => { VAG = m.n; VROLE = m.r; paintLive(); }, () => {}); }
  const pc = {}; d.vplayers.forEach(p => p.party && (pc[p.party] = (pc[p.party] || 0) + 1));
  const parties = d.vstate === 'MENUS' ? [] : Object.keys(pc).filter(k => pc[k] > 1), pn = p => parties.indexOf(p.party) + 1; // menus: everyone is one party, no badge
  const pick = d.vstate === 'PREGAME', row = p => { const ag = VAG[String(p.agent).toLowerCase()], picking = pick && p.lock !== 'locked';
    return `<tr data-puuid="${esc(p.puuid)}" data-level="${esc(p.level ?? '')}" data-ag="${esc(ag || '')}" data-lock="${esc(p.lock || '')}" data-nm="${esc(p.name || ag || 'Hidden')}"${p.me ? ' data-me="1"' : ''}${p.party ? ` data-party="${esc(p.party)}"` : ''} class="${p.me ? 'me' : ''}${p.name ? ' click' : ''}"${p.name ? ` data-href="#/p/valorant/${encodeURIComponent(p.name)}" title="Look up ${esc(p.name)}"` : ''}>
      <td class="main">${p.agent ? `<img class="pav${picking ? ' picking' : ''}" src="https://media.valorant-api.com/agents/${esc(p.agent)}/displayicon.png" alt="" loading="lazy">` : p.card ? `<img class="pav" src="https://media.valorant-api.com/playercards/${esc(p.card)}/smallart.png" alt="" loading="lazy">` : '<span class="pav"></span>'}${pn(p) ? `<span class="party p${pn(p) % 4}" title="Party ${pn(p)}: queued together">${pn(p)}</span>` : ''}${esc(p.name || ag || 'Hidden')}${p.me ? ' <span class="tag">you</span>' : metTag(met[p.puuid])}<span class="dim">${!p.name ? ' · streamer mode' : ag ? ' · ' + esc(ag) : ''}${picking ? ' · picking' : ''}</span></td>
      <td class="r mono" data-c="Rank">—</td><td class="r mono" data-c="Peak">—</td><td class="r mono" data-c="K/D">—</td></tr>`; };
  const team = (n, ps) => ps.length ? `<div class="panel tbl-wrap" data-team="${n === 'Enemy team' ? 'enemy' : 'ally'}"><table class="tbl"><thead><tr><th>${n}</th><th class="r" data-c="Rank">Rank</th><th class="r" data-c="Peak">Peak</th><th class="r" data-c="K/D" title="last 10 competitive">K/D</th></tr></thead><tbody>${ps.map(row).join('')}</tbody></table></div>` : '';
  const a = d.vplayers.filter(p => p.ally), e = d.vplayers.filter(p => !p.ally);
  return `${S.vComp && d.vstate === 'PREGAME' ? compTip(a, d.lmap) : ''}<div class="charts bd vlob" data-state="${esc(d.vstate || '')}" style="--g:${e.length ? 2 : 1}">${team(d.vstate === 'MENUS' ? 'Your party' : 'Your team', a)}${team('Enemy team', e)}</div>`;
}
let gameOver = false;
let specRank = {}, gsiMe = {}, quiet = false, gsiAt = 0, valOn = false;
// Music pauses while you're alive in a live round, resumes on death, round end or leaving the match.
const music = q => { q = !!(q && S.musicDead); if (isApp && q !== quiet) { quiet = q; api('/media', q ? 'pause' : 'play').catch(() => {}); } musicState(); };
// Desktop app: tracker sites open in a native view below this bar (shortcut: no in-site back/forward, add if asked).
window.siteBar = url => {
  let b = $('#siteBar');
  if (!b) { b = document.createElement('div'); b.id = 'siteBar'; document.body.append(b); }
  b.hidden = !url;
  if (url) b.innerHTML = `<button class="btn" onclick="this.parentNode.hidden=true;ipc.postMessage('close')">← Back to All Tracker</button><span class="dim mono">${esc(new URL(url).host)}</span>`;
};
window.gsi = d => {
  gsiAt = Date.now(); // CS2 posts at least every 10s while running
  const m = d.map;
  if (!m) { gsiMe = {}; music(false); return setLive('cs2'); }
  if (m.phase === 'gameover' && !gameOver) setTimeout(() => refreshAll(true, true), 90000);
  gameOver = m.phase === 'gameover';
  // When you're dead GSI reports the player you spectate: keep your own last numbers.
  const own = d.player && (!d.provider?.steamid || d.player.steamid === d.provider.steamid);
  if (own) gsiMe = { team: d.player.team, st: d.player.match_stats || {}, hp: d.player.state || {} };
  // GSI only shows other players while you spectate them (dead or watching): then their Premier / Faceit from Leetify.
  const spec = !own && d.player?.steamid ? { sid: d.player.steamid, name: d.player.name } : null;
  if (spec && !(spec.sid in specRank)) { specRank[spec.sid] = null; fetchC('lr:' + spec.sid, () => get(`${LEET}/v3/profile?steam64_id=${spec.sid}`, { Authorization: 'Bearer ' + key('cs2') }).then(p => ({ pr: p.ranks?.premier, fe: p.ranks?.faceit_elo, fl: p.ranks?.faceit })), 21600).catch(() => ({})).then(r => { specRank[spec.sid] = r; paintLive(); }); }
  const pc = d.phase_countdowns, clock = pc && { ph: pc.phase, end: Date.now() + parseFloat(pc.phase_ends_in) * 1000 };
  music(own && m.phase === 'live' && d.round?.phase !== 'over' && d.player.state?.health > 0);
  const { team = 'CT', st = {}, hp = {} } = gsiMe, ct = m.team_ct?.score ?? 0, t = m.team_t?.score ?? 0, [us, them] = team === 'T' ? [t, ct] : [ct, t];
  setLive('cs2', { tag: `${m.mode} · round ${(m.round ?? 0) + 1}`, title: (m.name || '').replace(/^de_/, ''), big: `${us} : ${them}`, goal: /^(competitive|premier)$/.test(m.mode) && us + them ? matchGoal('cs2', us, them) : null,
    sub: `you : enemy · ${team} side${own ? '' : ' · spectating'}`, cs: { team, st, hp, wins: m.round_wins || {}, round: (m.round ?? 0) + 1, own, clock, spec }, lmap: m.name }, 30000);
};
const VMAPS = { Ascent: 'Ascent', Bonsai: 'Split', Triad: 'Haven', Duality: 'Bind', Port: 'Icebox', Foxtrot: 'Breeze', Canyon: 'Fracture', Pitt: 'Pearl', Jam: 'Lotus', Juliett: 'Sunset', Infinity: 'Abyss', Rook: 'Corrode', Range: 'The Range' };
const findKey = (o, k) => o && typeof o === 'object' ? (k in o ? o[k] : Object.values(o).reduce((r, v) => r ?? findKey(v, k), undefined)) : undefined;
// PC app: the account signed in to the Riot Client (sent every poll) is added and made active once per sign-in.
let riotSeen = '', riotSeenAt = 0;
let shopDone = '', shopTry = 0;
// Today's shop (resets 00:00 UTC) for the wishlist alerts and shop history, at most one try every 10 min.
const shopSave = name => { const day = name + new Date().toISOString().slice(0, 10);
  if (shopDone !== day && Date.now() - shopTry > 6e5) { shopTry = Date.now(); api('/valshop', S.valRegion).then(d => { keepExtra(d); saveShop(d); shopDone = day; }).catch(() => {}); } };
// Riot Client closed: the app's own Riot sign-in does the daily shop save instead.
if (isApp) { const webShop = () => !riotOn() && api('/riot/web').then(r => r.signed && shopSave('web')).catch(() => {}); setTimeout(webShop, 2e4); setInterval(webShop, 6e5); }
window.valMe = (name, region, puuid) => {
  if (!validId(name)) name = ''; // signing in: the client has no Riot ID yet
  if (puuid && name?.includes('#')) { const old = S.valIds[puuid]; if (old && !same(old, name)) { valRename(old, name); route(true); } if (S.valIds[puuid] !== name) { S.valIds[puuid] = name; saveS(); } }
  // Signed in to the Riot Client is enough: save today's shop (resets 00:00 UTC), retrying at most every 10 min.
  if (region && region !== S.valRegion) { S.valRegion = region; saveS(); } // the running game knows the real region
  if (name) shopSave(name);
  const was = riotOn(); riotSeenAt = Date.now();
  if (!name?.includes('#') || name === riotSeen) return void (was || riotPaint());
  const prev = riotSeen, wasSw = !!riotSwitching;
  riotSeen = name; accLast = shopLast = null; // a new account's shop, loadout and pass, never the last one's
  if (riotSwitching) { const to = riotSwitching.id; riotSwitchEnd(to && !same(to, name) ? `The Riot Client signed in to ${name}, not ${to}: switch again, or sign in to ${to} and save its login.` : ''); if (!to || same(to, name)) toast('Riot Client: signed in as ' + name); }
  else riotPaint();
  if ((prev || wasSw) && location.hash.startsWith('#/shop')) route(true); // not on app start: the page is loading that account already
  if (riotAdding && !riotSaved.some(n => same(n, name))) { riotAdding = false; setTimeout(() => api('/riot/save').then(id => { toast('Added ' + id); riotLoad(); }).catch(e => toast(e.message, { bad: true })), 5000); } // login files flush after sign-in
  if (name.toLowerCase() === S.valName.toLowerCase()) return;
  S.valAccs = [...valAccs(), name]; S.valName = name; if (region) S.valRegion = region; saveS();
  toast('Valorant: tracking ' + name); route(true);
};
let valWasIn = false;
window.valLive = (d, lob) => {
  valOn = !!d; // Valorant running (presence exists), for play time
  const state = findKey(d, 'sessionLoopState'), inGame = state === 'INGAME';
  if (valWasIn && !inGame) setTimeout(() => refreshAll(true, true), 60000);
  valWasIn = inGame;
  if (!d || !state) return setLive('valorant');
  // Menus: your party's ranks before you queue (2+ players), without jumping to the Live page.
  if (state === 'MENUS') return lob?.players?.length > 1 ? setLive('valorant', { menu: true, tag: 'menus · party', title: 'Your party', big: `${lob.players.length}-stack`, sub: 'ranks and recent K/D before you queue', vplayers: lob.players, vstate: 'MENUS', vreg: lob.region }) : setLive('valorant');
  const mapId = String(findKey(d, 'matchMap') || '').split('/').pop(), map = VMAPS[mapId] || '';
  // Agent select: your best agents on this map from saved matches, and lineup videos for the agent you're on.
  const mine = lob?.players?.find(p => p.me), myAg = VAG?.[String(mine?.agent).toLowerCase()];
  const rt = findKey(d, 'queueId') === 'competitive' ? rrTip() : '';
  const extra = state === 'PREGAME' ? { note: [agentTip(map), rt].filter(Boolean).join(' · '), links: myAg && map ? [[`${myAg} lineups on ${map}`, `https://www.youtube.com/results?search_query=${encodeURIComponent(`${myAg} ${map} lineups valorant`)}`]] : [] } : {};
  const va = +(findKey(d, 'partyOwnerMatchScoreAllyTeam') ?? 0), ve = +(findKey(d, 'partyOwnerMatchScoreEnemyTeam') ?? 0);
  setLive('valorant', { ...extra, tag: `${findKey(d, 'queueId') || 'custom'} · ${state === 'PREGAME' ? 'agent select' : 'in game'}`, title: VMAPS[mapId] || mapId || 'Loading',
    goal: inGame && va + ve && ['competitive', 'premier'].includes(findKey(d, 'queueId')) ? matchGoal('valorant', va, ve) : null,
    big: inGame ? `${findKey(d, 'partyOwnerMatchScoreAllyTeam') ?? 0} : ${findKey(d, 'partyOwnerMatchScoreEnemyTeam') ?? 0}` : '—', sub: inGame ? 'round score · you : enemy' : 'enemy team shows when the match starts', vplayers: lob?.players, vstate: lob?.state, vreg: lob?.region, lmap: map, lag: myAg, ...(inGame && rt ? { note: rt } : {}) });
};
// Likely RR for this match from your last 10 wins and losses (Riot shows it only after the game).
const rrTip = () => {
  const rr = cget(`prof:valorant:${myId('valorant')}`)?.data?.rr || [], avg = a => Math.round(sum(a, x => Math.abs(x.d)) / a.length);
  const w = rr.filter(x => x.d > 0).slice(0, 10), l = rr.filter(x => x.d < 0).slice(0, 10);
  return w.length && l.length ? `Win ≈ +${avg(w)} RR · loss ≈ −${avg(l)} RR` : '';
};
const agentTip = map => {
  const by = {}, ms = hist('valorant').filter(m => m.title?.startsWith(map + ' · '));
  for (const m of ms) { const a = m.title.split(' · ')[1], x = (by[a] ??= { a, n: 0, w: 0 }); x.n++; x.w += m.res === 'W'; }
  const top = Object.values(by).filter(x => x.n >= 2).sort((x, y) => y.w / y.n - x.w / x.n || y.n - x.n).slice(0, 3);
  return map && top.length ? `Your best on ${map}: ${top.map(x => `${x.a} ${Math.round(x.w / x.n * 100)}% (${x.n})`).join(' · ')}` : map ? `No saved matches with 2+ games of one agent on ${map} yet.` : '';
};
// Deadlock live: the PC app sees the game running; deadlock-api adds heroes and players only for the top-200 matches (in-game watch tab).
let dlWasIn = false, dlStart = 0, dlForce = false;
async function dlLive() {
  if (!isApp && lkS.pc) return; // the PC app sends it
  const id = +id3(S.dlId); // no Steam ID: still shows "In game", without players
  // PC app: ask deadlock-api only while Deadlock runs here (or a match it found is still on), not every 30 s all day.
  const running = isApp && await api('/deadlock/running').catch(() => false), ms = id && (!isApp || running || dlWasIn) ? await get(`${DLA}/matches/active?account_ids=${id}`).catch(() => []) : [];
  const m = ms.find(m => m.players.some(p => p.account_id === id));
  if (dlWasIn && !running && !m) { dlForce = true; setTimeout(() => refreshAll(true, true), 60000); } // game closed: pull its last match from Steam
  dlWasIn = running || !!m;
  if (!m) dlWatch(); // match over or not watchable: stop streams
  if (!dlWasIn) return (dlStart = 0, setLive('deadlock'));
  dlStart ||= Date.now();
  const mins = t => Math.max(0, Math.round((Date.now() / 1e3 - t) / 60)) + ' min';
  if (!m) { // not in the watch tab's top 200: no live feed exists, so show your own numbers from the saved profile
    // Test: match ID from Deadlock's console.log (-condebug), then players and heroes from deadlock-api's spectator stream.
    const lg = isApp ? await api('/deadlock/log').catch(() => null) : null, lob = lg?.id ? (dlLobby(lg.id, id), dlLob.v) : null; // don't wait: the stream can take minutes, the card shows meanwhile
    const how = !isApp ? '' : !lg?.found ? 'Live players outside the top 200 (test): add -condebug to Deadlock launch options in Steam.' : !lg.id ? 'console.log found, no match ID in it yet.' : `Match ${lg.id} from console.log${lob?.length ? '' : ' · waiting for spectator stream'}`;
    const pd = cget(`prof:deadlock:${myId('deadlock')}`)?.data, ms = pd?.matches || [], td = ms.filter(x => x.t >= sessionStart()), w = td.filter(x => x.res === 'W').length;
    return setLive('deadlock', { tag: 'In game', title: pd?.rank && pd.rank !== '—' ? `Deadlock · main ${pd.rank}` : 'Deadlock', big: mins(dlStart / 1e3), sub: 'playing · players and heroes show only for top-200 watch-tab matches',
      note: pd ? [`Rank ${dlBadge(pd.badge)}`, td.length ? `Today ${w}W ${td.length - w}L · ${kd(sum(td, x => x.k), sum(td, x => x.d))} K/D` : 'No games today yet', ms.length && `Last ${Math.min(5, ms.length)}: ${ms.slice(0, 5).map(x => x.res).join(' ')}`,
        ms[0] && `Last match: ${ms[0].title} ${ms[0].k}/${ms[0].d}/${ms[0].a} ${ms[0].res === 'W' ? 'win' : 'loss'}`, how].filter(Boolean).join(' · ') : ['Add your Steam ID in settings to see your rank and today\'s games here.', how].filter(Boolean).join(' · '),
      ...(lob?.length ? { players: lob } : { menu: true }) }); // menu: can't tell menus from a match, so no "match found" toast or jump to Live
  }
  const me = m.players.find(p => p.account_id === id), hm = await heroMap();
  const names = Object.fromEntries((await fetchC(`dlnames:${m.match_id}`, () => get(`${DLA}/players/steam?account_ids=${m.players.map(p => p.account_id).filter(Boolean).join(',')}`), 3600, false).catch(() => [])).map(p => [p.account_id, p.personaname]));
  // Live: the match isn't ingested yet, so mark players who partied together 2+ times in the last 30 days.
  const party = await fetchC(`dlpty:${m.match_id}`, () => dlParties(m.players.map(p => p.account_id), `min_unix_timestamp=${Math.floor(Date.now() / 1e3) - 30 * 86400}&min_matches_played=2`), 3600, false).catch(() => ({}));
  // Per enemy hero: the 2 items that win most against it (same daily-cached data as counter alerts).
  const im = await itemMap(), tips = Object.fromEntries(await Promise.all(m.players.filter(p => p.team !== me.team).map(async p => [p.hero_id, (await dlCounters(p.hero_id).catch(() => [])).filter(([i]) => im[i]).slice(0, 2).map(([i]) => im[i].n)])));
  const pdesc = t => Object.values(Object.groupBy(m.players.filter(p => party[p.account_id] && (p.team === me.team) === t), p => party[p.account_id])).map(g => `${g.length === 2 ? 'duo' : g.length + '-stack'} ${g.map(p => hm[p.hero_id] || '?').join(' + ')}`);
  // shortcut: deadlock-api's team net worth is the same for both teams (broken upstream), so show match time, not souls.
  dlWatch(m, me);
  setLive('deadlock', { tag: [m.match_mode_parsed, { row: 'rest of world', europe: 'Europe', russia: 'Russia', seasia: 'SE Asia', samerica: 'South America', oceania: 'Oceania', namerica: 'North America' }[String(m.region_mode_parsed).toLowerCase()] || m.region_mode_parsed].filter(Boolean).join(' · '), title: hm[me.hero_id] || 'Hero ' + me.hero_id, big: mins(m.start_time), sub: `match time · ${m.spectators ?? 0} watching`, note: [pdesc(true).length && 'Your team: ' + pdesc(true).join(', '), pdesc(false).length && 'Enemy: ' + pdesc(false).join(', '), dlAlerts.length && 'Counter items: ' + dlAlerts.slice(-4).join(' · ')].filter(Boolean).join(' · '),
    players: m.players.filter(p => p.account_id !== id).map(p => ({ id: p.account_id, name: (names[p.account_id] || p.account_id) + ' · ' + (hm[p.hero_id] || '') + (p.team === me.team ? ' · ally' : '') + (party[p.account_id] ? ` · party ${party[p.account_id]}` : '') + (tips[p.hero_id]?.length && p.team !== me.team ? ` · buy ${tips[p.hero_id].join(', ')}` : '') })) });
}

// Players and heroes of any match by ID: deadlock-api spectates it and streams the player controllers (cached per match).
let dlLob = { id: 0, p: null, v: null };
const dlLobby = (mid, me) => {
  if (dlLob.id !== mid) {
    dlLob = { id: mid, v: null, p: new Promise(done => {
      const rows = {}, e = new EventSource(`${DLA}/matches/demo/live/query?match_id=${mid}&query=${encodeURIComponent('SELECT entity_index, "m_steamID", "m_iTeamNum", "m_PlayerDataGlobal__m_nHeroID" AS hero FROM CCitadelPlayerController WHERE "m_steamID" > 0 LIMIT 12')}`);
      e.onmessage = m => { const r = JSON.parse(m.data), sid = m.data.match(/"m_steamID":(\d+)/)?.[1]; if (sid) rows[r.entity_index] = { id: Number(BigInt(sid) - 76561197960265728n), team: r.m_iTeamNum, hero: r.hero }; if (Object.keys(rows).length >= 12) end(); };
      const end = () => { clearTimeout(t); e.close(); done(Object.values(rows)); }, t = setTimeout(end, 120000); // relay spin-up is ~1 min outside the watch tab
      e.addEventListener('end', end); e.addEventListener('error', () => e.readyState === EventSource.CLOSED && end()); // CONNECTING: EventSource retries by itself; CLOSED: HTTP error such as 429
    }).then(async ps => {
      if (!ps.length) { dlLob.id = 0; return null; } // stream not up yet: retry next poll
      const [hm, steam] = await Promise.all([heroMap(), get(`${DLA}/players/steam?account_ids=${ps.map(p => p.id).filter(Boolean).join(',')}`).catch(() => [])]);
      const nm = Object.fromEntries(steam.map(p => [p.account_id, p.personaname])), myTeam = ps.find(p => p.id === me)?.team;
      return ps.filter(p => p.id !== me).map(p => ({ id: p.id, name: `${nm[p.id] || p.id} · ${hm[p.hero] || ''}${p.team === myTeam ? ' · ally' : ''}` }));
    }).then(v => (dlLob.id === mid && (dlLob.v = v), v)) };
  }
  return dlLob.p;
};
// Who queued together: account_id -> party number (groups of 2+), from each player's same-party mates on deadlock-api.
// q narrows the mates: one match id (exact, lags until the match is ingested) or a time window (recent premades, for live).
async function dlParties(ids, q) {
  ids = ids.filter(Boolean); // 0 = private profile: no stats to ask for
  const pairs = await Promise.all(ids.map(a => get(`${DLA}/players/${a}/mate-stats?same_party=true&${q}`).then(ms => ms.filter(m => ids.includes(m.mate_id)).map(m => [a, m.mate_id])).catch(() => [])));
  const up = {}, root = x => (up[x] ?? x) === x ? x : (up[x] = root(up[x])), groups = {}, out = {};
  pairs.flat().forEach(([a, b]) => (up[root(a)] = root(b))); // links count one way too: the other player's stats may lag
  ids.forEach(a => (groups[root(a)] ??= []).push(a));
  Object.values(groups).filter(g => g.length > 1).forEach((g, i) => g.forEach(a => (out[a] = i + 1)));
  return out;
}
// Counter items: what enemies' buyers win more with against your hero than in general (deadlock-api, last 30 days, cached a day).
const dlSince = () => Math.floor(Date.now() / 1e3) - 30 * 86400;
const dlCounters = h => fetchC(`dlctr:${h}`, async () => {
  const [all, vs] = await Promise.all([fetchC('dlitall', () => get(`${DLA}/analytics/item-stats?min_unix_timestamp=${dlSince()}`), 86400), get(`${DLA}/analytics/item-stats?enemy_hero_ids=${h}&min_unix_timestamp=${dlSince()}`)]);
  const base = Object.fromEntries(all.map(r => [r.item_id, r.wins / r.matches]));
  return vs.filter(r => r.matches >= 2000 && base[r.item_id]).map(r => [r.item_id, r.wins / r.matches - base[r.item_id]]).filter(x => x[1] >= 0.015).sort((a, b) => b[1] - a[1]).slice(0, 12);
}, 86400);
const beep = () => { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.3); o.onended = () => a.close(); } catch {} };
// Live item buys from the match's broadcast (deadlock-api live SQL over SSE). Event userid = controller entity index - 1.
let dlEs = [], dlEsMatch = 0, dlAlerts = [];
async function dlWatch(m, me) {
  if (m && S.dlCounter && dlEsMatch === m.match_id) return;
  dlEs.forEach(e => e.close()); dlEs = [];
  if (!m || !S.dlCounter) return (dlEsMatch = 0);
  dlEsMatch = m.match_id; dlAlerts = [];
  const [ctr, im, hm] = await Promise.all([dlCounters(me.hero_id).catch(() => []), itemMap(), heroMap()]), bad = new Map(ctr.filter(([i]) => im[i]));
  if (!bad.size) return;
  const sse = sql => { const e = new EventSource(`${DLA}/matches/demo/live/query?match_id=${m.match_id}&query=${encodeURIComponent(sql)}`); dlEs.push(e);
    e.addEventListener('end', () => e.close()); // else EventSource reconnects
    e.addEventListener('error', () => { e.close(); if (e === dlEs.at(-1)) dlEsMatch = 0; }); return e; }; // failed: dlLive retries in 30s
  const slot = {}, seenBuy = new Set(), myTeam = () => Object.values(slot).find(p => p.me)?.team;
  const ctl = sse('SELECT entity_index, "m_steamID", "m_iTeamNum", "m_PlayerDataGlobal__m_nHeroID" AS hero FROM CCitadelPlayerController WHERE "m_steamID" > 0 LIMIT 12');
  ctl.onmessage = e => { const r = JSON.parse(e.data), sid = e.data.match(/"m_steamID":(\d+)/)?.[1]; // Steam64 is past 2^53: read it as text
    if (r.entity_index && sid) slot[r.entity_index - 1] = { team: r.m_iTeamNum, hero: r.hero, me: Number(BigInt(sid) - 76561197960265728n) === me.account_id }; };
  ctl.addEventListener('end', () => { ctl.close();
    sse('SELECT userid, ability_id, sell FROM ItemPurchaseNotificationEvent').onmessage = e => {
      const r = JSON.parse(e.data), p = slot[r.userid];
      if (!p || r.sell || myTeam() == null || p.team === myTeam() || !bad.has(r.ability_id) || seenBuy.has(r.userid + ':' + r.ability_id)) return;
      seenBuy.add(r.userid + ':' + r.ability_id);
      const msg = `${hm[p.hero] || 'Enemy'} bought ${im[r.ability_id].n}`;
      dlAlerts.push(msg); beep(); toast(`Counter item: ${msg} (+${(bad.get(r.ability_id) * 100).toFixed(1)}% win rate vs your hero)`, { ms: 8000, bad: true });
      if (live.deadlock) { live.deadlock.note = [live.deadlock.note?.split(' · Counter items: ')[0].replace(/^Counter items: .*/, ''), 'Counter items: ' + dlAlerts.slice(-4).join(' · ')].filter(Boolean).join(' · '); paintLive(); }
    };
  });
}

// ---------- new match notifications + refresh loop
const seen = JSON.parse(localStorage.getItem('atSeen') || '{}');
function checkNew(g, d) {
  saveHist(g, d.matches); checkGoals(g, d);
  const m = d.matches[0]; if (!m) return;
  if (g === 'valorant') g += ':' + S.valName.toLowerCase(); // per account, so switching doesn't announce old matches
  if (seen[g] && seen[g] !== m.id) toast(`New ${GAMES[g.split(':')[0]].name} match: ${m.res === 'W' ? 'win' : m.res === 'L' ? 'loss' : 'draw'} · ${m.title} · ${m.k ?? '-'}/${m.d ?? '-'}/${m.a ?? '-'}`, { ms: 6000 });
  // Tilt guard: 3+ losses in a row this session, said once per new loss.
  if (seen[g] && seen[g] !== m.id && m.res === 'L' && S.tilt !== false) { const ss = d.matches.filter(x => x.t >= sessionStart()), i = ss.findIndex(x => x.res !== 'L'), n = i < 0 ? ss.length : i; if (n >= 3) toast(`${n} losses in a row today. A 10-minute break usually helps more than one more game.`, { bad: true, ms: 15000 }); }
  seen[g] = m.id; lsSet('atSeen', JSON.stringify(seen));
}
async function refreshAll(quiet = true, all = !quiet) {
  const cnt = () => sum(Object.keys(GAMES), g => hist(g).length), n0 = quiet ? 0 : cnt();
  if (!quiet) shopLast = null;
  const b = $('#refreshBtn'); b.classList.add('spin');
  // New matches only come after playing: in the app, a game not run in the last 30 min refreshes at most every 5 min (match end has its own refresh).
  const due = g => all || (!isApp && !lkS.pc) || Date.now() - (playedAt[g] || 0) < 18e5 || Date.now() - (cget(`prof:${g}:${myId(g)}`)?.t || 0) >= 3e5;
  const ks = Object.keys(GAMES).filter(g => ready(g) && (all || !live[g] || live[g].menu) && due(g)).map(g => [g, `prof:${g}:${myId(g)}`]), snap = () => ks.map(([, k]) => JSON.stringify(cget(k)?.data)).join();
  const before = snap();
  await Promise.allSettled(ks.map(([g, k]) => fetchC(k, () => P[g].profile(myId(g)), 0).then(d => checkNew(g, d))));
  dlLive();
  b.classList.remove('spin');
  if (!quiet) { const n = cnt() - n0; toast(n ? `Updated · ${n} new match${n === 1 ? '' : 'es'}` : 'Updated · no new matches'); }
  // Background refresh repaints only when data changed and you're not mid-edit: no flash, lost tabs or scroll jumps.
  if (!quiet) return route(true);
  if (snap() !== before && !editMode && !$('#pal').open && /^#\/(cs2|valorant|deadlock)?$|^$|^#\/$/.test(location.hash)) route(true, true);
  else markSync(Date.now());
}
let loop;
const startLoop = () => { clearInterval(loop); loop = setInterval(() => ((!document.hidden && !window.trayed) || (S.phone && phoneSeen != null && phoneSeen < 6)) && refreshAll(), S.refresh * 1000); };

// ---------- navigation
// [title, href, game, icon, tile color]
const NAV = [['', [['Overview', '#/', '', 'grid', 'var(--blue)']]], ['Games', [['CS2', '#/cs2', 'cs2', 'target'], ['Valorant', '#/valorant', 'valorant', 'val'], ['Valorant shop', '#/shop', '', 'bag', 'var(--valorant)'], ['Deadlock', '#/deadlock', 'deadlock', 'hex']]],
  ['Library', [['Players', '#/players', '', 'person', 'var(--green)'], ['Replays', '#/replays', '', 'film', 'var(--indigo)'], ['Tools', '#/tools', '', 'wrench', 'var(--teal)'], ['Achievements', '#/achievements', '', 'star', 'var(--orange)']]], ['', [['Settings', '#/settings', '', 'gear', 'var(--gray)']]]];
const flatNav = NAV.flatMap(s => s[1]);
let navKey = '';
function nav() {
  const h = location.hash || '#/', k = [h, liveGame(), Object.keys(live), S.hideNav].join('|');
  if (k === navKey) return; // setLive calls this on every game update: rebuilding would flicker the hovered item
  navKey = k;
  let n = 0;
  $('#nav').innerHTML = NAV.map(([sec, items]) => (sec ? `<div class="nav-sec">${sec}</div>` : '<div style="height:8px"></div>') + items.map(([t, href, g, ic, col]) => {
    n++; if (S.hideNav.includes(href)) return ''; // number keys keep their slot
    const on = href === '#/' ? h === '#/' || h === '' : h === href || h.startsWith(href + '/') || (href === '#/players' && h.startsWith('#/p/'));
    return `<a class="nav-i${on ? ' on' : ''}" href="${href}" title="${t}" aria-label="${t}" style="--c:${g ? GAMES[g].c : col}"><span class="tile">${icon(ic)}</span><span class="grow">${t}</span>${live[g] ? '<span class="dot" title="Live"></span>' : ''}<kbd>${n}</kbd></a>`;
  }).join('')).join('');
  const lg = liveGame(); // only one game can be live at a time: name it while it lasts
  $('#nav .nav-i').insertAdjacentHTML('afterend', `<a class="nav-i${h === '#/live' ? ' on' : ''}" href="#/live" title="Live" aria-label="Live" style="--c:var(--green)"><span class="tile">${icon('pulse')}</span><span class="grow">${lg ? 'Live · ' + GAMES[lg].name : 'Live'}</span>${lg ? '<span class="dot"></span>' : ''}</a>`);
}
const go = h => { location.hash = h; };
let tok = 0;
const ctxNow = () => { const t = tok; return { alive: () => t === tok }; };
const ROUTES = [
  [/^\/$/, overview], [/^\/pair\/([\w-]{43})$/, (c, k) => lkPair(k)], [/^\/(cs2|valorant|deadlock)$/, (c, g) => gamePage(c, g, myId(g), true)], [/^\/(cs2|valorant|deadlock)\/match\/(.+)$/, matchPage],
  [/^\/players$/, playersPage], [/^\/p\/(cs2|valorant|deadlock)\/(.+)$/, (c, g, id) => gamePage(c, g, id, false)], [/^\/replays$/, replaysPage],
  [/^\/tools(?:\/(lineups|crosshair|sens|music|res|phone))?$/, toolsPage], [/^\/settings$/, settingsPage], [/^\/shop(?:\/(?!(?:collection|loadout|pass|prices|stats)$)([^/]+))?(?:\/(collection|loadout|pass|prices|stats))?$/, (c, a, v) => shopPage(c, a && decodeURIComponent(a), v)], [/^\/live$/, livePage], [/^\/achievements(?:\/(done|todo|cs2|valorant|deadlock))?$/, achPage], [/^\/compare\/(cs2|valorant|deadlock)\/([^/]+)\/([^/]+)$/, comparePage],
];
let routeH = '';
function route(keepScroll, quiet) {
  tok++;
  const h = location.hash.slice(1) || '/', ctx = ctxNow();
  quiet ||= h.startsWith('/shop') && routeH.startsWith('/shop'); // shop tabs and accounts swap in place: no whole-page slide-in
  routeH = h;
  view().oninput = view().onchange = null;
  if (!keepScroll) markSync(0);
  nav(); paintLive();
  if (!keepScroll) window.scrollTo(0, 0);
  const r = ROUTES.find(([re]) => re.test(h));
  if (!r) return go('#/');
  // Slide-in via Web Animations: restarting a CSS animation needed a forced layout of the old page on every switch.
  if (!quiet && S.motion && !matchMedia('(prefers-reduced-motion:reduce)').matches) view().animate([{ opacity: 0, transform: 'translateY(8px) scale(.995)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.32,.72,0,1)' });
  r[1](ctx, ...h.match(r[0]).slice(1));
}
window.addEventListener('hashchange', () => route());

// ---------- command palette
let palItems = [], palSel = 0;
function palOpen() { $('#palIn').value = ''; palRender(); $('#pal').showModal(); $('#palIn').focus(); }
function palRender() {
  const q = $('#palIn').value.trim(), ql = q.toLowerCase();
  const items = [...flatNav.map(([t, h]) => ({ t: 'Go to ' + t, h, k: 'page' })), { t: 'Lineups: save and practise CS2 / Valorant lineups', h: '#/tools/lineups', k: 'tool' }, { t: 'Crosshair studio', h: '#/tools/crosshair', k: 'tool' }, { t: 'Sensitivity converter', h: '#/tools/sens', k: 'tool' }, { t: 'Music auto-pause', h: '#/tools/music', k: 'tool' }, { t: 'Stretched resolution switcher', h: '#/tools/res', k: 'tool' }, { t: 'Phone view: live data on your phone (QR)', h: '#/tools/phone', k: 'tool' },
    { t: 'Refresh all data', fn: () => refreshAll(false), k: 'action' },
    { t: 'Keyboard shortcuts', fn: () => $('#keysDlg').showModal(), k: 'action' },
    ...(isApp ? [{ t: ovOn ? 'Close mini live window' : 'Open mini live window (always on top)', fn: () => api('/overlay', !ovOn), k: 'action' }, ...(ovOn ? [{ t: S.ovLock ? 'Unlock mini window (move or resize it)' : 'Lock mini window over the game (click-through)', fn: () => ovLock(!S.ovLock), k: 'action' }] : [])] : []),
    ...riotSaved.filter(n => !same(n, riotOn())).map(n => ({ t: 'Riot Client: switch to ' + (S.riotNick?.[n.toLowerCase()] ? `${S.riotNick[n.toLowerCase()]} (${n})` : n), fn: () => riotSwitch(n), k: 'account' })),
    ...valAccs().filter(n => n !== S.valName).map(n => ({ t: 'Switch Valorant account: ' + n, fn: () => { S.valName = n; saveS(); toast('Valorant: ' + n); location.hash.startsWith('#/valorant') ? route(true) : go('#/valorant'); }, k: 'account' })), ...(isApp ? [{ t: 'Check for updates', fn: () => (go('#/settings'), setTimeout(() => updateCheck(false), 50)), k: 'action' }] : []),
    ...(JSON.parse(localStorage.getItem('atXhLib') || '[]')).map(x => ({ t: 'Copy crosshair: ' + x.name, fn: () => copy(x.code, 'Crosshair code copied'), k: x.game }))].filter(i => i.t.toLowerCase().includes(ql));
  if (q.length > 2) {
    if (q.includes('#')) items.unshift({ t: `Look up ${q} (Valorant)`, h: `#/p/valorant/${encodeURIComponent(q)}`, k: 'player' });
    else if (/\d{17}/.test(q)) { const id = q.match(/\d{17}/)[0]; items.unshift({ t: `Look up ${id} (CS2)`, h: `#/p/cs2/${id}`, k: 'player' }, { t: `Look up ${id} (Deadlock)`, h: `#/p/deadlock/${id}`, k: 'player' }); }
    else items.push({ t: `Search Deadlock players: ${q}`, fn: () => { sessionStorage.setItem('atPg', 'deadlock'); go('#/players'); setTimeout(() => { $('#pq').value = q; lookup(q, 'deadlock'); }, 30); }, k: 'player' });
  }
  palItems = items.slice(0, 12); palSel = 0; palPaint();
}
function palPaint() { $('#palList').innerHTML = palItems.map((i, n) => `<div class="pi${n === palSel ? ' on' : ''}" data-n="${n}"><span>${esc(i.t)}</span><small>${esc(i.k)}</small></div>`).join('') || '<div class="pi">No results</div>'; }
function palRun(n) { const i = palItems[n]; if (!i) return; $('#pal').close(); i.h ? go(i.h) : i.fn(); }
$('#palIn').oninput = palRender;
$('#palIn').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(palItems.length, 1); palPaint(); }
  if (e.key === 'Enter') palRun(palSel);
};
$('#palList').onclick = e => { const n = e.target.closest('.pi')?.dataset.n; if (n != null) palRun(+n); };
$('#pal').onclick = e => e.target === $('#pal') && $('#pal').close();

// ---------- global events
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || $('#pal').open;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return $('#pal').open ? $('#pal').close() : palOpen(); }
  if (e.key === 'Enter' && document.activeElement?.matches('.skin[data-act]')) return document.activeElement.click();
  if (typing || e.ctrlKey || e.metaKey || e.altKey || $('#skinDlg').open || $('#keysDlg').open) return;
  if (e.key === '/') { e.preventDefault(); palOpen(); }
  else if (/^[1-9]$/.test(e.key) && flatNav[+e.key - 1]) go(flatNav[+e.key - 1][1]);
  else if (e.key === '?') $('#keysDlg').showModal();
  else if (e.key.toLowerCase() === 'r') refreshAll(false);
  else if (/^[jk]$/i.test(e.key) || (e.key === 'Enter' && $('tr.kb'))) { // j/k: move through clickable rows (matches), Enter opens
    const rows = [...document.querySelectorAll('#view tr.click:not([hidden])')], i = rows.findIndex(r => r.classList.contains('kb'));
    if (e.key === 'Enter') return rows[i]?.click();
    const n = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key.toLowerCase() === 'j' ? 1 : -1)))]; if (!n) return;
    rows[i]?.classList.remove('kb'); n.classList.add('kb'); n.scrollIntoView({ block: 'nearest' });
  }
});
document.addEventListener('click', async e => {
  const href = e.target.closest('[data-href]');
  if (href && !e.target.closest('button:not([data-href]),a,input')) return go(href.dataset.href);
  const sortTh = e.target.closest('[data-sort]');
  if (sortTh) { rf.desc = rf.sort === sortTh.dataset.sort ? !rf.desc : sortTh.dataset.sort !== 'name'; rf.sort = sortTh.dataset.sort; return repList(); }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, row = b.closest('tr[data-i]'), r = row && reps[+row.dataset.i];
  try {
    switch (act) {
      case 'palette': return palOpen();
      case 'friend': return toggleFriend(b);
      case 'goal-add': { const k = $('#gk').value, v = $('#gv').value.trim(), g = b.dataset.g; if (!Number.isFinite(goalNum(g, k, v)) || goalNum(g, k, v) < 0) return toast(k === 'Rank' ? 'Pick a rank like Immortal 1' : 'Enter a number', { bad: true }); const by = $('#gd').value ? Date.parse($('#gd').value + 'T23:59') : 0; S.goals.push({ g, k, v, ...(by ? { by } : {}) }); saveS(); if (lastProf?.g === g) checkGoals(g, lastProf.d); return route(true); }
      case 'valacc': S.valAccs = valAccs(); S.valName = b.dataset.n; saveS(); return route(true);
      case 'valacc-new': return addValAcc(prompt('Add a Valorant alt account (name#tag)'));
      case 'valacc-add': return addValAcc($('#valAdd').value);
      case 'riot-web-in': if (confirm(RW_WARN)) window.ipc?.postMessage('riotlogin'); return;
      case 'rs-paste': return navigator.clipboard.readText().then(riotPaste, () => $('#rsUrl').focus()); // no clipboard access: paste by hand
      case 'lk-set': return (setCat('share'), go('#/settings'));
      case 'lk-on': case 'lk-off': case 'lk-new': case 'lk-copy': case 'lk-paste': case 'lk-push': case 'lk-push-off': return lkAct(act);
      case 'rs-out': return import('./riot.js').then(R => { R.signOut(); shopLast = accLast = null; route(true, true); });
      case 'riot-web-out': return api('/riot/weblogout').then(() => toast('Signed out: the saved Riot sign-in is deleted'), e => toast(e.message, { bad: true })).then(riotWebPaint);
      case 'val-merge': if (confirm(`Merge ${b.dataset.from} into ${b.dataset.to}? Its saved shops, matches and settings move over.`)) { valRename(b.dataset.from, b.dataset.to); route(true); } return;
      case 'ml-more': ml.n += ML_N; return mlPaint();
      case 'ml-old': return valOlder(b);
      case 'retry': return refreshAll(false);
      case 'valacc-del': valDrop(b.dataset.n); return route(true);
      case 'gtab': sessionStorage.setItem('atTab:' + b.dataset.g, b.dataset.t); return route(true);
      case 'goal-del': S.goals.splice(+b.dataset.i, 1); saveS(); return route(true);
      case 'share': return await shareCard();
      case 'share-week': return await weekCard();
      case 'share-match': return await shareCard(lastMatch);
      case 'lay-edit': editMode = !editMode; $('#editBtn').classList.toggle('on', editMode); return route(true);
      case 'lay-reset': delete S.layouts[b.dataset.key]; if (b.dataset.key.startsWith('g:')) delete S.hideTiles[b.dataset.key.slice(2)]; saveS(); return route(true);
      case 'lay-reset-all': S.layouts = {}; S.hideTiles = {}; saveS(); return toast('Layouts reset');
      case 'blk-hide': { const blk = b.closest('.blk'), L = lay(blk.parentNode.dataset.lay), id = blk.dataset.blk; L.hidden = L.hidden.includes(id) ? L.hidden.filter(x => x !== id) : [...L.hidden, id]; saveS(); return route(true); }
      case 'blk-up': case 'blk-down': { const blk = b.closest('.blk'), sib = act === 'blk-up' ? blk.previousElementSibling : blk.nextElementSibling; if (!sib) return; blk.parentNode.insertBefore(blk, act === 'blk-up' ? sib : sib.nextSibling); saveOrder(blk); return; }
      case 'tile-toggle': { const h = (S.hideTiles[b.dataset.key] ??= []), k = b.dataset.k; S.hideTiles[b.dataset.key] = h.includes(k) ? h.filter(x => x !== k) : [...h, k]; saveS(); return route(true); }
      case 'refresh': return refreshAll(false);
      case 'side-mini': S.sideMini = !S.sideMini; return saveS();
      case 'lookup': return lookup();
      case 'clear-recent': localStorage.removeItem(RECENT); return route();
      case 'compare': return compare(b.dataset.g, b.dataset.id, b);
      case 'skin': return skinView(b.dataset.id);
      case 'riot-save': return api('/riot/save').then(id => { toast('Saved login of ' + id); riotLoad(); if (location.hash.startsWith('#/shop')) route(true); }).catch(e => toast(e.message, { bad: true }));
      case 'phone-copy': return navigator.clipboard.writeText(phoneUrl).then(() => toast('Link copied'));
      // 127.0.0.1: the Edge is on this PC, so the code survives a new Wi-Fi address.
      case 'phone-edge': return phoneUrl ? copy(`<iframe src="${phoneUrl.replace(/\/\/[^:/]+:/, '//127.0.0.1:')}&pv=1&edge=1" width="100%" height="100%" frameborder="0"></iframe>`, 'Code copied: paste it in the iFrame widget in iCUE') : toast('Not ready yet, try again in a moment', { bad: true });
      case 'discord-test': return S.discordId ? api('/discord', { id: S.discordId, activity: { details: 'All Tracker', state: 'Discord status works' } }).then(() => { toast('Check your Discord profile: status set for 15 s'); setTimeout(() => discordSync(true), 15e3); }).catch(e => toast('Discord: ' + e.message, { bad: true })) : toast('Enter the Application ID first', { bad: true });
      case 'lb-game': sessionStorage.setItem('atLb', b.dataset.g); return ($('#plb').innerHTML = leaderboard());
      case 'lb-sort': sessionStorage.setItem('atLbBy', b.dataset.k); return ($('#plb').innerHTML = leaderboard());
      case 'cmp-go': { const g = sessionStorage.getItem('atPg') || 'cs2', A = $('#cmpA').value.trim() || 'me', B = $('#cmpB').value.trim();
        if (!B) return toast('Enter the second player', { bad: true }); if (A === 'me' && !myId(g)) return toast(`Set up your ${GAMES[g].name} account or enter two players`, { bad: true });
        const n = x => x === 'me' ? x : g === 'valorant' ? (x.includes('#') ? x : null) : (x.match(/\d{17}|^\d+$/) || [])[0];
        if (!n(A) || !n(B)) return toast(g === 'valorant' ? 'Valorant needs name#tag' : 'Use a Steam64 ID, profile link or Deadlock account ID', { bad: true });
        return go(`#/compare/${g}/${encodeURIComponent(n(A))}/${encodeURIComponent(n(B))}`); }
      case 'riot-switch': return riotSwitch(b.dataset.n);
      case 'riot-add': return riotSwitch(null);
      case 'riot-forget': return api('/riot/forget', b.dataset.n).then(() => { valDrop(b.dataset.n); riotLoad(); if (location.hash.startsWith('#/valorant')) route(true); }).catch(e => toast(e.message, { bad: true }));
      case 'vp-price': return ($('#vpForm').hidden = !$('#vpForm').hidden);
      case 'vp-preset': $('#vpCur').value = b.dataset.c; $('#vpP').value = b.dataset.p; $('#vpN').value = b.dataset.v; return;
      case 'vp-save': { const p = +$('#vpP').value, v = +$('#vpN').value; if (!(p > 0 && v > 0)) return toast('Enter a price and a VP amount above 0', { bad: true });
        S.vpPrice = { ...S.vpPrice, [b.dataset.acc.toLowerCase()]: { cur: $('#vpCur').value, price: p, vp: v } }; saveS(); return route(true, true); }
      case 'wish-del': toggleWish(b.dataset.id); return route(true, true);
      case 'shop-reload': b.classList.add('spin'); b.disabled = true; shopLast = accLast = null; return route(true, true);
      case 'test': return testConn(b.dataset.g, $('#t-' + b.dataset.g));
      case 'update-check': return updateCheck(false);
      case 'update-install': return installUpdate();
      case 'lu-view': return luView(b.dataset.id);
      case 'copy-val': return copy(b.dataset.v, 'Copied ' + b.dataset.v);
      case 'dl-url': return dlUrl();
      case 'rep-clean': return cleanReps(false);
      case 'dl-match': await dlMatch(b.dataset.id); toast('Download started. Track it in Replays.', { action: { label: 'Open', fn: () => go('#/replays') } }); return;
      case 'rep-copy': return copy(cmdFor(r), 'Copied. In game press ~ to open the console, then paste.');
      case 'rep-play': await api('/replays/play', r); return toast('Launching… (game must be closed)');
      case 'rep-show': return api('/replays/show', r);
      case 'rep-rename': editing = +row.dataset.i; return repList();
      case 'rep-star': { const k = repKey(r); stars.has(k) ? stars.delete(k) : stars.add(k); saveStars(); return repList(); }
      case 'rep-delete': if (!confirm(`Delete ${r.name}? This cannot be undone.`)) return; await api('/replays/delete', r); toast('Deleted'); return loadReps(ctxNow());
      case 'clear-cache': clearCache(); Object.keys(mem).forEach(k => delete mem[k]); return toast('Cache cleared');
      case 'export': {
        const blob = new Blob([JSON.stringify({ settings: S, crosshairs: JSON.parse(localStorage.getItem('atXhLib') || '[]'), history: Object.fromEntries(Object.keys(GAMES).map(g => [g, hist(g)])), valHistory: Object.fromEntries(valAccs().map(a => [a, hist('valorant', a)])), // every Valorant account, not only the active one
          shops: Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('atShop:')).map(k => [k.slice(7), shopHist(k.slice(7))])), wishlist: wish(), play: playGet() }, null, 2)], { type: 'application/json' });
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'all-tracker-backup.json' }); a.click(); return;
      }
      case 'overlay': return api('/overlay', !ovOn).catch(e => toast(e.message, { bad: true }));
      case 'ov-lock': return ovLock(!S.ovLock);
      case 'csv': {
        // One row per saved match, every game and Valorant account. Quotes doubled, every field quoted (titles hold commas).
        const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['game', 'account', 'date', 'result', 'title', 'mode', 'kills', 'deaths', 'assists', 'score', 'stat', 'match id']];
        const add = (g, acc, ms) => ms.forEach(m => rows.push([GAMES[g].name, acc, new Date(m.t).toISOString(), m.res, m.title, m.sub, m.k, m.d, m.a, m.score, m.stat, m.id]));
        add('cs2', S.cs2Id, hist('cs2')); valAccs().forEach(a => add('valorant', a, hist('valorant', a))); add('deadlock', S.dlId, hist('deadlock'));
        if (rows.length < 2) return toast('No saved matches yet');
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv' })), download: 'all-tracker-matches.csv' }); a.click(); return; // BOM: Excel reads UTF-8 names
      }
      case 'import': {
        const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json' });
        i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (d.settings) Object.assign(S, d.settings), saveS(); if (d.crosshairs) localStorage.setItem('atXhLib', JSON.stringify(d.crosshairs)); for (const [g, ms] of Object.entries(d.history || {})) if (GAMES[g] && Array.isArray(ms)) saveHist(g, ms);
          for (const [a, ms] of Object.entries(d.valHistory || {})) if (validId(a) && Array.isArray(ms)) { saveHist('valorant', ms, a); if (!valAccs().some(x => same(x, a))) S.valAccs.push(a); } saveS();
          // Shops: merge with what's here, newest first, one entry per timestamp.
          for (const [a, hs] of Object.entries(d.shops || {})) if (Array.isArray(hs)) { const all = [...shopHist(a), ...hs].filter((h, i, x) => h?.t && Array.isArray(h.s) && x.findIndex(y => y.t === h.t) === i).sort((x, y) => y.t - x.t); localStorage.setItem('atShop:' + a.toLowerCase(), JSON.stringify(all.slice(0, 365))); }
          if (Array.isArray(d.wishlist)) { localStorage.setItem('atWish', JSON.stringify([...wish(), ...d.wishlist.filter(x => x?.id && !wish().some(w => w.id === x.id))])); wishC = null; }
          if (d.play && typeof d.play === 'object') { const P = structuredClone(playGet()); for (const [day, gs] of Object.entries(d.play)) for (const [g, v] of Object.entries(gs || {})) if (GAMES[g] && v > 0) (P[day] ??= {})[g] = Math.max(P[day][g] || 0, +v); lsSet('atPlay', JSON.stringify(P)); }
          toast('Imported'); d.settings ? setTimeout(() => location.reload(), 800) : route(); } catch { toast('Not a valid backup file', { bad: true }); } }; // reload: theme, refresh timer and keys take the imported settings
        return i.click();
      }
    }
  } catch (err) { toast(err.message, { bad: true }); }
});

// Side-by-side stat tiles; the better number gets the win colour (lower is better for deaths, rank by tier for Valorant).
function cmpTable(g, a, b, la = a.name, lb = b.name) {
  const num = (k, v) => g === 'valorant' && /Rank|Peak/.test(k) ? tierIdx(v) : parseFloat(String(v).replace(/,/g, ''));
  const rows = a.tiles.map((t, i) => { const u = b.tiles.find(x => x[0] === t[0]) || [], x = num(t[0], t[1]), y = num(t[0], u[1]), low = /death/i.test(t[0]);
    const win = Number.isFinite(x) && Number.isFinite(y) && x !== y ? ((x > y) !== low ? 'a' : 'b') : '';
    return `<tr><td class="mut">${esc(t[0])}</td><td class="r mono${win === 'a' ? ' w' : ''}">${esc(t[1] + (t[2] || ''))}</td><td class="r mono${win === 'b' ? ' w' : ''}">${esc((u[1] ?? '—') + (u[2] || ''))}</td></tr>`; });
  return `<table class="tbl"><thead><tr><th>Stat</th><th class="r">${esc(la)}</th><th class="r">${esc(lb)}</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
async function comparePage(ctx, g, ra, rb) {
  const [ia, ib] = [ra, rb].map(x => decodeURIComponent(x || ''));
  head('Compare', [['Players', '#/players'], ['Compare']], GAMES[g]?.c);
  if (!GAMES[g] || !ib) return (view().innerHTML = '<div class="panel empty">Pick two players on the Players page.</div>');
  view().innerHTML = '<div class="panel pad"><div class="skel" style="width:40%"></div></div>';
  const id = x => x === 'me' ? myId(g) : x;
  try {
    const [a, b] = await Promise.all([ia, ib].map(x => fetchC(`prof:${g}:${id(x)}`, () => P[g].profile(id(x)), 300)));
    if (!ctx.alive()) return;
    const card = (d, x) => `<a class="panel pad cmp-p" href="#/${x === 'me' ? g : `p/${g}/${encodeURIComponent(x)}`}">${d.avatar ? `<img class="av" src="${esc(d.avatar)}" alt="">` : ''}<div><b>${esc(d.name)}</b><div class="dim">${g === 'valorant' ? rankImg(d.rank) : ''}${esc(d.rank)}</div></div></a>`;
    view().innerHTML = `<div class="charts bd" style="--g:2">${card(a, ia)}${card(b, ib)}</div><div class="panel" style="margin-top:16px">${cmpTable(g, a, b)}</div>`;
  } catch (e) { if (ctx.alive()) view().innerHTML = `<div class="err">${esc(e.message)}</div>`; }
}
async function compare(g, id, from) {
  const mineK = `prof:${g}:${myId(g)}`;
  if (!ready(g)) return toast('Set up your own account first', { bad: true });
  const [a, b] = await Promise.all([fetchC(mineK, () => P[g].profile(myId(g)), 300), fetchC(`prof:${g}:${id}`, () => P[g].profile(id), 300)]);
  const box = document.createElement('div');
  box.className = 'panel'; box.style.marginTop = '16px';
  box.innerHTML = cmpTable(g, a, b, 'You · ' + a.name);
  box.classList.add('cmp'); view().querySelector('.cmp')?.remove();
  (from?.closest('.fr') || view().querySelector('.readouts') || view().firstElementChild).after(box);
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- boot
$('#refreshBtn').innerHTML = icon('refresh');
$('#editBtn').innerHTML = icon('sliders');
$('#sideFoot').textContent = isApp ? '' : 'web version';
if (isApp && APP.version && !$('#sideFoot').innerHTML.includes('update')) $('#sideFoot').textContent = 'v' + APP.version; // fetched once at start
if (!location.hash && S.home !== '#/') go(S.home); else route();
startLoop();
// Startup splash: leave once the first page is up, at least long enough to finish its intro.
const warm = Object.keys(localStorage).some(k => k.startsWith('c:prof:')); // returning user: the first page paints from cache at once
// Returning user: the page is painted from cache before the window shows, so no splash at all. First run: a short intro while data loads.
if (warm || matchMedia('(prefers-reduced-motion:reduce)').matches) $('#boot')?.remove();
else setTimeout(() => { const b = $('#boot'); b?.classList.add('out'); setTimeout(() => b?.remove(), 350); }, 800);
// Offline bar; back online: refresh everything once.
const offPaint = () => ($('#offBar').hidden = navigator.onLine);
addEventListener('offline', offPaint); addEventListener('online', () => { offPaint(); refreshAll(); }); offPaint();
setInterval(dlLive, 30000); // also while hidden: the game is usually in front
setTimeout(dlLive, 5000); // after the first page's calls
if (isApp && S.autoUpdate) setTimeout(() => updateCheck(true), 3000);
riotLoad(); // sidebar + Ctrl+K switch items
setTimeout(mondayRecap, 4000);
if (!lk) lkStart();
setInterval(() => isApp && !riotOn() && riotSeen && riotPaint(), 3e4); // shows "not running" once the client closes
window.addEventListener('storage', startLoop);
