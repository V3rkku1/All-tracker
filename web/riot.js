// Valorant shop in a plain browser (web version only; the PC app has valorant.rs). You sign in on Riot's own page and paste the
// address it ends on: it holds a token that works for 1 hour. The token stays in this tab (sessionStorage) and goes only to Riot.
// skipped: saving the login, token renewal, region lookup (Riot refuses browsers there: it comes from Settings).
export const LOGIN = 'https://auth.riotgames.com/authorize?redirect_uri=https%3A%2F%2Fplayvalorant.com%2Fopt_in&client_id=play-valorant-web-prod&response_type=token%20id_token&nonce=1&scope=account%20openid';
const PLATFORM = 'ew0KCSJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KCSJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0KCSJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCgkicGxhdGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9';
const VP = '85ad13f7-3d1b-5128-9eb2-7cd8ee0b5741', SKIN = 'e7c63390-eda7-46e0-bb7a-a6abdacd2433';
const ACC = { buddy: 'dd3bf334-87f3-40bd-b043-682a57a8dc3a', card: '3f296c07-64c3-494c-923b-fe692a4fa1bd', spray: 'd5f120f8-ff8c-4aac-92ea-f2b5acbe9475', title: 'de7caa6b-adf7-4588-bbd1-143831e786c6' };
const fail = m => { throw new Error(m); };

/** Reads the token out of the pasted address. Throws a message for the user when it isn't there or has expired. */
export function read(text) {
  const t = new URLSearchParams(text.trim().split('#').pop()).get('access_token');
  let c; try { c = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { /* handled below */ }
  if (!/^[0-9a-f-]{36}$/.test(c?.sub)) fail('That is not the address from Riot. Copy the whole address of the page you land on: it contains access_token');
  if (c.exp * 1000 < Date.now()) fail('That sign-in is over an hour old: sign in with Riot again');
  return { t, puuid: c.sub, exp: c.exp * 1000 };
}
export const signIn = text => sessionStorage.setItem('atRiot', JSON.stringify(read(text)));
export const signOut = () => sessionStorage.removeItem('atRiot');
export const signedIn = () => { const s = JSON.parse(sessionStorage.getItem('atRiot') || 'null'); return s && s.exp > Date.now() ? s : null; };

const json = (url, o) => fetch(url, o).then(r => (r.ok ? r.json() : null)).catch(() => null);
async function session(region) {
  const s = signedIn() || fail('Sign in to see your live shop');
  const h = { Authorization: `Bearer ${s.t}`, 'Content-Type': 'application/json' }, post = { method: 'POST', headers: h, body: '{}' };
  // Straight to Riot when it lets the browser read the answer, else through the website's own pass-through (site/worker.js).
  const [ent, ver] = await Promise.all([json('https://entitlements.auth.riotgames.com/api/token/v1', post).then(e => e || json('api/ent', post)), json('https://valorant-api.com/v1/version')]);
  if (!ent?.entitlements_token) fail('Riot did not accept the sign-in: sign in again');
  const pd = `https://pd.${region === 'latam' || region === 'br' ? 'na' : region}.a.pvp.net`, headers = { ...h, 'X-Riot-Entitlements-JWT': ent.entitlements_token, 'X-Riot-ClientPlatform': PLATFORM, 'X-Riot-ClientVersion': ver?.data?.riotClientVersion || '' };
  const riot = (path, body, method = body ? 'POST' : 'GET') => json(pd + path, { method, headers, body });
  return { puuid: s.puuid, riot, name: riot('/name-service/v2/players', JSON.stringify([s.puuid]), 'PUT').then(n => (n?.[0]?.GameName ? `${n[0].GameName}#${n[0].TagLine}` : '')) };
}

// Same answers as the PC app's /api/valshop and /api/valaccount, so the shop page draws both.
export async function valshop(region) {
  const { puuid, riot, name } = await session(region);
  const ids = t => riot(`/store/v1/entitlements/${puuid}/${t}`).then(e => (e?.Entitlements || []).map(x => x.ItemID.toLowerCase()));
  const [account, s, wallet, offers, owned, ...items] = await Promise.all([name, riot(`/store/v3/storefront/${puuid}`, '{}'), riot(`/store/v1/wallet/${puuid}`), riot('/store/v1/offers/'), ids(SKIN), ...Object.values(ACC).map(ids)]);
  if (!s) fail('Riot store did not answer: check the region, or try again');
  return { account, puuid, skins: s.SkinsPanelLayout, night: s.BonusStore, bundles: s.FeaturedBundle?.Bundles, wallet: wallet?.Balances ?? null, owned,
    prices: Object.fromEntries((offers?.Offers || []).filter(o => o.Rewards?.[0]?.ItemID).map(o => [o.Rewards[0].ItemID.toLowerCase(), o.Cost?.[VP]])),
    items: Object.fromEntries(Object.keys(ACC).map((n, i) => [n, items[i]])) };
}
export async function valaccount(region) {
  const { puuid, riot, name } = await session(region);
  const [account, contracts, loadout] = await Promise.all([name, riot(`/contracts/v1/contracts/${puuid}`), riot(`/personalization/v2/players/${puuid}/playerloadout`)]);
  if (!contracts) fail('Riot did not answer: try again');
  return { account, puuid, contracts, loadout };
}
