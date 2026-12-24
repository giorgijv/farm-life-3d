/* coachwork.js — the cars of Khoni as a panel-beater would have them.
 *
 * vehicles.js has the same five out of flat pieces, for a machine with no
 * graphics card. These have a shape: a side that curves under at the sill and
 * in at the shoulder, corners with a radius, arches cut for the wheels, a
 * screen that leans, and glass one can see through to the seats and to
 * whoever is driving.
 *
 * A body is an outline seen from above, taken up from the sill to the
 * shoulder. How far out each part of it comes at each height is a curve, one
 * for the nose, one for the tail and one for the sides. The part with the
 * windows in is another outline taken up from there to the roof. Everything
 * else is put on to that: a lamp or a bumper asks where the body is at so many
 * centimetres round it from the middle and at such a height.
 *
 * No make of anything. They are what is on such roads: a square old saloon, a
 * small hatchback, a four-by-four with its spare on the back, the minibus that
 * everybody calls a marshrutka, and a little truck.
 */
import * as THREE from 'three';
import { WET_PARS } from './rain.js';

export const PART = { paint: 0, fixed: 1, glass: 2, head: 3, tail: 4, left: 5, right: 6, plate: 7 };
const RUBBER = '#17181a';
const TRIM = '#1d1f22';
const CHROME = '#d5d8da';
const SEAT = { saloon: '#4a3a30', hatch: '#33363b', jeep: '#2e3033', van: '#3a4250', truck: '#3b352f' };

/* A smooth line through some points, that never goes past any of them. */
function curve(stops) {
  const n = stops.length;
  const x = stops.map((s) => s[0]); const y = stops.map((s) => s[1]);
  const d = []; const m = [];
  for (let i = 0; i < n - 1; i += 1) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 0; i < n; i += 1) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (v) => {
    if (v <= x[0]) return y[0];
    if (v >= x[n - 1]) return y[n - 1];
    let i = 0; while (v > x[i + 1]) i += 1;
    const h = x[i + 1] - x[i]; const t = (v - x[i]) / h; const t2 = t * t; const t3 = t2 * t;
    return y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}
const mix = (a, b, t) => a + (b - a) * t;
const run = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/* -------------------------------------------------------------------- */
/* What each of them is                                                  */
/* -------------------------------------------------------------------- */

/* All of it in metres. `nose`, `tail` and `side` are how far in the body is
   from its longest and widest at each height; `edge` is how high the shoulder
   is, from the back to the front. `cab` is the part with the windows: where its
   screens start and where they finish, how wide it is at each, and where the
   windows down the side are, each as where it begins and ends at the bottom
   and at the top. */
export const BODY = {
  saloon: {
    L: 1.95, W: 0.77, H: 1.40, sill: 0.25, wheel: { r: 0.29, w: 0.155, front: 1.2, rear: -1.14, rim: 'cap', gap: 0.055 },
    nose: [[0.2, 0.1], [0.36, 0.035], [0.5, 0.005], [0.66, 0], [0.75, 0.03]], tail: [[0.2, 0.12], [0.4, 0.02], [0.6, 0], [0.86, 0.035]],
    side: [[0.2, 0.05], [0.4, 0.012], [0.6, 0], [0.74, 0.012], [0.9, 0.05]],
    edge: [[-1.95, 0.83], [-1.2, 0.87], [0, 0.88], [0.9, 0.87], [1.6, 0.81], [1.95, 0.755]],
    plan: { front: 0.1, frontBow: 0.06, rear: 0.1, rearBow: 0.04, taper: 0.045 }, crown: 0.035, roll: 0.022, flare: 0.008,
    cab: { y0: 0.875, y1: 1.4, z0: -1.24, z1: 0.8, t0: -0.86, t1: 0.2, wb: 0.705, wt: 0.575, R: 0.07, bow: 0.05, backBow: 0.04, bulge: 0.02, roll: 0.05, crown: 0.045,
      side: [[0.6, -0.18, null, -0.17], [-0.25, -0.98, -0.24, -0.72]], sill: 0.03, head: 0.075 },
    seams: [[0.68, 0.3, 0.68, 0.87], [-0.215, 0.27, -0.215, 0.87], [-0.86, 0.58, -0.98, 0.87], [-0.215, 0.28, 0.68, 0.28], [-0.74, 0.28, -0.215, 0.28], [-0.74, 0.28, -0.86, 0.58]], lid: { front: 0.86, rear: -1.3, wide: 0.66 },
    seats: { y: 0.42, front: 0.1, rear: -0.72, x: 0.34 },
  },
  hatch: {
    L: 1.86, W: 0.8, H: 1.46, sill: 0.24, wheel: { r: 0.295, w: 0.18, front: 1.1, rear: -1.12, rim: 'alloy', gap: 0.045 },
    nose: [[0.18, 0.11], [0.32, 0.02], [0.46, 0], [0.62, 0.035], [0.76, 0.12]], tail: [[0.2, 0.09], [0.4, 0.005], [0.56, 0], [0.75, 0.04], [0.95, 0.1]],
    side: [[0.2, 0.06], [0.38, 0.015], [0.58, 0], [0.76, 0.012], [0.96, 0.06]],
    edge: [[-1.86, 0.96], [-1, 0.95], [0, 0.92], [0.85, 0.92], [1.35, 0.87], [1.7, 0.79], [1.86, 0.745]],
    plan: { front: 0.17, frontBow: 0.1, rear: 0.2, rearBow: 0.07, taper: 0.07 }, crown: 0.06, roll: 0.05, flare: 0.016,
    cab: { y0: 0.92, y1: 1.46, z0: -1.74, z1: 1.04, t0: -1.36, t1: 0.16, wb: 0.735, wt: 0.575, R: 0.13, bow: 0.1, backBow: 0.07, bulge: 0.03, roll: 0.075, crown: 0.045,
      side: [[0.66, -0.2, null, -0.2], [-0.27, -1.02, -0.27, -0.9]], sill: 0.035, head: 0.09 },
    seams: [[0.72, 0.32, 0.72, 0.92], [-0.235, 0.27, -0.235, 0.92], [-0.9, 0.62, -1.02, 0.93], [-0.235, 0.27, 0.72, 0.27], [-0.78, 0.27, -0.235, 0.27], [-0.78, 0.27, -0.9, 0.62]], lid: { front: 1.02, rear: null, wide: 0.64 },
    seats: { y: 0.45, front: 0.12, rear: -0.74, x: 0.35 },
  },
  jeep: {
    L: 1.86, W: 0.82, H: 1.68, sill: 0.42, wheel: { r: 0.345, w: 0.2, front: 1.16, rear: -1.12, rim: 'steel', gap: 0.075 },
    nose: [[0.36, 0.05], [0.5, 0.012], [0.7, 0], [0.86, 0.008], [0.96, 0.035]], tail: [[0.36, 0.05], [0.5, 0.01], [0.75, 0], [1.02, 0.015]],
    side: [[0.38, 0.035], [0.55, 0.008], [0.72, 0], [0.9, 0.006], [1.04, 0.035]],
    edge: [[-1.86, 1.03], [-1, 1.04], [0.6, 1.03], [1.3, 1.0], [1.86, 0.95]],
    plan: { front: 0.09, frontBow: 0.05, rear: 0.09, rearBow: 0.03, taper: 0.03 }, crown: 0.03, roll: 0.03, flare: 0.02,
    cab: { y0: 1.035, y1: 1.68, z0: -1.8, z1: 0.72, t0: -1.7, t1: 0.3, wb: 0.765, wt: 0.675, R: 0.08, bow: 0.05, backBow: 0.03, bulge: 0.012, roll: 0.05, crown: 0.035,
      side: [[0.52, -0.3, null, -0.29], [-0.4, -1.56, -0.39, -1.5]], sill: 0.035, head: 0.1 },
    seams: [[0.6, 0.48, 0.6, 1.03], [-0.35, 0.45, -0.35, 1.03], [-0.35, 0.45, 0.6, 0.45]], lid: { front: 0.78, rear: null, wide: 0.68 },
    seats: { y: 0.62, front: 0.02, rear: -0.88, x: 0.35 },
  },
  van: {
    L: 2.6, W: 0.88, H: 2.34, sill: 0.34, wheel: { r: 0.33, w: 0.2, front: 1.6, rear: -1.5, rim: 'steel', gap: 0.06 },
    nose: [[0.26, 0.09], [0.42, 0.01], [0.6, 0], [0.8, 0.07], [0.98, 0.2]], tail: [[0.3, 0.06], [0.45, 0.01], [0.7, 0], [1.3, 0.0]],
    side: [[0.3, 0.05], [0.5, 0.012], [0.75, 0], [1.0, 0.004], [1.3, 0.02]],
    edge: [[-2.6, 1.22], [-1, 1.22], [1.6, 1.215], [2.0, 1.16], [2.35, 1.02], [2.6, 0.92]],
    plan: { front: 0.24, frontBow: 0.1, rear: 0.1, rearBow: 0.03, taper: 0.05 }, crown: 0.05, roll: 0.045, flare: 0.012,
    cab: { y0: 1.22, y1: 2.34, z0: -2.57, z1: 2.02, t0: -2.5, t1: 1.12, wb: 0.858, wt: 0.735, R: 0.11, bow: 0.1, backBow: 0.03, bulge: 0.03, roll: 0.13, crown: 0.06,
      side: [[1.62, 0.72, null, 0.72], [0.6, -0.42, 0.6, -0.42], [-0.52, -1.42, -0.52, -1.42], [-1.52, -2.34, -1.52, -2.32]], sill: 0.05, head: 0.42 },
    seams: [[1.66, 0.5, 1.66, 1.2], [0.66, 0.36, 0.66, 1.22], [0.66, 0.36, 1.3, 0.36], [-0.47, 0.36, -0.47, 1.22], [-0.47, 0.36, 0.66, 0.36], [-2.3, 0.98, 0.6, 0.98]], lid: { front: 2.06, rear: null, wide: 0.6 },
    seats: { y: 0.86, front: 1.02, rear: 0.02, x: 0.42, more: [-0.86, -1.74] },
  },
  truck: {
    L: 2.6, W: 0.86, H: 2.02, sill: 0.42, wheel: { r: 0.36, w: 0.2, front: 1.72, rear: -1.5, rim: 'steel', gap: 0.07 }, from: 0.92,
    nose: [[0.36, 0.05], [0.52, 0], [0.8, 0], [1.02, 0.03], [1.2, 0.08]], tail: [[0.36, 0], [1.2, 0]],
    side: [[0.4, 0.04], [0.6, 0.008], [0.8, 0], [1.0, 0.004], [1.2, 0.03]],
    edge: [[0.9, 1.12], [1.6, 1.12], [2.3, 1.08], [2.6, 1.03]],
    plan: { front: 0.16, frontBow: 0.08, rear: 0.05, rearBow: 0.0, taper: 0.03 }, crown: 0.04, roll: 0.04, flare: 0.02,
    cab: { y0: 1.12, y1: 2.02, z0: 0.95, z1: 2.42, t0: 1.0, t1: 1.98, wb: 0.815, wt: 0.71, R: 0.1, bow: 0.07, backBow: 0.0, bulge: 0.015, roll: 0.08, crown: 0.05,
      side: [[2.18, 1.24, null, 1.24]], sill: 0.04, head: 0.16 },
    seams: [[2.26, 0.9, 2.26, 1.1], [1.18, 0.5, 1.18, 1.12], [2.13, 0.72, 2.26, 0.9]], lid: { front: 2.44, rear: null, wide: 0.6 },
    seats: { y: 0.86, front: 1.36, rear: null, x: 0.4 },
  },
};

