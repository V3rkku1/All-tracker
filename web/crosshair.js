import { PROS, PRO_SRC } from './pros.js';
// Crosshair studio: CS2 + Valorant editor, live pixel preview, code import/export, local library.
// CS2 codes via vendored csgo-sharecode (MIT, AkiVer). Valorant codes: semicolon key/value profile format, primary section edited, other sections kept.
import { decodeCrosshairShareCode, encodeCrosshair, crosshairToConVars } from './vendor/csgo-sharecode/index.js';
import { $, esc, icon, ib, toast, copy } from './app.js';

const LIB = 'atXhLib';
const lib = () => JSON.parse(localStorage.getItem(LIB) || '[]');
const saveLib = l => localStorage.setItem(LIB, JSON.stringify(l));

// ---------- CS2 (cs2-v1: sizes are pixels at screenHeight)
const CS_STYLES = ['Dynamic cross', 'Dynamic circle', 'Dynamic cross (legacy)', 'Static circle', 'Static cross', 'Static cross (shot feedback)', 'Dot only', 'Dynamic quad', 'Static square', 'Static quad'];
const CS_DEF = { format: 'cs2-v1', style: 4, followRecoil: false, centerDotEnabled: false, tStyleEnabled: false, outlineMode: 1, red: 0, green: 255, blue: 0, alpha: 255,
  outlineRed: 0, outlineGreen: 0, outlineBlue: 0, outlineAlpha: 255, gap: 3, length: 9, thickness: 2, dynamicSpreadLimit: 181, splitDistance: 3, innerSplitAlpha: 1,
  outerSplitAlpha: 0.5, splitSizeRatio: 0.3, screenHeight: 1080, scopeDotScale: 1, scopeDotUseCrosshairColor: false };
const CS_PRESET = [[255, 0, 0], [0, 255, 0], [255, 255, 0], [0, 0, 255], [0, 255, 255]];

// Old CSGO-xxxxx codes can't be imported by CS2 any more; convert them to the current format.
function toV1(x) {
  if (x.format === 'cs2-v1') return { ...x };
  if (x.format === 'legacy-v1') {
    // shortcut: CS:GO units -> pixels at 1080p via the old 480-line scale (x2.25); approximate, as CS2 itself re-tunes these.
    const s = 2.25, rgb = x.color < 5 ? CS_PRESET[x.color] : [x.red, x.green, x.blue];
    return { ...CS_DEF, style: x.style === 4 ? 4 : x.style === 5 ? 2 : x.style === 1 ? 4 : 0, followRecoil: x.followRecoil, centerDotEnabled: x.centerDotEnabled, tStyleEnabled: x.tStyleEnabled,
      outlineMode: x.outlineEnabled ? 1 : 0, red: rgb[0], green: rgb[1], blue: rgb[2], alpha: x.alphaEnabled ? x.alpha : 255,
      gap: Math.round((x.gap + 4) * s), length: Math.round(x.length * s), thickness: Math.max(1, Math.round(x.thickness * s)), splitDistance: x.splitDistance,
      innerSplitAlpha: x.innerSplitAlpha, outerSplitAlpha: Math.max(0.3, x.outerSplitAlpha), splitSizeRatio: x.splitSizeRatio, screenHeight: 1080 };
  }
  return { ...CS_DEF, ...x, format: 'cs2-v1', outlineMode: x.outlineMode ?? (x.outlineEnabled ? 1 : 0) };
}

// ---------- Valorant (pixels at 1080p)
const VAL_DEF = { c: 0, u: 'ffffff', h: 1, t: 1, o: 0.5, d: 0, z: 2, a: 1, '0b': 1, '0t': 2, '0l': 6, '0g': 0, '0v': 6, '0o': 3, '0a': 0.8, '1b': 1, '1t': 2, '1l': 2, '1g': 0, '1v': 2, '1o': 10, '1a': 0.35 };
const VAL_COLORS = [['White', 'ffffff'], ['Green', '00ff00'], ['Yellow green', '7fff00'], ['Green yellow', 'dfff00'], ['Yellow', 'ffff00'], ['Cyan', '00ffff'], ['Pink', 'ff00ff'], ['Red', 'ff0000'], ['Custom', null]];
const VAL_ORDER = Object.keys(VAL_DEF);

