/* chichilaki.js — the shaved tree that stands in a Georgian house at New Year.
 *
 * A dried rod of hazel or walnut is shaved from the bottom up, and not one of the shavings
 * is cut off: they are left hanging by their top ends, one round of them over another, each
 * as thin as paper and curled up where the knife came out. On it there is what there is:
 * dried fruit, a few berries on a thread. It is burnt when the holidays are over.
 *
 * One shape, for the one in her room (indoors.js) and the ones that are for sale
 * (newyear.js); `tall` is in metres, and it stands on nought.
 */
import * as THREE from 'three';

const WOOD = ['#f3e8cd', '#efe0bf', '#f8f0dc', '#e9d8b4'];
const FRUIT = ['#b8502a', '#d98a2b', '#8c2f2a'];

export function shaved(tall = 1.4, seed = 1) {
  let t = seed * 7919 + 13; const r = () => { t = (t * 16807) % 2147483647; return t / 2147483647; }; const range = (a, b) => a + (b - a) * r();
  const [pos, nor, col] = [[], [], []]; const c = new THREE.Color(); const [a, b, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const tri = (p, q, s, ink, k = 1) => {
    n.crossVectors(a.fromArray(q).sub(b.fromArray(p)), b.fromArray(s).sub(new THREE.Vector3(...p))).normalize();
    for (const v of [p, q, s]) { pos.push(...v); nor.push(n.x, n.y, n.z); col.push(ink.r * k, ink.g * k, ink.b * k); }
  };
  const quad = (p, q, s, u, ink, k) => { tri(p, q, s, ink, k); tri(p, s, u, ink, k); };
  const drum = (x, y, z, r0, r1, h, hex, sides = 7) => {
    c.set(hex); const at = (i, q, v) => { const f = (i / sides) * Math.PI * 2; return [x + Math.cos(f) * q, v, z + Math.sin(f) * q]; };
    for (let i = 0; i < sides; i += 1) { quad(at(i, r0, y), at(i, r1, y + h), at(i + 1, r1, y + h), at(i + 1, r0, y), c); tri([x, y + h, z], at(i + 1, r1, y + h), at(i, r1, y + h), c); }
  };
  // What it stands in, and the rod: dark as far as it was left with its bark on.
  drum(0, 0, 0, 0.085 * tall, 0.075 * tall, 0.045 * tall, '#8a5f3b', 9); drum(0, 0.045 * tall, 0, 0.017 * tall, 0.015 * tall, 0.17 * tall, '#6f5138', 6); drum(0, 0.215 * tall, 0, 0.014 * tall, 0.008 * tall, 0.785 * tall, '#ead9b6', 6);
  const ROUNDS = 11; const BITS = 7;
  for (let k = 0; k < ROUNDS; k += 1) {
    const f = k / (ROUNDS - 1); const y0 = tall * (0.34 + 0.63 * f); const many = Math.round(17 - 8 * f); const long = tall * (0.33 - 0.2 * f);
    for (let i = 0; i < many; i += 1) {
      const way = ((i + range(-0.3, 0.3)) / many) * Math.PI * 2 + k * 0.7; const [cx, cz] = [Math.cos(way), Math.sin(way)]; const l = long * range(0.8, 1.15); const w = tall * range(0.008, 0.014); const out = range(0.3, 0.46); const curl = range(2.6, 4.4) * (r() < 0.85 ? 1 : -1);
      c.set(WOOD[Math.floor(r() * WOOD.length)]);
      // Out from the rod, over, and down; and the last third of it rolled up on itself.
      let [q, y, lean] = [0.008 * tall, y0, 0.55]; let last = null; const step = l / BITS;
      for (let s = 0; s <= BITS; s += 1) {
        const g = s / BITS; const wide = w * (1 - 0.35 * g); const p = [cx * q - cz * wide, y, cz * q + cx * wide]; const e = [cx * q + cz * wide, y, cz * q - cx * wide];
        if (last) quad(last[0], last[1], e, p, c, 0.8 + 0.25 * g);
        last = [p, e]; lean = g < 0.62 ? 0.55 - (0.55 + Math.PI / 2 - out * 0.5) * Math.min(1, g / 0.34) : lean + curl / (BITS * 0.9); q += Math.cos(lean) * step; y += Math.sin(lean) * step;
      }
    }
  }
  // Dried persimmon and plum on it, and at the top a sprig that is still green.
  for (let i = 0; i < 9; i += 1) { const f = i / 9; const way = i * 2.39996; const q = tall * (0.145 - 0.09 * f); drum(Math.cos(way) * q, tall * (0.3 + 0.58 * f), Math.sin(way) * q, 0.016 * tall, 0.02 * tall, 0.024 * tall, FRUIT[i % 3], 6); }
  c.set('#3f6b35'); for (let i = 0; i < 9; i += 1) { const way = (i / 9) * Math.PI * 2; const [x, z] = [Math.cos(way), Math.sin(way)]; const [q, w, y] = [0.05 * tall, 0.012 * tall, tall * 0.985]; tri([z * w, y, -x * w], [-z * w, y, x * w], [x * q, y + tall * range(0.02, 0.05), z * q], c, range(0.8, 1.2)); }
  for (let i = 0; i < 4; i += 1) { const way = (i / 4) * Math.PI * 2 + 0.4; drum(Math.cos(way) * 0.014 * tall, tall, Math.sin(way) * 0.014 * tall, 0.008 * tall, 0.009 * tall, 0.013 * tall, '#b3241f', 5); }
  const geo = new THREE.BufferGeometry(); for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return geo;
}
