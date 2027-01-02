/* hair.js — what of somebody's hair hangs free, and how it swings.
 *
 * Hair that is tied back, or long, or cut at the chin is not a piece of a head:
 * it hangs from one, and comes along after it. Here it was a piece of the head,
 * and stood out behind her like a handle whether she ran or stood.
 *
 * Nothing in here knows about walking. The end of it is one weight on a thread:
 * where it would hang is asked of the bones as they are in this picture
 * (gait.js), and it is late getting there, goes past, and comes back. So a
 * ponytail goes from side to side as its owner walks, trails as she runs, flies
 * out as she turns, swings on once she has stopped, and then hangs still; and
 * it does not go through her back.
 */
const DOWN = 9.8;
/** The air round them, in metres a second. In a room it is still. */
export const air = { x: 0, z: 0 };

/* Three ways for hair to hang, and where each begins, from the joint a head turns
   on: how quickly it swings; what slows it down; what the air does with it; how far it
   can go forwards, where there is a neck or a back; and how far at all. */
const TAIL = { from: [0.075, -0.05], z: -0.075, bone: 4, quick: 6.6, slow: 2.0, blown: 0.3, near: 0.015, most: 0.21 };
const BOB = { from: [0.02, 0.045], z: 0.045, bone: 4, quick: 13, slow: 6, blown: 0.45, near: 0.014, most: 0.024 };
const LONG = { from: [-0.05, -0.05], z: -0.09, bone: 2, quick: 5.2, slow: 3.2, blown: 0.25, near: 0.004, most: 0.17 };
const STICK = { ...TAIL, blown: 0.12, most: 0.11 }; // the doll's, and it is half as long
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** Which of a figure's three heads of hair (bodies.js) hang, and how: a list by their
    number. How free each dot of it is, is written in with it, where skin has how much
    grows on it. */
export function hanging({ geo, J, reach, middle }) {
  const { position: { array: at }, kind: { array: kind } } = geo.attributes; const head = J[4][1];
  const high = (i) => (at[i * 4 + 1] / 32767) * reach + middle - head;
  const low = [0, 0, 0, 0];
  for (let i = 0; i < kind.length / 4; i += 1) { const k = kind[i * 4 + 1]; if (k > 0 && k < 4) low[k] = Math.min(low[k], high(i)); }
  // A man's ends at his ears, and a bun is a part of the head it is on.
  const all = low.map((lo) => { const how = lo > -0.065 ? null : lo > -0.14 ? BOB : lo > -0.3 ? TAIL : LONG; return how && { how, lo, a: [0, head + how.from[0], how.from[1]], b: [0, head + lo, how.z] }; });
  for (let i = 0; i < kind.length / 4; i += 1) {
    const one = all[kind[i * 4 + 1]]; if (!one) continue;
    const { how, lo } = one; const down = Math.min(1, Math.max(0, (how.from[0] - high(i)) / (how.from[0] - lo)));
    const free = how === TAIL ? ((at[i * 4 + 2] / 32767) * reach < -0.04 ? down * (0.45 + 0.55 * down) : 0) : how === BOB ? ease(down) : down * (0.3 + 0.7 * down);
    kind[i * 4 + 2] = Math.round(255 * free);
  }
  return all;
}

