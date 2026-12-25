/* sprigs.js — leaves, drawn a twig at a time.
 *
 * Nobody sees the leaves of a tree one by one, and no telephone could draw a
 * walnut that way: it has a quarter of a million. What one sees is twigs, each
 * with a dozen or two on it, lying over one another. So here is a sheet of
 * twigs, one for each sort of thing that grows in Khoni, drawn with a pen as
 * the game starts; trees.js hangs some hundreds of them on a tree.
 *
 * A twig grows up the middle of its square from the bottom edge. The sheet is
 * drawn twice at once: in colour, on a ground of leaf green so that no edge has
 * a dark rim to it, and in white on black, which is where there is leaf and
 * where there is air. Colour is midsummer's. What is green in it turns in the
 * autumn, which the material does (trees.js), and what is not does not.
 */
import * as THREE from 'three';

/* Where each is: four across. */
export const SPRIGS = [
  'walnut', 'oval', 'broad', 'poplar',
  'hazel', 'vine', 'fir', 'cypress',
  'twig', 'blossom', 'fan', 'deadfan',
  'mulberry', 'frond', 'weed', 'daisy',
  'grass', 'hay', 'maize', 'wheat',
  'lettuce', 'pink', 'gold', 'plain',
  'rosered', 'rosepink', 'rosewhite', 'rosegold',
];
const ACROSS = 4;
const DOWN = Math.ceil(SPRIGS.length / ACROSS);

