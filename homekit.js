/* homekit.js — what people have at home. A room in somebody's house is a list of these and
 * of where they stand; whose it is comes out of what stands beside what (athome.js).
 *
 * Every piece is made with its back at a wall and its face to the room, and is put down with
 * `at(x, z, turn)`: turn 0 has its back to the back of the house and looks at whoever plays,
 * 1 has it to the wall on the left, 3 to the one on the right, and 2 looks away.
 */
import * as THREE from 'three';
import { labelledBox, placed } from './signs.js';
import { noise, topLabelled } from './interiors.js';
import { PI, pieces } from './roomkit.js';

/** What there is of colours for these that roomkit.js has not. */
export const HOUSEHOLD = { enamel: '#f2f1ea', enamelDark: '#c9cac4', oilcloth: '#e9d7a8', screen: '#20262b', soot: '#2a2422', quilt: '#9c4a45', quiltPale: '#e8cfa6', denim: '#5b7894', moss: '#7c8557', night: '#0b1322', lino: '#b9a98a' };

export function household(kit) {
  const p = pieces(kit); const { block, cylinder, solid } = p;

  /** A frame to build in: `u` along the wall from its middle, `v` out from the wall. */
  const at = (x, z, turn = 0) => {
    const go = [(u, v) => [x + u, z + v], (u, v) => [x + v, z - u], (u, v) => [x - u, z - v], (u, v) => [x - v, z + u]][turn];
    const span = ([u0, u1], [v0, v1]) => { const [a, b] = [go(u0, v0), go(u1, v1)]; return [[Math.min(a[0], b[0]), Math.max(a[0], b[0])], [Math.min(a[1], b[1]), Math.max(a[1], b[1])]]; };
    const yaw = (turn * PI) / 2;
    const f = {
      go, yaw,
      box(ink, u, y, v) { const [a, b] = span(u, v); block(ink, a, y, b); return f; },
      drum(ink, r0, r1, h, u, y, v, n = 12, open = false) { const [a, b] = go(u, v); cylinder(ink, r0, r1, h, a, y, b, n, open); return f; },
      ball(ink, r, u, y, v, [a, b, c] = [1, 1, 1], more = 0, fine = 1) { const [s, t] = go(u, v); p.ball(ink, r, s, y, t, [a, b, c], yaw + more, fine); return f; },
      /** A roller across it, or from its back to its front. */
      roll(ink, r, long, u, y, v, across = true, n = 10) { const [s, t] = go(u, v); p.lying(ink, r, long, s, y, t, across === (turn % 2 === 0) ? 'x' : 'z', n); return f; },
      sign(key, w, h, u, y, v, edge) { const [s, t] = go(u, v); p.sign(key, w, h, s, y, t, yaw, edge); return f; },
      flat(key, w, d, u, y, v, edge = 'woodDark', h = 0.012) { const [s, t] = go(u, v); kit.parts.atlas.push(placed(topLabelled(w, h, d, kit.A.uv[key], kit.sw(edge)), s, y + h / 2, t, yaw)); return f; },
      stands(id, u, v, h) { const [a, b] = span(u, v); solid(id, a, b, h); return f; },
      with(what) { const [s, t] = go(what.u ?? 0, what.v ?? 0); return [s, t]; },
    };
    return f;
  };

  /* ---- To cook, and to wash up ---- */

  /** Four rings and an oven, on gas; `on` is the ring that something stands on. */
  function stove(x, z, turn, { pot = 'enamel', ink = 'enamel' } = {}) {
    const f = at(x, z, turn);
    f.box(ink, [-0.28, 0.28], [0.06, 0.86], [0.02, 0.56]).box('soot', [-0.27, 0.27], [0, 0.06], [0.06, 0.52]).box('steelDark', [-0.28, 0.28], [0.86, 0.875], [0.02, 0.56]).box(ink, [-0.28, 0.28], [0.875, 1.2], [0, 0.025]);
    f.box('soot', [-0.21, 0.21], [0.26, 0.6], [0.56, 0.566]).roll('steel', 0.011, 0.42, 0, 0.66, 0.59).box('enamelDark', [-0.27, 0.27], [0.71, 0.82], [0.56, 0.565]);
    for (let i = 0; i < 5; i += 1) f.ball('soot', 0.019, -0.2 + i * 0.1, 0.765, 0.575, [1, 1, 0.8], 0, 0);
    for (const u of [-0.13, 0.13]) for (const v of [0.16, 0.42]) { f.drum('soot', 0.09, 0.09, 0.012, u, 0.875, v, 10); f.drum('steelDark', 0.035, 0.035, 0.016, u, 0.88, v, 8); }
    if (pot) { f.drum(pot, 0.115, 0.105, 0.15, -0.13, 0.892, 0.18, 14).drum('enamelDark', 0.12, 0.12, 0.016, -0.13, 1.042, 0.18, 14).ball('soot', 0.018, -0.13, 1.068, 0.18, [1, 0.8, 1], 0, 0); for (const e of [-1, 1]) f.box('soot', [-0.13 + e * 0.13 - 0.02, -0.13 + e * 0.13 + 0.02], [0.99, 1.005], [0.15, 0.21]); }
    f.drum('soot', 0.105, 0.09, 0.035, 0.13, 0.892, 0.4, 14).box('soot', [0.12, 0.14], [0.905, 0.92], [0.48, 0.68]);
    return f.stands('stove', [-0.29, 0.29], [0, 0.6], 0.9);
  }
  /** Cupboards to the height of one's hand, with a top to them; `sink` is how far along that is, or nothing. */
  function worktop(x, z, turn, long, { ink = 'cream', top = 'wood', sink = null, legs = 0.06 } = {}) {
    const f = at(x, z, turn); const h = long / 2; const n = Math.max(1, Math.round(long / 0.5));
    f.box(ink, [-h, h], [legs, 0.84], [0.02, 0.5]).box('soot', [-h + 0.02, h - 0.02], [0, legs], [0.04, 0.45]).box(top, [-h - 0.01, h + 0.01], [0.84, 0.88], [0, 0.54]);
    for (let i = 0; i < n; i += 1) { const a = -h + (i * long) / n; f.box('linen', [a + 0.025, a + long / n - 0.025], [legs + 0.06, 0.8], [0.5, 0.514]).ball('brass', 0.013, i % 2 ? a + 0.07 : a + long / n - 0.07, 0.68, 0.524, [1, 1, 1], 0, 0); }
    if (sink !== null) {
      f.box('steel', [sink - 0.24, sink + 0.24], [0.88, 0.886], [0.08, 0.48]).box('steelDark', [sink - 0.2, sink + 0.2], [0.886, 0.89], [0.12, 0.44]);
      f.drum('steel', 0.012, 0.014, 0.2, sink, 0.88, 0.06, 8).roll('steel', 0.01, 0.17, sink, 1.08, 0.14, false).drum('steel', 0.01, 0.01, 0.03, sink, 1.05, 0.22, 8);
    }
    return f.stands('worktop', [-h, h], [0, 0.55], 0.9);
  }
  /** On the wall over it: two boards behind glass, and everything one eats off. */
  function dresser(x, z, turn, long, { y = 1.34, ink = 'cream', from = 0 } = {}) {
    const f = at(x, z, turn); const h = long / 2;
    for (const [a, b] of [[y, y + 0.025], [y + 0.32, y + 0.34], [y + 0.64, y + 0.67]]) f.box(ink, [-h, h], [a, b], [0, 0.26]);
    f.box(ink, [-h, h], [y, y + 0.64], [0, 0.015]); for (const u of [-h, 0, h]) f.box(ink, [u - 0.014, u + 0.014], [y, y + 0.66], [0, 0.26]);
    for (let i = 0; i < Math.floor(long / 0.17); i += 1) {
      const u = -h + 0.1 + i * 0.17; const low = i + from;
      if (Math.abs(u) < 0.06) continue;
      if (low % 3 === 0) for (let k = 0; k < 5; k += 1) f.drum(k % 2 ? 'china' : 'linen', 0.07, 0.05, 0.012, u, y + 0.025 + k * 0.014, 0.14, 12); else if (low % 3 === 1) f.drum(['chinaBlue', 'tomato', 'mint'][low % 2 + (i % 2)], 0.04, 0.032, 0.075, u, y + 0.025, 0.14, 10); else f.drum('china', 0.055, 0.03, 0.05, u, y + 0.025, 0.14, 12);
      if (low % 2) f.drum('glass', 0.028, 0.02, 0.085, u, y + 0.34, 0.12, 8); else f.drum('china', 0.036, 0.028, 0.06, u, y + 0.34, 0.12, 10);
    }
    return f;
  }
  function fridge(x, z, turn, { ink = 'enamel', tall = 1.5 } = {}) {
    const f = at(x, z, turn);
    return f.box(ink, [-0.29, 0.29], [0.05, tall], [0.03, 0.58]).box('soot', [-0.26, 0.26], [0, 0.05], [0.06, 0.54]).box('enamelDark', [-0.29, 0.29], [tall - 0.42, tall - 0.41], [0.575, 0.584]).box('steel', [0.2, 0.225], [tall - 0.78, tall - 0.5], [0.58, 0.61]).box('steel', [0.2, 0.225], [tall - 0.34, tall - 0.14], [0.58, 0.61]).stands('fridge', [-0.3, 0.3], [0, 0.6], tall);
  }
  /** An iron one for wood, with its pipe up through the ceiling; it is lit in the cold. */
  function fire(x, z, turn, { tall = 2.45, wood = true } = {}) {
    const f = at(x, z, turn);
    f.box('soot', [-0.36, 0.36], [0, 0.02], [0.06, 0.86]).box('iron', [-0.24, 0.24], [0.16, 0.66], [0.16, 0.66]).box('soot', [-0.27, 0.27], [0.66, 0.69], [0.13, 0.69]);
    for (const a of [-0.2, 0.2]) for (const b of [0.2, 0.62]) f.box('iron', [a - 0.02, a + 0.02], [0.02, 0.16], [b - 0.02, b + 0.02]);
    f.box('soot', [-0.15, 0.15], [0.28, 0.54], [0.66, 0.675]).ball('steel', 0.016, 0.12, 0.42, 0.69, [1, 1, 1], 0, 0); const [gx, gz] = f.go(0, 0.677); kit.glowBox([gx - (turn % 2 ? 0.004 : 0.1), gx + (turn % 2 ? 0.004 : 0.1)], [0.32, 0.36], [gz - (turn % 2 ? 0.1 : 0.004), gz + (turn % 2 ? 0.1 : 0.004)]);
    f.drum('soot', 0.06, 0.06, tall - 0.69, 0, 0.69, 0.3, 10).drum('steelDark', 0.075, 0.075, 0.03, 0, 1.5, 0.3, 10);
    f.drum('enamel', 0.09, 0.105, 0.11, 0.1, 0.69, 0.5, 12).ball('enamel', 0.05, 0.1, 0.82, 0.5, [1, 0.6, 1]);
    if (wood) for (let i = 0; i < 9; i += 1) f.roll(i % 3 ? 'wood' : 'woodDark', 0.055, 0.42, 0.62 + (i % 3 === 2 ? 0.02 : 0) + (i % 3) * 0.005, 0.06 + Math.floor(i / 3) * 0.105, 0.16 + (i % 3) * 0.115, true, 7);
    return f.stands('fire', [-0.36, wood ? 0.86 : 0.36], [0, 0.72], 0.7);
  }

  /* ---- To sit at, and to sit on ---- */

  function chair(x, z, turn, { ink = 'woodDark', seat = ink } = {}) {
    const f = at(x, z, turn);
    f.box(seat, [-0.19, 0.19], [0.42, 0.46], [-0.19, 0.19]); for (const a of [-0.165, 0.165]) for (const b of [-0.165, 0.165]) f.box(ink, [a - 0.018, a + 0.018], [0, b < 0 ? 0.92 : 0.42], [b - 0.018, b + 0.018]);
    for (const y of [0.6, 0.79]) f.box(ink, [-0.165, 0.165], [y, y + 0.085], [-0.177, -0.153]);
    return f;
  }
  /** A table in the room, `cloth` over it, with its middle at (x, z). */
  function table(x, z, w, d, { ink = 'wood', cloth = null, y = 0.74, edge = null } = {}) {
    block(ink, [x - w / 2, x + w / 2], [y - 0.045, y], [z - d / 2, z + d / 2]); p.legs(ink, [x - w / 2, x + w / 2], y - 0.045, [z - d / 2, z + d / 2], 0.03);
    if (cloth) { block(cloth, [x - w / 2 - 0.015, x + w / 2 + 0.015], [y, y + 0.006], [z - d / 2 - 0.015, z + d / 2 + 0.015]); for (const e of [-1, 1]) { block(edge ?? cloth, [x - w / 2 - 0.015, x + w / 2 + 0.015], [y - 0.16, y + 0.006], [z + e * (d / 2 + 0.018) - 0.003, z + e * (d / 2 + 0.018) + 0.003]); block(edge ?? cloth, [x + e * (w / 2 + 0.018) - 0.003, x + e * (w / 2 + 0.018) + 0.003], [y - 0.16, y + 0.006], [z - d / 2 - 0.015, z + d / 2 + 0.015]); } }
    return y + (cloth ? 0.006 : 0);
  }
  function sofa(x, z, turn, { w = 1.8, ink = 'denim', dark = 'greenDark', cushions = ['mustard', 'linen'] } = {}) {
    const f = at(x, z, turn); const h = w / 2;
    f.box(ink, [-h, h], [0.12, 0.4], [0.06, 0.8]).box(ink, [-h, h], [0.4, 0.84], [0.04, 0.24]); for (const e of [-1, 1]) f.box(dark, e < 0 ? [-h - 0.04, -h + 0.12] : [h - 0.12, h + 0.04], [0.08, 0.6], [0.04, 0.82]);
    const n = Math.max(1, Math.round((w - 0.24) / 0.72)); for (let i = 0; i < n; i += 1) { const [a, b] = [-h + 0.13 + (i * (w - 0.26)) / n, -h + 0.13 + ((i + 1) * (w - 0.26)) / n]; f.box(ink, [a + 0.008, b - 0.008], [0.4, 0.47], [0.24, 0.82]); f.box(ink, [a + 0.02, b - 0.02], [0.5, 0.82], [0.24, 0.3]); }
    cushions.forEach((c, i) => f.ball(c, 0.17, (i % 2 ? 1 : -1) * (h - 0.32), 0.62, 0.36, [1, 1, 0.42], 0, 1));
    return f.stands('sofa', [-h - 0.04, h + 0.04], [0, 0.82], 0.84);
  }
  function armchair(x, z, turn, { ink = 'moss', dark = 'olive', cloth = 'linen' } = {}) {
    const f = at(x, z, turn);
    f.box(ink, [-0.34, 0.34], [0.12, 0.44], [0.08, 0.72]).box(ink, [-0.34, 0.34], [0.44, 1.0], [0.04, 0.22]); for (const e of [-1, 1]) f.box(dark, e < 0 ? [-0.44, -0.3] : [0.3, 0.44], [0.1, 0.62], [0.06, 0.74]);
    if (cloth) f.box(cloth, [-0.2, 0.2], [0.72, 1.008], [0.03, 0.228]);
    return f.stands('armchair', [-0.45, 0.45], [0, 0.76], 0.9);
  }
  function telly(x, z, turn, { w = 0.86, stand = 'woodDark' } = {}) {
    const f = at(x, z, turn);
    return f.box(stand, [-w / 2 - 0.08, w / 2 + 0.08], [0.05, 0.5], [0.04, 0.42]).box('soot', [-w / 2 - 0.05, w / 2 + 0.05], [0.2, 0.46], [0.42, 0.424]).box(stand, [-w / 2 - 0.1, w / 2 + 0.1], [0.5, 0.53], [0.02, 0.45]).box('soot', [-0.14, 0.14], [0.53, 0.55], [0.12, 0.32]).box('black', [-w / 2, w / 2], [0.57, 0.57 + w * 0.58], [0.18, 0.22]).box('screen', [-w / 2 + 0.02, w / 2 - 0.02], [0.59, 0.55 + w * 0.58], [0.22, 0.224]).stands('telly', [-w / 2 - 0.1, w / 2 + 0.1], [0, 0.46], 1.1);
  }

  /* ---- To sleep in, and to put things into ---- */

  function bed(x, z, turn, { w = 0.95, l = 2.0, covers = ['quilt', 'quiltPale'], ink = 'walnutBrown', made = true } = {}) {
    const f = at(x, z, turn); const h = w / 2;
    f.box(ink, [-h, h], [0.12, 0.32], [0.02, l]).box(ink, [-h - 0.03, h + 0.03], [0, 1.0], [0, 0.05]).box(ink, [-h - 0.03, h + 0.03], [0, 0.56], [l - 0.02, l + 0.04]).box('linen', [-h + 0.02, h - 0.02], [0.32, 0.5], [0.05, l - 0.03]);
    const n = Math.max(3, Math.round(w / 0.24)); const from = made ? 0.62 : 0.95;
    for (let i = 0; i < n; i += 1) for (let k = 0; k < 5; k += 1) f.box(covers[(i + k) % covers.length], [-h - 0.01 + (i * (w + 0.02)) / n, -h - 0.01 + ((i + 1) * (w + 0.02)) / n], [0.5, 0.536 + ((i + k) % 2) * 0.006], [from + (k * (l - 0.05 - from)) / 5, from + ((k + 1) * (l - 0.05 - from)) / 5]);
    for (const e of [-1, 1]) f.box(covers[0], e < 0 ? [-h - 0.02, -h + 0.01] : [h - 0.01, h + 0.02], [0.28, 0.53], [from + 0.02, l - 0.06]);
    if (!made) f.ball(covers[0], 0.2, h * 0.2, 0.56, 0.98, [w * 1.6, 0.5, 0.9], 0.2);
    for (const u of w > 1.3 ? [-w / 4, w / 4] : [0]) f.ball('linen', 0.2, u, 0.55, 0.3, [w > 1.3 ? 1.5 : 1.75, 0.45, 0.85], made ? 0 : 0.25, 2);
    return f.stands('bed', [-h - 0.04, h + 0.04], [0, l + 0.05], 0.6);
  }
  function wardrobe(x, z, turn, { w = 1.1, tall = 1.95, ink = 'walnutBrown', face = 'wood' } = {}) {
    const f = at(x, z, turn); const h = w / 2;
    f.box(ink, [-h, h], [0.05, tall], [0.02, 0.54]).box('woodDark', [-h - 0.03, h + 0.03], [tall, tall + 0.06], [0, 0.58]);
    for (const e of [-1, 1]) { f.box(face, e < 0 ? [-h + 0.03, -0.012] : [0.012, h - 0.03], [0.12, tall - 0.06], [0.54, 0.553]).ball('brass', 0.018, e * 0.05, 1.0, 0.565, [1, 1, 1], 0, 0); }
    return f.stands('wardrobe', [-h - 0.02, h + 0.02], [0, 0.58], tall);
  }
  /** Boards from the floor up, with whatever `put(f, u, y, i)` puts on them; `n` things to a board. */
  function shelves(x, z, turn, long, levels, { d = 0.3, ink = 'wood', tall = levels.at(-1) + 0.34, n = Math.floor(long / 0.16), put = null } = {}) {
    const f = at(x, z, turn); const h = long / 2;
    for (const u of [-h, h]) f.box(ink, [u - 0.018, u + 0.018], [0, tall], [0, d]); for (const y of levels) f.box(ink, [-h, h], [y, y + 0.028], [0.005, d]); f.box(ink, [-h, h], [tall - 0.03, tall], [0, d]);
    if (put) levels.forEach((y, k) => { for (let i = 0; i < n; i += 1) put(f, -h + ((i + 0.5) * long) / n, y + 0.028, i + k * n, k); });
    return f.stands('shelves', [-h - 0.02, h + 0.02], [0, d + 0.02], tall);
  }
  /** Books along a board, from `u0` to `u1`: no two of a height, and one of them leaning. */
  function books(f, [u0, u1], y, v, seed = 0, inks = ['tomato', 'olive', 'chinaBlue', 'sand', 'plum', 'greenDark', 'walnutBrown']) {
    for (let u = u0, i = 0; u < u1 - 0.03; i += 1) { const w = 0.022 + noise(i * 3.7 + seed) * 0.028; const h = 0.17 + noise(i * 1.9 + seed) * 0.09; if (noise(i * 5.1 + seed) > 0.08) f.box(inks[Math.floor(noise(i * 2.3 + seed) * inks.length)], [u, u + w], [y, y + h], [v - 0.075, v + 0.075]); u += w + 0.002; }
    return f;
  }

  /* ---- On the walls ---- */

  /** A window, with whatever there is of a garden in it, and something to draw before it. Keeps where its panes are, for the night. */
  const panes = [];
  function light(x, z, turn, w, [y0, y1], { cloth = ['linen', 'cream'], trim = 'cream', bars = false, drawn = 0.2 } = {}) {
    const f = at(x, z, turn); const h = w / 2;
    f.box('sky', [-h, h], [y0, y1], [0, 0.02]).box('leaf', [-h, h], [y0, y0 + (y1 - y0) * 0.26], [0.02, 0.024]); panes.push({ at: f.go(0, 0.03), w, y: [y0, y1], yaw: f.yaw });
    for (const u of [-h, 0, h]) f.box(trim, [u - 0.028, u + 0.028], [y0 - 0.03, y1 + 0.03], [0, 0.05]); for (const y of [y0, y0 + (y1 - y0) * 0.64, y1]) f.box(trim, [-h, h], [y - 0.028, y + 0.028], [0, 0.05]); f.box(trim, [-h - 0.09, h + 0.09], [y0 - 0.07, y0 - 0.03], [0, 0.16]);
    if (bars) for (let i = 1; i < 6; i += 1) f.box('iron', [-h + (i * w) / 6 - 0.007, -h + (i * w) / 6 + 0.007], [y0, y1], [0.024, 0.036]);
    if (cloth) { f.roll('brassDark', 0.012, w + 0.5, 0, y1 + 0.13, 0.11); const n = Math.max(3, Math.round((h * drawn * 2 + 0.24) / 0.09)); for (const e of [-1, 1]) for (let i = 0; i < n; i += 1) { const u = e * (h + 0.2 - i * 0.085); f.box(cloth[i % 2], [u - 0.045, u + 0.045], [y0 - 0.26, y1 + 0.13], [0.08 + (i % 2) * 0.03, 0.105 + (i % 2) * 0.03]); } }
    return f;
  }
  /** A door in a wall that goes to somewhere one is not asked into: shut. */
  function shut(x, z, turn, { ink = 'cream', trim = 'wood', w = 0.8 } = {}) {
    const f = at(x, z, turn); const h = w / 2;
    f.box(trim, [-h - 0.07, h + 0.07], [0, 2.08], [0, 0.03]).box(ink, [-h, h], [0.02, 2.0], [0.03, 0.05]); for (const [a, b] of [[0.16, 0.92], [1.06, 1.86]]) f.box('linen', [-h + 0.12, h - 0.12], [a, b], [0.05, 0.062]); f.ball('brass', 0.028, h - 0.08, 1.0, 0.08, [1, 1, 1], 0, 1);
    return f;
  }
  /** Hooks in a row, and what hangs on them. */
  function hooks(x, z, turn, inks) {
    const f = at(x, z, turn); const h = inks.length * 0.11 + 0.05;
    f.box('woodDark', [-h, h], [1.62, 1.7], [0, 0.03]); inks.forEach((ink, i) => { const u = -h + 0.16 + i * 0.22; f.box('brassDark', [u - 0.008, u + 0.008], [1.6, 1.62], [0.02, 0.08]); if (!ink) return; const [s, t] = f.go(u, 0.12); p.add(new THREE.CylinderGeometry(0.05, 0.13, 0.7 - (i % 2) * 0.12, 9).scale(1, 1, 0.6).rotateY(f.yaw).translate(s, 1.26 + (i % 2) * 0.06, t), ink); });
    return f;
  }
  /** On the floor by the door, two and two. */
  function shoes(x, z, turn, inks) { const f = at(x, z, turn); inks.forEach(([ink, s = 1], i) => { for (const e of [-1, 1]) f.ball(ink, 0.075 * s, i * 0.26 + e * 0.05, 0.035 * s, 0.1, [0.6, 0.5, 1.5], e * 0.08, 1); }); return f; }
  const label = (key, w, h, x, y, z, yaw, ink) => kit.parts.atlas.push(placed(labelledBox(w, h, 0.006, { front: kit.A.uv[key], back: kit.sw(ink) }, kit.sw(ink)), x, y, z, yaw));

  return { ...p, at, stove, worktop, dresser, fridge, fire, chair, table, sofa, armchair, telly, bed, wardrobe, shelves, books, light, shut, hooks, shoes, label, panes };
}

/** What there is behind those panes when it is dark (see the guest house in khoniway.js). */
export const darkness = (panes) => ({ group }) => {
  const dark = new THREE.MeshBasicMaterial({ color: 0x0b1322, transparent: true, opacity: 0 });
  for (const { at: [x, z], w, y: [y0, y1], yaw } of panes) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, y1 - y0).rotateY(yaw).translate(x, (y0 + y1) / 2, z), dark); m.name = 'night'; group.add(m); }
  return ({ lit = 0 }) => { dark.opacity = 0.94 * lit; return { dark: lit }; };
};