/* Hers is the saloon, a little shorter: there is a gate to be got through. */
{
  const k = 0.9; const S = BODY.saloon; const z = (list) => list.map(([a, y, b, d]) => (b === undefined ? [a * k, y] : [a * k, y, b * k, d]));
  BODY.hers = { ...S, L: S.L * k, wheel: { ...S.wheel, front: S.wheel.front * k, rear: S.wheel.rear * k }, edge: z(S.edge), seams: z(S.seams),
    lid: { ...S.lid, front: S.lid.front * k, rear: S.lid.rear * k }, seats: { ...S.seats, front: S.seats.front * k, rear: S.seats.rear * k },
    cab: { ...S.cab, z0: S.cab.z0 * k, z1: S.cab.z1 * k, t0: S.cab.t0 * k, t1: S.cab.t1 * k, side: S.cab.side.map((w) => w.map((v) => v && v * k)) } };
}

/* -------------------------------------------------------------------- */
/* Panels                                                                */
/* -------------------------------------------------------------------- */

const tint = new THREE.Color();
function bench() {
  const pos = []; const nor = []; const ink = []; const rig = []; const idx = [];
  return {
    pos, nor, ink, rig, idx,
    /** A sheet of points, `P[i][j]`. It faces away from `from`, or if it is
        `inward` towards it. `look` may be a function of i and j. */
    sheet(P, look, { from = null, inward = false, wheel = 0, skip = null, normals = null } = {}) {
      const base = pos.length / 3; const rows = P.length; const cols = P[0].length;
      const N = Array.from({ length: rows * cols }, () => [0, 0, 0]);
      const faces = []; let way = 0;
      const at = (i, j) => P[i][j];
      const face = (a, b, c) => {
        const [p, q, r] = [at(...a), at(...b), at(...c)];
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const size = Math.hypot(...n); if (size < 1e-9) return;
        for (const [i, j] of [a, b, c]) { const m = N[i * cols + j]; m[0] += n[0]; m[1] += n[1]; m[2] += n[2]; }
        if (from) way += n[0] * (p[0] - from[0]) + n[1] * (p[1] - from[1]) + n[2] * (p[2] - from[2]);
        faces.push([a, b, c]);
      };
      for (let i = 0; i < rows - 1; i += 1) for (let j = 0; j < cols - 1; j += 1) {
        const hole = skip?.(i, j);
        const before = faces.length;
        face([i, j], [i + 1, j], [i + 1, j + 1]); face([i, j], [i + 1, j + 1], [i, j + 1]);
        if (hole) faces.length = before; // it has a say in how its neighbours face, and is not there
      }
      const turned = (way < 0) !== inward;
      for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) {
        const p = at(i, j); let n = normals ? normals(i, j) : N[i * cols + j];
        const l = Math.hypot(...n) || 1; const s = (normals ? 1 : turned ? -1 : 1) / l;
        const { part = PART.fixed, hex = '#ffffff', ao = 1, rough = 0.6, metal = 0, raw = null } = typeof look === 'function' ? look(i, j, p) : look;
        if (raw) tint.setRGB(...raw); else tint.set(hex);
        pos.push(p[0], p[1], p[2]); nor.push(n[0] * s, n[1] * s, n[2] * s);
        ink.push(Math.sqrt(tint.r), Math.sqrt(tint.g), Math.sqrt(tint.b), part / 255); rig.push(wheel / 255, ao, rough, metal);
      }
      for (const f of faces) { const [a, b, c] = f.map(([i, j]) => base + i * cols + j); if (turned) idx.push(a, c, b); else idx.push(a, b, c); }
    },
    geometry() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor, (v) => Math.round(v * 127)), 3, true));
      g.setAttribute('ink', new THREE.BufferAttribute(Uint8Array.from(ink, (v) => Math.round(v * 255)), 4, true));
      g.setAttribute('rig', new THREE.BufferAttribute(Uint8Array.from(rig, (v) => Math.round(v * 255)), 4, true));
      g.setIndex(new THREE.BufferAttribute(pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
      return g;
    },
  };
}

/* How finely: seen from beside it, from over the road, and from far off. */
const FINE = [
  { corner: 6, front: 4, side: 9, arch: 7, up: 8, roll: 3, across: 8, wheel: 24, small: true, inside: true, lamp: 14 },
  { corner: 3, front: 2, side: 4, arch: 4, up: 4, roll: 2, across: 4, wheel: 12, small: true, inside: true, lamp: 8 },
  { corner: 1, front: 1, side: 1, arch: 2, up: 2, roll: 1, across: 2, wheel: 7, small: false, inside: false, lamp: 6 },
];

/** One of them, at one of the three. Two sets of panels: what is solid, and the
    glass. */