export function parseVal(code) {
  const tok = code.trim().split(';').map(s => s.trim());
  if (!/^\d+$/.test(tok[0])) throw new Error('Valorant codes start with a number, like 0;P;c;5;…');
  const st = { ...VAL_DEF, head: [], extra: [], tail: [] };
  let sec = 'G';
  for (let i = 1; i < tok.length;) {
    const k = tok[i];
    if (k === 'P' || k === 'A' || k === 'S') { sec = k; if (k !== 'P') st.tail.push(k); i++; continue; }
    if (!k) { i++; continue; }
    const v = tok[i + 1] ?? '';
    if (sec === 'G') st.head.push(k, v);
    else if (sec !== 'P') st.tail.push(k, v);
    else if (k === 'u') st.u = v.slice(0, 6).toLowerCase();
    else if (k in VAL_DEF) st[k] = +v;
    else st.extra.push(k, v);
    i += 2;
  }
  if (!tok.includes('P') && tok.length > 1 && !st.head.length) throw new Error('No primary crosshair in this code');
  if (st['0g'] !== 1) st['0v'] = st['0l'];
  if (st['1g'] !== 1) st['1v'] = st['1l'];
  return st;
}
export function encodeVal(st) {
  const num = v => String(+(+v).toFixed(3));
  const p = [];
  for (const k of VAL_ORDER) {
    if (k === 'u') { if (st.c === 8) p.push('u', st.u.toUpperCase() + 'FF'); continue; }
    if ((k === '0v' && st['0g'] !== 1) || (k === '1v' && st['1g'] !== 1)) continue;
    if (+st[k] !== VAL_DEF[k]) p.push(k, num(st[k]));
  }
  if (!p.length) p.push('c', '0');
  return ['0', ...st.head, 'P', ...p, ...st.extra, ...st.tail].join(';');
}

