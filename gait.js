/* gait.js — how a body stands, walks, runs and sits.
 *
 * A doll's legs are swung from the hip and its feet go where they go, which is
 * mostly along the ground. Here it is the other way about. Where each foot is
 * comes first: planted, and staying where it was put while the body goes over
 * it; up on its toe; through the air; down on its heel. Then how high the hips
 * can be with both of them reached, and then what the thigh and the shin have
 * to do about it.
 *
 * What the arms, the back and the head do is told to it, in the same numbers
 * that the old figures were moved with (people.js, the list `P`), so that one
 * piece of code says what somebody is doing whichever way they are drawn.
 *
 * There is no drawing here, and nothing of three.js: numbers in, and out come
 * twenty turns and places, three rows of four to a bone, for bodies.js.
 */

export const BONES = ['hips', 'waist', 'chest', 'neck', 'head', 'jaw', 'clavL', 'clavR', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
const PARENT = [-1, 0, 1, 2, 3, 4, 2, 2, 6, 7, 8, 9, 10, 11, 0, 0, 14, 15, 16, 17];
const TAU = Math.PI * 2;
/* The numbers of a pose. The first sixteen are people.js's own; these come
   after: how far each arm is turned in on itself, so that a bent forearm goes
   across and not straight ahead, and how far a mouth is open. */
export const MORE = { rollL: 16, rollR: 17, mouth: 18, shrug: 19 };
export const POSE = 20;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

/* Three by three, by rows. */
const mul = (a, b, o) => {
  for (let i = 0; i < 9; i += 3) {
    const [x, y, z] = [a[i], a[i + 1], a[i + 2]];
    o[i] = x * b[0] + y * b[3] + z * b[6]; o[i + 1] = x * b[1] + y * b[4] + z * b[7]; o[i + 2] = x * b[2] + y * b[5] + z * b[8];
  }
  return o;
};
/* Turned about x, then z, then y: what a neck and a shoulder are told in. */
const turned = (x, y, z, o) => {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  // Ry * Rz * Rx
  o[0] = c * e; o[1] = -c * f * a + d * b; o[2] = c * f * b + d * a;
  o[3] = f; o[4] = e * a; o[5] = -e * b;
  o[6] = -d * e; o[7] = d * f * a + c * b; o[8] = -d * f * b + c * a;
  return o;
};
/* The turn that lays a limb along `d` with its front towards `f`, where at rest
   it lies along `d0`, facing forward. */
const F0 = new Float64Array(9);
const F1 = new Float64Array(9);
function frame(dx, dy, dz, fx, fy, fz, o) { // by columns: along, front, and the third
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const k = fx * dx + fy * dy + fz * dz; fx -= dx * k; fy -= dy * k; fz -= dz * k;
  const m = Math.hypot(fx, fy, fz) || 1; fx /= m; fy /= m; fz /= m;
  o[0] = dx; o[3] = dy; o[6] = dz; o[1] = fx; o[4] = fy; o[7] = fz;
  o[2] = dy * fz - dz * fy; o[5] = dz * fx - dx * fz; o[8] = dx * fy - dy * fx;
  return o;
}
function laid(d0, dx, dy, dz, fx, fy, fz, o) {
  frame(d0[0], d0[1], d0[2], 0, 0, 1, F0); frame(dx, dy, dz, fx, fy, fz, F1);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) o[i * 3 + j] = F1[i * 3] * F0[j * 3] + F1[i * 3 + 1] * F0[j * 3 + 1] + F1[i * 3 + 2] * F0[j * 3 + 2];
  return o;
}

/** What there is to know of a figure before anybody is one: its lengths. */
export function measure({ joints, tall }) {
  const J = joints; const at = (n) => J[BONES.indexOf(n)];
  const from = J.map((j, i) => (PARENT[i] < 0 ? j : j.map((v, k) => v - J[PARENT[i]][k])));
  const len = (v) => Math.hypot(...v);
  return {
    J, from, tall,
    thigh: len(from[16]), shin: len(from[18]), ankle: at('footL')[1], hipHigh: at('hips')[1], hipWide: at('thighL')[0],
    limbs: [16, 17, 18, 19].map((i) => from[i]),
  };
}

