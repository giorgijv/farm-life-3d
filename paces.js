/* paces.js — how anything on four legs, or a hen, stands and goes and lies.
 *
 * As gait.js has it for people: the feet come first. One that is down stays
 * where it was put while the rest goes over it, and what the leg has to do
 * about that is worked out from there. A walk is one foot after another, hind
 * and then fore on the same side; faster than that it is a trot, two at a time
 * and corner to corner.
 *
 * A cow puts her knees under her and goes down front first. A dog sits on its
 * tail. A hen keeps her head where it is while she walks out from behind it,
 * and then catches up with it.
 *
 * There is no drawing here, and nothing of three.js: numbers in, and out come
 * the bones, three rows of four to each, for beasts.js.
 */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

export const BONES = 28; // room for the most that any of them has
const [HIPS, BACK, CHEST, NECK, NAPE, HEAD, JAW] = [0, 1, 2, 3, 4, 5, 6];
const LEG = (q) => 7 + q * 4; // fore left, fore right, hind left, hind right
const [TAIL, EARS] = [23, 26];
const HEN = { body: 0, neck: 1, nape: 2, head: 3, tail: 4, wings: 5, legs: 7 };

/* What there is to know of each besides its bones. `toe` is how far ahead of the
   last joint it stands; `sink` how far it comes down to lie; and the angles are
   those of a leg folded under it, from straight down, forwards being more. */
const WAYS = {
  cow: { bows: .025, toe: .050, sink: .470, mouth: [0, .925, 1.235], face: .62, chews: 1, hang: 1, trots: [2.6, 3.6], fore: [-.95, 1.42, -1.75, -1.5], hind: [1.10, -1.05, 1.50, 1.45], rest: .16 },
  sheep: { bows: .15, toe: .022, sink: .258, mouth: [0, .612, .612], face: .60, chews: 1, hang: 1, trots: [1.6, 2.4], fore: [-.95, 1.42, -1.75, -1.5], hind: [1.10, -1.05, 1.50, 1.45], rest: .12 },
  pig: { bows: .12, toe: .022, sink: .226, mouth: [0, .362, .690], face: .45, chews: 1, hang: 1, trots: [1.5, 2.3], fore: [-.95, 1.42, -1.75, -1.5], hind: [1.10, -1.05, 1.50, 1.45], rest: .13 },
  dog: { bows: .16, toe: .040, sink: .272, mouth: [0, .575, .600], face: .75, hang: 0, wags: 1, trots: [1.5, 2.3], fore: [-.85, 1.50, 1.52, 1.45], hind: [1.15, -1.10, 1.48, 1.45], rest: .10, sit: { hips: .150, hind: [1.45, -.62, 1.50, 1.45] } },
  cat: { bows: .12, toe: .024, sink: .126, mouth: [0, .285, .262], face: .70, hang: 0, trots: [1.0, 1.7], fore: [-.85, 1.50, 1.52, 1.45], hind: [1.15, -1.10, 1.48, 1.45], rest: .05, sit: { hips: .072, hind: [1.45, -.62, 1.50, 1.45] } },
};

/* Three by three, by rows; and turned about x, then z, then y. */
const mul = (a, b, o) => {
  for (let i = 0; i < 9; i += 3) {
    const [x, y, z] = [a[i], a[i + 1], a[i + 2]];
    o[i] = x * b[0] + y * b[3] + z * b[6]; o[i + 1] = x * b[1] + y * b[4] + z * b[7]; o[i + 2] = x * b[2] + y * b[5] + z * b[8];
  }
  return o;
};
const turned = (x, y, z, o) => {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  o[0] = c * e; o[1] = -c * f * a + d * b; o[2] = c * f * b + d * a;
  o[3] = f; o[4] = e * a; o[5] = -e * b;
  o[6] = -d * e; o[7] = d * f * a + c * b; o[8] = -d * f * b + c * a;
  return o;
};
const R = Array.from({ length: BONES }, () => new Float64Array(9));
const W = Array.from({ length: BONES }, () => new Float64Array(3));
const T = new Float64Array(9);
/** Bone `i` goes on from `p`, `k` times as far as it does at rest, turned by so much more. */
function onward(J, i, p, x = 0, y = 0, z = 0, k = 1) {
  mul(R[p], turned(x, y, z, T), R[i]);
  const q = R[p]; const [a, b, c] = [J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]];
  for (let r = 0; r < 3; r += 1) W[i][r] = W[p][r] + (q[r * 3] * a + q[r * 3 + 1] * b + q[r * 3 + 2] * c) * k;
}

