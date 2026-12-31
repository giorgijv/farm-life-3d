import * as THREE from 'three';
import { around } from './blocks.js';

/** The same mesh with `pits` left out of it, each a ring of corners [x, z]. */
export function dugOut(geometry, pits) {
  const { index, attributes } = geometry; const [names, had] = [Object.keys(attributes), attributes.position.count];
  const more = names.map(() => []); const kept = []; let n = had;
  const point = (i) => [attributes.position.getX(i), attributes.position.getZ(i), ...names.flatMap((k) => Array.from({ length: attributes[k].itemSize }, (_, c) => attributes[k].array[i * attributes[k].itemSize + c]))];
  for (let t = 0; t < index.count; t += 3) {
    const three = [0, 1, 2].map((k) => index.array[t + k]);
    const left = around(three.map(point), pits);
    if (!left) { kept.push(...three); continue; }
    for (const p of left.flat()) { let at = 2; names.forEach((k, i) => { more[i].push(...p.slice(at, at += attributes[k].itemSize)); }); kept.push(n); n += 1; }
  }
  names.forEach((k, i) => { const { array, itemSize } = attributes[k]; const all = new Float32Array(n * itemSize); all.set(array); all.set(more[i], had * itemSize); geometry.setAttribute(k, new THREE.BufferAttribute(all, itemSize)); });
  return geometry.setIndex(kept);
}

/** A wide flat mesh cut into squares `side` across, so that only the ones in
    the picture are drawn. They share the one set of points, which can still be
    repainted as one, and between them they are exactly the same triangles.
    Returns a geometry for each. */
export function inSquares(geometry, side) {
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const squares = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    const k = `${Math.floor((p.getX(a) + p.getX(b) + p.getX(c)) / 3 / side)},${Math.floor((p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3 / side)}`;
    if (!squares.has(k)) squares.set(k, []);
    squares.get(k).push(a, b, c);
  }
  const at = new THREE.Vector3();
  return [...squares.values()].map((some) => {
    const geo = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) geo.setAttribute(name, attribute);
    geo.setIndex(some);
    // Its own bounds, not those of all the points it could have used.
    geo.boundingBox = new THREE.Box3();
    for (const i of some) geo.boundingBox.expandByPoint(at.fromBufferAttribute(p, i));
    geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
    return geo;
  });
}
