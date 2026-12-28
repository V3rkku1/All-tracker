// Phone website: the Valorant shop with the PC off. Everything else in web/ runs in the phone's browser.
// The PC app sends a Riot sign-in cookie once, with a random key. It is stored AES-GCM encrypted under that key, and the
// key is never stored here: it comes with each request from the phone. The cookie itself is never sent back to anyone.
// skipped: accounts, cron renewal (the server cannot decrypt on its own), framework. One user per deployment.
const LOGIN = 'https://auth.riotgames.com/authorize?redirect_uri=https%3A%2F%2Fplayvalorant.com%2Fopt_in&client_id=play-valorant-web-prod&response_type=token%20id_token&nonce=1&scope=account%20openid';
const DONE = 'https://playvalorant.com/opt_in';
const PLATFORM = 'ew0KCSJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KCSJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0KCSJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCgkicGxhdGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9';
const VP = '85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741', SKIN = 'e7c63390-eda7-46e0-bb7a-a6abdacd2433';
const ACC = { buddy: 'dd3bf334-87f3-40bd-b043-682a57a8dc3a', card: '3f296c07-64c3-494c-923b-fe692a4fa1bd', spray: 'd5f120f8-ff8c-4aac-92ea-f2b5acbe9475', title: 'de7caa6b-adf7-4588-bbd1-143831e786c6' };
const REGIONS = ['eu', 'na', 'ap', 'kr', 'latam', 'br'];
const EXPIRED = 'Riot sign-in expired: in the PC app open Settings, Phone & Discord, Phone website and connect again';
const fail = (msg, code = 400) => { throw Object.assign(new Error(msg), { code }); };

const aes = k => crypto.subtle.importKey('raw', Uint8Array.from(k.match(/../g), h => parseInt(h, 16)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function load(env, k) {
  const b = await env.KV.get('me', 'arrayBuffer');
  if (!b) return null;
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await aes(k), b.slice(12)).catch(() => fail('Wrong key: scan the code in the PC app again', 403));
  return JSON.parse(new TextDecoder().decode(raw));
}
async function save(env, k, v) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(k), new TextEncoder().encode(JSON.stringify(v)));
  await env.KV.put('me', await new Blob([iv, data]).arrayBuffer());
}

/** Cookie jar with cookies from `set-cookie` headers replacing ones of the same name (Riot rotates ssid). */
export const mergeCookies = (jar, set) => {
  const all = new Map([...jar.split('; '), ...set.map(c => c.split(';')[0].trim())].filter(c => c.includes('=')).map(c => [c.slice(0, c.indexOf('=')), c]));
  return [...all.values()].join('; ');
};

const json = (url, o) => fetch(url, o).then(r => (r.ok ? r.json() : null)).catch(() => null);
/** Fresh tokens from the saved cookie, and a caller for Riot's store API. */
async function session(env, k, me) {
  const r = await fetch(LOGIN, { headers: { Cookie: me.jar }, redirect: 'manual' }).catch(() => fail('Riot sign-in did not answer: try again', 502));
  const loc = r.headers.get('location') || '', set = r.headers.getSetCookie();
  if (!loc) fail(`Riot refused this website's server (HTTP ${r.status}): try again later`, 502);
  if (!loc.startsWith(DONE)) fail(EXPIRED, 401); // keep the saved jar: the cookies in this answer are for a new sign-in
  if (set.length) await save(env, k, { ...me, jar: mergeCookies(me.jar, set) });
  const q = new URLSearchParams(loc.split('#')[1]), access = q.get('access_token') || fail(EXPIRED, 401);
  const h = { Authorization: `Bearer ${access}` }, jh = { ...h, 'Content-Type': 'application/json' };
  const [ent, info, geo, ver] = await Promise.all([
    json('https://entitlements.auth.riotgames.com/api/token/v1', { method: 'POST', headers: jh, body: '{}' }),
    json('https://auth.riotgames.com/userinfo', { headers: h }),
    json('https://riot-geo.pas.si.riotgames.com/pas/v1/product/valorant', { method: 'PUT', headers: jh, body: JSON.stringify({ id_token: q.get('id_token') }) }),
    json('https://valorant-api.com/v1/version')]);
  if (!ent?.entitlements_token || !info?.sub) fail('Riot gave no account info: try again', 502);
  const reg = geo?.affinities?.live || me.s?.valRegion;
  if (!REGIONS.includes(reg)) fail('Pick your Valorant region in Settings'); // goes into a host name: only known regions
  const pd = `https://pd.${reg === 'latam' || reg === 'br' ? 'na' : reg}.a.pvp.net`, rh = { ...jh, 'X-Riot-Entitlements-JWT': ent.entitlements_token, 'X-Riot-ClientPlatform': PLATFORM, 'X-Riot-ClientVersion': ver?.data?.riotClientVersion || '' };
  const { game_name: n, tag_line: t } = info.acct || {};
  return { puuid: info.sub, account: n && t ? `${n}#${t}` : '', riot: (path, body) => json(pd + path, { method: body ? 'POST' : 'GET', headers: rh, body }) };
}

