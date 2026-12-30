/* wares.js — what is on the stalls of the bazaar, and in the crates outside
 * the shops: one tomato at a time.
 *
 * A stall had three blocks of wood with six coloured lumps on each. This is a
 * market: tomatoes heaped in a crate, each its own shape and its own red, with
 * the green star where it came off the plant; aubergines laid side by side;
 * grapes in bunches; herbs tied with a string; cheeses; sacks of spice with the
 * tops turned down; jars; churchkhela hanging in a row. And it goes with the
 * year: no grapes in April, no strawberries in November.
 *
 * Nothing is made until she is near enough to see it, and then as fine as it
 * needs to be from there: every fruit with its shape, or every fruit as a few
 * faces, or the heap as one lumpy cloth.
 *
 * Only where there is a graphics card. Without one the lumps are still there
 * (khonicentre.js).
 */
import * as THREE from 'three';
import { dice } from './khonihomes.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const known = new Map();
const hue = (hex) => { if (!known.has(hex)) known.set(hex, new THREE.Color(hex).toArray()); return known.get(hex); };
const blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** How near each is wanted, in metres: every curve of it; a few faces; the heap. */
export const WARE_LEVELS = [6.5, 19, 62];

/* -------------------------------------------------------------------- */
/* Drawing                                                               */
/* -------------------------------------------------------------------- */

/** Somewhere to draw to. `fine` is 0, 1 or 2. */
class Heap {
  constructor(fine) { this.fine = fine; this.pos = []; this.nor = []; this.col = []; this.idx = []; }

  /** One thing with a skin all round it: `long` from its middle to its ends and
      `r` thick, standing on `up`, turned by `turn`. shape(t, s) says how thick
      it is there (t round it, s from 0 at the stalk to 1 below), and may say
      how much further along; paint(t, s) what colour. */
  lump(at, { r, long = r, up = [0, 1, 0], turn = 0, sides = 8, rings = 5, shape = null, paint, dull = 0.5, dark = 0.5 }) {
    const k = this.fine === 1 ? 0.58 : 1;
    const n = Math.max(4, Math.round(sides * k)); const m = Math.max(3, Math.round(rings * k));
    const l = Math.hypot(...up); const u = up.map((v) => v / l);
    const a = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let e = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]]; const el = Math.hypot(...e); e = e.map((v) => v / el);
    const f = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
    const base = this.pos.length / 3;
    const put = (t, s) => {
      const phi = s * Math.PI; const wide = Math.sin(phi) * r * (shape ? shape(t, s) : 1); const h = Math.cos(phi) * long;
      const [c, d] = [Math.cos(t + turn) * wide, Math.sin(t + turn) * wide];
      const p = [0, 1, 2].map((i) => u[i] * h + e[i] * c + f[i] * d);
      this.pos.push(at[0] + p[0], at[1] + p[1], at[2] + p[2]);
      const lit = mix(dark, 1, step(-0.9, 0.35, p[1] / Math.max(r, 1e-4))); // the underside of it, in among the others
      const c3 = paint(t, s); this.col.push(c3[0] * lit, c3[1] * lit, c3[2] * lit, dull);
    };
    put(0, 0);
    for (let i = 1; i < m; i += 1) for (let j = 0; j < n; j += 1) put((j / n) * TAU, i / m);
    put(0, 1);
    const at_ = (i, j) => base + 1 + (i - 1) * n + (j % n); const last = base + 1 + (m - 1) * n; const from = this.idx.length;
    for (let j = 0; j < n; j += 1) {
      this.idx.push(base, at_(1, j + 1), at_(1, j), last, at_(m - 1, j), at_(m - 1, j + 1));
      for (let i = 1; i < m - 1; i += 1) this.idx.push(at_(i, j), at_(i, j + 1), at_(i + 1, j), at_(i, j + 1), at_(i + 1, j + 1), at_(i + 1, j));
    }
    this.smooth(base, from);
  }

  /** What way everything drawn since faces, from its own faces. */
  smooth(base, from) {
    const { pos, idx, nor } = this;
    for (let i = nor.length; i < pos.length; i += 1) nor[i] = 0;
    for (let i = from; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      const [x1, y1, z1, x2, y2, z2] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2], pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
      const [x, y, z] = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2];
      for (const q of [a, b, c]) { nor[q] += x; nor[q + 1] += y; nor[q + 2] += z; }
    }
    for (let i = base * 3; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  }

  /** A leaf: a triangle or two, seen from both sides. */
  leaf(a, b, wide, c, dull = 0.7) {
    const d = b.map((v, i) => v - a[i]); const s = [d[2], 0, -d[0]]; const l = Math.hypot(s[0], s[2]) || 1; const w = s.map((v) => (v / l) * wide * 0.5);
    const mid = a.map((v, i) => v + d[i] * 0.45); const base = this.pos.length / 3;
    const n = [-d[1] * d[0], d[0] * d[0] + d[2] * d[2], -d[1] * d[2]]; const nl = Math.hypot(...n) || 1;
    for (const [p, k] of [[a, 0.6], [[mid[0] - w[0], mid[1], mid[2] - w[2]], 0.95], [b, 1.1], [[mid[0] + w[0], mid[1], mid[2] + w[2]], 0.95]]) { this.pos.push(...p); this.nor.push(...n.map((v) => v / nl)); this.col.push(c[0] * k, c[1] * k, c[2] * k, dull); }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2);
  }

  /** Something turned on a lathe: rings of [r, y, colour]. */
  turned(x, y, z, rings, dull, sides = 12) {
    const n = this.fine ? 7 : sides; const base = this.pos.length / 3; const from = this.idx.length;
    for (const [r, h, c] of rings) for (let j = 0; j < n; j += 1) { const t = (j / n) * TAU; this.pos.push(x + Math.cos(t) * r, y + h, z + Math.sin(t) * r); this.col.push(...c, dull); }
    for (let i = 0; i < rings.length - 1; i += 1) for (let j = 0; j < n; j += 1) { const [a, b, c, d] = [base + i * n + j, base + i * n + ((j + 1) % n), base + (i + 1) * n + j, base + (i + 1) * n + ((j + 1) % n)]; this.idx.push(a, c, b, b, c, d); }
    this.smooth(base, from);
  }

  /** The heap as one cloth, for a long way off. */
  cloth(x, y, z, w, d, high, colour, r, dull = 0.7) {
    const n = 7; const base = this.pos.length / 3; const from = this.idx.length;
    for (let i = 0; i <= n; i += 1) for (let j = 0; j <= n; j += 1) {
      const [a, b] = [(i / n) * 2 - 1, (j / n) * 2 - 1]; const c = colour(); const k = r.range(0.65, 1.1);
      this.pos.push(x + (a * w) / 2, y + high * (1 - Math.max(Math.abs(a), Math.abs(b)) ** 2) + r.range(-0.012, 0.012), z + (b * d) / 2); this.col.push(c[0] * k, c[1] * k, c[2] * k, dull);
      if (i < n && j < n) { const q = base + i * (n + 1) + j; this.idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); }
    }
    this.smooth(base, from);
  }

  geometry() {
    const g = new THREE.BufferGeometry(); const n = this.pos.length / 3;
    const nor = new Int8Array(n * 4); const col = new Uint16Array(n * 4);
    for (let i = 0; i < n; i += 1) { for (let k = 0; k < 3; k += 1) nor[i * 4 + k] = Math.round(this.nor[i * 3 + k] * 127); for (let k = 0; k < 4; k += 1) col[i * 4 + k] = Math.round(clamp(this.col[i * 4 + k]) * 65535); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere(); return g;
  }
}

