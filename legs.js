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

import { aheadOf, dutyOf, runOf, strideOf } from './gait.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Metres a second, each second: getting up to a pace, and down from it. */
export const GATHER = 13;
export const SLOW = 17;
/** A brisk walk, in metres a second. More than that is running. */
export const WALK = 2.1;
/** How fast to go for how far the stick is pushed, 0 to 1, where `full` is as fast
    as it gets: two gears. For most of the way it is a walk, and near the edge of the
    ring she breaks into a run; what there is in between is over in a moment. */
export function gear(push, full) {
  const walk = Math.min(full, WALK * (full / 4.2)); const m = clamp(push, 0, 1);
  if (m <= 0.66) return (walk * m) / 0.66;
  const k = clamp((m - 0.66) / 0.14, 0, 1);
  return m < 0.8 ? walk + (full * 0.8 - walk) * k * k * (3 - 2 * k) : full * m;
}
/** And with `far` metres to go by herself: nobody runs across a room. */
export const forTheWay = (far, full) => (far < 5 ? gear(0.66, full) : full);
/** Radians a second: no quicker round than that. */
export const TURN_RATE = 10;
const COMES = 15; // how keenly she comes round: the higher, the sooner
const PIECE = 1 / 60;
const G = 9.8;

export const wrapped = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** How much of her pace she keeps while she still has `off` to turn: all of it for
    a bend, and hardly any for going back the way she came. */
export const through = (off) => { const k = clamp((Math.abs(wrapped(off)) - 0.5) / 1.4, 0, 1); return 1 - 0.92 * k * k * (3 - 2 * k); };

/** And how much of it round a corner in a way that is known, which she sees coming. */
export const corner = (off) => { const k = clamp(Math.abs(wrapped(off)) / 1.9, 0, 1); return 1 - 0.7 * k * k * (3 - 2 * k); };

/** How fast somebody may still be going with `left` metres to go to where they
    have to be down to `then`. */
export const inTimeFor = (left, then = 0) => Math.sqrt(then * then + 2 * SLOW * 0.8 * Math.max(0, left));

export function buildLegs() {
  const me = { v: 0, w: 0, off: 0, lean: 0, push: 0, look: 0, wasV: 0 }; // how fast, how fast round, how much there is to turn yet; and what is to be seen of them
  let was = null;

  const pace = (want, dt) => { me.v = want > me.v ? Math.min(want, me.v + GATHER * dt) : Math.max(want, me.v - SLOW * dt); };
  /* Like a door on a good closer: it starts gently, and it does not bang. */
  function round(facing, to, dt) {
    const off = wrapped(to - facing); me.off = off;
    me.w = clamp(me.w + (COMES * COMES * off - 2 * COMES * me.w) * dt, -TURN_RATE, TURN_RATE);
    // Not past it, whatever a slow machine makes of the sum.
    if (Math.abs(me.w * dt) > Math.abs(off) && me.w * off > 0) { me.w = off / dt; }
    return facing + me.w * dt;
  }
  const each = (dt, does) => { const n = Math.max(1, Math.ceil(dt / PIECE - 1e-6)); for (let i = 0; i < n; i += 1) does(dt / n); };

  return {
    speed: () => me.v,
    /** What leaning she does: into a bend, and forwards as she gets going. */
    lean: () => me.lean, push: () => me.push,
    /** Where her head has got to already. */
    ahead: () => me.look,
    still() { me.v = 0; me.w = 0; me.off = 0; },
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
      let [x, z] = [0, 0];
      each(dt, (d) => {
        facing = round(facing, to, d);
        pace(want * through(to - facing), d);
        x += Math.sin(facing) * me.v * d; z += Math.cos(facing) * me.v * d;
      });
      return { x, z, facing };
    },
    /** By herself, along a way that is known: `to` is which way it goes here, and
        for how many metres (`left`); `next` which way after that, or null; `stops`
        if that is the end of it. How far she gets in `dt`, and how much of it that
        took: no further than `left`. */
    along(facing, to, want, dt, { left = Infinity, next = null, stops = false } = {}) {
      let [far, took] = [0, 0]; const most = next !== null ? want * corner(next - to) : stops ? 0 : null;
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
    ease(dt) { let far = 0; each(dt, (d) => { pace(0, d); far += me.v * d; }); me.w *= Math.exp(-12 * dt); me.off = 0; return far; },
    /** Standing, and turning to something. */
    face(facing, to, dt) { each(dt, (d) => { facing = round(facing, to, d); }); return facing; },
    /** Once a picture, for whoever draws her. */
    seen(dt) {
      const k = 1 - Math.exp(-9 * dt);
      const side = clamp((-me.v * me.w) / G * 0.55, -0.2, 0.2);
      me.lean += (side - me.lean) * k;
      const on = dt > 0 ? clamp((me.v - me.wasV) / dt / G * 0.12, -0.09, 0.11) : 0; me.wasV = me.v;
      me.push += (on - me.push) * k;
      me.look += (clamp(me.off * 0.7, -0.9, 0.9) - me.look) * k;
    },
  };
}