/** What there is to know of one before anybody is one. */
export function learn(f) {
  const J = f.joints; const hen = f.name === 'hen'; const way = WAYS[f.name] ?? {};
  const limb = (list) => { // how long each part is, and which way it goes
    const o = { long: [], at: [], x: list.map((p) => p[0] - list[0][0]) };
    for (let i = 0; i < list.length - 1; i += 1) { const [y, z] = [list[i + 1][1] - list[i][1], list[i + 1][2] - list[i][2]]; o.long.push(Math.hypot(y, z)); o.at.push(Math.atan2(z, -y)); }
    return o;
  };
  const g = { ...f, J, hen, way };
  if (hen) {
    g.legs = [0, 1].map((s) => { const l = HEN.legs + s * 3; return { ...limb([J[l], J[l + 1], J[l + 2]]), from: l }; });
    g.high = J[HEN.legs][1];
  } else {
    g.legs = [0, 1, 2, 3].map((q) => { const l = LEG(q); const last = J[l + 3]; return { ...limb([J[l], J[l + 1], J[l + 2], J[l + 3], [last[0], 0, last[2] + way.toe]]), from: l, toe: last[2] + way.toe }; });
    g.high = J[LEG(2)][1];
    const [t0, t1, t2] = [0, 1, 2].map((i) => J[TAIL + i]); const to = (a, b, k = 1) => a.map((v, i) => (b[i] - v) * k); g.tail = [to(t0, t1), to(t1, t2), to(t1, t2, 1.15)];
  }
  /* And how much lower it has to go for its feet to get to the ends of a step. */
  g.low = (reach) => Math.max(0, ...g.legs.map((l) => (g.hen ? J[l.from][1] - J[l.from + 2][1] - Math.sqrt((l.long[0] + l.long[1]) ** 2 * .998 - (reach * .29) ** 2) : J[l.from][1] - J[l.from + 3][1] - Math.sqrt(((l.long[0] + l.long[1] + l.long[2]) * .992) ** 2 - (reach * .5) ** 2))));
  /* How far everything has to bend for its mouth to be at the ground. */
  g.graze = 1;
  let [lo, hi] = [0, 1.6];
  for (let k = 0; k < 18; k += 1) { g.graze = (lo + hi) / 2; if (mouthOf(g, 1) > 0.03 * g.high) lo = g.graze; else hi = g.graze; }
  return g;
}

const out0 = new Float32Array(BONES * 12);
function mouthOf(g, nod) {
  bearBeast(g, { x: 0, y: 0, z: 0, yaw: 0, size: 1, nod, still: true }, out0);
  const [i, p] = g.hen ? [HEN.head, [0, .366, .165]] : [HEAD, g.way.mouth];
  return out0[i * 12 + 4] * p[0] + out0[i * 12 + 5] * p[1] + out0[i * 12 + 6] * p[2] + out0[i * 12 + 7];
}

/* How much of a run it is, at a speed; how much of its round a foot is down for;
   and how far one goes while each of its feet is put down once, which is no
   further than they will reach. */
