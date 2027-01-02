/* steps.js — one foot coming down, as it is heard by whoever it belongs to.
 *
 * A step is not a click. The heel comes down on a sole that gives, and what is heard of
 * that is low and short and has hardly a note to it; a tenth of a second later the rest
 * of the sole is laid down, softer, and between the two it rubs along a little. Hardly
 * anything of it is above a thousand hertz. What hisses and crackles there is the ground:
 * so many stones, stalks or crumbs giving way, each when the weight comes on it, most of
 * them too small to hear by themselves.
 *
 * So each is worked out like that, once, and a handful of them for every ground, for one
 * walks on for a long time and no two steps are the same; sounds.js picks one.
 */
const TAU = Math.PI * 2;
export const RATE = 32000;

/* What is under her:
   give     how long a heel takes to be stopped by it, in thousandths of a second
   rings    what goes on sounding in the ground and the sole, and for how long: [hertz, seconds, how loud]
   tap      the sound of the blow itself, which has no note: [hertz, how loud, seconds]
   rub      the sole along the ground, from the heel to the ball: [hertz, how loud]
   crumbs   what gives way under it: [how many, from hertz, to hertz, how loud, for how many seconds, how long each]
   roll     how much of it there is again as the ball of the foot comes down
   loud     and all of it together */
export const UNDERFOOT = {
  asphalt: { give: 2.0, rings: [[118, 0.016, 0.30], [215, 0.012, 0.34], [390, 0.009, 0.30], [720, 0.005, 0.20]], tap: [820, 0.50, 0.011], rub: [1700, 0.030], crumbs: [18, 1500, 4200, 0.050, 0.05, 0.0016], roll: 0.55, loud: 0.62 },
  paving: { give: 1.5, rings: [[128, 0.014, 0.24], [255, 0.013, 0.32], [480, 0.011, 0.32], [930, 0.007, 0.22]], tap: [1150, 0.44, 0.009], rub: [2000, 0.022], crumbs: [5, 1900, 4600, 0.030, 0.05, 0.0014], roll: 0.52, loud: 0.62 },
  tile: { give: 1.0, rings: [[140, 0.013, 0.16], [340, 0.014, 0.30], [690, 0.013, 0.34], [1280, 0.009, 0.26], [2150, 0.005, 0.12]], tap: [1700, 0.38, 0.008], rub: [2500, 0.016], crumbs: null, roll: 0.48, loud: 0.44 },
  wood: { give: 2.2, rings: [[112, 0.034, 0.24], [168, 0.036, 0.34], [268, 0.028, 0.34], [445, 0.018, 0.24], [720, 0.010, 0.13]], tap: [560, 0.46, 0.013], rub: [1200, 0.020], crumbs: null, roll: 0.58, loud: 0.56 },
  gravel: { give: 4.0, rings: [[120, 0.016, 0.24], [225, 0.012, 0.20]], tap: [520, 0.24, 0.015], rub: [1700, 0.034], crumbs: [230, 850, 5400, 0.17, 0.10, 0.0024], roll: 0.95, loud: 0.44 },
  earth: { give: 3.6, rings: [[108, 0.020, 0.44], [185, 0.015, 0.44], [310, 0.010, 0.28]], tap: [420, 0.56, 0.015], rub: [900, 0.050], crumbs: [34, 700, 2800, 0.055, 0.07, 0.0022], roll: 0.58, loud: 0.61 },
  soil: { give: 6.5, rings: [[96, 0.022, 0.46], [155, 0.017, 0.42], [250, 0.011, 0.24]], tap: [290, 0.62, 0.028], rub: [560, 0.120], crumbs: [70, 340, 1500, 0.080, 0.12, 0.0036], roll: 0.72, loud: 0.57 },
  grass: { give: 6.0, rings: [[104, 0.020, 0.34], [175, 0.015, 0.32], [285, 0.010, 0.20]], tap: [360, 0.40, 0.022], rub: [2300, 0.130], crumbs: [60, 1600, 5600, 0.045, 0.13, 0.0016], roll: 0.80, loud: 0.53 },
  straw: { give: 5.0, rings: [[110, 0.018, 0.28], [190, 0.014, 0.24]], tap: [400, 0.28, 0.018], rub: [2900, 0.080], crumbs: [130, 1900, 7000, 0.120, 0.15, 0.0011], roll: 0.90, loud: 0.62 },
  carpet: { give: 5.5, rings: [[100, 0.024, 0.46], [160, 0.020, 0.50], [265, 0.013, 0.32], [420, 0.008, 0.16]], tap: [330, 0.52, 0.017], rub: [900, 0.034], crumbs: null, roll: 0.58, loud: 0.58 },
  snow: { give: 7.5, rings: [[98, 0.020, 0.26], [160, 0.015, 0.22]], tap: [320, 0.30, 0.028], rub: [1250, 0.060], crumbs: [300, 620, 2700, 0.080, 0.17, 0.0028], roll: 0.95, loud: 0.54 },
};

