/* traffic.js — the cars and minibuses of Khoni, and how they are driven.
 *
 * Every street is two lanes, one each way, kept to on the right, and every
 * junction is a set of curves from each lane that comes in to each that goes
 * out. A car is a place on one of those and a speed. It goes as fast as the
 * street is worth and the next bend allows, and never faster than it could
 * stop from before the first thing in the strip of road it is about to
 * drive over. That one rule is most of the driving: queueing, stopping for
 * somebody who has walked out, waiting behind a cow, and not running into
 * her are all it. Who goes first at a junction is the other: one lot at a
 * time through paths that cross, and a side street waits for the main road.
 *
 * As with the people, there are only as many as can be seen, and none comes
 * or goes where she could see it do so: they come in along the roads out of
 * town, and out of streets she is not looking down.
 *
 * What they look like is vehicles.js.
 */
import { buildVehicles, KINDS, PAINT } from './vehicles.js';

const TAU = Math.PI * 2;
const MOST = 13; // on the move at once
const PLAIN = 24; // further than this from the camera, a plainer shape
const REACH = 96; // how far from her they are kept going
const PACE = { highway: 8, main: 6.4, street: 4.3, lane: 2.7, yard: 2.6 };
const EASY = 3.4; // how hard they brake when they have seen it coming
const HARD = 10; // and when they have not
const GAP = 0.95; // what they leave in front of them

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function rolling(seed) {
  let s = seed >>> 0;
  const roll = () => {
    s = (s + 0x9e3779b9) >>> 0;
    let t = s ^ (s >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
  roll.range = (a, b) => a + (b - a) * roll();
  roll.pick = (list) => list[Math.floor(roll() * list.length)];
  roll.from = (list) => {
    let at = roll() * list.reduce((a, e) => a + e[1], 0);
    for (const [k, w] of list) { at -= w; if (at <= 0) return k; }
    return list.at(-1)[0];
  };
  return roll;
}

/* -------------------------------------------------------------------- */
/* Lanes                                                                 */
/* -------------------------------------------------------------------- */

/* Two cars cannot pass in the narrow lanes, not with poles and fences where they
   would pull over: they stood nose to nose at the mouths of them, now and then,
   and held up everyone behind as far as the main road. So those are one way, as
   they are drawn on the map or, these, back along it. The other end of St. Nino
   Street has only a lane to it, and that one is both ways, and one at a time. */
const BACK = new Set(['K-Q', 'Q-R', 'R-S', 'S-sE']);
const SHARED = new Set(['sw-ninB']);

/** A line that can be driven along: its points, how far along each is, and
    the fastest each can be taken at. */
function line(pts, pace) {
  const out = [];
  let s = 0;
  pts.forEach((p, i) => {
    if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    out.push({ x: p.x, z: p.z, s, v: pace });
  });
  for (let i = 1; i < out.length - 1; i += 1) {
    const [a, b, c] = [out[i - 1], out[i], out[i + 1]];
    const turn = Math.abs(wrap(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z)));
    const r = (c.s - a.s) / 2 / Math.max(turn, 1e-4);
    b.v = Math.min(pace, Math.max(0.9, Math.min(Math.sqrt(2.6 * r), 2.2 * r)));
  }
  return { pts: out, length: s };
}

export function layLanes(streets, back = BACK) {
  const lanes = [];
  const into = new Map();
  const from = new Map();
  const file = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  const wide = (id) => Math.max(...streets.nodes[id].edges.map((e) => e.half));
  for (const e of streets.edges) {
    for (const dir of [1, -1]) {
      if (e.yard && dir < 0) continue; // in at one end of the station and out at the other
      if (back && e.cls === 'lane' && !e.beyond && !SHARED.has(e.id) && dir > 0 === back.has(e.id)) continue;
      const [a, b] = dir > 0 ? [e.a, e.b] : [e.b, e.a];
      /* Short of each junction by enough to turn in. Where a road only bends,
         or carries on out of town, there is nothing to stop short of. */
      const trim = (id) => (streets.nodes[id].edges.length > 2 ? wide(id) + 1.4 : streets.nodes[id].edges.length === 2 ? 0.6 : 0.5);
      let [ta, tb] = [trim(a), trim(b)];
      const spare = e.length - 1.5;
      if (ta + tb > spare) { const f = Math.max(0.2, spare / (ta + tb)); ta *= f; tb *= f; }
      const list = dir > 0 ? e.samples : [...e.samples].reverse();
      const along = (q) => (dir > 0 ? q.s : e.length - q.s);
      const o = e.yard ? 0 : e.half * 0.5;
      const at = (q) => ({ x: q.x + q.nx * o * dir, z: q.z + q.nz * o * dir });
      const pts = [];
      for (let i = 0; i < list.length; i += 1) {
        const [p, q] = [list[i], list[i + 1]];
        const s = along(p);
        if (s >= ta && s <= e.length - tb) pts.push(at(p));
        if (!q) continue;
        // The two ends exactly, between samples.
        for (const cut of [ta, e.length - tb]) {
          const t = along(q);
          if (s < cut && cut < t) {
            const f = (cut - s) / (t - s);
            const mix = (k) => p[k] + (q[k] - p[k]) * f;
            pts.push(at({ x: mix('x'), z: mix('z'), nx: mix('nx'), nz: mix('nz') }));
          }
        }
      }
      if (pts.length < 2) continue;
      const lane = { id: lanes.length, edge: e, dir, a, b, cls: e.cls, beyond: e.beyond, next: [], in: [], ...line(pts, PACE[e.cls]) };
      lanes.push(lane);
      file(into, b, lane);
      file(from, a, lane);
    }
  }

  /* The curves through each junction, and which of them cross. */
  for (const [id, list] of into) {
    const node = streets.nodes[id];
    const turns = [];
    for (const l of list) {
      for (const m of from.get(id) ?? []) {
        if (m.edge === l.edge) continue; // no turning round in the road
        const [p, q] = [l.pts.at(-2), l.pts.at(-1)];
        const [u, v] = [m.pts[0], m.pts[1]];
        const [ax, az] = [(q.x - p.x) / (q.s - p.s), (q.z - p.z) / (q.s - p.s)];
        const [bx, bz] = [(v.x - u.x) / (v.s - u.s), (v.z - u.z) / (v.s - u.s)];
        const d = Math.hypot(u.x - q.x, u.z - q.z);
        const h = d * 0.42;
        const pts = [];
        const n = Math.max(2, Math.ceil(d / 0.7));
        for (let i = 0; i <= n; i += 1) {
          const t = i / n;
          const k = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
          pts.push({
            x: q.x * k[0] + (q.x + ax * h) * k[1] + (u.x - bx * h) * k[2] + u.x * k[3],
            z: q.z * k[0] + (q.z + az * h) * k[1] + (u.z - bz * h) * k[2] + u.z * k[3],
          });
        }
        const turn = wrap(Math.atan2(bx, bz) - Math.atan2(ax, az));
        const t = { turn: true, from: l, to: m, node: id, angle: turn, side: turn > 0.5 ? -1 : turn < -0.5 ? 1 : 0, ...line(pts, Math.min(PACE[l.cls], PACE[m.cls])), against: new Set() };
        // Sharp ones only where there is no other way on.
        t.sharp = Math.abs(turn) > 1.95;
        turns.push(t);
        // Into the station is for the minibuses, and nobody turns in there by chance.
        (m.edge.yard ? l.in : l.next).push(t);
      }
    }
    if (node.edges.length > 2) {
      for (const s of turns) {
        for (const t of turns) {
          if (s === t || s.from === t.from) continue;
          if (s.to === t.to || s.pts.some((p) => t.pts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1.8))) s.against.add(t);
        }
      }
    }
  }
  for (const l of lanes) {
    const open = l.next.filter((t) => !t.sharp);
    if (open.length) l.next = open;
  }
  /* Nowhere that only leads to a dead end: there is no turning round there. */
  for (let again = true; again;) {
    again = false;
    for (const l of lanes) {
      if (l.dead || l.beyond) continue;
      l.next = l.next.filter((t) => !t.to.dead);
      if (!l.next.length) { l.dead = true; again = true; }
    }
  }
  return lanes;
}

