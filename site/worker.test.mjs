// node site/worker.test.mjs: the worker against a fake Riot and a fake KV store.
import assert from 'node:assert/strict';
import worker, { mergeCookies } from './worker.js';

let kv = null, signedIn = true, sent = [];
const env = { KV: { get: async () => kv, put: async (_, v) => { kv = v; }, delete: async () => { kv = null; } } };
const VP = '85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741';
globalThis.fetch = async (url, o = {}) => {
  sent.push([url, o]);
  if (url.startsWith('https://auth.riotgames.com/authorize')) return new Response(null, { status: 303, headers: [['location', signedIn ? 'https://playvalorant.com/opt_in#access_token=AT&id_token=ID' : 'https://authenticate.riotgames.com/login'], ['set-cookie', 'ssid=new; Path=/; HttpOnly']] });
  const reply = [[/entitlements\.auth/, { entitlements_token: 'ENT' }], [/userinfo/, { sub: 'PU', acct: { game_name: 'Me', tag_line: 'EU1' } }], [/riot-geo/, { affinities: { live: 'latam' } }], [/v1\/version/, { data: { riotClientVersion: 'v1' } }],
    [/storefront/, { SkinsPanelLayout: { SingleItemStoreOffers: [] }, FeaturedBundle: { Bundles: [] } }], [/wallet/, { Balances: { [VP]: 5 } }], [/offers/, { Offers: [{ Rewards: [{ ItemID: 'ABC' }], Cost: { [VP]: 1775 } }] }], [/\/entitlements\/PU/, { Entitlements: [{ ItemID: 'XY' }] }]].find(([re]) => re.test(url));
  return reply ? Response.json(reply[1]) : new Response('', { status: 404 });
};
const A = 'a'.repeat(64), B = 'b'.repeat(64);
const call = async (path, k, method = 'GET', body) => { const r = await worker.fetch(new Request('https://x.dev' + path, { method, headers: k ? { 'X-AT-Key': k } : {}, body }), env); return [r.status, await r.text()]; };

assert.equal(mergeCookies('ssid=a; clid=x=y', ['ssid=b; Path=/', 'tdid=t; Secure']), 'ssid=b; clid=x=y; tdid=t');
assert.equal((await call('/api/valshop'))[0], 403); // no key
assert.equal((await call('/api/valshop', A))[0], 404); // not connected
assert.equal((await call('/api/site', A, 'PUT', '{"jar":"clid=x"}'))[0], 400); // no ssid
assert.deepEqual(await call('/api/site', A, 'PUT', JSON.stringify({ jar: 'ssid=old', s: { valRegion: 'eu' } })), [200, 'ok']);
assert.ok(!Buffer.from(kv).includes('ssid')); // encrypted at rest
for (const m of ['GET', 'PUT', 'DELETE']) assert.equal((await call('/api/site', B, m, m === 'PUT' ? '{"jar":"ssid=evil"}' : undefined))[0], 403); // another key can't read, replace or delete
assert.deepEqual(await call('/api/site', A), [200, '{"valRegion":"eu"}']); // settings only, never the cookie
const [code, text] = await call('/api/valshop', A, 'POST', '"eu"'), d = JSON.parse(text);
assert.equal(code, 200); assert.equal(d.account, 'Me#EU1'); assert.equal(d.prices.abc, 1775); assert.deepEqual(d.items.buddy, ['xy']); assert.ok(!/ssid|"AT"|ENT/.test(text));
assert.ok(sent.some(([u]) => u.startsWith('https://pd.na.a.pvp.net/store/v3'))); // latam plays on the na shard
sent = []; signedIn = false;
assert.equal((await call('/api/valshop', A))[0], 401);
assert.equal(sent[0][1].headers.Cookie, 'ssid=new'); // rotated cookie was kept
assert.equal((await call('/api/site', A, 'DELETE'))[0], 200); assert.equal(kv, null);
console.log('worker ok');