// ---------- drawing
const BGS = { dust: ['#9fbfd9', '#c8a46a'], dark: ['#1b1e23', '#2a2e35'], bright: ['#e9ecef', '#d4d8dc'], green: ['#6f8f5a', '#3f5531'] };
const rgba = (hex, a) => { const n = parseInt(hex, 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const hex = (r, g, b) => [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');

function drawScene(c, bg, zoom) {
  const x = c.getContext('2d'), W = c.width, H = c.height, [sky, ground] = BGS[bg];
  x.imageSmoothingEnabled = false;
  x.fillStyle = sky; x.fillRect(0, 0, W, H * 0.55);
  x.fillStyle = ground; x.fillRect(0, H * 0.55, W, H);
  x.fillStyle = 'rgba(0,0,0,.08)';
  for (let i = 0; i < W; i += 48 * zoom) x.fillRect(i, H * 0.55, 1, H); // wall seams for contrast checks
  return x;
}
// Draws in "screen pixels at 1080p" then scales by zoom; every rect is snapped so thin lines stay crisp.
function drawCross(c, game, st, bg = 'dust', zoom = 2) {
  const x = drawScene(c, bg, zoom), cx = Math.floor(c.width / 2), cy = Math.floor(c.height / 2);
  const R = (px, py, w, h, col) => { x.fillStyle = col; x.fillRect(cx + Math.round(px * zoom), cy + Math.round(py * zoom), Math.max(1, Math.round(w * zoom)), Math.max(1, Math.round(h * zoom))); };
  const box = (px, py, w, h, col, ow, ocol) => { if (ow) R(px - ow, py - ow, w + 2 * ow, h + 2 * ow, ocol); R(px, py, w, h, col); };
  const arms = (off, len, th, vlen, col, ow, ocol, skipTop) => {
    if (len <= 0 || th <= 0) return;
    const h = th / 2;
    box(off, -h, len, th, col, ow, ocol); box(-off - len, -h, len, th, col, ow, ocol);
    box(-h, off, th, vlen, col, ow, ocol); if (!skipTop) box(-h, -off - vlen, th, vlen, col, ow, ocol);
  };
  if (game === 'cs2') {
    const k = 1080 / (st.screenHeight || 1080), L = st.length * k, T = Math.max(1, st.thickness * k), G = st.gap * k;
    const col = rgba(hex(st.red, st.green, st.blue), st.alpha / 255), ow = st.outlineMode ? 1 : 0, ocol = rgba(hex(st.outlineRed, st.outlineGreen, st.outlineBlue), (st.outlineAlpha / 255) * (st.outlineMode === 2 ? 0.5 : 1));
    const off = T / 2 + G, ring = (r, w) => { x.lineWidth = w * zoom; x.beginPath(); x.arc(cx, cy, r * zoom, 0, 7); x.stroke(); };
    if ([0, 2, 4, 5].includes(st.style)) arms(off, L, T, L, col, ow, ocol, st.tStyleEnabled);
    else if (st.style === 1 || st.style === 3) { const r = Math.max(T, G + L / 2); if (ow) { x.strokeStyle = ocol; ring(r, T + 2); } x.strokeStyle = col; ring(r, T); }
    else if (st.style === 8 || [7, 9].includes(st.style)) {
      const s = off + L / 2, q = [7, 9].includes(st.style) ? L / 2 : s * 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { box(sx > 0 ? s - q : -s, sy * s - T / 2, q, T, col, ow, ocol); box(sx * s - T / 2, sy > 0 ? s - q : -s, T, q, col, ow, ocol); }
    }
    if (st.centerDotEnabled || st.style === 6) box(-T / 2, -T / 2, T, T, col, ow, ocol);
  } else {
    const col = rgba(st.c === 8 ? st.u : VAL_COLORS[st.c][1], 1), ow = st.h ? st.t : 0, oc = `rgba(0,0,0,${st.o})`;
    x.globalAlpha = 1;
    const layer = (show, a, l, v, t, o) => { if (!show) return; x.globalAlpha = a; arms(o, l, t, v, col, ow, oc); x.globalAlpha = 1; };
    layer(st['1b'], st['1a'], st['1l'], st['1v'], st['1t'], st['1o']);
    layer(st['0b'], st['0a'], st['0l'], st['0v'], st['0t'], st['0o']);
    if (st.d) { x.globalAlpha = st.a; box(-st.z / 2, -st.z / 2, st.z, st.z, col, ow, oc); x.globalAlpha = 1; }
  }
}
function fit(...cs) { const rs = cs.map(c => c.getBoundingClientRect()), d = devicePixelRatio || 1; cs.forEach((c, i) => { c.width = Math.round(rs[i].width * d); c.height = Math.round(rs[i].height * d); }); } // all reads, then all writes: one layout, not one per canvas

// ---------- controls
const rng = (k, label, min, max, step = 1) => `<div class="ctrl"><label for="x-${k}">${label}</label><input type="range" id="x-${k}" data-k="${k}" min="${min}" max="${max}" step="${step}"><input class="in num" data-k="${k}" type="number" step="${step}"></div>`;
const chk = (k, label) => `<div class="ctrl chk"><label for="x-${k}">${label}</label><input type="checkbox" class="switch" id="x-${k}" data-k="${k}"></div>`;
const pick = (k, label, opts) => `<div class="ctrl chk"><label>${label}</label><select class="in" data-k="${k}">${opts.map((o, i) => `<option value="${i}">${esc(o)}</option>`).join('')}</select></div>`;
const col = (k, label) => `<div class="ctrl chk"><label>${label}</label><input type="color" data-k="${k}"></div>`;
const CTRL = {
  cs2: () => `<div class="ctrl-h">Shape</div>${pick('style', 'Style', CS_STYLES)}${rng('length', 'Length', 0, 60)}${rng('thickness', 'Thickness', 0, 20)}${rng('gap', 'Gap', -20, 30)}
    ${chk('centerDotEnabled', 'Center dot')}${chk('tStyleEnabled', 'T style')}${chk('followRecoil', 'Follow recoil')}
    <div class="ctrl-h">Color</div>${col('rgb', 'Color')}${rng('alpha', 'Alpha', 0, 255)}
    <div class="ctrl-h">Outline</div>${pick('outlineMode', 'Outline', ['None', 'Full', 'Half'])}${col('orgb', 'Color')}${rng('outlineAlpha', 'Alpha', 0, 255)}
    <div class="ctrl-h">Dynamic styles</div>${rng('dynamicSpreadLimit', 'Spread limit', 0, 255)}${rng('splitDistance', 'Split distance', 0, 127)}${rng('innerSplitAlpha', 'Inner alpha', 0, 1, 0.01)}${rng('outerSplitAlpha', 'Outer alpha', 0.3, 1, 0.01)}${rng('splitSizeRatio', 'Split ratio', 0, 1, 0.01)}
    <div class="ctrl-h">Scaling</div>${rng('screenHeight', 'Made for height', 480, 2160, 1)}`,
  valorant: () => `<div class="ctrl-h">Color</div>${pick('c', 'Color', VAL_COLORS.map(c => c[0]))}${col('u', 'Custom')}
    <div class="ctrl-h">Outlines</div>${chk('h', 'Show')}${rng('o', 'Opacity', 0, 1, 0.01)}${rng('t', 'Thickness', 1, 6)}
    <div class="ctrl-h">Center dot</div>${chk('d', 'Show')}${rng('a', 'Opacity', 0, 1, 0.01)}${rng('z', 'Thickness', 1, 6)}
    <div class="ctrl-h">Inner lines</div>${chk('0b', 'Show')}${rng('0a', 'Opacity', 0, 1, 0.01)}${rng('0l', 'Length', 0, 20)}${chk('0g', 'Own vertical')}${rng('0v', 'Vertical', 0, 20)}${rng('0t', 'Thickness', 0, 10)}${rng('0o', 'Offset', 0, 20)}
    <div class="ctrl-h">Outer lines</div>${chk('1b', 'Show')}${rng('1a', 'Opacity', 0, 1, 0.01)}${rng('1l', 'Length', 0, 10)}${chk('1g', 'Own vertical')}${rng('1v', 'Vertical', 0, 10)}${rng('1t', 'Thickness', 0, 10)}${rng('1o', 'Offset', 0, 40)}`,
};

export function crosshairTool() {
  const saved = JSON.parse(localStorage.getItem('atXhCur') || 'null');
  let game = saved?.game || 'cs2', bg = saved?.bg || 'dust', zoom = saved?.zoom || 2;
  const states = { cs2: { ...CS_DEF, ...(saved?.cs2 || {}) }, valorant: { ...VAL_DEF, head: [], extra: [], tail: [], ...(saved?.valorant || {}) } };
  const code = () => (game === 'cs2' ? encodeCrosshair(states.cs2) : encodeVal(states.valorant));
  const persist = () => localStorage.setItem('atXhCur', JSON.stringify({ game, bg, zoom, cs2: states.cs2, valorant: states.valorant }));

  const html = `<div class="xh">
      <div><div class="xh-prev"><canvas id="xc"></canvas><div class="ctl">
        <div class="seg" id="xbg">${Object.keys(BGS).map(b => `<button data-b="${b}">${b}</button>`).join('')}</div>
        <div class="seg" id="xz">${[1, 2, 4, 8].map(z => `<button data-z="${z}">${z}x</button>`).join('')}</div></div></div>
        <div class="row-flex" style="margin-top:10px"><div class="code grow mono" id="xcode"></div>
          <button class="btn pri" id="xcopy">${icon('copy')} Copy code</button><button class="btn" id="xcvars" title="Console commands (CS2)">${icon('terminal')} Commands</button><button class="btn" id="xsave">${icon('save')} Save</button></div>
        <div class="row-flex" style="margin-top:10px"><input class="in grow" id="ximp" placeholder="Paste a crosshair code to import (CS2 CS… / CSGO-… or Valorant 0;P;…)"><button class="btn" id="ximpb">${icon('upload')} Import</button></div>
        <div class="hint" id="xnote" style="margin-top:8px"></div></div>
      <div class="panel pad"><div class="seg" id="xg" style="margin-bottom:6px"><button data-g="cs2">CS2</button><button data-g="valorant">Valorant</button></div><div class="ctrls" id="xctrl"></div></div></div>
    <div class="sec"><span class="label">Library</span><span class="dim mono" style="font-size:11px">click to load · saved on this device · export in settings</span></div>
    <div class="lib" id="xlib"></div>
    <div class="sec"><span class="label">Pro crosshairs</span><a class="dim" id="xprosrc" target="_blank" rel="noopener" style="font-size:12px"></a></div>
    <div class="lib" id="xpro"></div>`;

  function syncControls() {
    const st = states[game];
    $('#xctrl').querySelectorAll('[data-k]').forEach(el => {
      const k = el.dataset.k;
      const v = k === 'rgb' ? '#' + hex(st.red, st.green, st.blue) : k === 'orgb' ? '#' + hex(st.outlineRed, st.outlineGreen, st.outlineBlue) : k === 'u' ? '#' + st.u : st[k];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = typeof v === 'boolean' ? +v : v;
    });
  }
  function paint() {
    const c = $('#xc'); if (!c) return;
    drawCross(c, game, states[game], bg, zoom); // zoom = device pixels per 1080p pixel
    try { $('#xcode').textContent = code(); } catch (e) { $('#xcode').textContent = 'Invalid: ' + e.message; }
    $('#xcvars').hidden = game !== 'cs2';
    $('#xnote').textContent = game === 'cs2' && ![0, 2, 4, 5, 6].includes(states.cs2.style) ? 'Preview of circle, quad and square styles is approximate.' : 'Preview is pixel-accurate at 1080p for zoom 1x.';
    persist();
  }
  function setGame(g) {
    game = g;
    $('#xg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.g === g));
    $('#xctrl').innerHTML = CTRL[g]();
    syncControls(); paint(); if ($('#xpro')) proPaint();
  }
  function libPaint() {
    const l = lib();
    $('#xlib').innerHTML = l.length ? l.map(x => `<div class="lib-i" data-id="${x.id}"><canvas></canvas><div class="b"><span title="${esc(x.name)}">${esc(x.name)}</span><span class="row-flex" style="gap:4px;flex-wrap:nowrap"><span class="tag">${x.game === 'cs2' ? 'CS2' : 'VAL'}</span>${ib('copy', 'xl-copy', 'Copy code')}${ib('edit', 'xl-rename', 'Rename')}<button class="ib danger" data-act="xl-del" title="Delete" aria-label="Delete">${icon('trash')}</button></span></div></div>`).join('')
      : '<div class="panel empty" style="grid-column:1/-1">No saved crosshairs yet. Make one or import a code, then Save.</div>';
    const els = [...$('#xlib').querySelectorAll('.lib-i')]; fit(...els.map(el => el.querySelector('canvas')));
    els.forEach(el => {
      const x = l.find(i => i.id === el.dataset.id), c = el.querySelector('canvas');
      try { drawCross(c, x.game, x.game === 'cs2' ? toV1(decodeCrosshairShareCode(x.code)) : parseVal(x.code), 'dark', 2); } catch { /* bad code: blank preview */ }
    });
  }
  function proPaint() {
    const l = PROS.filter(p => p[0] === game);
    $('#xprosrc').textContent = 'Source: ' + PRO_SRC[game][0]; $('#xprosrc').href = PRO_SRC[game][1];
    $('#xpro').innerHTML = l.map(([, n, t, c]) => `<div class="lib-i" data-code="${esc(c)}" data-name="${esc(n)}"><canvas></canvas><div class="b"><span title="${esc(n)}">${esc(n)}${t ? ` <span class="dim">${esc(t)}</span>` : ''}</span><span class="row-flex" style="gap:4px;flex-wrap:nowrap">${ib('copy', 'xp-copy', 'Copy code')}${ib('save', 'xp-save', 'Save to library')}</span></div></div>`).join('');
    const els = [...$('#xpro').querySelectorAll('.lib-i')]; fit(...els.map(el => el.querySelector('canvas')));
    els.forEach(el => {
      const c = el.querySelector('canvas');
      try { drawCross(c, game, game === 'cs2' ? toV1(decodeCrosshairShareCode(el.dataset.code)) : parseVal(el.dataset.code), 'dark', 2); } catch { /* bad code: blank preview */ }
    });
  }
  function importCode(raw, name) {
    const s = raw.trim().replace(/\s+/g, '');
    if (/^\d+;/.test(raw.trim())) { states.valorant = parseVal(raw); setGame('valorant'); return 'valorant'; }
    const x = decodeCrosshairShareCode(s);
    states.cs2 = toV1(x); setGame('cs2');
    if (x.format !== 'cs2-v1') toast(`Converted old ${x.format} code to the current CS2 format${x.format === 'legacy-v1' ? ' (sizes approximate)' : ''}`);
    return 'cs2';
  }
  return { html, mount() {
    const c = $('#xc'); fit(c);
    $('#xbg').querySelector(`[data-b="${bg}"]`).classList.add('on');
    $('#xz').querySelector(`[data-z="${zoom}"]`).classList.add('on');
    setGame(game); libPaint();
    new ResizeObserver(() => { fit(c); paint(); }).observe(c);
    $('#xg').onclick = e => e.target.dataset.g && setGame(e.target.dataset.g);
    $('#xbg').onclick = e => { if (!e.target.dataset.b) return; bg = e.target.dataset.b; $('#xbg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); paint(); };
    $('#xz').onclick = e => { if (!e.target.dataset.z) return; zoom = +e.target.dataset.z; $('#xz').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.target)); paint(); };
    $('#xctrl').oninput = e => {
      const k = e.target.dataset.k; if (!k) return;
      const st = states[game], v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (k === 'rgb' || k === 'orgb') { const n = parseInt(v.slice(1), 16), p = k === 'rgb' ? '' : 'outline'; st[p ? 'outlineRed' : 'red'] = n >> 16; st[p ? 'outlineGreen' : 'green'] = (n >> 8) & 255; st[p ? 'outlineBlue' : 'blue'] = n & 255; }
      else if (k === 'u') { st.u = v.slice(1); st.c = 8; }
      else if (typeof CS_DEF[k] === 'boolean' && game === 'cs2') st[k] = !!v;
      else if (e.target.type === 'checkbox') st[k] = v ? 1 : 0;
      else st[k] = +v;
      if (game === 'valorant' && k === '0l' && st['0g'] !== 1) st['0v'] = st['0l'];
      if (game === 'valorant' && k === '1l' && st['1g'] !== 1) st['1v'] = st['1l'];
      syncControls(); paint();
    };
    $('#xcopy').onclick = () => copy(code(), game === 'cs2' ? 'Copied. CS2: Settings > Game > Crosshair > Share or import.' : 'Copied. Valorant: Settings > Crosshair > Import profile code.');
    $('#xcvars').onclick = () => copy(crosshairToConVars(states.cs2).trim().replace(/\n/g, '; '), 'Console commands copied. Paste into the CS2 console.');
    $('#xsave').onclick = () => {
      const name = prompt('Name this crosshair', game === 'cs2' ? 'CS2 crosshair' : 'Valorant crosshair');
      if (!name) return;
      saveLib([{ id: Date.now().toString(36), name: name.slice(0, 40), game, code: code(), t: Date.now() }, ...lib()]); libPaint(); toast('Saved to library');
    };
    const doImport = () => { try { importCode($('#ximp').value); $('#ximp').value = ''; toast('Imported'); } catch (e) { toast('Could not read that code: ' + e.message, { bad: true }); } };
    $('#ximpb').onclick = doImport;
    $('#ximp').onkeydown = e => e.key === 'Enter' && doImport();
    $('#xpro').onclick = e => {
      const card = e.target.closest('.lib-i'); if (!card) return;
      const act = e.target.closest('[data-act]')?.dataset.act, { code: c, name: n } = card.dataset;
      e.stopPropagation();
      if (act === 'xp-copy') return copy(c, `${n}'s crosshair copied`);
      if (act === 'xp-save') { saveLib([{ id: Date.now().toString(36), name: n, game, code: c, t: Date.now() }, ...lib()]); libPaint(); return toast(`Saved ${n} to library`); }
      try { importCode(c); toast(`Loaded ${n}'s crosshair`); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (err) { toast(err.message, { bad: true }); }
    };
    $('#xlib').onclick = e => {
      const card = e.target.closest('.lib-i'); if (!card) return;
      const l = lib(), x = l.find(i => i.id === card.dataset.id), act = e.target.closest('[data-act]')?.dataset.act;
      e.stopPropagation();
      if (act === 'xl-copy') return copy(x.code, 'Crosshair code copied');
      if (act === 'xl-del') { if (confirm(`Delete "${x.name}"?`)) { saveLib(l.filter(i => i !== x)); libPaint(); } return; }
      if (act === 'xl-rename') { const n = prompt('Rename', x.name); if (n) { x.name = n.slice(0, 40); saveLib(l); libPaint(); } return; }
      try { importCode(x.code); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (err) { toast(err.message, { bad: true }); }
    };
  } };
}
