/* air.js — what the air does to sunlight.
 *
 * A machine with a graphics card draws the day from this: how bright the sun
 * is and what colour, the sky in every direction, how much of its light comes
 * down into the shade, and what the haze at the end of the street looks like.
 * They all come out of one sum, so they cannot disagree, and nobody has picked
 * a colour for any hour of the day.
 *
 * It is the usual model of the atmosphere, worked out here and not on the
 * card: air that scatters blue the most, thinning out over eight kilometres;
 * haze that scatters everything, forwards, in the lowest one or two; and
 * ozone high up, which takes out the yellow and is why the sky is still blue
 * when the sun has gone. Light that has been scattered twice or more is
 * gathered into a second small table, as in Hillaire, "A Scalable and
 * Production Ready Sky and Atmosphere Rendering Technique" (2020).
 *
 * There is nothing of three.js in here, and nothing that draws.
 */

const GROUND = 6371; // kilometres, as all of it is
const TOP = GROUND + 60;
const AIR = [5.802e-3, 13.558e-3, 33.1e-3]; // scattered per kilometre at sea level
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3]; // and taken out
const HAZE_OUT = 3.996e-3;
const HAZE_IN = 0.44e-3;
const AIR_THIN = 8;
const HAZE_THIN = 1.2;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** How thick each is at a height: air, haze, ozone. */
function thick(h, haze, out) {
  out[0] = Math.exp(-h / AIR_THIN);
  out[1] = Math.exp(-h / HAZE_THIN) * haze;
  out[2] = Math.max(0, 1 - Math.abs(h - 25) / 15);
  return out;
}

/** How far it is from `r` kilometres out, going up at `mu` (the cosine of the
    angle from straight up), to a sphere of radius `R`; -1 if it misses. */
function reach(r, mu, R) {
  const d = r * r * (mu * mu - 1) + R * R;
  if (d < 0) return -1;
  const t = -r * mu + Math.sqrt(d);
  if (R > GROUND) return t;
  const near = -r * mu - Math.sqrt(d);
  return near > 0 ? near : -1;
}

const phaseAir = (c) => 0.0596831 * (1 + c * c);
/* Haze throws light mostly on the way it was going: Cornette and Shanks. */
function phaseHaze(c, g = 0.76) {
  const gg = g * g;
  return (0.1193662 * (1 - gg) * (1 + c * c)) / ((2 + gg) * Math.pow(1 + gg - 2 * g * c, 1.5));
}

/* What is left of the sun's light at a height, by how high the sun is there.
   Asked for about a hundred thousand times a minute, so it is a table. Both
   this and the next are as small as they can be: at six times the size they
   take ten times as long to work out, on a page that has not opened yet, and
   the sky they make is nowhere more than 2.4% different. */
const TH = 10;
const TM = 32;
function clearing(haze) {
  const table = new Float32Array(TH * TM * 3);
  const q = [0, 0, 0];
  for (let i = 0; i < TH; i += 1) {
    const r = GROUND + 0.001 + (TOP - GROUND) * (i / (TH - 1)) ** 2;
    for (let j = 0; j < TM; j += 1) {
      // Closest together about level, where it changes fastest.
      const u = (j / (TM - 1)) * 2 - 1;
      const mu = Math.sign(u) * u * u;
      const blocked = reach(r, mu, GROUND) > 0;
      const d = reach(r, mu, TOP);
      const depth = [0, 0, 0];
      const N = 10;
      for (let k = 0; k < N; k += 1) {
        const a = (k / N) ** 2;
        const b = ((k + 1) / N) ** 2;
        const t = ((a + b) / 2) * d;
        thick(Math.sqrt(r * r + t * t + 2 * r * t * mu) - GROUND, haze, q);
        for (let c = 0; c < 3; c += 1) {
          depth[c] += (AIR[c] * q[0] + (HAZE_OUT + HAZE_IN) * q[1] + OZONE[c] * q[2]) * (b - a) * d;
        }
      }
      for (let c = 0; c < 3; c += 1) table[(i * TM + j) * 3 + c] = blocked ? 0 : Math.exp(-depth[c]);
    }
  }
  return (r, mu, out) => {
    const y = clamp(Math.sqrt(Math.max(0, (r - GROUND) / (TOP - GROUND))) * (TH - 1), 0, TH - 1.001);
    const x = clamp((Math.sign(mu) * Math.sqrt(Math.abs(mu)) * 0.5 + 0.5) * (TM - 1), 0, TM - 1.001);
    const i = y | 0; const j = x | 0;
    const fy = y - i; const fx = x - j;
    const at = (i * TM + j) * 3;
    for (let c = 0; c < 3; c += 1) {
      out[c] = (table[at + c] * (1 - fx) + table[at + 3 + c] * fx) * (1 - fy)
        + (table[at + TM * 3 + c] * (1 - fx) + table[at + TM * 3 + 3 + c] * fx) * fy;
    }
    return out;
  };
}

/* What has been scattered more than once: the same from every side, by height
   and by how high the sun is. */