/** The square of a sprig on the sheet: left, bottom, across, up. */
export function sprigAt(name) {
  const i = SPRIGS.indexOf(name);
  if (i < 0) throw new Error(`there is no sprig of ${name}`);
  return [(i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / DOWN, 1 / ACROSS, 1 / DOWN];
}

function dice(seed) {
  let a = (seed * 2654435761) | 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.pick = (list) => list[Math.floor(r() * list.length)];
  return r;
}
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
/* A colour, so much lighter or darker, and so much yellower. */
const tint = ([r, g, b], light = 1, warm = 0) => `rgb(${[r * light * (1 + warm * 0.5), g * light * (1 + warm * 0.12), b * light * (1 - warm)].map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(' ')})`;

/* -------------------------------------------------------------------- */
/* A leaf                                                                */
/* -------------------------------------------------------------------- */

/* Half as wide as it is, `t` of the way from stalk to tip. */
const SHAPES = {
  oval: (t) => Math.sin(Math.PI * t ** 0.86) ** 0.85 * 0.5,
  lance: (t) => Math.sin(Math.PI * t ** 0.8) * 0.5,
  broad: (t) => Math.sin(Math.PI * t ** 0.9) ** 0.7 * 0.5,
  round: (t) => (t < 0.08 ? (t / 0.08) ** 0.5 * 0.34 : Math.sin(Math.PI * (0.1 + 0.9 * t) ** 1.12) ** 0.62 * 0.5),
  heart: (t) => (t < 0.18 ? (t / 0.18) ** 0.45 * 0.5 : (1 - ((t - 0.18) / 0.82) ** 1.5) ** 0.95 * 0.5),
  spade: (t) => (t < 0.2 ? (t / 0.2) ** 0.55 * 0.5 : (1 - (t - 0.2) / 0.8) ** 0.82 * 0.5),
  needle: (t) => Math.min(1, t * 8, (1 - t) * 6) * 0.5,
  blade: (t) => (1 - t ** 1.7) * 0.5,
  strap: (t) => Math.min(1, 0.55 + t * 3) * (1 - t ** 2.4) * 0.5,
};

/* The two sheets, drawn on together. */
function pens(size) {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = size * ACROSS;
    c.height = size * DOWN;
    return c.getContext('2d', { willReadFrequently: true });
  };
  const [colour, mask] = [make(), make()];
  colour.fillStyle = '#4c6b2c';
  colour.fillRect(0, 0, size * ACROSS, size * DOWN);
  mask.fillStyle = '#000';
  mask.fillRect(0, 0, size * ACROSS, size * DOWN);
  for (const c of [colour, mask]) { c.lineCap = 'round'; c.lineJoin = 'round'; }
  const both = (draw) => { draw(colour, true); draw(mask, false); };

  /** Now in the square of `name`: 0 to 1 across, and up from the bottom. */
  function square(name, draw) {
    const i = SPRIGS.indexOf(name);
    for (const c of [colour, mask]) {
      c.save();
      c.beginPath();
      c.rect((i % ACROSS) * size, Math.floor(i / ACROSS) * size, size, size);
      c.clip();
      c.translate((i % ACROSS) * size, (Math.floor(i / ACROSS) + 1) * size);
      c.scale(size, -size);
    }
    draw();
    for (const c of [colour, mask]) c.restore();
  }
  function stem(points, w0, w1, hex) {
    both((c, seen) => {
      c.strokeStyle = seen ? hex : '#fff';
      for (let i = 1; i < points.length; i += 1) {
        c.lineWidth = mix(w0, w1, (i - 1) / Math.max(1, points.length - 2));
        c.beginPath();
        c.moveTo(...points[i - 1]);
        c.lineTo(...points[i]);
        c.stroke();
      }
    });
  }
  /** One leaf, `long` from (x, y) towards `a` (0 is up, right is more). */
  function leaf(x, y, a, long, wide, { shape = 'oval', rgb, light = 1, warm = 0, teeth = 0, veins = 5, gloss = 0.12, r, bend = 0 }) {
    const f = SHAPES[shape];
    const n = teeth ? 26 : 14;
    const at = (t, side) => [side * f(t) * wide * (teeth && side ? 1 + (Math.floor(t * n) % 2 ? teeth : -teeth) : 1) + bend * t * t * long, t * long];
    const half = (c, side) => {
      c.beginPath();
      c.moveTo(0, 0);
      for (let i = 1; i <= n; i += 1) c.lineTo(...at(i / n, side));
      for (let i = n - 1; i > 0; i -= 1) c.lineTo(...at(i / n, 0));
      c.closePath();
    };
    both((c, seen) => {
      c.save();
      c.translate(x, y);
      c.rotate(-a);
      for (const side of [-1, 1]) {
        half(c, side);
        if (seen) {
          // One side of the rib has the light and the other has not.
          const k = side * Math.cos(a + 0.7) > 0 ? 1 + gloss : 1 - gloss;
          const g = c.createLinearGradient(0, 0, 0, long);
          g.addColorStop(0, tint(rgb, light * k * 0.8, warm));
          g.addColorStop(0.45, tint(rgb, light * k, warm));
          g.addColorStop(1, tint(rgb, light * k * 1.1, warm + 0.08));
          c.fillStyle = g;
        } else c.fillStyle = '#fff';
        c.fill();
        if (!seen) { c.strokeStyle = '#fff'; c.lineWidth = 0.002; c.stroke(); }
      }
      if (seen && veins) {
        c.strokeStyle = tint(rgb, light * 1.34, warm + 0.16);
        c.globalAlpha = 0.6;
        c.lineWidth = Math.max(0.0022, wide * 0.035);
        c.beginPath();
        c.moveTo(0, 0);
        for (let i = 1; i <= 8; i += 1) c.lineTo(...at((i / 8) * 0.96, 0));
        c.stroke();
        c.lineWidth *= 0.5;
        c.globalAlpha = 0.35;
        for (let i = 1; i <= veins; i += 1) for (const side of [-1, 1]) {
          const t = (i - 0.3) / (veins + 0.6);
          const [mx, my] = at(t, 0);
          const [ex, ey] = at(Math.min(0.98, t + 0.18), side);
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(mx + (ex - mx) * 0.86, my + (ey - my) * 0.86);
          c.stroke();
        }
      }
      c.restore();
    });
    return r;
  }
  /** One leaf with fingers or lobes, from its stalk's end: `lobes` of [angle,
      length], and how deep the bays go between them. */
  function hand(x, y, a, size_, lobes, bay, { rgb, light = 1, warm = 0, teeth = 0.06, veins = true }) {
    const ring = [];
    lobes.forEach(([t, k], i) => {
      const next = lobes[i + 1];
      const spot = (angle, l) => [Math.sin(angle) * l * size_, Math.cos(angle) * l * size_];
      for (const [d, l] of [[-0.16, 0.8], [-0.07, 0.94], [0, 1], [0.07, 0.94], [0.16, 0.8]]) ring.push(spot(t + d, k * l * (1 + (ring.length % 2 ? teeth : -teeth))));
      if (next) ring.push(spot((t + next[0]) / 2, Math.min(k, next[1]) * bay));
    });
    both((c, seen) => {
      c.save();
      c.translate(x, y);
      c.rotate(-a);
      c.beginPath();
      c.moveTo(0, 0);
      for (const p of ring) c.lineTo(...p);
      c.closePath();
      if (seen) {
        const g = c.createRadialGradient(0, size_ * 0.2, 0, 0, size_ * 0.2, size_);
        g.addColorStop(0, tint(rgb, light * 1.06, warm + 0.06));
        g.addColorStop(1, tint(rgb, light * 0.9, warm));
        c.fillStyle = g;
        c.fill();
        if (veins) {
          c.strokeStyle = tint(rgb, light * 1.36, warm + 0.16);
          c.globalAlpha = 0.6;
          c.lineWidth = Math.max(0.0024, size_ * 0.018);
          for (const [t, k] of lobes) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(t) * k * size_ * 0.92, Math.cos(t) * k * size_ * 0.92); c.stroke(); }
        }
      } else { c.fillStyle = '#fff'; c.fill(); }
      c.restore();
    });
  }
  function blob(x, y, r, hex) {
    both((c, seen) => { c.fillStyle = seen ? hex : '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); });
  }
  return { colour, mask, square, stem, leaf, hand, blob };
}

/* -------------------------------------------------------------------- */
/* The sprigs                                                            */
/* -------------------------------------------------------------------- */

const BARK = '#6d5b45';

/* A twig with a few side twigs. Returns places along it, each with the way it
   is going there: where leaves go. */
function fork(p, r, { w = 0.014, sides = 5, spread = 0.75, reach = 0.36, hex = BARK, top = 0.9, bow = 0.12 }) {
  const main = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [0.5 + Math.sin(t * 2.6) * bow * (r() < 0.5 ? 0.9 : 1) * t, t * top]; });
  const spots = [];
  const along = (line, from, n, k) => {
    for (let i = 0; i < n; i += 1) {
      const t = mix(from, 1, (i + 0.5) / n) * (line.length - 1);
      const j = Math.min(line.length - 2, Math.floor(t));
      const [a, b] = [line[j], line[j + 1]];
      spots.push({ x: mix(a[0], b[0], t - j), y: mix(a[1], b[1], t - j), a: Math.atan2(b[0] - a[0], b[1] - a[1]), k, end: i === n - 1 });
    }
  };
  for (let i = 0; i < sides; i += 1) {
    const t = (0.16 + (0.62 * i) / sides) * 8;
    const j = Math.floor(t);
    const [x, y] = [mix(main[j][0], main[j + 1][0], t - j), mix(main[j][1], main[j + 1][1], t - j)];
    const way = (i % 2 ? 1 : -1) * spread * r.range(0.8, 1.15);
    const l = reach * r.range(0.8, 1.1) * (1 - (0.35 * i) / sides);
    const line = Array.from({ length: 5 }, (_, q) => { const u = q / 4; const b = way * (1 - u * 0.35); return [x + Math.sin(b) * l * u, y + Math.cos(b) * l * u]; });
    p.stem(line, w * 0.55, w * 0.22, hex);
    along(line, 0.25, 4, 0.9);
  }
  p.stem(main, w, w * 0.3, hex);
  along(main, 0.22, 7, 1);
  return spots;
}