/* -------------------------------------------------------------------- */
/* What there is to sell                                                 */
/* -------------------------------------------------------------------- */

const GREEN = '#4f7a2a';
const star = (h, at, up, r, n, long, c) => { if (h.fine) return; const a0 = r() * TAU; for (let i = 0; i < n; i += 1) { const t = a0 + (i / n) * TAU; h.leaf(at, [at[0] + Math.cos(t) * long + up[0] * 0.004, at[1] + 0.002, at[2] + Math.sin(t) * long + up[2] * 0.004], long * 0.45, c); } };
const tipped = (r, by) => [r.range(-by, by), 1, r.range(-by, by)];
const noisy = (a, b, c) => (t, s) => 1 + 0.07 * Math.sin(t * 2 + a) * Math.sin(s * 5 + b) + 0.06 * Math.sin(t * 3 + c + s * 4);

/* One of each: how far apart they lie, and how one of them is drawn. */
const ONE = {
  tomato: { size: 0.074, tint: ['#a8140c', '#b8240f', '#9c1410', '#b53a14'], draw(h, r, at, c) { const lobe = r() * 6; const up = tipped(r, 0.5); const k = r.range(0.92, 1.08); h.lump(at, { r: 0.0375 * k, long: 0.031 * k, up, dull: 0.2, shape: (t, s) => 1 + 0.035 * Math.cos(t * 5 + lobe) * (1 - s), paint: (t, s) => blend(hue('#b06a1c'), c, step(0.02, 0.28, s)) }); star(h, [at[0] + up[0] * 0.03 * k, at[1] + 0.03 * k, at[2] + up[2] * 0.03 * k], up, r, 5, 0.021, hue(GREEN)); } },
  pink: { size: 0.088, tint: ['#b03a3c', '#b84a44', '#a5303a'], draw(h, r, at, c) { const lobe = r() * 6; const up = tipped(r, 0.4); h.lump(at, { r: 0.045, long: 0.033, up, sides: 12, rings: 4, dull: 0.24, shape: (t, s) => 1 + 0.07 * Math.cos(t * 6 + lobe) * (1 - s * 0.7), paint: (t, s) => blend(hue('#93803a'), c, step(0.05, 0.42, s)) }); star(h, [at[0] + up[0] * 0.028, at[1] + 0.031, at[2] + up[2] * 0.028], up, r, 5, 0.023, hue(GREEN)); } },
  apple: { size: 0.078, tint: ['#9c1b14', '#b0301a', '#a8941f', '#8f1716'], draw(h, r, at, c) { const up = tipped(r, 0.7); const a = r() * 6; const other = hue(r.chance(0.5) ? '#b5a02e' : '#8d1a14'); h.lump(at, { r: 0.039, long: 0.035, up, dull: 0.22, shape: (t, s) => (s < 0.5 ? 1.05 : 0.98), paint: (t, s) => blend(blend(c, other, step(0.2, 0.9, 0.5 + 0.5 * Math.sin(t + a))), hue('#6f6424'), step(0.16, 0.02, s)) }); if (!h.fine) h.leaf([at[0] + up[0] * 0.03, at[1] + 0.031, at[2] + up[2] * 0.03], [at[0] + up[0] * 0.045 + 0.004, at[1] + 0.052, at[2] + up[2] * 0.045], 0.004, hue('#3e2a18')); } },
  mandarin: { size: 0.064, tint: ['#c9560c', '#cf640e', '#c44d0a'], draw(h, r, at, c) { const up = tipped(r, 0.9); h.lump(at, { r: 0.0325, long: 0.027, up, dull: 0.38, paint: (t, s) => blend(hue('#8a7a1a'), c, step(0.0, 0.16, s)) }); if (r.chance(0.16)) for (let i = 0; i < 2; i += 1) { const t = r() * TAU; h.leaf([at[0], at[1] + 0.026, at[2]], [at[0] + Math.cos(t) * 0.055, at[1] + 0.04, at[2] + Math.sin(t) * 0.055], 0.024, hue('#23421a'), 0.35); } } },
  orange: { size: 0.08, tint: ['#cc5f0c', '#d06c12', '#c9560c'], draw(h, r, at, c) { h.lump(at, { r: 0.04, long: 0.039, up: tipped(r, 1), dull: 0.42, paint: (t, s) => (s < 0.06 ? hue('#5a5a1c') : c) }); } },
  persimmon: { size: 0.078, tint: ['#c1430c', '#c94f0e', '#b93c0c'], draw(h, r, at, c) { const up = tipped(r, 0.35); h.lump(at, { r: 0.04, long: 0.029, up, dull: 0.26, shape: (t) => 1 + 0.045 * Math.cos(t * 4), paint: () => c }); star(h, [at[0] + up[0] * 0.027, at[1] + 0.029, at[2] + up[2] * 0.027], up, r, 4, 0.024, hue('#6a6236')); } },
  peach: { size: 0.074, tint: ['#c4612e', '#cc7c34', '#b8452c'], draw(h, r, at, c) { const a = r() * 6; h.lump(at, { r: 0.0375, long: 0.036, up: tipped(r, 0.8), dull: 0.82, shape: (t) => 1 - 0.09 * Math.max(0, Math.cos(t)) ** 10, paint: (t) => blend(c, hue('#8c1f1e'), step(0.35, 0.95, 0.5 + 0.5 * Math.sin(t + a))) }); } },
  plum: { size: 0.04, tint: ['#2c1230', '#3a1636', '#25102c'], draw(h, r, at, c) { h.lump(at, { r: 0.0195, long: 0.024, up: [r.range(-1, 1), 0.5, r.range(-1, 1)], sides: 6, rings: 4, dull: 0.4, paint: () => c }); } },
  cherry: { size: 0.026, tint: ['#6c0a12', '#86101a', '#560810'], deep: 2, draw(h, r, at, c) { h.lump(at, { r: 0.0125, long: 0.0115, sides: 5, rings: 3, dull: 0.12, paint: () => c }); if (r.chance(0.3) && !h.fine) h.leaf([at[0], at[1] + 0.01, at[2]], [at[0] + r.range(-0.03, 0.03), at[1] + 0.03, at[2] + r.range(-0.03, 0.03)], 0.0025, hue('#5d7a2a')); } },
  strawberry: { size: 0.034, tint: ['#a80f12', '#b8181a', '#98100f'], deep: 2, draw(h, r, at, c) { const up = [r.range(-1, 1), 0.6, r.range(-1, 1)]; h.lump(at, { r: 0.0155, long: 0.02, up, sides: 6, rings: 4, dull: 0.35, shape: (t, s) => 1.12 - 0.42 * s, paint: (t, s) => (s < 0.12 ? hue(GREEN) : c) }); } },
  potato: { size: 0.07, tint: ['#8a6a40', '#94744a', '#7e5e38', '#8c6248'], draw(h, r, at, c) { const f = noisy(r() * 6, r() * 6, r() * 6); h.lump(at, { r: 0.031 * r.range(0.85, 1.12), long: 0.043 * r.range(0.8, 1.15), up: [r.range(-1, 1), r.range(-0.25, 0.25), r.range(-1, 1)], dull: 0.9, shape: f, paint: () => c }); } },
  onion: { size: 0.068, tint: ['#935018', '#a0601e', '#8a4a1c', '#7a2430'], draw(h, r, at, c) { h.lump(at, { r: 0.034, long: 0.033, up: tipped(r, 1.2), dull: 0.34, shape: (t, s) => (s < 0.18 ? 0.7 : 1), paint: (t, s) => blend(c, blend(c, hue('#c9a06a'), 0.55), 0.5 + 0.5 * Math.sin(t * 9) * (s < 0.1 ? 0 : 1)) }); } },
  beet: { size: 0.074, tint: ['#421422', '#4c1a26', '#3a1220'], draw(h, r, at, c) { const up = tipped(r, 1.4); h.lump(at, { r: 0.037, long: 0.036, up, dull: 0.85, shape: (t, s) => (s > 0.8 ? 0.7 : 1), paint: (t, s) => (s < 0.1 ? hue('#6a4a30') : c) }); } },
  cabbage: { size: 0.185, tint: ['#7f9a4e', '#8ea65c', '#9aae6a'], draw(h, r, at, c) { const a = r() * 6; h.lump(at, { r: 0.092, long: 0.078, up: tipped(r, 0.5), sides: 18, rings: 10, dull: 0.55, dark: 0.55, shape: (t, s) => 1 + 0.03 * Math.sin(t * 3 + a + s * 7) + 0.014 * Math.abs(Math.sin(t * 9 + s * 3)), paint: (t, s) => blend(c, hue('#c3cc98'), 0.75 * Math.abs(Math.sin(t * 9 + s * 3)) ** 9 + 0.25 * step(0.5, 0.9, s)) }); for (let i = 0; i < 6; i += 1) { const t = a + i * 1.05; h.leaf([at[0] + Math.cos(t) * 0.05, at[1] - 0.05, at[2] + Math.sin(t) * 0.05], [at[0] + Math.cos(t) * 0.115, at[1] + r.range(-0.01, 0.03), at[2] + Math.sin(t) * 0.115], 0.13, hue('#55733a')); } } },
  pumpkin: { size: 0.27, tint: ['#b5601a', '#a8702a', '#7f8a5a'], draw(h, r, at, c) { h.lump(at, { r: 0.135, long: 0.092, up: tipped(r, 0.25), sides: 30, rings: 9, dull: 0.5, shape: (t, s) => (1 - 0.09 * Math.abs(Math.cos(t * 5)) ** 5) * (s < 0.12 ? 0.8 : 1), paint: (t) => blend(c, blend(c, hue('#3e2a14'), 0.5), Math.abs(Math.cos(t * 5)) ** 5) }); h.lump([at[0], at[1] + 0.1, at[2]], { r: 0.013, long: 0.032, up: [0.3, 1, 0.1], sides: 5, rings: 3, dull: 0.9, paint: () => hue('#6b6236') }); } },
  aubergine: { size: [0.074, 0.2], tint: ['#1c0a22', '#241028', '#170a1c'], draw(h, r, at, c, z) { const up = [r.range(-0.08, 0.08), 0.05, z]; h.lump(at, { r: 0.036, long: 0.095, up, sides: 9, rings: 7, dull: 0.1, shape: (t, s) => 0.62 + 0.5 * step(0.1, 0.8, s), paint: () => c }); h.lump([at[0] + up[0] * 0.085, at[1] + 0.004, at[2] + z * 0.085], { r: 0.023, long: 0.019, up, sides: 6, rings: 4, dull: 0.7, paint: () => hue('#54632c') }); } },
  cucumber: { size: [0.041, 0.17], tint: ['#3a6b22', '#447a2a', '#335f1f'], draw(h, r, at, c, z) { const a = r() * 6; h.lump(at, { r: 0.0195, long: 0.083, up: [r.range(-0.12, 0.12), r.range(-0.05, 0.05), z], sides: 8, rings: 7, dull: 0.45, shape: (t, s) => 0.86 + 0.32 * Math.sin(s * Math.PI) ** 0.2 + 0.03 * Math.sin(t * 5 + s * 40 + a), paint: (t, s) => blend(c, hue('#7f9a48'), 0.65 * step(0.6, 1, s) * (0.5 + 0.5 * Math.sin(t * 8))) }); } },
  carrot: { size: [0.036, 0.18], tint: ['#b8500e', '#c05a14', '#ad480e'], draw(h, r, at, c, z) { h.lump(at, { r: 0.0185, long: 0.088, up: [r.range(-0.12, 0.12), r.range(-0.05, 0.05), z], sides: 6, rings: 5, dull: 0.6, shape: (t, s) => 1.45 - 1.15 * s, paint: (t, s) => (s < 0.13 ? hue('#5b6a2c') : c) }); } },
  pepper: { size: [0.066, 0.12], tint: ['#a3130e', '#9c1a10', '#7d8f1f', '#c08a10', '#33591c'], draw(h, r, at, c, z) { const a = r() * 6; h.lump(at, { r: 0.034, long: 0.055, up: [r.range(-0.5, 0.5), r.range(0, 0.4), z], sides: 9, rings: 6, dull: 0.12, shape: (t, s) => (1.12 - 0.42 * s) * (1 + 0.09 * Math.cos(t * 3 + a)), paint: (t, s) => (s < 0.12 ? hue(GREEN) : c) }); } },
  pear: { size: 0.076, tint: ['#8f8c2a', '#9c9434', '#86802a'], draw(h, r, at, c) { const a = r() * 6; h.lump(at, { r: 0.036, long: 0.05, up: [r.range(-1, 1), 0.45, r.range(-1, 1)], dull: 0.4, shape: (t, s) => 0.6 + 0.52 * step(0.2, 0.7, s), paint: (t) => blend(c, hue('#9c4a1c'), 0.6 * step(0.6, 1, Math.sin(t + a))) }); } },
  walnut: { size: 0.037, tint: ['#8a6238', '#7e5830', '#94703f'], deep: 2, draw(h, r, at, c) { h.lump(at, { r: 0.0178, long: 0.02, up: tipped(r, 2), sides: 6, rings: 4, dull: 0.85, shape: (t, s) => 1 + 0.06 * Math.sin(t * 4 + s * 9), paint: (t) => blend(c, hue('#4a3018'), Math.abs(Math.cos(t)) ** 12) }); } },
  grapes: {
    size: [0.125, 0.19], tint: ['#1f0f26', '#7d8a2e', '#2a1430', '#5a1a26'],
    draw(h, r, at, c, z) {
      const n = h.fine ? 18 : 30; const s0 = z > 0 ? 1 : -1; const bead = h.fine ? 0.0155 : 0.0128;
      for (let i = 0; i < n; i += 1) { const s = i / n; const t = i * 2.4 + r() * 0.4; const wide = 0.05 * Math.sin(Math.PI * (0.18 + 0.78 * (1 - s))) * r.range(0.72, 1.05); const y = Math.abs(Math.sin(t)) * wide * 0.85; const k = r.range(0.8, 1.2); h.lump([at[0] + Math.cos(t) * wide, at[1] - 0.012 + y, at[2] + s0 * (s - 0.5) * 0.16], { r: bead, long: bead * 1.15, sides: 6, rings: h.fine ? 5 : 4, dull: 0.32, paint: (q, v) => blend(c, hue('#6b6f86'), 0.16 * (1 - v)).map((m) => m * k) }); }
      h.lump([at[0], at[1] + 0.012, at[2] - s0 * 0.09], { r: 0.0032, long: 0.03, up: [0.2, 0.3, s0], sides: 4, rings: 3, dull: 0.9, paint: () => hue('#5a4a22') });
    },
  },
  herbs: {
    size: [0.095, 0.21], tint: ['#3c7a22', '#4a8a2a', '#3f8232', '#6a5a78'],
    draw(h, r, at, c, z) {
      const s0 = z > 0 ? 1 : -1; const n = h.fine ? 16 : 52;
      for (let i = 0; i < (h.fine ? 5 : 14); i += 1) { const [a, b] = [r.range(-0.016, 0.016), r.range(-0.006, 0.02)]; h.leaf([at[0] + a, at[1] + b, at[2] - s0 * 0.1], [at[0] + a * 2.4, at[1] + b * 1.6, at[2] + s0 * 0.02], h.fine ? 0.012 : 0.0055, hue('#5f8a3a')); }
      for (let i = 0; i < n; i += 1) { const f = r.range(-0.02, 0.11); const wide = 0.022 + 0.034 * step(-0.03, 0.08, f); const t = r() * Math.PI; const p = [at[0] + Math.cos(t) * wide * r.range(0.5, 1.1), at[1] + Math.sin(t) * wide * 0.8 * r.range(0.6, 1.1) - 0.008, at[2] + s0 * f]; const l = (h.fine ? 0.042 : 0.026) * r.range(0.8, 1.3); const q = r() * TAU; h.leaf(p, [p[0] + Math.cos(q) * l, p[1] + r.range(0, 0.6) * l, p[2] + Math.sin(q) * l], l * 0.8, c.map((v) => v * r.range(0.7, 1.35))); }
      if (!h.fine) h.lump([at[0], at[1] + 0.006, at[2] - s0 * 0.045], { r: 0.0205, long: 0.006, up: [0, 0, 1], sides: 9, rings: 4, dull: 0.8, paint: () => hue('#b8b29a') });
    },
  },
  radish: { size: [0.1, 0.2], tint: ['#a01838', '#b02040'], draw(h, r, at, c, z) { const s0 = z > 0 ? 1 : -1; for (let i = 0; i < 6; i += 1) h.lump([at[0] + r.range(-0.034, 0.034), at[1] + r.range(-0.008, 0.02), at[2] - s0 * r.range(0.045, 0.08)], { r: 0.0145, long: 0.016, up: [0, 0.2, s0], sides: 7, rings: 5, dull: 0.3, paint: (t, s) => blend(c, hue('#d8c8c0'), step(0.7, 1, s)) }); for (let i = 0; i < (h.fine ? 8 : 18); i += 1) { const a = r.range(-0.03, 0.03); h.leaf([at[0] + a * 0.5, at[1] + 0.01, at[2] - s0 * 0.035], [at[0] + a * 2.4, at[1] + r.range(0.0, 0.05), at[2] + s0 * r.range(0.05, 0.12)], 0.034, hue('#3f6a20').map((v) => v * r.range(0.75, 1.3))); } } },
  bottled: null, sacks: null, cheeses: null, eggs: { size: 0.05, tint: ['#c08a5e', '#cfa27c', '#d9c4a6'], deep: 1, draw(h, r, at, c) { h.lump(at, { r: 0.0215, long: 0.028, up: tipped(r, 0.4), sides: 7, rings: 5, dull: 0.6, shape: (t, s) => 0.9 + 0.2 * s, paint: () => c }); } },
};

