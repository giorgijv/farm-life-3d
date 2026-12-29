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
   across and not straight ahead, how far a mouth is open, both shoulders up, and
   how far each hand hangs back behind its arm. */
export const MORE = { rollL: 16, rollR: 17, mouth: 18, shrug: 19, handL: 20, handR: 21 };
export const POSE = 22;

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
export const strideOf = (speed, tall, run = runOf(speed)) => (0.76 + 0.47 * speed + run * (0.10 + 0.01 * speed)) * (tall / 1.7);

/* Where a foot is, `u` of the way round its own circle: on its heel at 0, off
   its toe at `duty`, and back. Forward of the hips, up, and how far the toe is
   tipped up; for a leg `k` times as long as a grown one's. */
const foot = { z: 0, y: 0, tip: 0 };
/** How much of two steps a foot is on the ground for. */
export const dutyOf = (run) => lerp(0.62, 0.28, run);
/** And how much of that is ahead of the hips: it leaves the ground further behind
    somebody than it came down in front of them. */
export const aheadOf = (run) => lerp(0.367, 0.34, run);
/** Two steps of `b` as they go now: on a stair it is so many treads, whatever they would rather. */
export const strideNow = (b, run = b.run ?? 0) => lerp(strideOf(b.speed, b.tall, run), b.tread ?? 0, Math.abs(b.climb ?? 0));
let stair = 0; // of whoever is being drawn: 1 up one, -1 down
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
  // Up a stair a foot comes down flat, and down one on its toes.
  if (w < 0.15) { const by = (1 - w / 0.15) ** 1.5; tip = heel * (1 - Math.abs(stair)) * by; pivot = -0.055 * k; if (stair < 0) { tip += 0.55 * stair * by; pivot += 0.235 * k * -stair; } } else if (w > lift) { tip = -toe * ((w - lift) / (1 - lift)) ** lerp(1.6, 1.7, run); pivot = lerp(0.18, 0.165, run) * k; }
  const [c, s] = [Math.cos(tip), Math.sin(tip)];
  o.z = reach * (aheadOf(run) - w) + pivot - pivot * c - ankle * s; o.y = -pivot * s + ankle * c; o.tip = tip;
  return o;
}
export function footAt(u, reach, duty, run, ankle, k, o = foot, had = 1) {
  if (u < duty) return planted(u / duty, reach, run, ankle, k, o);
  planted(1, reach, run, ankle, k, END); planted(0, reach, run, ankle, k, START);
  const w = (u - duty) / (1 - duty); const at = (what) => (run <= 0 ? through(WALKS[what], w) : run >= 1 ? through(RUNS[what], w) : lerp(through(WALKS[what], w), through(RUNS[what], w), run));
  o.z = lerp(END.z, START.z, at('along'));
  o.y = lerp(END.y, START.y, w) + at('over') * k;
  o.tip = at('tip'); if (stair) o.tip = lerp(o.tip, START.tip, Math.abs(stair) * ease(clamp((w - 0.35) / 0.65, 0, 1)));
  if (had < 1) { // it has had only so much of its time on the ground: up from there, and then as any other
    const [y, tip] = [END.y, END.tip]; planted(had, reach, run, ankle, k, END); const f = (1 - w) ** 4;
    o.z = lerp(END.z, START.z, at('along')); o.y += (END.y - y) * f; o.tip += (END.tip - tip) * f;
  }
  return o;
}

/* What the trunk does on top of the legs, all the way round. A walk is not one
   movement. The hips go first: the side that comes forward with its leg, and drops
   as soon as that leg is off the ground, since there is nothing under it. The
   shoulders go the other way about it, and a little after. The weight goes over to
   whichever foot is down; and the whole of them is quickest with both feet on the
   ground and slowest over one, so that they are not pushed along like a cupboard.
   The head has none of it: it looks where they are going.

   Radians and, for a leg as long as a grown one's, metres. `late` is how much of
   the round after the heel has come down each has got to the end of its way. */
