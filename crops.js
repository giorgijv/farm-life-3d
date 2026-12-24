/* crops.js — what grows in the beds, drawn here rather than loaded.
 *
 * A plot is a length of a long raised bed, so what stands in it is a length of
 * a row: five stalks of maize, three tomatoes on their stakes, a net with
 * cucumbers on it. The kits this game loads from have one of each thing, as if
 * for a tile, and no tomatoes, cucumbers, aubergines or greens at all.
 *
 * Every crop is one shape while it is growing and another when it is ripe, and
 * before that all of them are the same sprout and then the same seedling: in
 * the first week that is how it is. What tells ripe from not is what is on the
 * plant, and in its own colour.
 *
 * Each is one geometry, drawn once for however many plots it is in (see
 * syncPlots in scene.js). Leaves are single triangles seen from both sides, or,
 * on a machine with a graphics card, sprigs (sprigs.js): then `card` hangs
 * those where the leaves would have been, and `leaf` and `blade` draw nothing.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { sprigAt } from './sprigs.js';
import { dice } from './khonihomes.js';

/** A plot, along the bed and across it. */
export const PLOT_LONG = 1.42;
export const PLOT_WIDE = 1;

const TAU = Math.PI * 2;

/* What stakes are: cleft hazel, gone grey. */
const POLE = () => (cards ? '#85735a' : '#ab9170');
let cards = null; // where there are sprigs, those of the crop being drawn

/** A sprig with its foot at a place, `tall` by `wide`, going out towards `a`
    by `out` for every `up`. */
function card(name, x, y, z, a, out, up, tall, wide, tone = [1, 1, 1]) {
  const l = Math.hypot(out, up) || 1;
  const d = [(Math.sin(a) * out) / l, up / l, (Math.cos(a) * out) / l];
  cards.push({ name, at: [x, y, z], d, side: [Math.cos(a), 0, -Math.sin(a)], tall, wide, tone });
}
/** So many of them round a point. */
function clump(name, r, x, y, z, n, out, tall, wide, tone) {
  const a = r() * TAU;
  for (let i = 0; i < n; i += 1) {
    const light = r.range(0.86, 1.12);
    card(name, x, y, z, a + (i / n) * TAU + r.range(-0.2, 0.2), r.range(...out), 1, tall * r.range(0.88, 1.1), wide * r.range(0.9, 1.1), (tone ?? [1, 1, 1]).map((v) => v * light));
  }
}

/** One leaf, from the stem out: `up` is how it leaves, `sag` how far its tip
    has come down again. */
function leaf(...what) { if (!cards) petal(...what); }
function petal(pen, x, y, z, a, long, wide, up, sag, hex) {
  const [c, s] = [Math.sin(a), Math.cos(a)];
  const at = (d, h, w) => [x + c * d + s * w, y + h, z + s * d - c * w];
  const mid = at(long * 0.45, long * up, 0);
  const [l, r] = [at(long * 0.45, long * up - wide * 0.12, wide / 2), at(long * 0.45, long * up - wide * 0.12, -wide / 2)];
  const tip = at(long, long * (up - sag), 0);
  const foot = [x, y, z];
  pen.tri(foot, l, mid, hex).tri(foot, mid, r, hex);
  const was = pen.shade;
  pen.tone(was * 0.93).tri(l, tip, mid, hex).tri(mid, tip, r, hex).tone(was);
}

/** A simple one: a single blade. */
function blade(...what) { if (!cards) spike(...what); }
function spike(pen, x, y, z, a, long, wide, lean, hex) {
  const [c, s] = [Math.sin(a), Math.cos(a)];
  pen.tri([x + s * wide, y, z - c * wide], [x - s * wide, y, z + c * wide], [x + c * long * lean, y + long, z + s * long * lean], hex);
}

