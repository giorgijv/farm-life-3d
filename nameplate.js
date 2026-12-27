/* nameplate.js — what the farm is called, where it is to be read: on a board over the
 * gate of number 7, and on another over the stall at the bazaar, once there is one of
 * their own there.
 *
 * Both are the town hall's to give (counters.js), and what is written on them is whatever
 * somebody has thought of. Until there is one or the other this is not even fetched.
 *
 * The one at the gate hangs from a frame of its own, behind the posts that are there: it
 * is high enough for a van, and the wind may have it.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { tube } from './fittings.js';
import { LOT, PLAN } from './plot.js';
import { madeOf } from './surfaces.js';

const WHITE = '#eef0ec';
const OAK = '#6b4a2e';
madeOf('wood', OAK);

const [W, H] = [640, 144];
/** What is painted on it: the name as large as there is room for, and a sprig at each end. */
function written(text, under = '') {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#4a5f3c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i += 1) { g.fillStyle = i % 2 ? 'rgba(20,30,10,0.10)' : 'rgba(230,240,200,0.05)'; g.fillRect(0, (i * 37) % H, W, 1 + (i % 3)); }
  g.strokeStyle = '#f0e6c8'; g.lineWidth = 4; g.strokeRect(9, 9, W - 18, H - 18);
  for (const e of [-1, 1]) { // a vine leaf, and what hangs under it
    const x = W / 2 + e * (W / 2 - 52); g.fillStyle = '#a9c878';
    for (const [a, b, r] of [[0, -16, 13], [-12, -6, 11], [12, -6, 11], [0, 0, 12]]) { g.beginPath(); g.arc(x + a, 58 + b, r, 0, 7); g.fill(); }
    g.fillStyle = '#c99ad0'; for (const [a, b] of [[-9, 0], [0, 0], [9, 0], [-5, 9], [5, 9], [0, 18]]) { g.beginPath(); g.arc(x + a, 80 + b, 5.4, 0, 7); g.fill(); }
  }
  const put = (what, y, most, size) => {
    let s = size; do { g.font = `600 ${s}px Georgia, "Noto Serif Georgian", "Times New Roman", serif`; s -= 2; } while (g.measureText(what).width > most && s > 12);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(15,20,5,0.5)'; g.fillText(what, W / 2 + 2, y + 3); g.fillStyle = '#fbf3da'; g.fillText(what, W / 2, y);
  };
  put(text, under ? H * 0.42 : H * 0.52, W - 190, 66);
  if (under) put(under, H * 0.76, W - 220, 26);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

export function buildBoards({ materials }) {
  const group = new THREE.Group(); group.name = 'nameplates';
  const wood = (draw, yaw, x, z) => {
    const b = new Blocks(500); draw(b.at(x, z, yaw).on('solid')); const g = b.build({ solid: materials.near });
    g.children.forEach((m) => { m.castShadow = m.receiveShadow = true; }); return g;
  };
  /** One of them: the wood of it, and the two sides, `long` by `long / 4.4`. */
  function board({ x, y, z, yaw, long, more, both }) {
    const one = new THREE.Group(); const high = (long * H) / W;
    one.add(wood((pen) => { pen.made('wood'); pen.box(0, y - high / 2 - 0.03, 0, long + 0.06, high + 0.06, 0.05, OAK, 'B'); more?.(pen, high); }, yaw, x, z));
    const paint = new THREE.MeshStandardMaterial({ roughness: 0.72 });
    for (const e of both ? [0, 1] : [0]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(long, high), paint); const a = yaw + e * Math.PI;
      face.position.set(x + Math.sin(a) * 0.029, y, z + Math.cos(a) * 0.029); face.rotation.y = a; face.receiveShadow = true; one.add(face);
    }
    one.visible = false; group.add(one);
    return {
      say: (text, under) => { one.visible = !!text; if (!text) return; paint.map?.dispose(); paint.map = written(text, under); paint.needsUpdate = true; },
      where: () => (one.visible ? { x, y, z, yaw, low: y - high / 2 - 0.03 } : null),
    };
  }

  const { gate } = PLAN; const mid = (gate.x0 + gate.x1) / 2; const half = (gate.x1 - gate.x0) / 2;
  const at = new THREE.Vector3(mid, 0, gate.z - 0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), LOT.yaw);
  const [TOP, Y] = [3.12, 2.72];
  const over = board({
    x: LOT.x + at.x, z: LOT.z + at.z, y: Y, yaw: LOT.yaw, long: 2.3, both: true,
    more: (pen, high) => {
      pen.made('painted');
      for (const e of [-1, 1]) {
        pen.drum(e * half, 0, 0, 0.045, 0.04, TOP + 0.1, WHITE, 8); pen.ball(e * half, TOP + 0.15, 0, 0.07, 0.07, 0.07, WHITE);
        tube(pen, [e * half, TOP - 0.5, 0], [e * (half - 0.16), TOP - 0.18, 0], 0.016, WHITE, 5); tube(pen, [e * (half - 0.16), TOP - 0.18, 0], [e * (half - 0.5), TOP, 0], 0.016, WHITE, 5);
        pen.box(e * 0.95, Y + high / 2 + 0.02, 0, 0.018, TOP - Y - high / 2 - 0.02, 0.018, '#5b5f5c');
      }
      pen.box(0, TOP, 0, half * 2, 0.05, 0.05, WHITE, 'B');
    },
  });

  let stall = null; let is = '';
  /** What is written on them: the name, and the stall that is theirs, or none of either. */
  function say(name, theirs) {
    const now = `${name}/${theirs?.x}`; if (now === is) return; is = now;
    over.say(name);
    if (theirs && !stall) {
      const [s, c] = [Math.sin(theirs.yaw), Math.cos(theirs.yaw)];
      stall = board({ x: theirs.x + s * 1.0, z: theirs.z + c * 1.0, y: 2.26, yaw: theirs.yaw, long: 2.1, more: (pen, high) => { for (const e of [-1, 1]) pen.box(e * 0.8, 1.98, -0.05, 0.05, high + 0.2, 0.04, OAK); } });
    }
    stall?.say(theirs ? name || 'St. Nino Street 7' : '', name ? 'St. Nino Street 7' : '');
  }
  return { group, say, state: () => ({ is, gate: over.where(), stall: stall?.where() ?? null }) };
}
