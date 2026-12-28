// Riot's store answers browsers directly, but its entitlement call may refuse them (no CORS header): this passes that one call on.
// The token goes through and is never stored or logged. skipped: database, accounts, shop logic (web/riot.js runs in the phone's browser).
export default {
  async fetch(req) {
    if (new URL(req.url).pathname !== '/api/ent' || req.method !== 'POST') return new Response('not found', { status: 404 });
    const r = await fetch('https://entitlements.auth.riotgames.com/api/token/v1', { method: 'POST', headers: { Authorization: req.headers.get('Authorization') || '', 'Content-Type': 'application/json' }, body: '{}' });
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  },
};