/* Leaves at every place on a twig, both sides of it, the back ones darkest. */
function leafy(p, r, spots, leafOf) {
  const all = spots.flatMap((s) => (s.end ? [{ ...s, turn: 0 }] : [{ ...s, turn: -1 }, { ...s, turn: 1 }]));
  all.sort(() => r() - 0.5);
  all.forEach((s, i) => leafOf(s, mix(0.66, 1.12, i / all.length)));
}

const DRAW = {
  /* Seven leaflets to a leaf, which is a foot and more long. */
  walnut(p, r) {
    p.stem([[0.5, 0], [0.505, 0.3], [0.49, 0.5]], 0.02, 0.012, BARK);
    const leaves = [[-1.15, 0.3], [1.1, 0.34], [-0.62, 0.42], [0.66, 0.44], [0.05, 0.5]];
    leaves.forEach(([a, y], i) => {
      const l = r.range(0.42, 0.5);
      const at = (t) => { const b = a * (1 + t * 0.25); return [0.5 + Math.sin(b) * l * t, y + Math.cos(b) * l * t * (1 - 0.18 * t)]; };
      p.stem([at(0), at(0.35), at(0.7), at(1)], 0.008, 0.004, '#7f8a44');
      for (let k = 3; k >= 0; k -= 1) {
        const t = k === 3 ? 1 : 0.34 + k * 0.23;
        const [x, yy] = at(Math.min(1, t));
        for (const side of k === 3 ? [0] : [-1, 1]) {
          p.leaf(x, yy, a * 1.2 + side * 1.05, k === 3 ? 0.2 : 0.14 + k * 0.022, k === 3 ? 0.092 : 0.074, { rgb: [92, 128, 52], light: (0.72 + i * 0.09) * r.range(0.92, 1.08), warm: r.range(0, 0.12), veins: 6, r });
        }
      }
    });
  },
  oval(p, r) {
    leafy(p, r, fork(p, r, { sides: 7, reach: 0.4 }), (s, light) => p.leaf(s.x, s.y, s.a + s.turn * r.range(0.6, 1.15), r.range(0.12, 0.165), r.range(0.066, 0.086), { rgb: [88, 124, 50], light: light * r.range(0.92, 1.06), warm: r.range(0, 0.14), teeth: 0.05, r, bend: r.range(-0.2, 0.2) }));
  },
  mulberry(p, r) {
    leafy(p, r, fork(p, r, { sides: 5, reach: 0.36 }), (s, light) => p.leaf(s.x, s.y, s.a + s.turn * r.range(0.6, 1.2), r.range(0.17, 0.225), r.range(0.13, 0.17), { shape: 'heart', rgb: [94, 134, 52], light: light * r.range(0.92, 1.06), warm: r.range(0, 0.12), teeth: 0.06, r }));
  },
  /* Thick and shining, as a persimmon's and a magnolia's are. */
  broad(p, r) {
    leafy(p, r, fork(p, r, { sides: 5, reach: 0.34, w: 0.016 }), (s, light) => p.leaf(s.x, s.y, s.a + s.turn * r.range(0.55, 1.05), r.range(0.19, 0.25), r.range(0.09, 0.115), { shape: 'broad', rgb: [62, 100, 42], light: light * r.range(0.94, 1.1), warm: r.range(-0.04, 0.08), gloss: 0.2, veins: 5, r }));
  },
  poplar(p, r) {
    leafy(p, r, fork(p, r, { sides: 7, reach: 0.34, spread: 0.6 }), (s, light) => p.leaf(s.x, s.y, s.a + s.turn * r.range(0.7, 1.5), r.range(0.1, 0.135), r.range(0.09, 0.115), { shape: 'spade', rgb: [104, 138, 60], light: light * r.range(0.9, 1.1), warm: r.range(0, 0.14), teeth: 0.04, veins: 3, r }));
  },
  hazel(p, r) {
    leafy(p, r, fork(p, r, { sides: 5, reach: 0.36 }), (s, light) => p.leaf(s.x, s.y, s.a + s.turn * r.range(0.6, 1.2), r.range(0.16, 0.21), r.range(0.13, 0.165), { shape: 'round', rgb: [98, 134, 56], light: light * r.range(0.92, 1.08), warm: r.range(0, 0.14), teeth: 0.07, veins: 6, r }));
  },
  vine(p, r) {
    const spots = fork(p, r, { sides: 4, reach: 0.4, w: 0.012, hex: '#6b5a3c' });
    const lobes = [[-2.2, 0.62], [-1.12, 0.86], [0, 1], [1.12, 0.86], [2.2, 0.62]];
    leafy(p, r, spots.filter((_, i) => i % 2 === 0), (s, light) => {
      const a = s.a + s.turn * r.range(0.5, 1.2);
      const k = 0.055;
      p.stem([[s.x, s.y], [s.x + Math.sin(a) * k, s.y + Math.cos(a) * k]], 0.006, 0.006, '#8a9448');
      p.hand(s.x + Math.sin(a) * k, s.y + Math.cos(a) * k, a + r.range(-0.3, 0.3), r.range(0.115, 0.15), lobes, 0.7, { rgb: [106, 142, 54], light: light * r.range(0.92, 1.08), warm: r.range(0, 0.16), teeth: 0.08 });
    });
  },
  /* A bough: needles both sides of every twig, dark by the stem. */
  fir(p, r) {
    const main = [[0.5, 0], [0.5, 0.5], [0.5, 0.97]];
    p.stem(main, 0.018, 0.006, '#5c4a38');
    const side = (x, y, a, l, light) => {
      const [ex, ey] = [x + Math.sin(a) * l, y + Math.cos(a) * l];
      p.stem([[x, y], [ex, ey]], 0.008, 0.004, '#5c4a38');
      const n = Math.max(6, Math.round(l * 90));
      for (let i = 0; i <= n; i += 1) {
        const t = i / n;
        for (const s of [-1, 1]) p.leaf(mix(x, ex, t), mix(y, ey, t), a + s * r.range(0.5, 0.95) * (1 - t * 0.6), r.range(0.05, 0.068), 0.0105, { shape: 'needle', rgb: [58, 92, 58], light: light * mix(0.72, 1.24, t) * r.range(0.86, 1.14), warm: t * 0.08, veins: 0, r });
      }
    };
    for (let i = 0; i < 9; i += 1) {
      const y = 0.06 + i * 0.094;
      const l = 0.44 * (1 - i / 10.5) + 0.05;
      for (const s of [-1, 1]) side(0.5, y + (s > 0 ? 0.02 : 0), s * r.range(0.86, 1.04), l * r.range(0.9, 1.05), 0.78 + i * 0.03);
    }
    side(0.5, 0.05, 0, 0.9, 1);
  },
  /* Not needles but scales, in sprays like a feather, going up. */
  cypress(p, r) {
    const spray = (x, y, a, l, w, deep, light) => {
      const [ex, ey] = [x + Math.sin(a) * l, y + Math.cos(a) * l];
      const rgb = [54, 82, 48];
      p.stem([[x, y], [mix(x, ex, 0.5), mix(y, ey, 0.5)], [ex, ey]], w, w * 0.55, tint(rgb, light, 0.03));
      if (!deep) return;
      const n = Math.max(3, Math.round(l * 17));
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.6) / n;
        for (const s of [-1, 1]) spray(mix(x, ex, t), mix(y, ey, t), a + s * r.range(0.42, 0.62), l * 0.42 * (1 - t * 0.7) + 0.02, w * 0.72, deep - 1, light * r.range(0.86, 1.18) * mix(0.9, 1.12, t));
      }
    };
    for (const [x, a, l] of [[0.5, -0.42, 0.74], [0.5, 0.4, 0.78], [0.5, -0.14, 0.9], [0.5, 0.12, 0.94]]) spray(x, 0, a, l, 0.017, 2, r.range(0.8, 1.05));
  },
  /* The same in winter, with nothing on it. */
  twig(p, r) {
    for (const s of fork(p, r, { sides: 8, reach: 0.42, w: 0.015, hex: '#75644f' })) {
      const a = s.a + (r() < 0.5 ? -1 : 1) * r.range(0.45, 0.8);
      const l = r.range(0.05, 0.12);
      p.stem([[s.x, s.y], [s.x + Math.sin(a) * l * 0.5, s.y + Math.cos(a) * l * 0.5], [s.x + Math.sin(a * 0.8) * l, s.y + Math.cos(a * 0.8) * l]], 0.0055, 0.0036, '#7f6c55');
    }
  },
  blossom(p, r) {
    const spots = fork(p, r, { sides: 7, reach: 0.4, hex: '#6d5746' });
    leafy(p, r, spots, (s, light) => {
      if (r() < 0.16) { p.leaf(s.x, s.y, s.a + s.turn, 0.06, 0.03, { rgb: [140, 164, 78], light, veins: 0, r }); return; }
      const a = s.a + s.turn * r.range(0.3, 1.4);
      const [x, y] = [s.x + Math.sin(a) * 0.03, s.y + Math.cos(a) * 0.03];
      const turn = r() * TAU;
      const k = r.range(0.026, 0.036);
      const pink = r.range(0, 1);
      for (let i = 0; i < 5; i += 1) p.leaf(x, y, turn + (i * TAU) / 5, k, k * 0.95, { shape: 'round', rgb: [246, 226 - pink * 16, 228 - pink * 10], light: 0.8 + 0.22 * light * r.range(0.9, 1.05), gloss: 0.04, veins: 0, r });
      p.blob(x, y, k * 0.2, '#d9b64a');
    });
  },
  /* A fan palm's leaf: forty fingers from one hub, joined for half their length. */
  fan(p, r, dead = false) {
    const rgb = dead ? [150, 126, 84] : [84, 122, 58];
    const hub = [0.5, 0.36];
    p.stem([[0.5, 0], hub], 0.022, 0.018, dead ? '#8d7550' : '#7f9450');
    const n = dead ? 26 : 38;
    for (let i = 0; i < n; i += 1) {
      const t = (i / (n - 1)) * 2 - 1;
      const a = t * (dead ? 1.5 : 2.35);
      const l = (dead ? 0.52 : 0.47) * (1 - 0.22 * Math.abs(t) ** 3) * r.range(0.93, 1.05);
      if (dead && r() < 0.15) continue;
      p.leaf(...hub, a, l, dead ? 0.028 : 0.044, { shape: 'lance', rgb, light: r.range(0.78, 1.16) * (i % 2 ? 1.08 : 0.92), warm: r.range(0, 0.1), veins: 0, gloss: 0.18, r, bend: dead ? r.range(-0.3, 0.3) : t * 0.12 });
    }
  },
  deadfan(p, r) { DRAW.fan(p, r, true); },
  /* A feather: a fern's, a carrot's top, a tomato's from further off. */
  frond(p, r) {
    p.stem([[0.5, 0], [0.51, 0.5], [0.5, 0.96]], 0.014, 0.005, '#7a9148');
    for (let i = 0; i < 13; i += 1) {
      const y = 0.12 + i * 0.065;
      const l = 0.36 * Math.sin(Math.PI * (0.16 + 0.8 * (1 - i / 13)) ** 0.9) + 0.03;
      for (const s of [-1, 1]) {
        const a = s * r.range(0.95, 1.12);
        const [ex, ey] = [0.5 + Math.sin(a) * l, y + Math.cos(a) * l];
        p.stem([[0.5, y], [ex, ey]], 0.006, 0.003, '#6f8c42');
        const n = Math.max(3, Math.round(l * 26));
        for (let k = 0; k < n; k += 1) {
          const t = (k + 0.7) / n;
          for (const q of [-1, 1]) p.leaf(mix(0.5, ex, t), mix(y, ey, t), a + q * 0.85, 0.055 * (1.1 - t * 0.6), 0.026, { shape: 'lance', rgb: [104, 146, 62], light: r.range(0.8, 1.16), warm: r.range(0, 0.1), veins: 0, r });
        }
      }
    }
  },
  /* What comes up along the foot of a wall. */
  weed(p, r) {
    for (let k = 0; k < 7; k += 1) {
      const a = (k - 3) * 0.2 + r.range(-0.08, 0.08);
      const l = r.range(0.5, 0.92) * (1 - Math.abs(a) * 0.35);
      const at = (t) => [0.5 + (k - 3) * 0.02 + Math.sin(a * (0.6 + t)) * l * t, Math.cos(a) * l * t];
      p.stem([at(0), at(0.5), at(1)], 0.01, 0.005, '#6f8442');
      for (let i = 0; i < 9; i += 1) {
        const t = 0.12 + i * 0.1;
        const side = i % 2 ? 1 : -1;
        p.leaf(...at(t), a + side * r.range(0.7, 1.2), r.range(0.09, 0.15) * (1.15 - t * 0.5), 0.05, { rgb: [92, 126, 52], light: r.range(0.7, 1.14), warm: r.range(0, 0.18), teeth: 0.12, veins: 4, r });
      }
    }
  },
  daisy(p, r) {
    for (let i = 0; i < 26; i += 1) {
      const a = r.range(-0.75, 0.75);
      p.leaf(0.5 + r.range(-0.12, 0.12), 0, a, r.range(0.2, 0.5), 0.022, { shape: 'lance', rgb: [96, 132, 56], light: r.range(0.72, 1.1), veins: 0, r, bend: a * 0.4 });
    }
    for (let i = 0; i < 9; i += 1) {
      const a = r.range(-0.5, 0.5);
      const l = r.range(0.45, 0.88);
      const [x, y] = [0.5 + r.range(-0.08, 0.08) + Math.sin(a) * l, Math.cos(a) * l];
      p.stem([[0.5, 0], [mix(0.5, x, 0.45), y * 0.55], [x, y]], 0.006, 0.005, '#7a9148');
      for (let k = 0; k < 13; k += 1) p.leaf(x, y, (k * TAU) / 13, 0.05, 0.02, { shape: 'broad', rgb: [250, 248, 240], light: r.range(0.92, 1), gloss: 0.03, veins: 0, r });
      p.blob(x, y, 0.016, '#e8b92e');
    }
  },
  /* A handful of turf. Grey, more or less: it is given the colour of the ground
     it stands on (turf.js). */
  grass(p, r) {
    for (let i = 0; i < 46; i += 1) {
      const x = 0.5 + r.range(-0.4, 0.4);
      const a = r.range(-0.38, 0.38) + (x - 0.5) * 0.5;
      p.leaf(x, -0.02, a, r.range(0.36, 0.97) * (1 - Math.abs(x - 0.5) * 0.7), r.range(0.016, 0.027), { shape: 'blade', rgb: [150, 160, 128], light: mix(0.62, 1.2, i / 46) * r.range(0.9, 1.1), warm: r.range(0, 0.16), veins: 0, gloss: 0.3, r, bend: r.range(-0.5, 0.5) });
    }
  },
  /* What has not been cut since the spring. */
  hay(p, r) {
    for (let i = 0; i < 26; i += 1) {
      const x = 0.5 + r.range(-0.22, 0.22);
      p.leaf(x, -0.02, r.range(-0.6, 0.6), r.range(0.3, 0.6), 0.018, { shape: 'blade', rgb: [118, 134, 62], light: r.range(0.7, 1.15), warm: r.range(0, 0.3), veins: 0, r, bend: r.range(-0.6, 0.6) });
    }
    for (let i = 0; i < 13; i += 1) {
      const a = r.range(-0.3, 0.3);
      const l = r.range(0.62, 0.95);
      const x0 = 0.5 + r.range(-0.12, 0.12);
      const at = (t) => [x0 + Math.sin(a * (0.5 + t)) * l * t, Math.cos(a) * l * t];
      p.stem([at(0), at(0.5), at(1)], 0.005, 0.003, '#a89a58');
      for (let k = 0; k < 9; k += 1) p.leaf(...at(0.74 + k * 0.028), a * 1.4 + (k % 2 ? 1 : -1) * 0.45, 0.04, 0.012, { shape: 'lance', rgb: [176, 156, 92], light: r.range(0.8, 1.15), veins: 0, r });
    }
  },
  /* One stalk of it, each leaf going out, over and down. */
  maize(p, r) {
    p.stem([[0.5, 0], [0.5, 0.5], [0.5, 0.92]], 0.034, 0.012, '#7d9346');
    for (let i = 0; i < 10; i += 1) {
      const s = i % 2 ? 1 : -1;
      const l = 0.6 * Math.sin(Math.PI * mix(0.32, 0.86, i / 10)) + 0.06;
      p.leaf(0.5, 0.05 + i * 0.08, s * r.range(0.34, 0.5), l, 0.082, { shape: 'strap', rgb: [98, 136, 56], light: r.range(0.76, 1.12), warm: r.range(0, 0.1), veins: 0, gloss: 0.24, r, bend: s * r.range(0.75, 1.25) });
    }
    for (let i = 0; i < 9; i += 1) p.leaf(0.5, 0.88, r.range(-0.7, 0.7), 0.13, 0.012, { shape: 'lance', rgb: [188, 164, 96], light: r.range(0.85, 1.1), veins: 0, r });
  },
  /* Ripe, a handful of stalks with their heads bowed. */
  wheat(p, r) {
    for (let i = 0; i < 12; i += 1) p.leaf(0.5 + r.range(-0.25, 0.25), -0.02, r.range(-0.5, 0.5), r.range(0.35, 0.6), 0.02, { shape: 'blade', rgb: [186, 158, 84], light: r.range(0.65, 1), veins: 0, r, bend: r.range(-0.7, 0.7) });
    for (let i = 0; i < 17; i += 1) {
      const x0 = 0.5 + r.range(-0.3, 0.3);
      const a = r.range(-0.16, 0.16) + (x0 - 0.5) * 0.4;
      const l = r.range(0.6, 0.76);
      const [x, y] = [x0 + Math.sin(a) * l, Math.cos(a) * l];
      const light = r.range(0.76, 1.14);
      p.stem([[x0, 0], [mix(x0, x, 0.45), y * 0.5], [x, y]], 0.008, 0.006, tint([204, 172, 96], light));
      const b = a + r.range(-0.35, 0.35);
      for (let k = 0; k < 8; k += 1) {
        const [ex, ey] = [x + Math.sin(b) * k * 0.022, y + Math.cos(b) * k * 0.022];
        for (const s of [-1, 1]) {
          p.leaf(ex, ey, b + s * 0.4, 0.045, 0.019, { shape: 'oval', rgb: [216, 178, 92], light: light * r.range(0.86, 1.12), veins: 0, r });
          p.stem([[ex, ey], [ex + Math.sin(b + s * 0.22) * 0.1, ey + Math.cos(b + s * 0.22) * 0.1]], 0.0026, 0.0014, tint([222, 192, 118], light));
        }
      }
    }
  },
  /* One big soft leaf, crimped at the edge. */
  lettuce(p, r) {
    for (const [a, l, light] of [[-0.42, 0.78, 0.76], [0.45, 0.8, 0.82], [0, 0.95, 1.06]]) {
      const lobes = Array.from({ length: 9 }, (_, i) => [(i - 4) * 0.2, 1 - Math.abs(i - 4) * 0.075]);
      p.hand(0.5, 0, a, l, lobes, 0.96, { rgb: [118, 158, 62], light, warm: 0.05, teeth: 0.025, veins: false });
      for (const [t, k] of lobes) p.stem([[0.5, 0.05], [0.5 + Math.sin(a + t) * l * k * 0.5, Math.cos(a + t) * l * k * 0.5], [0.5 + Math.sin(a + t) * l * k * 0.9, Math.cos(a + t) * l * k * 0.9]], 0.012, 0.003, tint([160, 194, 100], light));
      p.stem([[0.5, 0], [0.5 + Math.sin(a) * l * 0.5, Math.cos(a) * l * 0.5], [0.5 + Math.sin(a) * l * 0.85, Math.cos(a) * l * 0.85]], 0.034, 0.008, tint([198, 214, 146], light));
    }
  },
  pink(p, r) { bedding(p, r, [[214, 74, 122], [232, 112, 150], [240, 196, 210]]); },
  gold(p, r) { bedding(p, r, [[236, 150, 40], [242, 186, 52], [222, 96, 40]]); },
  rosered(p, r) { roses(p, r, [[168, 18, 34], [190, 26, 40]]); },
  rosepink(p, r) { roses(p, r, [[224, 104, 138], [236, 142, 166]]); },
  rosewhite(p, r) { roses(p, r, [[244, 236, 222], [248, 226, 214]]); },
  rosegold(p, r) { roses(p, r, [[238, 180, 62], [242, 160, 78]]); },
  /* Nothing drawn on it, for what is a shape and not a picture (crops.js). */
  plain(p) {
    for (const c of [p.colour, p.mask]) { c.fillStyle = '#fff'; c.fillRect(-0.1, -0.1, 1.2, 1.2); }
  },
};