export function beat(which, level = 0) {
  const S = BODY[which]; const kind = which === 'hers' ? 'saloon' : which; const F = FINE[level];
  const solid = bench(); const glass = bench();
  const { L, W, sill, wheel, plan, cab } = S;
  const [nose, tail, side, edge] = [curve(S.nose), curve(S.tail), curve(S.side), curve(S.edge)];
  const back = S.from ?? -L; // where the body stops, which on a truck is behind the cab
  const mid = [0, 0.7, S.from ? (L + back) / 2 : 0];
  const PAINT = { part: PART.paint, rough: kind === 'jeep' || kind === 'truck' ? 0.2 : 0.1, metal: 0 };
  const archR = wheel.r + wheel.gap;

  /* ---- where the outside of it is ---- */

  const swell = (z, y) => { // the lip of an arch
    let s = 0;
    for (const w of [wheel.front, wheel.rear]) { const d = Math.hypot(z - w, y - wheel.r) - archR; if (y > wheel.r * 0.6) s += Math.exp(-((d - 0.02) ** 2) / 0.0022); }
    return S.flare * s;
  };
  const halfW = (y) => W - side(y);
  /** Round the outline: `end` 1 for the front and -1 for the back, `d` metres
      from the middle of that end, at height y, `out` from the surface. */
  function round(end, d, y, out = 0) {
    const s = Math.sign(d) || 1; let a = Math.abs(d);
    const R = end > 0 ? plan.front : plan.rear; const bow = end > 0 ? plan.frontBow : plan.rearBow;
    const w = halfW(y) - plan.taper; const face = end > 0 ? L - nose(y) : -(S.from ? -back : L) + tail(y);
    const flat = Math.max(0.02, w - R); const z0 = face - end * bow;
    let p; let n;
    if (a <= flat) { const t = a / flat; p = [a, y, face - end * bow * t * t]; const sl = (2 * bow * t) / flat; const l = Math.hypot(sl, 1); n = [sl / l, 0, end / l]; }
    else {
      a -= flat; const lean = Math.atan2(2 * bow, flat); const arc = R * (Math.PI / 2 - lean);
      if (a <= arc) { const t = lean + (a / arc) * (Math.PI / 2 - lean); p = [flat + R * (Math.sin(t) - Math.sin(lean)), y, z0 - end * R * (Math.cos(lean) - Math.cos(t))]; n = [Math.sin(t), 0, end * Math.cos(t)]; }
      else { const z = z0 - end * (R * Math.cos(lean) + (a - arc)); p = [flank(z, y)[0], y, z]; n = [1, 0, 0]; }
    }
    return [s * (p[0] + n[0] * out), p[1], p[2] + n[2] * out, s * n[0], n[2]];
  }
  /* Whatever the height, the corners are done with by here. */
  const most = (f, a, b) => Math.max(...run(a, b, 12).map(f));
  const [frontAt, rearAt] = [L - plan.front - plan.frontBow - most(nose, sill, edge(L)), back + plan.rear + plan.rearBow + most(tail, sill, edge(back))];
  function flank(z, y, out = 0) {
    // In towards each end, from a little past the wheel.
    const t = z > wheel.front - 0.3 ? (z - wheel.front + 0.3) / (frontAt - wheel.front + 0.3) : !S.from && z < wheel.rear + 0.3 ? (wheel.rear + 0.3 - z) / (wheel.rear + 0.3 - rearAt) : 0;
    return [halfW(y) - plan.taper * Math.min(1, t) ** 2 + swell(z, y) + out, y, z];
  }

  /* ---- the outline, as a list of places round it ---- */

  const places = []; // { top, low, at(y, in) }
  const R0 = (end) => { const R = end > 0 ? plan.front : plan.rear; const bow = end > 0 ? plan.frontBow : plan.rearBow; return { R, bow }; };
  const endPlaces = (end) => {
    const list = [];
    const { R, bow } = R0(end);
    for (const t of run(0, 1, F.front)) list.push((y, i) => { const flat = Math.max(0.02, halfW(y) - plan.taper - R); return round(end, t * flat, y, -i); });
    for (const t of run(0, 1, F.corner).slice(1)) list.push((y, i) => { const flat = Math.max(0.02, halfW(y) - plan.taper - R); const lean = Math.atan2(2 * bow, flat); return round(end, flat + t * R * (Math.PI / 2 - lean) * 0.9999, y, -i); });
    return list.map((at) => ({ at: (y, i = 0) => at(y, i).slice(0, 3), low: sill + (end > 0 ? 0.02 : 0.05) }));
  };
  places.push(...endPlaces(1));
  const arches = [wheel.front, wheel.rear].filter((w) => w > back);
  const stops = [[frontAt - 0.004, 'run']];
  for (const w of arches) stops.push([w + archR, 'in', w], [w - archR, 'out', w]);
  stops.push([rearAt + 0.004, 'run']);
  const line = [];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const [a, , w] = stops[i]; const [b] = stops[i + 1];
    if (stops[i][1] === 'in') { // over the wheel
      for (const t of run(0, Math.PI, F.arch * 2)) line.push({ z: w + archR * Math.cos(t), low: wheel.r + archR * Math.sin(t) });
    } else if (a - b > 0.01) for (const z of run(a, b, Math.max(1, Math.round((F.side * (a - b)) / 1.6)))) line.push({ z, low: sill });
  }
  for (const { z, low } of line) places.push({ at: (y, i = 0) => { const p = flank(z, y); return [p[0] - i, y, z]; }, low: Math.min(low, edge(z) - 0.04), z });
  if (!S.from) places.push(...endPlaces(-1).reverse());
  else places.push({ at: (y, i = 0) => [flank(back, y)[0] - i, y, back], low: sill }, { at: (y) => [0, y, back], low: sill });

  /* ---- the body up to the shoulder ---- */

  const topOf = (p) => { const z = p.at(0.7)[2]; return edge(z); };
  const strips = places.map((p) => {
    const top = topOf(p) - S.roll; const list = [];
    for (const v of run(0, 1, F.up)) list.push(p.at(mix(p.low, top, v)));
    for (const a of run(0, Math.PI / 2, F.roll).slice(1)) { const q = p.at(top + S.roll * Math.sin(a) * 0.999, S.roll * (1 - Math.cos(a))); list.push([Math.max(0, q[0]), top + S.roll * Math.sin(a), q[2]]); }
    return list;
  });
  const aoOf = (p) => mix(0.55, 1, Math.min(1, Math.max(0, (p[1] - sill) / 0.3)));
  for (const s of [1, -1]) solid.sheet(strips.map((r) => r.map(([x, y, z]) => [x * s, y, z])), (i, j, p) => ({ ...PAINT, ao: aoOf(p) }), { from: mid });

  /* ---- the bonnet, and the boot if it has one ---- */

  const dome = (z, a, b) => { const t = Math.min(1, Math.max(0, Math.min(z - a, b - z) / 0.42)); return Math.sin((t * Math.PI) / 2); }; // nothing at its edges
  const lids = (list, crown) => {
    const rows = list.map((r) => { const [x, y, z] = r.at(-1); return run(1, -1, F.across).map((u) => { const k = Math.sin((u * Math.PI) / 2); return [x * k, y + crown(z) * (1 - k * k), z]; }); });
    solid.sheet(rows, PAINT, { from: [0, -3, mid[2]] });
  };
  const cowl = cab.z1 - cab.bow - cab.R - 0.03; // as far as the feet of the pillars, under the dashboard
  const isFront = strips.filter((r) => r.at(-1)[2] > cowl);
  const joined = (z) => { const top = edge(z) - S.roll; const q = flank(z, top); return [[q[0] - S.roll, top + S.roll, z]]; };
  // It lies flat where it meets the screen.
  lids([...isFront, joined(cowl)], (z) => S.crown * dome(z, cowl - 0.12, strips[0].at(-1)[2]));
  if (!S.from) { const deck = cab.z0 + cab.backBow + cab.R + 0.03; const isBack = strips.filter((r) => r.at(-1)[2] < deck); lids([joined(deck), ...isBack], (z) => S.crown * 0.7 * dome(z, strips.at(-1).at(-1)[2], deck + 0.12)); }

  /* ---- the part with the windows ---- */

  const cz = (v) => [mix(cab.z1, cab.t1, v), mix(cab.z0, cab.t0, v)];
  const cw = (v) => mix(cab.wb, cab.wt, v) + cab.bulge * 4 * v * (1 - v);
  const tallCab = cab.y1 - cab.y0; const vRoll = 1 - cab.roll / tallCab;
  const ring = []; // { kind of pane it begins, at(v, in) }
  const push = (at, pane) => ring.push({ at, pane });
  const frontFlat = (v) => cw(v) - cab.R;
  const screenX = 0.965; // of the flat of it, before the pillar
  const g = 0.018; // rubber
  const front = (t) => (v, i) => { const x = t * frontFlat(v); return [x, z1(v) - cab.bow * t * t - i, 0]; };
  const z1 = (v) => cz(v)[0]; const z0 = (v) => cz(v)[1];
  for (const t of run(0, screenX, F.front)) push(front(t), t < screenX ? 'glass' : 'rubber');
  push((v, i) => front(screenX + g / frontFlat(v))(v, i), 'pillar');
  for (const t of run(0, 1, F.corner)) push((v, i) => { const a = (t * Math.PI) / 2; const R = cab.R; return [frontFlat(v) + (R - i) * Math.sin(a), z1(v) - cab.bow - R + (R - i) * Math.cos(a)]; }, 'pillar');
  const sideAt = (b, t, off = 0) => (v, i) => [cw(v) - i, mix(b, t, v) + off];
  for (const [b0, b1, first, t1] of cab.side) {
    const t0 = first ?? cab.t1 - cab.bow - cab.R - 0.045; // as near the corner at the top as there is room for
    push(sideAt(b0, t0, g), 'rubber'); push(sideAt(b0, t0), 'glass'); push(sideAt(b1, t1), 'rubber'); push(sideAt(b1, t1, -g), 'pillar');
  }
  for (const t of run(1, 0, F.corner)) push((v, i) => { const a = (t * Math.PI) / 2; const R = cab.R; return [frontFlat(v) + (R - i) * Math.sin(a), z0(v) + cab.backBow + R - (R - i) * Math.cos(a)]; }, 'pillar');
  const behind = (t) => (v, i) => { const x = t * frontFlat(v); return [x, z0(v) + cab.backBow * t * t + i]; };
  const backX = kind === 'jeep' ? 0.86 : kind === 'van' ? 0.92 : 0.93;
  ring.at(-1).pane = 'pillar';
  push((v, i) => behind(backX + g / frontFlat(v))(v, i), 'rubber');
  for (const t of run(backX, 0, F.front)) push(behind(t), t > 0 ? 'glass' : 'end');

  const lo = cab.sill / tallCab; const hi = 1 - cab.head / tallCab; const gv = g / tallCab;
  const levels = [-0.08 / tallCab, lo, lo + gv, ...run(lo + gv, hi - gv, Math.max(1, F.up >> 1)).slice(1, -1), hi - gv, hi];
  const [glassFrom, glassTo] = [2, levels.length - 2];
  if (vRoll > hi + 0.01) levels.push(vRoll);
  const skin = (inset, roll) => ring.map((r) => {
    const list = levels.map((v) => { const [x, z] = r.at(v, inset); return [Math.max(0, x), mix(cab.y0, cab.y1, v), z]; });
    if (roll) {
      const from = levels.at(-1) * tallCab + cab.y0; const h = cab.y1 - inset - from;
      for (const a of run(0, Math.PI / 2, F.roll + (F.roll > 1 ? 1 : 0)).slice(1)) { const [x, z] = r.at(Math.min(1, levels.at(-1) + (h * Math.sin(a)) / tallCab), inset + cab.roll * (1 - Math.cos(a))); list.push([Math.max(0, x), from + h * Math.sin(a), z]); }
    }
    return list;
  });
  const middle = [0, (cab.y0 + cab.y1) / 2, (cab.z0 + cab.z1) / 2];
  const isGlass = (i, j) => ring[i]?.pane === 'glass' && j >= glassFrom && j < glassTo;
  const isRubber = (i, j) => { const a = ring[i]?.pane; const b = ring[i - 1]?.pane; return (a === 'glass' || a === 'rubber' || b === 'rubber') && j >= 1 && j <= glassTo + 1; };
  const outer = skin(0, true); const inner = skin(0.035, false);
  for (const s of [1, -1]) {
    const flip = (rows) => rows.map((r) => r.map(([x, y, z]) => [x * s, y, z]));
    // Painted, and the rubber round the panes laid over the paint.
    solid.sheet(flip(outer), PAINT, { from: middle, skip: isGlass });
    const rubber = { part: PART.fixed, hex: RUBBER, rough: 0.7 };
    if (F.small) solid.sheet(flip(skin(-0.003, false)), rubber, { from: middle, skip: (i, j) => isGlass(i, j) || j >= glassTo + 1 || j < 1 || !(ring[i].pane === 'rubber' || (ring[i].pane === 'glass' && (j < glassFrom || j >= glassTo))) || !isRubber(i, j) });
    solid.sheet(flip(inner), { part: PART.fixed, hex: '#3a3b3d', rough: 0.9, ao: 0.6 }, { from: middle, inward: true, skip: isGlass });
    // The glass, a little way in.
    glass.sheet(flip(skin(0.008, false)), { part: PART.glass, hex: '#ffffff', rough: 0.04 }, { from: middle, skip: (i, j) => !isGlass(i, j) });
  }
  { // the roof, and what it is lined with
    const top = (rows, crown, look, inward) => solid.sheet(rows.map((r) => { const [x, y, z] = r.at(-1); return run(1, -1, F.across).map((u) => { const k = Math.sin((u * Math.PI) / 2); return [x * k, y + crown * (1 - k * k) * dome(z, rows.at(-1).at(-1)[2], rows[0].at(-1)[2]), z]; }); }), look, { from: [0, -3, middle[2]], inward });
    top(outer, cab.crown, PAINT, false);
    if (F.inside) top(inner.map((r) => [[r.at(-1)[0], cab.y1 - 0.05, r.at(-1)[2]]]), cab.crown * 0.6, { part: PART.fixed, hex: '#8a867c', rough: 0.95, ao: 0.5 }, true);
  }

  /* ---- pieces put on to it ---- */

  const box = (x, y, z, w, h, d, look, wheelNo = 0) => {
    const [x0, x1, y0, y1, a, b] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2]; const from = [x, y + h / 2, z];
    for (const P of [
      [[[x0, y0, b], [x1, y0, b]], [[x0, y1, b], [x1, y1, b]]], [[[x0, y0, a], [x1, y0, a]], [[x0, y1, a], [x1, y1, a]]],
      [[[x0, y0, a], [x0, y0, b]], [[x0, y1, a], [x0, y1, b]]], [[[x1, y0, a], [x1, y0, b]], [[x1, y1, a], [x1, y1, b]]],
      [[[x0, y1, a], [x1, y1, a]], [[x0, y1, b], [x1, y1, b]]], [[[x0, y0, a], [x1, y0, a]], [[x0, y0, b], [x1, y0, b]]],
    ]) solid.sheet(P, look, { from, wheel: wheelNo });
  };
  /* A lump with round corners: a seat, a mirror, a sack. */
  const lump = (x, y, z, w, h, d, look, { square = 0.45, tilt = 0, n = level ? 6 : 10, wheelNo = 0 } = {}) => {
    const pw = (v) => Math.sign(v) * Math.abs(v) ** square;
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const P = run(0, Math.PI, Math.max(4, n >> 1)).map((a) => run(0, Math.PI * 2, n).map((b) => {
      const [px, py, pz] = [pw(Math.sin(a)) * pw(Math.cos(b)) * w / 2, pw(Math.cos(a)) * h / 2, pw(Math.sin(a)) * pw(Math.sin(b)) * d / 2];
      return [x + px, y + py * c - pz * s, z + py * s + pz * c];
    }));
    solid.sheet(P, look, { from: [x, y, z], wheel: wheelNo });
  };
  /* A bar following the outline, from d0 to d1 round it. */
  const sweep = (end, d0, d1, y, section, look, n = 2 + F.corner * 4 + F.front * 2) => {
    const P = run(d0, d1, n).map((d) => section.map(([o, h]) => round(end, d, y + h, o).slice(0, 3)));
    solid.sheet(P, look, { from: [0, y, 0] });
    for (const r of [P[0], P.at(-1)]) solid.sheet([r.slice(0, section.length >> 1), [...r].reverse().slice(0, section.length >> 1)], look, { from: [0, y, end * L * 0.5] });
  };
  /* Something set in the skin of one end: a lamp, a grille, a plate. */
  const inlay = (end, d0, d1, y0, y1, out, look, nx = 4, ny = 2) => {
    const P = [y0, ...run(y0, y1, ny), y1].map((y, j, all) => [d0, ...run(d0, d1, nx), d1].map((d, i, ds) => round(end, d, y, i === 0 || j === 0 || i === ds.length - 1 || j === all.length - 1 ? -0.012 : out).slice(0, 3)));
    // Set into a lamp or a plate is how far across it and how far up one is.
    const told = look.part === PART.plate || look.part === PART.head ? (i, j) => ({ ...look, raw: [Math.min(1, Math.max(0, (j - 1) / nx)), Math.min(1, Math.max(0, (i - 1) / ny)), look.part === PART.head ? 1 : 0] }) : look;
    solid.sheet(P, told, { from: [0, (y0 + y1) / 2, end * (L - 0.6)] });
  };
  const disc = (end, d, y, r, out, dome, look, rings = 2) => {
    const P = run(0, 1, rings).map((q) => run(0, Math.PI * 2, F.lamp).map((a) => { const p = round(end, d + Math.sin(a) * r * q, y + Math.cos(a) * r * q, 0); const c = round(end, d, y, out + dome * (1 - q * q)); return [p[0] + (c[3] ?? 0) * (out + dome * (1 - q * q)), p[1], p[2] + c[4] * (out + dome * (1 - q * q))]; }));
    P.push(P.at(-1).map((p) => [p[0], p[1], p[2] - end * (out + 0.02)]));
    const told = look.part === PART.head ? (i, j) => { const q = Math.min(1, i / rings); const a = (j / F.lamp) * Math.PI * 2; return { ...look, raw: [0.5 + 0.5 * q * Math.sin(a), 0.5 + 0.5 * q * Math.cos(a), 0] }; } : look;
    solid.sheet(P, told, { from: [0, y, end * (L - 0.6)] });
  };
  const chrome = { hex: CHROME, rough: 0.16, metal: 1 }; const black = { hex: TRIM, rough: 0.62 };
  const HEAD = { part: PART.head, hex: '#e9ecee', rough: 0.08, metal: 0.75 }; const TAIL = { part: PART.tail, hex: '#8e1512', rough: 0.14 };
  const BLINK = [{ part: PART.right, hex: '#d07a1c', rough: 0.16 }, { part: PART.left, hex: '#d07a1c', rough: 0.16 }];
  const PLATE = { part: PART.plate, hex: '#eceeea', rough: 0.4 };
  const both = (f) => { for (const s of [1, -1]) f(s); };
  const bar = (r, h) => { const n = level === 0 ? 8 : 4; return run(0, 1, n).map((t) => { const a = Math.PI * (0.5 - t); return [r * Math.max(0, Math.cos(a)) - 0.004, (h / 2) * Math.sin(a)]; }).reverse(); };
  const n0 = level === 0 ? 4 : 2;

  if (F.small || level === 2) {
    const flatF = W - plan.taper - plan.front; const wrap = flatF + plan.front * 1.5;
    const flatB = W - plan.taper - plan.rear; const wrapB = flatB + plan.rear * 1.5;
    if (kind === 'saloon') {
      sweep(1, -wrap - 0.3, wrap + 0.3, 0.42, bar(0.075, 0.1), chrome); sweep(-1, -wrapB - 0.3, wrapB + 0.3, 0.45, bar(0.075, 0.1), chrome);
      inlay(1, -0.33, 0.33, 0.52, 0.68, 0.004, { hex: '#0c0d0e', rough: 0.5 }, 6);
      if (F.small) for (const y of [0.535, 0.57, 0.605, 0.64, 0.665]) sweep(1, -0.33, 0.33, y, bar(0.014, 0.012), chrome, 4);
      both((s) => {
        disc(1, s * 0.5, 0.605, 0.105, 0.012, 0.0, chrome); disc(1, s * 0.5, 0.605, 0.088, 0.016, 0.022, HEAD, 3);
        inlay(1, s * 0.62, s * 0.7, 0.55, 0.66, 0.012, BLINK[s > 0 ? 1 : 0], 1);
        inlay(-1, s * 0.4, s * 0.56, 0.56, 0.7, 0.014, TAIL, 2); inlay(-1, s * 0.565, s * 0.66, 0.56, 0.7, 0.014, BLINK[s > 0 ? 1 : 0], 2);
      });
      inlay(1, -0.24, 0.24, 0.26, 0.36, 0.03, PLATE, 2); inlay(-1, -0.24, 0.24, 0.56, 0.67, 0.012, PLATE, 2);
    } else if (kind === 'hatch') {
      inlay(1, -0.42, 0.42, 0.26, 0.4, 0.004, { hex: '#0f1011', rough: 0.55 }, 6); inlay(1, -0.3, 0.3, 0.545, 0.6, 0.006, { hex: '#111315', rough: 0.4 }, 4);
      if (F.small) sweep(1, -0.3, 0.3, 0.572, bar(0.014, 0.014), chrome, 4);
      sweep(-1, -wrapB - 0.1, wrapB + 0.1, 0.42, bar(0.04, 0.14), black);
      both((s) => {
        inlay(1, s * 0.42, s * 0.78, 0.55, 0.68, 0.008, HEAD, n0 * 2, 3); inlay(1, s * 0.785, s * 0.87, 0.58, 0.68, 0.007, BLINK[s > 0 ? 1 : 0], 2);
        disc(1, s * 0.56, 0.33, 0.045, 0.01, 0.006, HEAD);
        inlay(-1, s * 0.56, s * 0.82, 0.66, 0.88, 0.014, TAIL, n0, 3); inlay(-1, s * 0.58, s * 0.76, 0.6, 0.655, 0.013, BLINK[s > 0 ? 1 : 0], n0);
      });
      inlay(1, -0.24, 0.24, 0.41, 0.51, 0.014, PLATE, 2); inlay(-1, -0.24, 0.24, 0.6, 0.7, 0.012, PLATE, 2);
    } else if (kind === 'jeep') {
      sweep(1, -wrap - 0.18, wrap + 0.18, 0.52, bar(0.1, 0.15), black); sweep(-1, -wrapB - 0.18, wrapB + 0.18, 0.52, bar(0.08, 0.15), black);
      inlay(1, -0.36, 0.36, 0.68, 0.88, 0.006, { hex: '#101112', rough: 0.55 }, 4);
      if (F.small) for (const x of run(-0.32, 0.32, 8)) inlay(1, x - 0.012, x + 0.012, 0.69, 0.87, 0.02, black, 1, 1);
      both((s) => {
        disc(1, s * 0.52, 0.78, 0.112, 0.01, 0, black); disc(1, s * 0.52, 0.78, 0.095, 0.014, 0.024, HEAD, 3);
        inlay(1, s * 0.665, s * 0.73, 0.72, 0.84, 0.014, BLINK[s > 0 ? 1 : 0], 1);
        inlay(-1, s * 0.62, s * 0.72, 0.72, 0.86, 0.016, TAIL, 1); inlay(-1, s * 0.62, s * 0.72, 0.865, 0.94, 0.016, BLINK[s > 0 ? 1 : 0], 1);
      });
      inlay(1, -0.24, 0.24, 0.47, 0.57, 0.105, PLATE, 2); inlay(-1, -0.62, -0.2, 0.62, 0.72, 0.012, PLATE, 2);
    } else if (kind === 'van') {
      sweep(1, -wrap - 0.1, wrap + 0.1, 0.46, bar(0.05, 0.24), black); sweep(-1, -wrapB - 0.1, wrapB + 0.1, 0.48, bar(0.06, 0.16), black);
      inlay(1, -0.38, 0.38, 0.64, 0.82, 0.006, { hex: '#101112', rough: 0.55 }, 4);
      if (F.small) for (const y of [0.67, 0.71, 0.75, 0.79]) sweep(1, -0.38, 0.38, y, bar(0.014, 0.014), black, 4);
      both((s) => {
        inlay(1, s * 0.44, s * 0.72, 0.64, 0.84, 0.01, HEAD, n0 * 2, 3); inlay(1, s * 0.725, s * 0.84, 0.66, 0.83, 0.009, BLINK[s > 0 ? 1 : 0], 2);
        inlay(-1, s * 0.72, s * 0.83, 0.68, 1.0, 0.014, TAIL, 2); inlay(-1, s * 0.72, s * 0.83, 1.005, 1.12, 0.014, BLINK[s > 0 ? 1 : 0], 2);
      });
      inlay(1, -0.24, 0.24, 0.42, 0.52, 0.056, PLATE, 2); inlay(-1, -0.24, 0.24, 0.6, 0.7, 0.012, PLATE, 2);
    } else {
      sweep(1, -wrap - 0.1, wrap + 0.1, 0.5, bar(0.07, 0.18), { hex: '#d9dad6', rough: 0.5 });
      inlay(1, -0.5, 0.5, 0.72, 0.86, 0.006, { hex: '#101112', rough: 0.55 }, 4);
      both((s) => { disc(1, s * 0.6, 0.76, 0.1, 0.01, 0, chrome); disc(1, s * 0.6, 0.76, 0.085, 0.014, 0.022, HEAD, 3); inlay(1, s * 0.7, s * 0.78, 0.9, 0.99, 0.012, BLINK[s > 0 ? 1 : 0], 2); });
      inlay(1, -0.24, 0.24, 0.45, 0.55, 0.076, PLATE, 2);
    }
  }
  if (F.small) {
    /* Handles, a strip down the side, mirrors, wipers. */
    const doors = S.cab.side.slice(0, kind === 'van' ? 1 : 2); const hy = edge(0) - (kind === 'van' ? 0.16 : 0.1);
    both((s) => {
      for (const [i, w] of doors.entries()) { if (kind === 'jeep' && i) break; const z = w[1] + 0.09; const p = flank(z, hy); lump(s * (p[0] + 0.012), hy, z, 0.022, 0.026, 0.13, kind === 'saloon' ? chrome : black, { n: 6 }); }
      if (kind === 'saloon' || kind === 'hatch') { const y = kind === 'saloon' ? 0.6 : 0.5; for (const [a, b] of [[wheel.front - archR - 0.03, wheel.rear + archR + 0.03]]) solid.sheet(run(a, b, 6).map((z) => [[0, -0.02], [0.011, -0.013], [0.011, 0.013], [0, 0.02]].map(([o, h]) => { const p = flank(z, y + h, o); return [s * p[0], p[1], p[2]]; })), kind === 'saloon' ? chrome : black, { from: [0, y, 0] }); }
      const m = cab.side[0]; const mz = m[0] - (kind === 'van' || kind === 'truck' ? -0.02 : 0.05); const my = cab.y0 + 0.08; const tall = kind === 'van' || kind === 'truck';
      lump(s * (cab.wb + (tall ? 0.16 : 0.12)), my + (tall ? 0.12 : 0.02), mz, tall ? 0.15 : 0.17, tall ? 0.28 : 0.115, 0.075, kind === 'hatch' ? PAINT : black, { n: level ? 6 : 14, square: 0.6 });
      lump(s * (cab.wb + 0.04), my - 0.01, mz, 0.11, 0.03, 0.04, black, { n: 6 });
    });
    for (const x0 of [-0.42, 0.12]) { // wipers, at rest
      const P = run(0, 1, 2).map((t) => { const x = x0 + t * 0.42; const v = 0.05 + 0.035 * t; const k = Math.abs(x) / frontFlat(v); return [0.004, 0.018].map((o) => [x, mix(cab.y0, cab.y1, v + o), z1(v + o) - cab.bow * k * k + 0.014]); });
      solid.sheet(P, black, { from: middle });
    }
    if (kind === 'van') { // where it is going, inside the screen, and a rack to put what will not go in on
      const v = 0.13; box(0.36, mix(cab.y0, cab.y1, v), z1(v) - 0.12, 0.42, 0.16, 0.012, { hex: '#f3d64a', rough: 0.6 });
      for (const x of [-0.56, 0.56]) box(x, cab.y1 + 0.07, -0.8, 0.03, 0.03, 2.3, black); for (const z of run(-1.9, 0.3, 5)) box(0, cab.y1 + 0.055, z, 1.14, 0.02, 0.03, black);
    }
  }
  if (kind === 'jeep') { // the spare
    const n = F.wheel; const ring2 = [[0.12, 0], [0.13, 0.16], [0.2, 0.19], [0.31, 0.185], [0.34, 0.15], [0.345, 0.04], [0.32, 0]];
    solid.sheet(run(0, Math.PI * 2, n).map((a) => ring2.map(([r, o]) => [0.16 + Math.sin(a) * r, 0.92 + Math.cos(a) * r, -L - 0.02 - o])), (i, j) => ({ hex: j < 2 ? '#9da1a4' : RUBBER, rough: j < 2 ? 0.4 : 0.85 }), { from: [0.16, 0.92, -L - 0.08] });
    solid.sheet([run(0, Math.PI * 2, n).map(() => [0.16, 0.92, -L - 0.12]), run(0, Math.PI * 2, n).map((a) => [0.16 + Math.sin(a) * 0.13, 0.92 + Math.cos(a) * 0.13, -L - 0.17])], { hex: '#8d9194', rough: 0.45, metal: 0.4 }, { from: [0.16, 0.92, 0] });
  }

  /* ---- under it, and the wheels ---- */

  const under = { hex: '#101010', rough: 0.95, ao: 0.4 };
  solid.sheet([[[W - 0.1, sill + 0.03, L - 0.16], [-W + 0.1, sill + 0.03, L - 0.16]], [[W - 0.1, sill + 0.03, -L + 0.16], [-W + 0.1, sill + 0.03, -L + 0.16]]], under, { from: [0, 3, 0] });
  for (const [wi, z] of [[2, wheel.front], [1, wheel.rear]]) for (const s of [1, -1]) {
    const inX = W - 0.36; const steps = run(-0.25, Math.PI + 0.25, F.arch * 2);
    const outX = (a) => (z > back ? flank(z + archR * Math.cos(a), Math.max(sill, wheel.r + archR * Math.sin(a)))[0] : W - 0.05) - 0.002;
    if (z > back) {
      solid.sheet(steps.map((a) => [0, 0.03, 1].map((t, k) => [s * mix(outX(a), inX, t), wheel.r + archR * Math.sin(a), z + archR * Math.cos(a)]).map((p) => p)), (i, j) => ({ hex: j ? '#0b0b0b' : '#2a2b2c', rough: 0.9, ao: 0.5 }), { from: [s * (inX + outX(1)) / 2, wheel.r, z], inward: true });
      solid.sheet([steps.map(() => [s * inX, wheel.r, z]), steps.map((a) => [s * inX, wheel.r + archR * Math.sin(a), z + archR * Math.cos(a)])], { hex: '#080808', rough: 1, ao: 0.4 }, { from: [0, wheel.r, z] });
    }
    /* A tyre with a shoulder to it, and what is in the middle. The places are
       counted from the middle of the wheel outwards. */
    const { r, w, rim } = wheel; const cx = s * (W - w / 2 - 0.02); const no = wi === 2 ? (s > 0 ? 1 : 2) : s > 0 ? 3 : 4;
    const rr = r * 0.66; const n = F.wheel;
    const tyre = level === 2 ? [[rr, 0.4], [r * 0.95, 0.46], [r, 0.3], [r, -0.4], [rr, -0.45]] : [[rr, 0.34], [rr * 1.05, 0.46], [r * 0.86, 0.5], [r * 0.965, 0.45], [r, 0.34], [r, -0.34], [r * 0.965, -0.45], [r * 0.8, -0.5], [rr, -0.42], [rr * 0.95, -0.1], [0.02, -0.06]];
    solid.sheet(run(0, Math.PI * 2, n).map((a) => tyre.map(([q, o]) => [cx + s * o * w, r + Math.cos(a) * q, z + Math.sin(a) * q])), (i, j) => ({ hex: level < 2 && (j === 4 || j === 5) ? '#26272a' : j > 8 ? '#0c0c0d' : RUBBER, rough: 0.86 }), { from: [cx - s * 0.3, r, z], wheel: no });
    const spokes = rim === 'alloy' ? 5 : rim === 'steel' ? 8 : 0; const m = level === 0 ? (spokes || 6) * 6 : level === 1 ? (spokes || 6) * 3 : n;
    const face = (q, a) => {
      if (level === 2) return [0.2 - 0.05 * q, rim === 'cap' ? CHROME : '#8c9094', 0.4];
      if (rim === 'cap') return [0.36 + 0.09 * Math.sqrt(Math.max(0, 1 - (q / 0.72) ** 2)) - (q > 0.72 ? 0.12 * Math.min(1, (q - 0.72) / 0.1) - 0.5 * Math.max(0, q - 0.86) : 0), q > 0.7 && q < 0.86 ? '#6d7175' : CHROME, 0.2];
      const between = Math.abs(((((a / (Math.PI * 2)) * spokes) % 1) + 1) % 1 - 0.5) * 2; // 1 on a spoke, 0 between
      if (rim === 'alloy') { const hole = q > 0.3 && q < 0.88 && between < 0.62; return [hole ? -0.1 : 0.3 + 0.1 * (1 - q), hole ? '#141516' : '#c3c7ca', hole ? 0.9 : 0.3]; }
      const hole = q > 0.62 && q < 0.8 && between < 0.4; const hub = q < 0.3; return [hole ? -0.1 : hub ? 0.34 : 0.12 + 0.25 * Math.abs(q - 0.55), hole ? '#101112' : '#9a9ea1', hole ? 0.9 : 0.42];
    };
    const qs = level === 0 ? [0, 0.12, 0.29, 0.31, 0.5, 0.61, 0.63, 0.79, 0.81, 0.87, 0.89, 1] : level === 1 ? [0, 0.3, 0.62, 0.8, 0.88, 1] : [0, 1];
    solid.sheet(qs.map((q) => run(0, Math.PI * 2, m).map((a) => { const [o] = face(q, a + 0.02); return [cx + s * (q === 1 ? 0.36 : o) * w, r + Math.cos(a) * q * rr, z + Math.sin(a) * q * rr]; })), (i, j) => { const [, hex, rough] = face(qs[i], (j / m) * Math.PI * 2 + 0.02); return { hex, rough, metal: rough < 0.8 ? 0.8 : 0, ao: rough < 0.8 ? 1 : 0.5 }; }, { from: [0, r, z], wheel: no });
  }

  /* ---- what can be seen through the windows ---- */

  if (F.inside) {
    const cloth = { hex: SEAT[kind], rough: 0.95, ao: 0.75 }; const { y, front: fz, rear: rz, x, more = [] } = S.seats;
    const wide = W * 2 - 0.2; const [a, b] = [cab.z0 + 0.12, cab.z1 - 0.1]; const floor = sill + 0.08; const top = cab.y0 + 0.02;
    const lining = { hex: '#2b2c2e', rough: 0.95, ao: 0.6 }; const mm = [0, (floor + top) / 2, (a + b) / 2];
    for (const s of [1, -1]) solid.sheet([[[s * wide / 2, floor, a], [s * wide / 2, floor, b]], [[s * wide / 2, top, a], [s * (cab.wb - 0.03), top, b]]], lining, { from: mm, inward: true });
    solid.sheet([[[-wide / 2, floor, a], [wide / 2, floor, a]], [[-wide / 2, floor, b], [wide / 2, floor, b]]], { ...lining, ao: 0.4 }, { from: mm, inward: true });
    solid.sheet([[[-wide / 2, floor, a], [wide / 2, floor, a]], [[-wide / 2, top, a], [wide / 2, top, a]]], lining, { from: mm, inward: true });
    // The dashboard, its top a hand below the glass.
    const dz = fz + 0.62; solid.sheet([[floor, dz + 0.1], [y + 0.18, dz], [cab.y0 - 0.03, dz + 0.02], [cab.y0 + 0.015, dz + 0.09], [cab.y0 + 0.01, b + 0.08]].map(([py, pz]) => run(-1, 1, 4).map((t) => [t * (wide / 2), py, pz])), { hex: '#1c1d1f', rough: 0.85 }, { from: [0, floor, b + 0.6] });
    if (!S.from && kind !== 'van' && rz !== null) solid.sheet([[[-wide / 2, top - 0.02, a], [wide / 2, top - 0.02, a]], [[-wide / 2, top - 0.02, rz - 0.2], [wide / 2, top - 0.02, rz - 0.2]]], { hex: '#232426', rough: 0.95 }, { from: [0, 0, a] });
    const seat = (sx, sz, w) => {
      lump(sx, y - 0.06, sz, w, 0.17, 0.5, cloth); lump(sx, y + 0.28, sz - 0.27, w, 0.6, 0.15, cloth, { tilt: -0.2 });
      if (w < 0.7) lump(sx, y + 0.66, sz - 0.35, 0.25, 0.16, 0.09, cloth, { tilt: -0.15, square: 0.6 });
    };
    seat(x, fz, 0.48); seat(-x, fz, 0.48);
    if (rz !== null) { if (kind === 'van') for (const z of [rz, ...more]) { seat(x, z, 0.46); seat(-x, z, 0.46); } else seat(0, rz, wide - 0.12); }
    { // the wheel in the driver's hands
      const n = level ? 10 : 18; const [wy, wz, lean, R] = [y + 0.33, fz + 0.43, kind === 'truck' || kind === 'van' ? 0.8 : 0.42, 0.185];
      const P = run(0, Math.PI * 2, n).map((q) => run(0, Math.PI * 2, 4).map((e) => { const k = R + 0.013 * Math.cos(e); const o = 0.013 * Math.sin(e); const u = k * Math.cos(q); return [x + k * Math.sin(q), wy + u * Math.cos(lean) + o * Math.sin(lean), wz + u * Math.sin(lean) * 1 - o * Math.cos(lean)]; }));
      solid.sheet(P, { hex: '#141517', rough: 0.6 }, { from: null });
      box(x, wy - 0.02, wz + 0.04, 0.05, 0.04, 0.16, black); box(x, wy - 0.012, wz, 0.34, 0.024, 0.02, black);
    }
  }

  /* ---- what the truck is for ---- */

  if (S.from) {
    const [z0t, z1t] = [-L, back - 0.1]; const zc = (z0t + z1t) / 2; const long = z1t - z0t; const deck = 0.86; const BW = W - 0.01;
    const board = { part: PART.paint, rough: 0.5, ao: 0.95 };
    for (const s of [1, -1]) { box(s * 0.36, 0.56, zc + 0.2, 0.09, 0.14, long + 0.5, { hex: '#1a1b1c', rough: 0.8 }); box(s * (BW - 0.02), deck, zc, 0.04, 0.4, long, board); if (F.small) for (const z of run(z0t + 0.02, z1t - 0.02, 4)) box(s * (BW + 0.012), deck - 0.06, z, 0.03, 0.48, 0.05, black); }
    box(0, deck - 0.09, zc, BW * 2, 0.09, long, { hex: '#4a3f33', rough: 0.9, ao: 0.8 }); box(0, deck, z0t + 0.02, BW * 2, 0.4, 0.04, board); box(0, deck, z1t - 0.02, BW * 2, 0.62, 0.04, board);
    // Its lamps hang under the back of that, on an iron, with the plate between them.
    box(0, 0.66, z0t + 0.03, BW * 1.84, 0.13, 0.03, { hex: '#1a1b1c', rough: 0.8 });
    both((s) => { box(s * 0.62, 0.675, z0t + 0.008, 0.17, 0.1, 0.03, TAIL); box(s * 0.76, 0.675, z0t + 0.008, 0.1, 0.1, 0.03, BLINK[s > 0 ? 1 : 0]); });
    solid.sheet([0.67, 0.78].map((y) => [0.24, -0.24].map((x) => [x, y, z0t + 0.006])), (i, j) => ({ ...PLATE, raw: [j ? 0 : 1, i, 0] }), { from: [0, 0.72, z0t + 1] });
    // Sacks, and crates with something green in them.
    const sack = ['#b99a68', '#a88657', '#c4a878']; let k = 0;
    for (const [sx, sy, sz, turn] of [[-0.44, 0, -2.2, 0], [0.12, 0, -2.25, 1], [0.56, 0, -2.0, 0], [-0.3, 0, -1.62, 1], [-0.42, 0.24, -2.05, 1], [0.22, 0.24, -2.12, 0]]) { k += 1; lump(sx, deck + 0.13 + sy, sz, turn ? 0.4 : 0.62, 0.27, turn ? 0.66 : 0.42, { hex: sack[k % 3], rough: 0.95, ao: 0.85 }, { square: 0.7, n: level === 2 ? 5 : 9 }); }
    for (const [sx, sz, sy] of [[0.5, -1.2, 0], [-0.5, -0.95, 0], [0.02, -0.86, 0], [0.5, -0.62, 0], [-0.46, -0.4, 0], [0.04, -0.34, 0], [0.5, -1.1, 0.27], [0.28, -0.5, 0.27]]) {
      box(sx, deck + sy, sz, 0.46, 0.26, 0.4, { hex: '#a9814f', rough: 0.9, ao: 0.9 });
      if (F.small) for (let i = 0; i < 6; i += 1) lump(sx - 0.14 + (i % 3) * 0.14, deck + sy + 0.27, sz - 0.09 + (i > 2 ? 0.18 : 0), 0.15, 0.13, 0.15, { hex: ['#5f8a35', '#6f9a3f', '#a33b22'][(k + (i > 3 ? 1 : 0)) % 3], rough: 0.7 }, { square: 0.9, n: level ? 5 : 7 });
      k += 1;
    }
  }
  return { solid, glass };
}