/** Something round and small: a tomato, a bud. */
function bead(pen, x, y, z, r, hex, tall = 1) {
  if (cards) { pen.globe(x, y, z, r, r * tall, r, hex, { sides: 9, rings: 6 }); return; }
  const p = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]].map(([u, v, w]) => [x + u, y + v, z + w]);
  const [top, foot] = [[x, y + r * tall, z], [x, y - r * tall, z]];
  for (let i = 0; i < 4; i += 1) {
    const [a, b] = [p[i], p[(i + 1) % 4]];
    pen.tri(b, a, top, hex);
    pen.tone(0.82).tri(a, b, foot, hex).tone(1);
  }
}

/** A stem from here to there. */
function stem(pen, x0, y0, z0, x1, y1, z1, t, hex) {
  pen.tri([x0 - t, y0, z0], [x0 + t, y0, z0], [x1, y1, z1], hex);
  pen.tri([x0, y0, z0 - t], [x0, y0, z0 + t], [x1, y1, z1], hex);
}

/** Where `n` plants of a plot stand: in `rows` rows along the bed. */
function* places(n, rows, r, loose = 0.04, half = 0.6, wide = 0.26) {
  for (let i = 0; i < n; i += 1) {
    const row = i % rows;
    const k = Math.floor(i / rows);
    const per = Math.ceil(n / rows);
    const x = -half + ((k + 0.5 + (row % 2 ? 0.25 : -0.25) * (rows > 1 ? 1 : 0)) / per) * half * 2;
    const z = rows > 1 ? -wide + (row / (rows - 1)) * wide * 2 : 0;
    yield [x + r.range(-loose, loose), z + r.range(-loose, loose), i];
  }
}

/* -------------------------------------------------------------------- */
/* The first two weeks, when everything looks the same                    */
/* -------------------------------------------------------------------- */

function sprout(pen, r) {
  for (const [x, z] of places(10, 2, r)) {
    const a = r() * TAU;
    for (const s of [0, Math.PI]) petal(pen, x, 0.02, z, a + s, 0.11, 0.07, 0.75, 0.3, r.pick(['#8dc152', '#9bcb5c']));
  }
}

function seedling(pen, r) {
  for (const [x, z] of places(8, 2, r)) {
    const a = r() * TAU;
    if (cards) { clump('weed', r, x, 0, z, 3, [0, 0.35], 0.26, 0.24, [1.25, 1.25, 1]); continue; }
    stem(pen, x, 0, z, x, 0.2, z, 0.014, '#8dbb58');
    for (let k = 0; k < 4; k += 1) leaf(pen, x, 0.06 + k * 0.045, z, a + k * 1.7, 0.2, 0.09, 0.7, 0.35, r.pick(['#79b046', '#87bc50', '#6ba23f']));
  }
}

/* -------------------------------------------------------------------- */
/* Each by itself                                                        */
/* -------------------------------------------------------------------- */

const GREENS = ['#5f9a3e', '#6daa47', '#548b38', '#7cb552'];