const runOf = (g, speed) => (g.hen ? clamp((speed - .8) / .9, 0, 1) : clamp((speed - g.way.trots[0]) / (g.way.trots[1] - g.way.trots[0]), 0, 1));
const dutyOf = (g, run) => lerp(.64, g.hen ? .40 : .36, run);
export const strideOf = (g, speed) => Math.min(g.high * (g.hen ? 1.25 : 1.12) + 1.5 * speed * Math.sqrt(g.high / 9.8), g.high * .92 / dutyOf(g, runOf(g, speed)));
/** And how fast its own `phase` goes round, for that. */
export const turnsOf = (g, speed, size = 1) => speed / size / strideOf(g, speed / size);

/* A foot, `u` of the way round: down at 0, up at `duty`. Ahead of where it stands,
   up, and how far the toe is tipped. */
const foot = { z: 0, y: 0, tip: 0, down: true };
function footAt(u, reach, duty, lift) {
  if (u < duty) {
    const w = u / duty; const off = clamp((w - .80) / .20, 0, 1);
    foot.z = reach * (.5 - w); foot.y = 0; foot.tip = -.55 * off * off; foot.down = true;
  } else {
    const w = (u - duty) / (1 - duty); const t = lerp(w, ease(w), .7);
    foot.z = reach * (t - .5); foot.y = lift * Math.sin(Math.PI * w ** .85) ** 1.15; foot.down = false;
    foot.tip = w < .35 ? lerp(-.55, -1.15, ease(w / .35)) : lerp(-1.15, 0, ease((w - .35) / .65));
  }
  return foot;
}

/* A leg of any number of parts, from where it hangs and which way each goes. */
function hang(g, leg, ways, n) {
  const l = leg.from; const [x, y0, z0] = W[l]; let [y, z] = [y0, z0];
  for (let i = 0; i < n; i += 1) {
    const turn = ways[i] - leg.at[i]; const [c, s] = [Math.cos(turn), Math.sin(turn)]; const r = R[l + i];
    r[0] = 1; r[1] = 0; r[2] = 0; r[3] = 0; r[4] = c; r[5] = s; r[6] = 0; r[7] = -s; r[8] = c;
    W[l + i][0] = x + leg.x[i]; W[l + i][1] = y; W[l + i][2] = z;
    y -= leg.long[i] * Math.cos(ways[i]); z += leg.long[i] * Math.sin(ways[i]);
  }
}
const A = [0, 0, 0, 0];

/** Bends one, `g` (from `learn`), and writes it into `out` from `at` on. `b` is:
      x, y, z, yaw, size    where it is, which way it faces, and how big
      phase, stride, speed  how far round its paces, how much of a walk, how fast
      nod                   its head down to the ground, 0 to 1
      lie, sit              how far down it has got
      turn, look            which way its head is: to the left, and down
      tail, ears, chew      how each of those is; `low`, for one that carries its tail down
      beat, t               what sets it apart from the next one, and the time */