/** Where the driver sits and where there is room for others, for people: x, how
    high the cushion is, and z. */
export function seatsOf(kind) {
  const { y, front, rear, x, more = [] } = BODY[kind].seats;
  const list = [[x, y, front], [-x, y, front]];
  if (rear !== null) for (const z of [rear, ...more]) list.push([-x, y, z], [x, y, z]);
  return list;
}

/* -------------------------------------------------------------------- */
/* Drawing them                                                          */
/* -------------------------------------------------------------------- */

export const NEAR = [11, 27]; // how far off the second sort is good enough, and the third

const HEAD = /* glsl */`
  attribute vec4 ink;
  attribute vec4 rig;    // which wheel; how much in the dark; how rough; how much metal
  attribute vec4 iAt;    // x, z, which way, nose up or down
  attribute vec4 iGo;    // wheels turned, wheels steered, lights, brake
  attribute vec4 iPaint; // its colour, and its indicators: -1 left, 1 right, 2 both
  attribute vec4 iWear;  // how dirty, which dirt, how much snow is on it, how far it leans
  uniform vec4 axles;    // the wheels: how far out, how high, and where along
  void place( inout vec3 p, inout vec3 n ) {
    float wheel = floor( rig.x * 255.0 + 0.5 );
    if ( wheel > 0.5 ) {
      vec3 hub = vec3( mod( wheel, 2.0 ) > 0.5 ? axles.x : - axles.x, axles.y, wheel < 2.5 ? axles.z : axles.w );
      vec3 at = p - hub;
      float c = cos( iGo.x ); float s = sin( iGo.x );
      at.yz = vec2( at.y * c - at.z * s, at.y * s + at.z * c );
      n.yz = vec2( n.y * c - n.z * s, n.y * s + n.z * c );
      if ( wheel < 2.5 ) {
        c = cos( iGo.y ); s = sin( iGo.y );
        at.xz = vec2( at.x * c + at.z * s, at.z * c - at.x * s );
        n.xz = vec2( n.x * c + n.z * s, n.z * c - n.x * s );
      }
      p = at + hub;
    } else {
      p.y += p.z * iAt.w + p.x * iWear.w;
    }
    float c = cos( iAt.z ); float s = sin( iAt.z );
    p = vec3( p.x * c + p.z * s + iAt.x, p.y + 0.02, p.z * c - p.x * s + iAt.y );
    n = vec3( n.x * c + n.z * s, n.y, n.z * c - n.x * s );
  }`;

