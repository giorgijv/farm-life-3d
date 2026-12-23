import * as THREE from 'three';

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
