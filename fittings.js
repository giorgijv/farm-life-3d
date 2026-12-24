/* fittings.js — what is fixed to a house: gutters and the pipes down from them,
 * a dish turned to the south as all of them are, a box that hums under a
 * window, a door with panels in it and something to hold it by, the washing.
 *
 * None of it can be walked into and none of it is on the map. It is what a wall
 * has on it, and it is only here where there is a graphics card, since from the
 * other side of the street without one it is a few odd dots.
 */
import { MAP } from './khonimap.js';
import { dice } from './khonihomes.js';

const ZINC = '#a3a9ae';
const DARK = '#5a5f66';
const WHITE = '#f7f3e8';

/** A pipe from one point to another. */
export function tube(pen, a, b, r, hex, sides = 6) {
  const d = b.map((v, i) => v - a[i]); const l = Math.hypot(...d) || 1; const n = d.map((v) => v / l);
  const q = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let e = [q[1] * n[2] - q[2] * n[1], q[2] * n[0] - q[0] * n[2], q[0] * n[1] - q[1] * n[0]]; const el = Math.hypot(...e); e = e.map((v) => v / el);
  const f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  const at = (p, t) => p.map((v, i) => v + (e[i] * Math.cos(t) + f[i] * Math.sin(t)) * r);
  for (let i = 0; i < sides; i += 1) { const [s, t] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2]; pen.quad(at(a, s), at(a, t), at(b, t), at(b, s), hex); }
  return pen;
}

/** A gutter along an eave from x0 to x1, hung on the edge of the roof at (y, z):
    `way` is 1 for the front of a house and -1 for the back. */
export function gutter(pen, x0, x1, y, z, way, hex = ZINC) {
  const r = 0.062; const out = [[0, 0], [0.012, -0.045], [0.045, -0.066], [0.085, -0.066], [0.118, -0.045], [0.13, 0.004]].map(([a, b]) => [z + way * a, y + b]);
  const [a, b] = way > 0 ? [x0, x1] : [x1, x0];
  for (let i = 0; i < out.length - 1; i += 1) {
    const [p, q] = [out[i], out[i + 1]];
    pen.quad([a, p[1], p[0]], [a, q[1], q[0]], [b, q[1], q[0]], [b, p[1], p[0]], hex);
  }
  // What is in it, which is dark, and leaves.
  pen.quad([a, y - 0.02, out[5][0]], [b, y - 0.02, out[5][0]], [b, y - 0.02, z], [a, y - 0.02, z], '#4a4438');
  for (const x of [x0, x1]) { const s = x === x1 ? 1 : -1; for (let i = 1; i < 4; i += 1) { const [p, q, o] = [out[0], out[i], out[i + 1]]; const c = [p, q, o].map(([u, v]) => [x, v, u]); if (s * way > 0) c.reverse(); pen.tri(...c, hex); } }
  return r;
}

/** And the pipe down from it at x: out from under the gutter, back to the wall
    (or the post) at `wall`, down that to the ground, and a kick at the foot. */
export function downpipe(pen, x, y, z, way, wall, foot = 0.16, hex = ZINC) {
  const r = 0.042; const [gz, wz] = [z + way * 0.065, wall + way * (r + 0.015)]; const bend = Math.max(foot + 0.6, y - 0.14 - Math.abs(gz - wz) * 0.75);
  tube(pen, [x, y - 0.06, gz], [x, y - 0.14, gz], r, hex); tube(pen, [x, y - 0.13, gz], [x, bend, wz], r, hex);
  tube(pen, [x, bend + 0.01, wz], [x, foot + 0.08, wz], r, hex, 7); tube(pen, [x, foot + 0.1, wz], [x, foot, wz + way * 0.11], r * 1.06, hex);
  for (let h = foot + 0.35; h < bend; h += 1.15) tube(pen, [x, h, wz], [x, h + 0.035, wz], r * 1.22, hex, 7);
}

/** The gas along the front of a plot, from x0 to x1: at the height of a fence,
    up over each gate in `hops` and down again, on a stake where there is none
    to hold it. With its elbows, a flange here and there, and a tap by the gate. */
