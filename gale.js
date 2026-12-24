/* gale.js — what a hurricane has in the air with it: leaves off every tree in the
 * street, straw, the long dry leaves of the maize, a board or two off somebody's
 * fence and a sheet off somebody's roof. It goes by where she is, for as long as it
 * blows, and is blown into the air again on the other side of her.
 *
 * What it costs is script.js's business, and is settled before this begins.
 */
import * as THREE from 'three';

/* [how many, how long, how wide, how thick, how much it weighs, colours] */
const KINDS = [
  [210, 0.105, 0.070, 0.002, 0.25, ['#5f7a34', '#7d8f3c', '#a88b3a', '#8a6a2c', '#4d6a30']],
  [60, 0.32, 0.012, 0.004, 0.35, ['#d6bd72', '#c7ab5e', '#b89a52']],
  [34, 0.52, 0.060, 0.002, 0.45, ['#b9a865', '#9aa24e', '#cdb978']],
  [5, 0.95, 0.12, 0.022, 1.3, ['#8d7a5e', '#7b6a50', '#97835f']],
  [2, 1.15, 0.72, 0.006, 1.0, ['#8a4230', '#9b9f9c']],
];
const MOST = KINDS.reduce((n, k) => n + k[0], 0);
const REACH = 11; // metres either way of her
const TOP = 7;

export function buildGale({ soft = false } = {}) {
  /* A strip with a curl in it, narrower at its ends, for whatever grew; and a
     board, for whatever was nailed to something. */
  const leaf = new THREE.PlaneGeometry(1, 1, 4, 1).rotateX(-Math.PI / 2); const p = leaf.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); p.setY(i, p.getY(i) + 1.6 * x * x); p.setZ(i, p.getZ(i) * (1 - 2.6 * x * x)); }
  leaf.computeVertexNormals();
  const paint = soft ? new THREE.MeshLambertMaterial({ name: 'gale', side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshStandardMaterial({ name: 'gale', side: THREE.DoubleSide, roughness: 0.85, metalness: 0, toneMapped: false });
  const flat = KINDS.reduce((n, k) => n + (k[4] < 0.9 ? k[0] : 0), 0); // which of them are leaves: the first so many
  const mesh = new THREE.Group(); const sets = [new THREE.InstancedMesh(leaf, paint, flat), new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), paint, MOST - flat)];
  sets.forEach((o, i) => { Object.assign(o, { name: `gale-${i ? 'boards' : 'leaves'}`, frustumCulled: false, castShadow: false }); mesh.add(o); });
  Object.assign(mesh, { name: 'gale', visible: false });
  const set = (i, f) => (i < flat ? f(sets[0], i) : f(sets[1], i - flat));
  const roll = (a, b) => a + Math.random() * (b - a);
  const bits = KINDS.flatMap(([n, l, w, t, heavy, colours]) => Array.from({ length: n }, (_, i) => ({ l, w, t, heavy, colour: colours[i % colours.length], size: roll(0.75, 1.25), at: new THREE.Vector3(), turn: new THREE.Euler(), spin: new THREE.Vector3(), lift: 0, beat: roll(0, 6.28), fast: 1 })));
  const c = new THREE.Color(); bits.forEach((b, i) => set(i, (o, k) => o.setColorAt(k, c.set(b.colour))));
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s = new THREE.Vector3();
  let left = 0; let lasts = 1; let t = 0; let from = 0;

  const strength = () => (left > 0 ? Math.min(1, (lasts - left) / 0.8, left / 2) : 0);
  function put(b, her, across) { // on the side it comes from, or anywhere
    const along = across ? -REACH : roll(-REACH, REACH); const side = roll(-REACH, REACH);
    b.at.set(her.x + Math.sin(from) * along + Math.cos(from) * side, roll(0.1, b.heavy > 0.9 ? 2.6 : TOP), her.z + Math.cos(from) * along - Math.sin(from) * side);
    b.turn.set(roll(0, 6), roll(0, 6), roll(0, 6)); b.spin.set(roll(-9, 9), roll(-5, 5), roll(-9, 9)).divideScalar(0.6 + b.heavy); b.fast = roll(0.75, 1.2); b.lift = roll(-0.6, 0.9);
  }
  return {
    mesh, strength,
    /** The dark it brings: there from the first moment, and the last to go. */
    over: () => (left > 0 ? Math.min(1, left / 4) : 0),
    /** For so many seconds, going the way `towards`. */
    blow(seconds, towards, her) { left = lasts = seconds; from = towards; t = 0; for (const b of bits) { put(b, her, false); b.waits = roll(0, 1.4); } },
    step(dt, her, ground = 0.05) {
      if (left <= 0) { mesh.visible = false; return; }
      left -= dt; t += dt; const k = strength(); const speed = 15 * (0.55 + 0.45 * k);
      bits.forEach((b, i) => {
        b.waits -= dt; const v = (speed * b.fast) / (0.75 + b.heavy * 0.45); const gust = 1 + 0.35 * Math.sin(t * 2.3 + b.beat);
        b.lift += (roll(-9, 9) - b.lift * 1.5 - (b.at.y > TOP ? 3 : 0) - b.heavy * 0.8) * dt;
        b.at.x += Math.sin(from) * v * gust * dt + Math.cos(from) * Math.sin(t * 1.7 + b.beat) * 1.6 * dt; b.at.z += Math.cos(from) * v * gust * dt - Math.sin(from) * Math.sin(t * 1.7 + b.beat) * 1.6 * dt; b.at.y += b.lift * dt;
        const low = ground + 0.06 + 0.2 * b.l; if (b.at.y < low) { b.at.y = low; b.lift = roll(1.2, 3.6); } // and off the ground again
        b.turn.x += b.spin.x * dt; b.turn.y += b.spin.y * dt; b.turn.z += b.spin.z * dt;
        const along = (b.at.x - her.x) * Math.sin(from) + (b.at.z - her.z) * Math.cos(from);
        if (along > REACH && left > 1.2) put(b, her, true);
        const there = b.waits > 0 || along > REACH ? 0 : Math.min(1, (REACH - Math.abs(along)) / 2.5) * Math.min(1, left / 0.8);
        m.compose(b.at, q.setFromEuler(b.turn), s.set(b.l, i < flat ? b.l * 0.35 : b.t, b.w).multiplyScalar(b.size * Math.max(there, 1e-4))); set(i, (o, k) => o.setMatrixAt(k, m));
      });
      for (const o of sets) o.instanceMatrix.needsUpdate = true;
      mesh.visible = true;
    },
    state: () => ({ blowing: left > 0, left, strength: strength(), bits: MOST, near: bits.filter((b) => b.waits <= 0 && Math.abs(b.at.y) < TOP + 2).length }),
  };
}
