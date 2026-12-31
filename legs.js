/* legs.js — how somebody gets under way, comes round and comes to a stand; and
 * feet that stay where they were put.
 *
 * She used to be at her full four metres a second in the first picture and at
 * none at all in the last, and went the way she was asked before she had turned
 * to it: half a metre of skidding at each start, and a slide sideways round each
 * corner. Nobody could have said what was wrong with it, only that it was.
 *
 *   buildLegs()   how fast she is going and which way she faces, a moment on
 *   buildFeet()   where her feet are, from where the walk would have them
 *
 * Nothing here knows what there is to walk into. It says how far and which way,
 * and is told what came of it.
 */

import { aheadOf, dutyOf, leadsBy, runOf, strideNow } from './gait.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Metres a second, each second: getting up to a pace, and down from it. It was twice
    as much, and she went off like something on rails and stopped like something that
    has been switched off. */
export const GATHER = 7;
export const SLOW = 10;
/** A brisk walk, in metres a second. More than that is running. */
export const WALK = 1.8;
/** And coming to a stand from there, gentler: it takes them a step. */
export const EASES = 5.5;
/** How fast to go for how far the stick is pushed, 0 to 1, where `full` is as fast
    as it gets: two gears. For most of the way it is a walk, and near the edge of the
    ring she breaks into a run; what there is in between is over in a moment. */
export function gear(push, full) {
  const k0 = full / 4.2; const walk = Math.min(full, WALK * Math.min(k0, Math.sqrt(k0))); const m = clamp(push, 0, 1);
  if (m <= 0.66) return (walk * m) / 0.66;
  const k = clamp((m - 0.66) / 0.14, 0, 1);
  return m < 0.8 ? walk + (full * 0.8 - walk) * k * k * (3 - 2 * k) : full * m;
}
/** Between four walls all of it is a walk, and past the ring she hurries: nobody
    runs round a kitchen table. */
export const indoors = (push, hurry, full) => (hurry ? 3 : 2) * Math.min(1, full / 4.2) * clamp(push / 0.85, 0, 1);
/** And with `far` metres to go by herself: nobody runs across a room. */
export const forTheWay = (far, full) => (far < 5 ? gear(0.66, full) : full);
/** Radians a second: no quicker round than that. Right about in two thirds of a second. */
export const TURN_RATE = 6.5;
const COMES = 10; // how keenly she comes round: the higher, the sooner
const JOLT = 60; // and how soon she is at it, in radians a second, each second: her head is there first
const PIECE = 1 / 60;
const G = 9.8;

export const wrapped = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** How much of her pace she keeps while she still has `off` to turn: all of it for
    a bend, and hardly any for going back the way she came. */
export const through = (off) => { const k = clamp((Math.abs(wrapped(off)) - 0.35) / 1.35, 0, 1); return 1 - 0.92 * k * k * (3 - 2 * k); };

/** And how much of it round a corner in a way that is known, which she sees coming. */
export const corner = (off) => { const k = clamp(Math.abs(wrapped(off)) / 1.9, 0, 1); return 1 - 0.7 * k * k * (3 - 2 * k); };

/** How fast somebody may still be going with `left` metres to go to where they
    have to be down to `then`. It leaves them something in hand. */
export function inTimeFor(left, then = 0) {
  const [a, b, w] = [2 * SLOW * 0.8, 2 * EASES * 0.8, WALK * WALK]; // off a run, off a walk
  const far = (then <= WALK ? (then * then) / b : w / b + (then * then - w) / a) + Math.max(0, left); // from there to a stand
  return far <= w / b ? Math.sqrt(far * b) : Math.sqrt(w + (far - w / b) * a);
}

/** Something that hangs on a spring, `dt` later: `s` is { x, v }, `to` where it would come
    to rest, `w` how stiff the spring is, in radians a second, and `z` how much it is held
    back: with less than 1 it goes past, and comes back. This is what it comes to and not
    the sum of small steps, so it is the same for any number of pictures a second. */