const swings = { hipYaw: 0, hipRoll: 0, chestYaw: 0, chestRoll: 0, nod: 0, side: 0, on: 0, lean: 0 };
export function swayOf(phase, speed, run, go, o = swings) {
  const wave = (late) => Math.cos(TAU * (phase - late)); const twice = (late) => Math.cos(2 * TAU * (phase - late));
  const fast = clamp((speed - 0.7) / 1.4, 0, 1); // longer steps, and so more of it
  o.hipYaw = -lerp(0.055 + 0.065 * fast, 0.115, run) * wave(lerp(0.015, -0.03, run)) * go;
  o.hipRoll = lerp(0.082, 0.085, run) * wave(lerp(0.145, 0.13, run)) * go;
  o.chestYaw = lerp(0.055 + 0.055 * fast, 0.17, run) * wave(lerp(0.07, 0.045, run)) * go;
  o.chestRoll = -lerp(0.026, 0.045, run) * wave(lerp(0.20, 0.17, run)) * go;
  o.nod = lerp(0.014, 0.022, run) * twice(lerp(0.05, 0.14, run)) * go;
  o.side = lerp(0.021, 0.013, run) * wave(lerp(0.315, 0.22, run)) * go;
  o.on = lerp(0.013, 0.010, run) * Math.sin(2 * TAU * (phase - 0.02)) * go;
  o.lean = lerp(0.025 + 0.025 * fast, 0.13, run) * go;
  return o;
}

/* When they are at their lowest, after a heel has come down; and how much of the way
   up from there they are as it does. */
const GAVE = 0.05;
const GIVES = 0.5 * (1 - Math.cos(2 * TAU * GAVE));

/* The figures were made with their arms held out, and their shoulders went up with
   them. Nobody goes about like that: they hang, by this much. */
const DOWN = 0.09;

const R = Array.from({ length: 20 }, () => new Float64Array(9)); // each bone's turn, from the ground
const W = Array.from({ length: 20 }, () => new Float64Array(3)); // and where it has got to
const T = new Float64Array(9);
const stand = { z: 0, y: 0, tip: 0 };
const FEET = [0, 1].map(() => ({ x: 0, y: 0, z: 0, tip: 0, out: 0, turn: 0, holds: 0 }));

/** Which foot somebody has ahead, before they have walked anywhere. */
export const leadsBy = (beat = 0) => (Math.sin(beat * 7) > 0 ? 1 : -1);

/** Whoever stands stands on one leg, more or less, and after a while on the other:
    1 is the left, -1 the right. It takes them a second to go over. */
export const weightOn = (t, beat) => Math.tanh(3.4 * Math.sin(t * 0.43 + beat * 3) + 0.7 * Math.sin(t * 0.17 + beat));

/** Bends a figure `f` (from `measure`) and writes it into `out` from `at` on:
    twenty bones, twelve numbers each. `b` is somebody:
      x, y, z, yaw   where they are and which way they face
      tall, girth    in metres; and how stout, about 1
      p              the numbers of the pose, POSE of them
      phase          how far through two steps, 0 to 1, with the left heel down at 0
      stride, speed  how much of a walk it is, 0 to 1, and how fast
      run            how much of a run, if that is not to be told from how fast
      leads          which foot is the one ahead as they stand: 1 the left, -1 the right
      sat, seat      how far they have sat down, and how high what they sit on is
      crouch         how far they have got down to the ground
      bank, push     how far over to the right they lean, and forwards, in radians
      free           for each arm, whether it swings as they go
      beat, t        what sets them apart from the next one, and the time
      feet           what keeps their feet where they were put, if anything does */