const MH = 4;
const MM = 10;
function gathered(haze, through) {
  const table = new Float32Array(MH * MM * 3);
  const q = [0, 0, 0]; const s = [0, 0, 0];
  const DIRS = 8;
  for (let i = 0; i < MH; i += 1) {
    const r = GROUND + 0.05 + (TOP - GROUND - 1) * (i / (MH - 1)) ** 2;
    for (let j = 0; j < MM; j += 1) {
      const sun = (j / (MM - 1)) * 1.25 - 0.25;
      const sunX = Math.sqrt(Math.max(0, 1 - sun * sun));
      const once = [0, 0, 0]; const again = [0, 0, 0];
      for (let d = 0; d < DIRS; d += 1) {
        // Evenly over the sphere.
        const mu = 1 - (2 * (d + 0.5)) / DIRS;
        const side = Math.sqrt(1 - mu * mu);
        const az = d * 2.399963;
        const dx = side * Math.cos(az);
        const hit = reach(r, mu, GROUND);
        const far = hit > 0 ? hit : reach(r, mu, TOP);
        const left = [1, 1, 1];
        const N = 6;
        for (let k = 0; k < N; k += 1) {
          const a = (k / N) ** 2; const b = ((k + 1) / N) ** 2;
          const t = ((a + b) / 2) * far; const step = (b - a) * far;
          const y = r + t * mu; const x = t * dx; const w = t * side * Math.sin(az);
          const rr = Math.sqrt(x * x + y * y + w * w);
          thick(rr - GROUND, haze, q);
          through(rr, (y * sun + x * sunX) / rr, s);
          for (let c = 0; c < 3; c += 1) {
            const scatter = AIR[c] * q[0] + HAZE_OUT * q[1];
            const out = scatter + HAZE_IN * q[1] + OZONE[c] * q[2];
            const kept = Math.exp(-out * step);
            const share = out > 1e-9 ? (1 - kept) / out : step;
            once[c] += left[c] * scatter * share * s[c] / (4 * Math.PI) / DIRS;
            again[c] += left[c] * scatter * share / DIRS;
            left[c] *= kept;
          }
        }
        if (hit > 0) {
          const y = r + hit * mu; const x = hit * dx;
          const mus = (y * sun + x * sunX) / GROUND;
          through(GROUND + 0.001, mus, s);
          for (let c = 0; c < 3; c += 1) once[c] += (left[c] * s[c] * Math.max(0, mus) * 0.2) / Math.PI / DIRS;
        }
      }
      for (let c = 0; c < 3; c += 1) table[(i * MM + j) * 3 + c] = once[c] / (1 - Math.min(0.95, again[c]));
    }
  }
  return (h, sun, out) => {
    const y = clamp(Math.sqrt(Math.max(0, h / (TOP - GROUND - 1))) * (MH - 1), 0, MH - 1.001);
    const x = clamp(((sun + 0.25) / 1.25) * (MM - 1), 0, MM - 1.001);
    const i = y | 0; const j = x | 0; const fy = y - i; const fx = x - j;
    const at = (i * MM + j) * 3;
    for (let c = 0; c < 3; c += 1) {
      out[c] = (table[at + c] * (1 - fx) + table[at + 3 + c] * fx) * (1 - fy)
        + (table[at + MM * 3 + c] * (1 - fx) + table[at + MM * 3 + 3 + c] * fx) * fy;
    }
    return out;
  };
}

/* The sky as a table: across is how far round from the sun, 0 to half a turn
   (the other half is the same), and up is how high, 0 to overhead. Both are
   square roots, which puts most of it near the sun and near the horizon. */
export const SKY_W = 32;
export const SKY_H = 32;
export const skyU = (round) => Math.sqrt(clamp(round / Math.PI, 0, 1));
export const skyV = (up) => Math.sqrt(clamp(up / (Math.PI / 2), 0, 1));