const PLANT = {
  /* Maize: what bread is made of here, and what the cow gets. */
  corn(pen, r, ripe) {
    const h = ripe ? 1.42 : 0.78;
    for (const [x, z] of places(6, 2, r, 0.03, 0.62, 0.22)) {
      const k = h * r.range(0.9, 1.04);
      const a = r() * TAU;
      if (cards) for (let i = 0; i < 3; i += 1) card('maize', x, 0, z, a + (i * Math.PI) / 3, 0.02, 1, k * 1.05, k * 0.82, (ripe ? [1.12, 1.02, 0.86] : [1.05, 1.12, 0.95]).map((v) => v * r.range(0.86, 1.08)));
      pen.drum(x, 0, z, 0.03, 0.016, k * 0.93, ripe ? '#9aa653' : '#86b04b', 3, false);
      for (let i = 0; i < 6; i += 1) {
        const y = k * (0.14 + i * 0.13);
        pen.tone(r.range(0.92, 1.08));
        leaf(pen, x, y, z, a + i * 2.6, k * r.range(0.3, 0.4), 0.115, 0.55, 0.62, ripe && i < 2 ? '#b6a45a' : r.pick(GREENS));
      }
      pen.tone(1);
      if (!ripe) continue;
      // A cob, with its husk half open, and the tassel.
      const b = a + 1.1;
      const [cx, cz] = [x + Math.sin(b) * 0.055, z + Math.cos(b) * 0.055];
      pen.drum(cx, k * 0.44, cz, 0.05, 0.028, 0.25, '#f2c23c', 5, true);
      petal(pen, cx, k * 0.42, cz, b + 0.8, 0.24, 0.09, 0.95, 0.25, '#b9c66e');
      petal(pen, cx, k * 0.42, cz, b - 0.8, 0.24, 0.09, 0.95, 0.25, '#a9ba60');
      for (let i = 0; i < 4; i += 1) blade(pen, x, k * 0.9, z, a + i * 1.6, 0.2, 0.014, 0.5, '#d8b86a');
    }
  },

  wheat(pen, r, ripe) {
    const h = ripe ? 0.62 : 0.4;
    if (cards) {
      for (const [x, z] of places(40, 5, r, 0.05, 0.64, 0.38)) {
        const light = r.range(0.86, 1.12);
        card(ripe ? 'wheat' : 'grass', x, 0, z, r() * TAU, r.range(0, 0.12), 1, (ripe ? 0.82 : 0.44) * r.range(0.9, 1.08), ripe ? 0.4 : 0.34, (ripe ? [1, 1, 1] : [0.62, 0.86, 0.42]).map((v) => v * light));
      }
      return;
    }
    for (const [x, z, i] of places(45, 5, r, 0.05, 0.64, 0.38)) {
      const a = r() * TAU;
      const k = h * r.range(0.86, 1.1);
      const lean = r.range(0.05, 0.2);
      const straw = ripe ? r.pick(['#d9b356', '#e2c069', '#cda548']) : r.pick(['#7fb04a', '#8cba54']);
      blade(pen, x, 0, z, a, k, 0.014, lean, straw);
      if (i % 3 === 0) blade(pen, x, 0, z, a + 2, k * 0.6, 0.022, 0.45, straw);
      if (!ripe) continue;
      const [tx, tz] = [x + Math.sin(a) * k * lean, z + Math.cos(a) * k * lean];
      const e = 0.15;
      for (const t of [0, 1.57]) {
        const [c, s] = [Math.sin(a + t) * 0.026, Math.cos(a + t) * 0.026];
        pen.tri([tx, k - 0.05, tz], [tx + c, k + e * 0.35, tz + s], [tx, k + e, tz], '#e9c867');
        pen.tri([tx, k - 0.05, tz], [tx, k + e, tz], [tx - c, k + e * 0.35, tz - s], '#d9b04c');
      }
    }
  },

  carrot(pen, r, ripe) {
    for (const [x, z] of places(10, 2, r, 0.03, 0.62, 0.24)) {
      const a = r() * TAU;
      const h = ripe ? 0.34 : 0.24;
      if (cards) clump('frond', r, x, ripe ? 0.05 : 0, z, 5, [0.2, 0.75], h * 1.1, h * 0.8);
      // Feathers, and when it is ready its shoulders out of the ground.
      for (let i = 0; i < 6; i += 1) blade(pen, x, ripe ? 0.06 : 0, z, a + i * 1.05, h * r.range(0.8, 1.1), 0.028, 0.55, r.pick(['#5d9a3f', '#6fae48', '#4f8a36']));
      if (ripe && cards) pen.globe(x, 0.01, z, 0.055, 0.055, 0.055, '#e2741f', { sides: 9, rings: 6 });
      else if (ripe) pen.drum(x, -0.02, z, 0.062, 0.03, 0.1, '#ef7f24', 6, true);
    }
  },

  pumpkin(pen, r, ripe) {
    if (cards) for (let i = 0; i < 22; i += 1) card('vine', r.range(-0.62, 0.62), r.range(0.08, 0.2), r.range(-0.36, 0.36), r() * TAU, 1, r.range(-0.05, 0.55), r.range(0.42, 0.6), r.range(0.44, 0.56), [0.72, 0.86, 0.72].map((v) => v * r.range(0.86, 1.14)));
    for (let i = 0; !cards && i < 11; i += 1) {
      const x = r.range(-0.62, 0.62);
      const z = r.range(-0.4, 0.4);
      const y = r.range(0.14, 0.26);
      const a = r() * TAU;
      const k = r.range(0.13, 0.19);
      stem(pen, x * 0.85, 0, z * 0.85, x, y, z, 0.012, '#8fae5a');
      // A broad leaf, held up like a plate.
      pen.tone(r.range(0.9, 1.1));
      const rim = [0, 1, 2, 3, 4].map((n) => { const t = a + (n / 5) * TAU; return [x + Math.sin(t) * k, y + (n % 2 ? -0.03 : 0.02), z + Math.cos(t) * k]; });
      for (let n = 0; n < 5; n += 1) pen.tri([x, y - 0.02, z], rim[n], rim[(n + 1) % 5], n % 2 ? '#5b9340' : '#649e46');
      pen.tone(1);
    }
    if (!ripe) {
      for (const [x, z] of [[-0.35, 0.16], [0.1, -0.22], [0.45, 0.2]]) for (let i = 0; i < 5; i += 1) spike(pen, x, cards ? 0.32 : 0.22, z, (i / 5) * TAU, 0.09, 0.03, 0.7, '#f5c22f');
      return;
    }
    for (const [x, z, k] of [[-0.36, 0.12, 1], [0.16, -0.18, 0.86], [0.48, 0.18, 1.08]]) {
      const [w, h] = [0.19 * k, 0.24 * k];
      if (cards) {
        pen.globe(x, h * 0.5, z, w * 1.04, h * 0.5, w * 1.04, '#e07f26', { sides: 20, rings: 8, ribs: 10 });
        pen.drum(x, h * 0.9, z, 0.03, 0.016, 0.1 * k, '#7a8a45', 5, true);
        continue;
      }
      for (let i = 0; i < 10; i += 1) {
        // In ribs: a lighter and a darker, all the way round.
        const [a, b] = [(i / 10) * TAU, ((i + 1) / 10) * TAU];
        const p = (t, f, y) => [x + Math.sin(t) * w * f, y, z + Math.cos(t) * w * f];
        const hex = i % 2 ? '#e8852a' : '#f39a35';
        pen.quad(p(a, 0.62, 0), p(b, 0.62, 0), p(b, 1, h * 0.45), p(a, 1, h * 0.45), hex);
        pen.quad(p(a, 1, h * 0.45), p(b, 1, h * 0.45), p(b, 0.4, h), p(a, 0.4, h), hex);
        pen.tri(p(a, 0.4, h), p(b, 0.4, h), [x, h * 0.93, z], '#d8761f');
      }
      pen.drum(x, h * 0.9, z, 0.028, 0.018, 0.09 * k, '#7a8a45', 4, true);
    }
  },

  /* Tied to stakes, as everybody ties them. */
  tomato(pen, r, ripe) {
    const h = ripe ? 1.08 : 0.68;
    for (const [x, z] of places(4, 2, r, 0.03, 0.6, 0.17)) {
      pen.box(x, 0, z - 0.03, 0.035, 1.2, 0.035, POLE());
      const a0 = r() * TAU;
      stem(pen, x, 0, z, x, h, z, 0.018, '#7da04c');
      if (cards) for (let i = 0; i < 15; i += 1) {
        const y = h * (0.1 + (i / 15) * 0.86);
        const light = r.range(0.72, 1.05);
        card('weed', x, y, z, a0 + i * 2.4, 1, r.range(-0.5, 0.45) + (i > 12 ? 1 : 0), r.range(0.28, 0.36) * (1.12 - (y / h) * 0.3), 0.32, [0.8 * light, 0.92 * light, 0.8 * light]);
      }
      for (let i = 0; i < 11; i += 1) {
        const y = h * (0.12 + (i / 11) * 0.82);
        pen.tone(r.range(0.88, 1.1));
        leaf(pen, x, y, z, a0 + i * 2.4, r.range(0.25, 0.33) * (1.1 - (y / h) * 0.35), 0.19, 0.35, 0.6, r.pick(['#4f8a3a', '#5b9843', '#447b33']));
      }
      pen.tone(1);
      const n = ripe ? 5 : 2;
      for (let i = 0; i < n; i += 1) {
        const y = h * (0.22 + (i / n) * 0.62);
        const a = a0 + i * 2.1;
        const out = 0.17;
        // The low ones are ready first.
        bead(pen, x + Math.sin(a) * out, y, z + Math.cos(a) * out, ripe ? 0.072 : 0.04, !ripe ? '#9fc26a' : i > 3 ? '#ee8a34' : '#de3223', 0.92);
      }
    }
  },

  /* Up a net between two posts. */
  cucumber(pen, r, ripe) {
    const top = 1.02;
    for (const x of [-0.66, 0.66]) pen.box(x, 0, 0, 0.045, top + 0.06, 0.045, POLE());
    pen.box(0, top, 0, 1.36, 0.035, 0.035, POLE(), 'B');
    for (const y of [0.3, 0.62]) pen.quad([-0.66, y, 0], [0.66, y, 0], [0.66, y + 0.014, 0], [-0.66, y + 0.014, 0], '#d9d4c2');
    const h = ripe ? top : top * 0.6;
    for (let i = 0; i < 4; i += 1) stem(pen, -0.48 + i * 0.32, 0, 0, -0.44 + i * 0.3, h, 0, 0.014, '#7da650');
    if (cards) for (let i = 0; i < 30; i += 1) card('vine', r.range(-0.6, 0.6), h * (0.02 + 0.82 * ((i * 0.618) % 1)), i % 2 ? 0.03 : -0.03, (i % 2 ? 0 : Math.PI) + r.range(-0.9, 0.9), r.range(0.15, 0.55), r.range(0.2, 1), r.range(0.28, 0.4), r.range(0.3, 0.4), [0.8, 0.92, 0.78].map((v) => v * r.range(0.84, 1.12)));
    for (let i = 0; i < 22; i += 1) {
      const x = r.range(-0.6, 0.6);
      const y = h * (0.08 + 0.88 * ((i * 0.618) % 1));
      const s = i % 2 ? 0 : Math.PI;
      pen.tone(r.range(0.88, 1.1));
      leaf(pen, x, y, 0, s + r.range(-0.7, 0.7), r.range(0.2, 0.28), 0.24, 0.18, 0.75, r.pick(['#5f9b41', '#6dab4b', '#528a38']));
    }
    pen.tone(1);
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 4; k += 1) spike(pen, -0.42 + i * 0.27, h * (0.5 + 0.1 * (i % 3)), i % 2 ? 0.1 : -0.1, (k / 4) * TAU, 0.05, 0.02, 0.8, '#f3cc3b');
    if (!ripe) return;
    for (let i = 0; i < 8; i += 1) {
      const x = -0.52 + i * 0.148;
      const y = 0.32 + 0.5 * ((i * 0.618) % 1);
      const z = i % 2 ? 0.12 : -0.12;
      if (cards) { pen.globe(x, y - 0.1, z, 0.032, 0.115, 0.032, i % 3 ? '#3f7430' : '#4b8438', { sides: 8, rings: 7, taper: -0.1 }); continue; }
      pen.drum(x, y - 0.2, z, 0.022, 0.036, 0.1, '#3f7a2f', 5, false);
      pen.drum(x, y - 0.1, z, 0.036, 0.02, 0.11, '#4b8a38', 5, true);
    }
  },

  aubergine(pen, r, ripe) {
    const h = ripe ? 0.56 : 0.4;
    for (const [x, z] of places(4, 2, r, 0.03, 0.6, 0.2)) {
      const a0 = r() * TAU;
      stem(pen, x, 0, z, x, h, z, 0.022, '#6d5a63');
      if (cards) for (let i = 0; i < 11; i += 1) card('mulberry', x, h * (0.1 + (i / 11) * 0.72), z, a0 + i * 2.4, 1, r.range(0, 0.9), r.range(0.26, 0.34), 0.3, [0.78, 0.86, 0.94].map((v) => v * r.range(0.84, 1.1)));
      for (let i = 0; i < 9; i += 1) {
        const y = h * (0.2 + (i / 9) * 0.78);
        pen.tone(r.range(0.88, 1.1));
        leaf(pen, x, y, z, a0 + i * 2.4, r.range(0.22, 0.28) * (1.1 - (y / h) * 0.3), 0.15, 0.42, 0.5, r.pick(['#5d8b52', '#6a9a5c', '#527d49']));
      }
      pen.tone(1);
      if (!ripe) {
        for (let k = 0; k < 5; k += 1) spike(pen, x, h, z, (k / 5) * TAU, 0.06, 0.024, 0.9, '#a884c8');
        continue;
      }
      for (let i = 0; i < 2; i += 1) {
        const a = a0 + 0.8 + i * 2.9;
        const [fx, fz] = [x + Math.sin(a) * 0.17, z + Math.cos(a) * 0.17];
        const y = h * (0.62 + i * 0.1);
        if (cards) {
          pen.globe(fx, y - 0.13, fz, 0.07, 0.135, 0.07, '#3f2152', { sides: 10, rings: 7, taper: -0.28 });
          pen.drum(fx, y - 0.03, fz, 0.045, 0.012, 0.045, '#5f8a42', 6, true);
          continue;
        }
        pen.drum(fx, y - 0.25, fz, 0.03, 0.074, 0.07, '#4a2563', 5, false);
        pen.drum(fx, y - 0.18, fz, 0.074, 0.03, 0.17, '#5b2f78', 5, false);
        pen.drum(fx, y - 0.03, fz, 0.045, 0.012, 0.045, '#6f9a4a', 5, true);
      }
    }
  },

  /* Lettuce along the front, coriander and tarragon behind it, and a few
     onions: what is put on the table in a heap, whole, with everything. */
  greens(pen, r, ripe) {
    const k = ripe ? 1 : 0.62;
    for (let i = 0; i < 5; i += 1) {
      const x = -0.54 + i * 0.27;
      const a = r() * TAU;
      const hex = i % 2 ? '#a5cf5f' : i === 2 ? '#9a4b5a' : '#8cc051';
      if (cards) for (let n = 0; n < 9; n += 1) card('lettuce', x, 0, 0.24, a + n * 2.4, n > 5 ? 0.35 : 1.1, 1, (n > 5 ? 0.17 : 0.2) * k, 0.19 * k, (i === 2 ? [1.3, 0.62, 0.9] : i % 2 ? [1.12, 1.1, 0.9] : [0.95, 1, 0.9]).map((v) => v * (n > 5 ? 1.12 : r.range(0.86, 1))));
      for (let n = 0; n < 9; n += 1) {
        const inner = n > 5;
        pen.tone(inner ? 1.1 : r.range(0.92, 1.02));
        leaf(pen, x, 0.01, 0.24, a + n * 1.1, (inner ? 0.11 : 0.16) * k, 0.12 * k, inner ? 1.1 : 0.6, inner ? 0.1 : 0.25, hex);
      }
    }
    pen.tone(1);
    for (let i = 0; i < 9; i += 1) {
      const x = -0.6 + i * 0.15;
      const z = -0.08 + (i % 2) * 0.05;
      if (cards) clump('frond', r, x, 0, z, 3, [0.1, 0.5], 0.24 * k, 0.2 * k);
      for (let n = 0; n < 5; n += 1) blade(pen, x, 0, z, n * 1.3 + i, 0.24 * k * r.range(0.8, 1.15), 0.03, 0.35, i % 3 ? '#4f9a3c' : '#6b8f4a');
    }
    for (let i = 0; i < 10; i += 1) {
      const x = -0.61 + i * 0.136;
      if (cards && i % 2) clump('grass', r, x, 0, -0.33, 2, [0, 0.15], 0.42 * k, 0.26 * k, [0.5, 0.86, 0.5]);
      for (let n = 0; n < 3; n += 1) blade(pen, x, 0, -0.33, n * 2.1 + i, 0.4 * k * r.range(0.8, 1.1), 0.013, 0.22, '#6fa865');
      if (ripe) bead(pen, x, 0.015, -0.33, 0.026, '#f3efe2');
    }
  },
};