/* A shoot of a rose: its leaves in fives, and at the ends two flowers wide open
   and a bud. A flower is petals within petals, the inner ones darker and
   turned a little further round each time. */
function roses(p, r, colours) {
  const spots = fork(p, r, { sides: 6, reach: 0.34, hex: '#5f7038' });
  for (const s of spots) {
    const a = s.a + s.turn * r.range(0.7, 1.2);
    const l = r.range(0.13, 0.17);
    const at = (t) => [s.x + Math.sin(a) * l * t, s.y + Math.cos(a) * l * t];
    p.stem([at(0), at(1)], 0.006, 0.004, '#6f8442');
    const light = r.range(0.68, 1.12);
    for (const [t, turn] of [[0.5, -1.1], [0.5, 1.1], [0.95, -0.85], [0.95, 0.85], [1, 0]]) p.leaf(...at(t), a + turn, 0.085, 0.052, { rgb: [70, 108, 50], light: light * r.range(0.92, 1.08), warm: r.range(0, 0.08), teeth: 0.05, veins: 3, gloss: 0.22, r });
  }
  const flower = (x, y, k) => {
    const rgb = r.pick(colours);
    const turn = r() * TAU;
    for (let i = 0; i < 5; i += 1) p.leaf(x, y, turn + ((i + 0.5) * TAU) / 5, k * 1.15, 0.03, { shape: 'lance', rgb: [86, 122, 56], veins: 0, r });
    for (const [out, n, light] of [[1, 6, 0.98], [0.76, 5, 0.84], [0.54, 5, 1.02], [0.34, 4, 0.76]]) {
      for (let i = 0; i < n; i += 1) p.leaf(x, y, turn + (i * TAU) / n + out * 4, k * out, k * out * 0.98, { shape: 'round', rgb, light: light * r.range(0.94, 1.06), gloss: 0.05, veins: 0, r });
    }
    p.blob(x, y, k * 0.09, tint(rgb, 0.6));
  };
  flower(0.34 + r.range(-0.03, 0.03), 0.6, 0.106);
  flower(0.63 + r.range(-0.03, 0.03), 0.78, 0.115);
  flower(0.7, 0.44, 0.075);
}