/** One head of hair, as it goes. */
export function buildSway() {
  const s = [0, 0]; const v = [0, 0]; const out = [0, 0, 0]; let was = null; let up = 0; let pull = 1;
  /** A picture later, by `dt`. It hangs from `a`, and as the bones have it its end
      would be at `b`; `rest` is from one to the other as it is stood up straight, and
      `fx`, `fz` is which way is forwards. All of it in the world. Gives back how
      far from `b` the end of it is: across, up and along. */
  return function sway(how, a, b, rest, fx, fz, dt) {
    if (!was || dt > 1.5 || Math.hypot(b[0] - was[0], b[2] - was[2]) > Math.max(2, 7 * dt)) { // put down somewhere else: nobody runs as fast
      was = [...b, a[1]]; s.fill(0); v.fill(0); up = 0; pull = 1; return out.fill(0); }
    if (!(dt > 0)) return out;
    const [vx, vz] = [(b[0] - was[0]) / dt, (b[2] - was[2]) / dt];
    // Coming down on a foot everything weighs more, and less on the way up from it.
    const rising = (a[1] - was[3]) / dt; pull += (Math.min(1.9, Math.max(0.3, 1 + (rising - up) / dt / DOWN)) - pull) * Math.min(1, dt * 20); up = rising;
    was[0] = b[0]; was[1] = b[1]; was[2] = b[2]; was[3] = a[1];
    // Bent over, it would hang straight down from where it is tied, and not along her neck.
    const to = [(a[0] + rest[0] - b[0]) * 0.8, (a[2] + rest[2] - b[2]) * 0.8]; const w = how.quick ** 2 * pull;
    const n = Math.ceil(dt * 90); const h = dt / n;
    for (let k = 0; k < n; k += 1) {
      const [ax, az] = [v[0] - air.x, v[1] - air.z]; const drag = how.blown * Math.hypot(ax, az);
      v[0] += (w * (to[0] - s[0]) - how.slow * (v[0] - vx) - drag * ax) * h; v[1] += (w * (to[1] - s[1]) - how.slow * (v[1] - vz) - drag * az) * h;
      s[0] += (v[0] - vx) * h; s[1] += (v[1] - vz) * h;
      const into = s[0] * fx + s[1] * fz - how.near;
      if (into > 0) { s[0] -= fx * into; s[1] -= fz * into; const on = (v[0] - vx) * fx + (v[1] - vz) * fz; if (on > 0) { v[0] -= on * fx; v[1] -= on * fz; } }
      const far = Math.hypot(...s); if (far > how.most) { const k2 = how.most / far; s[0] *= k2; s[1] *= k2; v[0] = vx + (v[0] - vx) * 0.8; v[1] = vz + (v[1] - vz) * 0.8; }
    }
    // It is as long as it was: out to one side, the end of it is higher.
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const long = Math.hypot(dx, dy, dz);
    out[0] = s[0]; out[2] = s[1]; out[1] = -Math.sqrt(Math.max(long * long * 0.1, long * long - (dx + s[0]) ** 2 - (dz + s[1]) ** 2)) - dy;
    return out;
  };
}

const A = [0, 0, 0]; const B = [0, 0, 0]; const R = [0, 0, 0];

/** And the doll's (farmer.js), which is one stick on the back of her head: turned about
    its upper end, in the picture that is about to be drawn. */
export function buildDollSway(tail) {
  const sway = buildSway(); const own = tail.quaternion.clone(); const [from, end, was, now] = Array.from({ length: 4 }, () => tail.position.clone()); const [q, up] = [own.clone(), own.clone()];
  const long = tail.geometry.parameters.height;
  return (facing, dt) => {
    tail.quaternion.copy(own); tail.updateWorldMatrix(true, false);
    tail.getWorldPosition(from); end.set(0, -long, 0).applyMatrix4(tail.matrixWorld); was.copy(end).sub(from);
    const [s, c] = [Math.sin(facing), Math.cos(facing)]; const back = -0.08 * was.length();
    const o = sway(STICK, from.toArray(A), end.toArray(B), [s * back, 0, c * back], s, c, dt);
    now.set(was.x + o[0], was.y + o[1], was.z + o[2]).normalize(); q.setFromUnitVectors(was.normalize(), now);
    tail.parent.getWorldQuaternion(up); tail.quaternion.copy(up).invert().multiply(q).multiply(up).multiply(own);
  };
}
const put = (rows, at, [x, y, z], o) => { for (let r = 0; r < 3; r += 1) o[r] = rows[at + r * 4] * x + rows[at + r * 4 + 1] * y + rows[at + r * 4 + 2] * z + rows[at + r * 4 + 3]; };
/** Somebody's, whose bones are at `at` in `rows`: `b` is what gait.js was told of them,
    and `b.at` where their own ground is, for whoever has one. What comes of it goes
    where nothing else is: beside three of their colours (`ink`), a number to each. */
export function swing(b, one, size, rows, at, ink) {
  const g = b.at ?? null; const yaw = (g ? g.yaw : 0) + (b.yaw ?? 0); const [c, d] = g ? [Math.cos(g.yaw), Math.sin(g.yaw)] : [1, 0];
  const bone = at + one.how.bone * 12; put(rows, bone, one.a, A); put(rows, bone, one.b, B);
  let [fx, fz] = [rows[bone + 2], rows[bone + 10]];
  if (g) { for (const p of [A, B]) { const [x, z] = [p[0], p[2]]; p[0] = x * c + z * d + g.x; p[2] = z * c - x * d + g.z; } [fx, fz] = [fx * c + fz * d, fz * c - fx * d]; }
  const l = Math.hypot(fx, fz) || 1; const along = (one.b[2] - one.a[2]) * size;
  R[0] = Math.sin(yaw) * along; R[2] = Math.cos(yaw) * along;
  const o = (b.sway ??= buildSway())(one.how, A, B, R, fx / l, fz / l, g?.since ?? b.t - (b.swayed ?? b.t)); b.swayed = b.t; // by how long it really was, for whoever is somewhere
  rows[ink] = o[0] * c - o[2] * d; rows[ink + 4] = o[1]; rows[ink + 8] = o[2] * c + o[0] * d;
}