export function gasPipe(pen, x0, x1, z, low, high, hops, first, last, hex) {
  const r = 0.031; const run = (a, b) => tube(pen, a, b, r, hex, 7); const bend = 0.07; const up = low + 0.035; const over = high + 0.035;
  const pts = [[x0, up]]; for (const [a, b] of hops) pts.push([a, up], [a, over], [b, over], [b, up]); pts.push([x1, up]);
  const cut = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * bend) / l, p[1] + ((q[1] - p[1]) * bend) / l]; };
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [p, q] = [pts[i], pts[i + 1]]; const [a, b] = [i ? cut(p, q) : p, i < pts.length - 2 ? cut(q, p) : q]; run([...a, z], [...b, z]);
    if (i < pts.length - 2) { const c = cut(q, pts[i + 2]); const m = [(b[0] + c[0]) / 2 * 0.6 + q[0] * 0.4, (b[1] + c[1]) / 2 * 0.6 + q[1] * 0.4]; run([...b, z], [...m, z]); run([...m, z], [...c, z]); }
  }
  for (const [a, b] of hops) for (const x of [a, b]) tube(pen, [x, 0, z], [x, up, z], 0.026, '#8b8f8c', 6);
  if (first) tube(pen, [x0, 0, z], [x0, up + r, z], 0.03, hex, 6); if (last) tube(pen, [x1, 0, z], [x1, up + r, z], 0.03, hex, 6);
  const [a] = hops[0]; for (const y of [up + 0.42, up + 0.5]) tube(pen, [a, y, z], [a, y + 0.022, z], 0.056, hex, 8);
  pen.box(a, up + 0.45, z + 0.05, 0.02, 0.02, 0.1, '#a02a1c', 'B').box(a, up + 0.44, z + 0.1, 0.13, 0.035, 0.015, '#a02a1c', 'B');
}

/** What people have put on the outside of a big building. `at` is a list of
    [side, along, up], where each may be; so many of them are. */
export function putUp(near, wall, seed, at, { dishes = 0.4, coolers = 0.35 } = {}) {
  const r = dice(seed); const south = sunny(near.yaw);
  for (const [side, u, y] of at) {
    const turn = { f: 0, r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2 }[side]; const q = near.from(wall.x || 0, wall.z || 0, turn).from(0, (side === 'f' || side === 'k' ? wall.d : wall.w) / 2); const what = r();
    const off = Math.atan2(Math.sin(south.turn + south.off - turn), Math.cos(south.turn + south.off - turn));
    if (what < dishes && Math.abs(off) < 1.5) dish(q, u, y + 0.35, off, r.range(0.28, 0.4), r.pick(['#dfe6e6', '#c9cfd0', '#f4efe2'])); else if (what > 1 - coolers) cooler(q, u, y);
  }
}

/** Which of four sides of a thing turned so faces most to the south, `skip` left out; and how far that is off it. */
function sunny(yaw, skip = '') {
  const l = Math.hypot(MAP.north.x, MAP.north.z); const south = Math.atan2(-MAP.north.x / l, -MAP.north.z / l);
  const at = { f: 0, r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2 };
  const off = (s) => Math.atan2(Math.sin(south - yaw - at[s]), Math.cos(south - yaw - at[s]));
  const side = Object.keys(at).filter((s) => !skip.includes(s)).sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0];
  return { side, off: off(side), turn: at[side] };
}

/** A dish, on an arm from the wall behind it at (x, y, 0) of a pen whose z is
    straight out from the wall. `off` is how far round from that the south is. */
export function dish(pen, x, y, off, r = 0.36, hex = '#dfe6e6') {
  const reach = 0.16 + r * Math.abs(Math.sin(off)) * 1.05; const up = 0.7; const aim = [Math.sin(off) * Math.cos(up), Math.sin(up), Math.cos(off) * Math.cos(up)];
  const side = [Math.cos(off), 0, -Math.sin(off)]; const top = [side[2] * aim[1] * -1, side[2] * aim[0] - side[0] * aim[2], side[0] * aim[1]].map((v) => -v);
  const c = [x, y, reach]; const at = (t, k, d) => c.map((v, i) => v + (side[i] * Math.cos(t) + top[i] * Math.sin(t) * 1.08) * r * k + aim[i] * d);
  tube(pen, [x, y - 0.22, 0.02], [x, y - 0.22, reach - 0.05], 0.018, DARK, 5); tube(pen, [x, y - 0.24, reach - 0.05], [x, y + 0.02, reach - 0.03], 0.02, DARK, 5);
  pen.made('painted');
  const n = 22; const rings = [[0, 0], [0.55, 0.022], [1, 0.075]];
  for (let j = 0; j < 2; j += 1) for (let i = 0; i < n; i += 1) {
    const [s, t] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]; const [p, q] = [rings[j], rings[j + 1]];
    const [a, b, u, v] = [at(s, p[0], p[1]), at(t, p[0], p[1]), at(t, q[0], q[1]), at(s, q[0], q[1])];
    if (j) pen.quad(v, u, b, a, hex).quad(a, b, u, v, hex); else pen.tri(v, u, a, hex).tri(a, u, v, hex);
  }
  pen.made();
  const eye = c.map((v, i) => v + aim[i] * r * 1.15 - top[i] * r * 0.3); const foot = at(-Math.PI / 2, 1, 0.075); tube(pen, foot, eye, 0.009, DARK, 4);
  tube(pen, eye, eye.map((v, i) => v - aim[i] * 0.075), 0.026, hex, 6);
}