// Same answers as the PC app's /api/valshop and /api/valaccount (desktop/src/valorant.rs), so the shop page works unchanged.
async function shop({ puuid, account, riot }) {
  const ids = t => riot(`/store/v1/entitlements/${puuid}/${t}`).then(e => (e?.Entitlements || []).map(x => x.ItemID.toLowerCase()));
  const [s, wallet, offers, owned, ...items] = await Promise.all([riot(`/store/v3/storefront/${puuid}`, '{}'), riot(`/store/v1/wallet/${puuid}`), riot('/store/v1/offers/'), ids(SKIN), ...Object.values(ACC).map(ids)]);
  if (!s) fail('Riot store did not answer: try again', 502);
  return { account, puuid, skins: s.SkinsPanelLayout, night: s.BonusStore, bundles: s.FeaturedBundle?.Bundles, wallet: wallet?.Balances ?? null, owned,
    prices: Object.fromEntries((offers?.Offers || []).filter(o => o.Rewards?.[0]?.ItemID).map(o => [o.Rewards[0].ItemID.toLowerCase(), o.Cost?.[VP]])),
    items: Object.fromEntries(Object.keys(ACC).map((n, i) => [n, items[i]])) };
}
async function account({ puuid, account, riot }) {
  const [contracts, loadout] = await Promise.all([riot(`/contracts/v1/contracts/${puuid}`), riot(`/personalization/v2/players/${puuid}/playerloadout`)]);
  if (!contracts) fail('Riot did not answer: try again', 502);
  return { account, puuid, contracts, loadout };
}

async function api(req, env) {
  const path = new URL(req.url).pathname, k = req.headers.get('X-AT-Key') || '';
  if (!/^[0-9a-f]{64}$/.test(k)) fail('forbidden', 403);
  const me = await load(env, k); // wrong key stops here, for writes and deletes too
  if (path === '/api/site' && req.method === 'PUT') {
    const text = await req.text();
    let v; try { v = JSON.parse(text); } catch { fail('bad request'); }
    if (text.length > 1e5 || typeof v?.jar !== 'string' || !v.jar.split('; ').some(c => c.startsWith('ssid='))) fail('Riot sign-in did not finish');
    await save(env, k, { jar: v.jar, s: v.s });
    return 'ok';
  }
  if (!me) fail('Not connected: connect this website in the PC app first', 404);
  if (path === '/api/site' && req.method === 'DELETE') { await env.KV.delete('me'); return 'ok'; }
  if (path === '/api/site') return me.s || {};
  if (path === '/api/valshop') return shop(await session(env, k, me));
  if (path === '/api/valaccount') return account(await session(env, k, me));
  fail('not found', 404);
}

export default {
  fetch: (req, env) => api(req, env).then(v => (typeof v === 'string' ? new Response(v) : Response.json(v)), e => new Response(e.code ? e.message : 'Server error', { status: e.code || 500 }))
    .then(r => (r.headers.set('Cache-Control', 'no-store'), r)),
};