/* -------------------------------------------------------------------- */
/* What is left standing at the side of the road                         */
/* -------------------------------------------------------------------- */

/** Parked cars: half up on the verge or the pavement, where there is room
    for one and nothing for it to be in the way of. Laid before the people's
    ways are, so that those go round. Where it is `free`, nobody leaves one. */
export function parkCars({ streets, solids, views, homes, centre, besides = [], free }) {
  const roll = rolling(91);
  const out = [...centre.station.parked, ...besides]; // some are where they are for a reason
  for (const { kind, x, z, yaw } of out) {
    const k = KINDS[kind];
    solids.box(x, z, k.wide * 2, k.long * 2, yaw, k.high, 'parked');
    if (k.high > 1.5) views.box(x, z, k.wide * 2, k.long * 2, yaw, k.high, 'parked');
  }
  const keep = [...homes.map((h) => h.gate), ...centre.shops.map((s) => s.door), ...centre.places.map((p) => p.door)];
  /* Nobody leaves one before a gate or where a path comes out: so much of the kerb is kept
     clear to either side of its middle, whatever is how long. */
  const clears = [...keep.map((k) => [k, k.wide ?? 1.4]), ...(centre.ends ?? []).map((k) => [k, k.r + 0.4])];
  const before = (x, z, yaw, long) => clears.some(([k, r]) => { const [dx, dz] = [k.x - x, k.z - z]; const [s, c] = [Math.sin(yaw), Math.cos(yaw)]; return Math.abs(dx * s + dz * c) < long + r && Math.abs(dx * c - dz * s) < 6; });
  const near = (x, z, r) => keep.some((k) => Math.hypot(k.x - x, k.z - z) < r) || out.some((k) => Math.hypot(k.x - x, k.z - z) < 5);
  for (const e of streets.edges) {
    // On the pavement of the wide road, on the grass of the others: a narrow
    // pavement would leave people nowhere to walk.
    if (e.beyond || e.yard || e.id === 'LP1-LP2' || e.cls === 'lane' || e.cls === 'highway' || (e.pave && e.cls !== 'main')) continue;
    for (const side of [1, -1]) {
      for (let i = 3; i < e.samples.length - 3; i += 1) {
        const q = e.samples[i];
        if (q.s < 9 || q.s > e.length - 9) continue;
        if (roll() > (e.cls === 'main' ? 0.17 : 0.09)) continue;
        const kind = roll.from(Object.entries(KINDS).map(([k, v]) => [k, v.parked]));
        const k = KINDS[kind];
        const o = e.half + (e.cls === 'main' ? 0.35 : k.wide + 0.08);
        const x = q.x + q.nx * o * side;
        const z = q.z + q.nz * o * side;
        // Facing the way that side of the road goes, or now and then not.
        const yaw = Math.atan2(q.nz, -q.nx) + (side > 0 ? 0 : Math.PI) + (roll() < 0.15 ? Math.PI : 0);
        if (near(x, z, 3.4) || before(x, z, yaw, k.long)) continue;
        const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
        if ([-1, -0.5, 0, 0.5, 1].some((f) => solids.hit(x + s * k.long * f, z + c * k.long * f, k.wide + 0.25))) continue;
        const other = streets.nearest(x, z, 8, (n) => n === e);
        if (other && other.distance < other.edge.half + 3.2) continue;
        const paint = roll.pick(PAINT[kind]);
        i += 2;
        if (free(x, z)) continue;
        out.push({ kind, x, z, yaw, paint });
        solids.box(x, z, k.wide * 2, k.long * 2, yaw, k.high, 'parked');
        if (k.high > 1.5) views.box(x, z, k.wide * 2, k.long * 2, yaw, k.high, 'parked');
      }
    }
  }
  return out;
}

/* -------------------------------------------------------------------- */

/* By the hour, how many are about near her. */
const OUT = [[0, 2], [5, 2], [7, 8], [9, 11], [17, 11], [20, 9], [22, 5], [24, 2]];
function byHour(hour) {
  for (let i = 1; i < OUT.length; i += 1) {
    const [a, u] = OUT[i - 1];
    const [b, v] = OUT[i];
    if (hour <= b) return u + ((v - u) * (hour - a)) / (b - a);
  }
  return OUT.at(-1)[1];
}