/* A crate full, or a table's third of something that does not go in crates.
   x, z is the middle of it and y the top of the table. */
function crate(h, r, kind, x, y, z, w = 0.62, d = 0.64) {
  if (kind === 'sacks') return sacks(h, r, x, y, z);
  if (kind === 'cheeses') return cheeses(h, r, x, y, z);
  if (kind === 'bottled') return jars(h, r, x, y, z);
  if (kind === 'honey') return jars(h, r, x, y, z, HONEY);
  const one = ONE[kind]; const [a, b] = Array.isArray(one.size) ? one.size : [one.size, one.size]; const rim = y + 0.13; const floor = y + 0.03;
  const tints = one.tint.map(hue); const sort = r.pick(tints); const mixed = kind === 'pepper' || kind === 'apple' || kind === 'grapes' ? 0.12 : 0.75;
  const colour = () => (r.chance(mixed) ? r.pick(tints) : sort).map((v) => v * r.range(0.84, 1.14));
  const thick = Array.isArray(one.size) ? a * 0.82 : a * 0.8; const slope = 1.55;
  if (h.fine === 2) { h.cloth(x, rim - 0.035, z, w, d, 0.13, colour, r); return undefined; }
  const half = (k) => { const up = Math.max(0, floor + a / 2 + k * thick - rim) * slope; return [w / 2 - a / 2 - up, d / 2 - b / 2 - up]; };
  // What is right down inside is under a cloth of its own colour, if there would be a great many of them.
  let first = 0; while (floor + a / 2 + first * thick < rim - a * 0.9) first += 1;
  if (one.deep) { const lift = 0.13; const dark = () => sort.map((v) => v * 0.35); h.cloth(x, rim - 0.04, z, w, d, lift, dark, { range: (a, b) => (a + b) / 2 }); const gap = a * 0.98; for (let i = -w / 2 + a / 2; i < w / 2; i += gap) for (let j = -d / 2 + a / 2; j < d / 2; j += gap) { const e = Math.max(Math.abs(i / w), Math.abs(j / d)) * 2; one.draw(h, r, [x + i + r.range(-0.42, 0.42) * a, rim - 0.04 + lift * (1 - e * e) + a * r.range(0.05, 0.5), z + j + r.range(-0.42, 0.42) * a], colour(), 1); } return undefined; }
  for (let k = first; k < 12; k += 1) {
    const [hx, hz] = half(k); if (hx < a * 0.3 || hz < 0 || k * thick > 0.3) break;
    const [ix, iz] = half(k + 1); const covered = hx > a && ix > a * 0.3 && iz >= 0;
    const nx = Math.max(1, Math.floor((hx * 2) / (a * 1.01)) + 1); const nz = Math.max(1, Math.floor((hz * 2) / (b * 1.01)) + 1);
    for (let i = 0; i < nx; i += 1) for (let j = 0; j < nz; j += 1) {
      const px = nx > 1 ? -hx + ((i + (j % 2 && !Array.isArray(one.size) ? 0.5 : 0)) * 2 * hx) / (nx - (Array.isArray(one.size) ? 1 : 0.5)) : 0; const pz = nz > 1 ? -hz + (j * 2 * hz) / (nz - 1) : 0;
      if (covered && Math.abs(px) < ix - a * 0.95 && Math.abs(pz) < iz - b * 0.8) continue; // under the others
      one.draw(h, r, [x + px + r.range(-0.07, 0.07) * a, floor + a / 2 + k * thick + r.range(-0.08, 0.08) * a, z + pz + r.range(-0.05, 0.05) * b], colour(), r.chance(0.5) ? 1 : -1);
    }
  }
  return undefined;
}