export function spring(s, to, w, z, dt) {
  const d = s.x - to;
  if (z >= 1) { const e = Math.exp(-w * dt); const a = s.v + w * d; s.x = to + (d + a * dt) * e; s.v = (s.v - w * a * dt) * e; return s.x; }
  const q = w * Math.sqrt(1 - z * z); const e = Math.exp(-z * w * dt); const a = (s.v + z * w * d) / q; const [c, n] = [Math.cos(q * dt), Math.sin(q * dt)];
  s.x = to + e * (d * c + a * n); s.v = e * ((a * q - z * w * d) * c - (d * q + z * w * a) * n);
  return s.x;
}
const loose = () => ({ x: 0, v: 0 });
/** Getting down to something, and up again: `s` hangs on a spring, and says how far down
    they are. Down by the time that what they stooped for is done, which is in half a
    second, and up as they go on from there. It was down and up in that half second, like
    a toy on a string. */
export const stoops = (s, at, dt) => Math.max(0, spring(s, at ? 0.9 : 0, at ? 11 : 9, 1, dt));

/** A stair of `n` rises, each `run` deep, from `top` down to the ground. `s` is how far down along it,
    from the edge of what it goes up to. How high whoever is there is, taken all in all; and where a
    foot goes that would be put there: on the middle of a tread, and no way over the edge of anything. */
export function flight(top, n, run) {
  const rise = top / n; const end = (n - 1) * run; const o = { s: 0, y: 0 };
  /* As high as each tread is over the middle of it, and by its first edge still on what is before that: steps may be as deep as they like.
     And there is no corner at either end of it for anybody's head to go round. */
  const long = (end + 0.26) / n; const soft = Math.min(n > 1 ? 1 : 0.5, 0.26 / long); const from = (k) => (k < -soft ? 0 : k < soft ? (k + soft) ** 2 / (4 * soft) : k);
  return {
    end, run, rise, up: (s) => { const k = (s + 0.13) / long; return top - rise * (k < n / 2 ? from(k) : n - from(n - k)); },
    /** `way`: with the toes down it (1) or up it (-1). It is the ankle that is asked for, and there is more of a foot before that than behind. */
    tread(s, way) {
      const i = clamp(Math.ceil((s + 0.05 * way) / run), 0, n); o.y = top - rise * i;
      o.s = i < 1 ? Math.min(s, -0.10 - 0.05 * way) : i < n ? (i - 0.5) * run - 0.05 * way : Math.max(s, end + 0.13 - 0.05 * way); return o;
    },
  };
}
/** How high up Khoni's streets are laid, from the flat they lie on, and so everybody's feet. */
export const GROUND = 0.06;
/** How fast one goes there at the most, up and down: more than that is falling. */
export const [UPSTAIRS, DOWNSTAIRS] = [1.6, 1.15];

