/* cook.js — cooking in the half basement, at the table and at the gas (furnish.js).
 *
 * One chooses a dish, and then there is one thing to do at a time, all of it with one
 * button: cut, knead, stir, and take it off when it is done (recipes.js says what and for
 * how long). What goes in is only used up when it has been cooked, so whoever steps
 * back in the middle has lost nothing by it.
 *
 * It comes when somebody is first by the oven, and is in nobody's first picture. scene.js
 * puts her where she is wanted (`go`) and says when she is there (`there`); where her
 * hands belong is asked of this (`hands`), and it lays out what she has under them.
 */
import * as THREE from 'three';
import { jarParts } from './larder.js';
import { armsTo } from './reach.js';
import { RECIPES, cameOut, judge } from './recipes.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seconds = () => performance.now() / 1000;
const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };

/* -------------------------------------------------------------------- */
/* What it sounds like                                                    */
/* -------------------------------------------------------------------- */

export function buildKitchenSounds(sound) {
  let on = null; let bus = null; let noise = null; let pan = null;
  const ready = () => {
    const { ctx, volume } = sound(); if (!ctx || volume <= 0) return null;
    if (ctx !== on) {
      on = ctx; pan = null; bus = ctx.createGain(); bus.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    }
    bus.gain.value = volume * 0.5; return ctx;
  };
  const puff = (ctx, [type, f, q], loud, long, late = 0) => {
    const t = ctx.currentTime + late; const s = ctx.createBufferSource(); s.buffer = noise; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * 1.5, long + 0.05);
  };
  const knock = (ctx, f, loud, long) => { const t = ctx.currentTime; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.3, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(bus); o.start(t); o.stop(t + long + 0.03); };
  return {
    /** A knife through something and on to the board. */
    cut() { const ctx = ready(); if (!ctx) return; puff(ctx, ['bandpass', 3000, 0.7], 0.3, 0.03); knock(ctx, 240 + Math.random() * 60, 0.3, 0.05); puff(ctx, ['bandpass', 1000, 0.9], 0.5, 0.035, 0.006); },
    /** Two hands in dough. */
    knead() { const ctx = ready(); if (!ctx) return; puff(ctx, ['bandpass', 520, 0.6], 0.6, 0.18); knock(ctx, 110, 0.2, 0.1); },
    /** Into a jar: a clink where it is dry, and where it is wet it goes up as it gets full. */
    fill(dry) {
      const ctx = ready(); if (!ctx) return; if (dry) { puff(ctx, ['bandpass', 900, 0.8], 0.35, 0.05); knock(ctx, 1500 + Math.random() * 300, 0.06, 0.09); return; }
      puff(ctx, ['bandpass', 750, 1.2], 0.35, 0.3); for (let i = 0; i < 4; i += 1) { const t = ctx.currentTime + i * 0.07; const o = ctx.createOscillator(); const g = ctx.createGain(); const f = 260 + i * 45 + Math.random() * 30; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.14, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.09); }
    },
    turn() { const ctx = ready(); if (!ctx) return; puff(ctx, ['bandpass', 1500, 2], 0.3, 0.08); puff(ctx, ['highpass', 3200, 0.4], 0.14, 0.5, 0.12); },
    /** What the pan says, all the time that it is on: `hiss` and `bubble` are how much of each. */
    heat(hiss, bubble) {
      const ctx = hiss || bubble || pan ? ready() : null; if (!ctx) return;
      if (!pan) {
        const loop = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(bus); s.start(0, Math.random()); return g.gain; };
        pan = { hiss: loop('bandpass', 5200, 0.5), low: loop('bandpass', 480, 2.4), next: 0 };
      }
      const t = ctx.currentTime; pan.hiss.setTargetAtTime(hiss * 0.05, t, 0.15); pan.low.setTargetAtTime(bubble * 0.11, t, 0.2);
      if (t < pan.next) return; pan.next = t + 0.03 + Math.random() * 0.12;
      if (hiss > 0.05) puff(ctx, ['bandpass', 2500 + Math.random() * 4500, 3], 0.16 * hiss * Math.random(), 0.012);
      if (bubble > 0.05) { const f = 180 + Math.random() * 320; const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2 * bubble * Math.random(), t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g).connect(bus); o.start(t); o.stop(t + 0.08); }
    },
  };
}

/* -------------------------------------------------------------------- */
/* What there is to be seen of it                                         */
/* -------------------------------------------------------------------- */

