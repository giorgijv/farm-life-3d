/* reach.js — the doll's hands where they are wanted. An arm is two lengths and a bend, and
 * there is one way for them to end there. (A figure has that in bodies.js.) */
import * as THREE from 'three';

const goal = new THREE.Vector3();
/** `hands` is where her two wrists belong, on her own ground: the left, and the right. */
export function armsTo({ object, limbs }, hands) {
  for (const [side, to] of hands.entries()) {
    const { shoulder, elbow, wrist } = limbs[side ? 'R' : 'L']; shoulder.parent.updateWorldMatrix(true, false);
    const v = shoulder.parent.worldToLocal(object.localToWorld(goal.fromArray(to))).sub(shoulder.position); const [a, b] = [-elbow.position.y, -wrist.position.y];
    const bend = Math.acos(Math.max(-1, Math.min(0.999, (v.lengthSq() - a * a - b * b) / (2 * a * b)))); const down = -a - b * Math.cos(bend); const out = Math.asin(Math.max(-1, Math.min(1, -v.x / down)));
    shoulder.rotation.set(Math.atan2(v.z, v.y) - Math.atan2(b * Math.sin(bend), Math.cos(out) * down), 0, out); elbow.rotation.set(-bend, 0, 0);
  }
}