const SPICE = ['#7d6a1c', '#8e2410', '#b5760e', '#3f1812', '#c2962e', '#c9c2b0', '#5c3a1c', '#6a7a34', '#a08a5e'];
function sacks(h, r, x, y, z) {
  for (const [a, b] of [[-0.17, 0.17], [0.17, 0.17], [-0.17, -0.17], [0.17, -0.17]]) {
    const c = hue(r.pick(SPICE)); const jute = hue('#a48a62'); const deep = jute.map((v) => v * 0.55);
    if (h.fine === 2) { h.turned(x + a, y, z + b, [[0.14, 0, deep], [0.15, 0.14, jute], [0.1, 0.16, c], [0, 0.22, c]], 0.95); continue; }
    h.turned(x + a, y, z + b, [[0.135, 0, deep], [0.155, 0.045, jute], [0.15, 0.1, jute], [0.142, 0.125, deep], [0.16, 0.12, jute], [0.163, 0.15, jute], [0.148, 0.165, jute], [0.136, 0.15, deep]], 0.95, 16);
    h.turned(x + a, y, z + b, [[0.139, 0.146, c.map((v) => v * 0.6)], [0.11, 0.17, c], [0.06, 0.205, c], [0.02, 0.225, c], [0, 0.228, c]], 1, 16);
  }
}
function cheeses(h, r, x, y, z) {
  const cloth = hue('#c9c6ba'); h.turned(x, y, z, [[0.33, 0.002, cloth], [0.33, 0.006, cloth], [0, 0.006, cloth]], 0.9, 4);
  for (const [a, b, n] of [[-0.17, -0.16, 4], [0.16, -0.17, 3], [-0.15, 0.17, 2], [0.17, 0.15, 3]]) for (let i = 0; i < n; i += 1) {
    const c = hue(r.pick(['#d8cfae', '#d2c69c', '#c9a25e', '#ddd6bc'])); const e = c.map((v) => v * 0.72); const k = r.range(0.98, 1.06); const t = 0.045; const y0 = y + 0.006 + i * (t + 0.001);
    h.turned(x + a + r.range(-0.012, 0.012), y0, z + b + r.range(-0.012, 0.012), [[0.108 * k, 0, e], [0.124 * k, 0.012, c], [0.124 * k, t - 0.012, c], [0.108 * k, t, c], [0.05, t - 0.004, c], [0, t - 0.005, c]], 0.45, 20);
  }
}
const BOTTLED = ['#b8740e', '#8a0f0a', '#5a7a1c', '#a86014', '#6a1424', '#c78a1c'];
const HONEY = ['#c98a12', '#c98a12', '#9a5608', '#d9a83a', '#7a3c06', '#c98a12']; // acacia, chestnut, and what they could find
function jars(h, r, x, y, z, of = BOTTLED) {
  for (let j = 0; j < 3; j += 1) for (let i = 0; i < 4; i += 1) {
    const c = hue(of[Math.floor(i / 2 + j * 1.7) % of.length]).map((v) => v * r.range(0.85, 1.1)); const lid = hue(r.pick(['#a02a1c', '#b8a050', '#c4c4c0', '#2c5a38'])); const [px, pz, up] = [x - 0.225 + i * 0.15, z - 0.2 + j * 0.17, (2 - j) * 0.06];
    if (up) h.turned(px, y, pz, [[0.075, 0, hue('#6b4c2c')], [0.075, up, hue('#6b4c2c')], [0, up, hue('#6b4c2c')]], 0.9, 4);
    h.turned(px, y + up, pz, [[0.046, 0, c.map((v) => v * 0.5)], [0.052, 0.012, c], [0.052, 0.115, c.map((v) => v * 1.15)], [0.043, 0.132, c.map((v) => v * 0.8)]], 0.06, 14);
    h.turned(px, y + up, pz, [[0.045, 0.128, lid], [0.045, 0.15, lid], [0.041, 0.154, lid], [0, 0.154, lid]], 0.3, 14);
  }
}
/* Walnuts on a string, dipped in grape juice until they are a candle: hung in a
   row to dry. From (x, y, z0) to z1. */
