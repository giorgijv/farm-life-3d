/* piano.js — playing the black piano upstairs (furnish.js).
 *
 * She sits down at it, and what there is to play is along the bottom of the picture:
 * keys to be touched, with as many fingers as one likes, and a handful of tunes
 * (tunes.js). A tune can be listened to, and then she plays it; or it can be learnt,
 * and then the key that comes next is lit and the left hand waits for whoever is
 * looking for it. There is no hurry in that, and no wrong note is counted.
 *
 * Nothing of it is a recording. A string rings in so many parts at once, each a little
 * sharper than it should be and each gone sooner than the one below, with the knock of
 * the hammer before it: that is added up here, once for every third key, and the two
 * between are the same a little quicker or slower.
 *
 * It comes when somebody is first by the piano, and is in nobody's first picture.
 * scene.js sits her down and gets her up; where her hands belong is asked of this
 * (`hands`), and how she moves to it (`sway`).
 */
import * as THREE from 'three';
import { TUNES, keyOf, read } from './tunes.js';

/* -------------------------------------------------------------------- */
/* What it sounds like                                                    */
/* -------------------------------------------------------------------- */

const RATE = 32000;
const LOWEST = 33; const EVERY = 3; // what there is a string worked out for, and how often
const pitch = (key) => 440 * 2 ** ((key - 69) / 12);
/** One string, struck: so many numbers from -1 to 1. */
export function string(key, rate = RATE) {
  const f = pitch(key); const lasts = 3.4 * 2 ** ((57 - key) / 22); const n = Math.ceil(Math.min(5.5, lasts * 1.9) * rate); const out = new Float32Array(n);
  const stiff = 0.00032 * 2 ** ((key - 57) / 9);
  for (let p = 1; p <= 16; p += 1) {
    const at = p * f * Math.sqrt(1 + stiff * p * p); if (at > Math.min(7600, rate * 0.45)) break;
    // The hammer comes down an eighth of the way along, and what has a knot there it does not wake.
    const loud = (Math.abs(Math.sin((p * Math.PI) / 8)) + 0.12) * p ** -0.75 * Math.exp(-at / 2600); const gone = lasts / (1 + 0.3 * (p - 1));
    // Two strings to a key, and never quite the same: it goes quickly at first, and then for long.
    for (const [beside, share, dies] of [[1, 0.62, gone * 0.32], [1.00042, 0.38, gone]]) {
      const w = (2 * Math.PI * at * beside) / rate; const k = 2 * Math.cos(w); let a = 0; let b = -Math.sin(w); const fall = Math.exp(-1 / (dies * rate)); let level = loud * share;
      for (let i = 0; i < n; i += 1) { const v = k * a - b; b = a; a = v; out[i] += v * level; level *= fall; }
    }
  }
  // The knock of it, and then no louder than anything else; and not a click at either end.
  let seed = key * 7919; let low = 0; const knock = rate * 0.03;
  for (let i = 0; i < knock; i += 1) { seed = (seed * 16807) % 2147483647; low += ((seed / 1073741823.5 - 1) - low) * 0.16; out[i] += low * 0.5 * (1 - i / knock) ** 3; }
  let most = 0; for (const v of out) most = Math.max(most, Math.abs(v));
  const rise = rate * 0.0025; const end = rate * 0.06;
  for (let i = 0; i < n; i += 1) out[i] *= (0.95 / most) * Math.min(1, i / rise, (n - i) / end);
  return out;
}

