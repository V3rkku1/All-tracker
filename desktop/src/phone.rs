// Phone view: a page on the home network showing the Live card, Valorant shop, stats and last match, with music controls.
// Off by default. The desktop page pushes the rendered card; phones poll it. A random key in the link keeps
// other devices on the network out. The settings page shows the link as a QR code to scan.
// skipped: websockets (2s polling is enough for a score card).
use serde_json::{json, Value};
use std::sync::{Arc, Mutex};
use tiny_http::{Header, Response, Server};

const PORT: u16 = 3418;
static SRV: Mutex<Option<Arc<Server>>> = Mutex::new(None);
static HTML: Mutex<String> = Mutex::new(String::new());
static KEY: Mutex<String> = Mutex::new(String::new());
static SEEN: Mutex<Option<std::time::Instant>> = Mutex::new(None); // last phone poll, for "connected" in settings

const PAGE: &str = r##"<!doctype html><html data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000"><meta name="apple-mobile-web-app-capable" content="yes"><title>All Tracker Live</title><link rel="stylesheet" href="/style.css?k=KEY">
<style>body{display:block;min-width:0;padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));overflow:auto}body::before{display:none}
.board .big.hp{display:none}.board:not(.callouts){grid-template-columns:repeat(3,1fr)!important}.board{gap:8px}
.oled,.oled dialog{--card:#000;--card2:#0a0a0a}.off #v{opacity:.5}.rtl{flex-wrap:wrap;row-gap:6px}.oled .big,.oled .chip,.oled .panel,.oled .mp,.oled .ph-wake{box-shadow:none;outline:1px solid #222;outline-offset:-1px}.oled .mp-bg{opacity:.25}.ph-top{flex-wrap:wrap}.ph-top span{flex-wrap:wrap;justify-content:flex-end}.ph-wake{white-space:nowrap}
@media (orientation:portrait){.board:not(.callouts) .v{font-size:clamp(20px,7.4vw,30px)}.board:not(.callouts) .big{padding-left:12px;padding-right:12px}.big2 .board:not(.callouts){grid-template-columns:repeat(2,1fr)!important}.big2 .board:not(.callouts) .v{font-size:30px}}
@media (orientation:landscape) and (max-height:600px){body{display:grid;grid-template-columns:1fr 250px;gap:0 14px;align-items:start}.ph-top{grid-column:1/-1;margin-bottom:8px}
.ph-wait{min-height:60vh}.live-b .big{font-size:24px}.board .v{font-size:22px}.callouts .v{font-size:34px}}
.ph-wake{margin-left:8px;padding:4px 10px;border:0;border-radius:99px;background:var(--card);color:var(--txt);font:600 12px var(--sans)}.ph-wake.on{background:var(--green);color:#000}
.ph-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}.ph-top b{font-size:17px;letter-spacing:-.01em}.ph-top span{margin-left:auto;font-size:12px;color:var(--mut);display:flex;align-items:center;gap:6px}
.ph-top i{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 8px var(--green)}.off .ph-top i{background:var(--loss,#ff453a);box-shadow:none}
.ph-wait{display:grid;place-items:center;align-content:center;text-align:center;gap:8px;min-height:50vh;color:var(--mut)}.ph-wait b{color:var(--txt);font-size:18px}.ph-wait svg{opacity:.5;animation:ph 2s ease-in-out infinite}
@keyframes ph{50%{opacity:.15}}.vlob{grid-template-columns:1fr!important}.vlob .tbl{font-size:12.5px}.vlob .tbl th,.vlob .tbl td{padding-left:4px;padding-right:4px}.vlob .tbl th{font-size:10px}.vlob td.main{max-width:24vw;white-space:normal}.vlob td[data-c]{white-space:nowrap}.vlob .rk{display:block;margin-left:auto}
.rkn{display:block;font-size:10px;color:var(--mut);line-height:1.2}.rkn.why{color:var(--loss,#ff453a);white-space:normal}.ph-live .ph-wait{min-height:32vh}
.vlob .tbl-wrap{overflow-x:auto}.vlob td.main{overflow:hidden;text-overflow:ellipsis}.ph-me{margin-top:18px}.ph-me .big{min-height:0!important}.ph-me .v{font-size:16px!important}.ph-me .board{grid-template-columns:repeat(3,1fr)!important}.ph-me .v{display:flex;align-items:center;gap:4px}.ph-me .v .rk{width:22px;height:22px}.ph-me .big{padding:10px!important}
.h-score .ph-live .live-card,.h-timer .callouts,.h-cstats .ph-live>.board:not(.callouts),.h-players .vlob,.h-players .smurf-sum,.h-today .ph-today,.h-map .ph-map,.h-me .ph-live .ph-me,.h-music .mp,.h-music [data-t=music],.h-rkn .rkn,
.h-cPeak [data-c=Peak],.h-cKD [data-c="K/D"]{display:none!important}
dialog{width:min(92vw,420px);border:0;border-radius:18px;padding:18px;background:var(--card);color:var(--txt)}dialog::backdrop{background:#000a}dialog h3{margin:0 0 10px;font-size:17px}dialog h4{margin:14px 0 4px;font-size:12px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
dialog label{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid #ffffff12;font-size:15px}dialog input{width:20px;height:20px;accent-color:var(--green)}dialog .done{width:100%;margin-top:16px;padding:12px;border:0;border-radius:12px;background:var(--txt);color:#000;font:600 15px var(--sans)}
.mp{position:relative;overflow:hidden;margin-top:16px;padding:14px;border-radius:18px;background:var(--card)}.mp-bg{position:absolute;inset:-30px;background:center/cover;filter:blur(30px) saturate(1.6);opacity:.45;transition:background-image .4s}
.mp>*:not(.mp-bg){position:relative}.mp-h{display:flex;gap:12px;align-items:center}.mp-h img{width:64px;height:64px;border-radius:10px;object-fit:cover;background:#0006;flex:none}
.mp-h div{min-width:0}.mp-h b,.mp-h span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mp-h b{font-size:16px}.mp-h span{font-size:13px;color:var(--mut)}.mp-h em{font-style:normal;font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
.mp-bar{height:4px;margin-top:14px;border-radius:2px;background:#fff3}.mp-bar i{display:block;height:100%;border-radius:2px;background:var(--txt);width:0}.mp-tm{display:flex;justify-content:space-between;font-size:11px;color:var(--mut);margin-top:4px;font-variant-numeric:tabular-nums}
.mp-b{display:flex;justify-content:center;align-items:center;gap:22px;margin-top:6px}.mp-b button{display:grid;place-items:center;width:48px;height:48px;border:0;border-radius:50%;background:none;color:var(--txt)}.mp-b button:active{opacity:.5;transform:scale(.92)}
.mp-b #mpg{width:60px;height:60px;background:var(--txt);color:#000}.mp-b svg{width:24px;height:24px;fill:currentColor}.mp.none .mp-bar,.mp.none .mp-tm,.mp.none .mp-bg{visibility:hidden}.mp.none img{opacity:.3}
@media (orientation:landscape) and (max-height:600px){.mp{margin-top:0;position:sticky;top:8px}.mp{padding:12px}.mp-h img{width:52px;height:52px}.mp-b{gap:6px}.mp-b #mpg{width:52px;height:52px}}.ph-tabs{display:flex;gap:4px;padding:3px;margin-bottom:14px;border-radius:12px;background:var(--card)}.ph-tabs button{flex:1;padding:8px;border:0;border-radius:9px;background:none;color:var(--mut);font:600 13px var(--sans)}.ph-tabs button.on{background:var(--card2);color:var(--txt)}
body:not(.t-live) .ph-live,body:not(.t-last) .ph-last,body:not(.t-shop) .ph-shop,body:not(.t-stats) .ph-stats,body:not(.t-music) .mp,.t-music #v{display:none}
.ph-shop .shop{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}.ph-shop .skin b{white-space:normal}.ph-shop .sec:first-child,.ph-stats>.ph-me:first-child .sec{margin-top:0}.t-music .mp{margin-top:0}
@media (orientation:landscape) and (max-height:600px){.ph-tabs{grid-column:1/-1;margin-bottom:10px}.ph-tabs [data-t=music]{display:none}body .mp{display:block!important}.t-music #v,.t-music .ph-live{display:block!important}.mp{margin-top:0}}
/* Corsair Xeneon Edge (&edge=1): small, dense screen, so everything is bigger; wide slots get a side column. */
.edge{zoom:1.5}.edge body{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 10px;align-content:start;align-items:start;padding:8px}
.edge .ph-top{grid-area:1/2;margin:0}.edge .ph-top b,.edge #wake{display:none}.edge .ph-tabs{grid-area:1/1;margin-bottom:8px}.edge .ph-tabs [data-t=music]{display:block}.edge .ph-tabs button{padding:6px}
.edge #v,.edge .mp{grid-column:1/-1}.edge .ph-wait{min-height:110px}.edge .t-music #v,.edge body:not(.t-music) .mp{display:none!important}
.edge .live-card{padding:10px 14px}.edge .vlob .tbl th,.edge .vlob .tbl td{padding-top:4px;padding-bottom:4px}.edge .ph-live .ph-me{margin-top:12px}.edge .live-b{gap:2px 24px}.edge .mp{margin-top:0}.edge .vlob :is(.rk,.rkn:not(.why)){display:inline-block;vertical-align:middle;margin:0 0 0 4px}.edge .vlob .pk{display:none}.edge .vlob td:not(.main){white-space:nowrap}
@media (min-width:1600px){.edge .ph-live{position:relative;min-height:370px}.edge .ph-live:has(.ph-side){padding-right:calc(30% + 10px)}.edge .ph-side{position:absolute;top:0;right:0;width:30%}.edge .ph-side>:first-child{margin-top:0!important}.edge .ph-side .ph-me .board{grid-template-columns:1fr 1fr!important}.edge .vlob{grid-template-columns:1fr 1fr!important}}
@media (min-width:2200px){.edge body{grid-template-columns:minmax(0,1fr) 270px}.edge .ph-tabs [data-t=music]{display:none}.edge #v{grid-column:1}.edge .mp{grid-column:2}.edge .t-music #v,.edge .t-music .ph-live,.edge body:not(.h-music) .mp{display:block!important}}</style></head>
<body><div class="ph-top"><b>All Tracker</b><span><i></i><em id="st" style="font-style:normal">Connecting…</em><button class="ph-wake" id="cfg" aria-label="Customize">⚙</button><button class="ph-wake" id="wake">☀ Stay awake</button></span></div><div class="ph-tabs"><button data-t="live">Live</button><button data-t="shop">Shop</button><button data-t="stats">Stats</button><button data-t="music">Music</button><button data-t="last">Last</button></div><div id="v"></div>
<dialog id="cd"><form method="dialog"><h3>Customize</h3>
<h4>Look</h4><label>Pure black (OLED)<input type="checkbox" data-o="oled"></label><label>Bigger text<input type="checkbox" data-o="big"></label><label>Biggest text<input type="checkbox" data-o="big2x"></label>
<h4>Show</h4><label>Match score<input type="checkbox" data-h="score"></label><label>Round timer and enemy buy (CS2)<input type="checkbox" data-h="timer"></label><label>Your stats (CS2)<input type="checkbox" data-h="cstats"></label>
<label>Players and ranks (Valorant)<input type="checkbox" data-h="players"></label><label>Today<input type="checkbox" data-h="today"></label><label>Your record on this map<input type="checkbox" data-h="map"></label><label>Your profile<input type="checkbox" data-h="me"></label><label>Music player<input type="checkbox" data-h="music"></label>
<h4>Player table</h4><label>Peak rank<input type="checkbox" data-h="cPeak"></label><label>K/D<input type="checkbox" data-h="cKD"></label><label>Rank names and smurf reasons<input type="checkbox" data-h="rkn"></label>
<p style="color:var(--mut);font-size:12px;margin:14px 0 0">Screen still turns off? On iPhone: Settings, Display &amp; Brightness, Auto-Lock, Never while you play.</p><button class="done">Done</button></form></dialog>
<div class="mp none" id="mp"><div class="mp-bg"></div><div class="mp-h"><img id="mpa" alt=""><div><em id="mpx">Music</em><b id="mpt">Nothing playing</b><span id="mpr">Play something on the PC</span></div></div>
<div class="mp-bar"><i id="mpb"></i></div><div class="mp-tm"><span id="mpp">0:00</span><span id="mpd">0:00</span></div>
<div class="mp-b"><button data-a="prev" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg></button><button data-a="toggle" id="mpg" aria-label="Play or pause"><svg viewBox="0 0 24 24"><path id="mpi" d="M7 4v16l13-8z"/></svg></button><button data-a="next" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg></button></div></div><script>
// Keep the screen on. Wake Lock needs https, and this page is plain http on the home network, so a tiny looping video
// plays instead. It has a silent sound track and plays unmuted: iPhones let the screen sleep during muted video.
// It only starts from a tap, and it pauses music playing on the phone itself.
const wb = document.getElementById('wake'), vid = Object.assign(document.createElement('video'), { muted: false, loop: true, playsInline: true, src: 'data:video/mp4;base64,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IGNocm9tYV9tZT0xIHRyZWxsaXM9MiA4eDhkY3Q9MCBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0wIHdlaWdodHA9MCBrZXlpbnQ9MjUwIGtleWludF9taW49MSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9va2FoZWFkPTYwIHJjPWNyZiBtYnRyZWU9MSBjcmY9NTEuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAAAtliIIC3kxQABCnwAEYIAcBGCAHARggBwEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGaHAV9QAEYIAcBGCAHARggBwEYIAcBGCAHARggBwEYIAcBGCAH' });
vid.setAttribute('playsinline', ''); vid.onpause = () => wb.classList.contains('on') && document.visibilityState === 'visible' && vid.play().catch(() => {}); // iOS pauses it on its own sometimes
vid.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none'; document.body.append(vid);
let lock = null;
const wakeOn = () => (navigator.wakeLock ? navigator.wakeLock.request('screen').then(l => (lock = l)) : Promise.reject()).catch(() => vid.play()).then(() => { wb.classList.add('on'); wb.textContent = '☀ Awake'; localStorage.wake = 1; }).catch(() => { wb.textContent = '☀ Tap again'; });
const wakeOff = () => { lock?.release(); lock = null; vid.pause(); wb.classList.remove('on'); wb.textContent = '☀ Stay awake'; localStorage.wake = ''; };
wb.onclick = () => wb.classList.contains('on') ? wakeOff() : wakeOn();
// Was on last time: turn back on with the first tap, and again when the page comes back to the front.
if (localStorage.wake) document.addEventListener('click', () => wb.classList.contains('on') || wakeOn(), { once: true });
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wb.classList.contains('on') && wakeOn());
// Customize (remembered on this phone): look, and which parts show. localStorage.hide = hidden part names.
const html = document.documentElement, SIZES = [1, 1.15, 1.3], cd = document.getElementById('cd'), hidden = () => (localStorage.hide || '').split(' ').filter(Boolean);
html.classList.toggle('edge', location.search.includes('edge=1')); // Xeneon Edge link from the PC app
const look = () => { html.classList.toggle('oled', !!localStorage.oled); document.body.style.zoom = SIZES[+localStorage.size || 0]; html.classList.toggle('big2', +localStorage.size > 0);
  document.body.className = document.body.className.replace(/\bh-\S+/g, '').trim(); hidden().forEach(h => document.body.classList.add('h-' + h));
  cd.querySelectorAll('[data-h]').forEach(i => (i.checked = !hidden().includes(i.dataset.h)));
  cd.querySelector('[data-o=oled]').checked = !!localStorage.oled; cd.querySelector('[data-o=big]').checked = +localStorage.size === 1; cd.querySelector('[data-o=big2x]').checked = +localStorage.size === 2; };
cd.onchange = e => { const i = e.target;
  if (i.dataset.h) localStorage.hide = (i.checked ? hidden().filter(h => h !== i.dataset.h) : [...hidden(), i.dataset.h]).join(' ');
  else if (i.dataset.o === 'oled') localStorage.oled = i.checked ? 1 : '';
  else localStorage.size = i.checked ? (i.dataset.o === 'big' ? 1 : 2) : 0;
  look(); if (i.dataset.h === 'music' && i.checked === false && localStorage.tab === 'music') tab('live'); };
document.getElementById('cfg').onclick = () => cd.showModal();
// Look set in the PC app: applied when it changes there, so the phone needs no taps.
const pcLook = l => { if (!l || l === localStorage.pcLook) return; localStorage.pcLook = l; const L = JSON.parse(l);
  localStorage.oled = L.oled ? 1 : ''; localStorage.size = L.size || 0; localStorage.hide = (L.hide || []).join(' '); look(); tab(L.tab || 'live'); };
// Round/bomb countdowns carry the PC's end time; X-Now gives the PC clock so a phone clock that is off doesn't matter.
let skew = 0; setInterval(() => document.querySelectorAll('[data-end]').forEach(e => { const t = Math.max(0, Math.ceil((e.dataset.end - Date.now() - skew) / 1000)); e.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }), 250);
// Tabs: Live / Music / Last match, remembered on this phone.
const tabs = document.querySelector('.ph-tabs'), tab = t => { document.body.classList.remove('t-live', 't-shop', 't-stats', 't-music', 't-last'); document.body.classList.add('t-' + t); tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); localStorage.tab = t; };
tabs.onclick = e => e.target.dataset.t && tab(e.target.dataset.t); tab(localStorage.tab || 'live'); look();
const k = new URLSearchParams(location.search).get('k'), v = document.getElementById('v'), st = document.getElementById('st');
const wait = '<div class="ph-wait"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg><b>Waiting for a match</b><div>Start CS2, Valorant or Deadlock. This page updates by itself.</div></div>';
let last = null, okAt = 0;
const tick = () => fetch('/live?k=' + encodeURIComponent(k) + (location.search.includes('pv=1') ? '&pv=1' : '')).then(r => { if (!r.ok) throw 0; skew = +r.headers.get('X-Now') - Date.now() || 0; return r.text(); })
  .then(h => { okAt = Date.now(); document.body.classList.remove('off'); st.textContent = 'Connected'; if (h !== last) { v.innerHTML = last = h; pcLook(v.querySelector('#pl')?.dataset.l); const lv = v.querySelector('.ph-live'); if (lv && !lv.querySelector('.live-card')) lv.insertAdjacentHTML('afterbegin', wait); else if (!lv && !h) v.innerHTML = wait; } })
  .catch(() => { document.body.classList.add('off'); const s = (Date.now() - okAt) / 1000; st.textContent = 'PC not reachable' + (okAt ? ' · data from ' + (s < 60 ? Math.round(s) + 's' : Math.round(s / 60) + 'm') + ' ago' : ''); });
// Music player: polls the PC, runs the progress bar locally between polls.
const $m = id => document.getElementById(id), mp = $m('mp'), fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
let m = null, mAt = 0, art = '';
const draw = () => { if (!m) return; const p = Math.min(m.dur, m.pos + (m.playing ? (Date.now() - mAt) / 1000 : 0));
  $m('mpb').style.width = (m.dur ? p / m.dur * 100 : 0) + '%'; $m('mpp').textContent = fmt(p); $m('mpd').textContent = fmt(m.dur);
  $m('mpi').setAttribute('d', m.playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); };
const music = () => fetch('/media?k=' + encodeURIComponent(k)).then(r => r.json()).then(d => {
  m = d && d.title ? d : null; mAt = Date.now(); mp.classList.toggle('none', !m);
  $m('mpt').textContent = m ? m.title : 'Nothing playing'; $m('mpr').textContent = m ? [m.artist, m.album].filter(Boolean).join(' · ') : 'Play something on the PC'; $m('mpx').textContent = m?.app || 'Music';
  const a = m ? '/art?k=' + encodeURIComponent(k) + '&t=' + encodeURIComponent(m.title + m.artist) : '';
  if (a !== art) { art = a; $m('mpa').src = a || NOART; mp.firstChild.style.backgroundImage = a ? 'url("' + a + '")' : ''; }
  if (!m) $m('mpi').setAttribute('d', 'M7 4v16l13-8z'); draw(); }).catch(() => {});
mp.onclick = e => { const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'toggle' && m) { m.pos += m.playing ? (Date.now() - mAt) / 1000 : 0; mAt = Date.now(); m.playing = !m.playing; draw(); }
  fetch('/act?a=' + b.dataset.a + '&k=' + encodeURIComponent(k), { method: 'POST' }).then(r => r.text()).then(t => { if (t !== 'ok') $m('mpr').textContent = t; setTimeout(music, 500); }); };
const NOART = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; $m('mpa').onerror = function () { this.src = NOART; }; // no cover: empty tile, not a broken image
tick(); music(); setInterval(tick, 2000); setInterval(music, 2000); setInterval(draw, 500);
</script></body></html>"##;

// Wrong or missing key: say what to do instead of a bare "forbidden".
const OLD: &str = r#"<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>All Tracker</title><body style="font:16px system-ui;background:#000;color:#fff;padding:40px 24px;text-align:center"><h2>Old link</h2><p style="color:#999">This link is from an older All Tracker version. On the PC open All Tracker, Tools, Phone view and scan the QR code again. If you added this page to your home screen, remove it and add the new one. The new link keeps working after restarts.</p>"#;

/// The link as an SVG QR code (dark modules on white, with the quiet zone scanners need).
pub fn qr_svg(text: &str) -> String {
    let Ok(q) = qrcodegen::QrCode::encode_text(text, qrcodegen::QrCodeEcc::Medium) else { return String::new() };
    let n = q.size();
    let d: String = (0..n).flat_map(|y| (0..n).map(move |x| (x, y))).filter(|&(x, y)| q.get_module(x, y)).map(|(x, y)| format!("M{} {}h1v1h-1z", x + 4, y + 4)).collect();
    format!(r##"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {0} {0}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="{d}" fill="#000"/></svg>"##, n + 8)
}

/// This PC's address on the home network (route lookup only, nothing is sent).
fn lan_ip() -> Option<String> {
    let s = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("192.168.0.1:80").ok()?;
    Some(s.local_addr().ok()?.ip().to_string())
}

/// Random once, then kept in %LOCALAPPDATA%\AllTracker\phone-key so a saved link or home-screen icon keeps working.
fn key() -> String {
    let mut k = KEY.lock().unwrap();
    if k.is_empty() {
        let f = std::env::var_os("LOCALAPPDATA").map(|d| std::path::Path::new(&d).join(r"AllTracker\phone-key"));
        *k = f.as_ref().and_then(|f| std::fs::read_to_string(f).ok()).filter(|s| s.len() == 16 && s.bytes().all(|b| b.is_ascii_hexdigit())).unwrap_or_else(|| {
            use std::hash::{BuildHasher, RandomState};
            let n = format!("{:016x}", RandomState::new().hash_one(3));
            if let Some(f) = &f { let _ = std::fs::create_dir_all(f.parent().unwrap()); let _ = std::fs::write(f, &n); }
            n
        });
    }
    k.clone()
}

/// Body: {"on": bool, "html": "..."}. Starts or stops the phone server and returns the link to open.
pub fn set(body: &str) -> Result<Value, &'static str> {
    let v: Value = serde_json::from_str(body).map_err(|_| "bad request")?;
    let mut srv = SRV.lock().unwrap();
    if v["on"] != true {
        if let Some(s) = srv.take() { s.unblock(); }
        HTML.lock().unwrap().clear();
        return Ok(json!({ "on": false }));
    }
    if let Some(h) = v["html"].as_str() { *HTML.lock().unwrap() = h.into(); }
    if srv.is_none() {
        let s = Arc::new(Server::http(("0.0.0.0", PORT)).map_err(|_| "Port 3418 is in use")?);
        let (s2, k) = (s.clone(), key());
        std::thread::spawn(move || serve(&s2, &k));
        *srv = Some(s);
    }
    let url = format!("http://{}:{PORT}/?k={}", lan_ip().unwrap_or("<this PC's IP>".into()), key());
    let seen = SEEN.lock().unwrap().map(|t| t.elapsed().as_secs());
    // QR only when the settings page shows it: the page posts every 2s.
    Ok(json!({ "on": true, "qr": if v["qr"] == true { qr_svg(&url) } else { String::new() }, "url": url, "seen": seen }))
}

fn serve(s: &Server, k: &str) {
    for req in s.incoming_requests() {
        let url = req.url().to_string();
        let (path, q) = url.split_once('?').unwrap_or((&url, ""));
        let ok = q.split('&').any(|p| p == format!("k={k}"));
        let (body, ty, code) = match (ok, path) {
            (true, "/") => (PAGE.replace("KEY", k), "text/html", 200),
            (true, "/live") => { if !q.contains("pv=1") { *SEEN.lock().unwrap() = Some(std::time::Instant::now()); } // pv=1: the PC app's preview or a Xeneon Edge, not a phone
                (HTML.lock().unwrap().clone(), "text/html", 200) }
            (true, "/media") => (crate::media::now().to_string(), "application/json", 200),
            (true, "/art") => {
                let r = match crate::media::art() {
                    Some((b, ty)) => Response::from_data(b).with_header(Header::from_bytes("Content-Type", ty).unwrap()),
                    None => Response::from_data(vec![]).with_status_code(404),
                };
                let _ = req.respond(r);
                continue;
            }
            // Phone remote: music controls only. POST so a link preview can't fire it.
            (true, "/act") if *req.method() == tiny_http::Method::Post => {
                let r = match q.split('&').find_map(|p| p.strip_prefix("a=")) {
                    Some(a @ ("prev" | "toggle" | "next")) => crate::media::act(a),
                    _ => Err("unknown action"),
                };
                (r.map_or_else(String::from, |_| "ok".into()), "text/plain", 200)
            }
            (true, "/style.css") => (crate::file("/style.css").unwrap_or("").into(), "text/css", 200),
            (false, "/") => (OLD.into(), "text/html", 403),
            _ => ("forbidden".into(), "text/plain", 403),
        };
        let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis());
        let _ = req.respond(Response::from_string(body).with_status_code(code).with_header(Header::from_bytes("Content-Type", format!("{ty}; charset=utf-8")).unwrap()).with_header(Header::from_bytes("X-Now", now.to_string()).unwrap()));
    }
}

#[test]
fn page_has_key_slot() {
    assert!(PAGE.contains("style.css?k=KEY"));
    // Every tab needs its button and its show/hide rule.
    for t in ["live", "shop", "stats", "music", "last"] { assert!(PAGE.contains(&format!("data-t=\"{t}\"")) && PAGE.contains(&format!("body:not(.t-{t})"))); }
    let svg = qr_svg("http://192.168.1.2:3418/?k=0123456789abcdef");
    assert!(svg.starts_with("<svg") && svg.contains("h1v1h-1z"));
}