export function buildTraffic({ town, uniforms, parked, seed = 11 }) {
  const { streets, people } = town;
  const lanes = layLanes(streets);
  const roll = rolling(seed);
  const look = buildVehicles(uniforms);
  const cars = [];
  let nextId = 1;
  let empty = false;
  let hour = 12;
  let clock = 0;
  const her = { x: 0, z: 0, foot: true };
  let hers = null;
  let eye = { x: 0, z: 0 };

  /* Where a line has got to, `s` along it. Cars ask near where they last did. */
  function spot(l, s, out) {
    const { pts } = l;
    let i = Math.min(out.i ?? 0, pts.length - 2);
    while (i > 0 && pts[i].s > s) i -= 1;
    while (i < pts.length - 2 && pts[i + 1].s < s) i += 1;
    const [p, q] = [pts[i], pts[i + 1]];
    const f = (s - p.s) / (q.s - p.s || 1);
    out.i = i;
    out.x = p.x + (q.x - p.x) * f;
    out.z = p.z + (q.z - p.z) * f;
    out.v = Math.min(p.v, q.v);
    out.dx = (q.x - p.x) / (q.s - p.s || 1);
    out.dz = (q.z - p.z) / (q.s - p.s || 1);
    return out;
  }
  /* And `d` on from where a car is, over as many lines as that takes. Null
     past the end of what it has decided on. */
  function ahead(c, d, out) {
    let s = c.s + d;
    for (let k = 0; k < c.way.length; k += 1) {
      const l = c.way[k];
      if (s <= l.length || (k === c.way.length - 1 && s < l.length + 0.01)) { out.k = k; out.i = 0; return spot(l, Math.max(0, s), out); }
      s -= l.length;
    }
    return null;
  }
  /* Before it or behind it, on whatever it has just come along. */
  function on(c, d, out) {
    if (c.s + d >= 0) return ahead(c, d, out) ?? spot(c.way.at(-1), c.way.at(-1).length, out);
    let s = c.s + d;
    let l = c.way[0];
    for (const was of c.past) { if (s >= 0) break; l = was; s += was.length; }
    return spot(l, Math.max(0, s), out);
  }
  /* The same, `off` to the left of its line: at right angles to the way the
     line goes hereabouts, not to the one short piece of it that is there. In
     a bend those turn one after another, and it leapt sideways at each. */
  const [e0, e1] = [{}, {}];
  function beside(c, d, off, out) {
    on(c, d, out);
    if (Math.abs(off) < 0.01) return out;
    on(c, d - 1.2, e0); on(c, d + 1.2, e1);
    const [ux, uz] = [e1.x - e0.x, e1.z - e0.z];
    const l = Math.hypot(ux, uz) || 1;
    out.x += (uz / l) * off;
    out.z -= (ux / l) * off;
    return out;
  }
  /* It knows its way as far as it can see, and on from there to somewhere it
     could stand: see mayGo. */
  const standing = (c, l) => l.length >= c.k.long * 2 + 1.2;
  function plan(c) {
    let length = c.way.reduce((a, l) => a + l.length, 0) - c.s;
    while (length < 34 || c.way.at(-1).turn || !standing(c, c.way.at(-1))) {
      const l = c.way.at(-1);
      if (l.beyond && l.dir > 0) break; // on its way out of town
      const list = l.turn ? null : l.next;
      let n;
      if (l.turn) n = l.to;
      else if (!list.length) break;
      else n = roll.from(list.map((t) => [t, { highway: 4, main: 4, street: 1.6, lane: 0.35 }[t.to.cls] * (Math.abs(t.angle) < 0.5 ? 1.5 : 1)]));
      c.way.push(n);
      length += n.length;
    }
  }

  /* How far it is to a thing in the road from a point: to a person or an
     animal, from the round of them; to anything with wheels, from its own
     outline, corners and all. For a while cars were round as well, circles
     down the middle, and about once an hour one that had stopped at an angle
     had a corner clipped. */
  const outline = (of, x, z, yaw, wide, long) => ({ x, z, of, hx: wide, hz: long, c: Math.cos(yaw), s: Math.sin(yaw) });
  function gap(o, x, z) {
    const [dx, dz] = [x - o.x, z - o.z];
    if (!o.hz) return Math.hypot(dx, dz) - o.r;
    const u = Math.abs(dx * o.c - dz * o.s) - o.hx;
    const v = Math.abs(dx * o.s + dz * o.c) - o.hz;
    return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v);
  }
  const against = (a, b) => Math.cos(a.yaw - b.yaw) < -0.5;
  const behind = (a, b) => a !== b && (a.way[0] === b.way[0] ? a.s < b.s : a.way.includes(b.way[0]));

  const at = {};
  function put(l, s, kind, more = {}) {
    const k = KINDS[kind];
    const p = spot(l, s, {});
    const c = {
      id: nextId, kind, k, way: [l], s, v: 0, x: p.x, z: p.z, yaw: Math.atan2(p.dx, p.dz), paint: roll.pick(PAINT[kind]),
      roll: 0, steer: 0, brake: 0, blink: 0, off: 0, wantOff: 0, held: 0, holds: [], left: new Map(), mood: roll.range(0.86, 1.12), pitch: 0, stop: null, claim: null, why: '', past: [], ...more,
      solid: { x: p.x, z: p.z, hx: k.wide, hz: k.long, c: 1, s: 0, h: k.high, id: 'traffic' },
    };
    nextId += 1;
    plan(c);
    c.v = Math.min(p.v, PACE[l.cls]) * 0.8;
    settle(c, 0);
    cars.push(c);
    return c;
  }
  function settle(c, dt) {
    // Drawn from its two axles, so that it swings through a bend as cars do.
    const wb = c.k.long * 0.6;
    const f = beside(c, wb, c.off, {});
    const b = beside(c, -wb, c.off, {});
    const yaw = Math.atan2(f.x - b.x, f.z - b.z);
    const turn = wrap(yaw - c.yaw);
    c.yaw = yaw;
    c.x = (f.x + b.x) / 2;
    c.z = (f.z + b.z) / 2;
    if (dt > 0) {
      const want = c.v > 0.3 ? clamp((turn / dt) * (c.k.long * 1.3) / Math.max(c.v, 1), -0.55, 0.55) : c.steer;
      c.steer += (want - c.steer) * Math.min(1, dt * 8);
    }
    Object.assign(c.solid, { x: c.x, z: c.z, c: Math.cos(yaw), s: Math.sin(yaw) });
  }

  /* ---- Who goes first ------------------------------------------------- */

  const held = new Map(); // junction -> the turns being made there now
  const major = (l) => l.cls === 'main' || l.cls === 'highway';
  /* Two junctions with a piece of street between them too short to stand in
     are both its own, or neither: one that stopped in there, for a dog, had
     its nose over the second line already, and went on from it unasked. By the
     bazaar there are six in a row, and it is all of them or none. For a while
     one that was refused the third gave back the second and forgot the fourth,
     and stood at the line with a junction in its pocket that the one it was
     waiting for was waiting for. The town was at a standstill from there to
     both ends of it, and stayed so. */
  function straightAfter(c, t) {
    const i = c.way.indexOf(t);
    return i >= 0 && !standing(c, t.to) ? c.way[i + 2] : null;
  }
  function mayGo(c, t) {
    if (c.holds.includes(t)) return true; // and with it all that had to come with it
    const taken = [];
    for (let n = t; n; n = straightAfter(c, n)) {
      if (c.holds.includes(n)) continue;
      if (!itsTurn(c, n)) { for (const h of taken) letGo(c, h); return false; }
      taken.push(n);
    }
    return true;
  }
  /** Is there anybody coming the other way in it, or with leave to? */
  const met = (c, l) => cars.some((o) => o !== c && [o.way[0], ...o.holds.map((h) => h.to)].some((k) => k.edge === l.edge && k.dir !== l.dir));
  function itsTurn(c, t) {
    if (!t.against.size && streets.nodes[t.node].edges.length <= 2) return true;
    const now = held.get(t.node) ?? [];
    if (now.some((h) => h.by === c && h.turn === t)) return true;
    const bars = now.filter((h) => h.by !== c && t.against.has(h.turn));
    /* Should it ever come to that again, somebody waves somebody else on: what
       is kept by one that is going nowhere, and is not in it, is given up. */
    const idle = (o) => c.waited > 30 && o.waited > 20 && !o.way[0].turn;
    if (bars.some((h) => !idle(h.by))) return false;
    for (const h of bars) { tally.waved += 1; for (const k of [...h.by.holds]) if (h.by.way.includes(k)) letGo(h.by, k); }
    /* Somebody let out of a side street, by the next who has a mind to: a main
       road with enough on it has no gap in it all day. A minibus sooner: there are
       people waiting for it, who see it stand there. */
    if (c.waited < 1 && cars.some((o) => o !== c && o.waited > (o.bus ? 10 : 25) && o.waited < 60 && o.why === 'junction' && o.way[1]?.node === t.node && t.against.has(o.way[1]) && !o.holds.length)) return false;
    if (t.to.cls === 'lane' && met(c, t.to)) return false;
    // One that is out on the wrong side has the whole of it to itself.
    if (now.some((h) => h.by !== c && h.by.claim)) return false;
    /* Room on the far side to get right across: behind whoever is standing
       there, and at the end of the queue there would be if everyone who has
       been let into that street already had to stop in it. Two that had each
       followed another in, at either end of the same thirteen metres, were
       each in the way of what the other was behind. */
    const out = t.to;
    if (cars.some((o) => o !== c && o.way[0] === out && o.s < c.k.long * 2 + o.k.long + 1.2 && o.v < 1)) return false;
    if (standing(c, out) && out.length < 40) {
      let left = out.length - c.k.long * 2 - 1.2;
      for (const o of cars) if (o !== c && (o.way[0] === out || (o.way[0].turn && o.way[0].to === out) || o.holds.some((h) => h.to === out))) left -= o.k.long * 2 + 1.4;
      if (left < 0) return false;
    }
    /* From a side street, or turning across the main road: not in front of
       anyone on it who would have to brake. Nobody waits for ever. */
    if (c.waited < 14) {
      const minor = !major(t.from) && [...t.against].some((h) => major(h.from));
      const across = major(t.from) && t.side < 0;
      for (const o of cars) {
        if (o === c || !o.way[0] || o.way[0].turn) continue;
        const n = o.way[1];
        if (!n?.turn || n.node !== t.node || !t.against.has(n)) continue;
        const d = o.way[0].length - o.s;
        const soon = d < Math.max(5, o.v * 2.6);
        if (!soon || o.v < 0.4) continue;
        if (minor && major(o.way[0])) return false;
        if (across && major(o.way[0]) && n.side >= 0) return false;
      }
    }
    if (!held.has(t.node)) held.set(t.node, []);
    held.get(t.node).push({ by: c, turn: t, at: clock });
    c.holds.push(t);
    return true;
  }
  function letGo(c, t) {
    const list = held.get(t.node);
    if (list) held.set(t.node, list.filter((h) => h.by !== c || h.turn !== t));
    c.holds = c.holds.filter((k) => k !== t);
  }

  /** Been over it since it asked for it. */
  const done = (c, t) => c.left.get(t) >= held.get(t.node).find((h) => h.by === c && h.turn === t)?.at;

  /* ---- One car, one step ----------------------------------------------- */

  const [p1, p2, p3] = [{}, {}, {}];
  /* How far on it would be before it could be back in its own lane, with all
     of it in: past whatever is in the way, and with a space there. */
  function backIn(c, things) {
    const { k } = c;
    const need = k.long * 2 + 1.4;
    let since = null;
    let met = false;
    for (let d = k.long * 0.5; d < 24; d += 0.5) {
      const p = ahead(c, d, p1);
      if (!p) return null;
      if (things.some((o) => gap(o, p.x, p.z) < k.wide + 0.12)) { met = true; since = null; continue; }
      since ??= d;
      if (met && d - since > need) return since + k.long + 1.2;
    }
    return null;
  }
  /* Is that short of the next junction, and behind everyone who will be
     waiting at it? If not the junction has to be its own before it starts:
     one that was still out on the wrong side when it got there stood in the
     way of whoever was turning in, who was in the way of it. */
  function short(c, back) {
    const l = c.way[0];
    const alone = (t) => !(held.get(t.node) ?? []).some((h) => h.by !== c);
    if (l.turn) return alone(l);
    let left = l.length - c.s - back - c.k.long;
    const queue = cars.filter((o) => o !== c && o.way[0] === l && o.s > c.s);
    for (const o of queue) left -= o.k.long * 2 + 1.4;
    const t = c.way[1];
    if (left > 0 || !t?.turn) return true;
    /* Nor out on the left into a left turn, where there is no room inside the
       bend: straight on, then, or right. */
    const tight = (n) => n.side < 0 && Math.abs(n.angle) > 0.5;
    if (tight(t) && !c.bus) {
      const other = l.next.filter((n) => !tight(n));
      if (other.length && !c.holds.includes(t)) { c.way.length = 1; c.way.push(roll.pick(other)); plan(c); }
      return false;
    }
    return !queue.length && alone(t) && mayGo(c, t);
  }
  /* And that much of the other side of the road is its own until then:
     whoever is coming waits at the far end of it. Without this the two of
     them met beside whatever it was, and neither could ever move again. */
  function claim(c, off, long) {
    const pts = [];
    for (let d = 0; d < long + c.k.long + 1.5; d += 0.9) {
      if (!ahead(c, d, p1)) break;
      const { x, z } = beside(c, d, off, p2);
      pts.push({ x, z, r: c.k.wide, claim: c });
    }
    c.claim = { long, pts };
  }

  function drive(c, dt, things) {
    plan(c);
    const { k } = c;
    const top = PACE[c.way[0].turn ? c.way[0].to.cls : c.way[0].cls] * c.mood;
    // Taking care, while it is out of its lane.
    let want = Math.abs(c.off) > 0.3 ? Math.min(top, 3.4) : top;
    c.why = '';
    /* Down the road it is about to use, as far as it would take to stop and
       some more: slower for a bend, and stopped before a thing. */
    const far = clamp((c.v * c.v) / (2 * EASY) + 6, 7, 26);
    const mine = (o) => o.of !== c && (!o.claim || (o.claim !== c && against(o.claim, c))) && (!o.place || behind(c, o.place));
    const close = things.filter((o) => Math.hypot(o.x - c.x, o.z - c.z) < far + k.long + 3 && mine(o));
    let room = Infinity;
    let first = null;
    for (let d = 0; d <= far; d += 0.55) {
      const p = ahead(c, k.long + d - 0.3, p1);
      if (!p) break;
      want = Math.min(want, Math.sqrt((p.v * c.mood) ** 2 + 2 * EASY * d));
      if (first) continue;
      const { x, z } = Math.abs(c.off) < 0.01 ? p : beside(c, k.long + d - 0.3, c.off, p2);
      for (const o of close) {
        if (gap(o, x, z) > k.wide + 0.1) continue;
        first = o;
        room = d - 0.3;
        break;
      }
      // Out of its lane there are parked cars and trees as well: back in for those.
      if (!first && Math.abs(c.off) > 0.15 && d < 7 && town.solids.hit(x, z, k.wide + 0.08)) { c.wantOff = 0; first = { of: 'solid' }; room = d - 0.3; }
    }
    /* The line at the next junction, unless it is its turn. */
    let s = c.way[0].length - c.s - k.long;
    let line = Infinity; // how far off it is, if it may not go over it
    for (let i = 1; i < c.way.length && s < far; i += 1) {
      const t = c.way[i];
      if (t.turn && s > -0.6) {
        const line1 = Math.max(0, s);
        if (line1 < (c.v * c.v) / (2 * EASY) + 5 && !mayGo(c, t)) {
          line = line1;
          if (line1 < room - GAP) { room = line1 + GAP; first = first ?? { of: 'junction' }; c.why = 'junction'; }
          break;
        }
      }
      s += t.length;
    }
    // A minibus and its stop. Once there it is there, wherever its lane ends.
    if (c.stop?.in) {
      want = 0;
      c.why = 'stop';
      c.stop.t += dt;
      /* For somebody who waved it down it waits longer, as long as they are
         there to get on. */
      const for1 = hailed > clock && her.foot && c.stop.t < 30 && Math.hypot(her.x - c.x, her.z - c.z) < 14;
      if (c.stop.t > c.stop.wait && !for1) c.stop = c.then?.length ? c.then.shift() : null;
    } else if (c.stop) {
      const d = stopIn(c);
      if (d !== null && d < 0.4) c.stop.in = true;
      if (d !== null && d < far && d < room - GAP) { room = Math.max(0, d) + GAP; c.why = 'stop'; }
    }
    /* Out on the wrong side it goes no further than it said it would: if it
       cannot get back in yet, it waits there to. */
    if (c.claim && c.wantOff) {
      const left = c.claim.long - c.out;
      if (left < room - GAP) { room = Math.max(0, left) + GAP; c.why = 'merge'; }
    }
    if (room < Infinity) {
      if (!c.why) c.why = first.of === hers ? 'hers' : first.of?.kind ? 'car' : first.what ?? 'thing';
      want = Math.min(want, Math.sqrt(2 * EASY * Math.max(0, room - GAP)));
    }
    c.room = room;
    const was = c.v;
    if (want > c.v) c.v = Math.min(want, c.v + k.pull * dt * (c.v < 2 ? 1 : 0.75));
    else c.v = Math.max(want, c.v - (room - 0.35 < (c.v * c.v) / (2 * EASY * 1.6) ? HARD : EASY * 1.25) * dt);
    if (c.v < 0.04 && want < 0.1) c.v = 0;
    /* However long the step, not through anything. */
    if (room < Infinity) c.v = Math.min(c.v, Math.max(0, room - 0.25) / Math.max(dt, 0.016));
    c.brake += ((c.v < was - 0.02 || c.v < 0.05 ? 1 : 0) - c.brake) * Math.min(1, dt * 12);
    c.pitch += (clamp((was - c.v) / dt, -3, 6) * -0.0045 - c.pitch) * Math.min(1, dt * 7);
    c.waited = c.v < 0.3 ? (c.waited ?? 0) + dt : 0;

    /* Stuck behind something that is not going to move: out round it, if
       there is nothing coming. */
    const nose = first?.of?.k && against(first.of, c) && first.of.v < 0.3; // to nose, where a lane is narrow
    const slow = first && c.v < 0.8 && ((first.of === hers && (hers?.speed ?? 0) < 0.1) || first.what || nose);
    c.held = slow ? c.held + dt : Math.max(0, c.held - dt * 0.5);
    if (c.held > (first?.what === 'person' || first?.what === 'her' ? 4 : 2.2) && !c.wantOff) {
      const l = c.way[0];
      const { half, pave } = l.turn ? l.from.edge : l.edge;
      const spare = half / 2 - k.wide; // either side of it, in its own lane
      /* Out on the other side of the road: how far, before there is somewhere
         to get back in; and is anyone coming who would be there first? */
      const back = nose ? null : backIn(c, things.filter(mine));
      const coming = !back || cars.some((q) => {
        const along = (q.x - c.x) * Math.sin(c.yaw) + (q.z - c.z) * Math.cos(c.yaw);
        const far = Math.hypot(q.x - c.x, q.z - c.z);
        if (q === c || along < -2) return false;
        // Or going the same way, and still out there itself.
        return against(q, c) ? far < back + 5 + q.v * (back / 3 + 1.5) : Math.abs(q.off) > 0.3 && far < back + 5;
      });
      /* As little out of its way as will do: over in its own lane, on to the
         grass where there is grass, or round by the other side. */
      const most = l.turn ? 1.1 : half * 1.02 + (pave ? 0 : 0.75);
      for (let o = 0.4; o <= most + 0.3 && !c.wantOff; o += 0.3) {
        for (const side of [1, -1]) {
          const off = side * Math.min(o, most);
          if (side < 0 ? o > spare + (pave ? 0 : 0.6) : o > spare + 0.1 && coming) continue;
          let clear = true;
          for (let d = 0; d < 9 && clear; d += 0.6) {
            if (!ahead(c, k.long + d, p1)) break;
            const { x, z } = beside(c, k.long + d, off, p2);
            clear = !close.some((q) => gap(q, x, z) < k.wide + 0.14) && !town.solids.hit(x, z, k.wide + 0.1);
          }
          const over = side > 0 && o > spare + 0.1;
          if (clear && over && !short(c, back)) continue;
          if (clear) {
            c.wantOff = off;
            c.out = 0;
            if (over) claim(c, off, back);
            break;
          }
        }
      }
    }
    /* What it went round has gone, and there is something else where it is now:
       as you were. It had moved over for a dog, and then stood for a minute and
       a half against somebody on the kerb. */
    if (c.wantOff && !c.claim && c.held > 3) {
      let free = true;
      for (let d = 0; d < 5 && free; d += 0.6) { const p = ahead(c, k.long + d, p1); free = !p || !close.some((q) => gap(q, p.x, p.z) < k.wide + 0.14); }
      if (free) { c.wantOff = 0; c.held = 0; }
    }
    if (c.wantOff) {
      c.out += c.v * dt;
      // Back in, once there is nothing where it would be: sooner before a junction.
      let past = c.out > (c.way[0].turn || c.way[0].length - c.s < 5 ? 2 : 5);
      for (let d = -k.long - 0.6; d < k.long + 3 && past; d += 0.6) {
        const p = c.s + d >= 0 && ahead(c, d, p1);
        if (p) past = !close.some((q) => gap(q, p.x, p.z) < k.wide + 0.1);
      }
      if (past) c.wantOff = 0;
      // Or on again, if somebody has got into the space it was going to have.
      else if (c.claim && c.why === 'merge' && c.waited > 1.5) {
        const back = backIn(c, things.filter(mine));
        if (back && short(c, back)) { c.out = 0; claim(c, c.wantOff, back); }
      }
    }
    /* Nose to nose with hers, and she would go on: it backs away and lets her by, and
       so does whoever is close behind it. And so does one of any two, after a while: sooner the one that is not to go first. */
    const foe = first?.claim ?? first?.of;
    if (foe && c.waited > 2 && (foe === hers ? hers.wants : c.waited > (c.claim ? 25 : 9) && foe.waited > 9 && against(foe, c) && roll() < dt)) c.gives = clock + 4;
    if (c.gives > clock) {
      const { x, z } = beside(c, -k.long - 0.7, c.off, p3);
      const by = things.find((o) => !o.claim && mine(o) && gap(o, x, z) < k.wide + 0.1);
      c.v = 0; c.wantOff = c.off; // and not round her: that is where she wants to be
      if (by?.of?.k) by.of.gives = clock + 2;
      else if (!by && room < 4 && (c.s > dt || c.past.length) && !town.solids.hit(x, z, k.wide)) {
        c.s -= dt; c.roll -= dt / 0.27;
        if (c.s < 0) { const l = c.past.shift(); c.way.unshift(l); c.s += l.length; }
      }
    }
    const ease = clamp(c.wantOff - c.off, -dt * Math.max(0.9, c.v * 0.6), dt * Math.max(0.9, c.v * 0.6));
    c.off += ease;
    if (c.claim && !c.wantOff && Math.abs(c.off) < 0.3) c.claim = null;
    // To let it start: it swings out as it moves off. But not over a line that it is waiting at.
    if (c.wantOff && line > 0.3 && Math.abs(c.off) < Math.abs(c.wantOff) * 0.8 && c.v < 0.5) c.v = Math.max(c.v, 0.5);

    /* Its speed is its own, not that of the line it is off to one side of:
       round the outside of a bend it has further to go. */
    let further = 1;
    if (Math.abs(c.off) > 0.3) {
      beside(c, -0.4, c.off, p2); beside(c, 0.4, c.off, p3);
      further = Math.max(0.6, Math.hypot(p3.x - p2.x, p3.z - p2.z) / 0.8);
    }
    c.s += (c.v / further) * dt;
    c.roll = (c.roll + (c.v * dt) / 0.27) % TAU;
    while (c.way.length > 1 && c.s > c.way[0].length) {
      c.s -= c.way[0].length;
      const was = c.way.shift();
      c.past = [was, ...c.past.slice(0, 2)];
      if (was.turn) c.left.set(was, clock);
      // Into a junction that is not its own, which is luck until two of them are.
      if (c.way[0].turn) for (const t of [c.way[0], straightAfter(c, c.way[0])]) if (t?.against.size && !c.holds.includes(t)) {
        tally.uninvited += 1; // once in a day and a night of it, as far as anybody has seen; and so it is written down how that was
        tally.how = { bus: !!c.bus, kind: c.kind, v: c.v, s: c.s, why: c.why, waited: c.waited, next: t !== c.way[0], holds: c.holds.length, off: c.off, way: c.way.slice(0, 5).map((l) => (l.turn ? 'turn' : +l.length.toFixed(1))) };
      }
      if (!was.turn) for (const t of c.holds) if (!c.way.includes(t)) letGo(c, t);
    }
    /* Clear of the junction once its tail is, and that also where its way comes
       back to it. One that went round and round the lanes by the park had each of
       the three of them ahead of it again, and never gave one back. */
    if (c.s > k.long + 0.4) for (const t of c.holds) if (!c.way.includes(t) || done(c, t)) letGo(c, t);
    const l = c.way[0];
    if (l.beyond && l.dir > 0 && c.s > l.length - 1) c.gone = true;
    /* Signalling, for the next turn that is one. */
    const t = l.turn ? l : c.way[1];
    c.blink = c.why === 'stop' ? 1 : t?.turn && (l.turn || l.length - c.s < 13) ? t.side : Math.sign(-c.wantOff);
    settle(c, dt);
  }

  /* ---- The minibus ------------------------------------------------------ */

  /* It comes in on one main road and goes out on the other, and stops at the
     shelter on the way, on whichever side of the road it is going down; and at the
     one by the corner of St. Nino Street, if it comes by there. Every
     other one comes by the bus station first: off the highway, down the street
     to it, along the platform, and back out to the main road by the way it came. */
  const callsAt = (shelter, place) => lanes.filter((l) => !l.beyond && major(l)).map((l) => {
    let best = null;
    for (const p of l.pts) {
      const d = Math.hypot(p.x - shelter.x, p.z - shelter.z);
      if (!best || d < best.d) best = { d, s: p.s, lane: l, x: p.x, z: p.z };
    }
    return best && { ...best, place };
  }).filter((b) => b && b.d < 15).sort((a, b) => a.d - b.d);
  const calls = callsAt(town.centre.stop, 'bazaar');
  const corner = callsAt(town.centre.corner, 'corner');
  /** All the stops there are on a way, one after another. */
  const allOn = (way, at) => { const by = corner.find((c) => way.includes(c.lane)); return by ? [...at, by].sort((p, q) => way.indexOf(p.lane) - way.indexOf(q.lane) || p.s - q.s) : at; };
  const stops = calls.slice(0, 1);
  const other = calls.find((c) => c.lane.dir !== stops[0]?.lane.dir && c.lane.edge === stops[0]?.lane.edge) ?? calls.find((c) => c.lane.dir !== stops[0]?.lane.dir);
  if (other) stops.push(other);
  const depot = town.centre.station;
  const platform = lanes.filter((l) => l.edge.yard).map((l) => {
    const p = l.pts.reduce((a, q) => (Math.hypot(q.x - depot.x, q.z - depot.z) < Math.hypot(a.x - depot.x, a.z - depot.z) ? q : a));
    return { d: Math.hypot(p.x - depot.x, p.z - depot.z), s: p.s, lane: l, x: p.x, z: p.z, place: 'station' };
  })[0] ?? null;
  const TO_STATION = new Set(['KB-HB', 'BI-KB', 'BO-BI', 'wK-BO']);
  function stopIn(c) {
    let s = -c.s;
    for (const l of c.way) {
      if (l === c.stop.at.lane) return s + c.stop.at.s;
      s += l.length;
    }
    return null;
  }
  /* The whole of its way, by the bigger roads: in from out of town, along
     past the shelter, and out again somewhere else. */
  function between(from, to, byStation = false) {
    const best = new Map([[from, { d: 0, by: null }]]);
    const open = [from];
    while (open.length) {
      open.sort((a, b) => best.get(b).d - best.get(a).d);
      const l = open.pop();
      if (l === to) break;
      for (const t of byStation ? [...l.next, ...l.in] : l.next) {
        if (!major(t.to) && !(byStation && (t.to.edge.yard || TO_STATION.has(t.to.edge.id)))) continue;
        const d = best.get(l).d + t.length + t.to.length;
        if (d < (best.get(t.to)?.d ?? Infinity)) { best.set(t.to, { d, by: [l, t] }); open.push(t.to); }
      }
    }
    if (!best.has(to)) return null;
    const out = [to];
    for (let at = best.get(to); at.by; at = best.get(at.by[0])) out.unshift(...at.by);
    return out;
  }
  const routes = [];
  for (const call of stops) {
    for (const l of lanes.filter((k) => k.beyond && k.dir < 0 && major(k))) {
      for (const m of lanes.filter((k) => k.beyond && k.dir > 0 && major(k))) {
        if (l.edge === m.edge) continue;
        const [p, q] = [between(l, call.lane), between(call.lane, m)];
        if (!p || !q) continue;
        const way = [...p, ...q.slice(1)];
        // Not one that goes out past where it came in.
        if (new Set(way.map((k) => k.edge ?? k)).size === way.length) routes.push({ way, call, calls: allOn(way, [call]) });
      }
    }
  }
  const byStation = [];
  if (platform) {
    for (const l of lanes.filter((k) => k.beyond && k.dir < 0 && major(k))) {
      for (const m of lanes.filter((k) => k.beyond && k.dir > 0 && major(k))) {
        for (const call of stops) {
          const legs = l.edge !== m.edge && [between(l, platform.lane, true), between(platform.lane, call.lane, true), between(call.lane, m, true)];
          if (!legs || legs.some((k) => !k)) continue;
          const way = [...legs[0], ...legs[1].slice(1), ...legs[2].slice(1)];
          // Back along the street it came by, but never twice the same way.
          if (new Set(way).size === way.length) byStation.push({ way, call: platform, calls: allOn(way, [platform, call]) });
        }
      }
    }
  }
  let busAt = 6;
  const SOON = 160; // as far as it goes in twenty seconds
  let hailed = 0;
  let from = 'bazaar'; // where she waved
  let sent = 0;
  const callsBy = (c, place) => c.bus && !c.gone && c.stop && (!place || c.stop.at.place === place || c.then.some((s) => s.at.place === place));
  const calling = (place) => cars.find((c) => callsBy(c, place)) ?? null;
  /** How far one has still to go to where she waits; and the nearest of them, if any is on its way there. */
  function offBy(c, place) {
    let s = -c.s;
    for (const l of c.way) {
      const at = [c.stop, ...c.then].find((k) => k.at.place === place && k.at.lane === l);
      if (at) return s + at.at.s;
      s += l.length;
    }
    return Infinity;
  }
  const farOff = (place) => Math.min(Infinity, ...cars.filter((c) => callsBy(c, place)).map((c) => offBy(c, place)));
  /** Where on its way it is when she waves: round some corner, a minute's drive short of
      her at the most, and where she does not see it come out of nothing. */
  function onItsWay(way, call) {
    let left = call.s;
    for (let i = way.indexOf(call.lane); i >= 0; i -= 1) {
      const l = way[i];
      if (i < way.indexOf(call.lane)) left += l.length;
      if (!l.edge) continue;
      for (let s = Math.min(left - 70, l.length - KINDS.van.long - 5); s > 4; s -= 6) {
        const p = spot(l, s, {});
        if (!seen(p.x, p.z) && room(p.x, p.z)) return { way: way.slice(i), s };
      }
    }
    return null;
  }
  /** `by`: past the station, or not; one and then the other if nobody says. */
  function sendBus(by = null) {
    if (!routes.length) return null;
    const wanted = hailed > clock ? from : by;
    // Waved for, it comes down the side of the road the shelter is on.
    const near = wanted === 'corner' ? [...routes, ...byStation].filter((r) => r.calls.includes(corner[0])) : routes.filter((r) => r.call === stops[0]);
    const past = byStation.length && (wanted ? wanted === 'station' : sent % 2 === 1);
    const { way, calls: all } = roll.pick(past ? byStation : wanted && near.length ? near : routes);
    // It is let start late, and does not stop at what it has not passed then.
    const at = hailed > clock ? all.slice(Math.max(0, all.findIndex((c) => c.place === from))) : all;
    const short = hailed > clock ? onItsWay(way, at[0]) : null;
    const l = way[0];
    // Not on top of whatever is on that road already.
    let s0 = l.length * 0.45;
    while (s0 > 4 && cars.some((c) => c.way[0] === l && Math.abs(c.s - s0) < 7)) s0 -= 4;
    if (!short && s0 <= 4) return null;
    sent += 1;
    const [stop, ...then] = at.map((call) => ({ at: call, wait: call.place === 'station' ? roll.range(12, 18) : roll.range(7, 11), t: 0 }));
    return put((short?.way ?? way)[0], short?.s ?? s0, 'van', { paint: '#e8d35a', bus: true, way: [...short?.way ?? way], stop, then });
  }

  /* ---- Coming and going -------------------------------------------------- */

  const shown = { near: 0, far: 0 }; // drawn in the last picture, in full and plainly
  let tidyAt = 0;
  let filled = false;
  const tally = { came: 0, went: 0, inSight: 0, uninvited: 0, waved: 0 };
  const seen = (x, z) => people.seen(x, z, 104);
  function gone(c) {
    c.gone = true;
    for (const t of [...c.holds]) letGo(c, t);
    if (c.way[0].beyond && c.way[0].dir > 0) return; // over the horizon
    tally.went += 1;
    if (seen(c.x, c.z)) tally.inSight += 1;
  }
  /** Is there nothing where a car is to be put down? A cow counts. */
  const room = (x, z) => !(cars.some((c) => Math.hypot(c.x - x, c.z - z) < 8) || people.close(x, z, 3) || town.strays?.close(x, z, 5) || (hers && Math.hypot(hers.x - x, hers.z - z) < 9));
  function another(filling) {
    // Of the lanes there are some of about her: the town is far longer than she sees.
    const about = lanes.filter((q) => { if (q.dead) return false; const m = spot(q, q.length / 2, {}); return Math.hypot(m.x - her.x, m.z - her.z) < REACH + 40 + q.length / 2; });
    if (!about.length) return null;
    for (let k = 0; k < 16; k += 1) {
      const l = roll.from(about.map((q) => [q, q.beyond ? (q.dir < 0 ? 40 : 0) : q.length * { highway: 2.4, main: 2.6, street: 0.8, lane: 0.12, yard: 0 }[q.cls]]));
      if (l.cls === 'lane' && met(null, l)) continue;
      const s = l.beyond ? l.length * roll.range(0.1, 0.6) : roll.range(1.5, Math.max(1.6, l.length - 4));
      const p = spot(l, s, {});
      const d = Math.hypot(p.x - her.x, p.z - her.z);
      if (d > (l.beyond ? REACH + 40 : REACH - 22) || d < (filling ? 12 : 24)) continue;
      if (!filling && !l.beyond && seen(p.x, p.z)) continue;
      if (!room(p.x, p.z)) continue;
      const kind = roll.from(Object.entries(KINDS).map(([q, v]) => [q, q === 'van' ? 0.4 : v.often]));
      // With room to stop at the junction in front of it, if it has to.
      if (l.next.length && l.length - s < KINDS[kind].long + 4.5) continue;
      if (!filling) { tally.came += 1; if (!l.beyond && seen(p.x, p.z)) tally.inSight += 1; }
      return put(l, s, kind);
    }
    return null;
  }

  function step(dt) {
    clock += dt;
    if (clock > tidyAt && !empty) {
      tidyAt = clock + 0.7;
      for (const c of cars) {
        const d = Math.hypot(c.x - her.x, c.z - her.z);
        const l = c.way[0];
        if (c.bus || (l.beyond && l.dir < 0)) continue; // on its way in
        if (d > REACH + 24 || ((d > REACH - 8 || c.waited > 25) && !seen(c.x, c.z))) gone(c);
      }
      // And a minibus too, if it has stood there for a minute and a half.
      for (const c of cars) if (!c.gone && c.waited > 90 && !seen(c.x, c.z)) gone(c);
      const about = cars.filter((c) => !c.bus && !c.gone).length;
      if (about < Math.min(MOST - 1, byHour(hour))) another(false);
      if (hailed > clock) { if (!calling(from)) sendBus(); } else if (clock > busAt && hour > 6 && hour < 22 && !cars.some((c) => c.bus)) { busAt = clock + roll.range(35, 70); sendBus(); }
    }
    /* Everything there is to drive into. */
    const things = [];
    for (const c of cars) {
      if (c.gone) continue;
      things.push(outline(c, c.x, c.z, c.yaw, c.k.wide, c.k.long));
      if (!c.claim) continue;
      things.push(...c.claim.pts);
      // Nor does anyone behind it come up on the inside while it is out there.
      for (const d of [-c.k.long * 0.7, 0, c.k.long * 0.7]) {
        const p = c.s + d >= 0 && ahead(c, d, {});
        if (p) things.push({ x: p.x, z: p.z, r: c.k.wide, place: c });
      }
    }
    if (hers) things.push(outline(hers, hers.x, hers.z, hers.heading, hers.wide, hers.long));
    if (her.foot) things.push({ x: her.x, z: her.z, r: 0.42, what: 'her' });
    people.each((p) => things.push({ x: p.x, z: p.z, r: 0.34, what: 'person' }));
    town.strays?.each((b) => things.push({ x: b.x, z: b.z, r: b.wide, what: b.kind }));
    for (const c of cars) if (!c.gone) drive(c, dt, things);
    for (let i = cars.length - 1; i >= 0; i -= 1) if (cars[i].gone) { for (const t of [...cars[i].holds]) letGo(cars[i], t); cars.splice(i, 1); }
  }

  /* Which side of the middle of its street it is on, and how far: right is
     more than nought. */
  function laneOff(c) {
    const l = c.way[0];
    if (l.turn || l.edge.yard) return null; // the way through the station has only the one side
    const q = l.edge.samples.reduce((b, k) => (Math.hypot(k.x - c.x, k.z - c.z) < Math.hypot(b.x - c.x, b.z - c.z) ? k : b));
    return ((c.x - q.x) * q.nx + (c.z - q.z) * q.nz) * l.dir;
  }

  let beaming = 0;
  let beams = [];
  let coaches = null; // coachwork.js's, once there are any
  let crowd = null; // and somebody to sit in them
  const api = {
    meshes: look.meshes,
    /** From now on these are what is drawn, and there is somebody in them. */
    refine(made) { coaches = made; api.meshes = [...look.meshes, ...made.group.children]; },
    seat(made) { crowd = made; },
    /** How many cars' headlamps are to be real ones, and which those are. */
    beam(n) { beaming = n; },
    beams: () => beams,
    triangles: look.triangles,
    lanes, parked, cars, stops, platform,
    arrive() { cars.length = 0; held.clear(); filled = false; busAt = clock + 6; hailed = 0; },
    /** None at all, for looking at the roads without them. */
    clear(off) { empty = off; cars.length = 0; held.clear(); filled = off; for (const l of [look, coaches, crowd]) { l?.begin(); l?.end(); } },
    /** For people.js and for her car: every one of them, as a thing on wheels. */
    list: () => cars.map((c) => ({ kind: c.kind, x: c.x, z: c.z, heading: c.yaw, speed: c.v, long: c.k.long, wide: c.k.wide, solid: c.solid, careful: true, stopped: c.waited > 0.4, waited: c.waited, bus: c.bus ? c : null })),
    /** The nearest few, as solids for her to walk round. */
    near(x, z, r = 5) { return cars.filter((c) => Math.abs(c.x - x) < r && Math.abs(c.z - z) < r).map((c) => c.solid); },
    update(dt, now) {
      hour = now.hour;
      const lit = uniforms.uLamp.value > 0.02 ? 1 : 0;
      Object.assign(her, now.her);
      hers = now.herCar;
      if (!filled) { filled = true; for (let k = 0; k < byHour(hour); k += 1) another(true); }
      let left = Math.min(dt, 0.6);
      while (left > 1e-4) { const d = Math.min(left, 0.08); left -= d; step(d); }
      for (const c of cars) c.lights = lit;
      api.look(now.camera);
    },
    look(camera) {
      eye = camera.position;
      const flash = (performance.now() / 380) % 2 < 1 ? 1 : 0;
      shown.near = shown.far = 0;
      look.begin(); coaches?.begin(); crowd?.begin();
      const show = (c, more) => {
        const d = Math.hypot(c.x - eye.x, c.z - eye.z);
        if (d > 100 || !people.inPicture(c.x, c.z, 0.12, 3)) return;
        if (d < 3 && eye.y < KINDS[c.kind].high + 0.3 && gap(outline(c, c.x, c.z, c.yaw, KINDS[c.kind].wide, KINDS[c.kind].long), eye.x, eye.z) < 0.25) return; // nor from inside one
        const far = d > PLAIN;
        shown[far ? 'far' : 'near'] += 1;
        const as = { far, off: d, kind: c.kind, x: c.x, z: c.z, yaw: c.yaw, paint: c.paint, ...more };
        look.add({ ...as, body: !coaches });
        if (!coaches) return;
        // Its own number, for how it is looked after: from where it stands, or from who it is.
        const own = c.own ??= Math.abs(Math.sin((c.id ?? c.x * 3.1 + c.z * 7.7) * 12.9898) * 43758.547) % 1;
        coaches.add({ ...as, own, muck: 0.12 + 0.75 * own * own + (c.kind === 'truck' ? 0.2 : 0), snow: c.id ? 0 : 1 });
        if (crowd && c.id && d < 34) crowd.board(c, d);
      };
      /* Where there is a card to do it, the nearest few light what is really in
         front of them (lamps.js), and only the rest have it painted on the road. */
      const lamps = beaming ? cars.filter((c) => c.lights).map((c) => [Math.hypot(c.x - eye.x, c.z - eye.z), c])
        .filter(([d, c]) => d < 60 && people.inPicture(c.x + Math.sin(c.yaw) * 8, c.z + Math.cos(c.yaw) * 8, 0.3, 12))
        .sort((a, b) => a[0] - b[0]).slice(0, beaming).map(([, c]) => c) : [];
      beams = lamps.map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, long: c.k.long }));
      if (hers?.shows ?? hers) look.shade(hers.x, hers.z, hers.heading, hers.wide, hers.long);
      for (const c of parked) show(c, c.pitch ? { pitch: c.pitch } : {});
      for (const c of cars) show(c, { roll: c.roll, steer: c.steer, lights: c.lights, beams: !lamps.includes(c), brake: c.brake, blink: flash * c.blink, pitch: c.pitch });
      look.end(); coaches?.end(); crowd?.end();
    },
    sendBus,
    /** One standing along the platform already, with whoever came in it just got down.
        In a while it goes on to the bazaar, as every other one does. */
    setDown() {
      const from = byStation.length ? roll.pick(byStation) : null;
      if (!from) return null;
      const way = from.way.slice(from.way.indexOf(platform.lane));
      const [stop, ...then] = from.calls.map((call) => ({ at: call, wait: call.place === 'station' ? 7 : roll.range(7, 11), t: 0 }));
      const c = put(platform.lane, platform.s, 'van', { paint: '#e8d35a', bus: true, way, stop: { ...stop, in: true }, then });
      c.v = 0;
      return c;
    },
    /** Which lanes are driven one way and which both; and what cannot be got to, or
        out of, by whoever comes in on one of the big roads. */
    ways() {
      const live = lanes.filter((l) => !l.dead);
      const flood = (from, next) => { const all = new Set(from); for (const l of all) for (const k of next(l)) all.add(k); return all; };
      const on = (l) => [...l.next, ...l.in].map((t) => t.to);
      const got = flood(live.filter((l) => l.beyond && l.dir < 0), on);
      const out = flood(live.filter((l) => l.beyond && l.dir > 0), (l) => live.filter((k) => on(k).includes(l)));
      const lost = (set) => [...new Set(live.filter((l) => !set.has(l)).map((l) => l.edge.id))];
      const narrow = live.filter((l) => l.cls === 'lane' && !l.beyond);
      const shared = narrow.filter((l) => l.dir > 0 && narrow.some((k) => k.edge === l.edge && k.dir < 0)).map((l) => l.edge.id);
      return { shared, oneWay: narrow.map((l) => l.edge.id).filter((id) => !shared.includes(id)), noWayIn: lost(got), noWayOut: lost(out) };
    },
    /** Two vans where they can only just pass: one standing at the end of a lane,
        and one with leave to turn into it. How long till they are by each other, at
        every place where that can be, and `most` if they never are. */
    meetings(most) {
      const took = [];
      for (const l of lanes.filter((k) => k.cls === 'lane' && !k.dead && !k.beyond && standing({ k: KINDS.van }, k))) {
        for (const t of lanes.flatMap((o) => o.next).filter((k) => k.node === l.b && k.to.edge === l.edge)) {
          api.clear(true);
          put(l, l.length - KINDS.van.long, 'van', { bus: true }).v = 0;
          const from = t.from;
          const b = put(from, Math.max(0.5, from.length - KINDS.van.long - 1), 'van', { bus: true, way: [from, t] });
          mayGo(b, t);
          const a = cars[0];
          let s = 0;
          while (s < most && (a.way[0] === l || [from, t].includes(b.way[0]) || (b.way[0] === t.to && b.s < 9))) { step(0.08); s += 0.08; }
          took.push({ where: `${l.edge.id} by ${from.edge.id}`, s, a: [a.off, a.why, a.waited], b: [b.off, b.why, b.waited] });
        }
      }
      api.clear(false);
      return took;
    },
    /** One that goes the shortest way round a block, beginning in that street, and
        round it again: every junction it leaves is ahead of it still. It has a way to
        keep to, as a minibus has, whatever it meets. */
    sendRound(id) {
      const l = lanes.find((k) => k.edge.id === id);
      const by = new Map([[l, []]]);
      for (const [a, way] of by) {
        for (const t of a.next) {
          if (t.to === l) return put(l, l.length * 0.4, 'jeep', { bus: true, way: [...way, a, t, ...way, a, t, l] }).id;
          if (!by.has(t.to)) by.set(t.to, [...way, a, t]);
        }
      }
      return null;
    },
    room,
    /** She has waved for the minibus: one comes, whatever the hour, to `place`. One that is
        only just coming into town is not waited for: that takes it two minutes. */
    hail(place = 'bazaar') {
      hailed = clock + 90; from = place;
      for (const c of cars) if (callsBy(c, place) && offBy(c, place) > SOON && !seen(c.x, c.z)) gone(c); // there can be two of them
    },
    /** While she is asked where to, it stays: but not for ever. */
    wait(c, seconds = 15) { if (c.stop) c.stop.wait = Math.max(c.stop.wait, c.stop.t + seconds); },
    hailed: (place) => hailed > clock && from === place, // and at another one it can be waved for again
    /** The minibus, if it is standing at its stop within reach of (x, z). */
    boarding: (x, z, r = 4.4) => cars.find((c) => c.bus && c.stop?.in && c.v < 0.3 && Math.hypot(c.x - x, c.z - z) < r) ?? null,
    coming: (place) => farOff(place) < SOON,
    state: () => cars.map((c) => ({
      id: c.id, kind: c.kind, x: c.x, z: c.z, yaw: c.yaw, v: c.v, cls: c.way[0].turn ? 'turn' : c.way[0].cls, edge: c.way[0].edge?.id ?? null, dir: c.way[0].dir ?? 0,
      off: c.off, lane: laneOff(c), why: c.why, waited: c.waited, keeps: c.holds.filter((t) => t !== c.way[0] && c.way.includes(t)).length,
      late: c.s > c.k.long + 0.6 ? c.holds.filter((t) => done(c, t)).length : 0, // clear of it, and has it still
      blink: c.blink, brake: c.brake, lights: c.lights ?? 0, bus: !!c.bus, stopped: c.stop?.t ?? 0, long: c.k.long, wide: c.k.wide, high: c.solid.h, soon: ahead(c, 10, {}), // where it is about to be
    })),
    /* Two in the middle of a junction at once, on paths that cross: what
       giving way is for, asked of where they are and not of who was let go. */
    crossing: () => cars.filter((c) => c.way[0].turn && cars.some((o) => o.id > c.id && o.way[0].turn && c.way[0].against.has(o.way[0]))).length,
    report: () => ({ shown: { ...shown }, shades: look.shades(), cars: cars.length, parked: parked.length, routes: routes.length, byStation: byStation.length, lanes: lanes.length, dead: lanes.filter((l) => l.dead).length, triangles: look.triangles, coaches: coaches?.count() ?? null, ...tally }),
  };
  return api;
}