/** What is played on: `sound` says each time how loud it is to be, and where it goes. */
export function buildStrings(sound) {
  let on = null; let bus = null; const kept = new Map();
  const at = (key) => LOWEST + Math.round((key - LOWEST) / EVERY) * EVERY;
  const stringOf = (key) => { let b = kept.get(key); if (!b) { const data = string(key); b = on.createBuffer(1, data.length, RATE); b.copyToChannel(data, 0); kept.set(key, b); } return b; };
  const ready = () => {
    const { ctx, volume } = sound(); if (!ctx || volume <= 0) return null;
    if (ctx !== on) { on = ctx; kept.clear(); bus = ctx.createGain(); const press = ctx.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; bus.connect(press).connect(ctx.destination); }
    bus.gain.value = volume * 0.5; return ctx;
  };
  return {
    /** The strings for a tune before there is any need of them, one at a time. */
    warm(keys) { const all = [...new Set(keys.map(at))]; const next = () => { if (!all.length || !ready()) return; const key = all.pop(); const had = kept.has(key); stringOf(key); setTimeout(next, had ? 0 : 40); }; setTimeout(next, 60); },
    /** One of them, in so many seconds and for as long: gives back how to let go of it. */
    strike(key, { late = 0, long = 9, hard = 0.7 } = {}) {
      const ctx = ready(); if (!ctx) return () => {};
      const from = ctx.currentTime + Math.max(0, late); const own = at(key); const s = ctx.createBufferSource(); s.buffer = stringOf(own); s.playbackRate.value = pitch(key) / pitch(own);
      const dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 900 + 6200 * hard * hard; const g = ctx.createGain(); g.gain.value = 0.25 + 0.75 * hard;
      s.connect(dull).connect(g).connect(bus); s.start(from);
      const off = (t) => { g.gain.setTargetAtTime(0, t, 0.11); s.stop(t + 0.9); }; off(from + long);
      return () => { g.gain.cancelScheduledValues(0); off(Math.max(from + 0.28, ctx.currentTime)); };
    },
  };
}

/* -------------------------------------------------------------------- */
/* Where the keys are                                                     */
/* -------------------------------------------------------------------- */

const WHITE = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; const BLACK = new Set([1, 3, 6, 8, 10]);
const isBlack = (key) => BLACK.has(key % 12);
const NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
/** Which of the fifty-two white ones it is, from the left, or the one to the left of it. */
const white = (key) => (Math.floor(key / 12) - 1) * 7 + WHITE[key % 12] - 5;
const keyAt = (n) => { for (let key = 21; key < 109; key += 1) if (!isBlack(key) && white(key) === n) return key; return 21; };
const WIDE = 1.34 / 52; // as furnish.js has them
export const alongOf = (key) => -0.67 + (white(key) + (isBlack(key) ? 1 : 0.5)) * WIDE;

/* -------------------------------------------------------------------- */

const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; return el; };
const seconds = () => performance.now() / 1000;
const SAYS = {
  free: 'Touch the keys. Or choose a tune.', plays: (t) => `${t.name}: she plays it.`, learns: 'The key that is lit comes next. There is no hurry.',
  done: 'That was all of it, and it was you.', still: 'The sound is off.',
};
/* The letters on a table's own keys, where a piano's would be. */
const LETTERS = 'awsedftgyhujkolp;';

