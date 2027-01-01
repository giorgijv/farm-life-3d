/* going.js — going somewhere by herself, because she was asked to.
 *
 * Somebody touches the ground, or a thing on it, or a place on the map, and she
 * goes there: round what is in the way (ways.js) as far as that can be seen from
 * where she stands, and by the pavements (walks.js) where it is further. Or
 * they let go of the stick on its mark, and she goes on down the street she is
 * in, round its bends, until she is told otherwise or there is no more of it.
 *
 * There is nothing of three.js here and nothing of the game's: places in, and
 * which way to put the next foot out.
 */
import { buildWays } from './ways.js';

const NEAR = 26; // as far as a way is looked for on the ground itself, in metres
const WIDE = 75; // as far as a path is looked for, by somebody who is in a field
const ROUND = 14; // and round something in the way: past that, only a few steps on
const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** How long a way is, from its first corner to its last. */
export const lengthOf = (way) => way.reduce((all, p, i) => all + (i ? apart(way[i - 1], p) : 0), 0);

/** The way across the ground from `a` to `b`, or as near as it goes. `blocked(x,
    z, room)` as in ways.js; `also(x, z)` for what may not be there tomorrow. It
    is looked for close by, and only if that does not get there in a wider ring:
    out of a yard the way is by the gate, which may be at the other end of it. */
export function across(a, b, blocked, also = null, most = 24) {
  let best = null; let least = Infinity;
  for (const room of [Math.min(7, most), 24]) {
    if (room > most) break;
    const ways = buildWays({
      area: { minX: Math.min(a.x, b.x) - room, maxX: Math.max(a.x, b.x) + room, minZ: Math.min(a.z, b.z) - room, maxZ: Math.max(a.z, b.z) + room },
      blocked, cell: room > 7 || apart(a, b) > 14 ? 0.3 : 0.2,
    });
    const way = ways.find(a, b, also);
    const off = way?.length ? apart(way[way.length - 1], b) : Infinity;
    if (off < least - 0.3) { best = way; least = off; }
    if (least < 1) break;
  }
  return best;
}

/** Over her own ground, which has a net of its own that lies the way the plot does
    (`home(a, b)`, null if either is not on it): the gaps in a yard are narrow, and
    one that lies across it may have no knot in them. Null if it does not get there. */
function overHome(a, b, home) {
  const way = home?.(a, b);
  return way?.length && apart(way[way.length - 1], b) < 0.6 ? way : null;
}

/** By the pavements. On to the web where it can be got on to and off it where it
    can be got off, which may not be where it is nearest: a park has a hedge round
    it, and the web knows where the gaps are. Along it there is no cutting across
    but at the two ends, and there only what is clear. */
function byWeb(a, b, { blocked, also, walks, gate, home }) {
  const reach = (p, by, out = false) => {
    for (const n of walks.near(p.x, p.z, 9, (k) => k.on).slice(0, 24)) {
      if (walks.clear(p, n, 0.26)) return [n, []];
      const way = across(p, n, blocked, by, 7);
      if (way && apart(way[way.length - 1], n) < 0.6) return [n, way];
    }
    // From the middle of a yard the way to the street is by the gate.
    const at = out ? null : gate?.(p);
    const way = at && (overHome(p, at, home) ?? across(p, at, blocked, by));
    const on = way?.length && apart(way[way.length - 1], at) < 0.6 && reach(at, by, true);
    return on ? [on[0], [...way, ...on[1]]] : out ? null : overFields(p, by);
  };
  /* And behind the gardens there are fields, and no path within sight. So the ground is
     gone over from there outwards, until there is one. */
  const overFields = (p, by) => {
    const cell = 0.4; const key = (x, z) => Math.floor(x / cell) * 1e5 + Math.floor(z / cell);
    const paths = new Map(walks.near(p.x, p.z, WIDE, (k) => k.on && k.door === undefined).map((n) => [key(n.x, n.z), n]));
    if (!paths.size) return null;
    let n = null;
    const way = buildWays({ area: { minX: p.x - WIDE, maxX: p.x + WIDE, minZ: p.z - WIDE, maxZ: p.z + WIDE }, blocked, cell }).find(p, (x, z) => { n = paths.get(key(x, z)) ?? null; return !!n && walks.clear({ x, z }, n, 0.26); }, by);
    return way && [n, way];
  };
  /* Into somebody's garden that is shut in all round there is no way: then it is as far
     as the path that is nearest to it. */
  const from = reach(a, also); const inside = from && reach(b, null);
  const to = inside ?? (from && walks.near(b.x, b.z, WIDE * 3, (k) => k.on && k.door === undefined).slice(0, 1).map((n) => [n, []])[0]);
  const web = to && walks.way(from[0], to[0]);
  if (!web) return null;
  let on = 0; let off = web.length - 1;
  if (!from[1].length) for (let i = 1; i < web.length && apart(web[i], a) < 7; i += 1) if (walks.clear(a, web[i])) on = i;
  if (!to[1].length) while (off > on && apart(web[off - 1], b) < 7 && walks.clear(web[off - 1], b)) off -= 1;
  // A gate that is shut is come up to, and not into, though the path goes through it.
  let end = inside ? [...to[1].reverse(), b] : [];
  if (inside && blocked(b.x, b.z, 0)) {
    let k = off; while (k > on && blocked(web[k].x, web[k].z, 0)) k -= 1;
    const before = across(web[k], b, blocked, null, 7);
    if (before?.length && apart(before.at(-1), b) < 1.6) [off, end] = [k, before];
  }
  return [...from[1], ...web.slice(on, off + 1), ...end].map(({ x, z }) => ({ x, z }));
}