/* What the town plants in its beds: leaves below, and more flowers than one
   would think there was room for. */
function bedding(p, r, colours) {
  for (let i = 0; i < 30; i += 1) p.leaf(0.5 + r.range(-0.2, 0.2), r.range(0, 0.15), r.range(-0.95, 0.95), r.range(0.24, 0.5), 0.085, { rgb: [84, 120, 50], light: r.range(0.68, 1.08), veins: 3, r });
  for (let i = 0; i < 15; i += 1) {
    const a = r.range(-0.8, 0.8);
    const l = r.range(0.42, 0.84);
    const [x, y] = [0.5 + r.range(-0.1, 0.1) + Math.sin(a) * l * 0.8, Math.cos(a) * l + 0.06];
    p.stem([[0.5, 0.05], [mix(0.5, x, 0.5), y * 0.6], [x, y]], 0.008, 0.006, '#6f8442');
    const rgb = r.pick(colours);
    const turn = r() * TAU;
    for (const [k, n, light] of [[0.075, 7, 0.86], [0.05, 6, 1.08]]) for (let q = 0; q < n; q += 1) p.leaf(x, y, turn + (q * TAU) / n + k, k, k * 0.9, { shape: 'round', rgb, light: light * r.range(0.9, 1.08), gloss: 0.1, veins: 0, r });
    p.blob(x, y, 0.012, '#e9c64a');
  }
}

