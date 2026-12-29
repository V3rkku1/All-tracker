// node site/matches.test.mjs: a HenrikDev stored match (their official schema) becomes the right row in the Matches tab.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8').match(/const storedRow = [\s\S]*?\n};/)[0]; // app.js needs a browser, this function doesn't
const storedRow = new Function('f', src + 'return storedRow;')((v, d = 0) => (+v).toFixed(d));
const x = (team, red, blue) => ({ meta: { id: 'm1', map: { name: 'Ascent' }, mode: 'Competitive', started_at: '2025-03-01T18:00:00Z' }, teams: { red, blue },
  stats: { team, character: { name: 'Jett' }, score: 5000, kills: 20, deaths: 10, assists: 3, shots: { head: 30, body: 60, leg: 10 }, damage: { made: 3000, received: 2000 } } });
const w = storedRow(x('Blue', 7, 13), { m1: 21 });
assert.deepEqual({ res: w.res, score: w.score, title: w.title, stat: w.stat, adr: w.adr, rr: w.rr, t: w.t }, { res: 'W', score: '13:7', title: 'Ascent · Jett', stat: '250', adr: 150, rr: 21, t: Date.UTC(2025, 2, 1, 18) });
assert.equal(storedRow(x('Red', 7, 13)).res, 'L'); assert.equal(storedRow(x('Red', 14, 14)).res, 'T');
assert.equal(storedRow(x('Red', 0, 0)), null); assert.equal(storedRow(x('Red', null, null)), null); assert.equal(storedRow({ ...x('Red', 1, 2), teams: null }), null);
console.log('matches ok');
