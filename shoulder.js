/* shoulder.js — how she is followed: the sums of it, and nothing that draws.
 *
 * The camera used to hang up at the height of a first floor, a dozen metres
 * off, which is the place for looking over a farm. From there nobody has a
 * face and no window has a room behind it. Where there is a graphics card it
 * comes down behind her shoulder as soon as she walks anywhere, and is held by
 * somebody: it is never quite still, it goes with her step, and it looks at
 * one thing at a time.
 *
 * Whoever wants the old view pinches it back, and it stays where it is put.
 */

const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180;

/** Where it settles of its own accord: this far behind her, this far up. */
export const SHOULDER = { away: 4.2, up: 13 * DEG };
/** And among the beds and the animals, where it is not only where she is going
    that has to be seen but what wants doing: over her head, a little. */
export const AT_HOME = { away: 5.6, up: 21 * DEG };

/** 1 for as near as that, 0 for the old way of looking at it all. */
export const nearness = (away) => 1 - step(4.8, 9.5, away);

/** What is looked at: how high above the ground, and how far to her right, so
    that she does not stand in the way of what she is walking to. A picture
    taller than it is wide has no room for that. */
export const lookAt = (near, aspect) => ({ y: mix(1.1, 1.46, near), right: 0.42 * near * step(0.8, 1.5, aspect) });

/** How much is taken in, top to bottom, in degrees. What is wanted is as much
    from side to side as can be had without the houses leaning; and more, a
    little, the faster she goes. */
export function wide(aspect, near, rush = 0) {
  const tall = 15 * (1 - step(0.45, 1.1, aspect));
  return 48 + tall + 5 * near + 7 * rush;
}

/** How far down it may go: not into the ground, however far off it is. */
export const lowest = (y, away, clear = 0.45) => Math.acos(Math.max(-0.35, Math.min(0.12, (clear - y) / Math.max(away, 0.1))));

/** The way from `from` (off, up, away: radians up and metres off) to where it
    settles, after `dt` seconds. */
export function settle({ up, away }, want, dt) {
  const k = 1 - Math.exp(-1.5 * dt);
  return { up: mix(up, want.up, k), away: away * (want.away / away) ** k };
}

/** Somebody's hands. `round` is how far through two steps she is, 0 to 1 (gait.js),
    so that it goes with her own feet and not with some other's; `pace` how fast,
    in metres a second. Radians, up and down, side to side, and over. */
export function held(t, round, pace, near) {
  const drift = 0.0022 * near * Math.min(1, pace / 1.4);
  const p = round * Math.PI * 2;
  const jog = near * Math.min(1, pace / 1.4) * mix(0.0015, 0.0026, step(1.8, 3.2, pace));
  return {
    pitch: drift * (Math.sin(t * 0.61) * 0.6 + Math.sin(t * 1.43 + 1.3) * 0.4) + jog * Math.cos(p * 2),
    yaw: drift * (Math.sin(t * 0.43 + 0.7) * 0.7 + Math.sin(t * 1.17 + 2.1) * 0.3) + jog * 0.6 * Math.sin(p),
    roll: drift * 0.6 * Math.sin(t * 0.37 + 2.9) + jog * 0.5 * Math.sin(p),
  };
}

/** How it is focused, `away` from what is looked at: [that distance; how much
    of a circle a point far off is, of the picture's height; how far out of
    focus is let pass for sharp]. Nothing is out of focus from far away, and
    less is at night, when there would be no stars. */
export const focused = (away, near, night = 0, close = 0) => [away, near * mix(0.0088, 0.013, close) * (1 - 0.55 * night), mix(0.62, 0.45, close)];