const BOARD = 0.785; const PAN = 0.925; const MANY = 64;
function buildThings() {
  const lit = (color, more) => new THREE.MeshLambertMaterial({ color, ...more }); const table = new THREE.Group(); const stove = new THREE.Group(); table.name = 'on the table'; stove.name = 'on the gas';
  for (const g of [table, stove]) g.matrixAutoUpdate = false;
  const add = (to, geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; to.add(m); return m; };
  const many = (to, geo, n, name, mat = lit('#ffffff')) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.name = name; to.add(m); return m; };
  const ball = new THREE.SphereGeometry(1, 12, 8); const box = new THREE.BoxGeometry(1, 1, 1);
  // At the table.
  const board = add(table, new THREE.BoxGeometry(0.42, 0.022, 0.27), lit('#b98a55'), 'board'); board.position.y = BOARD - 0.011;
  const dough = add(table, ball, lit('#efe3c8'), 'dough'); const whole = many(table, ball, 8, 'whole'); const bits = many(table, box, MANY, 'cut');
  const knife = new THREE.Group(); { const blade = add(knife, new THREE.BoxGeometry(0.004, 0.042, 0.17), lit('#c9ced2'), 'blade'); blade.position.set(0, 0, 0.13); const grip = add(knife, new THREE.BoxGeometry(0.02, 0.026, 0.11), lit('#4a2f1c'), 'grip'); grip.position.z = -0.005; } table.add(knife);
  const jars = jarParts(3, 'to fill'); table.add(...Object.values(jars)); const ladle = new THREE.Group(); { const stick = add(ladle, new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6), lit('#b9bfc4'), 'stick'); stick.position.y = 0.05; const cup = add(ladle, new THREE.SphereGeometry(0.026, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), lit('#b9bfc4', { side: THREE.DoubleSide }), 'cup'); cup.position.y = -0.045; } table.add(ladle);
  // On the gas.
  const wall = (r0, r1, h, c) => add(new THREE.Group(), new THREE.CylinderGeometry(r1, r0, h, 24, 1, true), lit(c, { side: THREE.DoubleSide }), 'side');
  const pan = new THREE.Group(); { const side = wall(0.115, 0.135, 0.04, '#26221f'); side.position.y = 0.02; const floor = add(pan, new THREE.CylinderGeometry(0.115, 0.115, 0.006, 24), lit('#1f1b19'), 'floor'); floor.position.y = 0.003; const grip = add(pan, new THREE.BoxGeometry(0.022, 0.014, 0.18), lit('#1a1716'), 'handle'); grip.position.set(-0.16, 0.036, 0.14); grip.rotation.y = -0.85; pan.add(side); }
  const pot = new THREE.Group(); { const side = wall(0.115, 0.125, 0.13, '#31628f'); side.position.y = 0.065; const floor = add(pot, new THREE.CylinderGeometry(0.115, 0.115, 0.006, 24), lit('#274d70'), 'floor'); floor.position.y = 0.003; const rim = add(pot, new THREE.TorusGeometry(0.126, 0.005, 6, 24).rotateX(Math.PI / 2), lit('#20242a'), 'rim'); rim.position.y = 0.13; for (const s of [-1, 1]) { const e = add(pot, new THREE.BoxGeometry(0.03, 0.012, 0.06), lit('#20242a'), 'ear'); e.position.set(s * 0.142, 0.105, 0); } pot.add(side); }
  for (const g of [pan, pot]) { g.position.y = PAN; stove.add(g); }
  const in1 = add(stove, new THREE.CylinderGeometry(1, 1, 1, 24), lit('#ffffff'), 'in it'); const in2 = add(stove, new THREE.CylinderGeometry(1, 1, 1, 20), lit('#ffffff'), 'in the middle of it'); const on = many(stove, ball, 12, 'pieces');
  const spoon = new THREE.Group(); { const stick = add(spoon, new THREE.CylinderGeometry(0.006, 0.007, 0.3, 6), lit('#a9793f'), 'stick'); stick.position.y = 0.02; const bowl = add(spoon, ball, lit('#a9793f'), 'bowl'); bowl.scale.set(0.022, 0.03, 0.01); bowl.position.y = -0.145; } stove.add(spoon);
  const flames = many(stove, new THREE.ConeGeometry(0.008, 0.03, 5), 14, 'gas', new THREE.MeshBasicMaterial({ color: '#4f9dff', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  const soft = document.createElement('canvas'); soft.width = 64; soft.height = 64; { const c = soft.getContext('2d'); const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  const cloud = new THREE.CanvasTexture(soft); const steam = Array.from({ length: 5 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, transparent: true, opacity: 0, depthWrite: false })); s.name = 'steam'; stove.add(s); return s; });
  return { table, stove, board, dough, whole, bits, knife, jars, ladle, pan, pot, in1, in2, on, spoon, flames, steam };
}

