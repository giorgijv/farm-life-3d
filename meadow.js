import * as THREE from 'three';

/* Grass, drawn for what it is to whoever is looking at it.

   The farm has some hundreds of tufts, 132 and 224 triangles each, and as one
   instanced mesh a species they were all drawn whole, all the time: behind
   the camera, and at the far fence, where a tuft is a dozen pixels high. For
   most of the year that was a third of everything on screen, and over half of
   it on a machine that gets them all.

   So each frame they are sorted. Near ones are the model; from NEAR on, the
   same blades cut from three triangles apiece; and those out of the picture
   are not sent. It is one more draw a species and a pass over a few hundred
   points. */
const NEAR = 13;
const REACH = 0.45; // how far any of one gets from its middle

/** The same tuft with each blade a three-sided spike: same place, foot and
    tip, and near enough the same light on it. */
export function plainTuft(geometry) {
  const p = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: p.count }, (_, i) => i);

  // The blades: whatever hangs together.
  const key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const parent = new Map();
  const root = (k) => { let r = k; while (parent.get(r) !== r) r = parent.get(r); return r; };
  for (const i of index) if (!parent.has(key(i))) parent.set(key(i), key(i));
  for (let t = 0; t < index.length; t += 3) {
    const a = root(key(index[t]));
    parent.set(root(key(index[t + 1])), a);
    parent.set(root(key(index[t + 2])), a);
  }
  const blades = new Map();
  for (const i of index) {
    const k = root(key(i));
    if (!blades.has(k)) blades.set(k, new Set());
    blades.get(k).add(i);
  }

  const pos = [];
  const normals = [];
  const v = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
  for (const some of blades.values()) {
    const all = [...some].map(v);
    const light = [...some].reduce((n, i) => n.add(new THREE.Vector3().fromBufferAttribute(nor, i)), new THREE.Vector3());
    const tip = all.reduce((a, b) => (b.y > a.y ? b : a));
    const low = Math.min(...all.map((q) => q.y));
    const foot = all.filter((q) => q.y < low + (tip.y - low) * 0.25);
    const mid = foot.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(foot.length);
    const wide = Math.max(...foot.map((q) => Math.hypot(q.x - mid.x, q.z - mid.z))) * 1.25; // or it looks thinner than it is
    const corner = (k) => {
      const a = (k * Math.PI * 2) / 3;
      return new THREE.Vector3(mid.x + Math.cos(a) * wide, low, mid.z + Math.sin(a) * wide);
    };
    for (let k = 0; k < 3; k += 1) {
      const [a, b] = [corner(k), corner(k + 1)];
      const face = new THREE.Vector3().subVectors(tip, a).cross(new THREE.Vector3().subVectors(b, a)).normalize();
      // As much of the blade's own light as of this side of it.
      const n = face.clone().addScaledVector(light.clone().normalize(), 0.6).normalize();
      for (const q of [a, tip, b]) { pos.push(q.x, q.y, q.z); normals.push(n.x, n.y, n.z); }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (geometry.attributes.uv) out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return out;
}

/** Takes over a finished InstancedMesh of tufts. `far` goes in the scene beside
    it, and `sort(camera)` is for before each picture. */
export function meadow(near) {
  const n = near.count;
  const at = near.instanceMatrix.array.slice();
  const shade = near.instanceColor?.array.slice() ?? null;
  const far = new THREE.InstancedMesh(plainTuft(near.geometry), near.material, n);
  if (shade) far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  for (const m of [near, far]) m.frustumCulled = false; // each tuft is asked about by itself

  const seen = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const ball = new THREE.Sphere(new THREE.Vector3(), REACH);
  function sort(camera) {
    if (!near.visible) return;
    camera.updateMatrixWorld();
    seen.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const e = camera.matrixWorld.elements;
    near.count = 0;
    far.count = 0;
    for (let i = 0; i < n; i += 1) {
      const o = i * 16;
      ball.center.set(at[o + 12], at[o + 13] + 0.15, at[o + 14]);
      if (!seen.intersectsSphere(ball)) continue;
      const to = Math.hypot(ball.center.x - e[12], ball.center.y - e[13], ball.center.z - e[14]) < NEAR ? near : far;
      const j = to.count;
      for (let k = 0; k < 16; k += 1) to.instanceMatrix.array[j * 16 + k] = at[o + k];
      if (shade) for (let k = 0; k < 3; k += 1) to.instanceColor.array[j * 3 + k] = shade[i * 3 + k];
      to.count += 1;
    }
    for (const m of [near, far]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  return { near, far, all: n, sort };
}