export function bearBeast(g, b, out, at = 0) {
  if (g.hen) return bearHen(g, b, out, at);
  const { J, way } = g; const { t = 0, beat = 0, nod = 0, lie = 0, turn = 0, look = 0 } = b; const go = b.stride ?? 0; const speed = (b.speed ?? 0) / b.size; const h = g.high;
  const sit = way.sit ? b.sit ?? 0 : 0; const phase = b.phase ?? 0; const still = b.still ? 0 : 1;
  const run = runOf(g, speed); const duty = dutyOf(g, run);
  const reach = strideOf(g, speed) * duty * go; const lift = h * lerp(.105, .17, run) * go;
  const [c2, s2] = [Math.cos(TAU * phase), Math.sin(TAU * phase)];

  /* ---- The back ---- */
  // Down front first, and up behind first.
  const down = way.sink * lie; const kneel = h * .16 * Math.sin(Math.PI * lie) * (way.hang ? 1 : .4);
  const breath = still * Math.sin(t * (way.rest > .1 ? 1.5 : 2.6) + beat);
  const s0 = way.sit; const [fy, fz] = [J[LEG(0)][1] - J[HIPS][1], J[LEG(0)][2] - J[HIPS][2]]; const sat = s0 ? s0.hips + J[HIPS][1] - J[LEG(2)][1] : 0;
  const upright = s0 ? Math.asin(clamp((J[LEG(0)][1] - .02 * h - sat) / Math.hypot(fy, fz), -1, 1)) - Math.atan2(fy, fz) + .05 : 0; const up = sit * upright - (kneel / .9) * .5 - nod * way.bows * (1 - lie);
  turned(-up, 0, .022 * s2 * go * (1 - run) + .012 * still * Math.sin(t * .27 + beat * 2) * (1 - go) * (1 - lie), R[HIPS]);
  const bounce = go * h * (lerp(.008, .022, run) * Math.cos(2 * TAU * (phase - lerp(.10, .02, run))) - lerp(.006, .012, run)) - g.low(reach);
  W[HIPS][0] = J[HIPS][0] + .010 * h * s2 * go * (1 - run); W[HIPS][2] = J[HIPS][2]; W[HIPS][1] = J[HIPS][1] - down + bounce;
  if (sit) { // its tail on the ground, and its shoulders over its feet
    W[HIPS][1] = lerp(W[HIPS][1], sat, sit); W[HIPS][2] = lerp(W[HIPS][2], J[LEG(0)][2] - .02 * h - Math.hypot(fy, fz) * Math.cos(upright + Math.atan2(fy, fz)), sit);
  }
  const bend = b.bend ?? 0;
  onward(J, BACK, HIPS, .02 * sit, bend * .35 + .018 * s2 * go, 0); onward(J, CHEST, BACK, .03 * sit, bend * .4 - .022 * s2 * go, 0);
  /* ---- The neck, and the head level at the end of it ---- */
  const A1 = g.graze * nod * (1 + .35 * lie * -1); const B1 = A1 * 1.5 - way.face * nod; const pull = nod * still * .05 * Math.sin(t * 2.3 + beat) * Math.max(0, Math.sin(t * .9 + beat * 2));
  const nods = go * (way.hang ? .045 : .02) * Math.cos(2 * TAU * (phase - .18)); const lift2 = lie * (way.hang ? -.05 : .10);
  onward(J, NECK, CHEST, A1 * .85 + nods + up * .45 + look * .35 - lift2, turn * .34 + bend * .3, 0);
  const out1 = 1 + nod * (way.hang ? .22 : .10); onward(J, NAPE, NECK, A1 * .65 + nods * .5 + up * .30 + look * .25, turn * .33 + bend * .3, 0, out1);
  onward(J, HEAD, NAPE, -B1 - nods * 1.3 + up * .25 + look * .40 + pull + lift2 * .8 - .02 * breath, turn * .33, turn * -.10, out1);
  const chew = b.chew ?? 0; onward(J, JAW, HEAD, chew * (.05 + .05 * Math.sin(t * 7 + beat)), chew * .09 * Math.cos(t * 7 + beat), 0);
  for (let s = 0; s < 2; s += 1) { // a fly
    const side = s ? -1 : 1; const flick = still * Math.max(0, Math.sin(t * 1.3 + beat * 5 + s * 2.1) - .93) * 12 * Math.sin(t * 24);
    onward(J, EARS + s, HEAD, (b.ears ?? 0) * -.5 + flick * .25, side * ((b.ears ?? 0) * .4), side * (-.05 + flick * .4 - nod * .1));
  }
  /* ---- The tail: each part a little behind the one before ---- */
  for (let i = 0; i < 3; i += 1) {
    const swing = way.wags ? (b.tail ?? 0) * (.55 - .1 * i) : (b.tail ?? 0) * (.30 + .15 * i); const late = still * .06 * Math.sin(t * .8 + beat - i * .8) * (1 + i * .5);
    const curl = way.wags ? (lie * 1.35 + sit * .55) * (i ? .25 : 1.0) - run * .25 + (b.low ?? 0) * (i ? .62 : 1.25) : way.hang ? 0 : (sit * 1.0 + lie * .4) * (i ? -.05 : 1) * -.9 + (i === 2 ? .2 * Math.sin(t * 1.1 + beat) * still : 0);
    // What hangs swings across; what is held out goes round. And none of it goes into the ground.
    const from = i ? TAIL + i - 1 : HIPS; const across = way.hang || way.wags; const [ax, ay, az] = across ? [-curl + (i ? 0 : up), 0, swing + late] : [curl + (i ? 0 : up * .9), swing + late * 1.6 + (lie + sit) * .55, 0];
    const [ex, ey, ez] = g.tail[i]; const long = Math.hypot(ey, ez); let more = 0;
    for (let k = 0; k < 4; k += 1) { onward(J, TAIL + i, from, ax + more, ay, az); const r = R[TAIL + i]; const y = W[TAIL + i][1] + r[3] * ex + r[4] * ey + r[5] * ez; const under = way.toe * .7 - y; if (under < .001) break; more += clamp(under / long * 1.3, 0, .9); }
  }

  /* ---- The legs ---- */
  for (let q = 0; q < 4; q += 1) {
    const leg = g.legs[q]; const hind = q > 1; const s = q % 2; const l = leg.from; const p = hind ? HIPS : CHEST; const r = R[p]; const [a, bb, c] = [J[l][0] - J[p][0], J[l][1] - J[p][1], J[l][2] - J[p][2]];
    for (let i = 0; i < 3; i += 1) W[l][i] = W[p][i] + r[i * 3] * a + r[i * 3 + 1] * bb + r[i * 3 + 2] * c;
    // One foot after another, or corner to corner.
    let u = phase - (hind ? (s ? .5 : 0) : s ? lerp(.75, 1, run) : lerp(.25, .5, run)); u -= Math.floor(u);
    if (go > .001) footAt(u, reach, duty, lift); else { foot.z = 0; foot.y = 0; foot.tip = 0; foot.down = true; }
    // Stood still, no two feet are quite square.
    const idle = (1 - go) * still * h * .035 * Math.sin(beat * (3 + q * 2.3)); const toeZ = leg.toe + foot.z + idle; const last = leg.at[3] + foot.tip;
    const [ty, tz] = [foot.y + leg.long[3] * Math.cos(last), toeZ - leg.long[3] * Math.sin(last)];
    const [y0, z0] = [W[l][1], W[l][2]]; const far = Math.hypot(ty - y0, tz - z0); const full = (leg.long[1] + leg.long[2]) * .9985; const aim = Math.atan2(tz - z0, y0 - ty);
    /* The top part goes some of the way with the foot, and further if the rest
       would not reach. */
    const high = Math.max(0, J[l][1] - J[l + 3][1] - far) / h; let top = leg.at[0] + (aim - Math.atan2(leg.toe - way.toe - J[l][2], J[l][1] - J[l + 3][1])) * (hind ? .75 : .85) + (hind ? .9 : -.55) * foot.y / h * 2.2 + (hind ? .5 : -.4) * high * go;
    const least = Math.acos(clamp((leg.long[0] ** 2 + far * far - full * full) / (2 * leg.long[0] * far), -1, 1));
    if (Math.abs(top - aim) > least) top = aim + Math.sign(top - aim || 1) * least;
    const [ey, ez] = [y0 - leg.long[0] * Math.cos(top), z0 + leg.long[0] * Math.sin(top)]; const d = clamp(Math.hypot(ty - ey, tz - ez), Math.abs(leg.long[1] - leg.long[2]) + 1e-3, leg.long[1] + leg.long[2] - 1e-5); const to = Math.atan2(tz - ez, ey - ty);
    const k1 = Math.acos(clamp((leg.long[1] ** 2 + d * d - leg.long[2] ** 2) / (2 * leg.long[1] * d), -1, 1)); const k2 = Math.acos(clamp((leg.long[2] ** 2 + d * d - leg.long[1] ** 2) / (2 * leg.long[2] * d), -1, 1)); const out2 = hind ? -1 : 1; // a hock goes back, a knee forward
    A[0] = top; A[1] = to + out2 * k1; A[2] = to - out2 * k2; A[3] = last;
    const fold = hind ? Math.max(lie, sit) : lie;
    if (fold > 0) { const to2 = hind && sit > lie ? way.sit.hind : hind ? way.hind : way.fore; const f = ease(fold); for (let i = 0; i < 4; i += 1) A[i] = lerp(A[i], to2[i] + (s ? .06 : -.03) * (i === 0 ? 1 : 0), f); if (hind) W[l][0] += (s ? -1 : 1) * h * .06 * f; }
    hang(g, leg, A, 4);
    if (fold > .6) { let low = 9; for (let i = 1; i < 4; i += 1) low = Math.min(low, W[l + i][1]); const least2 = way.toe * .55; if (low < least2) for (let i = 0; i < 4; i += 1) W[l + i][1] += (least2 - low) * (fold - .6) / .4 * (i ? 1 : .5); }
  }
  return written(g, b, out, at, breath);
}