/* -------------------------------------------------------------------- */

const SAYS = {
  choose: 'What is it to be?', lacks: (r, what) => `For ${r.name.toLowerCase()} there is not enough ${what}.`, full: (r) => (r.jar ? `${r.emoji} There is no more room for those on your shelf.` : `${r.emoji} There are some of those in your bag still. They have to be eaten first.`),
  soon: 'Not yet.', now: 'Now!', late: 'It is getting dark!', wait: 'Over to the stove.', wait2: 'Over to the table.',
};
const OUT = [
  (r, n) => `Well. ${n === 1 ? 'One of it can be eaten' : `${n} of it can be eaten`}, if one scrapes.`,
  (r, n) => `That is ${r.name.toLowerCase()}, and there is nothing wrong with it. ${n} of them.`,
  (r, n) => `Golden, all over! ${n} of them.`,
];
const PUT_BY = [
  (r, n) => `It caught, and what is over ${n === 1 ? 'goes into one jar' : `goes into ${n}`}. On to the shelf with it, at the back.`,
  (r, n) => `${n} jars of it, and every lid has popped. On to the shelf with them.`,
  (r, n) => `As clear as a window! ${n} jars, and on to the shelf with them.`,
];
const WORDS = { fill: '🥄 Fill them', cut: '🔪 Cut', knead: '👐 Knead', stir: '🥄 Hold, and stir' };
const IDLE = [[0.12, 1.02, 0.30], [-0.12, 1.02, 0.30]];