/** The outside half of an air conditioner. The pen's z is out from the wall. */
export function cooler(pen, x, y, hex = '#f4efe2') {
  pen.made('painted'); pen.box(x, y, 0.21, 0.78, 0.54, 0.28, hex, 'B'); pen.made();
  const z = 0.352; for (let i = 0; i < 14; i += 1) { const [s, t] = [(i / 14) * Math.PI * 2, ((i + 1) / 14) * Math.PI * 2]; pen.tri([x - 0.12, y + 0.27, z], [x - 0.12 + Math.cos(s) * 0.215, y + 0.27 + Math.sin(s) * 0.215, z], [x - 0.12 + Math.cos(t) * 0.215, y + 0.27 + Math.sin(t) * 0.215, z], '#3b4044'); }
  for (let i = -3; i < 4; i += 1) pen.panel('f', 0, 0, x - 0.12, y + 0.264 + i * 0.056, 0.4, 0.012, z + 0.006, hex);
  for (const s of [-1, 1]) pen.box(x + s * 0.28, y - 0.05, 0.19, 0.035, 0.05, 0.38, DARK, 'B');
  tube(pen, [x + 0.41, y + 0.16, 0.17], [x + 0.5, y + 0.1, 0.035], 0.022, WHITE, 5); tube(pen, [x + 0.5, y + 0.1, 0.035], [x + 0.5, y - 0.55, 0.035], 0.022, WHITE, 5);
}

/** A door as khonihomes.js's doorway() has it, but one somebody made: a frame
    that stands out from the wall, two or three raised panels to the leaf, and a
    handle. `v` says which sort of door it is. */
export function door(pen, side, wall, u, y, w, h, trim, leaf, v = 0.5) {
  const deep = side === 'f' || side === 'k' ? wall.d : wall.w; const q = (wall.x || wall.z ? pen.from(wall.x || 0, wall.z || 0) : pen).from(0, 0, { f: 0, r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2 }[side]); const z = deep / 2;
  q.of(1); q.panel('f', 0, 0, u, y, w, h, z + 0.012, leaf);
  for (const s of [-1, 1]) q.box(u + s * (w / 2 + 0.055), y, z + 0.04, 0.13, h + 0.12, 0.08, trim, 'k');
  q.box(u, y + h - 0.01, z + 0.04, w, 0.13, 0.08, trim, 'kB'); q.box(u, y - 0.02, z + 0.09, w + 0.2, 0.04, 0.2, '#b9b3a6', 'k');
  const fine = q.from(0, 0).on('near'); const leaves = w > 1.12 ? 2 : 1; const lw = w / leaves; const panels = v < 0.4 ? [[0.12, 0.3], [0.5, 0.42]] : v < 0.75 ? [[0.07, 0.24], [0.36, 0.24], [0.65, 0.27]] : [[0.08, 0.84]];
  for (let i = 0; i < leaves; i += 1) {
    const x = u - w / 2 + lw * (i + 0.5); const across = v >= 0.75 ? 4 : lw > 0.7 ? 2 : 1; const pw = (lw - 0.13) / across;
    for (const [a, b] of panels) for (let k = 0; k < across; k += 1) {
      const px = x - (lw - 0.13) / 2 + pw * (k + 0.5); const gap = v >= 0.75 ? 0.012 : 0.07; const [x0, x1, y0, y1] = [px - (pw - gap) / 2, px + (pw - gap) / 2, y + h * a, y + h * (a + b)]; const e = v >= 0.75 ? 0.008 : 0.035; const [lo, hi] = [z + 0.013, z + 0.036];
      // Bevelled all round, so that it catches the light along one edge and not the other.
      const o = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; const n = [[x0 + e, y0 + e], [x1 - e, y0 + e], [x1 - e, y1 - e], [x0 + e, y1 - e]];
      for (let j = 0; j < 4; j += 1) { const m = (j + 1) % 4; fine.quad([...o[j], lo], [...o[m], lo], [...n[m], hi], [...n[j], hi], leaf); }
      fine.quad(...n.map((p) => [...p, hi]), leaf);
    }
    const hx = leaves === 2 ? x - (i ? 1 : -1) * (lw / 2 - 0.07) : x + (v > 0.5 ? 1 : -1) * (lw / 2 - 0.075);
    fine.box(hx, y + 0.93, z + 0.03, 0.045, 0.2, 0.012, '#8b8f8c', 'k'); tube(fine, [hx, y + 1.05, z + 0.03], [hx, y + 1.05, z + 0.085], 0.01, '#8b8f8c', 5); tube(fine, [hx - 0.008, y + 1.05, z + 0.08], [hx + (leaves === 2 ? (i ? 1 : -1) : v > 0.5 ? -1 : 1) * 0.11, y + 1.045, z + 0.08], 0.011, '#8b8f8c', 5);
  }
}