/** The way from `a` to `b` wherever they are, or null. `gate(p)`: if that is in a
    yard, where one gets out of it; `home` as above. */
export function wayTo(a, b, { blocked, also = null, walks = null, gate = null, home = null }) {
  const own = overHome(a, b, home);
  if (own) return own;
  const far = walks && apart(a, b) >= NEAR;
  const first = far ? byWeb(a, b, { blocked, also, walks, gate, home }) : across(a, b, blocked, also);
  const ends = (way) => (way?.length ? apart(way[way.length - 1], b) : Infinity);
  if (!walks || ends(first) < 1) return first;
  const other = far ? (apart(a, b) < NEAR * 2 ? across(a, b, blocked, also) : null) : byWeb(a, b, { blocked, also, walks, gate, home });
  return ends(other) < ends(first) - 0.5 ? other : first;
}

/** Where along the web to go next, somebody at `here` going `yaw`, or null where
    it stops. `last` is where they have come from. */
export function onward(here, yaw, last = null) {
  let best = null; let least = Math.PI + 1;
  for (const { to } of here.links) {
    if (to === last || to.links.length < 2) continue; // not in at anybody's gate, nor back
    const turn = Math.abs(wrap(Math.atan2(to.x - here.x, to.z - here.z) - yaw));
    if (turn < least) { best = to; least = turn; }
  }
  return least < 2.6 ? best : null; // sharper than that is back the way she came
}

