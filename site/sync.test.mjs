// node site/sync.test.mjs: the PC app <-> website link (web/sync.js + the Room in worker.js) with fake sockets.
import assert from 'node:assert/strict';
import worker, { Room } from './worker.js';
import { keys, newKey, pack, unpack, SNAP, LIVE } from '../web/sync.js';

const k = newKey(), a = await keys(k), msg = { d: { at2: 'secret-ä' } };
assert.match(k, /^[\w-]{43}$/); assert.match(a.room, /^[0-9a-f]{64}$/); assert.equal((await keys(k)).room, a.room);
const f = await pack(a.aes, SNAP, 1766900000123, msg);
assert.deepEqual(await unpack(a.aes, f.buffer), { type: SNAP, ver: 1766900000123, obj: msg });
assert(!Buffer.from(f).includes('secret'));
await assert.rejects(unpack((await keys(newKey())).aes, f.buffer)); // other key
for (const i of [0, 3, 40]) { const bad = f.slice(); bad[i] ^= 1; await assert.rejects(unpack(a.aes, bad.buffer)); } // type, version, data

assert.equal((await worker.fetch(new Request('https://x.dev/api/sync/' + a.room), {})).status, 426);
assert.equal((await worker.fetch(new Request('https://x.dev/api/sync/short'), {})).status, 404);

globalThis.WebSocketRequestResponsePair = class {};
const store = new Map(), socks = []; let alarm = null;
const sock = tag => { const s = { tag, readyState: 1, got: [], send: m => s.got.push(m), close: c => { s.readyState = 3; s.code = c; } }; socks.push(s); return s; };
const ctx = { setWebSocketAutoResponse() {}, getWebSockets: t => socks.filter(s => !t || s.tag === t), getTags: s => [s.tag],
  storage: { get: async x => store.get(x), put: async o => Object.entries(o).forEach(e => store.set(...e)), deleteAll: async () => store.clear(), setAlarm: async t => { alarm = t; }, deleteAlarm: async () => { alarm = null; } } };
const r = new Room(ctx), pc = sock('pc'), ph = sock('phone');
await r.webSocketMessage(ph, f.buffer); assert.equal(store.size, 0); // phones can't write
await r.webSocketMessage(ph, 'wipe'); assert.equal(pc.readyState, 1);
await r.webSocketMessage(pc, f.buffer);
assert.deepEqual(JSON.parse(ph.got.at(-1)), { pc: true, phones: 1, ver: 1766900000123 }); assert(alarm > Date.now());
await r.webSocketMessage(ph, 'get'); assert.equal(ph.got.at(-1), f.buffer);
const l = (await pack(a.aes, LIVE, 1, {})).buffer; await r.webSocketMessage(pc, l);
assert.equal(ph.got.at(-1), l); assert.equal(store.get('snap'), f.buffer); // live passes through, never stored
await r.webSocketMessage(pc, new ArrayBuffer(2e6)); assert.equal(store.get('snap'), f.buffer); // too big
await r.alarm(); assert.equal(store.size, 2); // PC still connected: kept
await r.webSocketClose(pc); assert.equal(JSON.parse(ph.got.at(-1)).pc, false);
await r.webSocketMessage(pc, 'wipe'); assert.equal(store.size, 0); assert.equal(ph.code, 4001);
console.log('sync ok');