/** One thing hung up to dry, its top edge from x0 to x1 at y. It is pegged at
    the corners and sags between them, and hangs in folds. */
function hung(pen, x0, x1, y, z, long, hex, r, { from = 0, narrow = 0 } = {}) {
  const [n, m] = [6, 3]; const a = r() * 6; const f = r.range(0.018, 0.034);
  const at = (i, j) => { const [u, v] = [i / n, j / m]; const s = 4 * u * (1 - u); const x = x0 + (x1 - x0) * (u + (0.5 - u) * narrow * v); return [x, y - from - 0.022 * s * (1 - v) - long * v, z + f * Math.sin(u * 13 + a + v * 0.9) * (0.35 + 0.65 * v) + 0.03 * v * Math.sin(a)]; };
  pen.made('cloth');
  for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) { const [p, q, s, t] = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)]; pen.quad(p, q, s, t, hex).quad(q, p, t, s, hex); }
  pen.made();
}
const LINEN = ['#f4f4f0', '#e8e3da', '#d3e3e6', '#f0d6b6'];
const WORN = ['#c9574b', '#5b84b1', '#e6c65a', '#8fb89a', '#6b5b7a', '#3d5a6c', '#b98a5b', '#7a3b3b'];
/** A line of washing from x0 to x1: sheets, towels, shirts by the tail, trousers by the legs. */
export function washing(pen, x0, x1, y, z, seed, most = 0.85) {
  const r = dice(seed); let x = x0 + 0.08;
  while (x < x1 - 0.25) {
    const what = r(); const left = x1 - x;
    if (what < 0.25 && left > 1.0) { const w = r.range(0.85, 1.0); hung(pen, x, x + w, y, z, most * r.range(0.9, 1), r.pick(LINEN), r); x += w; }
    else if (what < 0.5) { const w = r.range(0.32, 0.45); hung(pen, x, x + w, y, z, r.range(0.45, 0.6), r.pick(r.chance(0.5) ? LINEN : WORN), r); x += w; }
    else if (what < 0.78 && left > 0.6) { const c = r.pick(WORN); hung(pen, x + 0.06, x + 0.48, y, z, 0.56, c, r, { narrow: -0.12 }); for (const s of [0, 1]) hung(pen, x + (s ? 0.44 : 0), x + (s ? 0.54 : 0.1), y - 0.34, z, 0.4, c, r); x += 0.54; } // upside down, arms hanging
    else if (left > 0.42) { const c = r.pick(['#3a4552', '#4a4238', '#2f3a4e', '#6b6a62']); for (const s of [0, 1]) hung(pen, x + s * 0.19, x + s * 0.19 + 0.18, y - (s ? 0.01 : 0), z, most * 1.05, c, r, { narrow: 0.12 }); x += 0.38; } else x += 0.2;
    x += r.range(0.03, 0.16);
  }
}

/** Everything a house has on it. `pen` and `near` stand at the middle of it;
    `o` is how it was built: its eaves and where they reach, its walls. */
