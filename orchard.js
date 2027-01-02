/* orchard.js — what comes off the trees in the yard at number 7 (plot.js has where they
 * stand, and nino7.js has them in leaf, in flower, in fruit and bare).
 *
 * Each in its time, once a day, and no more of it than a bowl: the rest is higher up, and
 * for the birds. It goes into her bag, to be eaten, or to be put by for the winter
 * (recipes.js). She does it with her own two hands, the one holding the bowl.
 *
 * It comes with the rest that is not in the first picture (outthere.js).
 */
import * as THREE from 'three';
import { armsTo } from './reach.js';

/** `in`, when there is any; `n`, how much is a day's picking; and `ink`, what it looks like in the bowl. */
export const FRUIT = {
  cherry: { emoji: '🍒', what: 'cherries', in: ['summer'], n: 2, ink: '#b3182c', r: 0.014 },
  plum: { emoji: '🟣', what: 'plums', in: ['summer'], n: 2, ink: '#c4552e', r: 0.02 },
  peach: { emoji: '🍑', what: 'peaches', in: ['summer'], n: 2, ink: '#e8955c', r: 0.03 },
  fig: { emoji: '🟤', what: 'figs', in: ['summer'], n: 2, ink: '#5a3a58', r: 0.022 },
  apple: { emoji: '🍎', what: 'apples', in: ['autumn'], n: 2, ink: '#c9382c', r: 0.033 },
  pear: { emoji: '🍐', what: 'pears', in: ['autumn'], n: 2, ink: '#c8b548', r: 0.033 },
  quince: { emoji: '🟡', what: 'quinces', in: ['autumn'], n: 2, ink: '#e6c02e', r: 0.036 },
  pomegranate: { emoji: '🔴', what: 'pomegranates', in: ['autumn'], n: 2, ink: '#b8352c', r: 0.035 },
  persimmon: { emoji: '🟠', what: 'persimmons', in: ['autumn', 'winter'], n: 3, ink: '#f07a1e', r: 0.033 },
};
const TIMES = 3; const TAKES = 0.95; // how often she reaches up, and how long that is, seconds
const MOST = 9;

export function buildOrchard({ bridge, wears }) {
  const lit = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const group = new THREE.Group(); group.name = 'a bowl of it'; const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.06, 0.07, 18, 1, true), lit('#8a5a34')); const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 18), lit('#7a4c2a')); floor.position.y = -0.033;
  const fruit = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), lit('#ffffff'), MOST + 1); fruit.frustumCulled = false; fruit.name = 'picked'; const dish = new THREE.Group(); dish.add(bowl, floor); group.add(dish, fruit);
  let on = null; const m = new THREE.Matrix4(); const hands = [[0.1, 1.05, 0.3], [-0.14, 1.1, 0.28]];
  const season = () => bridge.currentSeason(); const today = () => bridge.getState().day;
  const over = () => { const p = bridge.kept().picked; return p?.day === today() ? p.of : []; };
  const there = (sort) => !!FRUIT[sort]?.in.includes(season());
  function stop() { on = null; group.removeFromParent(); }
  /** Her hands: the left with the bowl before her, and the right up into the leaves and down again. */
  function reached() {
    const k = on ? (on.t / TAKES) % 1 : 0; const up = on ? Math.sin(Math.PI * Math.min(1, k * 1.25)) ** 0.8 : 0; const i = on ? Math.floor(on.t / TAKES) : 0; const aside = [0.02, 0.16, -0.08][i % 3];
    const [l, r] = hands; l[0] = 0.11; l[1] = 1.06 + 0.015 * up; l[2] = 0.3; r[0] = -0.1 - aside * up; r[1] = 1.16 + 0.86 * up; r[2] = 0.27 + 0.08 * up; return hands;
  }
  function show() {
    const f = FRUIT[on.sort]; const [l, r] = reached(); dish.position.set(0.02, l[1] + 0.03, l[2] + 0.06); const k = (on.t / TAKES) % 1; const n = Math.min(MOST, Math.floor((Math.floor(on.t / TAKES) + (k > 0.8 ? 1 : 0)) * (MOST / TIMES)));
    for (let i = 0; i < n; i += 1) { const a = i * 2.4; const q = 0.062 * Math.sqrt((i + 0.4) / MOST) * 1.05; const s = Math.max(0.016, f.r * 0.8); m.makeScale(s, s, s).setPosition(0.02 + Math.cos(a) * q, dish.position.y - 0.02 + 0.03 * (1 - (q / 0.07) ** 2) + s * 0.5, dish.position.z + Math.sin(a) * q); fruit.setMatrixAt(i, m); }
    let all = n; if (k > 0.42 && k < 0.8) { m.makeScale(f.r, f.r, f.r).setPosition(r[0] + 0.01, r[1] + 0.05, r[2] + 0.075); fruit.setMatrixAt(all, m); all += 1; }
    fruit.count = all; fruit.instanceMatrix.needsUpdate = true; fruit.material.color.set(f.ink);
  }
  return {
    /** Whether there is any on it that she has not had today. */
    ripe: (sort) => there(sort) && !over().includes(sort),
    label: (sort) => `${FRUIT[sort].emoji} Pick some ${FRUIT[sort].what}`,
    on: () => !!on, view: () => on?.view ?? null,
    /** Before the tree, which is `yaw` from where she stands; and that is looked at from the side, or there is only her back, or only the tree. */
    start(sort, yaw, { x, z }) {
      if (on || !this.ripe(sort)) return false; const f = FRUIT[sort];
      if (!bridge.orchard.room(sort)) { bridge.announce(`${f.emoji} There is no more room for ${f.what} in your bag. They have to be eaten first, or cooked.`); return true; }
      on = { sort, yaw, t: 0, view: { x, z, yaw, off: 0.6 } }; wears().add(group); show(); return true;
    },
    /** Which way she looks at it; or null when it is over, or she would rather be off. */
    step(dt, off) {
      if (!on) return null; if (off && on.t > 0.25) { stop(); return null; }
      on.t += Math.min(dt, 0.1); if (on.t >= TIMES * TAKES) { const { sort } = on; stop(); const f = FRUIT[sort]; const n = bridge.orchard.pick(sort, f.n); if (n) bridge.announce(`${f.emoji.repeat(n)} Into your bag. The rest of them are higher up, and for the birds.`); return null; }
      show(); return on.yaw;
    },
    hands: reached,
    arms(body) { armsTo(body, reached()); },
    sway: () => [0, -0.42 * Math.sin(Math.PI * Math.min(1, ((on?.t ?? 0) / TAKES % 1) * 1.25))], // up at what she is after
    state: () => ({ on: on?.sort ?? null, t: on?.t ?? 0, hands: reached().map((h) => h.slice()), held: on ? fruit.count : 0, ripe: Object.keys(FRUIT).filter((s) => there(s) && !over().includes(s)) }),
  };
}
