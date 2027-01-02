/* larder.js — what she has put by for the winter: her own jars, on the two boards that were
 * left for them on the shelf by the kitchen door (furnish.js).
 *
 * What is in them is made at the stove (recipes.js, those with a `jar`), and how many there
 * are of each is in `kept.jars` (deeds.js). Each sort has a place of its own, the front of
 * the upper board first, so that one sees from the door what there is none of.
 */
import * as THREE from 'three';
import { RECIPES } from './recipes.js';

export const JARS = RECIPES.filter((r) => r.jar);
const DEEP = 3; const BOARDS = [0.985, 0.685]; // three behind one another, on each of the two
const CLOTH = ['#b8412f', '#f1e7d2', '#3d6d8c', '#d9a93c', '#f1e7d2', '#6c8a3c'];

/** One jar's parts, standing on nought: what is in it, the glass above that, and what it is tied up with. */
export function jarParts(many, name) {
  const lit = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
  const made = (geo, mat, part) => { const m = new THREE.InstancedMesh(geo, mat, many); m.count = 0; m.frustumCulled = false; m.name = `${name} ${part}`; return m; };
  return {
    full: made(new THREE.CylinderGeometry(0.043, 0.041, 1, 14).translate(0, 0.5, 0), lit('#ffffff'), 'full'),
    glass: made(new THREE.CylinderGeometry(0.046, 0.044, 0.1, 14).translate(0, 0.05, 0), lit('#dff0ee', { transparent: true, opacity: 0.28, depthWrite: false }), 'glass'),
    lid: made(new THREE.CylinderGeometry(0.039, 0.05, 0.022, 14).translate(0, 0.111, 0), lit('#ffffff'), 'lid'),
  };
}

/** In the house's own numbers: `x` the middle of the shelf, `z` its back. */
export function buildLarder({ x, z, wide = 0.84 }) {
  const group = new THREE.Group(); group.name = 'her jars'; const parts = jarParts(JARS.length * DEEP * BOARDS.length, 'put by'); group.add(...Object.values(parts));
  const m = new THREE.Matrix4(); const c = new THREE.Color(); let shown = ''; let stand = {};
  return {
    group,
    show(jars = {}) {
      const key = JSON.stringify(jars); if (key === shown) return; shown = key; stand = {}; let n = 0;
      JARS.forEach((r, i) => {
        for (let k = 0; k < Math.min(DEEP * BOARDS.length, jars[r.id] ?? 0); k += 1) {
          const at = [x + ((i + 0.5) / JARS.length - 0.5) * wide, BOARDS[Math.floor(k / DEEP)], z + 0.29 - (k % DEEP) * 0.1]; (stand[r.id] ??= []).push(at);
          m.makeScale(1, 0.088, 1).setPosition(...at); parts.full.setMatrixAt(n, m); parts.full.setColorAt(n, c.set(r.jar));
          m.makeTranslation(...at); parts.glass.setMatrixAt(n, m); parts.lid.setMatrixAt(n, m); parts.lid.setColorAt(n, c.set(CLOTH[i % CLOTH.length])); n += 1;
        }
      });
      for (const p of Object.values(parts)) { p.count = n; p.instanceMatrix.needsUpdate = true; if (p.instanceColor) p.instanceColor.needsUpdate = true; }
    },
    state: () => ({ n: parts.full.count, stand }),
  };
}