/** How much of a run it is, 0 to 1. Nobody goes for long at what is neither: past
    a brisk walk it is soon a run. */
export const runOf = (speed) => clamp((speed - 2.2) / 0.9, 0, 1);

/** How far somebody goes in two steps, at a speed, for their height. Whoever runs
    takes longer ones and not only more of them: under three a second. */
export const strideOf = (speed, tall) => (0.80 + 0.42 * speed + runOf(speed) * (0.15 + 0.044 * speed)) * (tall / 1.7);

/* Where a foot is, `u` of the way round its own circle: on its heel at 0, off
   its toe at `duty`, and back. Forward of the hips, up, and how far the toe is
   tipped up; for a leg `k` times as long as a grown one's. */
const foot = { z: 0, y: 0, tip: 0 };
/** How much of two steps a foot is on the ground for. */
export const dutyOf = (run) => lerp(0.62, 0.28, run);
/** And how much of that is ahead of the hips: it leaves the ground further behind
    somebody than it came down in front of them. */
export const aheadOf = (run) => lerp(0.385, 0.33, run);
/* The way through the air, in eight steps: how far along it a foot is, how much
   higher than the straight line between where it left and where it comes down, and
   how its toe is tipped. It is what people's knees and hips have been measured at
   (docs/ART_BIBLE.md, 113), and not a bow. Walking: up behind, close over the
   ground under them, and out in front a little early with the leg all but
   straight. Running: up behind them first, further back than it left the ground,
   with the sole to the sky, and then all the way through at the height of a knee. */
const WALKS = { along: [0, 0.061, 0.173, 0.324, 0.528, 0.758, 0.95, 1.022, 1], over: [0, 0.070, 0.084, 0.050, -0.004, -0.018, -0.006, 0.004, 0], tip: [-1.02, -1.0, -0.79, -0.54, -0.26, 0.0, 0.20, 0.33, 0.36] };
const RUNS = { along: [0, -0.120, -0.090, 0.048, 0.202, 0.393, 0.681, 0.967, 1], over: [0, 0.135, 0.245, 0.290, 0.262, 0.180, 0.085, 0.040, 0], tip: [-1.0, -1.36, -1.55, -1.60, -1.38, -0.98, -0.45, 0.02, 0.18] };
const through = (list, w) => {
  const x = w * 8; const i = Math.min(7, Math.floor(x)); const f = x - i;
  const [a, b, c, d] = [list[Math.max(0, i - 1)], list[i], list[i + 1], list[Math.min(8, i + 2)]];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
};
const START = { z: 0, y: 0, tip: 0 };
const END = { z: 0, y: 0, tip: 0 };
function planted(w, reach, run, ankle, k, o) {
  const heel = lerp(0.36, 0.18, run); const toe = lerp(1.02, 1.0, run); const lift = lerp(0.56, 0.42, run);
  let tip = 0; let pivot = 0;
  if (w < 0.15) { tip = heel * (1 - w / 0.15) ** 1.5; pivot = -0.055 * k; } else if (w > lift) { tip = -toe * ((w - lift) / (1 - lift)) ** lerp(1.6, 1.7, run); pivot = lerp(0.18, 0.165, run) * k; }
  const [c, s] = [Math.cos(tip), Math.sin(tip)];
  o.z = reach * (aheadOf(run) - w) + pivot - pivot * c - ankle * s; o.y = -pivot * s + ankle * c; o.tip = tip;
  return o;
}
export function footAt(u, reach, duty, run, ankle, k, o = foot) {
  if (u < duty) return planted(u / duty, reach, run, ankle, k, o);
  planted(1, reach, run, ankle, k, END); planted(0, reach, run, ankle, k, START);
  const w = (u - duty) / (1 - duty); const at = (what) => (run <= 0 ? through(WALKS[what], w) : run >= 1 ? through(RUNS[what], w) : lerp(through(WALKS[what], w), through(RUNS[what], w), run));
  o.z = lerp(END.z, START.z, at('along'));
  o.y = lerp(END.y, START.y, w) + at('over') * k;
  o.tip = at('tip');
  return o;
}

