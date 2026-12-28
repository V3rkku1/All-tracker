// node site/riot.test.mjs: web/riot.js and the pass-through worker against a fake Riot.
import assert from 'node:assert/strict';
import worker from './worker.js';
import { read, signIn, signOut, signedIn, valshop } from '../web/riot.js';

const store = {}; globalThis.sessionStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => delete store[k] };
const PU = '01234567-89ab-cdef-0123-456789abcdef', jwt = exp => `x.${Buffer.from(JSON.stringify({ sub: PU, exp, n: '???>>>' })).toString('base64url')}.y`;
const now = Math.floor(Date.now() / 1000), addr = t => `https://playvalorant.com/en-us/opt_in/#access_token=${t}&id_token=z&expires_in=3600`;
assert.equal(read(' ' + addr(jwt(now + 3600)) + '\n').puuid, PU);
for (const bad of ['', 'hello', 'https://playvalorant.com/en-us/opt_in/', addr('a.b.c')]) assert.throws(() => read(bad), /not the address/);
assert.throws(() => read(addr(jwt(now - 5))), /hour old/);

let direct = false, urls = [];
globalThis.fetch = async (url, o = {}) => {
  urls.push(url);
  if (url === 'api/ent') return worker.fetch(new Request('https://x.dev/api/ent', o));
  if (url.includes('entitlements.auth') && !direct) { direct = true; throw new TypeError('CORS'); } // browser refused; the worker's own call works
  const r = [[/entitlements\.auth/, { entitlements_token: 'ENT' }], [/v1\/version/, { data: { riotClientVersion: 'v1' } }], [/name-service/, [{ GameName: 'Me', TagLine: 'EU1' }]], [/storefront/, { SkinsPanelLayout: { a: 1 } }], [/offers/, { Offers: [{ Rewards: [{ ItemID: 'ABC' }], Cost: { '85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741': 1775 } }] }], [/store\/v1\/entitlements/, { Entitlements: [{ ItemID: 'XY' }] }]].find(([re]) => re.test(url));
  if (/storefront/.test(url)) assert.equal(o.headers['X-Riot-Entitlements-JWT'], 'ENT');
  return r ? Response.json(r[1]) : new Response('', { status: 404 });
};
await assert.rejects(valshop('eu'), /Sign in/); // not signed in
signIn(addr(jwt(now + 3600))); assert.ok(signedIn());
const d = await valshop('latam');
assert.equal(d.account, 'Me#EU1'); assert.equal(d.prices.abc, 1775); assert.deepEqual(d.items.buddy, ['xy']); assert.equal(d.wallet, null);
assert.ok(urls.includes('api/ent') && urls.some(u => u.startsWith('https://pd.na.a.pvp.net/store/v3'))); // latam plays on the na shard
signOut(); assert.equal(signedIn(), null);
assert.equal((await worker.fetch(new Request('https://x.dev/api/other', { method: 'POST' }))).status, 404);
console.log('riot ok');