function bearHen(g, b, out, at) {
  const { J } = g; const { t = 0, beat = 0, nod = 0, lie = 0, turn = 0, look = 0 } = b; const go = b.stride ?? 0; const speed = (b.speed ?? 0) / b.size; const phase = b.phase ?? 0; const still = b.still ? 0 : 1; const h = g.high; const H = HEN;
  const run = runOf(g, speed); const duty = dutyOf(g, run); const reach = strideOf(g, speed) * duty * go; const s2 = Math.sin(TAU * phase);
  const peck = g.graze * nod; const lean = peck * .60 + .12 * run * go;
  turned(lean, .05 * s2 * go, .045 * s2 * go, R[H.body]);
  // She tips about her hips.
  const hip = J[H.legs]; const d = [J[0][0], J[0][1] - hip[1], J[0][2] - hip[2]]; const r = R[0]; const high = hip[1] - .138 * lie - g.low(reach) - .003 * go - .010 * nod + go * .006 * Math.cos(2 * TAU * (phase - .1));
  W[0][0] = .006 * s2 * go + r[1] * d[1] + r[2] * d[2]; W[0][1] = high + r[4] * d[1] + r[5] * d[2]; W[0][2] = hip[2] + r[7] * d[1] + r[8] * d[2];
  /* Her head stays where it is while she walks up to it, and then goes on. */
  let u = phase * 2; u -= Math.floor(u); const hold = .62; const bob = u < hold ? .5 - u / hold : ease((u - hold) / (1 - hold)) - .5; const thrust = bob * Math.min(.30, strideOf(g, speed) * .5 * hold / .1) * go;
  const quick = still * (1 - nod) * .10 * Math.sign(Math.sin(t * .9 + beat)) * clamp(Math.sin(t * 2.1 + beat * 3) * 4, 0, 1);
  onward(J, H.neck, H.body, peck * .62 + thrust - lie * .12 + look * .3, turn * .4, 0); onward(J, H.nape, H.neck, peck * .52 + thrust * .7 + lie * .25 + look * .3, turn * .35, 0);
  onward(J, H.head, H.nape, -(lean + peck * 1.14) + nod * 1.05 - thrust * 1.7 + look * .4 + quick * .5, turn * .35 + quick, quick * .8);
  onward(J, H.tail, H.body, -lean * .3 + .03 * still * Math.sin(t * 1.7 + beat) - .06 * go * Math.cos(2 * TAU * phase), 0, 0);
  const flap = b.flap ?? 0; for (let s = 0; s < 2; s += 1) { const side = s ? -1 : 1; onward(J, H.wings + s, H.body, 0, side * flap * .5, side * flap * (.55 + .5 * Math.sin(t * 34))); }
  for (let s = 0; s < 2; s += 1) {
    const leg = g.legs[s]; const l = leg.from; const side = s ? -1 : 1; let v = phase - s * .5; v -= Math.floor(v);
    if (go > .001) footAt(v, reach, duty, h * .20 * go); else { foot.z = 0; foot.y = 0; foot.tip = 0; }
    const rest = J[l + 2]; const idle = (1 - go) * still * .010 * side * Math.sin(beat * 7); const [ty, tz] = [rest[1] + foot.y + Math.max(0, -foot.tip) * .012, rest[2] + foot.z + idle];
    // The thigh is inside, and swings with her step.
    W[l][0] = W[0][0] + hip[0] * side; W[l][1] = high; W[l][2] = hip[2] + .42 * foot.z;
    const [y0, z0] = [W[l][1], W[l][2]]; const d2 = clamp(Math.hypot(ty - y0, tz - z0), .03, leg.long[0] + leg.long[1] - 1e-5); const aim = Math.atan2(tz - z0, y0 - ty); const k1 = Math.acos(clamp((leg.long[0] ** 2 + d2 * d2 - leg.long[1] ** 2) / (2 * leg.long[0] * d2), -1, 1)); const k2 = Math.acos(clamp((leg.long[1] ** 2 + d2 * d2 - leg.long[0] ** 2) / (2 * leg.long[1] * d2), -1, 1));
    A[0] = aim - k1; A[1] = aim + k2; hang(g, leg, A, 2);
    // Her foot is flat, or hanging.
    turned(-foot.tip * .9, side * -.12, 0, R[l + 2]); W[l + 2][0] = W[l][0] + leg.x[2]; W[l + 2][1] = ty; W[l + 2][2] = tz;
  }
  return written(g, b, out, at, still * Math.sin(t * 2.4 + beat), 13);
}

