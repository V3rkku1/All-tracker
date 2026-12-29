// Two jobs. /api/ent: Riot's store answers browsers directly, but its entitlement call may refuse them (no CORS header), so that one
// call is passed on; the token is never stored or logged. /api/sync: moves encrypted data from the PC app to its phones (web/sync.js).
// skipped: accounts and login (the room name is a 256-bit secret), reading the data (the key never reaches this server).
export default {
  async fetch(req, env) {
    const u = new URL(req.url), room = /^\/api\/sync\/([0-9a-f]{64})$/.exec(u.pathname)?.[1];
    if (room) return req.headers.get('Upgrade') === 'websocket' ? env.ROOM.get(env.ROOM.idFromName(room)).fetch(req) : new Response('websocket only', { status: 426 });
    if (u.pathname !== '/api/ent' || req.method !== 'POST') return new Response('not found', { status: 404 });
    const r = await fetch('https://entitlements.auth.riotgames.com/api/token/v1', { method: 'POST', headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' }, body: '{}' });
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  },
};
const KEEP = 30 * 864e5, MAX = 1.9e6;
const EC = { name: 'ECDSA', namedCurve: 'P-256' }, b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
// Only real push services: the address comes from a browser, and this server must not call just any URL.
const PUSH = /^https:\/\/(fcm\.googleapis\.com|[\w-]+\.push\.apple\.com|[\w-]+\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)\/\S{1,1000}$/;
// One per PC app. Keeps only the newest snapshot; live frames pass through and are never stored. Sleeps while nothing is sent.
export class Room {
  constructor(ctx) { this.ctx = ctx; ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  open(tag, not) { return this.ctx.getWebSockets(tag).filter(w => w !== not && w.readyState === 1); }
  async tell(not) {
    const s = JSON.stringify({ pc: this.open('pc', not).length > 0, phones: this.open('phone', not).length, ver: (await this.ctx.storage.get('ver')) ?? 0, key: (await this.ctx.storage.get('vapid'))?.pub });
    for (const w of this.open(undefined, not)) w.send(s);
  }
  async fetch(req) {
    const role = new URL(req.url).searchParams.get('role') === 'pc' ? 'pc' : 'phone', [client, server] = Object.values(new WebSocketPair());
    if (role === 'pc') for (const w of this.open('pc')) w.close(4000, 'replaced');
    else if (this.open('phone').length >= 10) return new Response('too many phones', { status: 429 });
    this.ctx.acceptWebSocket(server, [role]);
    if (role === 'phone') await this.vapid(new URL(req.url).origin);
    await this.tell();
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, m) {
    if (m === 'get') { const s = await this.ctx.storage.get('snap'); return s && ws.send(s); }
    if (!this.ctx.getTags(ws).includes('pc')) { // phones only read, and leave their push address
      if (typeof m !== 'string' || !m.startsWith('sub:') || !PUSH.test(m.slice(4)) || !await this.ctx.storage.get('vapid')) return;
      return this.ctx.storage.put({ subs: [...new Set([...(await this.ctx.storage.get('subs') || []), m.slice(4)])].slice(-10) });
    }
    if (m === 'push') return this.push();
    if (m === 'wipe') { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); for (const w of this.open()) w.close(4001, 'link removed'); return; }
    if (typeof m === 'string' || m.byteLength < 21 || m.byteLength > MAX) return;
    const type = new Uint8Array(m)[0];
    if (type === 2) for (const w of this.open('phone')) w.send(m);
    if (type !== 1) return;
    await this.ctx.storage.put({ snap: m, ver: new DataView(m).getFloat64(1) });
    await this.ctx.storage.setAlarm(Date.now() + KEEP);
    await this.tell();
  }
  // Phone alerts (Web Push). The key pair is made per room and only once the PC has saved something, so it is deleted with the room.
  async vapid(sub) {
    const st = this.ctx.storage; if (!await st.get('ver') || await st.get('vapid')) return;
    const k = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']), v = { sub, jwk: await crypto.subtle.exportKey('jwk', k.privateKey), pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) };
    if (!await st.get('vapid')) await st.put({ vapid: v }); // another phone may have been faster
  }
  // Pushes carry no content: the text is in web/sw.js, so nobody on the way learns what is in the shop.
  async push() {
    const st = this.ctx.storage, v = await st.get('vapid'), subs = await st.get('subs') || []; if (!v || !subs.length) return;
    const key = await crypto.subtle.importKey('jwk', v.jwk, EC, false, ['sign']), te = new TextEncoder(), part = o => b64(te.encode(JSON.stringify(o)));
    const gone = await Promise.all(subs.map(async e => {
      const t = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(e).origin, exp: Math.floor(Date.now() / 1e3) + 43200, sub: v.sub })}`;
      const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(t)));
      const r = await fetch(e, { method: 'POST', headers: { TTL: '43200', Authorization: `vapid t=${t}.${sig}, k=${v.pub}` } }).catch(() => null);
      return (r?.status === 404 || r?.status === 410) && e; // the phone turned alerts off
    }));
    if (gone.some(Boolean)) await st.put({ subs: (await st.get('subs') || []).filter(e => !gone.includes(e)) });
  }
  webSocketClose(ws) { return this.tell(ws); }
  webSocketError(ws) { return this.tell(ws); }
  // 30 days without new data: delete it, unless the PC is still connected.
  async alarm() { return this.open('pc').length ? this.ctx.storage.setAlarm(Date.now() + KEEP) : this.ctx.storage.deleteAll(); }
}