export function buildLegs() {
  const me = { v: 0, w: 0, off: 0, wasV: 0, goal: 0 }; // how fast, how fast round, how much there is to turn yet; and how fast she means to go
  /* And what is to be seen of that: nobody is one piece. Leaning into a bend, and
     forwards to get going, comes a moment after; the arms are left behind, and swing
     on when the rest has stopped; and the head is there first. */
  const [lean, push, arms, look] = [loose(), loose(), loose(), loose()];
  let was = null;

  const pace = (want, dt) => { me.v = want > me.v ? Math.min(want, me.v + GATHER * dt) : Math.max(want, me.v - (me.v > WALK ? SLOW : EASES) * dt); };
  /* Like a door on a good closer: it starts gently, and it does not bang. */
  function round(facing, to, dt) {
    const off = wrapped(to - facing); me.off = off;
    let more = COMES * COMES * off - 2 * COMES * me.w; if (more * me.w >= 0) more = clamp(more, -JOLT, JOLT);
    me.w = clamp(me.w + more * dt, -TURN_RATE, TURN_RATE);
    // Not past it, whatever a slow machine makes of the sum.
    if (Math.abs(me.w * dt) > Math.abs(off) && me.w * off > 0) { me.w = off / dt; }
    return facing + me.w * dt;
  }
  const each = (dt, does) => { const n = Math.max(1, Math.ceil(dt / PIECE - 1e-6)); for (let i = 0; i < n; i += 1) does(dt / n); };

  return {
    speed: () => me.v, goal: () => me.goal,
    /** What leaning she does: into a bend, and forwards as she gets going. */
    lean: () => lean.x, push: () => push.x,
    /** How far behind her arms have been left, or ahead of her. */
    arms: () => arms.x,
    /** Where her head has got to already. */
    ahead: () => look.x,
    still() { me.v = 0; me.w = 0; me.off = 0; me.goal = 0; },
    /** Put down somewhere else, she does not arrive there running. */
    from(at) { if (was && Math.hypot(at.x - was.x, at.z - was.z) > 0.6) this.still(); },
    /** Where she came to in the end, `dt` later, of the `meant` metres. Up against
        something she is not going as fast as she would like; and in at a door,
        which is a long way in no time, she stands. */
    came(at, dt, meant = 0) {
      const got = was ? Math.hypot(at.x - was.x, at.z - was.z) : 0;
      if (got > meant + 0.3) this.still();
      else if (meant > 0 && dt > 1e-4 && got < meant * 0.6) me.v = Math.min(me.v, Math.max(1, got / dt));
      was = { x: at.x, z: at.z };
    },
    /** With the stick: `want` metres a second, `to` which way. She goes where she
        faces, and faces where she is asked to as soon as she can. */
    steer(facing, to, want, dt) {
      let [x, z] = [0, 0]; me.goal = want;
      each(dt, (d) => {
        facing = round(facing, to, d);
        pace(want * through(to - facing), d);
        x += Math.sin(facing) * me.v * d; z += Math.cos(facing) * me.v * d;
      });
      return { x, z, facing };
    },
    /** By herself, along a way that is known: `to` is which way it goes here, and
        for how many metres (`left`); `next` which way after that, or null, and how far it is
        from there to where she stands still (`after`); `stops` if that is the end of it. How far she gets in `dt`, and how much of it that
        took: no further than `left`. */
    along(facing, to, want, dt, { left = Infinity, next = null, after = Infinity, stops = false } = {}) {
      me.goal = Math.min(want, inTimeFor(stops ? left : left + after)); let [far, took] = [0, 0]; const most = next !== null ? Math.min(want * corner(next - to), inTimeFor(after)) : stops ? 0 : null;
      const n = Math.max(1, Math.ceil(dt / PIECE - 1e-6)); const d = dt / n;
      for (let i = 0; i < n && far < left; i += 1) {
        // She looks into a corner before she is at it.
        const near = next === null ? 0 : clamp(1 - (left - far) / 0.7, 0, 1);
        facing = round(facing, to + (near && wrapped(next - to) * 0.5 * near), d);
        const v = want * through(wrapped(to - facing) * 0.8);
        pace(Math.max(0.5, most === null ? v : Math.min(v, inTimeFor(left - far, most))), d);
        const k = Math.min(1, (left - far) / (me.v * d));
        far = k < 1 ? left : far + me.v * d; took += d * k;
      }
      return { far, facing, took: Math.min(took, dt) };
    },
    /** Let go of: she does not stop dead. How far she still goes. */
    ease(dt) { let far = 0; me.goal = 0; each(dt, (d) => { pace(0, d); far += me.v * d; }); me.w *= Math.exp(-12 * dt); me.off = 0; return far; },
    /** Standing, and turning to something. */
    face(facing, to, dt) { each(dt, (d) => { facing = round(facing, to, d); }); return facing; },
    /** Once a picture, for whoever draws her. */
    seen(dt) {
      if (!(dt > 0)) return;
      const on = clamp((me.v - me.wasV) / dt / G, -1, 1); me.wasV = me.v;
      spring(lean, clamp((-me.v * me.w) / G * 0.30, -0.17, 0.17), 9, 0.8, dt);
      spring(push, clamp(on * 0.20, -0.10, 0.15), 10, 0.55, dt);
      spring(arms, clamp(on * 0.20, -0.14, 0.14), 7, 0.35, dt);
      spring(look, clamp(me.off * 0.75, -0.95, 0.95), 24, 1, dt);
    },
  };
}

