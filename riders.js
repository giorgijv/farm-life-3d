/* riders.js — whoever is in the cars.
 *
 * They are the people of bodies.js, sitting where coachwork.js says there is a
 * seat, and the one who is driving has hold of the wheel. How far their arms
 * have to go to do that depends on how long they are, so it is worked out for
 * each of them, once, by trying.
 *
 * Nobody can see their legs, and no two cars have the same room for them, so
 * they have none.
 */
import { atEase, buildCrowd, dress } from './bodies.js';
import { bear, BONES, jointAt, MORE, POSE } from './gait.js';
import { somebody } from './people.js';
import { seatsOf } from './coachwork.js';

const LEGS = ['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'].map((n) => BONES.indexOf(n));
const HIPS = BONES.indexOf('hips');
const ROOM = 26;
const [ARM, ELBOW, LEAN, TURN, NOD, OUT] = [4, 6, 8, 9, 10, 12];

function rolling(seed) {
  let s = Math.floor(seed * 2147483647) || 1;
  const roll = () => { s = (Math.imul(s, 48271) >>> 0) % 2147483647; return s / 2147483647; };
  roll.range = (a, b) => a + (b - a) * roll();
  roll.pick = (list) => list[Math.floor(roll() * list.length)];
  roll.chance = (c) => roll() < c;
  return roll;
}

/** The arms that put somebody's hands on a wheel, `at` from between their hips:
    { x, y, z } for the left, and the right is the same the other way. */
export function reach(figure, b, at) {
  const out = new Float32Array(BONES.length * 12);
  const q = [-0.9, -0.7, 0.05, 0.2]; // arm, elbow, out, roll
  const hand = [0, 0, 0];
  const hips = [0, 0, 0];
  const off = () => {
    for (let s = 0; s < 2; s += 1) { b.p[ARM + s] = q[0]; b.p[ELBOW + s] = q[1]; b.p[OUT + s] = q[2]; b.p[MORE.rollL + s] = q[3]; }
    bear(figure, { ...b, x: 0, y: 0, z: 0, yaw: 0 }, out);
    jointAt(figure, out, 0, 'hips', hips); jointAt(figure, out, 0, 'handL', hand);
    // Elbows down, if there is a choice.
    return Math.hypot(hand[0] - at.x, hand[1] - hips[1] - at.y, hand[2] - hips[2] - at.z) + 0.012 * Math.abs(q[2] - 0.05) + 0.008 * Math.abs(q[3] - 0.2);
  };
  let best = off();
  for (let step = 0.4; step > 0.006; step *= 0.6) for (let again = 0; again < 3; again += 1) for (let i = 0; i < 4; i += 1) for (const d of [step, -step]) {
    const was = q[i]; q[i] = Math.min([0.4, -0.05, 0.7, 1.1][i], Math.max([-2, -2.3, -0.2, -0.5][i], was + d));
    const now = off(); if (now < best) best = now; else q[i] = was;
  }
  off();
  return best;
}

/** `driver`, if it is somebody in particular. */
export function buildRiders(stock, { cold = () => false, driver = null, most = ROOM } = {}) {
  const crowd = buildCrowd(stock, { most, name: 'riders', toneMapped: false });
  const known = new Map(); // car -> who is in it
  let clock = 0; let last = 0;
  function fill(c) {
    const roll = rolling(c.own * 0.97 + 0.01); const seats = seatsOf(c.kind);
    const list = seats.map(([x, y, z], i) => {
      const drives = i === 0;
      if (driver && !drives) return null;
      if (!drives && !roll.chance(c.bus ? 0.55 : c.kind === 'van' ? 0.3 : i === 1 ? 0.34 : 0.1)) return null;
      const who = driver ? { beat: 1 } : somebody(roll, drives ? roll.pick(['man', 'man', 'man', 'woman', 'papa']) : roll.pick(['woman', 'man', 'bebia', 'papa', 'girl', 'boy']), cold());
      const as = driver ? driver() : dress(who, {}, cold());
      const b = { ...atEase(), tall: as.tall, girth: Math.min(1.05, as.girth), beat: who.beat, sat: 1, seat: y, p: new Float32Array(POSE), apart: 0.9 };
      b.p[LEAN] = drives ? -0.1 : -0.16; b.p[NOD] = 0.06;
      const figure = stock.figures.get(as.figure);
      if (drives) reach(figure, b, { x: 0.15, y: 0.25, z: 0.4 });
      else for (let s = 0; s < 2; s += 1) { b.p[ARM + s] = -0.2; b.p[ELBOW + s] = -0.95; b.p[OUT + s] = 0.05; b.p[MORE.rollL + s] = 0.5; }
      return { as, b, x, z, drives };
    });
    return list.filter(Boolean);
  }
  const hips = [0, 0, 0];
  return {
    group: crowd.group, crowd,
    /** Somebody else is to be driving now. */
    change() { known.clear(); },
    begin() { const now = performance.now() / 1000; clock += Math.min(0.1, now - last); last = now; crowd.begin(); },
    /** Whoever is in car `c`, `off` metres away. */
    board(c, off) {
      let all = known.get(c);
      if (!all) { all = fill(c); known.set(c, all); if (known.size > 40) known.delete(known.keys().next().value); }
      const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)];
      for (const { as, b, x, z, drives } of all) {
        if (!drives && off > 24) continue;
        b.x = c.x + x * k + z * s; b.z = c.z + z * k - x * s; b.y = 0.02 + (c.pitch ?? 0) * z; b.yaw = c.yaw; b.t = clock;
        // Eyes on the road, and where it is about to go.
        b.p[TURN] = drives ? Math.max(-0.5, Math.min(0.5, (c.steer ?? 0) * 1.1)) + 0.12 * Math.sin(clock * 0.6 + b.beat) : 0.5 * Math.sin(clock * 0.23 + b.beat);
        const row = crowd.add(as, b, Math.max(off, 9));
        if (row < 0) return;
        const at = crowd.at(row); jointAt(stock.figures.get(as.figure), crowd.rows, at, 'hips', hips);
        for (const i of LEGS) for (let r = 0; r < 3; r += 1) { const o = at + i * 12 + r * 4; for (let j = 0; j < 3; j += 1) crowd.rows[o + j] = crowd.rows[at + HIPS * 12 + r * 4 + j] * 0.02; crowd.rows[o + 3] = hips[r]; }
      }
    },
    end() { crowd.end(); },
  };
}