const R = Array.from({ length: 20 }, () => new Float64Array(9)); // each bone's turn, from the ground
const W = Array.from({ length: 20 }, () => new Float64Array(3)); // and where it has got to
const T = new Float64Array(9);
const stand = { z: 0, y: 0, tip: 0 };

/** Bends a figure `f` (from `measure`) and writes it into `out` from `at` on:
    twenty bones, twelve numbers each. `b` is somebody:
      x, y, z, yaw   where they are and which way they face
      tall, girth    in metres; and how stout, about 1
      p              the numbers of the pose, POSE of them
      phase          how far through two steps, 0 to 1, with the left heel down at 0
      stride, speed  how much of a walk it is, 0 to 1, and how fast
      sat, seat      how far they have sat down, and how high what they sit on is
      crouch         how far they have got down to the ground
      beat, t        what sets them apart from the next one, and the time
      feet           what keeps their feet where they were put, if anything does */
export function bear(f, b, out, at = 0) {
  const size = b.tall / f.tall; const { p } = b;
  const thigh = f.thigh * size; const shin = f.shin * size; const leg = thigh + shin; const k = leg / 0.86; const ankle = f.ankle * size;
  const go = b.stride ?? 0; const speed = b.speed ?? 0; const sat = b.sat ?? 0; const crouch = b.crouch ?? 0; const { t = 0, beat = 0 } = b;
  const run = runOf(speed); const duty = dutyOf(run); const phase = b.phase ?? 0;
  const reach = strideOf(speed, b.tall) * duty;
  const c2 = Math.cos(TAU * phase); const s2 = Math.sin(TAU * phase);

  /* ---- The hips ---- */
  // Standing, with the weight on one leg and then the other.
  const shift = Math.sin(t * 0.31 + beat * 3) * (1 - go) * (1 - sat);
  const lean = clamp(shift * 1.6, -1, 1);
  // Straight-legged, as people do stand: the one that has no weight on it gives a little.
  let high = leg * 0.9982 + ankle - 0.0045 * Math.abs(lean) * k;
  if (go > 0) {
    /* Lowest as a heel comes down, with that leg all but straight, and highest
       over the one that is standing: which is that much and no more, or it has
       to stand on a bent knee. */
    planted(0, reach, run, ankle, k, START);
    const low = START.y + Math.sqrt(Math.max(0.2, (leg * 0.9985) ** 2 - (START.z - 0.02 * k) ** 2));
    const top = ankle + leg * 0.997;
    const walk = low + Math.max(0, top - low) * 0.5 * (1 - Math.cos(2 * TAU * (phase - 0.015)));
    // Running it is the other way about: down on a knee that gives, and up through the air.
    const jog = leg * 0.952 + ankle - 0.030 * k * Math.cos(2 * TAU * (phase - 0.14));
    high = lerp(high, lerp(walk, jog, run), go);
  }
  high = lerp(high, (b.seat ?? 0.45) + 0.10 * size * (0.6 + 0.4 * b.girth), sat);
  high = lerp(high, leg * 0.50 + ankle, crouch);
  const hx = (0.022 * lean + 0.020 * s2 * go * (1 - run)) * k;
  turned(0.06 * crouch, -0.085 * c2 * go + b.p[14] * 0.12, 0.035 * lean * (1 - go) - 0.045 * s2 * go * (1 - 0.5 * run) + p[15], R[0]);
  W[0][0] = hx; W[0][1] = high; W[0][2] = -0.07 * crouch * k;

  /* ---- The back, the neck and the head ---- */
  const breath = Math.sin(t * 1.5 + beat) * 0.008;
  const step = (i, x, y, z) => { mul(R[PARENT[i]], turned(x, y, z, T), R[i]); };
  const twist = p[14]; const bent = p[8];
  step(1, bent * 0.45, twist * 0.35 + 0.075 * c2 * go, -0.02 * lean * (1 - go) + 0.035 * s2 * go * (1 - 0.5 * run));
  step(2, bent * 0.55 + breath, twist * 0.53 + 0.095 * c2 * go, -0.012 * lean * (1 - go) + 0.015 * s2 * go);
  step(3, p[10] * 0.4 - breath, p[9] * 0.4 - 0.05 * c2 * go, 0);
  step(4, p[10] * 0.6, p[9] * 0.6 - 0.03 * c2 * go, p[9] * 0.05);
  step(5, (p[18] ?? 0) * 0.22, 0, 0);
  /* ---- The arms ---- */
  for (let s = 0; s < 2; s += 1) {
    const side = s ? -1 : 1; const x = p[4 + s]; const el = Math.min(p[6 + s], -0.05); const wide = p[12 + s] - 0.07; const roll = p[16 + s] ?? 0;
    const up = clamp((-x - 1.2) / 1.4, 0, 1); // past level the shoulder has to go up with it
    step(6 + s, 0, side * clamp(-x * 0.10, -0.1, 0.16), side * (0.34 * up + (p[19] ?? 0)));
    // Out from the side, forward, and then turned in on itself.
    const [cx, sx, cz, sz, cr, sr] = [Math.cos(x), Math.sin(x), Math.cos(side * wide), Math.sin(side * wide), Math.cos(-side * roll), Math.sin(-side * roll)];
    // Rz * Rx * Ry
    T[1] = -sz * cx; T[2] = cz * sr + sz * sx * cr;
    T[0] = cz * cr - sz * sx * sr; T[3] = sz * cr + cz * sx * sr; T[4] = cz * cx; T[5] = sz * sr - cz * sx * cr;
    T[6] = -cx * sr; T[7] = sx; T[8] = cx * cr;
    mul(R[6 + s], T, R[8 + s]);
    step(10 + s, el, 0, 0);
    step(12 + s, -0.06 + el * 0.04, 0, side * 0.04);
  }
  /* Where all of those have got to. A stout figure's arms start further out. */
  for (let i = 1; i < 14; i += 1) {
    const d = f.from[i]; const q = R[PARENT[i]]; const o = W[PARENT[i]]; const wide = i >= 6 && i <= 9 ? b.girth : 1;
    const [x, y, z] = [d[0] * size * wide, d[1] * size, d[2] * size];
    W[i][0] = o[0] + q[0] * x + q[1] * y + q[2] * z; W[i][1] = o[1] + q[3] * x + q[4] * y + q[5] * z; W[i][2] = o[2] + q[6] * x + q[7] * y + q[8] * z;
  }

  /* ---- The legs ---- */
  for (let s = 0; s < 2; s += 1) {
    const side = s ? -1 : 1; const hip = W[14 + s]; const d = f.from[14 + s]; const q = R[0];
    hip[0] = W[0][0] + (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) * size; hip[1] = W[0][1] + (q[3] * d[0] + q[4] * d[1] + q[5] * d[2]) * size; hip[2] = W[0][2] + (q[6] * d[0] + q[7] * d[1] + q[8] * d[2]) * size;
    const wide = f.hipWide * size;
    // Stood still: one foot a little ahead, and turned out more than the other.
    const ahead = Math.sin(beat * 7) > 0 ? 1 : -1;
    stand.z = side * ahead * 0.035 * k; stand.y = ankle; stand.tip = 0;
    let ax = side * wide * 1.05; let out2 = 0.10 + (side === ahead ? 0.10 : 0);
    if (sat > 0) { stand.z = lerp(stand.z, (0.40 + 0.05 * side * ahead) * k, sat); ax = lerp(ax, side * wide * (b.apart ?? 1.2), sat); }
    if (crouch > 0) { const back = side === ahead ? 1 : 0; stand.z = lerp(stand.z, (back ? -0.22 : 0.15) * k, crouch); stand.tip = -0.85 * crouch * back; stand.y += 0.10 * k * crouch * back; ax = lerp(ax, side * wide * 1.4, crouch); }
    let [z, y, tip] = [stand.z, stand.y, stand.tip];
    let [down, air, flat] = [true, 0, z]; // on the ground, or how far through the air; and what it stands on
    if (go > 0) {
      let u = phase + (s ? 0.5 : 0); u -= Math.floor(u);
      footAt(u, reach, duty, run, ankle, k, foot);
      if (b.feet) { down = u < duty; air = down ? 0 : (u - duty) / (1 - duty); flat = lerp(z, down ? reach * (aheadOf(run) - u / duty) : foot.z, go); }
      z = lerp(z, foot.z, go); y = lerp(y, foot.y, go); tip = lerp(tip, foot.tip, go); ax = lerp(ax, side * wide * lerp(0.62, 0.35, run), go); out2 = lerp(out2, 0.09, go);
    }
    // The ground has hold of whoever has feet of their own (legs.js).
    if (b.feet) { const o = b.feet.hold(s, ax, flat, down, air, go); ax += o.x; z += o.z; y += o.y; }
    // From the hip to there: how long, and so how bent.
    let [dx, dy, dz] = [ax - hip[0], y - hip[1], z - hip[2]];
    const full = Math.hypot(dx, dy, dz); const l = clamp(full, Math.abs(thigh - shin) + 0.02, leg * 0.9992); dx /= full; dy /= full; dz /= full;
    const ca = clamp((thigh * thigh + l * l - shin * shin) / (2 * thigh * l), -1, 1); const sa = Math.sqrt(1 - ca * ca);
    // The knee goes to the front, and a little out where the foot points out.
    const [px, pz] = [Math.sin(side * out2 * (1 + sat)), Math.cos(out2)]; const e = px * dx + pz * dz;
    let [nx, ny, nz] = [px - dx * e, -dy * e, pz - dz * e]; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    const [tx, ty, tz] = [dx * ca + nx * sa, dy * ca + ny * sa, dz * ca + nz * sa];
    const knee = W[16 + s]; knee[0] = hip[0] + tx * thigh; knee[1] = hip[1] + ty * thigh; knee[2] = hip[2] + tz * thigh;
    const an = W[18 + s]; an[0] = hip[0] + dx * l; an[1] = hip[1] + dy * l; an[2] = hip[2] + dz * l;
    laid(f.limbs[s], tx, ty, tz, nx, ny, nz, R[14 + s]);
    laid(f.limbs[2 + s], an[0] - knee[0], an[1] - knee[1], an[2] - knee[2], nx, ny, nz, R[16 + s]);
    turned(-tip, side * out2 * 0.8, 0, R[18 + s]);
  }

  /* ---- Written out: turned to face the way they do, and put where they are.
     A stout one is wider about each bone, the limbs by half as much. */
  const [cy, sy] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  for (let i = 0; i < 20; i += 1) {
    const r = R[i]; const w = W[i]; const j = f.J[i]; const g = i < 3 ? b.girth : i === 4 || i === 5 || i > 17 || i === 12 || i === 13 ? 1 : (1 + b.girth) / 2;
    const o = at + i * 12;
    for (let c = 0; c < 3; c += 1) {
      const m = size * (c === 1 ? 1 : g); const [x, z] = [r[c], r[6 + c]];
      out[o + c] = (cy * x + sy * z) * m; out[o + 4 + c] = r[3 + c] * m; out[o + 8 + c] = (cy * z - sy * x) * m;
    }
    out[o + 3] = b.x + cy * w[0] + sy * w[2] - (out[o] * j[0] + out[o + 1] * j[1] + out[o + 2] * j[2]);
    out[o + 7] = b.y + w[1] - (out[o + 4] * j[0] + out[o + 5] * j[1] + out[o + 6] * j[2]);
    out[o + 11] = b.z + cy * w[2] - sy * w[0] - (out[o + 8] * j[0] + out[o + 9] * j[1] + out[o + 10] * j[2]);
  }
  return out;
}

/** Where a bone of somebody has got to, once `bear` has written them out. */
export function jointAt(f, out, at, name, o = [0, 0, 0]) {
  const i = BONES.indexOf(name); const j = f.J[i]; const q = at + i * 12;
  for (let r = 0; r < 3; r += 1) o[r] = out[q + r * 4] * j[0] + out[q + r * 4 + 1] * j[1] + out[q + r * 4 + 2] * j[2] + out[q + r * 4 + 3];
  return o;
}
