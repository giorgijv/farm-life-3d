/* feast.js — the long table under the grapes at number 7, for the one evening that
 * everybody in the street is at it, and as it stands there after that.
 *
 * It is made the first time there is to be one, and not before: most mornings
 * nobody has any use for a table for ten. Where the seats are is in nextdoor.js,
 * with the other places that somebody can be asked in to; who sits on which of
 * them, in neighbours.js; when it is, in script.js (feastMoves).
 *
 * The small table that is always there is under it. Its jug and its plate come up
 * through the cloth to exactly where they would have been put.
 */
import * as THREE from 'three';
import { Blocks, KIND } from './blocks.js';
import { tube } from './fittings.js';
import { dice } from './khonihomes.js';
import { LONG, LOT, PLAN } from './plot.js';
import { madeOf } from './surfaces.js';

const WOOD = '#9a7148';
const DARK = '#7a5636';
const CLOTH = '#f3eee2';
const CLAY = '#8f4f33';
madeOf('wood', WOOD, DARK);
madeOf('cloth', CLOTH);

export function buildTable({ materials, solids }) {
  const { x: X, z: Z, long, deep, top, bench } = LONG;
  const group = new THREE.Group();
  group.name = 'nino7-table';
  const made = (name, draw) => {
    const blocks = new Blocks(900);
    draw(blocks.at(LOT.x, LOT.z, LOT.yaw).on('solid'));
    const g = blocks.build({ solid: materials.near });
    g.name = name;
    g.children.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
    group.add(g);
    return g;
  };
  const plain = (pen) => pen.of(1).tone(1).made();

  /* What stays: boards on trestles, two benches a side with the post between them,
     and a string of bulbs under the leaves. */
  const table = made('table', (pen) => {
    pen.made('wood');
    for (const s of [-1, 0, 1]) {
      const x = X + s * (long / 2 - 0.35);
      for (const e of [-1, 1]) pen.box(x, 0, Z + e * (deep / 2 - 0.16), 0.08, top - 0.05, 0.08, DARK);
      pen.box(x, 0.34, Z, 0.06, 0.07, deep - 0.4, DARK, 'B');
    }
    for (let i = 0; i < 5; i += 1) pen.tone(0.94 + 0.03 * ((i * 3) % 5)).box(X, top - 0.05, Z + (i - 2) * (deep / 5), long, 0.05, deep / 5 - 0.012, WOOD, 'B');
    pen.tone(1);
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const [x, z] = [X + e * (long / 4 + 0.05), Z + s * bench];
      pen.box(x, 0.4, z, long / 2 - 0.35, 0.05, 0.3, WOOD, 'B');
      for (const k of [-1, 1]) pen.box(x + k * 0.65, 0, z, 0.08, 0.4, 0.24, DARK, 't');
    }
    plain(pen);
    const high = PLAN.grapes.h - 0.12;
    for (const s of [-1, 1]) {
      const p = Array.from({ length: 9 }, (_, i) => [PLAN.grapes.minX + 0.3 + i * 0.93, high - 0.1 * Math.sin((i % 4) / 4 * Math.PI), Z + s * 1.0]);
      for (let i = 1; i < p.length; i += 1) tube(pen, [p[i - 1][0], p[i - 1][1] + 0.07, p[i - 1][2]], [p[i][0], p[i][1] + 0.07, p[i][2]], 0.007, '#2b2d30', 3);
      pen.of(KIND.lamp());
      for (const b of p) pen.ball(...b, 0.045, 0.06, 0.045, '#ffe2a0');
      plain(pen);
    }
  });

  /* And what is only there for the evening. */
  const evening = made('table-laid', (pen) => {
    const r = dice(1509);
    const at = top + 0.008;
    pen.made('cloth').box(X, top, Z, long + 0.1, 0.008, deep + 0.05, CLOTH);
    for (const s of ['f', 'k']) pen.from(X, Z).panel(s, long + 0.1, deep + 0.05, 0, top - 0.2, long + 0.1, 0.2, 0.004, CLOTH);
    for (const s of ['l', 'r']) pen.from(X, Z).panel(s, long + 0.1, deep + 0.05, 0, top - 0.2, deep + 0.05, 0.2, 0.004, CLOTH);
    // A chair at each end, and none of them like another.
    for (const [x, turn, hex] of [[X + long / 2 + 0.35, -Math.PI / 2, '#8a4a35'], [X - long / 2 - 0.35, Math.PI / 2, '#c0c4c4']]) {
      const c = pen.from(x, Z, turn).made('wood');
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.box(a * 0.18, 0, b * 0.18, 0.04, b < 0 ? 0.92 : 0.44, 0.04, hex);
      c.box(0, 0.42, 0, 0.42, 0.04, 0.42, hex, 'B').box(0, 0.62, -0.18, 0.4, 0.07, 0.03, hex, 'B').box(0, 0.82, -0.18, 0.4, 0.08, 0.03, hex, 'B');
    }
    // Ten places: a plate, a glass, and something on the plate.
    const plate = (x, z, i) => {
      pen.made('painted').drum(x, at, z, 0.075, 0.12, 0.016, '#e8e4d8', 10);
      pen.drum(x + 0.14, at, z + (z > Z ? -0.12 : 0.12), 0.024, 0.034, 0.1, i % 3 ? '#cfdcdc' : '#7d2436', 6, false);
      pen.made('earth').ball(x + 0.02, at + 0.03, z, 0.05, 0.02, 0.04, i % 2 ? '#d9a050' : '#a8763c', 0.1, i);
    };
    for (const s of [-1, 1]) [-1.5, -0.65, 0.65, 1.5].forEach((e, i) => plate(X + e, Z + s * (deep / 2 - 0.17), i + (s > 0 ? 4 : 0)));
    plate(X + long / 2 - 0.18, Z, 8); plate(X - long / 2 + 0.18, Z, 9);
    /* Down the middle: cheese bread in rounds, what the beds had, herbs, walnut
       paste in its rolls, the jug, the bottles, and a cake with a piece gone. */
    const bread = (x, z) => { pen.made('wood').drum(x, at, z, 0.17, 0.17, 0.02, WOOD, 12); pen.made('earth').drum(x, at + 0.02, z, 0.15, 0.14, 0.03, '#d9a050', 12).drum(x, at + 0.05, z, 0.1, 0.09, 0.006, '#f0cf7a', 10); };
    const heap = (x, z, hexes, n = 7) => { pen.made('painted').drum(x, at, z, 0.08, 0.15, 0.05, '#dfe6e6', 10); for (let k = 0; k < n; k += 1) pen.ball(x + Math.sin(k * 2.1) * 0.075, at + 0.07 + (k > 4 ? 0.05 : 0), z + Math.cos(k * 2.1) * 0.075, 0.045, 0.04, 0.045, hexes[k % hexes.length], 0.08, k); };
    const jug = (x, z) => { pen.made('soil').drum(x, at, z, 0.06, 0.09, 0.12, CLAY, 10, false).drum(x, at + 0.12, z, 0.09, 0.045, 0.08, CLAY, 10, false).drum(x, at + 0.2, z, 0.045, 0.06, 0.05, CLAY, 10); };
    const bottle = (x, z, hex) => { pen.made('painted').drum(x, at, z, 0.036, 0.036, 0.2, hex, 8).drum(x, at + 0.2, z, 0.034, 0.013, 0.05, hex, 8).drum(x, at + 0.25, z, 0.013, 0.013, 0.05, hex, 6); };
    const herbs = (x, z) => { pen.made('leaf').of(KIND.leaf(0.2)); for (let k = 0; k < 9; k += 1) { const a = k * 0.7; const [c, s] = [Math.cos(a) * 0.12, Math.sin(a) * 0.12]; pen.tri([x - s * 0.3, at + 0.01, z + c * 0.3], [x + s * 0.3, at + 0.01, z - c * 0.3], [x + c, at + 0.09, z + s], r.pick(['#5d8f3f', '#6fa046', '#7a3f6a'])); } plain(pen); };
    bread(X - 1.75, Z + 0.1); bread(X - 0.35, Z - 0.12); bread(X + 1.25, Z + 0.12);
    heap(X - 1.2, Z - 0.1, ['#c8372b', '#d84a35', '#5d8f3f']); heap(X + 0.75, Z - 0.1, ['#5d8f3f', '#6fa046']); heap(X - 0.75, Z + 0.17, ['#7a4a2c', '#8f5a34'], 5);
    herbs(X - 1.45, Z + 0.2); herbs(X + 0.35, Z + 0.17); herbs(X + 1.7, Z - 0.14);
    jug(X - 1.5, Z - 0.22); jug(X + 1.0, Z + 0.24);
    bottle(X - 0.05, Z + 0.2, '#3f5a3a'); bottle(X - 0.98, Z + 0.1, '#e4b64c'); bottle(X + 0.52, Z - 0.26, '#3f5a3a'); bottle(X + 1.55, Z + 0.2, '#e4b64c'); // the yellow is pear
    pen.made('painted').drum(X + 0.12, at, Z - 0.05, 0.19, 0.19, 0.012, '#e8e4d8', 14).drum(X + 0.12, at + 0.012, Z - 0.05, 0.15, 0.15, 0.1, '#6b4028', 14);
    for (let k = 0; k < 8; k += 1) pen.ball(X + 0.12 + Math.sin(k * 0.785) * 0.11, at + 0.12, Z - 0.05 + Math.cos(k * 0.785) * 0.11, 0.02, 0.016, 0.02, '#c9a06a', 0.1, k);
    plain(pen);
  });

  /* In the way only while it is there. */
  const boxes = [[X, Z, long + 0.1, deep, 'table'], [X, Z - bench, long - 0.2, 0.3, 'bench'], [X, Z + bench, long - 0.2, 0.3, 'bench']];
  const filed = [];
  const pen = new Blocks(8).at(LOT.x, LOT.z, LOT.yaw);
  return {
    group,
    is: () => (table.visible ? { table: true, laid: evening.visible } : null),
    /** `how`: null, not there; 'bare'; or 'laid'. */
    set(how) {
      table.visible = !!how; evening.visible = how === 'laid';
      if (how && !filed.length) for (const [x, z, w, d, id] of boxes) filed.push(solids.box(...pen.world(x, z), w, d, LOT.yaw, id === 'table' ? 0.8 : 0.45, id));
      else if (!how) while (filed.length) solids.drop(filed.pop());
    },
  };
}