function churchkhela(h, r, x, y, z0, z1) {
  const n = 11; h.lump([x, y, (z0 + z1) / 2], { r: 0.012, long: Math.abs(z1 - z0) / 2 + 0.06, up: [0, 0, 1], sides: 5, rings: 4, dull: 0.8, shape: () => 1.4, paint: () => hue('#6b4a2c') });
  for (let i = 0; i < n; i += 1) {
    const z = mix(z0, z1, (i + 0.5) / n); const c = hue(r.pick(['#3a1210', '#4a1a12', '#7a3e12', '#2a1016', '#8e561c'])); const long = r.range(0.115, 0.14); const drop = r.range(0.05, 0.075); const a = r() * 6;
    if (h.fine < 2) h.lump([x, y - drop / 2 - 0.01, z], { r: 0.0024, long: drop / 2 + 0.02, sides: 4, rings: 3, dull: 0.9, paint: () => hue('#b8ac90') });
    h.lump([x + r.range(-0.006, 0.006), y - drop - long, z], { r: 0.0165, long, up: [r.range(-0.04, 0.04), 1, r.range(-0.04, 0.04)], sides: h.fine === 2 ? 4 : 8, rings: h.fine === 2 ? 3 : 18, dull: 0.28, dark: 0.9, shape: (t, s) => (0.95 + 0.25 * Math.sin(Math.PI * Math.min(1, s * 1.15)) ** 0.3) * (1 + 0.15 * Math.sin(s * 34 + a)) * (1 + 0.05 * Math.sin(t * 3 + s * 21)), paint: () => c });
  }
}
/* Flowers in a bucket, for outside the shop that sells them. */
function bucket(h, r, x, y, z) {
  const tin = hue(r.pick(['#7c8a8c', '#2f5f6b', '#8a2f2a', '#5d6a3c'])); h.turned(x, y, z, [[0.095, 0, tin.map((v) => v * 0.5)], [0.125, 0.24, tin], [0.131, 0.25, tin], [0.12, 0.245, tin.map((v) => v * 0.4)], [0, 0.22, tin.map((v) => v * 0.12)]], 0.35, 14);
  const bloom = hue(r.pick(['#a80f1c', '#c9b8a0', '#b8486a', '#c98a10', '#7a3a8a', '#c4c0b4'])); const n = h.fine === 2 ? 10 : 17;
  for (let i = 0; i < n; i += 1) {
    const t = i * 2.4; const d = 0.035 + 0.115 * Math.sqrt(i / n); const p = [x + Math.cos(t) * d, y + 0.52 - d * d * 5 + r.range(-0.02, 0.03), z + Math.sin(t) * d];
    h.leaf([x + Math.cos(t) * d * 0.3, y + 0.22, z + Math.sin(t) * d * 0.3], p, 0.012, hue('#3a5a1e'));
    if (h.fine < 2) for (let k = 0; k < 3; k += 1) { const q = t + k * 2.1; const m = r.range(0.4, 0.8); const b = [mix(x, p[0], m), mix(y + 0.22, p[1], m), mix(z, p[2], m)]; h.leaf(b, [b[0] + Math.cos(q) * 0.06, b[1] + 0.03, b[2] + Math.sin(q) * 0.06], 0.03, hue('#2c4a18').map((v) => v * r.range(0.8, 1.3))); }
    const c = bloom.map((v) => v * r.range(0.8, 1.2)); h.lump(p, { r: 0.029, long: 0.02, up: [Math.cos(t) * d * 4, 1, Math.sin(t) * d * 4], sides: 11, rings: 5, dull: 0.8, dark: 0.6, shape: (q, s) => 1 + 0.16 * Math.cos(q * 5 + s * 5), paint: (q, s) => blend(c.map((v) => v * 0.45), c, step(0.0, 0.42, s)) });
  }
}