/* Turned to face the way it does, and put where it is. It breathes. */
function written(g, b, out, at, breath, many = BONES) {
  const [cy, sy] = [Math.cos(b.yaw), Math.sin(b.yaw)]; const k = b.size; const y0 = b.y ?? 0;
  for (let i = 0; i < many; i += 1) {
    const r = R[i]; const w = W[i]; const j = g.J[i]; const o = at + i * 12; const wide = !g.hen && (i === BACK || i === CHEST) ? 1 + .012 * breath : 1;
    for (let c = 0; c < 3; c += 1) {
      const m = k * (c === 0 ? wide : 1); const [x, z] = [r[c], r[6 + c]];
      out[o + c] = (cy * x + sy * z) * m; out[o + 4 + c] = r[3 + c] * m; out[o + 8 + c] = (cy * z - sy * x) * m;
    }
    out[o + 3] = b.x + (cy * w[0] + sy * w[2]) * k - (out[o] * j[0] + out[o + 1] * j[1] + out[o + 2] * j[2]);
    out[o + 7] = y0 + w[1] * k - (out[o + 4] * j[0] + out[o + 5] * j[1] + out[o + 6] * j[2]);
    out[o + 11] = b.z + (cy * w[2] - sy * w[0]) * k - (out[o + 8] * j[0] + out[o + 9] * j[1] + out[o + 10] * j[2]);
  }
  return out;
}

/** Where a place on one has got to, that is `p` at rest and goes with bone `i`. */
export function placeOf(out, at, i, p, o = [0, 0, 0]) {
  const q = at + i * 12;
  for (let r = 0; r < 3; r += 1) o[r] = out[q + r * 4] * p[0] + out[q + r * 4 + 1] * p[1] + out[q + r * 4 + 2] * p[2] + out[q + r * 4 + 3];
  return o;
}
/** How far down one has to nod for its mouth to be so high. */
export function nodTo(g, high) {
  let [lo, hi] = [0, 1];
  for (let k = 0; k < 14; k += 1) { const mid = (lo + hi) / 2; if (mouthOf(g, mid) > high) lo = mid; else hi = mid; }
  return hi;
}
/** The end of each foot, and the bone it goes with. */
export const feetOf = (g) => g.legs.map((l) => (g.hen ? [l.from + 2, [g.J[l.from + 2][0], .005, g.J[l.from + 2][2]]] : [l.from + 3, [g.J[l.from + 3][0], 0, l.toe]]));