/* How feet come down: when, and how hard; the heel first, then the ball, then the toes
   as they push off, which only loose ground has anything to say to. Running, it is all
   but one; up a stair the ball of the foot is first, and the heel need not come at all. */
const GAITS = {
  walk: { lasts: 0.66, hits: (any) => [[0, 1], [any(0.088, 0.112), any(0.80, 1.15), true], [any(0.43, 0.48), any(0.14, 0.26), true, true]] },
  run: { lasts: 0.40, hits: (any) => [[0, 1.05], [any(0.026, 0.040), any(1.1, 1.5), true], [any(0.15, 0.19), any(0.35, 0.55), true, true]] },
  stair: { lasts: 0.44, hits: (any) => [[0, any(1.5, 1.9), true], [any(0.060, 0.090), any(0.18, 0.36)], [any(0.30, 0.34), any(0.10, 0.20), true, true]] },
};
/** When to say so. A step is heard as the foot gets there, and not with the picture after
    that, which is now a little late and now a good deal: one hears that in a walk long before
    one sees it. So it is looked ahead as far as the next picture, and said which foot it is
    and how `soon` it will be down. `phase` is how far she is through two steps, 0 to 1, with
    the first heel down at 0 and the other at a half. */
export function buildTread() {
  let was = 0; let told = 0; // so much further than she is there is nothing more to be said
  return (phase, dt, stood = false) => {
    const moved = stood ? 0 : ((phase - was + 1.25) % 1) - 0.25; was = phase; const from = stood ? 0 : told - moved;
    const to = (Math.max(0, moved) / dt) * Math.min(dt, 0.12); told = Math.max(from, to); if (to <= from) return null;
    const n = Math.floor((phase + to) * 2); if (n <= Math.floor((phase + from) * 2)) return null;
    return { foot: ((n % 2) + 2) % 2, soon: moved > 0 ? Math.max(0, ((n / 2 - phase) / moved) * dt) : 0 };
  };
}
export const gaitOf = (run, climb) => (run > 0.5 ? 'run' : Math.abs(climb) > 0.5 ? 'stair' : 'walk');

/** What is let through about `f`, and nothing else of it. */
function band(f, Q, rate) { const g = Math.tan((Math.PI * Math.min(f, rate * 0.45)) / rate); const k = 1 / Q; const a = 1 / (1 + g * (g + k)); let [p, q] = [0, 0]; return (x) => { const h = (x - q - (g + k) * p) * a; const b = g * h + p; p = g * h + b; const l = g * b + q; q = g * b + l; return b * k; }; }