/* -------------------------------------------------------------------- */
/* Feet                                                                  */
/* -------------------------------------------------------------------- */

/** Somebody `b` (as in gait.js) who has `gone` that many metres in `dt`, at
    `speed`: how much of a walk that is, and how far through it they are. */
export function stepOut(b, dt, speed, gone, still = false) {
  const near = (v, to, how) => v + (to - v) * (1 - Math.exp(-how * dt));
  // The first step is taken from where they stand: one foot under them, and the other on its way past it.
  if (b.stride < 0.05 && speed > 0.05) { const run = runOf(speed); const half = dutyOf(run) * aheadOf(run); b.phase = Math.abs(b.phase - half - 0.5) < 0.25 ? half + 0.5 : half; }
  b.speed = near(b.speed, speed, 24);
  b.stride = near(b.stride, still ? 0 : Math.min(1, speed / 0.9), 18);
  b.phase = (b.phase + gone / strideOf(b.speed, b.tall)) % 1;
}

/* A walk that is drawn from how fast somebody is going has its feet on the
   ground only while that does not change. So the ground keeps hold of them: a
   foot that has come down stays there until the walk takes it up again; and
   somebody who has stopped, or turns where they stand, brings their feet under
   them one at a time, as people do. */
const STRETCH = 0.24; // further from where the walk wants it than this, it gives
const APART = 0.055; // and stood still, this much is not worth a step
const STEP = 0.24; // which takes this long
const ease = (t) => t * t * (3 - 2 * t);

export function buildFeet() {
  const feet = [0, 1].map(() => ({ is: 'none', x: 0, z: 0, ox: 0, oz: 0, t: 0, from: 0 }));
  let [bx, bz, sin, cos, dt] = [0, 0, 0, 1, 0];
  const out = { x: 0, y: 0, z: 0 };
  return {
    /** Somebody at (x, z) facing `yaw`, `seconds` after the last time. Not to be
        held on to at all: sat down, or carried off. */
    at(x, z, yaw, seconds, free = false) {
      if (free || Math.hypot(x - bx, z - bz) > 0.9) for (const f of feet) f.is = 'none';
      [bx, bz, sin, cos, dt] = [x, z, Math.sin(yaw), Math.cos(yaw), seconds];
    },
    /** Foot `s`, that the walk would put at (x, z) from the middle of them, ahead
        being z: how far from there it is to be, and how much higher. `down`: it is
        on the ground; `w` how far through the air it is if not; `go` how much of
        a walk it is. */
    hold(s, x, z, down, w, go) {
      const f = feet[s]; const other = feet[1 - s];
      const [px, pz] = [bx + cos * x + sin * z, bz - sin * x + cos * z]; // on the ground
      const walks = go > 0.22;
      if (f.is === 'none') { f.is = 'down'; f.x = px; f.z = pz; f.ox = f.oz = 0; }
      let up = 0;
      if (walks) {
        if (down) {
          if (f.is !== 'down') { f.is = 'down'; f.x = px + f.ox; f.z = pz + f.oz; }
          f.ox = f.x - px; f.oz = f.z - pz;
          const d = Math.hypot(f.ox, f.oz);
          if (d > STRETCH) { const k = STRETCH / d; f.ox *= k; f.oz *= k; f.x = px + f.ox; f.z = pz + f.oz; }
        } else {
          if (f.is === 'down') { f.is = 'up'; f.from = w; f.x = f.x - px; f.z = f.z - pz; } // from here on, how far off it was
          else if (f.is === 'step') { f.is = 'up'; f.from = w; f.x = f.ox; f.z = f.oz; }
          const k = 1 - ease(Math.min(1, Math.max(0, (w - f.from) / Math.max(0.15, 0.92 - f.from))));
          f.ox = f.x * k; f.oz = f.z * k;
        }
      } else {
        if (f.is === 'up') { f.is = 'step'; f.t = 0.5; f.x = f.ox * 2; f.z = f.oz * 2; } // it was on its way
        if (f.is === 'down') {
          f.ox = f.x - px; f.oz = f.z - pz;
          const d = Math.hypot(f.ox, f.oz);
          if (d > APART && other.is !== 'step') { f.is = 'step'; f.t = 0; f.x = f.ox; f.z = f.oz; f.high = Math.min(0.06, 0.02 + d * 0.16); }
        }
        if (f.is === 'step') {
          f.t = Math.min(1, f.t + dt / STEP);
          const k = 1 - ease(f.t); f.ox = f.x * k; f.oz = f.z * k; up = (f.high ?? 0.04) * Math.sin(Math.PI * f.t);
          if (f.t >= 1) { f.is = 'down'; f.x = px; f.z = pz; f.ox = f.oz = 0; f.high = 0.04; }
        }
      }
      // As the figure has it: to its side, and ahead.
      out.x = cos * f.ox - sin * f.oz; out.z = sin * f.ox + cos * f.oz; out.y = up;
      return out;
    },
    state: () => feet.map((f) => ({ is: f.is, off: Math.hypot(f.ox, f.oz) })),
  };
}