export function fitOut(pen, near, seed, o) {
  const r = dice(seed); const { eaves, front, back, half, wallFront, wallBack, w, d, gap = null, foot = 0.16, body } = o; const pipe = r.pick([ZINC, ZINC, '#b9bcb8', '#8f5a48', '#f7f3e8']); const y = eaves + 0.075;
  const runs = gap ? [[-half, gap[0]], [gap[1], half]] : [[-half, half]];
  for (const [a, b] of runs) if (b - a > 0.5) gutter(near, a, b, y, front, 1, pipe); gutter(near, -half, half, y, back, -1, pipe);
  const s = r.chance(0.5) ? 1 : -1; downpipe(near, s * (w / 2 - 0.1), y, front, 1, wallFront, foot, pipe); if (gap || r.chance(0.3)) downpipe(near, -s * (w / 2 - 0.1), y, front, 1, wallFront, foot, pipe);
  downpipe(near, -s * (w / 2 - 0.25), y, back, -1, wallBack, 0.16, pipe);
  // On the wall that has most of the south, and not among the posts at the front.
  const on = (side) => { const at = { r: Math.PI / 2, k: Math.PI, l: -Math.PI / 2, f: 0 }[side]; const q = near.from(body.x, body.z, at); const dd = side === 'f' || side === 'k' ? body.d : body.w; return [q.from(0, dd / 2), side === 'k' || side === 'f' ? body.w : body.d]; };
  if (r.chance(0.62)) { const { side, off } = sunny(pen.yaw, 'f'); const [q, long] = on(side); dish(q, (r.chance(0.5) ? 1 : -1) * (long / 2 - 0.55), eaves - r.range(0.55, 0.75), off, r.range(0.32, 0.42), r.pick(['#dfe6e6', '#c9cfd0', '#dfe6e6'])); }
  if (r.chance(0.3)) { const [q] = on(s > 0 ? 'l' : 'r'); cooler(q, r.range(-0.12, 0.12), eaves - 0.95 - r.range(0, 0.2)); }
  // The meter for the electricity, in a box by the door, and the cable up from it.
  const mx = o.meter ?? 0; near.made('iron'); near.box(mx, (o.floor ?? 0) + 1.35, wallMeter(o), 0.26, 0.36, 0.13, '#8b8f8c', 'kB'); near.made(); tube(near, [mx, (o.floor ?? 0) + 1.7, wallMeter(o) - 0.03], [mx, eaves, wallMeter(o) - 0.03], 0.011, DARK, 4);
}
const wallMeter = (o) => o.body.z + o.body.d / 2 + 0.065;

/** Where the cable from the street comes in: high at a front corner. */
export const dropAt = (o, side) => [side * (o.w / 2 - 0.1), o.eaves - 0.12, o.wallFront + 0.06];

/* A capping along where two slopes of a roof meet: from a to b, over slopes
   whose normals are m and n. */
function capping(pen, a, b, m, n, hex) {
  const d = b.map((v, i) => v - a[i]); const l = Math.hypot(...d); const t = d.map((v) => v / l); const up = [0.03, 0.03];
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const mid = m.map((v, i) => (v + n[i]) * 0.5); const lift = (p) => p.map((v, i) => v + mid[i] * (up[0] + 0.012));
  for (const [k, s] of [[m, 1], [n, -1]]) {
    let e = cross(k, t); if ((e[0] * (s > 0 ? n[0] : m[0]) + e[1] * (s > 0 ? n[1] : m[1]) + e[2] * (s > 0 ? n[2] : m[2])) > 0) e = e.map((v) => -v);
    const out = (p) => p.map((v, i) => v + e[i] * 0.12 + k[i] * 0.012); const [p, q, u, v] = [lift(a), lift(b), out(b), out(a)];
    const f = cross(q.map((c, i) => c - p[i]), v.map((c, i) => c - p[i])); if (f[0] * k[0] + f[1] * k[1] + f[2] * k[2] > 0) pen.quad(p, q, u, v, hex); else pen.quad(p, v, u, q, hex);
  }
}
/** Along the ridge of a roof and down its hips, as Pen.roof() has it. */
export function ridged(pen, x, y0, z, w, d, h, ridge, hex, thick = 0.12) {
  const e = y0 + thick; const top = y0 + h; const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
  const f = norm([0, d / 2, top - e]); const k = [f[0], f[1], -f[2]]; const run = (w - ridge) / 2; const r = norm([top - e, run, 0]); const left = [-r[0], r[1], 0];
  if (ridge > 0.3) capping(pen, [x - ridge / 2, top, z], [x + ridge / 2, top, z], f, k, hex);
  if (run < 0.2) return;
  for (const [s, m] of [[1, r], [-1, left]]) for (const [t, n] of [[1, f], [-1, k]]) capping(pen, [x + (s * w) / 2, e, z + (t * d) / 2], [x + (s * ridge) / 2, top, z], m, n, hex);
}
