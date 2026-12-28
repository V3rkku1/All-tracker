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
// One per PC app. Keeps only the newest snapshot; live frames pass through and are never stored. Sleeps while nothing is sent.
export class Room {
  constructor(ctx) { this.ctx = ctx; ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); }
  open(tag, not) { return this.ctx.getWebSockets(tag).filter(w => w !== not && w.readyState === 1); }
  async tell(not) {
    const s = JSON.stringify({ pc: this.open('pc', not).length > 0, phones: this.open('phone', not).length, ver: (await this.ctx.storage.get('ver')) ?? 0 });
    for (const w of this.open(undefined, not)) w.send(s);
  }
  async fetch(req) {
    const role = new URL(req.url).searchParams.get('role') === 'pc' ? 'pc' : 'phone', [client, server] = Object.values(new WebSocketPair());
    if (role === 'pc') for (const w of this.open('pc')) w.close(4000, 'replaced');
    else if (this.open('phone').length >= 10) return new Response('too many phones', { status: 429 });
    this.ctx.acceptWebSocket(server, [role]);
    await this.tell();
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, m) {
    if (m === 'get') { const s = await this.ctx.storage.get('snap'); return s && ws.send(s); }
    if (!this.ctx.getTags(ws).includes('pc')) return; // phones only read
    if (m === 'wipe') { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); for (const w of this.open()) w.close(4001, 'link removed'); return; }
    if (typeof m === 'string' || m.byteLength < 21 || m.byteLength > MAX) return;
    const type = new Uint8Array(m)[0];
    if (type === 2) for (const w of this.open('phone')) w.send(m);
    if (type !== 1) return;
    await this.ctx.storage.put({ snap: m, ver: new DataView(m).getFloat64(1) });
    await this.ctx.storage.setAlarm(Date.now() + KEEP);
    await this.tell();
  }
  webSocketClose(ws) { return this.tell(ws); }
  webSocketError(ws) { return this.tell(ws); }
  // 30 days without new data: delete it, unless the PC is still connected.
  async alarm() { return this.open('pc').length ? this.ctx.storage.setAlarm(Date.now() + KEEP) : this.ctx.storage.deleteAll(); }
}