/** Where she is going, and how far she has got with it. */
export function buildGoing() {
  let to = null;
  const none = { on: false };

  return {
    /** Along `way`, and then `then` (whatever that is to whoever asked). `far` is
        for a long way, that is run and that can be stopped. */
    set(way, { then = null, far = false, face = null, from = null } = {}) { to = way?.length ? { kind: 'way', way: way.map(({ x, z }) => ({ x, z })), then, far, face, stuck: 0, gone: 0 } : null; if (to) to.whole = to.way.reduce((sum, p, i, all) => (i ? sum + apart(all[i - 1], p) : 0), from ? apart(from, to.way[0]) : 0); return !!to; },
    /** Straight on, or along the web from `node`. */
    on(yaw, node = null, last = null) { to = { kind: 'on', yaw, node, last, far: true, stuck: 0, gone: 0 }; },
    stop() { const was = to; to = null; return was; },
    is: () => !!to,
    /** It is not far any more. */
    near() { if (to) to.far = false; },
    far: () => !!to?.far,
    /** How long the whole way was when she set out on it. */
    whole: () => to?.whole ?? Infinity,
    state: () => (to ? { on: true, kind: to.kind, left: to.way?.length ?? null, end: to.way ? { ...to.way[to.way.length - 1] } : null, far: to.far, gone: to.gone, stuck: to.stuck, then: to.then?.is ?? null } : none),
    then: () => to?.then ?? null,
    end: () => (to?.way ? to.way[to.way.length - 1] : null),

    /** Which way to go from `me`, a step of `step` metres: { x, z, left } with
        x and z a direction and `left` how far that is good for, `next` which way it
        goes from there, and `stops` if it does not; or null, there. */
    aim(me, step, look = null) {
      if (!to) return null;
      const by = to.kind === 'way' ? to.way : to.by; // the way there, or round what was in it
      if (by) {
        /* Right up to each corner and not only near it: a gap in a hedge is as
           wide as somebody, and no wider. */
        while (by.length && apart(me, by[0]) < (by.length > 1 ? 0.06 : 0.02)) by.shift();
        if (!by.length && by === to.way) return null;
        if (by.length) {
          const p = by[0]; const d = apart(me, p);
          const next = by[1] ? Math.atan2(by[1].x - p.x, by[1].z - p.z) : null;
          return { x: (p.x - me.x) / d, z: (p.z - me.z) / d, left: d, next, after: next !== null && by === to.way ? lengthOf(by) : Infinity, stops: next === null && by === to.way };
        }
        to.by = null;
      }
      if (to.node) {
        /* A corner is taken a little before it is come to; and whoever looks
           aside at a crossing is looking where they want to go. */
        if (apart(me, to.node) < 0.5 + step) {
          const next = onward(to.node, look ?? to.yaw, to.last);
          if (!next) return null;
          to.yaw = Math.atan2(next.x - to.node.x, next.z - to.node.z);
          to.last = to.node; to.node = next;
        }
        const d = apart(me, to.node);
        return { x: (to.node.x - me.x) / d, z: (to.node.z - me.z) / d, left: Infinity };
      }
      return { x: Math.sin(to.yaw), z: Math.cos(to.yaw), left: Infinity };
    },
    /** Round something that was not there when the way was looked for: `find(a, b)`
        a way to a few steps further along it. False if there is none. */
    round(me, find) {
      if (!to) return false;
      // Towards what is a long way off, some of it: half the town was looked through for the rest.
      const towards = (p) => { const d = apart(me, p); return d < ROUND ? p : { x: me.x + ((p.x - me.x) * 8) / d, z: me.z + ((p.z - me.z) * 8) / d }; };
      if (to.kind === 'on') {
        // As far as the next corner, or a few steps the way she was going.
        const on = to.node ? towards(to.node) : { x: me.x + Math.sin(to.yaw) * 6, z: me.z + Math.cos(to.yaw) * 6 };
        const way = find(me, on);
        if (!way || apart(way[way.length - 1], on) > 2.5) return false;
        to.by = way.map(({ x, z }) => ({ x, z }));
        return true;
      }
      let k = 0;
      while (k < to.way.length - 1 && apart(me, to.way[k]) < 4) k += 1;
      const next = towards(to.way[k]);
      const way = find(me, next);
      if (!way || apart(way[way.length - 1], next) > 1.2) return false;
      to.way.splice(0, next === to.way[k] ? k + 1 : k, ...way.map(({ x, z }) => ({ x, z })));
      return true;
    },
    /** Another go at it: true a few times, until some way has been made; and for half
        a minute if it is something that will go on again, or get up (`held`). */
    again(held = false) {
      if (to.gone - (to.tried ?? -9) > 2.5) to.tries = 0;
      to.tried = to.gone; to.stuck = 0; to.tries = (to.tries ?? 0) + 1;
      return to.tries < (held ? 24 : 6);
    },
    /** To stand still for that long; and whether she still does, `dt` later. */
    wait(seconds) { if (to) to.wait = seconds; },
    waits(dt) { if (!(to?.wait > 0)) return false; to.wait -= dt; return true; },
    /** What came of it: how far she got out of `step`, in `dt`. True when it is
        no use going on. */
    took(went, step, dt) {
      if (!to) return false;
      to.gone += went;
      to.stuck = went < step * 0.3 ? to.stuck + dt : Math.max(0, to.stuck - dt * 2);
      return to.stuck > 0.6;
    },
  };
}