/* What is in season, by the sort of stall: spring, summer, autumn, winter. */
const TIMES = ['spring', 'summer', 'autumn', 'winter'];
const STOCK = {
  roots: [['potato', 'onion', 'radish'], ['potato', 'onion', 'carrot'], ['potato', 'onion', 'beet'], ['potato', 'onion', 'cabbage']],
  salad: [['herbs', 'radish', 'cucumber'], ['tomato', 'cucumber', 'herbs'], ['pink', 'pepper', 'herbs'], ['cabbage', 'carrot', 'beet']],
  garden: [['cabbage', 'herbs', 'eggs'], ['aubergine', 'pink', 'pepper'], ['aubergine', 'pumpkin', 'tomato'], ['pumpkin', 'potato', 'eggs']],
  fruit: [['orange', 'apple', 'strawberry'], ['peach', 'cherry', 'plum'], ['grapes', 'apple', 'pear'], ['mandarin', 'persimmon', 'orange']],
  orchard: [['apple', 'walnut', 'strawberry'], ['plum', 'peach', 'pear'], ['persimmon', 'grapes', 'walnut'], ['mandarin', 'apple', 'walnut']],
  sweet: [['walnut', 'bottled', 'eggs'], ['walnut', 'bottled', 'eggs'], ['walnut', 'bottled', 'grapes'], ['walnut', 'bottled', 'persimmon']],
  spice: [['sacks', 'sacks', 'bottled'], ['sacks', 'sacks', 'bottled'], ['sacks', 'sacks', 'bottled'], ['sacks', 'sacks', 'bottled']],
  honey: TIMES.map(() => ['honey', 'honey', 'honey']),
  dairy: [['cheeses', 'cheeses', 'eggs'], ['cheeses', 'cheeses', 'eggs'], ['cheeses', 'cheeses', 'eggs'], ['cheeses', 'cheeses', 'eggs']],
};
const ROUND = ['salad', 'fruit', 'roots', 'garden', 'sweet', 'orchard', 'spice', 'salad', 'dairy', 'fruit'];