/** `leave` lets her step back, `go` sends her to the 'table' or the 'stove', `there` says whether she is at it, and `still` whether she is at either. */
export async function buildKitchen({ bridge, host, leave, go, there, still }) {
  await new Promise((done) => { const link = make('link'); Object.assign(link, { rel: 'stylesheet', href: new URL('./cook.css', import.meta.url).href, onload: done, onerror: done }); document.head.append(link); });
  const hear = buildKitchenSounds(() => bridge.sound()); const things = buildThings();
  const box = make('section', 'cook'); Object.assign(box, { id: 'cook', hidden: true, tabIndex: -1 }); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cooking');
  const button = (cls, text, does) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', does); return b; };
  const says = make('p', 'cook-says'); says.setAttribute('role', 'status'); const back = button('cook-up', 'Step back', () => (run ? stop() : leave())); const head = make('header', 'cook-head'); head.append(says, back);
  const list = make('div', 'cook-dishes'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Dishes');
  const work = make('div', 'cook-work'); const title = make('p', 'cook-name'); const dots = make('span', 'cook-dots'); dots.setAttribute('aria-hidden', 'true'); const name = make('b'); title.append(name, dots);
  const bar = make('div', 'cook-bar'); const zone = make('i', 'cook-zone'); const mark = make('i', 'cook-mark'); bar.append(zone, mark); bar.setAttribute('aria-hidden', 'true'); const act = make('button', 'cook-do'); act.type = 'button'; work.append(title, bar, act);
  const done = make('div', 'cook-done'); const plate = make('p', 'cook-plate'); plate.setAttribute('aria-hidden', 'true'); const eat = button('cook-eat', '🍽️ Eat one now', () => { const text = bridge.kitchen.eat(last.r.id); if (text) { said = text; last.n -= 1; draw(); } }); const more = button('cook-more', '🍳 Something else', () => { last = null; said = null; draw(); }); const row = make('div', 'cook-row'); row.append(eat, more); done.append(plate, row);
  box.append(head, list, work, done); host.append(box);

  let on = null; let run = null; let last = null; let said = null; let timer = null; let covered = 0; let hitAt = -9;
  const cards = RECIPES.map((r) => { const b = button('cook-dish', '', () => start(r)); b.dataset.dish = r.id; b.append(make('span', 'cook-emoji', r.emoji), make('b', '', r.name), make('small', '', r.by), make('small', 'cook-needs')); list.append(b); return b; });

  /** What a dish takes, and how much of it there is: [emoji, name, needed, had]. */
  const takes = (r) => { const s = bridge.kitchen.store(); return [...Object.entries(r.needs).map(([k, n]) => [s.goods[k].emoji, s.goods[k].name.toLowerCase(), n, s.have(k)]), ...Object.entries(r.bag ?? {}).map(([k, n]) => [s.of[k].emoji, n > 1 && !/ of /.test(s.of[k].name) ? `${s.of[k].name}s` : s.of[k].name.replace(/^(bag|bowl) of /, ''), n, s.bag[k] ?? 0])]; };
  const room = (r) => { const s = bridge.kitchen.store(); return ((r.jar ? s.jars : s.bag)[r.id] ?? 0) + r.n[2] <= s.holds; };
  function start(r) {
    const short = takes(r).find(([, , n, has]) => has < n);
    if (short) { said = SAYS.lacks(r, short[1]); draw(); return; } if (!room(r)) { said = SAYS.full(r); draw(); return; }
    last = null; said = null; run = { r, k: -1, how: [] }; next(); act.focus({ preventScroll: true });
  }
  function next() {
    run.k += 1; const s = run.r.steps[run.k]; if (!s) { finish(); return; }
    Object.assign(run, { s, p: 0, hits: 0, holding: false, began: null }); said = null; go(s.at); draw();
  }
  function finish() {
    const { r, how } = run; const out = cameOut(how); const n = bridge.kitchen.made(r, r.n[out], RECIPES.indexOf(r)); run = null; hear.heat(0, 0);
    if (!n) { said = SAYS.choose; draw(); return; } last = { r, out, n }; said = (r.jar ? PUT_BY : OUT)[out](r, n); arrange(); draw(); more.focus({ preventScroll: true });
  }
  function stop() { run = null; said = null; hear.heat(0, 0); draw(); }
  const ready = () => run && there(run.s.at);
  /** The one button: once, or for as long as it is held. */
  function hit() {
    if (!ready()) return; const { s } = run;
    if (s.do === 'fry') { if (run.p < 0.06) return; run.how.push(judge(s.good, run.p)); hitAt = seconds(); hear.turn(); next(); return; }
    if (s.do === 'stir') { run.p = Math.min(1, run.p + 0.05); hitAt = seconds(); return; }
    hitAt = seconds(); run.hits += 1; run.p = run.hits / s.n; hear[s.do](s.dry); draw(); if (run.hits >= s.n) { const was = run; setTimeout(() => { if (run === was && run.s === s) next(); }, 260); }
  }
  let before = 0;
  function step() {
    if (on && !still()) { shut(); return; }
    const t = seconds(); const dt = Math.min(0.2, t - before); before = t; if (!run) return; const { s } = run;
    if (!ready()) { hear.heat(0, 0); draw(); return; } run.began ??= t;
    if (s.do === 'stir') { if (run.holding) run.p = Math.min(1, run.p + dt / s.secs); if (run.p >= 1) { next(); return; } }
    if (s.do === 'fry') { run.p += dt / s.secs; if (run.p >= 1) { run.how.push(0); hear.turn(); next(); return; } }
    const wet = run.r.look.is === 'pot'; const hot = s.at === 'stove' ? (s.do === 'fry' ? 0.45 + 0.55 * run.p : 0.5) : 0; hear.heat(wet ? hot * 0.15 : hot, wet ? hot : 0); draw();
  }

  /** What there is everything for comes first; but not while somebody is looking for it. */
  function arrange() { const can = (r) => takes(r).every(([, , n, has]) => has >= n) && room(r); list.append(...cards.map((b, i) => [b, can(RECIPES[i]) ? 0 : 1]).sort((a, b) => a[1] - b[1]).map(([b]) => b)); list.scrollLeft = 0; }
  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  function draw() {
    const s = run?.s; list.hidden = !!(run || last); work.hidden = !run; done.hidden = !last; box.dataset.view = run ? 'work' : last ? 'done' : 'list'; put(back, run ? '✕ Put it back' : 'Step back');
    if (!run && !last) for (const [i, b] of cards.entries()) { const r = RECIPES[i]; const all = takes(r); const can = all.every(([, , n, has]) => has >= n) && room(r); b.classList.toggle('cant', !can); b.setAttribute('aria-disabled', String(!can)); put(b.lastChild, all.map(([e, , n, has]) => `${e} ${Math.min(has, 99)}/${n}`).join('  ')); b.setAttribute('aria-label', `${r.name}, ${r.by}. ${all.map(([, what, n, has]) => `${n} ${what}, you have ${has}`).join('; ')}`); }
    if (run) {
      const here = ready(); put(name, `${run.r.emoji} ${run.r.name}`); const n = run.r.steps.length; put(dots, run.r.steps.map((q, i) => (i < run.k ? '●' : i === run.k ? '◉' : '○')).join(' ')); dots.dataset.n = n;
      const fry = s.do === 'fry'; bar.classList.toggle('fry', fry); zone.style.left = fry ? `${s.good[0] * 100}%` : '0'; zone.style.width = fry ? `${(s.good[1] - s.good[0]) * 100}%` : `${run.p * 100}%`; mark.style.left = `${run.p * 100}%`; mark.hidden = !fry;
      const stage = !fry || !here ? null : run.p < s.good[0] ? 'soon' : run.p <= s.good[1] ? 'now' : 'late'; act.dataset.stage = stage ?? ''; act.disabled = !here; put(act, s.does ?? s.word ?? WORDS[s.do]);
      put(says, !here && run.k ? (s.at === 'stove' ? SAYS.wait : SAYS.wait2) : stage === 'now' || stage === 'late' ? SAYS[stage] : s.says);
    } else put(says, said ?? SAYS.choose);
    if (last) { put(plate, last.r.emoji.repeat(Math.max(0, last.n)) || '🍽️'); eat.hidden = !!last.r.jar || last.n < 1 || !bridge.kitchen.hungry(last.r.id); }
    const c = Math.min(0.75, box.offsetHeight / (host.clientHeight || 1)); if (c) covered = c;
  }

  /* ---- A finger, or the space bar ---- */
  const let2 = () => { if (run) run.holding = false; };
  act.addEventListener('pointerdown', (e) => { if (e.button) return; if (run?.s.do === 'stir') run.holding = true; else { e.preventDefault(); hit(); } });
  for (const kind of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(kind, let2); act.addEventListener('pointerleave', let2);
  act.addEventListener('click', (e) => { if (e.detail === 0) hit(); }); act.addEventListener('contextmenu', (e) => e.preventDefault()); // pressed without a finger
  for (const kind of ['pointerdown', 'touchstart', 'touchmove', 'wheel']) box.addEventListener(kind, (e) => e.stopPropagation(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (run) stop(); else leave(); return; }
    if (run && (e.key === ' ' || e.key === 'Enter') && !back.matches(':focus')) { e.preventDefault(); e.stopImmediatePropagation(); if (run.s.do === 'stir') run.holding = true; else if (!e.repeat) hit(); }
  }, true);
  window.addEventListener('keyup', (e) => { if (on && run && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); let2(); } }, true);
  window.addEventListener('resize', () => { if (on) draw(); });

  /* ---- And in the room ---- */
  const [m, q, v, w, c, c2] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color(), new THREE.Color()];
  const lay = (mesh, n, x, y, z, a, b, d, colour, turn = 0) => { m.compose(v.set(x, y, z), q.setFromAxisAngle(w.set(0, 1, 0), turn), new THREE.Vector3(a, b, d)); mesh.setMatrixAt(n, m); mesh.setColorAt(n, c.set(colour)); };
  const sealed = (mesh, n) => { mesh.count = n; if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } };
  const jig = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) - 0.5; };
  /** What is under her hands now, by how far the dish is. */
  function show() {
    const { board, dough, whole, bits, knife, jars, ladle, pan, pot, in1, in2, on: pieces, spoon, flames, steam } = things; const t = seconds(); const s = run?.s; const look = run?.r.look; const k = run?.k ?? -1; const p = run ? clamp(run.p) : 0;
    const was = Math.exp(-(t - hitAt) * 9); // how lately she did something
    board.visible = !!run || !!last?.r.jar; const cutting = s?.do === 'cut'; const cutDone = !!look?.cut && run.r.steps.slice(0, k).some((x) => x.do === 'cut'); const gone = s?.at === 'stove' || (cutDone && !cutting && !!look.dough);
    // Whole on the left, and in pieces on the right of the knife.
    let [n1, n2] = [0, 0];
    const fills = s?.do === 'fill';
    if (cutting || (cutDone && !gone && s?.at === 'table' && !(fills && !s.dry))) {
      const part = cutting ? p : 1; const all = look.cut.length;
      for (let i = 0; i < all; i += 1) {
        const x = -0.15 + i * 0.1; const mine = clamp(part * all - i); const long = 0.05 * (1 - mine);
        if (long > 0.004) { lay(whole, n1, x, BOARD + 0.028, 0.02 + 0.05 * mine, 0.03, 0.028, long + 0.012, look.cut[i]); n1 += 1; }
        for (let j = 0; j < Math.floor(mine * 13) && n2 < MANY; j += 1) { lay(bits, n2, x + jig(i * 20 + j, 1) * 0.07, BOARD + 0.007 + (j % 3) * 0.008, -0.045 + jig(i * 20 + j, 2) * 0.13, 0.019, 0.012, 0.022, look.cut[i], jig(i * 20 + j, 3) * 3); n2 += 1; }
      }
    }
    const kneads = s?.do === 'knead'; const balls = kneads && !look.dough;
    if (balls) for (let i = 0; i < 6; i += 1) { const r = i < Math.ceil(p * 6) ? 1 : 0; const mixed = look.is === 'strips' ? look.done : look.cut[0]; if (r) { lay(whole, n1, -0.1 + (i % 3) * 0.1, BOARD + 0.024, -0.05 + (i > 2 ? 0.09 : 0), look.is === 'strips' ? 0.022 : 0.03, 0.026, look.is === 'strips' ? 0.042 : 0.03, mixed); n1 += 1; } }
    sealed(whole, n1); sealed(bits, balls || fills ? Math.round(n2 * (1 - p)) : n2);
    // And the jars: what is packed first is packed to the shoulder, and what is poured goes up to the lid.
    const before2 = run ? run.r.steps.slice(0, k).some((x) => x.do === 'fill') : false; const stood = fills || before2 ? 3 : 0; const ends = fills && k === run.r.steps.length - 1;
    for (let i = 0; i < stood; i += 1) {
      const mine = fills ? clamp(p * 3 - i) : 0; const [x, z] = [-0.12 + i * 0.12, s.at === 'table' && n2 && fills ? -0.055 : -0.01]; const dry = !!run.r.steps.find((x1) => x1.do === 'fill').dry;
      const high = dry ? (before2 ? 0.066 + 0.022 * mine : 0.066 * mine) : 0.088 * mine; c2.set(dry ? look.cut[i % look.cut.length] : run.r.jar); if (dry && before2) c2.lerp(c.set(run.r.jar), mine);
      m.makeScale(0.97, Math.max(0.0005, high), 0.97).setPosition(x, BOARD, z); jars.full.setMatrixAt(i, m); jars.full.setColorAt(i, c2); m.makeTranslation(x, BOARD, z); jars.glass.setMatrixAt(i, m); m.makeTranslation(x, BOARD + (ends && mine >= 1 ? 0 : -1), z); jars.lid.setMatrixAt(i, m); jars.lid.setColorAt(i, c.set('#b8412f'));
    }
    const put2 = !run && last?.r.jar ? last.n : 0; // and when they are full they stand there until she has looked at them
    for (let i = 0; i < put2; i += 1) { const x = -0.12 + i * 0.12; m.makeScale(0.97, 0.088, 0.97).setPosition(x, BOARD, -0.01); jars.full.setMatrixAt(i, m); jars.full.setColorAt(i, c.set(last.r.jar)); m.makeTranslation(x, BOARD, -0.01); jars.glass.setMatrixAt(i, m); jars.lid.setMatrixAt(i, m); jars.lid.setColorAt(i, c.set('#b8412f')); }
    for (const part of Object.values(jars)) { part.count = stood || put2; if (part.count) { part.instanceMatrix.needsUpdate = true; if (part.instanceColor) part.instanceColor.needsUpdate = true; } } ladle.visible = fills && !s.dry;
    dough.visible = !!look?.dough && (kneads || (s?.at === 'table' && !cutting)); if (dough.visible) { const flat = s.flat ? p : 0; const wob = 0.014 * was; dough.material.color.set(look.dough); dough.scale.set(0.085 + 0.045 * flat + wob, Math.max(0.012, 0.052 - 0.036 * flat - wob), 0.08 + 0.05 * flat - wob * 0.5 + 0.012 * Math.sin(run.hits * 1.7)); dough.position.set(0, BOARD + dough.scale.y * 0.8, 0.0); }
    knife.visible = cutting; 

    const heat = s?.at === 'stove' && !!ready(); const wet = look?.is === 'pot'; pan.visible = !!run && !wet && (s.at === 'stove' || k > 0); pot.visible = !!run && wet; const first = run ? run.r.steps.findIndex((x) => x.at === 'stove') : -1; const inIt = !!run && first >= 0 && (k > first || (k === first && heat)) && !(s.at === 'table' && k > first && !wet);
    const fry = s?.do === 'fry'; const side = run?.r.steps.slice(0, k).filter((x) => x.do === 'fry').length ?? 0; // the second time it is the other side, and that one is raw
    if (look) c2.set(look.raw).lerp(c.set(look.done), fry ? clamp(p / s.good[0]) : wet && k > first ? 0.35 : 0); if (fry && p > s.good[1]) c2.lerp(c.set('#2a1a10'), 0.85 * clamp((p - s.good[1]) / (1 - s.good[1])));
    in1.visible = inIt && ['round', 'pot'].includes(look.is); in2.visible = inIt && !!look.middle; let n3 = 0;
    const since = (t - hitAt) / 0.38; const hop = fry && side && since < 1 ? 0.11 * Math.sin(Math.PI * since) : 0; // turned in the air
    if (in1.visible) { const r = wet ? 0.118 : 0.108; const up = look.is === 'round' && fry ? 0.012 * Math.sin(clamp(p / s.good[1]) * Math.PI * 0.6) : 0; in1.scale.set(r, wet ? 0.07 : 0.014 + up, r); in1.position.y = PAN + (wet ? 0.045 : 0.014 + up / 2) + hop; in1.material.color.copy(c2); }
    if (in2.visible) { in2.scale.set(0.07, 0.004, 0.07); in2.position.y = in1.position.y + in1.scale.y / 2 + 0.002; in2.material.color.set(look.middle).lerp(c2, side ? 0.3 : 0.75); }
    const stirred = s?.do === 'stir' && run.holding ? t * 2.6 : 0;
    if (inIt && look.is === 'cakes') for (let i = 0; i < 3; i += 1) { const a = (i / 3) * TAU + 0.4; lay(pieces, n3, Math.cos(a) * 0.055, PAN + 0.018 + hop, Math.sin(a) * 0.055, 0.046, 0.013, 0.036, '#ffffff', a); pieces.setColorAt(n3, c2); n3 += 1; }
    if (inIt && look.is === 'strips') for (let i = 0; i < 5; i += 1) { lay(pieces, n3, -0.076 + i * 0.038, PAN + 0.013 + hop, 0, 0.017, 0.007, 0.08 - Math.abs(i - 2) * 0.012, '#ffffff'); pieces.setColorAt(n3, c2); n3 += 1; }
    if (inIt && wet) for (let i = 0; i < 11; i += 1) { const a = i * 2.4 + stirred * (0.7 + 0.3 * jig(i, 1)); const r = 0.03 + 0.075 * Math.sqrt((i + 0.5) / 11); lay(pieces, n3, Math.cos(a) * r, PAN + 0.079 + 0.004 * Math.sin(t * 5 + i * 1.9) * (heat ? 1 : 0), Math.sin(a) * r, 0.014, 0.008, 0.013, look.cut[i % look.cut.length], a); n3 += 1; }
    sealed(pieces, n3);
    if (heat) for (let i = 0; i < 14; i += 1) { const a = (i / 14) * TAU; lay(flames, i, Math.cos(a) * 0.072, PAN - 0.012, Math.sin(a) * 0.072, 1, 0.8 + 0.25 * Math.sin(t * 17 + i * 2.1), 1, '#ffffff'); } sealed(flames, heat ? 14 : 0);
    steam.forEach((puff, i) => { const u = (t * 0.32 + i / 5) % 1; const much = heat && inIt ? (fry ? 0.25 + 0.75 * p : 0.4) : 0; puff.position.set(0.03 * Math.sin(i * 2.3 + u * 3), PAN + 0.1 + u * 0.42, 0.03 * Math.cos(i * 1.7 + u * 2)); const r = 0.10 + 0.20 * u; puff.scale.set(r, r, 1); puff.material.opacity = much * 0.5 * Math.sin(Math.PI * u); if (fry && p > s.good[1]) puff.material.color.set('#6b625a'); else puff.material.color.set('#ffffff'); puff.visible = much > 0; });
    spoon.visible = heat;
  }

  /* Where her wrists are, as what she works on has it: to her right, up, and towards her. */
  const at2 = [[-0.1, 1.0, 0.24], [0.1, 1.0, 0.24]]; const wrist = [IDLE[0].slice(), IDLE[1].slice()]; let heldAt = 0;
  function reached() {
    const t = seconds(); const s = run?.s; const was = Math.exp(-(t - hitAt) * 10); const [l, r] = at2; const set = (a, x, y, z) => { a[0] = x; a[1] = y; a[2] = z; };
    if (!s) { set(l, -0.13, BOARD + 0.2, 0.26); set(r, 0.13, BOARD + 0.2, 0.26); }
    else if (s.do === 'cut') { const x = -0.13 + 0.28 * clamp(run.p); set(r, x + 0.03, BOARD + 0.085 - 0.055 * was, 0.2); set(l, x - 0.1, BOARD + 0.055, 0.17); }
    else if (s.do === 'knead') { const turn = run.hits % 2 ? 0.02 : -0.02; set(r, 0.062 + turn, BOARD + 0.085 - 0.045 * was, 0.185 - 0.035 * was); set(l, -0.062 + turn, BOARD + 0.085 - 0.045 * was, 0.185 - 0.035 * was); }
    else if (s.do === 'fill') { const x = -0.12 + 0.12 * Math.min(2, Math.floor(clamp(run.p) * 3 - 0.01)); set(r, x + 0.05, BOARD + 0.235 - (s.dry ? 0.1 : 0.05) * was, 0.11); set(l, x - 0.085, BOARD + 0.07, 0.13); }
    else { // What fries is looked at: her hand is out of the way of it, but for turning it.
      const near = s.do === 'stir' ? 1 : Math.exp(-Math.max(0, t - hitAt - 0.25) * 4); const a = s.do === 'stir' && run.holding ? t * 5.2 : 1.2; const over = PAN + (run.r.look.is === 'pot' ? 0.235 : 0.16); const mix = (x, y) => y + (x - y) * near; set(r, mix(0.05 + 0.045 * Math.cos(a), 0.27), mix(over, PAN + 0.1), mix(0.2 + 0.03 * Math.sin(a), 0.33)); set(l, run.r.look.is === 'pot' ? -0.17 : -0.24, PAN + 0.1, 0.25); }
    return at2;
  }

  function open(where) {
    on = where; box.hidden = false; list.scrollLeft = 0; document.body.classList.add('at-stove'); run = null; last = null; said = null; before = seconds();
    for (const [g, at] of [[things.table, where.board], [things.stove, where.stove]]) { g.matrix.makeBasis(v.set(at.across.x, 0, at.across.z), w.set(0, 1, 0), new THREE.Vector3(at.out.x, 0, at.out.z)).setPosition(at.at.x, 0, at.at.z); g.matrixWorldNeedsUpdate = true; where.scene.add(g); }
    arrange(); draw(); show(); clearInterval(timer); timer = setInterval(step, 30); box.focus({ preventScroll: true });
  }
  function shut() {
    if (!on) return; run = null; last = null; hear.heat(0, 0); clearInterval(timer); timer = null; things.table.removeFromParent(); things.stove.removeFromParent(); on = null; const had = box.contains(document.activeElement); box.hidden = true; document.body.classList.remove('at-stove');
    if (had) document.getElementById('actionPrompt')?.focus({ preventScroll: true });
  }
  return {
    open, shut, on: () => !!on, covers: () => covered,
    /** Where her two wrists belong, on her own ground; `from` is how far she stands from what she works on. */
    hands(from = 0.53) {
      const t = seconds(); const k = 1 - Math.exp(-16 * Math.min(0.1, t - heldAt)); heldAt = t; show(); const want = reached();
      for (const i of [0, 1]) for (const j of [0, 1, 2]) wrist[i][j] += ((j === 0 ? -want[i][0] : j === 1 ? want[i][1] : from - want[i][2]) - wrist[i][j]) * k;
      // What she has in her right hand goes with it.
      const [x, y, z] = [-wrist[1][0], wrist[1][1], from - wrist[1][2]]; things.knife.position.set(x - 0.01, y - 0.012, z - 0.085); things.knife.rotation.set(0.05, Math.PI, 0); things.spoon.position.set(x - 0.02, y - 0.01, z - 0.1); things.spoon.rotation.set(0.35, 0, 0.12); things.ladle.position.set(x - 0.03, y - 0.07, z - 0.095); things.ladle.rotation.set(0.25 + 0.5 * Math.exp(-(t - hitAt) * 6), 0, 0.15);
      return wrist;
    },
    arms(body) { armsTo(body, this.hands(0.53)); },
    sway: () => [0, run ? 0.12 : 0],
    state: () => ({ on: !!on, view: box.dataset.view, dish: run?.r.id ?? last?.r.id ?? null, k: run?.k ?? null, p: run?.p ?? null, does: run?.s.do ?? null, at: run?.s.at ?? null, ready: !!ready(), how: run?.how.slice() ?? null, out: last?.out ?? null, n: last?.n ?? null, seen: Object.fromEntries(['board', 'dough', 'knife', 'pan', 'pot', 'in1', 'in2', 'spoon'].map((id) => [id, things[id].visible])), bits: things.bits.count, whole: things.whole.count, jars: things.jars.full.count, hands: wrist.map((h) => h.slice()), colour: things.in1.material.color.getHexString() }),
  };
}