const hiss = Float32Array.from({ length: 8192 }, () => Math.random() * 2 - 1);
/** One step on `on`, as so many numbers from -1 to 1. */
export function footfall(on, gait = 'walk', { dice = Math.random, rate = RATE } = {}) {
  const k = UNDERFOOT[on] ?? UNDERFOOT.grass; const { lasts, hits } = GAITS[gait]; const any = (a, b) => a + dice() * (b - a); const noise = () => dice() * 2 - 1;
  const out = new Float32Array(Math.ceil(lasts * rate)); const all = hits(any).map(([at, hard, ball = false, toes = false]) => ({ at, hard: hard * (ball ? k.roll : 1), ball, toes }));
  const shoe = any(0.93, 1.07); // no step is quite where the last one was
  for (const { at, hard, ball, toes } of all) {
    const from = Math.round(at * rate);
    if (!toes) {
      /* The blow: a push that comes and goes, the longer the softer it is there. A heel is a
         small thing, and the ball of a foot is as wide as a hand and is laid down. */
      const long = Math.max(3, Math.round(k.give * (ball ? 2.1 : 1) * any(0.9, 1.15) * 0.001 * rate)); const blow = Float32Array.from({ length: long }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / long) ** 2 * (1 + 0.5 * noise())); const sum = blow.reduce((a, v) => a + v, 0);
      for (const [hz, rings, loud] of k.rings) {
        const w = (TAU * hz * shoe * any(0.94, 1.06) * (ball ? 0.9 : 1)) / rate; const r = Math.exp(-1 / (rings * any(0.8, 1.2) * rate)); const [a, b] = [2 * r * Math.cos(w), r * r]; const how = (loud * hard * any(0.75, 1.2) * Math.sin(w)) / sum * 1.6; let [y, z] = [0, 0];
        const end = Math.min(out.length, from + long + Math.ceil(rings * 9 * rate)); for (let i = from; i < end; i += 1) { const v = (i - from < long ? blow[i - from] * how : 0) + a * y - b * z; z = y; y = v; out[i] += v; }
      }
      const [hz, loud, tau] = k.tap; const t2 = tau * (ball ? 1.9 : 1); const low = band(hz * shoe * any(0.85, 1.2) * (ball ? 0.82 : 1), 0.75, rate); const up = Math.max(2, long * 0.8); const end = Math.min(out.length, from + Math.ceil(t2 * 8 * rate));
      for (let i = from; i < end; i += 1) { const t = i - from; out[i] += low(noise()) * loud * hard * 1.5 * (t < up ? (t / up) ** 1.5 : 1) * Math.exp(-t / (t2 * rate)); }
    }
    if (k.crumbs) {
      /* Most of what gives way is small, high and hardly to be heard; now and then there is something bigger. */
      const [many, lo, hi, loud, over, each] = k.crumbs; const n = Math.round(many * (ball ? 0.85 : 1) * (toes ? 0.45 : 1) * any(0.75, 1.25));
      for (let c = 0; c < n; c += 1) {
        const big = dice() ** 3.5; const hz = lo * (hi / lo) ** Math.min(1, Math.max(0, dice() * 1.1 - 0.35 * big)); const t = at + over * (ball ? 1.15 : 0.9) * (0.10 * dice() - 0.42 * Math.log(1 - 0.985 * dice())); const tau = each * any(0.5, 1.5) * (0.7 + big); const how = loud * (0.12 + big) * (0.35 + 0.65 * Math.min(1, hard)) * (toes ? 0.5 : 1);
        const w = (TAU * hz) / rate; const first = Math.round(t * rate); const len = Math.min(out.length - first, Math.ceil(tau * 5 * rate)); const turn = any(0, TAU); const rough = any(0.1, 0.45); const e = Math.exp(-1 / (tau * rate)); let level = how; const up = Math.max(2, 0.00025 * rate);
        // There are hundreds of them, and a telephone has better things to do than sines: each comes out of the two before it.
        const c2 = 2 * Math.cos(w); let [y, z] = [Math.sin(turn), Math.sin(turn - w)]; let h = Math.floor(dice() * hiss.length);
        for (let i = 0; i < len; i += 1) { out[first + i] += (y * (1 - rough) + hiss[h] * rough) * level * (i < up ? i / up : 1); level *= e; const v = c2 * y - z; z = y; y = v; h += 1; if (h === hiss.length) h = 0; }
      }
    }
  }
  /* And the sole along the ground from the one to the other: no blow at all, a breath. */
  const [hz, loud] = k.rub; const end = Math.min(out.length, Math.round((all[1].at + any(0.07, 0.11)) * rate)); const [one, two] = [band(hz * any(0.85, 1.2), 0.6, rate), band(hz * any(1.5, 1.9), 0.6, rate)]; let w = 0.5; let to = 0.5; const much = loud * any(0.6, 1.3);
  for (let i = 0; i < end; i += 1) { if (i % 160 === 0) to = any(0.25, 1); w += (to - w) * 0.012; const u = i / end; const x = noise(); out[i] += (one(x) + 0.45 * two(x)) * much * w * Math.sin(Math.PI * u ** 0.8) ** 1.3; }
  // Nothing so low that it only moves a loudspeaker about, and no click where it ends.
  let [x1, y1] = [0, 0]; const c = Math.exp((-TAU * 42) / rate); const fade = 0.03 * rate; for (let i = 0; i < out.length; i += 1) { const x = out[i]; y1 = x - x1 + c * y1; x1 = x; out[i] = y1 * k.loud * Math.min(1, (out.length - i) / fade); }
  return out;
}

/** Out of a puddle, or off a wet road: what is thrown up, and a few drops that fall back in. */
export function splash({ dice = Math.random, rate = RATE } = {}) {
  const any = (a, b) => a + dice() * (b - a); const out = new Float32Array(Math.ceil(0.34 * rate)); const [low, high] = [band(any(1100, 1700), 0.7, rate), band(any(3000, 4200), 0.7, rate)];
  for (let i = 0; i < 0.24 * rate; i += 1) { const t = i / rate; const x = dice() * 2 - 1; out[i] += (low(x) + 0.5 * high(x)) * 0.16 * (Math.min(1, t / 0.012) * Math.exp(-t / 0.028) + 0.7 * Math.exp(-(((t - 0.125) / 0.030) ** 2))); }
  for (let n = 0, many = any(5, 11); n < many; n += 1) { const from = Math.round(any(0.015, 0.24) * rate); const f = any(650, 2100); const tau = any(0.004, 0.011); const how = any(0.02, 0.10); let ph = 0; for (let i = 0; i < tau * 6 * rate && from + i < out.length; i += 1) { const t = i / rate; ph += (TAU * f * (1 + 9 * t)) / rate; out[from + i] += Math.sin(ph) * how * Math.min(1, t / 0.001) * Math.exp(-t / tau); } }
  const fade = 0.03 * rate; for (let i = 0; i < out.length; i += 1) out[i] *= Math.min(1, (out.length - i) / fade); return out;
}
