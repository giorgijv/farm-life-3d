/* pens.js — what the animals at number 7 do all day, where there are real ones
 * to be had (beasts.js).
 *
 * The cows are in the byre as cows are: each in her own place with her head
 * over the manger, and another row behind them when there are more than two. The
 * sheep, the dog and the cat have a bay each to walk about in, and the hens
 * their run; none of them walks through another. A hungry one stands where it
 * is and looks at whoever comes in, which is how you tell. When it is dark they
 * lie down, all but the ones who are at work.
 */
import { atGrass, coat, stir } from './beasts.js';
import { nodTo } from './paces.js';

const WAYS = {
  cow: { size: 0.92, wide: 0.33, pace: 0.45 },
  sheep: { size: 1, wide: 0.34, pace: 0.5, turns: 2.2 },
  dog: { size: 1, wide: 0.26, pace: 1.05, turns: 4 },
  cat: { size: 1, wide: 0.14, pace: 0.62, turns: 5 },
  chicken: { size: 1, wide: 0.14, pace: 0.42, turns: 6 },
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const range = (a, b) => a + Math.random() * (b - a);
const RUNS = { dog: 6.6, cat: 5.2 };
const own = (id, by) => (((Number(id) || 1) * by) % 1 + 1) % 1; // always the same for the same one
const WEST = -Math.PI / 2;

/** `rows` is where the middle of each bay is, `half` how far it goes either
    way of that, `x0` and `x1` its ends; `manger` is how far along that is and
    how high the hay in it. `hens` is their run. */
export function buildPens(herd, { rows, half, x0, x1, manger, hens, floor, rise = () => 0.05 }) {
  const pens = Object.fromEntries(Object.keys(WAYS).map((k) => [k, []]));
  const figure = (kind) => herd.figure(kind === 'chicken' ? 'hen' : kind);
  const feed = { cow: nodTo(figure('cow'), (manger.high - floor) / WAYS.cow.size), sheep: nodTo(figure('sheep'), manger.high - floor) };
  const bay = (kind) => (kind === 'chicken' ? hens : { minX: x0, maxX: x1, minZ: rows[kind] - half + 0.22, maxZ: rows[kind] + half - 0.22 });

  /* Two stand clear of each other, the second a length behind; up to four are two
     and two; and past that it is three abreast, and close. */
  function place(i, n) {
    const back = n <= 2 ? i : i % 2; const abreast = Math.floor(i / 2);
    const off = n <= 2 ? (i ? 0.42 : -0.42) : n <= 4 ? (abreast ? 0.46 : -0.46) : (abreast - 1) * 0.60;
    return { x: manger.x + 1.06 + back * 2.14, z: rows.cow + off };
  }
  const news = (kind, animal, i, n) => {
    const w = WAYS[kind]; const b = atGrass(kind === 'chicken' ? 'hen' : kind, w.size * (0.94 + 0.12 * own(animal.id, 0.377)), own(animal.id, 0.618) * 6.28); const r = bay(kind);
    if (kind === 'cow') Object.assign(b, place(i, n), { yaw: WEST }); else Object.assign(b, { x: r.minX + (r.maxX - r.minX) * own(animal.id, 0.271), z: r.minZ + (r.maxZ - r.minZ) * own(animal.id, 0.733), yaw: own(animal.id, 0.511) * 6.28 });
    b.y = kind === 'chicken' ? 0.05 : floor;
    return { id: animal.id, as: coat(kind === 'chicken' ? 'hen' : kind, own(animal.id, 0.6180339), own(animal.id, 0.7548777)), b, mode: 'stand', left: range(0, 3), stuck: 0, muck: 0.1 + 0.5 * own(animal.id, 0.419) };
  };

  /** What next, for one that goes about. */
  function next(kind, one) {
    const r = bay(kind); const roll = Math.random(); one.stuck = 0;
    if (one.mode !== 'walk' && roll < (kind === 'cat' ? 0.45 : 0.72)) {
      one.mode = 'walk'; one.left = 14; one.at = null;
      // Up and down it, for a dog.
      Object.assign(one, { tx: kind === 'dog' ? (one.b.x < (r.minX + r.maxX) / 2 ? r.maxX - 0.4 : r.minX + 0.6) : range(r.minX, r.maxX), tz: range(r.minZ, r.maxZ) });
      if (kind === 'sheep' && Math.random() < 0.45) { Object.assign(one, { tx: manger.x + 0.72, tz: rows.sheep + range(-0.5, 0.5) }); one.at = 'manger'; }
      return;
    }
    const does = { sheep: ['graze', 'graze', 'stand', 'lie'], dog: ['stand', 'sit', 'stand'], cat: ['sit', 'sit', 'lie', 'stand'], chicken: ['graze', 'graze', 'graze', 'stand'] }[kind];
    one.mode = does[Math.floor(Math.random() * does.length)]; one.left = one.mode === 'lie' ? range(15, 40) : one.mode === 'sit' ? range(5, 16) : one.mode === 'graze' ? range(3, 9) : range(1, 4);
  }

  /* Sent out after something, and home again: `after` says where that is, for as
     long as it is anywhere. */
  function errand(kind, one, dt) {
    const { b, out } = one; const w = WAYS[kind]; const r = bay(kind); const door = { x: r.maxX + 0.9, z: rows[kind] };
    const it = out.after(b); let aim = null; let speed = 0; out.left -= dt;
    if (out.part === 'waits') { if (it) out.part = 'goes'; else if (out.left < 0) one.out = null; }
    if (out.part === 'goes' && b.x > r.maxX + 0.5) out.part = 'after';
    if (out.part === 'after' && !it) Object.assign(out, { part: 'stands', left: 2.4 });
    if (out.part === 'stands' && out.left < 0) out.part = 'home';
    if (out.part === 'goes') [aim, speed] = [door, RUNS[kind]];
    else if (out.part === 'after') { aim = it; speed = Math.hypot(it.x - b.x, it.z - b.z) > 0.9 ? RUNS[kind] : 0; }
    else if (out.part === 'home') {
      const outside = b.x > r.maxX + 0.1; aim = outside && Math.abs(b.z - door.z) > 0.4 ? door : { x: r.maxX - 0.7, z: rows[kind] }; speed = w.pace * 1.7;
      if (!outside && Math.hypot(aim.x - b.x, aim.z - b.z) < 0.4) { one.out = null; one.mode = 'stand'; one.left = 2; }
    }
    if (b.lie > 0.1) speed = 0; // up first
    const towards = aim && Math.atan2(aim.x - b.x, aim.z - b.z);
    if (aim) { const d = wrap(towards - b.yaw); b.yaw += Math.sign(d) * Math.min(Math.abs(d), 7.5 * dt); speed *= Math.max(0.15, Math.cos(Math.min(1.5, Math.abs(d)))); }
    out.v += (speed - out.v) * (1 - Math.exp(-6 * dt));
    b.x += Math.sin(b.yaw) * out.v * dt; b.z += Math.cos(b.yaw) * out.v * dt;
    const high = b.x > x1 + 0.35 ? rise(b.x, b.z) : floor; b.y += (high - b.y) * (1 - Math.exp(-14 * dt));
    return { speed: out.v, towards };
  }

  const api = {
    pens, herd,
    /** One of them that is on duty goes after what `after` says; false if there is none. */
    send(kind, after, fit = () => true) {
      const one = pens[kind].find((o) => !o.out && fit(o.id));
      if (one) one.out = { part: 'waits', after, left: 8, v: 0 };
      return !!one;
    },
    /** `herds` is { kind: [{ id, state }] }; `of(kind, i, animal)` says what else
        there is to know of one: { down, held }. */
    step(dt, herds, of, her) {
      for (const [kind, w] of Object.entries(WAYS)) {
        const list = herds[kind] ?? []; const n = Math.min(list.length, api.most); const was = pens[kind]; const r = bay(kind);
        const now = list.slice(0, n).map((animal, i) => was.find((o) => o.id === animal.id) ?? news(kind, animal, i, n));
        pens[kind] = now;
        now.forEach((one, i) => {
          const { b } = one; const animal = list[i]; const { down, held } = of(kind, i, animal); const hungry = animal.state !== 'producing'; const f = figure(kind);
          const [dx, dz] = [her.x - b.x, her.z - b.z]; const near = Math.hypot(dx, dz); const look = Math.max(-1.25, Math.min(1.25, wrap(Math.atan2(dx, dz) - b.yaw)));
          let does = 'stand'; let speed = 0; let towards = null; let turn = null; let gaze = 0;
          if (one.out) { stir(f, b, dt, errand(kind, one, dt)); return; }
          if (kind === 'cow') {
            const home = place(i, n); const off = Math.hypot(home.x - b.x, home.z - b.z);
            one.left -= dt; if (one.left < 0) { one.mode = Math.random() < 0.7 ? 'feed' : 'stand'; one.left = one.mode === 'feed' ? range(12, 40) : range(4, 11); }
            if (off > 0.06 && b.lie < 0.02) { speed = Math.min(w.pace, off); towards = off > 0.5 ? Math.atan2(home.x - b.x, home.z - b.z) : WEST; b.x += ((home.x - b.x) / off) * speed * dt; b.z += ((home.z - b.z) / off) * speed * dt; } else towards = WEST;
            if (hungry) { turn = near < 7 ? look : 0.7 * Math.sin(b.t * 0.3 + b.beat); gaze = -0.05; } else if (down) does = 'lie'; else if (held) turn = look; else if (one.mode === 'feed' && !speed) does = 'feed';
            b.yaw += wrap(towards - b.yaw) * (1 - Math.exp(-1.6 * dt));
          } else {
            const rests = hungry && (kind === 'dog' || kind === 'cat');
            if (rests || (down && !hungry)) does = 'lie';
            else if (hungry || held) turn = near < 6 ? look : null;
            else {
              one.left -= dt;
              if (one.mode === 'walk') {
                const [gx, gz] = [one.tx - b.x, one.tz - b.z]; const far = Math.hypot(gx, gz); towards = Math.atan2(gx, gz);
                if (far < w.wide || one.left < 0 || one.stuck > 1.5) { if (one.at === 'manger' && far < w.wide) { one.mode = 'feed'; one.left = range(6, 16); } else next(kind, one); } else if (b.lie < 0.03 && b.sit < 0.03) speed = w.pace * Math.max(0, Math.cos(wrap(towards - b.yaw))) ** 1.5 * Math.min(1, 0.35 + far);
              } else if (one.left < 0) next(kind, one);
              if (one.mode === 'feed') { does = 'feed'; towards = WEST; } else if (one.mode !== 'walk') { does = one.mode; if (kind !== 'chicken' && does !== 'graze' && near < 3) turn = look; }
            }
            if (towards !== null) { const d = wrap(towards - b.yaw); b.yaw += Math.sign(d) * Math.min(Math.abs(d), w.turns * dt * Math.min(1, 0.25 + Math.abs(d))); }
            const [ox, oz] = [b.x, b.z]; b.x += Math.sin(b.yaw) * speed * dt; b.z += Math.cos(b.yaw) * speed * dt;
            // Not through one another, nor through her, nor the wall.
            for (const o of now) {
              if (o === one) continue;
              const [ex, ez] = [b.x - o.b.x, b.z - o.b.z]; const gap = Math.hypot(ex, ez) || 1e-3; const least = w.wide * 2.1;
              if (gap < least) { const by = Math.min(least - gap, 0.8 * dt); b.x += (ex / gap) * by; b.z += (ez / gap) * by; }
            }
            if (near < 0.3 + w.wide && !held) { const by = Math.min(0.3 + w.wide - near, 1.2 * dt); b.x -= (dx / (near || 1)) * by; b.z -= (dz / (near || 1)) * by; }
            b.x = Math.min(r.maxX, Math.max(r.minX, b.x)); b.z = Math.min(r.maxZ, Math.max(r.minZ, b.z));
            const went = Math.hypot(b.x - ox, b.z - oz); one.stuck = speed > 0.1 && went < speed * dt * 0.4 ? one.stuck + dt : 0;
          }
          stir(f, b, dt, { does: does === 'feed' ? 'eat' : does, down: does === 'feed' ? feed[kind] : null, speed, towards, turn, look: gaze, glad: kind === 'dog' && near < 3.5 });
        });
      }
    },
    /** Them all into the herd, as seen from `eye`. */
    show(eye, of) {
      herd.begin();
      for (const [kind, list] of Object.entries(pens)) list.forEach((one, i) => herd.add(one.as, one.b, Math.hypot(one.b.x - eye.x, one.b.z - eye.z), { muck: kind === 'cow' ? one.muck : one.muck * 0.4, ...of(kind, i, one) }));
      return herd.end();
    },
    most: 6,
    /** Where one is; what of it is nearest to `who`; and where she would stand to see to it. */
    slot(kind, index, who = null) {
      const list = pens[kind]; const one = list[Math.min(index, list.length - 1)];
      if (!one) return null;
      const { b } = one;
      if (kind !== 'cow') return { x: b.x, z: b.z };
      // Down the length of her back, and beside her flank if there is room to be.
      const t = who ? Math.max(-0.8, Math.min(0.8, (who.x - b.x) * Math.sin(b.yaw) + (who.z - b.z) * Math.cos(b.yaw))) : 0;
      const tries = [[-0.25, 0.62], [-0.25, -0.62], [-1.2, 0]].map(([along, side]) => {
        const p = { x: b.x + Math.sin(b.yaw) * along - Math.cos(b.yaw) * side, z: b.z + Math.cos(b.yaw) * along + Math.sin(b.yaw) * side };
        const room = Math.min(half + 0.06 - Math.abs(p.z - rows.cow), ...list.filter((o) => o !== one).map((o) => { const l = Math.max(-0.9, Math.min(0.9, (p.x - o.b.x) * Math.sin(o.b.yaw) + (p.z - o.b.z) * Math.cos(o.b.yaw))); return Math.hypot(p.x - o.b.x - Math.sin(o.b.yaw) * l, p.z - o.b.z - Math.cos(o.b.yaw) * l) - WAYS.cow.wide - 0.2; }));
        return { p, room: Math.min(room, 0.1) };
      });
      const { p } = tries.reduce((best, k) => (k.room > best.room + 0.02 ? k : best));
      return { x: b.x + Math.sin(b.yaw) * t, z: b.z + Math.cos(b.yaw) * t, stand: p };
    },
    /** What she cannot walk through. */
    solids: () => pens.cow.flatMap(({ b }) => [-0.55, 0, 0.5].map((l) => ({ x: b.x + Math.sin(b.yaw) * l, z: b.z + Math.cos(b.yaw) * l, r: 0.30, h: 1.2, id: 'cow' }))),
  };
  return api;
}