/** The sheet, `size` dots to a sprig, as a texture: drawn the first time it is
    asked for, and the same one after that. */
const drawn = new Map();
export function buildSprigs({ size = 256, lean = 4 } = {}) {
  if (!drawn.has(size)) drawn.set(size, drawSprigs(size, lean));
  return drawn.get(size);
}
function drawSprigs(size, lean) {
  const p = pens(size);
  SPRIGS.forEach((name, i) => p.square(name, () => DRAW[name](p, dice(900 + i))));
  const [w, h] = [size * ACROSS, size * DOWN];
  const a = p.colour.getImageData(0, 0, w, h).data;
  const b = p.mask.getImageData(0, 0, w, h).data;

  /* What is between the leaves is the colour of the nearest of them, more or
     less: taken from the leaves in squares of sixteen, or its edge has a rim. */
  const cell = Math.max(4, size >> 5);
  const [cw, ch] = [w / cell, h / cell];
  const sums = new Float32Array(cw * ch * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * w + x) * 4;
    if (b[i] < 200) continue;
    const c = (Math.floor(y / cell) * cw + Math.floor(x / cell)) * 4;
    sums[c] += a[i]; sums[c + 1] += a[i + 1]; sums[c + 2] += a[i + 2]; sums[c + 3] += 1;
  }
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = (y * w + x) * 4;
    const to = ((h - 1 - y) * w + x) * 4; // a texture is kept from the bottom up
    const m = b[i];
    const c = (Math.floor(y / cell) * cw + Math.floor(x / cell)) * 4;
    const n = sums[c + 3];
    for (let k = 0; k < 3; k += 1) data[to + k] = m > 127 || !n ? a[i + k] : sums[c + k] / n;
    data[to + 3] = m;
  }

  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  Object.assign(texture, {
    colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: lean, name: 'sprigs',
  });
  texture.needsUpdate = true;
  return texture;
}