/* -------------------------------------------------------------------- */
/* Feet                                                                  */
/* -------------------------------------------------------------------- */

/** Somebody `b` (as in gait.js) who has `gone` that many metres in `dt`, at
    `speed`, and means to be at `goal`, and has `turned` that far: how much of a walk
    that is, how much of a run, and how far through it they are. */
export function stepOut(b, dt, speed, gone, still = false, goal = speed, turned = 0, at = null) {
  const near = (v, to, how) => v + (to - v) * (1 - Math.exp(-how * dt));
  /* On a stair, or with the next step on to one: which way it goes, and how many treads at a
     time. Up it is two, unless they take their time or that is more than legs are long; and
     nobody goes down like that. */
  const st = at?.stair; const way = st ? Math.sin(at.yaw) * st.x + Math.cos(at.yaw) * st.z : 0; const on = st && Math.abs(way) > 0.5 && st.s > (way > 0 ? -0.6 : -0.35) && st.s < st.f.end + (way > 0 ? 0.05 : 0.45);
  const c = b.climbs ??= { x: 0, v: 0 }; b.climb = clamp(spring(c, on ? -Math.sign(way) : 0, 14, 1, dt), -1, 1); if (Math.abs(b.climb) < 0.002) b.climb = 0;
  if (on) { const one = (2 * st.f.run) / Math.abs(way); const to = way < 0 && speed > 0.9 && one < 0.8 ? 2 * one : Math.min(one, 1.6); b.tread = Math.abs(b.climb) < 0.2 || !b.tread ? to : near(b.tread, to, 12); }
  const go = still ? 0 : Math.min(1, speed / 0.9);
  /* Who is off to run does not walk first, faster and faster: it is a run from the
     second step on. And going slower they are back at a walk only when they are slow. */
  const runs = runOf(Math.max(speed, Math.min(goal, speed + 1.7))) * (1 - Math.abs(b.climb));
  // The first step is taken from where they stand: one foot under them, and the other on its way past it.
  if (b.stride < 0.05 && speed > 0.05) { const run = runs; const half = dutyOf(run) * aheadOf(run); b.phase = Math.abs(b.phase - half - 0.5) < 0.25 ? half + 0.5 : half; }
  b.speed = near(b.speed, speed, speed > b.speed ? 18 : 10);
  // Nor is a walk a run from one picture to the next.
  const r = b.quick ??= { x: runs, v: 0 }; if (b.stride < 0.05) { r.x = runs; r.v = 0; } b.run = Math.min(1, Math.max(0, spring(r, runs, 14, 1, dt)));
  let more = gone / strideNow(b); let to = go;
  // Turning takes steps as well, for all that it gets nobody anywhere: three of them right about.
  if (go > 0.15) more = Math.max(more, Math.min(turned * 0.26, dt * 1.6));
  // Slowing down is done with steps that get shorter, and not with slower and slower ones.
  if (goal < speed - 0.2 && b.stride > 0.3) more = Math.max(more, dt * (1.05 + 0.3 * b.run));
  /* Come to a stand: the step they are in is finished, and if that one ends with a foot
     out in front there is one more, a short one, that brings the other up beside it.
     Only then is it no walk any more. */
  b.last ??= null;
  if (go > 0.4 || still) b.last = null;
  else if (b.last === null && b.stride > 0.2) { const left = 1 - ((b.phase * 2) % 1); b.last = left < 0.4 ? left + 1 : left; } // how many steps that is
  if (b.last > 0) { more = Math.min(b.last / 2 + 1e-4, Math.max(more, dt * 1.3)); b.last -= more * 2; to = Math.min(1, Math.max(go, 0.1 + 0.8 * Math.max(0, b.last))); }
  const s = b.eased ??= { x: b.stride, v: 0 }; s.x = b.stride; b.stride = Math.min(1, Math.max(0, spring(s, to, to > b.stride ? 17 : 14, 1, dt)));
  b.phase = (b.phase + more) % 1;
  /* And they stand with that foot ahead that has come to be there. With the same one
     always ahead, every third time it had to take a step back. */
  b.first ??= b.leads ??= leadsBy(b.beat); if (b.stride > 0.22 && b.feet) b.first = b.feet.apart() > 0 ? 1 : -1;
  b.leads += (b.first - b.leads) * (1 - Math.exp(-9 * dt));
}