/* -------------------------------------------------------------------- */
/* Out on the tables                                                     */
/* -------------------------------------------------------------------- */

/** Everything there is out for sale. `at(pen, what)` says where a stall or a
    row of crates is; `sort(camera, season)` makes what can be seen from there. */
export function buildWares() {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'wares', roughness: 1, metalness: 0 });
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSkin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vSkin;
        float skinAt( vec3 p ) { vec3 i = floor( p ); vec3 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); vec4 a = vec4( 0.0, 1.0, 0.0, 1.0 ) + dot( i, vec3( 1.0, 57.0, 113.0 ) ); a.zw += 57.0;
          vec4 lo = fract( sin( a ) * 43758.5453 ); vec4 hi = fract( sin( a + 113.0 ) * 43758.5453 ); vec4 m = mix( lo, hi, f.z ); vec2 n = mix( m.xy, m.zw, f.y ); return mix( n.x, n.y, f.x ); }`)
      // Freckles, a bruise here and there, dust on some.
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float near = 1.0 - smoothstep( 0.0006, 0.003, length( fwidth( vSkin ) ) ); float f = skinAt( vSkin * 420.0 ); float b = skinAt( vSkin * 62.0 );
          diffuseColor.rgb *= 1.0 + near * 0.3 * ( f - 0.5 ) + 0.34 * ( b - 0.5 ); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( vColor.a + 0.18 * ( skinAt( vSkin * 62.0 ) - 0.4 ), 0.05, 1.0 );');
    // Each has the others round it, and not the sky, in the edges of it.
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tmaterial.specularF90 = 0.22;');
    // What light there is under an awning has been thrown back at it off the
    // cloth, the table and the pavement, more than the sky alone would give.
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\treflectedLight.indirectDiffuse *= 1.9;');
  };
  const places = []; const group = new THREE.Group(); group.name = 'wares';
  let season = null;
  const api = {
    group, places, paint,
    /** Something out for sale: a 'stall', or 'crates' or 'flowers' on the pavement. */
    at(pen, what, more = {}) {
      const [x, z] = pen.world(0, 0); const id = places.length; const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint);
      mesh.position.set(x, 0, z); mesh.rotation.y = Math.atan2(pen.s, pen.c); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.receiveShadow = true; mesh.name = `wares-${what}-${id}`;
      const sort = more.sort ?? (what === 'stall' ? ROUND[id % ROUND.length] : what); group.add(mesh); places.push({ x, z, what, sort, more, mesh, level: -1, made: [null, null, null] });
      return sort;
    },
    sort(camera, now) {
      if (now !== season) { season = now; for (const p of places) { p.made.forEach((g) => g?.dispose()); p.made = [null, null, null]; p.level = -1; } }
      let left = 2; // no more than two heaps made in one picture
      const { x, z } = camera.position;
      for (const p of [...places].sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2)) {
        const d = Math.hypot(p.x - x, camera.position.y - 1, p.z - z); let level = WARE_LEVELS.findIndex((far) => d < far * (camera.userData.finer ?? 1));
        if (level >= 0 && !p.made[level]) { if (left > 0 || level === 2) { p.made[level] = heapOf(p, level, season); left -= level < 2 ? 1 : 0; } else level = p.made.findIndex(Boolean); }
        p.level = level; p.mesh.visible = level >= 0; if (level < 0) continue;
        p.mesh.geometry = p.made[level]; p.mesh.castShadow = d < 10; // from further off it is the crate one sees the shade of
      }
    },
    state: () => places.map((p) => ({ x: p.x, z: p.z, what: p.what, sort: p.sort, level: p.level, triangles: p.level < 0 ? 0 : p.mesh.geometry.index.count / 3, stock: stockOf(p, season) })),
  };
  return api;
}

function stockOf(p, season) {
  const i = Math.max(0, TIMES.indexOf(season));
  if (STOCK[p.sort]) return STOCK[p.sort][i];
  return p.sort === 'flowers' ? ['bucket'] : STOCK[['salad', 'fruit', 'orchard'][Math.abs(Math.round(p.x)) % 3]][i];
}

function heapOf(p, level, season) {
  const h = new Heap(level); const r = dice(Math.round(Math.abs(p.x) * 31 + Math.abs(p.z) * 17) + 5 + TIMES.indexOf(season) * 101); const stock = stockOf(p, season);
  if (p.what === 'stall') {
    stock.forEach((kind, i) => crate(h, r, kind, -0.78 + i * 0.78, 0.8, 0.05));
    if (p.sort === 'sweet') churchkhela(h, r, 1.27, 1.86, -0.62, 0.52);
  } else for (const [i, x] of p.more.at.entries()) {
    if (p.what === 'flowers') { bucket(h, r, x - 0.14, 0, p.more.z); bucket(h, r, x + 0.15, 0, p.more.z + 0.02); } else crate(h, r, stock[i % stock.length], x, 0.3, p.more.z, 0.5, 0.36);
  }
  return h.geometry();
}

/** The crate itself: slats with gaps between, on four posts. y is the top of what it stands on. */
export function slatted(pen, x, y, z, w, d, h, hex = '#c6a270') {
  pen.box(x, y + 0.005, z, w - 0.02, 0.015, d - 0.02, hex, 'B');
  for (let k = 0; k < 2; k += 1) {
    const y0 = y + 0.005 + k * (h * 0.54); const t = h * 0.42;
    for (const s of [-1, 1]) { pen.tone(0.94 + 0.07 * ((k * 3 + s + 5) % 3)).box(x, y0, z + s * (d / 2 - 0.006), w, t, 0.012, hex).box(x + s * (w / 2 - 0.006), y0, z, 0.012, t, d - 0.024, hex); }
  }
  pen.tone(0.9);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pen.box(x + a * (w / 2 - 0.026), y, z + b * (d / 2 - 0.026), 0.028, h, 0.028, hex, 'B');
  pen.tone(1);
}
