/* hive.js — the bees at number 7, in their box at the bottom of the yard.
 *
 * Bondo sells them, at the bazaar (counters.js), and brings them after dark. What they
 * are worth is in deeds.js: a jar every four days, and none in the winter. This is what
 * there is to be seen of them, and it is not fetched before there is any of it.
 *
 * It is a box on legs, painted as they are painted here, with a lid of tin and a board
 * at the door of it. They are out of it from the morning until the light goes, but for
 * the winter, and for rain.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { LOT, PLAN, lotToTown } from './plot.js';
import { madeOf } from './surfaces.js';

const [BLUE, YELLOW, WHITE, TIN, LEGS] = ['#5f8fb0', '#d9a93c', '#e9e6d8', '#a9b0b2', '#6b4a2e'];
madeOf('painted', BLUE, YELLOW, WHITE);
madeOf('sheet', TIN);

const BEES = 18;
const [W, D] = [0.52, 0.46]; // along the front of it, and to the back
const DOOR = 0.42; // how high up they go in
const TAU = Math.PI * 2;

export function buildHive({ materials, solids }) {
  const { x: X, z: Z, yaw } = PLAN.hive;
  const [x, z] = lotToTown(X, Z); const way = LOT.yaw + yaw;
  const group = new THREE.Group(); group.name = 'nino7-hive';

  const blocks = new Blocks(700); const pen = blocks.at(x, z, way).on('solid');
  pen.made('wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) pen.box(a * (W / 2 - 0.05), 0, b * (D / 2 - 0.05), 0.05, 0.36, 0.05, LEGS);
  pen.made('painted');
  // Where they live, and over it where the honey is, which is what is taken off.
  pen.box(0, 0.36, 0, W, 0.31, D, BLUE, 'B');
  pen.box(0, 0.67, 0, W + 0.02, 0.018, D + 0.02, WHITE, 'B');
  pen.box(0, 0.688, 0, W, 0.2, D, YELLOW);
  for (const [y, hex] of [[0.5, WHITE], [0.77, WHITE]]) for (const e of [-1, 1]) pen.box(e * (W / 2 + 0.008), y, 0, 0.02, 0.05, 0.16, hex, 'B'); // to lift them by
  pen.made('plain');
  pen.box(0, DOOR - 0.022, D / 2, 0.3, 0.026, 0.012, '#1d1712', 'k'); // the door
  pen.made('painted'); pen.box(0, 0.375, D / 2 + 0.07, 0.36, 0.018, 0.15, WHITE, 'B'); // and the step before it
  pen.made('sheet'); pen.box(0, 0.888, 0, W + 0.08, 0.045, D + 0.08, TIN, 'B');
  pen.made('plain').drum(0.05, 0.933, -0.03, 0.085, 0.07, 0.06, '#8b8a82', 7); // so that the wind leaves it on
  const box = blocks.build({ solid: materials.near });
  box.children.forEach((m) => { m.castShadow = m.receiveShadow = true; });
  group.add(box);
  const solid = solids.box(x, z, W, D, way, 1, 'hive');
  const out = solid.x;

  const body = new THREE.OctahedronGeometry(0.0068, 0).scale(0.85, 0.85, 1.6);
  const bees = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: '#5a3a10', roughness: 0.8 }), BEES);
  bees.frustumCulled = false; bees.name = 'bees';
  group.add(bees);

  const [s, c] = [Math.sin(way), Math.cos(way)];
  const [m, q, one, at, on, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  /* Each of them has a round of its own: out over the step, up and away, and in again,
     and what is nearest to the door goes slowest. */
  const place = (i, t, into) => {
    const k = ((i * 0.618) % 1) + t * (0.07 + 0.05 * ((i * 0.37) % 1)); const far = Math.sin((k % 1) * Math.PI) ** 1.6;
    const a = (i * 2.4) % TAU; const wide = 0.5 + 0.9 * ((i * 0.53) % 1);
    const u = far * wide * Math.sin(a + k * 5.1) + 0.1 * Math.sin(t * 5.3 + i * 1.9) * (0.25 + far);
    const v = D / 2 + 0.05 + far * (0.55 + wide * 0.8) + 0.08 * Math.sin(t * 6.1 + i) * far;
    const y = DOOR + far * (0.35 + 0.75 * ((i * 0.29) % 1)) + 0.05 * Math.sin(t * 7.7 + i * 2.3) * (0.2 + far);
    return into.set(x + u * c + v * s, y, z - u * s + v * c);
  };
  let since = 0; let flying = false;
  return {
    group,
    /** Whether there is one, and whether they are out; for whoever is near enough to see it. */
    update(there, now, dt) {
      group.visible = there; solid.x = there ? out : 1e6;
      const near = there && Math.hypot(now.her.x - x, now.her.z - z) < 24;
      flying = near && now.season !== 'winter' && now.hour > 7.5 && now.hour < 20 && now.sunAlt > 0.02 && now.rain < 0.15;
      bees.visible = flying;
      if (!flying) return;
      since += Math.min(dt, 0.1);
      for (let i = 0; i < BEES; i += 1) { place(i, since, at); place(i, since + 0.05, on); m.lookAt(on, at, up); q.setFromRotationMatrix(m); bees.setMatrixAt(i, m.compose(at, q, one)); }
      bees.instanceMatrix.needsUpdate = true;
    },
    state: () => ({ there: group.visible, flying, x, z }),
  };
}
