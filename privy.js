/* privy.js — the toilet, at the farm end of the long house.
 *
 * She goes to the door, it opens, she goes in, and it shuts behind her. That is
 * all there is to be seen: whoever is looking stays out in the yard in front of
 * a shut door, as they would. She comes out when she is asked to, when somebody
 * takes hold of the stick, or when there is something for her to do. Nothing in
 * the game makes her go, and nothing counts how long it has been.
 *
 * Where she is while it goes on is worked out here, on the yard's plan (plot.js);
 * scene.js puts her there, and hides her for as long as the door is shut.
 */
import * as THREE from 'three';
import { madeOf } from './surfaces.js';
import { made } from './farmyard.js';
import { PLAN, inYard } from './plot.js';

const { long: L } = PLAN;
/** The door: its middle on the line of the posts, half its width, how high. */
const DOOR = { x: L.x - L.w / 2 + 0.1, z: (L.z - L.d / 2 + L.ends.toilet) / 2, half: 0.38, high: 1.84 };
/** Where she stands in front of it, and where she is when she is in. */
export const PRIVY_FRONT = inYard({ x: DOOR.x - 0.95, z: DOOR.z });
const IN = inYard({ x: DOOR.x + 1.0, z: DOOR.z });
const TOWARDS = Math.PI / 2; // which way she faces, going in
const PACE = 1.25;
const OPENS = 0.38; // seconds
const LEAST = 1.6; // that she is in there

const PAINT = '#7f9a8c';
const LEDGE = '#738d80';
madeOf('wood', PAINT, LEDGE);

/** The door by itself: it hangs on its left, seen from the yard, and opens in. */
function leafOf(material) {
  const mesh = made('privy-door', material, 967, (pen) => {
    const [w, h] = [DOOR.half * 2, DOOR.high];
    pen.box(w / 2, 0.02, 0, w, h, 0.05, PAINT);
    for (const y of [0.27, 0.97, 1.54]) {
      pen.box(w / 2, y, 0.035, w - 0.06, 0.11, 0.03, LEDGE, 'B');
      pen.box(w / 2, y, -0.035, w - 0.06, 0.11, 0.03, LEDGE, 'B');
    }
    // A heart cut in it, for a window.
    const heart = pen.from(w / 2, 0);
    const edge = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [0.0052 * 16 * Math.sin(a) ** 3, 1.29 + 0.0052 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 0.0265];
    });
    edge.forEach((p, i) => heart.tri([0, 1.3, 0.0265], edge[(i + 1) % 24], p, '#232a2c'));
    for (const s of [1, -1]) pen.box(w - 0.09, 0.9, s * 0.055, 0.03, 0.12, 0.03, '#8f9498');
  });
  const at = inYard(DOOR);
  mesh.position.set(at.x - 0.02, 0.08, at.z - DOOR.half);
  mesh.rotation.y = -Math.PI / 2;
  return mesh;
}

/** `says(what)` is told of 'latch' and 'water' as they are to be heard. */
export function buildPrivy(material, { says = () => {} } = {}) {
  const leaf = leafOf(material);
  let part = null; // to, in, shut, there, open, out, close
  let t = 0; let open = 0; let leave = false;
  const next = (to) => { part = to; t = 0; };
  /** One step towards `to` from `p`; true when it is there. */
  function towards(p, to, dt) {
    const [dx, dz] = [to.x - p.x, to.z - p.z]; const far = Math.hypot(dx, dz); const by = PACE * dt;
    if (far <= by) { p.x = to.x; p.z = to.z; return true; }
    p.x += (dx / far) * by; p.z += (dz / far) * by; p.yaw = Math.atan2(dx, dz); return false;
  }
  function swing(want, dt) {
    if (open === want) return true;
    open = want > open ? Math.min(want, open + dt / OPENS) : Math.max(want, open - dt / OPENS);
    const k = open * open * (3 - 2 * open);
    leaf.rotation.y = -Math.PI / 2 + 1.62 * k;
    return open === want;
  }
  return {
    leaf,
    /** She has been sent, from wherever she is in front of it. */
    go() { if (part && part !== 'close') return false; next('to'); leave = false; return true; },
    /** And is wanted out of it again. */
    out() { if (!this.on) return false; leave = true; return true; },
    /** Is she being seen to by this, and not by her own legs? */
    get on() { return part !== null && part !== 'close'; },
    /** Is she where nobody can see her? */
    get hidden() { return part === 'there' || part === 'open'; },
    /** Has she been in there long enough to be asked? */
    get done() { return part === 'there' && t > LEAST; },
    /** `p` is { x, z, yaw } and is moved. True for as long as she is walking. */
    step(dt, p) {
      if (!part) return false;
      t += dt;
      if (part === 'to') {
        if (leave) { next('close'); return false; }
        const there = towards(p, PRIVY_FRONT, dt); if (there) p.yaw = TOWARDS;
        if (swing(1, there || t > 0.3 ? dt : 0) && there) next('in');
        return !there;
      }
      if (part === 'in') { if (!towards(p, IN, dt)) return true; next('shut'); return false; }
      if (part === 'shut') { if (swing(0, dt)) { says('latch'); next('there'); } return false; }
      if (part === 'there') { p.yaw = -TOWARDS; if (leave && t > LEAST) { says('water'); says('latch'); next('open'); } return false; }
      if (part === 'open') { if (swing(1, dt)) next('out'); return false; }
      if (part === 'out') { if (!towards(p, PRIVY_FRONT, dt)) return true; next('close'); return false; }
      if (part === 'close' && swing(0, dt)) part = null;
      return false;
    },
    /** As if she had never been: she is somewhere else altogether. */
    stop() { part = null; leave = false; open = 1; swing(0, 1e3); },
    state: () => ({ part, open, leave }),
  };
}