export function bear(f, b, out, at = 0) {
  const size = b.tall / f.tall; const { p } = b;
  const thigh = f.thigh * size; const shin = f.shin * size; const leg = thigh + shin; const k = leg / 0.86; const ankle = f.ankle * size;
  const go = b.stride ?? 0; const speed = b.speed ?? 0; const sat = b.sat ?? 0; const crouch = b.crouch ?? 0; const { t = 0, beat = 0 } = b;
  const run = b.run ?? runOf(speed); const duty = dutyOf(run); const phase = b.phase ?? 0;
  const reach = strideNow({ ...b, speed, run }) * duty; stair = b.climb ?? 0; const [ups, downs] = [Math.max(0, stair), Math.max(0, -stair)]; const fore = (0.10 * ups - 0.05 * downs) * k;
  const bank = b.bank ?? 0; const push = b.push ?? 0;

  /* ---- The feet, which everything else has to be able to reach ---- */
  const leads = b.leads ?? leadsBy(beat);
  const wide = f.hipWide * size;
  for (let s = 0; s < 2; s += 1) {
    const side = s ? -1 : 1; const F = FEET[s];
    // Stood still: one foot a little ahead, and turned out more than the other.
    const ahead = side * leads; const first = 0.5 + 0.5 * ahead;
    stand.z = ahead * 0.055 * k; stand.y = ankle; stand.tip = 0;
    let ax = side * wide * 1.10; let ax0 = ax; let out2 = 0.12 + 0.16 * first;
    if (sat > 0) { stand.z = lerp(stand.z, (0.40 + 0.05 * ahead) * k, sat); ax = lerp(ax, side * wide * (b.apart ?? 1.2), sat); }
    if (crouch > 0) { const back = first; stand.z = lerp(stand.z, lerp(0.15, -0.22, back) * k, crouch); stand.tip = -0.85 * crouch * back; stand.y += 0.10 * k * crouch * back; ax = lerp(ax, side * wide * 1.4, crouch); }
    let [z, y, tip] = [stand.z, stand.y, stand.tip]; ax0 = ax;
    let [down, air, flat, holds, will] = [true, 0, z, 1, z]; // on the ground, or how far through the air; what it stands on; and how much of them it carries
    if (go > 0) {
      let u = phase + (s ? 0.5 : 0); u -= Math.floor(u);
      /* Slowing down from a run, one that is in the air stays there until it is on its way
         down: a walk has them on the ground for longer, and it would drag behind on its toes. */
      const left = b.feet ? b.feet.leaves(s, u, duty, run) : duty; const had = b.feet?.had(s) ?? 1; air = clamp((u - left) / (1 - left), 0, 1);
      footAt(u, reach, left, run, ankle, k, foot, had); foot.z += fore;
      down = u < left; holds = down ? 1 - ease(clamp((u / left - 0.55) / 0.35, 0, 1)) * go : lerp(1, ease(clamp((air - 0.65) / 0.35, 0, 1)), Math.min(1, go * 2));
      if (b.feet) {
        /* What the ground has hold of is the sole and not the ankle, which goes on
           ahead as the heel comes up. So that has to be carried on through the air,
           or a foot jumps back by a hand's breadth as it leaves the ground. */
        flat = lerp(z, down ? reach * (aheadOf(run) - u / left) + fore : foot.z - lerp(END.z - reach * (aheadOf(run) - had), START.z - reach * aheadOf(run), air), go);
      }
      will = reach * aheadOf(run) + fore + (1 - air) * (1 - left) * (reach / duty);
      z = lerp(z, foot.z, go); y = lerp(y, foot.y, go); tip = lerp(tip, foot.tip, go); ax = lerp(ax, side * wide * lerp(0.62, 0.35, run) + (down ? 0 : side * k * lerp(0.016, 0.022, run) * Math.sin(TAU * air + 2.6) * Math.sin(Math.PI * air)), go); out2 = lerp(out2, 0.09, go);
    }
    // The ground has hold of whoever has feet of their own (legs.js).
    F.turn = 0; if (b.feet) { const o = b.feet.hold(s, ax, flat, down, air, go, ax0, stand.z, will); ax += o.x; z += o.z; y += o.y; holds *= o.on; F.turn = o.turn; }
    F.x = ax; F.y = y; F.z = z; F.tip = tip; F.out = out2; F.holds = holds;
  }

  /* ---- The hips ---- */
  // Standing, with the weight on one leg and then the other.
  const lean = weightOn(t, beat) * (1 - go) * (1 - sat) * (1 - crouch);
  // Straight-legged, as people do stand: the one that has no weight on it gives.
  let high = leg * 0.9982 + ankle - 0.004 * Math.abs(lean) * k;
  if (go > 0) {
    /* Highest over the leg that is standing, and lowest not as a heel comes down but
       a moment after it. That leg is all but straight as it gets to the ground, and
       then its knee gives with the weight; a leg that stays straight is a stilt. */
    planted(0, reach, run, ankle, k, START);
    const top = ankle + leg * 0.995 - 0.008 * k; const met = START.y + Math.sqrt(Math.max(0.2, (leg * 0.9985) ** 2 - (START.z - 0.02 * k) ** 2)) - 0.005 * k;
    const low = (met - top * GIVES) / (1 - GIVES);
    const walk = low + Math.max(0, top - low) * 0.5 * (1 - Math.cos(2 * TAU * (phase - GAVE)));
    // Running it is the other way about: down on a knee that gives, and up through the air.
    const jog = leg * 0.958 + ankle - 0.038 * k * Math.cos(2 * TAU * (phase - 0.10));
    high = lerp(high, lerp(walk, jog, run), go);
  }
  high = lerp(high, (b.seat ?? 0.45) + 0.10 * size * (0.6 + 0.4 * b.girth), sat);
  high = lerp(high, leg * 0.50 + ankle, crouch);
  const w = swayOf(phase, speed, run, go); const hippy = b.hip ?? 1; // whose hips are wider roll them more
  w.hipRoll *= hippy; w.hipYaw *= hippy;
  turned(0.06 * crouch + push * 0.45, w.hipYaw + p[14] * 0.12 - 0.05 * lean, 0.080 * lean * hippy + w.hipRoll + p[15] + bank * 0.7, R[0]);
  /* Leaning is done from the feet up, and they stay where they are. */
  const o0 = W[0]; o0[0] = (0.044 * lean + w.side) * k - Math.sin(bank) * high * 0.85; o0[1] = high; o0[2] = (w.on - 0.07 * crouch) * k + Math.sin(push) * high * 0.7;
  if (b.feet) { const v = b.feet.over(); o0[0] += v.x; o0[2] += v.z; }
  /* And whoever leans, or has left a foot behind, comes down as far as it takes
     for what they are standing on to be reached. */
  let less = 0;
  if (sat < 0.5) for (let s = 0; s < 2; s += 1) {
    const F = FEET[s]; if (F.holds < 0.01) continue;
    const d = f.from[14 + s]; const q = R[0];
    const [x, y, z] = [0, 3, 6].map((r) => o0[r / 3] + (q[r] * d[0] + q[r + 1] * d[1] + q[r + 2] * d[2]) * size);
    const off = (F.x - x) ** 2 + (F.z - z) ** 2;
    const short = y - F.y - Math.sqrt(Math.max(0.3 * leg * leg, (leg * 0.9985) ** 2 - off));
    less = Math.max(less, 0.5 * (short + Math.sqrt(short * short + (lerp(0.002, 0.006, go) * k) ** 2)) * F.holds); // and a leg is not suddenly at its end
  }
  less = clamp(less, 0, (0.16 + 0.16 * Math.abs(stair)) * k); if (b.feet) less = b.feet.sink(less);
  o0[1] -= less * Math.max(0, 1 - sat * 2);

  /* ---- The back, the neck and the head ---- */
  const breath = Math.sin(t * 1.5 + beat) * 0.010;
  const step = (i, x, y, z) => { mul(R[PARENT[i]], turned(x, y, z, T), R[i]); };
  const twist = p[14]; const bent = p[8] + w.lean + w.nod + push * 0.55 + 0.17 * ups + 0.03 * downs;
  /* From how the hips are to how the shoulders are, over the length of the back:
     over a hip that is up the shoulder is down. And back again to the head, which
     is kept level and looks where they are going. */
  const yaw = w.chestYaw - w.hipYaw + 0.03 * lean; const chest = w.chestRoll - 0.050 * lean + bank * 0.75; const roll = chest - (w.hipRoll + 0.080 * lean * hippy + bank * 0.7);
  step(1, bent * 0.45, twist * 0.35 + yaw * 0.45, roll * 0.55);
  step(2, bent * 0.55 + breath, twist * 0.53 + yaw * 0.55, roll * 0.45);
  const level = (w.lean + push * 0.9) * 0.8 + w.nod * 0.9;
  step(3, (p[10] + 0.3 * downs) * 0.4 - breath - level * 0.55, p[9] * 0.4 - w.chestYaw * 0.55, -chest * 0.45);
  step(4, (p[10] + 0.3 * downs) * 0.6 - level * 0.45, p[9] * 0.6 - w.chestYaw * 0.4, p[9] * 0.05 - chest * 0.35);
  step(5, (p[18] ?? 0) * 0.22, 0, 0);
  /* ---- The arms ---- */
  for (let s = 0; s < 2; s += 1) {
    const side = s ? -1 : 1; const x = p[4 + s]; const el = Math.min(p[6 + s], -0.05); const wide = p[12 + s] - 0.07 + DOWN; const roll = p[16 + s] ?? 0;
    const up = clamp((-x - 1.2) / 1.4, 0, 1); // past level the shoulder has to go up with it
    const goes = (b.free?.[s] ?? 0) * go * Math.cos(TAU * (phase + s * 0.5 - 0.05)); // back, with an arm that is swung
    step(6 + s, 0, side * (clamp(-x * 0.10, -0.1, 0.16) + goes * lerp(0.07, 0.10, run)), side * (0.34 * up + (p[19] ?? 0) - DOWN - 0.025 * goes + breath * 0.8));
    // Out from the side, forward, and then turned in on itself.
    const [cx, sx, cz, sz, cr, sr] = [Math.cos(x), Math.sin(x), Math.cos(side * wide), Math.sin(side * wide), Math.cos(-side * roll), Math.sin(-side * roll)];
    // Rz * Rx * Ry
    T[1] = -sz * cx; T[2] = cz * sr + sz * sx * cr;
    T[0] = cz * cr - sz * sx * sr; T[3] = sz * cr + cz * sx * sr; T[4] = cz * cx; T[5] = sz * sr - cz * sx * cr;
    T[6] = -cx * sr; T[7] = sx; T[8] = cx * cr;
    mul(R[6 + s], T, R[8 + s]);
    step(10 + s, el, 0, 0);
    step(12 + s, -0.06 + el * 0.04 + p[20 + s], 0, side * 0.04);
  }
  /* Where all of those have got to. A stout figure's arms start further out. */
  for (let i = 1; i < 14; i += 1) {
    const d = f.from[i]; const q = R[PARENT[i]]; const o = W[PARENT[i]]; const wide = i >= 6 && i <= 9 ? b.girth : 1;
    const [x, y, z] = [d[0] * size * wide, d[1] * size, d[2] * size];
    W[i][0] = o[0] + q[0] * x + q[1] * y + q[2] * z; W[i][1] = o[1] + q[3] * x + q[4] * y + q[5] * z; W[i][2] = o[2] + q[6] * x + q[7] * y + q[8] * z;
  }

  /* ---- The legs ---- */
  for (let s = 0; s < 2; s += 1) {
    const side = s ? -1 : 1; const hip = W[14 + s]; const d = f.from[14 + s]; const q = R[0]; const { x: ax, y, z, tip, out: out2, turn, holds } = FEET[s];
    hip[0] = W[0][0] + (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) * size; hip[1] = W[0][1] + (q[3] * d[0] + q[4] * d[1] + q[5] * d[2]) * size; hip[2] = W[0][2] + (q[6] * d[0] + q[7] * d[1] + q[8] * d[2]) * size;
    // From the hip to there: how long, and so how bent.
    let [dx, dy, dz] = [ax - hip[0], y - hip[1], z - hip[2]];
    const full = Math.hypot(dx, dy, dz); dx /= full; dy /= full; dz /= full;
    // One that carries nobody does not go straight like a stick for what is out of its reach.
    const most = leg * 0.9992; const soft = 0.05 * leg * (1 - holds); const l = Math.max(Math.abs(thigh - shin) + 0.02, full <= most - soft ? full : most - soft * Math.exp((most - soft - full) / Math.max(1e-6, soft)));
    const ca = clamp((thigh * thigh + l * l - shin * shin) / (2 * thigh * l), -1, 1); const sa = Math.sqrt(1 - ca * ca);
    // The knee goes to the front, and a little out where the foot points out.
    const [px, pz] = [Math.sin(side * out2 * (1 + sat) + turn * 0.5), Math.cos(out2)]; const e = px * dx + pz * dz;
    let [nx, ny, nz] = [px - dx * e, -dy * e, pz - dz * e]; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    const [tx, ty, tz] = [dx * ca + nx * sa, dy * ca + ny * sa, dz * ca + nz * sa];
    const knee = W[16 + s]; knee[0] = hip[0] + tx * thigh; knee[1] = hip[1] + ty * thigh; knee[2] = hip[2] + tz * thigh;
    const an = W[18 + s]; an[0] = hip[0] + dx * l; an[1] = hip[1] + dy * l; an[2] = hip[2] + dz * l;
    laid(f.limbs[s], tx, ty, tz, nx, ny, nz, R[14 + s]);
    laid(f.limbs[2 + s], an[0] - knee[0], an[1] - knee[1], an[2] - knee[2], nx, ny, nz, R[16 + s]);
    turned(-tip, side * out2 * 0.8 + turn, 0, R[18 + s]);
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