/** The air over the town. `haze` is how much dust is in it: 1 is a clear day. */
export function buildAir({ haze = 1.6 } = {}) {
  const through = clearing(haze);
  const more = gathered(haze, through);
  const q = [0, 0, 0]; const s = [0, 0, 0]; const m = [0, 0, 0];
  const HERE = GROUND + 0.05;

  /** What is left of the sun's light by the time it gets here, the sun `alt`
      radians up. Its disc is half a degree across, so it goes down slowly. */
  function sunlight(alt, out = [0, 0, 0]) {
    const set = clamp((alt + 0.0047) / 0.0094, 0, 1);
    through(HERE, Math.sin(Math.max(alt, 0.0005)), out);
    for (let c = 0; c < 3; c += 1) out[c] *= set;
    return out;
  }

  /** The sky in one direction, for a sun of brightness 1: `up` radians above
      level and `round` from the sun. */
  function sky(up, round, alt, out = [0, 0, 0]) {
    const mu = Math.sin(up); const side = Math.cos(up);
    const sun = Math.sin(alt); const sunX = Math.cos(alt);
    const dx = side * Math.cos(round); const dz = side * Math.sin(round);
    const cos = mu * sun + dx * sunX;
    const pa = phaseAir(cos); const ph = phaseHaze(cos);
    const far = reach(HERE, mu, TOP);
    const left = [1, 1, 1];
    out[0] = 0; out[1] = 0; out[2] = 0;
    const N = 20;
    for (let k = 0; k < N; k += 1) {
      const a = (k / N) ** 2; const b = ((k + 1) / N) ** 2;
      const t = (a + (b - a) * 0.4) * far; const step = (b - a) * far;
      const y = HERE + t * mu; const x = t * dx; const z = t * dz;
      const r = Math.sqrt(x * x + y * y + z * z);
      const sunHere = (y * sun + x * sunX) / r;
      thick(r - GROUND, haze, q);
      through(r, sunHere, s);
      more(r - GROUND, sunHere, m);
      for (let c = 0; c < 3; c += 1) {
        const air = AIR[c] * q[0]; const dust = HAZE_OUT * q[1];
        const gone = air + dust + HAZE_IN * q[1] + OZONE[c] * q[2];
        const kept = Math.exp(-gone * step);
        const share = gone > 1e-9 ? (1 - kept) / gone : step;
        out[c] += left[c] * share * (s[c] * (air * pa + dust * ph) + m[c] * (air + dust));
        left[c] *= kept;
      }
    }
    return out;
  }

  /** The whole of it, into `table`: SKY_W by SKY_H, four numbers each. Rows
      `from` to `to`, so that a frame need only do some of them. */
  function paint(table, alt, from = 0, to = SKY_H) {
    const c = [0, 0, 0];
    for (let j = from; j < to; j += 1) {
      const up = (j / (SKY_H - 1)) ** 2 * (Math.PI / 2);
      for (let i = 0; i < SKY_W; i += 1) {
        sky(Math.max(up, 0.004), (i / (SKY_W - 1)) ** 2 * Math.PI, alt, c);
        const at = (j * SKY_W + i) * 4;
        table[at] = c[0]; table[at + 1] = c[1]; table[at + 2] = c[2]; table[at + 3] = 1;
      }
    }
    return table;
  }

  return { sunlight, sky, paint };
}

/** What a table of the sky sheds, the sun being `toward` that way: [x, z].

    `level`: the light falling on flat ground, from all of the sky together.
    `sh`: the same for a surface facing any way at all, the lit ground
    included, as nine numbers for each colour — spherical harmonics, in the
    order and to the scale three.js's light probe has them.
    `rim`: the average colour just over the horizon. `top`: overhead. */
export function shed(table, { ground = [0, 0, 0], toward = [1, 0] } = {}) {
  const sh = new Float32Array(27);
  const level = [0, 0, 0]; const rim = [0, 0, 0]; const top = [0, 0, 0];
  const add = (along, y, across, c, w) => {
    const x = along * toward[0] - across * toward[1];
    const z = along * toward[1] + across * toward[0];
    const Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y,
      1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
    for (let k = 0; k < 9; k += 1) for (let j = 0; j < 3; j += 1) sh[k * 3 + j] += Y[k] * c[j] * w;
  };
  let rims = 0;
  for (let j = 0; j < SKY_H; j += 1) {
    const edge = (v) => clamp((v / (SKY_H - 1)) ** 2 * (Math.PI / 2), 0, Math.PI / 2);
    const lo = j ? edge(j - 0.5) : 0; const hi = j < SKY_H - 1 ? edge(j + 0.5) : Math.PI / 2;
    const up = (lo + hi) / 2; const band = Math.sin(hi) - Math.sin(lo);
    for (let i = 0; i < SKY_W; i += 1) {
      const side = (v) => clamp((v / (SKY_W - 1)) ** 2 * Math.PI, 0, Math.PI);
      const a = i ? side(i - 0.5) : 0; const b = i < SKY_W - 1 ? side(i + 0.5) : Math.PI;
      const round = (a + b) / 2;
      const at = (j * SKY_W + i) * 4;
      const c = [table[at], table[at + 1], table[at + 2]];
      const w = band * (b - a); // for each of the two sides of the sun
      const x = Math.cos(up) * Math.cos(round); const z = Math.cos(up) * Math.sin(round); const y = Math.sin(up);
      add(x, y, z, c, w); add(x, y, -z, c, w);
      for (let k = 0; k < 3; k += 1) {
        level[k] += 2 * c[k] * y * w;
        if (up < 0.12) rim[k] += c[k] * (b - a);
        if (j === SKY_H - 1) top[k] += (c[k] * (b - a)) / Math.PI;
      }
      if (up < 0.12) rims += b - a;
    }
  }
  for (let k = 0; k < 3; k += 1) rim[k] /= rims || 1;
  // And the ground, which is the other half of what a wall can see.
  const N = 6;
  for (let j = 0; j < N; j += 1) {
    const y = -(j + 0.5) / N; const r = Math.sqrt(1 - y * y);
    for (let i = 0; i < 12; i += 1) {
      const t = ((i + 0.5) / 12) * Math.PI * 2;
      add(r * Math.cos(t), y, r * Math.sin(t), ground, (2 * Math.PI) / N / 12); // the same all round
    }
  }
  return { sh, level, rim, top };
}
