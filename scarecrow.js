/* scarecrow.js — one of straw by the beds of number 7, in the uniform of the Farm City
 * police (counters.js). What it is good for is in script.js: while it is new, the crows
 * go next door. This is what there is to be seen of it, and it is not fetched before.
 *
 * Two poles, a sack with a face on it, and a jacket that was somebody's for eleven years.
 * One arm is up. Somebody has given it a glove, so that it can be seen from the air.
 */
import * as THREE from 'three';
import { Blocks } from './blocks.js';
import { LOT, PLAN, lotToTown } from './plot.js';

const [BLUE, DARK, STRAW, SACK, POLE, BRASS, WHITE, INK] = ['#2f4466', '#1f2a3c', '#d8b85a', '#cdb487', '#7a5a38', '#c9a227', '#f1efe8', '#2a231c'];
export const HIGH = 1.12; // how far up its middle is

export function buildScarecrow({ materials }) {
  const { x: X, z: Z, yaw } = PLAN.scarecrow;
  const [x, z] = lotToTown(X, Z); const way = LOT.yaw + yaw;
  const group = new THREE.Group(); group.name = 'nino7-scarecrow'; group.position.set(x, 0, z); group.rotation.y = way;

  /* What stands in the ground, and what the wind has of it. */
  const part = (make) => { const blocks = new Blocks(700); make(blocks.at(0, 0, 0).on('solid')); const box = blocks.build({ solid: materials.near }); box.children.forEach((m) => { m.castShadow = m.receiveShadow = true; }); return box; };
  const limb = (pen, [ax, ay], [bx, by], r0, r1, hex, sides = 9) => {
    const [dx, dy] = [bx - ax, by - ay]; const l = Math.hypot(dx, dy); const [px, py] = [-dy / l, dx / l];
    const at = (i, end) => { const t = (i / sides) * Math.PI * 2; const r = end ? r1 : r0; const [ox, oy] = end ? [bx, by] : [ax, ay]; return [ox + px * Math.cos(t) * r, oy + py * Math.cos(t) * r, Math.sin(t) * r]; };
    for (let i = 0; i < sides; i += 1) pen.quad(at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0), hex);
  };
  const tuft = (pen, px, py, pz, down, n = 9, wide = 0.05) => { for (let i = 0; i < n; i += 1) { const t = (i / n) * Math.PI * 2; const [a, b] = [Math.cos(t) * wide, Math.sin(t) * wide]; const far = 0.1 + 0.05 * ((i * 0.37) % 1); pen.tri([px + a * 0.5, py, pz + b * 0.5], [px + a * 0.5 + 0.012, py, pz + b * 0.5 + 0.012], [px + a * 1.5 + down[0] * far, py + down[1] * far, pz + b * 1.5], STRAW); pen.tri([px + a * 0.5 + 0.012, py, pz + b * 0.5 + 0.012], [px + a * 0.5, py, pz + b * 0.5], [px + a * 1.5 + down[0] * far, py + down[1] * far, pz + b * 1.5], STRAW); } };

  group.add(part((pen) => { pen.made('wood').drum(0, -0.2, 0, 0.035, 0.03, HIGH + 0.55, POLE, 8); }));
  const top = new THREE.Group(); top.position.y = HIGH; group.add(top);
  top.add(part((pen) => {
    pen.made('wood').box(0, 0.27, -0.02, 1.02, 0.045, 0.045, POLE);
    // The jacket, buttoned up, and what there is of him under it.
    pen.made('cloth').drum(0, -0.3, 0, 0.21, 0.165, 0.36, BLUE, 12).drum(0, 0.06, 0, 0.165, 0.2, 0.2, BLUE, 12).drum(0, 0.26, 0, 0.2, 0.075, 0.1, BLUE, 12);
    pen.made('plain').drum(0, -0.02, 0, 0.176, 0.174, 0.05, DARK, 12, false).box(0, -0.018, 0.175, 0.06, 0.046, 0.012, BRASS);
    for (let i = 0; i < 4; i += 1) pen.box(0, 0.06 + i * 0.062, 0.166 + i * 0.008, 0.022, 0.022, 0.014, BRASS);
    pen.box(0.095, 0.16, 0.166, 0.055, 0.07, 0.014, BRASS); // number one, because there is no other
    // Sleeves: the one along the pole and hanging down at the elbow, the other up.
    pen.made('cloth'); limb(pen, [-0.13, 0.28], [-0.44, 0.27], 0.075, 0.062, BLUE); limb(pen, [-0.43, 0.29], [-0.47, -0.02], 0.062, 0.06, BLUE); limb(pen, [0.13, 0.28], [0.42, 0.27], 0.075, 0.064, BLUE); limb(pen, [0.41, 0.25], [0.45, 0.58], 0.064, 0.058, BLUE);
    pen.made('plain'); tuft(pen, -0.47, -0.02, 0, [0, -1]); tuft(pen, 0, -0.29, 0, [0, -1], 16, 0.13); for (const e of [-1, 1]) limb(pen, [e * 0.085, -0.24], [e * 0.1, -0.74], 0.092, 0.075, DARK); for (const e of [-1, 1]) tuft(pen, e * 0.1, -0.73, 0, [0, -1], 8, 0.05);
    pen.box(0.455, 0.57, 0, 0.09, 0.1, 0.03, WHITE); for (let i = 0; i < 4; i += 1) pen.box(0.42 + i * 0.024, 0.67, 0, 0.019, 0.075 - Math.abs(i - 1.5) * 0.012, 0.024, WHITE); pen.box(0.397, 0.6, 0, 0.026, 0.05, 0.024, WHITE);
    // A sack, tied off, and somebody has taken trouble over the eyebrows.
    pen.drum(0, 0.34, 0, 0.07, 0.06, 0.05, STRAW, 10).globe(0, 0.5, 0, 0.115, 0.135, 0.11, SACK, { sides: 14, rings: 9 });
    for (const e of [-1, 1]) { pen.box(e * 0.042, 0.513, 0.098, 0.022, 0.022, 0.014, INK); pen.box(e * 0.045, 0.547, 0.095, 0.046, 0.011, 0.014, INK); pen.box(e * 0.034, 0.462, 0.098, 0.052, 0.018, 0.014, '#6b4a2a'); } pen.box(0, 0.478, 0.106, 0.024, 0.032, 0.016, '#b89a68');
    // And the cap, which is what does it.
    pen.drum(0, 0.575, 0, 0.122, 0.118, 0.045, DARK, 16, false).drum(0, 0.62, -0.004, 0.118, 0.158, 0.05, BLUE, 16).box(0, 0.572, 0.128, 0.17, 0.012, 0.075, '#14161a').box(0, 0.6, 0.12, 0.04, 0.04, 0.012, BRASS);
  }));

  let since = 0;
  return {
    group,
    /** Whether there is one; and how the wind has it, which is not much of a wind. */
    update(there, now, dt) {
      group.visible = there; if (!there) return;
      since += Math.min(dt, 0.1); const much = 0.02 + 0.05 * Math.min(1, now.rain ?? 0);
      top.rotation.set(Math.sin(since * 1.1) * much * 0.6, Math.sin(since * 0.7) * much * 2, Math.sin(since * 1.7) * much);
    },
    state: () => ({ there: group.visible, x, z, lean: top.rotation.z }),
  };
}