/* A walk that is drawn from how fast somebody is going has its feet on the
   ground only while that does not change. So the ground keeps hold of them: a
   foot that has come down stays there until the walk takes it up again; and
   somebody who has stopped, or turns where they stand, brings their feet under
   them one at a time, as people do. */
const STRETCH = 0.24; // further from where the walk wants it than this, it gives
const BEHIND = 0.45; // and further from under them than this: they would have to go down on a knee for it
const MORE = 0.10; // or by so much further than the walk has it
const APART = 0.055; // and stood still, this much is not worth a step
const JUST = 0.11; // nor is this much, as they have just come to a stand
const OVER = 0.12; // for they stand where their feet have stopped, up to so far from where they are
const STEP = 0.26; // which takes this long
const TWIST = 0.6; // as far as a leg goes round over its foot
const ease = (t) => t * t * (3 - 2 * t);

export function buildFeet() {
  // Where each is; where it was picked up (or how far from where the walk has it); how far from where it ought to be; and
  // how far it is turned from the way they face: it does not go round with them while they stand on it.
  const feet = [0, 1].map(() => ({ is: 'none', x: 0, z: 0, fx: 0, fz: 0, ox: 0, oz: 0, t: 0, from: 0, high: 0, up: 0, slack: APART, off: 0, turn: 0, left: 0, had: 1, drags: false, u: -1, anew: false, y: 0, y0: 0, aims: false, tx: 0, tz: 0, ty: 0 }));
  let [bx, bz, sin, cos, dt, stops, was, round] = [0, 0, 0, 1, 0, false, 0, 0];
  const to = { x: 0, z: 0 }; const [ox, oz] = [{ x: 0, v: 0 }, { x: 0, v: 0 }]; // where they stand, from where they are
  const low = { x: 0, v: 0 };
  /* Where a foot goes that would be put at (x, z): there, or on the tread that is there; and how high that is. */
  let [stair, way, base] = [null, 0, 0]; const spot = { x: 0, y: 0, z: 0 };
  const lands = (x, z) => {
    spot.x = x; spot.z = z; spot.y = base; if (!stair) return spot;
    const s = stair.s + (x - bx) * stair.x + (z - bz) * stair.z; const t = stair.f.tread(s, way);
    spot.x += (t.s - s) * stair.x; spot.z += (t.s - s) * stair.z; spot.y = t.y; return spot;
  };
  const out = { x: 0, y: 0, z: 0, on: 1, turn: 0 }; const over = { x: 0, z: 0 };
  return {
    /** Somebody at (x, z) facing `yaw`, `seconds` after the last time. Not to be
        held on to at all: sat down, or carried off. `last`: they are coming to a
        stand, or have. */
    at(x, z, yaw, seconds, free = false, last = false, on = null) {
      if (free || Math.hypot(x - bx, z - bz) > 0.9) { for (const f of feet) f.is = 'none'; to.x = to.z = ox.x = oz.x = ox.v = oz.v = low.x = low.v = 0; }
      [bx, bz, sin, cos, dt, stops, round, was] = [x, z, Math.sin(yaw), Math.cos(yaw), seconds, last, wrapped(yaw - was), yaw];
      if (!stops) to.x = to.z = 0;
      const had = stair; stair = on; way = on ? sin * on.x + cos * on.z : 0; base = on ? on.f.up(on.s) : 0; if (!had !== !on) for (const f of feet) f.y = f.y0 = lands(f.x, f.z).y;
      spring(ox, to.x, 11, 1, dt); spring(oz, to.z, 11, 1, dt);
      over.x = cos * ox.x - sin * oz.x; over.z = sin * ox.x + cos * oz.x;
    },
    /** To their side and ahead, how far they are over from there to have their feet under them. */
    over: () => over,
    /** The hips have to come down by `need` for what they stand on to be reached: that
        is there and then, or on a stair as soon as may be, and up again as a knee does it. */
    sink(need) { if (stair && need > low.x) spring(low, need, 24, 1, dt); else if (need >= low.x) { low.x = need; low.v = 0; } else spring(low, need, 12, 1, dt); return low.x; },
    /** Foot `s` is `u` of the way round, and a walk like this one has it on the ground for
        `duty` of that: how much of it this time. One that would have to be dragged along is
        picked up there and then, if they have another to stand on or are at a run. */
    leaves(s, u, duty, run) {
      const f = feet[s]; f.anew = u < f.u; f.u = u; if (f.is === 'up' && u >= f.left && !f.anew) return f.left;
      f.left = f.is === 'down' && f.drags && u > duty * 0.3 && (run > 0 || feet[1 - s].is === 'down') ? Math.min(u, duty) : duty; f.had = f.left / duty; f.drags = false; return f.left;
    },
    had: (s) => feet[s].had,
    /** Foot `s`, that the walk would put at (x, z) from the middle of them, ahead
        being z: how far from there it is to be, and how much higher, how far round
        (`turn`), and whether it is `on` the ground. `down`: the walk has it on the ground; `w` how far through
        the air it is if not; `go` how much of a walk it is; (x0, z0) where it is when
        they stand; `zl` how far ahead of where they are now it will come down. */
    hold(s, x, z, down, w, go, x0 = x, z0 = z, zl = z) {
      const f = feet[s]; const other = feet[1 - s];
      const [px, pz] = [bx + cos * x + sin * z, bz - sin * x + cos * z]; // on the ground
      const [qx, qz] = [bx + cos * x0 + sin * z0, bz - sin * x0 + cos * z0];
      const walks = go > 0.22;
      if (f.is === 'none') { f.is = 'down'; ({ x: f.x, y: f.y, z: f.z } = lands(px, pz)); f.slack = APART; f.turn = f.ox = f.oz = 0; f.u = -1; f.anew = false; }
      let up = 0; let gives = 0;
      if (walks) {
        /* Where few pictures are drawn a foot has come down, or been up and down again, since the last
           of them. It is not still where it was then: it is where the walk has put it since. */
        const late = f.is === 'up' ? 1 - ease(Math.min(1, (1 - f.from) / Math.max(0.15, 0.92 - f.from))) : 0;
        if (f.anew || (down && f.is === 'up')) { f.x = px + ox.x * (1 - late) + f.fx * late; f.z = pz + oz.x * (1 - late) + f.fz * late; if (stair) { const t = f.aims && !f.anew ? { x: f.tx, y: f.ty, z: f.tz } : lands(px, pz); f.x = t.x; f.z = t.z; f.y = t.y; } f.aims = false; f.ox = f.x - px; f.oz = f.z - pz; if (f.anew && f.is === 'down') f.turn = round; if (!down) f.is = 'down'; }
        if (down) {
          f.is = 'down'; f.slack = JUST; let [dx, dz] = [f.x - px, f.z - pz];
          const d = Math.hypot(dx, dz); const most = stops ? 0.45 : STRETCH;
          let k = d > most ? most / d : 1; const far = Math.hypot(f.x - bx, f.z - bz) - Math.max(BEHIND, Math.hypot(x, z) + MORE); if (far > 0) k = Math.min(k, Math.max(0, 1 - far / d));
          if (k < 1) { dx *= k; dz *= k; f.x = px + dx; f.z = pz + dz; gives = Math.min(0.03, d * (1 - k)); f.drags = true; }
          if (stair) f.y += (lands(f.x, f.z).y - f.y) * (1 - Math.exp(-24 * dt)); // it may have been in the middle of being put somewhere
          // That one stays, and they come to stand over it.
          if (stops && other.is === 'up') { [dx, dz] = [f.x - qx, f.z - qz]; const m = Math.min(1, OVER / Math.max(1e-6, Math.hypot(dx, dz))); to.x = dx * m; to.z = dz * m; }
        } else {
          if (f.is !== 'up') { f.is = 'up'; f.from = w; f.fx = f.ox; f.fz = f.oz; f.y0 = f.y; f.aims = false; } // from here on, how far off it was
          const k = 1 - ease(Math.min(1, Math.max(0, (w - f.from) / Math.max(0.15, 0.92 - f.from))));
          f.x = px + ox.x * (1 - k) + f.fx * k; f.z = pz + oz.x * (1 - k) + f.fz * k;
          if (stair) {
            /* It is on its way to a tread, and past the edges of those between: up first and then along, or along and then down.
               Which one it is is settled half way there, unless they have slowed down since. */
            const [lx, lz] = [bx + cos * x + sin * zl, bz - sin * x + cos * zl];
            if (!f.aims || w < 0.5 || Math.hypot(f.tx - lx, f.tz - lz) > 0.7 * stair.f.run) { ({ x: f.tx, y: f.ty, z: f.tz } = lands(lx, lz)); f.aims = true; }
            f.x += (f.tx - lx) * (1 - k); f.z += (f.tz - lz) * (1 - k); f.y = f.y0 + (f.ty - f.y0) * ease(clamp(f.ty > f.y0 ? w / 0.6 : (w - 0.3) / 0.7, 0, 1));
          }
        }
      } else {
        const { x: gx, z: gz, y: gy } = lands(qx + ox.x, qz + oz.x); f.u = -1; f.anew = false;
        if (f.is === 'up') { f.is = 'step'; f.t = f.from = 0.5; f.fx = 2 * f.x - gx; f.fz = 2 * f.z - gz; f.y0 = 2 * f.y - gy; f.high = 0.015; } // it was on its way
        f.off = Math.hypot(f.x - gx, f.z - gz);
        const most = Math.max(0.2, 0.5 - dt); if (f.off > most && f.is === 'down') { const m = most / f.off; f.x = gx + (f.x - gx) * m; f.z = gz + (f.z - gz) * m; f.off = most; } // nobody does the splits
        // The one that is further off first.
        if (f.is === 'down' && (f.off > f.slack || Math.abs(f.turn) > TWIST * 0.8) && other.is !== 'step' && (f.off >= other.off - 0.005 || other.off <= other.slack)) { f.is = 'step'; f.t = f.from = 0; f.fx = f.x; f.fz = f.z; f.y0 = f.y; f.high = Math.min(0.06, 0.02 + f.off * 0.16); f.slack = APART; }
        if (f.is === 'step') {
          f.t = Math.min(1, f.t + dt / STEP);
          const k = 1 - ease(f.t); f.x = gx + (f.fx - gx) * k; f.z = gz + (f.fz - gz) * k; f.y = gy + (f.y0 - gy) * k; up = f.high * Math.sin((Math.PI * (f.t - f.from)) / (1 - f.from));
          if (f.t >= 1) f.is = 'down';
        }
      }
      f.turn = f.is === 'down' ? clamp(f.turn - round, -TWIST, TWIST) : f.turn * Math.exp(-14 * dt);
      // One that has to give is lifted a little for it, and not from one picture to the next.
      f.up += (gives - f.up) * (1 - Math.exp(-16 * dt)); up += f.up;
      // As the figure has it: to its side, and ahead.
      f.ox = f.x - px; f.oz = f.z - pz; if (walks) f.off = Math.hypot(f.ox, f.oz);
      out.x = cos * f.ox - sin * f.oz; out.z = sin * f.ox + cos * f.oz; out.y = stair ? up + f.y - base : up; out.turn = f.turn; out.on = f.is === 'step' ? ease(Math.max(0, (f.t - 0.7) / 0.3)) : 1;
      return out;
    },
    /** How far the left one is ahead of the right. */
    apart: () => (feet[0].x - feet[1].x) * sin + (feet[0].z - feet[1].z) * cos,
    state: () => feet.map((f) => ({ is: f.is, off: f.off, x: f.x, y: f.y, z: f.z, turn: f.turn })),
  };
}
