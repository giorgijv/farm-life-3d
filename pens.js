/* pens.js — what the animals at number 7 do all day, where there are real ones
 * to be had (beasts.js).
 *
 * The cows are in their part of the long house as cows are: each in her own
 * place with her head over the manger, three abreast with room between them, and
 * another row behind when there are more. The sheep have their fold to walk about
 * in, the pig its sty and the hens their part of the building; the dog walks up and down inside
 * the gate, and the cat is under the grapes. A hungry one stands where it
 * is and looks at whoever comes in, which is how you tell. When it is dark they
 * lie down, all but the ones who are at work.
 */
import { atGrass, coat, stir } from './beasts.js';
import { nodTo } from './paces.js';

const WAYS = {
  cow: { size: 0.92, wide: 0.33, pace: 0.45 },
  sheep: { size: 1, wide: 0.34, pace: 0.5, turns: 2.2 },
  pig: { size: 1, wide: 0.32, pace: 0.55, turns: 2.4 },
  dog: { size: 1, wide: 0.26, pace: 1.05, turns: 4 },
  cat: { size: 1, wide: 0.14, pace: 0.62, turns: 5 },
  chicken: { size: 1, wide: 0.14, pace: 0.42, turns: 6 },
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const range = (a, b) => a + Math.random() * (b - a);
const RUNS = { dog: 6.6, cat: 5.2 };
const own = (id, by) => (((Number(id) || 1) * by) % 1 + 1) % 1; // always the same for the same one
const EAST = Math.PI / 2; // which is where the hay is
const WEST = -Math.PI / 2; // and the trough, which is by the gate
const ABREAST = 1.5;

/** `bays` is the floor each kind has, and how far along it the manger is where it
    has one (plot.js); `high` how high the hay in that is; `floor(kind)` how high
    they stand; `ways(from, to)` the way from one place to another. */
export function buildPens(herd, { bays, high, floor, rise = () => 0.05, ways = (from, to) => [to] }) {
  const pens = Object.fromEntries(Object.keys(WAYS).map((k) => [k, []]));
  const figure = (kind) => herd.figure(kind === 'chicken' ? 'hen' : kind);
  const feed = { cow: nodTo(figure('cow'), (high.cow - floor('cow')) / WAYS.cow.size), sheep: nodTo(figure('sheep'), high.sheep - floor('sheep')), pig: nodTo(figure('pig'), high.pig - floor('pig')) };
  const bay = (kind) => bays[kind];
  const middle = (r) => ({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 });

  /* The first in the middle, one either side of her, and then the same again a
     length behind: with room to walk up between any two of them. */
  function place(i) {
    const r = bays.cow;
    return { x: r.manger - 1.06 - Math.floor(i / 3) * 2.14, z: middle(r).z + [0, -ABREAST, ABREAST][i % 3] };
  }
  const news = (kind, animal, i) => {
    const w = WAYS[kind]; const b = atGrass(kind === 'chicken' ? 'hen' : kind, w.size * (0.94 + 0.12 * own(animal.id, 0.377)), own(animal.id, 0.618) * 6.28); const r = bay(kind);
    if (kind === 'cow') Object.assign(b, place(i), { yaw: EAST }); else Object.assign(b, { x: r.minX + (r.maxX - r.minX) * own(animal.id, 0.271), z: r.minZ + (r.maxZ - r.minZ) * own(animal.id, 0.733), yaw: own(animal.id, 0.511) * 6.28 });
    b.y = floor(kind);
    return { id: animal.id, as: coat(kind === 'chicken' ? 'hen' : kind, own(animal.id, 0.6180339), own(animal.id, 0.7548777)), b, mode: 'stand', left: range(0, 3), stuck: 0, muck: 0.1 + 0.5 * own(animal.id, 0.419) };
  };

  /** What next, for one that goes about. */
  function next(kind, one) {
    const r = bay(kind); const roll = Math.random(); one.stuck = 0;
    if (one.mode !== 'walk' && roll < (kind === 'cat' ? 0.45 : 0.72)) {
      one.mode = 'walk'; one.left = 14; one.at = null;
      // Up and down it, for a dog.
      Object.assign(one, { tx: kind === 'dog' ? (one.b.x < (r.minX + r.maxX) / 2 ? r.maxX - 0.4 : r.minX + 0.6) : range(r.minX, r.maxX), tz: range(r.minZ, r.maxZ) });
      if (kind === 'sheep' && Math.random() < 0.45) { Object.assign(one, { tx: r.manger - 0.72, tz: middle(r).z - 0.5 + range(-1.1, 1.1) }); one.at = 'manger'; }
      if (kind === 'pig' && Math.random() < 0.45) { Object.assign(one, { tx: r.trough.x + 0.88, tz: r.trough.z + range(-0.3, 0.3) }); one.at = 'manger'; }
      return;
    }
    const does = { sheep: ['graze', 'graze', 'stand', 'lie'], pig: ['graze', 'graze', 'stand', 'lie', 'lie'], dog: ['stand', 'sit', 'stand'], cat: ['sit', 'sit', 'lie', 'stand'], chicken: ['graze', 'graze', 'graze', 'stand'] }[kind];
    one.mode = does[Math.floor(Math.random() * does.length)]; one.left = one.mode === 'lie' ? range(15, 40) : one.mode === 'sit' ? range(5, 16) : one.mode === 'graze' ? range(3, 9) : range(1, 4);
  }

  /* Sent out after something, and home again: `after` says where that is, for as
     long as it is anywhere. The way there is looked for, and looked for again as
     what it is after goes somewhere else. */
  function errand(kind, one, dt) {
    const { b, out } = one; const w = WAYS[kind]; const r = bay(kind);
    const it = out.after(b); let to = null; let speed = 0; out.left -= dt; out.looked -= dt;
    if (out.part === 'waits') { if (it) out.part = 'after'; else if (out.left < 0) one.out = null; }
    if (out.part === 'after' && !it) Object.assign(out, { part: 'stands', left: 2.4 });
    if (out.part === 'stands' && out.left < 0) Object.assign(out, { part: 'home', looked: 0 });
    if (out.part === 'after') { to = it; speed = Math.hypot(it.x - b.x, it.z - b.z) > 0.9 ? RUNS[kind] : 0; }
    else if (out.part === 'home') {
      to = middle(r); speed = w.pace * 1.7;
      if (b.x > r.minX && b.x < r.maxX && b.z > r.minZ && b.z < r.maxZ) { one.out = null; one.mode = 'stand'; one.left = 2; }
    }
    if (to && (!out.way || out.looked < 0)) { out.way = ways(b, to) ?? [to]; out.looked = 0.6; }
    if (to) while (out.way.length > 1 && Math.hypot(out.way[0].x - b.x, out.way[0].z - b.z) < 0.4) out.way.shift();
    const aim = to && out.way[0];
    if (b.lie > 0.1) speed = 0; // up first
    const towards = aim && Math.atan2(aim.x - b.x, aim.z - b.z);
    if (aim) { const d = wrap(towards - b.yaw); b.yaw += Math.sign(d) * Math.min(Math.abs(d), 7.5 * dt); speed *= Math.max(0.15, Math.cos(Math.min(1.5, Math.abs(d)))); }
    out.v += (speed - out.v) * (1 - Math.exp(-6 * dt));
    b.x += Math.sin(b.yaw) * out.v * dt; b.z += Math.cos(b.yaw) * out.v * dt;
    b.y += (rise(b.x, b.z) - b.y) * (1 - Math.exp(-14 * dt));
    return { speed: out.v, towards };
  }

  const api = {
    pens, herd,
    /** One of them that is on duty goes after what `after` says; false if there is none. */
    send(kind, after, fit = () => true) {
      const one = pens[kind].find((o) => !o.out && fit(o.id));
      if (one) one.out = { part: 'waits', after, left: 8, v: 0, looked: 0, way: null };
      return !!one;
    },
    /** `herds` is { kind: [{ id, state }] }; `of(kind, i, animal)` says what else
        there is to know of one: { down, held }. */
    step(dt, herds, of, her) {
      for (const [kind, w] of Object.entries(WAYS)) {
        const list = herds[kind] ?? []; const n = Math.min(list.length, api.most); const was = pens[kind]; const r = bay(kind);
        const now = list.slice(0, n).map((animal, i) => was.find((o) => o.id === animal.id) ?? news(kind, animal, i));
        pens[kind] = now;
        now.forEach((one, i) => {
          const { b } = one; const animal = list[i]; const { down, held } = of(kind, i, animal); const hungry = animal.state !== 'producing'; const f = figure(kind);
          const [dx, dz] = [her.x - b.x, her.z - b.z]; const near = Math.hypot(dx, dz); const look = Math.max(-1.25, Math.min(1.25, wrap(Math.atan2(dx, dz) - b.yaw)));
          let does = 'stand'; let speed = 0; let towards = null; let turn = null; let gaze = 0;
          if (one.out) { stir(f, b, dt, errand(kind, one, dt)); return; }
          if (kind === 'cow') {
            const home = place(i); const off = Math.hypot(home.x - b.x, home.z - b.z);
            one.left -= dt; if (one.left < 0) { one.mode = Math.random() < 0.7 ? 'feed' : 'stand'; one.left = one.mode === 'feed' ? range(12, 40) : range(4, 11); }
            if (off > 0.06 && b.lie < 0.02) { speed = Math.min(w.pace, off); towards = off > 0.5 ? Math.atan2(home.x - b.x, home.z - b.z) : EAST; b.x += ((home.x - b.x) / off) * speed * dt; b.z += ((home.z - b.z) / off) * speed * dt; } else towards = EAST;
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
              if (one.mode === 'feed') { does = 'feed'; towards = kind === 'pig' ? WEST : EAST; } else if (one.mode !== 'walk') { does = one.mode; if (kind !== 'chicken' && does !== 'graze' && near < 3) turn = look; }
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
      for (const [kind, list] of Object.entries(pens)) list.forEach((one, i) => herd.add(one.as, one.b, Math.hypot(one.b.x - eye.x, one.b.z - eye.z), { muck: kind === 'cow' ? one.muck : kind === 'pig' ? 0.35 + one.muck : one.muck * 0.4, ...of(kind, i, one) }));
      return herd.end();
    },
    most: 6,
    /** Where one is; what of it is nearest to `who`; and where she would stand to see to it. */
    slot(kind, index, who = null) {
      const list = pens[kind]; const one = list[Math.min(index, list.length - 1)];
      if (!one) return null;
      const { b } = one; const r = bays.cow;
      if (kind !== 'cow') return { x: b.x, z: b.z };
      // Down the length of her back, and beside her flank if there is room to be.
      const t = who ? Math.max(-0.8, Math.min(0.8, (who.x - b.x) * Math.sin(b.yaw) + (who.z - b.z) * Math.cos(b.yaw))) : 0;
      const tries = [[-0.25, 0.62], [-0.25, -0.62], [-1.2, 0]].map(([along, side]) => {
        const p = { x: b.x + Math.sin(b.yaw) * along - Math.cos(b.yaw) * side, z: b.z + Math.cos(b.yaw) * along + Math.sin(b.yaw) * side };
        const room = Math.min((r.maxZ - r.minZ) / 2 - Math.abs(p.z - middle(r).z), ...list.filter((o) => o !== one).map((o) => { const l = Math.max(-0.9, Math.min(0.9, (p.x - o.b.x) * Math.sin(o.b.yaw) + (p.z - o.b.z) * Math.cos(o.b.yaw))); return Math.hypot(p.x - o.b.x - Math.sin(o.b.yaw) * l, p.z - o.b.z - Math.cos(o.b.yaw) * l) - WAYS.cow.wide - 0.2; }));
        return { p, room: Math.min(room, 0.1) };
      });
      const { p } = tries.reduce((best, k) => (k.room > best.room + 0.02 ? k : best));
      return { x: b.x + Math.sin(b.yaw) * t, z: b.z + Math.cos(b.yaw) * t, stand: p };
    },
    /** What she cannot walk through. */
    solids: () => pens.cow.flatMap(({ b }) => [-0.55, 0, 0.5].map((l) => ({ x: b.x + Math.sin(b.yaw) * l, z: b.z + Math.cos(b.yaw) * l, r: 0.27, h: 1.2, id: 'cow' }))),
  };
  return api;
}