const TOLD = /* glsl */`
  varying vec3 vInk; varying vec4 vRig; varying vec3 vOwn; varying vec3 vFace; varying vec3 vGlow; varying vec3 vStands; varying vec3 vWear; flat varying int vPart;`;

const WEATHER = `${WET_PARS}\nuniform sampler2D surfGrime;`;
const PAINTED = /* glsl */`
  uniform vec4 seams[ 8 ]; uniform vec4 lids; uniform vec4 bulk; uniform float uSnow;
  float seamTo( vec2 p, vec2 a, vec2 b ) { vec2 d = b - a; return length( p - a - d * clamp( dot( p - a, d ) / max( dot( d, d ), 1e-6 ), 0.0, 1.0 ) ); }
  /* Letters nobody can read, and the blue at the end of the plate. */
  vec3 plateOf( vec2 p, float own ) {
    vec2 q = vec2( p.x + 0.165, p.y ) / vec2( 0.05, 0.062 ); float i = floor( q.x ); vec2 f = fract( q );
    vec2 g = floor( vec2( f.x, clamp( q.y, 0.0, 0.999 ) ) * vec2( 4.0, 5.0 ) );
    float on = step( 0.42, fract( sin( dot( vec3( g, i + own * 91.0 ), vec3( 12.99, 78.23, 37.7 ) ) ) * 43758.5 ) ) * step( g.x, 2.5 ) * step( 0.0, i ) * step( i, 6.5 ) * step( 0.0, q.y ) * step( q.y, 1.0 ) * step( 0.5, abs( i - 2.0 ) + 0.0 ) * step( 0.5, abs( i - 5.0 ) + 0.0 );
    vec3 c = mix( vec3( 0.80, 0.81, 0.79 ), vec3( 0.05 ), on );
    return p.x < - 0.195 ? vec3( 0.03, 0.09, 0.42 ) : c;
  }`;

