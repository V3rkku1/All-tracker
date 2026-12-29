// PC app <-> website link. The key lives only in the PC app and in the phone's link (after #, which browsers never send), so the
// server moves and stores bytes it can't read. skipped: accounts, CRDT/two-way merge, libraries (WebCrypto, WebSocket and gzip are built in).
export const SNAP = 1, LIVE = 2, MAX = 1.9e6; // Durable Object values hold 2 MB
const te = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha = b => crypto.subtle.digest('SHA-256', b), pipe = (b, t) => new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer();
export const newKey = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export const hash = async s => hex(await sha(te.encode(s)));
// The room name and the cipher key both come from the one random key; neither tells the other.
export async function keys(k) {
  const raw = un64(k), d = s => sha(new Uint8Array([...te.encode(s), ...raw]));
  return { room: hex(await d('room:')), aes: await crypto.subtle.importKey('raw', await d('aes:'), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
// Frame: type (1) · version (8) · iv (12) · AES-GCM of gzipped JSON. Type and version are authenticated too.
export async function pack(aes, type, ver, obj) {
  const f = new Uint8Array(21); f[0] = type; new DataView(f.buffer).setFloat64(1, ver); crypto.getRandomValues(f.subarray(9));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: f.slice(9), additionalData: f.slice(0, 9) }, aes, await pipe(te.encode(JSON.stringify(obj)), new CompressionStream('gzip')));
  const out = new Uint8Array(21 + ct.byteLength); out.set(f); out.set(new Uint8Array(ct), 21); return out;
}
export async function unpack(aes, buf) {
  const f = new Uint8Array(buf), pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: f.slice(9, 21), additionalData: f.slice(0, 9) }, aes, f.slice(21));
  return { type: f[0], ver: new DataView(f.buffer, f.byteOffset).getFloat64(1), obj: JSON.parse(new TextDecoder().decode(await pipe(pt, new DecompressionStream('gzip')))) };
}
// on({up, pc, phones, ver, gone}): connection state. data(type, obj, ver): one decrypted message, in order.
export async function connect({ k, url, role, on, data }) {
  const { room, aes } = await keys(k);
  let ws, tries = 0, t, ping, dead = false, seen = 0, q = Promise.resolve();
  const open = () => {
    const w = ws = new WebSocket(`${url.replace(/^http/, 'ws')}/api/sync/${room}?role=${role}`); w.binaryType = 'arraybuffer';
    w.onopen = () => { tries = 0; seen = Date.now(); ping = setInterval(() => Date.now() - seen > 7e4 ? w.close() : w.send('ping'), 25e3); };
    w.onmessage = e => { seen = Date.now(); if (dead || e.data === 'pong') return;
      if (typeof e.data === 'string') return on({ up: true, ...JSON.parse(e.data) });
      q = q.then(() => unpack(aes, e.data)).then(m => dead || data(m.type, m.obj, m.ver)).catch(err => console.warn('sync', err)); };
    // 4000: another PC window took over. 4001: the PC removed the link. Neither reconnects.
    w.onclose = e => { clearInterval(ping); if (dead) return; dead = e.code === 4000 || e.code === 4001;
      on({ up: false, pc: false, phones: 0, gone: e.code === 4001 }); if (!dead) t = setTimeout(open, Math.min(6e4, 2e3 * 2 ** tries++)); };
  };
  open();
  const raw = m => ws.readyState === 1 && (ws.send(m), true);
  return {
    send: async (type, obj, ver = Date.now()) => { const f = await pack(aes, type, ver, obj); if (f.length > MAX) throw new Error('Too much saved data to send to the website'); return raw(f); },
    raw, ask: () => raw('get'), wipe: () => raw('wipe'), close: () => { dead = true; clearTimeout(t); clearInterval(ping); ws.close(); },
  };
}
