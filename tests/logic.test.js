import test from 'node:test';
import assert from 'node:assert/strict';
import { RepCounter } from '../js/counter.js';
import { rankFor, RANKS } from '../js/ranks.js';
import { addRep, streak, clean } from '../js/store.js';

const P = (x, y) => ({ x, y, z: 0, visibility: 1 });
const body = pts => { const a = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 })); for (const [i, p] of Object.entries(pts)) a[i] = p; return a; };
const rad = d => d * Math.PI / 180;

// koleno v úhlu k (180 = stoj)
const squat = k => body({ 11: P(0, -200), 23: P(0, 0), 25: P(0, 100), 27: P(100 * Math.sin(rad(k)), 100 - 100 * Math.cos(rad(k))) });
// loket v úhlu e, trup vodorovně
const push = e => body({ 11: P(0, 0), 23: P(200, 10), 13: P(0, 80), 15: P(80 * Math.sin(rad(e)), 80 - 80 * Math.cos(rad(e))) });
// úhel v boku h (180 = leh)
const situp = h => body({ 23: P(0, 0), 25: P(100, 0), 11: P(100 * Math.cos(rad(h)), -100 * Math.sin(rad(h))) });
const jack = open => body({ 11: P(100, 100), 12: P(200, 100), 15: P(80, open ? 20 : 250), 16: P(220, open ? 20 : 250), 27: P(open ? 40 : 120, 400), 28: P(open ? 260 : 180, 400) });

function run(type, poses) {
  const c = new RepCounter(type);
  let t = 0;
  for (const p of poses) for (let i = 0; i < 12; i++) c.update(p, p, t += 60);
  return c.count;
}
const reps = (up, down, n) => [up, ...Array(n).fill([down, up]).flat()];

test('každý cvik se spočítá', () => {
  assert.equal(run('squat', reps(squat(175), squat(80), 5)), 5);
  assert.equal(run('pushup', reps(push(175), push(70), 4)), 4);
  assert.equal(run('situp', reps(situp(170), situp(55), 3)), 3);
  assert.equal(run('jack', reps(jack(false), jack(true), 6)), 6);
});
test('poloviční dřep a start dole se nepočítá', () => {
  assert.equal(run('squat', reps(squat(175), squat(130), 3)), 0);
  assert.equal(run('squat', [squat(80), squat(175)]), 0);
});
test('ztráta těla zahodí rozdělané opakování', () => {
  const c = new RepCounter('squat'); let t = 0;
  const feed = p => { for (let i = 0; i < 12; i++) c.update(p, p, t += 60); };
  feed(squat(175)); feed(squat(80)); feed(body({})); feed(squat(175));
  assert.equal(c.count, 0);
});
test('ranky, XP, denní bonus, série, záloha', () => {
  assert.equal(rankFor(0).rank.label, 'Bronz III');
  assert.equal(rankFor(600).rank.label, 'Stříbro III');
  assert.equal(rankFor(1e9).rank, RANKS.at(-1));
  const d = { xp: 0, totals: {}, days: {} };
  for (let i = 0; i < 30; i++) addRep(d, 'squat', new Date(2026, 11, 30, 10));
  assert.equal(d.xp, 400);
  addRep(d, 'jack', new Date(2026, 11, 31, 10));
  assert.equal(streak(d, new Date(2026, 11, 31, 10)), 2);
  assert.equal(streak(d, new Date(2027, 0, 1, 10)), 2);
  assert.equal(streak(d, new Date(2027, 0, 3, 10)), 0);
  assert.equal(clean(d).xp, d.xp);
  assert.throws(() => clean(null));
});