/** `surfaces` is what surfaces.js hands round, for its one sheet of patches and
    for what the weather is doing. */
export function buildCoaches({ surfaces, snow }, { most = 26 } = {}) {
  const shared = { ...surfaces, uSnow: snow };
  const materials = {};
  const make = (kind) => {
    const S = BODY[kind];
    const own = {
      axles: { value: new THREE.Vector4(S.W - S.wheel.w / 2 - 0.02, S.wheel.r, S.wheel.front, S.wheel.rear) },
      seams: { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...(S.seams[i] ?? [99, 99, 99, 99]))) },
      lids: { value: new THREE.Vector4(S.lid.front, S.lid.rear ?? -99, S.lid.wide, S.cab.y0) },
      bulk: { value: new THREE.Vector4(S.L, S.W, S.sill, S.H) },
    };
    const stand = (shader) => {
      Object.assign(shader.uniforms, shared, own);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${HEAD}\n${TOLD}`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
          vec3 objectNormal = normal; vec3 carAt = position;
          place( carAt, objectNormal );
          vPart = int( ink.a * 255.0 + 0.5 ); vOwn = position; vFace = normal; vRig = rig; vStands = ( modelMatrix * vec4( carAt, 1.0 ) ).xyz; vWear = iWear.xyz;
          vInk = ink.rgb * ink.rgb; if ( vPart == 0 ) vInk *= iPaint.rgb;
          vGlow = vec3( 0.0 );
          if ( vPart == ${PART.head} ) vGlow = vec3( 1.0, 0.93, 0.74 ) * 2.6 * iGo.z;
          if ( vPart == ${PART.tail} ) vGlow = vec3( 1.0, 0.05, 0.03 ) * ( 0.45 * iGo.z + 1.7 * iGo.w );
          if ( vPart == ${PART.left} && ( iPaint.a < - 0.5 || iPaint.a > 1.5 ) || vPart == ${PART.right} && iPaint.a > 0.5 ) vGlow = vec3( 1.0, 0.42, 0.04 ) * 1.5;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = carAt;');
    };
    const solid = new THREE.MeshStandardMaterial({ name: 'coachwork', toneMapped: false });
    solid.defines = { ...solid.defines, COACH: 1 };
    solid.onBeforeCompile = (shader) => {
      stand(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${TOLD}\n${PAINTED}\n${WEATHER}`)
        .replace('#include <color_fragment>', /* glsl */`
          vec3 c = vInk; float carRough = vRig.z; float carMetal = vRig.w; float dark = vRig.y;
          vec3 px = fwidth( vOwn );
          if ( vPart == ${PART.plate} ) c = plateOf( vec2( ( vFace.z > 0.0 ? vInk.x - 0.5 : 0.5 - vInk.x ) * 0.48, vInk.y * 0.1 - 0.018 ), vWear.y );
          if ( vPart == ${PART.head} ) {
            // A bowl behind ribbed glass, and the bulb in the middle of it. A long lamp has two.
            vec2 q = vInk.z > 0.5 ? vec2( fract( vInk.x * 2.0 ) * 2.0 - 1.0, vInk.y * 2.0 - 1.0 ) : vInk.xy * 2.0 - 1.0;
            float r = length( q ); float ribs = 0.5 + 0.5 * sin( vInk.x * ( vInk.z > 0.5 ? 150.0 : 80.0 ) );
            c = vec3( 0.62, 0.65, 0.68 ) * mix( 0.35, 1.0, smoothstep( 1.25, 0.35, r ) ) * ( 0.72 + 0.28 * ribs ) * ( 0.55 + 0.55 * smoothstep( - 0.9, 0.7, - q.y ) );
            c = mix( c, vec3( 0.95 ), 0.8 * ( 1.0 - smoothstep( 0.10, 0.2, r ) ) );
            c = mix( c, vec3( 0.05 ), smoothstep( 0.9, 1.0, max( abs( vInk.x * 2.0 - 1.0 ), abs( vInk.y * 2.0 - 1.0 ) ) ) * step( 0.5, vInk.z ) );
            carMetal = 0.25; carRough = 0.1;
          }
          if ( vPart == 0 ) {
            // Where one panel stops and the next begins: four millimetres of dark.
            float line = 0.0; float wide = 0.0024;
            if ( abs( vFace.x ) > 0.6 ) {
              float d = 9.0; for ( int i = 0; i < 8; i ++ ) d = min( d, seamTo( vOwn.zy, seams[ i ].xy, seams[ i ].zw ) );
              float p = length( px.zy ); line = ( 1.0 - smoothstep( wide, wide + p, d ) ) * min( 1.0, 2.5 * wide / p );
            } else if ( vFace.y > 0.5 && vOwn.y < lids.w + 0.03 ) {
              float d = 9.0;
              if ( vOwn.z > lids.x - 0.2 ) d = abs( abs( vOwn.x ) - lids.z * ( 1.0 - 0.10 * smoothstep( lids.x, bulk.x, vOwn.z ) ) );
              if ( vOwn.z < lids.y + 0.2 ) d = min( abs( abs( vOwn.x ) - lids.z ), abs( vOwn.z - lids.y ) );
              float p = length( px.xz ); line = ( 1.0 - smoothstep( wide, wide + p, d ) ) * min( 1.0, 2.5 * wide / p );
            }
            c *= 1.0 - 0.85 * line; carRough = mix( carRough, 0.8, line );
          }
          /* What comes up off the road: thickest low down and behind a wheel, and a
             film of it over everything. */
          bool turns = vRig.x > 0.0;
          vec2 on = abs( vFace.x ) > 0.6 ? vOwn.zy : abs( vFace.y ) > 0.6 ? vOwn.xz : vOwn.xy;
          vec4 patch1 = texture2D( surfGrime, on * 0.45 + vWear.y * 7.0 ); vec4 patch2 = texture2D( surfGrime, on * 1.9 + vWear.y * 3.0 );
          float low = 1.0 - smoothstep( bulk.z - 0.05, bulk.z + 0.55, vOwn.y + 0.22 * ( patch1.x - 0.5 ) );
          float mud = turns ? 0.34 : low * ( 0.5 + 0.5 * patch2.y );
          mud = clamp( mud * vWear.x * 1.15 + vWear.x * 0.16 * smoothstep( 0.25, 0.9, patch1.z ) * ( 0.6 + 0.4 * max( vFace.y, 0.0 ) ), 0.0, 0.86 );
          if ( vPart > ${PART.fixed} && vPart < ${PART.plate} ) mud *= 0.55;
          // Rain takes the dust off, and what is left is darker.
          float open_ = wetHow.x > 0.0 ? outOfDoors( vStands + vec3( 0.0, 0.4, 0.0 ) ) : 1.0;
          float wet = wetHow.w > 0.5 ? 0.0 : wetHow.x * open_;
          mud *= 1.0 - 0.4 * wet;
          c = mix( c, vec3( 0.24, 0.195, 0.14 ) * ( 0.7 + 0.5 * patch2.x ) * ( 1.0 - 0.45 * wet ), mud );
          carRough = mix( mix( carRough, 0.92, mud ), min( carRough, 0.14 ), wet * ( vPart == 0 ? 0.8 : 0.4 ) ); carMetal *= 1.0 - mud;
          // One that has stood out all night has snow on it.
          float white = vWear.z * uSnow * smoothstep( 0.35, 0.8, vFace.y ) * step( vRig.x, 0.0 ) * smoothstep( 0.18, 0.4, patch1.y + 0.3 );
          c = mix( c, vec3( 0.86, 0.87, 0.90 ), white ); carRough = mix( carRough, 0.85, white ); carMetal *= 1.0 - white;
          diffuseColor.rgb = c * mix( 1.0, dark, 0.75 );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = carRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = carMetal;')
        // Lacquer over the paint.
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tif ( vPart == 0 ) material.specularColor = mix( vec3( 0.055 ), vec3( 0.03 ), mud );')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\treflectedLight.indirectDiffuse *= dark; reflectedLight.indirectSpecular *= dark * dark;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += vGlow;');
    };
    /* Glass is mostly what is behind it. What it adds is the street, more of it
       the more it is looked along; what it takes away is a third. */
    const glass = new THREE.MeshStandardMaterial({ name: 'coach-glass', toneMapped: false, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    glass.defines = { ...glass.defines, COACH: 1 };
    glass.onBeforeCompile = (shader) => {
      stand(shader);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${TOLD}\nuniform float uSnow; uniform vec4 bulk;\n${WEATHER}`)
        .replace('#include <color_fragment>', /* glsl */`
          vec4 film = texture2D( surfGrime, ( abs( vFace.x ) > 0.6 ? vOwn.zy : vOwn.xy ) * 0.8 + vWear.y * 5.0 );
          float dusty = vWear.x * ( 0.05 + 0.22 * smoothstep( 0.35, 0.9, film.x ) );
          float white = vWear.z * uSnow * smoothstep( 0.2, 0.5, vFace.y + 0.25 * film.y );
          diffuseColor = vec4( mix( vec3( 0.012, 0.018, 0.016 ), vec3( 0.36, 0.32, 0.25 ), dusty ) , 0.34 + 0.6 * dusty );
          diffuseColor = mix( diffuseColor, vec4( 0.84, 0.85, 0.88, 1.0 ), white );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.04, 0.6, max( dusty, white ) );')
        .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( totalDiffuse * diffuseColor.a + totalSpecular, diffuseColor.a );')
        // The haze belongs to what is behind it, which has had its share.
        .replace('#include <fog_fragment>', 'vec3 unhazed = airSqueeze( gl_FragColor.rgb );\n#include <fog_fragment>\ngl_FragColor.rgb = mix( unhazed, gl_FragColor.rgb, diffuseColor.a );');
    };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, name: 'coach-shade' });
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${HEAD}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = position; vec3 carN = normal; place( transformed, carN );');
    };
    materials[kind] = { solid, glass, depth };
  };

  const group = new THREE.Group();
  group.name = 'coaches';
  const sets = new Map(); // kind, level
  const attrs = () => Object.fromEntries(['iAt', 'iGo', 'iPaint', 'iWear'].map((n) => [n, new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage)]));
  /** Beats out one of them; there is a frame's work in each. */
  function build(kind, level) {
    if (!materials[kind]) make(kind);
    const { solid, glass } = beat(kind, level); const a = attrs(); const { solid: paint, glass: pane, depth } = materials[kind];
    const meshes = [[solid, paint], [glass, pane]].map(([b, m], i) => {
      const geo = b.geometry(); for (const [n, v] of Object.entries(a)) geo.setAttribute(n, v);
      geo.instanceCount = 0;
      const mesh = new THREE.Mesh(geo, m);
      Object.assign(mesh, { name: `coach-${kind}-${level}${i ? '-glass' : ''}`, frustumCulled: false, castShadow: !i, receiveShadow: !i, customDepthMaterial: depth, visible: false, renderOrder: i ? 3 : 0 });
      group.add(mesh);
      return mesh;
    });
    sets.set(`${kind}${level}`, { meshes, attrs: a, n: 0, triangles: (solid.idx.length + glass.idx.length) / 3 });
  }
  let triangles = 0; let drawn = 0;
  const paints = new Map();
  const rgb = (hex) => { if (!paints.has(hex)) paints.set(hex, tint.set(hex).toArray()); return paints.get(hex); };
  return {
    group, build, kinds: Object.keys(BODY).filter((k) => k !== 'hers'),
    begin() { for (const s of sets.values()) s.n = 0; triangles = 0; drawn = 0; },
    add({ kind, x, z, yaw, paint, roll = 0, steer = 0, lights = 0, brake = 0, blink = 0, pitch = 0, lean = 0, off = 0, muck = 0.4, own = 0, snow: white = 0 }) {
      const s = sets.get(`${kind}${off < NEAR[0] ? 0 : off < NEAR[1] ? 1 : 2}`);
      if (!s || s.n >= most) return;
      s.attrs.iAt.setXYZW(s.n, x, z, yaw, pitch);
      s.attrs.iGo.setXYZW(s.n, roll, steer, lights, brake);
      s.attrs.iPaint.setXYZW(s.n, ...rgb(paint), blink);
      s.attrs.iWear.setXYZW(s.n, muck, own, white, lean);
      s.n += 1; triangles += s.triangles; drawn += 1;
    },
    end() {
      for (const s of sets.values()) {
        for (const m of s.meshes) { m.visible = s.n > 0; m.geometry.instanceCount = s.n; }
        if (s.n) for (const a of Object.values(s.attrs)) a.needsUpdate = true;
      }
    },
    count: () => ({ drawn, triangles }),
  };
}