/** `leave` gets her up; `still` says whether she is sitting there. */
export async function buildPiano({ bridge, host, leave, still }) {
  await new Promise((done) => { const link = make('link'); Object.assign(link, { rel: 'stylesheet', href: new URL('./piano.css', import.meta.url).href, onload: done, onerror: done }); document.head.append(link); });
  const strings = buildStrings(() => bridge.sound()); const tunes = TUNES.map((t) => ({ ...t, r: read(t.right), l: read(t.left) }));

  const box = make('section', 'piano'); Object.assign(box, { id: 'piano', hidden: true, tabIndex: -1 }); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'The piano');
  const says = make('p', 'piano-says'); says.setAttribute('role', 'status'); const button = (cls, text, does) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', does); return b; };
  const loud = button('piano-up piano-loud', '🔇 Turn it on', () => { bridge.sound().on(); draw(); }); loud.setAttribute('aria-label', 'Turn the sound on');
  const up = button('piano-up', 'Get up', () => leave()); const head = make('header', 'piano-head'); head.append(says, loud, up);
  const list = make('div', 'piano-tunes'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Tunes');
  const listen = button('piano-do', '', () => (run?.how === 'plays' ? stop() : start('plays'))); const learn = button('piano-do', '', () => (run?.how === 'learns' ? stop() : start('learns')));
  const down1 = button('piano-move', '◀', () => shift(-7)); const up1 = button('piano-move', '▶', () => shift(7));
  down1.setAttribute('aria-label', 'Lower keys'); up1.setAttribute('aria-label', 'Higher keys'); const row = make('div', 'piano-row'); row.append(down1, listen, learn, up1);
  const keys = make('div', 'piano-keys'); keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', 'Keys');
  box.append(head, list, row, keys); host.append(box);

  let covered = 0; let chosen = tunes[0]; let first = white(60); let many = 0; let run = null; let on = null; let said = 'free'; let timer = null;
  const held = new Map(); const marks = []; // who is holding what; and what is sounding, from when to when
  const chips = tunes.map((t, i) => { const b = button('piano-tune', '', () => { stop(); chosen = t; said = 'free'; fit(); draw(); strings.warm([...t.r.notes, ...t.l.notes].map((n) => n.key)); }); const name = make('b', '', t.name); b.append(name, make('small', '', t.by)); b.dataset.tune = t.id; b.dataset.bit = i; list.append(b); return b; });

  /* As many keys as there is room for, and the tune in the middle of them. */
  function fit() {
    const room = keys.clientWidth || host.clientWidth; const ks = chosen.r.notes.map((n) => n.key); const [lo, hi] = [white(Math.min(...ks)), white(Math.max(...ks))];
    many = Math.max(hi - lo + 1, 10, Math.min(22, Math.floor(room / 46))); first = Math.max(0, Math.min(52 - many, Math.round((lo + hi) / 2 - (many - 1) / 2))); lay();
    covered = Math.min(0.75, box.offsetHeight / (host.clientHeight || 1));
  }
  const shift = (by) => { const to = Math.max(0, Math.min(52 - many, first + by)); if (to !== first) { first = to; lay(); draw(); strings.warm([...els.keys()]); } };
  const els = new Map();
  function lay() {
    els.clear(); const out = [];
    for (let i = 0; i < many; i += 1) {
      const key = keyAt(first + i);
      for (const k of [key, key + 1]) {
        if (k !== key && (!isBlack(k) || i === many - 1)) continue;
        const el = make('button', isBlack(k) ? 'piano-black' : 'piano-white', k % 12 === 0 ? 'C' : ''); el.type = 'button'; el.dataset.key = k; el.setAttribute('aria-label', `${NAMES[k % 12]} ${Math.floor(k / 12) - 1}`);
        el.style.left = `${((i + (k === key ? 0 : 1)) / many) * 100}%`; el.style.setProperty('--wide', `${100 / many}%`); els.set(k, el); out.push(el);
      }
    }
    keys.replaceChildren(...out.filter((el) => el.className === 'piano-white'), ...out.filter((el) => el.className !== 'piano-white'));
  }

  const learnt = () => bridge.piano.now().learnt ?? 0;
  function draw() {
    const all = learnt(); const { volume } = bridge.sound();
    for (const [i, b] of chips.entries()) { b.setAttribute('aria-pressed', String(tunes[i] === chosen)); b.classList.toggle('known', !!(all & 2 ** i)); }
    listen.textContent = run?.how === 'plays' ? '■ Stop' : '▶ Listen'; learn.textContent = run?.how === 'learns' ? '■ Stop' : '🎹 Learn it';
    loud.hidden = volume > 0; const text = volume > 0 ? SAYS[said] : SAYS.still; const now = typeof text === 'function' ? text(chosen) : text; if (says.textContent !== now) says.textContent = now;
    for (const [key, el] of els) { el.classList.toggle('next', run?.how === 'learns' && run.r[run.k]?.key === key); el.classList.toggle('down', sounding(key)); }
  }
  const sounding = (key) => { const t = seconds(); return [...held.values()].some((h) => h.key === key) || marks.some((m) => m.key === key && t >= m.from && t < m.till); };

  /** Somebody puts a finger on a key. */
  function touch(who, key) {
    const was = held.get(who); if (was?.key === key) return; was?.off(); held.delete(who);
    if (key === null || !(key >= 21 && key <= 108)) { draw(); return; }
    const next = run?.how === 'learns' ? run.r[run.k] : null; const right = next?.key === key;
    const ring = right ? Math.max(0.5, next.long * chosen.beat * 1.05) : 9; const off = strings.strike(key, { long: ring, hard: right ? 0.78 : 0.68 });
    held.set(who, { key, off: right ? () => {} : off }); reaches(key, key < 55 ? 0 : 1); bridge.piano.played(null);
    if (right) goOn(); draw();
  }
  /** The next of them was found: what the left hand has till the one after is played with it. */
  function goOn() {
    const { r, l } = run; const now = r[run.k]; run.k += 1; const then = r[run.k]?.at ?? Infinity; const t = seconds(); run.wait = [];
    for (const n of l) if (n.at >= now.at - 1e-6 && n.at < then - 1e-6) run.wait.push({ ...n, when: t + (n.at - now.at) * chosen.beat });
    if (then === Infinity) run.ends = t + Math.max(now.long, ...run.wait.map((n) => n.at - now.at + n.long)) * chosen.beat;
  }
  function start(how) {
    stop(); const { r, l } = { r: chosen.r.notes, l: chosen.l.notes }; strings.warm([...r, ...l].map((n) => n.key)); fit();
    const t = seconds() + 0.5; run = { how, r, l, k: 0, wait: [], ends: null }; said = how; bridge.piano.played(null);
    if (how === 'plays') { run.wait = [...r.map((n) => ({ ...n, right: 1 })), ...l].sort((a, b) => a.at - b.at).map((n) => ({ ...n, when: t + n.at * chosen.beat })); run.ends = t + chosen.r.long * chosen.beat; }
    else run.wait = l.filter((n) => n.at < r[0].at - 1e-6).map((n) => ({ ...n, when: t + n.at * chosen.beat })); // what comes before the tune does
    draw();
  }
  function stop() { const was = run; run = null; marks.length = 0; if (was) { for (const off of was.offs ?? []) off(); said = 'free'; } draw(); }
  /** What is due before the next look at it is given its time now: a clock in a page is not to be danced to. */
  function step() {
    if (on && !still()) { shut(); return; }
    const t = seconds(); if (!run) { if (marks.length && marks.every((m) => m.till < t)) { marks.length = 0; draw(); } return; }
    while (run.wait.length && run.wait[0].when < t + 0.12) {
      const n = run.wait.shift(); const long = n.long * chosen.beat; (run.offs ??= []).push(strings.strike(n.key, { late: n.when - t, long: long * (n.right ? 1.02 : 1.1), hard: n.right ? 0.74 : 0.5 }));
      marks.push({ key: n.key, from: n.when, till: n.when + Math.max(0.12, long * 0.86), right: n.right }); reaches(n.key, n.right ? 1 : 0, n.when);
    }
    if (run.ends !== null && t > run.ends) {
      const whole = run.how === 'learns'; run = null; marks.length = 0; said = whole ? 'done' : 'free';
      if (whole) bridge.piano.played(tunes.indexOf(chosen)); draw(); return;
    }
    while (marks.length && marks[0].till < t - 1) marks.shift();
    draw();
  }

  /* ---- Fingers, and a table's own keys ---- */
  const under = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#piano [data-key]'); return el ? +el.dataset.key : null; };
  keys.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); try { e.target.releasePointerCapture(e.pointerId); } catch { /* it had none */ } touch(e.pointerId, under(e)); });
  window.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) touch(e.pointerId, under(e)); });
  for (const kind of ['pointerup', 'pointercancel']) window.addEventListener(kind, (e) => { if (held.has(e.pointerId)) touch(e.pointerId, null); });
  keys.addEventListener('click', (e) => { if (e.detail === 0 && e.target.dataset.key) { touch('tab', +e.target.dataset.key); setTimeout(() => touch('tab', null), 420); } }); // pressed without a finger
  for (const kind of ['pointerdown', 'touchstart', 'touchmove', 'wheel']) box.addEventListener(kind, (e) => e.stopPropagation(), { passive: true });
  keys.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.stopImmediatePropagation(); leave(); return; }
    const i = e.key.length === 1 ? LETTERS.indexOf(e.key.toLowerCase()) : -1; if (i < 0) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) touch(e.code, keyAt(white(60) + Math.floor((first - white(60)) / 7) * 7) + i);
  }, true);
  window.addEventListener('keyup', (e) => { if (held.has(e.code)) { e.stopImmediatePropagation(); touch(e.code, null); } }, true);
  window.addEventListener('blur', () => { for (const who of [...held.keys()]) touch(who, null); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('resize', () => { if (on) { fit(); draw(); } });

  /* ---- And in the room: her hands, and the keys that are down ---- */
  const hand = [{ key: 48, at: -9 }, { key: 67, at: -9 }]; const goal = new THREE.Vector3();
  const reaches = (key, side, when = seconds()) => { const h = hand[side]; h.key = Math.abs(when - h.at) < 0.03 ? (h.key + key) >> 1 : key; h.at = when; }; // a chord: the middle of it
  const sunk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, toneMapped: false }), 12);
  Object.assign(sunk, { name: 'piano keys down', frustumCulled: false, count: 0 }); const [m, c] = [new THREE.Matrix4(), new THREE.Color()];
  function show() {
    let n = 0;
    for (const key of new Set([...[...held.values()].map((h) => h.key), ...marks.map((k) => k.key)])) {
      if (n > 11 || !sounding(key)) continue; const b = isBlack(key);
      m.makeScale(b ? 0.013 : WIDE - 0.003, 0.002, b ? 0.1 : 0.16).setPosition(alongOf(key), b ? 0.682 : 0.669, b ? 0.463 : 0.493); sunk.setMatrixAt(n, m); sunk.setColorAt(n, c.set(b ? '#ffe9c4' : '#4a3a2c')); n += 1;
    }
    sunk.count = n; if (n) { sunk.instanceMatrix.needsUpdate = true; sunk.instanceColor.needsUpdate = true; }
  }

  function open(room) {
    on = room; box.hidden = false; document.body.classList.add('at-piano'); bridge.piano.sat(true); said = 'free'; room.scene.add(sunk); const { at, across, out } = room.piano;
    sunk.matrixAutoUpdate = false; sunk.matrix.makeBasis(new THREE.Vector3(across.x, 0, across.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(out.x, 0, out.z)).setPosition(at.x, 0, at.z); sunk.matrixWorldNeedsUpdate = true;
    fit(); draw(); strings.warm([...els.keys()]); clearInterval(timer); timer = setInterval(step, 30); box.focus({ preventScroll: true });
  }
  function shut() {
    if (!on) return; stop(); for (const who of [...held.keys()]) touch(who, null);
    clearInterval(timer); timer = null; sunk.removeFromParent(); on = null; const had = box.contains(document.activeElement); box.hidden = true; document.body.classList.remove('at-piano'); bridge.piano.sat(false);
    if (had) document.getElementById('actionPrompt')?.focus({ preventScroll: true });
  }
  return {
    open, shut, on: () => !!on,
    /** Where her two wrists belong, on her own ground: over what they play, and down as they play it. */
    hands(ahead = 0.24) { const t = seconds(); show(); return hand.map((h, side) => { const since = t - h.at; const x = -alongOf(h.key) + (side ? -0.02 : 0.02); return [side ? Math.min(0.1, x) : Math.max(-0.06, x), 0.762 + (since > 0 && since < 0.16 ? 0 : 0.02), ahead]; }); },
    /** And the same for the doll: an arm is two lengths and a bend, and there is one way for them to end there. */
    arms({ object, limbs }) {
      for (const [side, to] of this.hands(0.3).entries()) {
        const { shoulder, elbow, wrist } = limbs[side ? 'R' : 'L']; shoulder.parent.updateWorldMatrix(true, false);
        const v = shoulder.parent.worldToLocal(object.localToWorld(goal.fromArray(to))).sub(shoulder.position); const [a, b] = [-elbow.position.y, -wrist.position.y];
        const bend = Math.acos(Math.max(-1, Math.min(0.999, (v.lengthSq() - a * a - b * b) / (2 * a * b)))); const down = -a - b * Math.cos(bend); const out = Math.asin(Math.max(-1, Math.min(1, -v.x / down)));
        shoulder.rotation.set(Math.atan2(v.z, v.y) - Math.atan2(b * Math.sin(bend), Math.cos(out) * down), 0, out); elbow.rotation.set(-bend, 0, 0);
      }
    },
    /** How she goes along with it, from side to side and up and down: not at all where nothing is played. */
    sway() { const t = seconds(); const busy = Math.min(1, Math.max(0, 1.6 - (t - Math.max(hand[0].at, hand[1].at)))); return [0.16 * busy * Math.sin(t * 1.15), 0.06 * busy * Math.sin(t * 2.3)]; },
    /** How much of the picture it covers, from below. */
    covers: () => covered,
    state: () => ({ on: !!on, tune: chosen.id, how: run?.how ?? null, next: run?.how === 'learns' ? run.r[run.k]?.key ?? null : null, k: run?.k ?? 0, down: [...new Set([...[...held.values()].map((h) => h.key), ...marks.map((x) => x.key)])].filter(sounding), from: keyAt(first), many, learnt: learnt() }),
  };
}