/** What has gone off does not say any more which crop it was. */
function rotten(pen, r) {
  for (const [x, z] of places(7, 2, r, 0.05)) {
    const a = r() * TAU;
    stem(pen, x, 0, z, x + Math.sin(a) * 0.12, 0.17, z + Math.cos(a) * 0.12, 0.022, '#7b6a4c');
    for (let i = 0; i < 5; i += 1) leaf(pen, x, 0.13, z, a + i * 1.3, 0.21, 0.1, 0.15, 0.62, r.pick(['#8a7a55', '#75674a', '#6b5c48', '#94835c']));
  }
}

/** Every crop there is something drawn for. */
export const CROP_KINDS = Object.keys(PLANT);

/* The solid parts and the sprigs in one: what has no picture on it is given a
   place on the sheet with nothing drawn there. */
function withCards(shape, list) {
  const n = shape?.attributes.position.count ?? 0;
  const all = n + list.length * 6;
  const [pos, nor, col, uv] = [3, 3, 3, 2].map((k) => new Float32Array(all * k));
  const [px, py, pw, ph] = sprigAt('plain');
  for (let i = 0; i < n; i += 1) {
    const [p, m, c] = [shape.attributes.position, shape.attributes.normal, shape.attributes.color];
    pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3);
    nor.set([m.getX(i), m.getY(i), m.getZ(i)], i * 3);
    col.set([c.getX(i), c.getY(i), c.getZ(i)], i * 3);
    uv.set([px + pw / 2, py + ph / 2], i * 2);
  }
  let o = n;
  for (const { name, at, d, side, tall, wide, tone } of list) {
    const [l, b, w, h] = sprigAt(name);
    // Lit from where it is on the plant rather than which way it is turned.
    const m = [d[0] * 0.7, 1, d[2] * 0.7];
    const k = Math.hypot(...m);
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
      pos.set(at.map((q, i) => q + (side[i] * u * wide) / 2 + d[i] * v * tall), o * 3);
      nor.set(m.map((q) => q / k), o * 3);
      col.set(tone.map((q) => q * (0.72 + 0.34 * v)), o * 3);
      uv.set([l + w * (0.5 + u * 0.495), b + h * (0.004 + v * 0.992)], o * 2);
      o += 1;
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list_, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.BufferAttribute(list_, size));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** All of them: 'sprout', 'seedling', 'rotten', and for each crop a '-young'
    and a '-ripe' one. As geometries, standing on the soil at y 0. */
export function buildCrops({ sprigs = false } = {}) {
  const out = {};
  const make = (id, seed, draw) => {
    const blocks = new Blocks(400);
    if (sprigs) cards = [];
    const grained = Blocks.grained;
    Blocks.grained = false;
    draw(blocks.at(0, 0).on('crop'), dice(seed));
    const shape = blocks.build({}).children[0]?.geometry;
    Blocks.grained = grained;
    out[id] = sprigs ? withCards(shape, cards) : shape;
    cards = null;
  };
  make('sprout', 801, sprout);
  make('seedling', 802, seedling);
  make('rotten', 803, rotten);
  CROP_KINDS.forEach((kind, i) => {
    make(`${kind}-young`, 810 + i, (pen, r) => PLANT[kind](pen, r, false));
    make(`${kind}-ripe`, 820 + i, (pen, r) => PLANT[kind](pen, r, true));
  });
  return out;
}
