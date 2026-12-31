/* people.js — the people of Khoni, and what they do all day; and Farm City's,
 * who do much the same (citizens.js).
 *
 * There are never more of them than there is room for near her: some five
 * dozen, out of a town of a few hundred, who come out of doors and gates and
 * round corners, have somewhere to be, get there, and go in again. Nobody
 * comes from nowhere or goes nowhere while she could be looking. The places
 * where people stop — a stall, a bench by a gate, a table with a backgammon
 * board, the shelter where the minibus comes, a corner that is good for
 * talking on — are kept filled about as full as the hour of the day would
 * have them.
 *
 * A farm day is ninety seconds, so they cannot live by its clock: a walk to
 * the shop would take until evening. What the hour sets is how many are out.
 * How long anyone stays anywhere is in ordinary seconds.
 *
 * They keep to the pavement and to the right of it, look before they cross,
 * go round each other and round her, look up as she passes and greet her if
 * they are that sort, and get out of the way of a car. Nobody here is ever
 * hurt: `ahead` tells a driver how far there is before the nearest person,
 * and scene.js has the car stop short of them.
 *
 * What they look like is folk.js, or bodies.js on a machine that can draw it;
 * and where they may walk is walks.js.
 */
import { buildFolk, STYLE } from './folk.js';
import { BUILD } from './farmer.js';
import { pushOut } from './khoni.js';
import { dress, swingArms } from './bodies.js';
import { MORE, POSE } from './gait.js';
import { GROUND, buildFeet, stepOut } from './legs.js';

const { THIGH, SHIN, HIP_Y } = BUILD;
const TAU = Math.PI * 2;
const MOST = 61; // all told
const POSTED = 34; // of them, how many may be stopping somewhere
const DRAWN = 45; // in one picture
const PLAIN = 19; // and further off than this, without a face
const NEAR = 66; // as far as places are kept filled
const FAR = 88; // where the forgotten are forgotten
const BODY = 0.27;
export { GROUND };

/* The numbers of a pose, by name: the first sixteen in the order folk.js wants
   them in, and a few more that only a body with elbows can do (gait.js). */
const P = { thighL: 0, thighR: 1, kneeL: 2, kneeR: 3, armL: 4, armR: 5, elbowL: 6, elbowR: 7, lean: 8, turn: 9, nod: 10, up: 11, outL: 12, outR: 13, twist: 14, roll: 15, ...MORE };

/* -------------------------------------------------------------------- */
/* Who they are                                                          */
/* -------------------------------------------------------------------- */

const SKIN = ['#e0b18c', '#d9a57e', '#cf9a72', '#e6bd9a', '#c48f68'];
const HAIR = ['#241a14', '#2e2018', '#3b281a', '#1b1512', '#4a3220', '#5a3a22'];
const GREY = ['#8d8a86', '#a9a6a1', '#c9c6c0', '#6f6b67'];
const WARM = { // but nobody in the purple or the green of whoever farms: one looks for oneself by that
  top: ['#c8453b', '#2f6aa8', '#e6e2d6', '#74803f', '#d99a2b', '#8c4152', '#d8748c', '#2e8f98', '#f0ead8', '#54708c', '#b5653a', '#262a33'],
  bottom: ['#2f3f5c', '#3b3f47', '#5b6b85', '#6b5a45', '#24272d', '#8a7a5c', '#44556f'],
  skirt: ['#5a3f66', '#2c3550', '#8c3f4a', '#3f5f52', '#3a3a3f', '#a86a3a'],
};
const COLD = {
  top: ['#3a3f4a', '#5b3a34', '#2c4056', '#4a4f3a', '#6b4a2f', '#8a2f35', '#26282e', '#57515f', '#7c6a4f'],
  bottom: ['#2b3444', '#33353b', '#23252a', '#4a4136'],
  skirt: ['#33303a', '#3f2c33', '#2b3040', '#3a3a3a'],
};
const SCARF = ['#2a2a2e', '#7a2f3a', '#3a4a6a', '#5a4a3a', '#8a8f98', '#a8483f'];

/* What sorts of people there are, and how many of each to a hundred. */
const SORTS = [
  ['woman', 27], ['man', 29], ['bebia', 14], ['papa', 13], ['girl', 8], ['boy', 9],
];

export function somebody(roll, sort, cold) {
  const c = cold ? COLD : WARM;
  const p = {
    sort, height: 1, girth: 1, style: 0, pace: roll.range(1.2, 1.5),
    skin: roll.pick(SKIN), hair: roll.pick(HAIR), top: roll.pick(c.top), bottom: roll.pick(c.bottom), extra: roll.pick(SCARF),
    // Whether they are the sort to say hello, and which way they sway.
    warm: roll(), beat: roll() * TAU,
  };
  const wear = (...bits) => bits.forEach((b) => { p.style += STYLE[b]; });
  if (sort === 'woman') {
    p.height = roll.range(0.94, 1.02);
    p.girth = roll.range(0.92, 1.08);
    wear(roll.chance(0.6) ? 'long' : 'bun');
    if (roll.chance(0.45)) { wear('skirt'); p.bottom = roll.pick(c.skirt); }
    if (roll.chance(0.4)) { wear('bag'); p.extra = roll.pick(['#d9c7a0', '#b8443a', '#4b6b8a', '#6a8a4b']); }
    if (cold) wear('coat');
  } else if (sort === 'man') {
    p.height = roll.range(1.02, 1.12);
    p.girth = roll.range(0.98, 1.16);
    if (roll.chance(0.35)) wear('beard');
    else if (roll.chance(0.2)) wear('moustache');
    if (roll.chance(cold ? 0.55 : 0.15)) wear('cap');
    else if (roll.chance(0.12)) wear('bald');
    if (cold && roll.chance(0.6)) wear('coat');
    if (roll.chance(0.18)) wear('bag');
  } else if (sort === 'bebia') {
    // A grandmother: in black or near it, with a scarf.
    p.height = roll.range(0.88, 0.95);
    p.girth = roll.range(1.08, 1.24);
    p.pace = roll.range(0.75, 0.95);
    p.hair = roll.pick(GREY);
    p.top = roll.pick(['#26262a', '#3a3340', '#4a3a3a', '#5b5560', '#2f3a44']);
    p.bottom = roll.pick(['#1f1f23', '#2b2830', '#33302f']);
    wear('skirt', roll.chance(0.7) ? 'scarf' : 'bun');
    if (roll.chance(0.4)) wear('bag');
    if (cold) wear('coat');
    p.stoop = 0.14;
  } else if (sort === 'papa') {
    // A grandfather: a cap, a moustache, a jacket whatever the weather.
    p.height = roll.range(0.96, 1.04);
    p.girth = roll.range(1.02, 1.2);
    p.pace = roll.range(0.75, 1.0);
    p.hair = roll.pick(GREY);
    p.top = roll.pick(['#4a4f58', '#5a5042', '#3a4038', '#6a6458', '#d8d4c8', '#7a8a9a']);
    p.bottom = roll.pick(['#3a3a3e', '#4a443a', '#2f3440']);
    p.extra = roll.pick(['#3a3a3a', '#5a5248', '#44403a']);
    wear(roll.chance(0.75) ? 'cap' : 'bald');
    if (roll.chance(0.65)) wear('moustache');
    if (cold || roll.chance(0.3)) wear('coat');
    p.stoop = 0.1;
    p.behind = roll.chance(0.6); // hands clasped behind the back
  } else {
    p.child = true;
    p.height = roll.range(0.64, 0.82);
    p.girth = roll.range(0.94, 1.04);
    p.pace = roll.range(1.35, 1.7);
    if (sort === 'girl') {
      wear(roll.chance(0.6) ? 'long' : 'bun');
      if (roll.chance(0.5)) { wear('skirt'); p.bottom = roll.pick(c.skirt); }
    } else if (roll.chance(0.25)) wear('cap');
    p.extra = roll.pick(['#b8443a', '#3f6fa8', '#d99a2b']);
  }
  return p;
}

/* -------------------------------------------------------------------- */
/* How full the streets are                                              */
/* -------------------------------------------------------------------- */

/* By the hour: how many are walking, near her, on a dry day. */
const OUT = [[0, 3], [5, 3], [7, 14], [9, 26], [12, 27], [15, 26], [18, 29], [21, 17], [23, 6], [24, 3]];
/* And fewer than that, walking or stopping, so that with those who are always there it comes
   to a tenth fewer in all: there is room to look about. But nobody behind a stall is let go. */
const SHARE = 0.86;
function byHour(table, hour) {
  for (let i = 1; i < table.length; i += 1) {
    if (hour <= table[i][0]) {
      const [a, u] = table[i - 1];
      const [b, v] = table[i];
      return u + ((v - u) * (hour - a)) / (b - a);
    }
  }
  return table.at(-1)[1];
}

/* What can be done in one place: from when to when, how likely the place is
   to be taken, how long somebody stays, and who. */
const SPOTS = {
  sell: { from: 7.5, to: 19.5, full: 0.92, stay: [500, 900], who: { woman: 4, man: 3, bebia: 3, papa: 2 } },
  sit: { from: 7, to: 22.5, full: 0.5, stay: [35, 110], who: { woman: 3, man: 3, bebia: 3, papa: 3, girl: 1, boy: 1 } },
  gate: { from: 8, to: 21.5, full: 0.42, stay: [60, 180], who: { bebia: 5, papa: 5, woman: 1 } },
  game: { from: 9, to: 21, full: 0.85, stay: [120, 260], who: { papa: 5, man: 2 } },
  wait: { from: 6.5, to: 21, full: 0.55, stay: [30, 80], who: { woman: 3, man: 3, bebia: 2, girl: 1, boy: 1 } },
  talk: { from: 7.5, to: 22.5, full: 0.4, stay: [30, 90], who: { woman: 4, man: 4, bebia: 2, papa: 3, girl: 1, boy: 1 } },
  play: { from: 9.5, to: 20, full: 0.8, stay: [50, 140], who: { girl: 3, boy: 3 } }, // khonipark.js
  cafe: { from: 8, to: 22, full: 0.7, stay: [70, 200], who: { woman: 4, man: 4, bebia: 1, papa: 2 } },
  keep: { from: 8, to: 20, full: 0.35, stay: [30, 90], who: { woman: 3, man: 3, papa: 1 } },
  priest: { from: 10, to: 17, full: 0.9, stay: [90, 200], who: { man: 1 } }, // at nine and at five they are inside, and singing
  // Waiting for something she has been asked to bring, at any hour.
  meet: { from: 0, to: 24, full: 1, stay: [1e6, 1e6], who: { woman: 1 } },
};

/* A small dice of its own, so that the same start gives the same town. */
function rolling(seed) {
  let s = seed >>> 0;
  const roll = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  roll.range = (a, b) => a + (b - a) * roll();
  roll.pick = (list) => list[Math.floor(roll() * list.length)];
  roll.chance = (p) => roll() < p;
  roll.from = (weights) => {
    const list = Array.isArray(weights) ? weights : Object.entries(weights);
    let at = roll() * list.reduce((a, e) => a + e[1], 0);
    for (const [k, w] of list) { at -= w; if (at <= 0) return k; }
    return list[0][0];
  };
  return roll;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (v) => v * v * (3 - 2 * v);

/* -------------------------------------------------------------------- */

/** `ground` is how high it is under somebody, where it is not all one height;
    `busy` how much of a town it is at a point, from 0 to 1; `room` how many
    people there may be, and what share of OUT are walking; and `residents`
    whoever is always the same one (neighbours.js). */
export function buildPeople({ town, uniforms, seed = 7, hours = {}, ground = null, busy = null, residents = {}, visits = {}, room = { all: MOST, posted: POSTED, drawn: DRAWN, out: 1 } }) {
  /* The sellers keep the bazaar's hours, which are the game's to say. */
  const POSTS = { ...SPOTS, sell: { ...SPOTS.sell, ...hours.bazaar } };
  const { streets, solids, walks, homes, centre } = town;
  const roll = rolling(seed);
  const folk = buildFolk(room.drawn, uniforms);
  const under = (x, z) => ground?.(x, z) ?? GROUND;
  /* Would anybody be there, as likely as not? */
  const likely = (n) => !busy || roll.chance(busy(n.x, n.z));
  const people = [];
  let nextId = 1;

  /* ---- Where people stop -------------------------------------------- */

  const spots = [];
  /* Where someone gets up to from a seat: straight in front of it, or round
     the end where there is a table in front. */
  const standBy = (x, z, s, c) => {
    for (const [f, side] of [[0.72, 0], [0.5, 0.75], [0.5, -0.75], [0.3, 1], [0.3, -1], [0, 1.1], [0, -1.1]]) {
      const at = { x: x + s * f + c * side, z: z + c * f - s * side };
      if (!solids.hit(at.x, at.z, BODY + 0.05)) return at;
    }
    return { x: x + s * 0.72, z: z + c * 0.72 };
  };
  const spot = (kind, x, z, yaw, more = {}) => {
    const s = { id: spots.length, kind, x, z, yaw, stand: more.stand ?? { x, z }, by: null, coming: null, next: 0, ...more };
    s.node = walks.start(s.stand.x, s.stand.z);
    if (s.node) spots.push(s);
    return s;
  };
  const bench = (b, kind) => {
    for (let i = 0; i < b.seats; i += 1) {
      const u = (i - (b.seats - 1) / 2) * 0.62;
      const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
      const x = b.x + u * c;
      const z = b.z - u * s;
      spot(kind, x + s * 0.06, z + c * 0.06, b.yaw, { stand: standBy(x, z, s, c), bench: b, high: b.high ?? (kind === 'gate' ? 0.43 : b.game ? 0.42 : 0.47) });
    }
  };
  for (const b of centre.seats) bench(b, b.game ? 'game' : b.stop ? 'wait' : b.table !== undefined ? 'cafe' : 'sit');
  for (const h of homes) if (h.bench) bench(h.bench, 'gate');
  const fronts = [];
  /* And those that are somebody's own (OUTDOORS) have the same one behind them every day,
     from when it opens until it shuts, in the apron that is theirs; and one that stands
     inside (`inside`) is only to be reached from in front, and is there or is not. */
  for (const s of new Set([...centre.stalls, ...(centre.counters ?? [])])) {
    let theirs = null;
    if (s.who) {
      const who = somebody(rolling(s.seed), s.sort, false);
      who.style = (who.style & ~(STYLE.bag + STYLE.coat + STYLE.apron)) + STYLE.apron; who.extra = ['#e8e4d8', '#3f6f9a', '#7a9a5a', '#c9574b'][s.seed % 4];
      theirs = { theirs: true, look: { sort: s.sort, name: s.who, who } };
    }
    fronts.push(spot('buy', s.buyer.x, s.buyer.z, s.buyer.yaw, { before: s }));
    spot('sell', s.seller.x, s.seller.z, s.seller.yaw, { stall: s, ...(s.inside && { stand: s.buyer }), ...theirs });
  }
  /* When a place is one to be at: a kiosk a little before its shutter goes up, and until it is down. */
  const times = (s) => (s?.stall?.inside && hours.kiosks ? { from: hours.kiosks.from - 0.15, to: hours.kiosks.to + 0.1 } : null);
  for (const d of walks.doors.filter((k) => k.shop)) {
    const side = d.yaw + Math.PI / 2;
    const [x, z] = [d.node.x + Math.sin(side) * 0.95, d.node.z + Math.cos(side) * 0.95];
    if (!solids.hit(x, z, BODY)) spot('keep', x, z, d.yaw);
  }
  {
    const c = walks.doors.find((d) => d.id === 'church');
    // Beside the door, and not before it: one can go in there.
    if (c) { const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)]; const e = [1.7, -1.7, 2.2, -2.2].find((u) => !solids.hit(c.node.x + s * 0.6 + k * u, c.node.z + k * 0.6 - s * u, BODY + 0.1)) ?? 1.7; spot('priest', c.node.x + s * 0.6 + k * e, c.node.z + k * 0.6 - s * e, c.yaw - Math.sign(e) * 0.4); }
  }
  /* Two and two, where the swings are and the slide: at a game with their hands. */
  for (const [g, u, v] of centre.park?.play ? [[0, -2.9, 2.4], [0, 2.9, -2.2], [1, 1.6, 2.1], [2, 0, 0]] : []) {
    const { x, z } = centre.park.play[g] ?? centre.pitch; const group = []; const a = g + u;
    if ([0, 1].every((i) => !solids.hit(x + u + Math.sin(a) * (i - 0.5) * 0.76, z + v + Math.cos(a) * (i - 0.5) * 0.76, BODY))) for (const i of [0, 1]) group.push(spot('play', x + u + Math.sin(a) * (i - 0.5) * 0.76, z + v + Math.cos(a) * (i - 0.5) * 0.76, a + (i ? Math.PI : 0), { group }));
  }
  /* Good corners to talk on: here and there along the pavements and about
     the open places, two or three facing in, off the line others walk. */
  {
    const chosen = [];
    // And not before a door: she wants to go in there, and so would anybody.
    const inTheDoor = (p) => walks.doors.some(({ node, yaw }) => {
      const [dx, dz, s, c] = [p.x - node.x, p.z - node.z, Math.sin(yaw), Math.cos(yaw)];
      const off = dx * s + dz * c;
      return off > -0.6 && off < 3 && Math.abs(dx * c - dz * s) < 1.4;
    });
    for (const n of walks.nodes) {
      if (!n.on || n.theirs || (!n.open && !n.edge)) continue;
      if (!n.open && !n.edge.pave && !roll.chance(0.25)) continue;
      if (busy && busy(n.x, n.z) < 0.7) continue;
      if (!roll.chance(0.3) || chosen.some((k) => Math.hypot(k.x - n.x, k.z - n.z) < 16)) continue; // further apart than they were, as the streets are longer: there were twice as many by the bus station
      const many = roll.chance(0.4) ? 3 : 2;
      const a = roll() * TAU;
      const r = many === 3 ? 0.62 : 0.5;
      const at = Array.from({ length: many }, (_, i) => {
        const t = a + (i / many) * TAU;
        return { x: n.x + Math.sin(t) * r, z: n.z + Math.cos(t) * r, yaw: t + Math.PI };
      });
      if (at.some((p) => solids.hit(p.x, p.z, BODY) || streets.onRoad(p.x, p.z, -0.05))) continue;
      chosen.push(n);
      if (at.some(inTheDoor)) continue;
      const group = [];
      for (const p of at) group.push(spot('talk', p.x, p.z, p.yaw, { group }));
    }
  }
  /* The ends of a table, or of a talk, are filled together. */
  const games = spots.filter((s) => s.kind === 'game');
  for (const s of games) s.group = games.filter((k) => Math.hypot(k.x - s.x, k.z - s.z) < 2);
  const chairs = spots.filter((s) => s.kind === 'cafe');
  for (const s of chairs) s.group = chairs.filter((k) => k.bench.table === s.bench.table);

  /* One more, that moves: wherever somebody is waiting for her. */
  const meeting = { id: spots.length, kind: 'meet', off: true, x: 0, z: 0, yaw: 0, stand: null, by: null, coming: null, next: 0, node: null };
  spots.push(meeting);

  /* And those that belong to somebody: the places in the yards of whoever lives
     there (nextdoor.js), which nobody else ever has, by whose and which. */
  const own = {};
  for (const h of homes) {
    for (const [k, q] of Object.entries((h.who && h.places) || {})) {
      own[`${h.who}.${k}`] = { ...q, id: spots.length, kind: 'own', off: true, by: null, coming: null, next: 0, node: walks.posts[`${h.who}.${k}`] ?? null };
      spots.push(own[`${h.who}.${k}`]);
    }
  }
  for (const [who, { places }] of Object.entries(visits)) {
    for (const [k, q] of Object.entries(places)) {
      own[`${who}.${k}`] = { ...q, id: spots.length, kind: 'own', off: true, by: null, coming: null, next: 0, node: walks.posts[`${who}.${k}`] ?? null };
      spots.push(own[`${who}.${k}`]);
    }
  }
  const living = Object.entries(residents).map(([id, r]) => {
    const h = homes.find((k) => k.who === r.home);
    return { ...r, id, h, door: walks.gates.find((g) => g.id === h.id), p: null };
  });

  /* How far in from the step a door leads, before whoever goes in at it is
     behind the wall. */
  for (const d of walks.doors) {
    let r = 0.2;
    while (r < 3 && !solids.hit(d.node.x - Math.sin(d.yaw) * r, d.node.z - Math.cos(d.yaw) * r, 0.02)) r += 0.1;
    d.deep = r + 0.42;
  }
  const goals = [
    ...walks.doors.filter((d) => d.deep < 3).map((d) => ({ node: d.node, yaw: d.yaw, deep: d.deep, enter: true, weight: d.shop ? 3 : 1.5, id: d.id })),
    ...walks.gates.map((g) => ({ node: g.door, gate: g.gate, yaw: g.yaw, home: true, weight: g.often ?? 0.6, id: g.id })),
    ...fronts.filter((s) => s.node).map((s) => ({ node: s.node, spot: s, weight: 1.6, id: 'stall' })),
  ].filter((g) => g.node.on && g.weight > 0);

  /* ---- What she can see --------------------------------------------- */

  const eye = { x: 0, y: 3, z: 0, dx: 0, dz: 1, wide: 0.7 };
  const inPicture = (x, z, margin = 0, size = 1.2) => {
    const dx = x - eye.x;
    const dz = z - eye.z;
    const d = Math.hypot(dx, dz);
    if (d < 4) return true;
    return Math.abs(wrap(Math.atan2(dx, dz) - Math.atan2(eye.dx, eye.dz))) < eye.wide + margin + size / d;
  };
  function eyeAt(c) {
    const m = c.matrixWorld.elements;
    eye.x = c.position.x; eye.y = c.position.y; eye.z = c.position.z;
    eye.dx = -m[8]; eye.dz = -m[10];
    eye.wide = Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect);
  }
  /* The lens is a few steps behind her, and people walk there and stand there. Whoever
     is between the two of them, or has it against their back, steps aside: for the
     picture, and not in the street. All of one at once, in a quarter of a second, and
     back as soon. Not whoever she is talking to, and not whoever is with her. */
  let lookedAt = 0; let stubborn = false; let lone = null;
  function inTheWay(p, was) {
    if (stubborn || !her.foot || p.saying > clock) return false;
    const [ex, ez] = [eye.x - her.x, eye.z - her.z]; const far = Math.hypot(ex, ez);
    if (far > 8) return false; // from up there one sees over them
    const [dx, dz] = [p.x - eye.x, p.z - eye.z]; const top = p.y + 1.8 * p.who.height;
    if (Math.hypot(dx, dz) < (was ? 2.1 : 1.9) && eye.y < top + 0.9) return true;
    const along = far > 0.1 ? -(dx * ex + dz * ez) / far : 0;
    if (along < 0 || along > far - 1.25) return false;
    if (eye.y + (0.5 - eye.y) * (along / far) > top) return false; // seen over, to the knees
    return Math.abs(dx * ez - dz * ex) / far < (was ? 0.68 : 0.56);
  }
  function stepAside(p, dt) {
    const to = inTheWay(p, (p.here ?? 1) < 1) ? 0 : 1;
    p.here = p.here === undefined ? to : p.here + Math.max(-dt / 0.25, Math.min(dt / 0.25, to - p.here));
    return p.here;
  }
  const from = { x: 0, y: 0, z: 0 };
  const to = { x: 0, y: 1.1, z: 0 };
  /** Could she see somebody standing there? */
  function seen(x, z, far = 84) {
    if (!inPicture(x, z, 0.12, far > 84 ? 3 : 1.2)) return false;
    if (Math.hypot(x - eye.x, z - eye.z) > far) return false;
    from.x = eye.x; from.y = eye.y; from.z = eye.z;
    to.x = x; to.z = z;
    return town.view(to, from) > 0.99;
  }

  /* ---- Coming and going --------------------------------------------- */

  let cold = false;
  let hour = 12;
  let rain = 0;
  let dark = 0; // 0 while there is still light to walk home by, 1 when there is none
  let clock = 0;
  // `spot` is the seat she has taken, if she has: she counts as company.
  let drawn = 0; // of everybody, in the last picture
  let crowd = null; // bodies.js's, once they have come
  /* Whether they are on their way. Until they are here nobody is to be seen, and
     then they come up out of nothing as somebody does who has stood aside:
     better a street that is empty for a moment than one that is full of
     dolls. folk.js draws them where no others are to be had. */
  let awaited = false;
  const dollsShow = (so) => { for (const m of folk.meshes) if (m.name.startsWith('folk')) m.visible = so; };
  const her = { id: 'her', x: 0, z: 0, foot: true, spot: null };

  function person(x, z, sort, door = false, known = null) {
    if (people.length >= room.all && !known) return null;
    const who = known ?? somebody(roll, sort ?? roll.from(SORTS.filter(([k]) => !(k === 'girl' || k === 'boy') || (hour > 7 && hour < 21))), cold);
    const p = {
      id: nextId, who, inks: folk.inks(who), x, z, yaw: roll() * TAU, vx: 0, vz: 0, speed: 0,
      do: 'walk', way: null, leg: 0, spot: null, then: null, t: 0, until: 0, phase: roll() * TAU, stride: 0,
      pose: new Float32Array(POSE), want: new Float32Array(POSE), look: 0, tip: 0, lit: 0,
      side: roll.range(0.18, 0.4), stuck: 0, hello: 0, greeted: -1e9, fright: 0, y: under(x, z),
    };
    nextId += 1;
    people.push(p);
    if (door) tally.doors += 1; else watch(p, 'came');
    return p;
  }
  /* How they came and how they went, for the tests to ask about. */
  let deaf = false;
  const tally = { came: 0, went: 0, inSight: 0, doors: 0 };
  const watch = (p, how) => {
    tally[how] += 1;
    if (!settling && seen(p.x, p.z)) { tally.inSight += 1; tally.last = `${how} ${p.do} ${Math.hypot(p.x - eye.x, p.z - eye.z).toFixed(0)}`; }
  };
  let settling = false;
  function gone(p) {
    if (p.gone) return;
    if (p.enter) tally.doors += 1;
    else if (p.t > 0) watch(p, 'went'); // and not one who never set out
    if (p.spot) { p.spot.by = p.spot.by === p ? null : p.spot.by; p.spot.coming = p.spot.coming === p ? null : p.spot.coming; }
    p.gone = true;
  }

  function route(p, node) {
    // From a bench, it is where they will be when they have got up.
    const s = p.spot;
    const o = s?.by === p && s.high ? s.stand : p;
    const a = walks.start(o.x, o.z);
    const way = a && walks.way(a, node);
    if (!way) return false;
    p.way = way;
    p.leg = 0;
    // Not back to a point already behind them.
    if (way.length > 1) {
      const [u, v] = way;
      const along = (o.x - u.x) * (v.x - u.x) + (o.z - u.z) * (v.z - u.z);
      if (along > 0 && walks.clear(o, v, 0.24)) p.leg = 1;
    }
    p.stuck = 0;
    return true;
  }
  /* Off to somewhere: a door to go in at, a stall, a gate. */
  function sendTo(p, goal) {
    if (!route(p, goal.node)) return false;
    leaveSpot(p);
    p.do = 'walk';
    p.goal = goal;
    p.then = null;
    return true;
  }
  function sendToSpot(p, s) {
    if (!route(p, s.node)) return false;
    leaveSpot(p);
    p.do = 'walk';
    p.goal = null;
    p.spot = s;
    s.coming = p;
    return true;
  }
  function leaveSpot(p) {
    const s = p.spot;
    if (!s) return;
    if (s.by === p) {
      s.by = null;
      s.next = clock + roll.range(8, 40);
      if (s.high) p.rising = { x: s.x, z: s.z, to: s.stand, high: s.high, t: 0 };
    }
    if (s.coming === p) s.coming = null;
    p.spot = p.slide = null; // the last half step to it as well, if they are called away in the middle of that
  }
  function settle(p, s) {
    p.spot = s;
    s.by = p;
    s.coming = null;
    p.do = s.kind;
    p.ghost = false;
    p.x = s.x; p.z = s.z;
    p.yaw = s.yaw;
    p.vx = p.vz = p.speed = 0;
    p.way = null;
    const [a, b] = SPOTS[s.kind]?.stay ?? [4, 10];
    p.until = s.theirs ? Infinity : clock + roll.range(a, b);
    if (s.kind === 'priest') vest(p);
    if (s.kind === 'sell' && !(p.who.style & STYLE.apron) && roll.chance(0.6)) {
      p.who.style = (p.who.style & ~(STYLE.bag + STYLE.coat)) + STYLE.apron;
      p.who.extra = roll.pick(['#e8e4d8', '#3f6f9a', '#7a9a5a', '#c9574b']);
      p.inks = folk.inks(p.who);
    } else if (p.who.style & STYLE.bag) p.who.style -= STYLE.bag; // put down
  }
  function vest(p) {
    Object.assign(p.who, { style: STYLE.robe + STYLE.beard + STYLE.cap, top: '#1c1c20', bottom: '#1c1c20', extra: '#141416', hair: '#4a4440', height: 1.06, girth: 1.12, warm: 1, pace: 0.9, behind: true });
    p.inks = folk.inks(p.who);
  }

  /* The next thing for somebody who has done what they came to do. */
  function onward(p) {
    const late = byHour(OUT, hour) < 9 || p.who.sort === undefined;
    const near = goals.filter((g) => {
      const d = Math.hypot(g.node.x - p.x, g.node.z - p.z);
      return d > (late ? 0 : 10) && d < 85 && (!late || g.home || g.enter) && !(late && g.id === 'church') && (!g.spot || (!g.spot.by && !g.spot.coming));
    });
    if (!near.length) return false;
    for (let k = 0; k < 4; k += 1) {
      const g = roll.from(near.map((e) => [e, late && !e.home ? 0.2 : e.weight]));
      if (g.spot ? sendToSpot(p, g.spot) : sendTo(p, g)) return true;
    }
    return false;
  }

  /* Of the paths and the doors of the town, those round about her: found anew when she has
     gone some way, for it is far bigger than what there are people in. */
  const round = { x: Infinity, z: Infinity, nodes: [], doors: [] };
  function aboutHer() {
    if (Math.hypot(round.x - her.x, round.z - her.z) > 10) {
      const by = (far) => (n) => Math.hypot(n.x - her.x, n.z - her.z) < far;
      Object.assign(round, { x: her.x, z: her.z, nodes: walks.nodes.filter(by(FAR + 4)), doors: walks.doors.filter((k) => k.deep < 3 && by(70)(k.node)) });
    }
    return round;
  }

  /* Somewhere out of her sight for a person to set out from, about `far`
     from (x, z): a door, a gate or a turn of the street. */
  function hiding(x, z, least, most) {
    const { nodes } = aboutHer();
    for (let k = 0; k < 14 && nodes.length; k += 1) {
      const n = roll.pick(nodes);
      const d = Math.hypot(n.x - x, n.z - z);
      if (!n.on || n.theirs || d < least || d > most || !likely(n)) continue;
      if (Math.hypot(n.x - her.x, n.z - her.z) > FAR - 6 || seen(n.x, n.z)) continue;
      return n;
    }
    return null;
  }

  /** Somebody for a place that is free: already there, if she could not see
      them arrive, and otherwise on the way to it. */
  function fill(s, filling) {
    const rule = SPOTS[s.kind];
    const sort = s.look?.sort ?? roll.from(rule.who);
    /* The one who asked, if it was they who asked: as they were. */
    const dress = (p) => {
      if (!s.look) return;
      if (s.look.who) { p.who = { ...s.look.who }; p.inks = folk.inks(p.who); }
      p.name = s.look.name;
      p.asked = true;
    };
    if (filling || s.stall?.inside || !seen(s.x, s.z)) {
      const p = person(s.x, s.z, sort);
      if (!p) return false;
      dress(p);
      settle(p, s);
      if (!s.theirs) p.until = clock + roll.range(0.2, 1) * rule.stay[1];
      snap(p);
      return true;
    }
    const n = hiding(s.x, s.z, 8, 55);
    const p = n && person(n.x, n.z, sort);
    if (!p) return false;
    dress(p);
    if (sendToSpot(p, s)) return true;
    gone(p);
    return false;
  }

  /* ---- Whoever lives here --------------------------------------------- */

  /* Off to a place of their own from wherever they are. Upstairs there is one way
     along, and nothing on it. */
  const straight = (p, x, z) => { p.way = [{ x, z, links: [] }]; p.leg = 0; p.stuck = 0; p.ghost = true; };
  function goTo(r, p, s) {
    if (!s.up) return sendToSpot(p, s);
    p.do = 'walk'; p.goal = null; p.spot = s; s.coming = p;
    straight(p, s.stand.x, s.stand.z);
    return true;
  }
  /* Out into it: there already, if nobody is looking; or out at their door. */
  function comeOut(r, s, filling) {
    const known = r.look(day);
    const make = (x, z, out) => {
      const p = person(x, z, r.sort, out, known);
      p.own = r.id; p.name = r.name; p.asked = true;
      p.y = under(x, z) + (s.up ?? 0); p.floor = s.up ?? 0;
      r.p = p;
      return p;
    };
    if (filling || !seen(s.x, s.z)) { const p = make(s.x, s.z); settle(p, s); snap(p); return; }
    const from = s.from ?? { ...r.door.door, yaw: r.door.yaw };
    const deep = s.up ? 0.9 : r.h.door.deep;
    if (!deep && (r.h.shut || seen(from.x, from.z))) return; // not while there is somebody watching the steps
    const p = make(from.x - Math.sin(from.yaw) * deep, from.z - Math.cos(from.yaw) * deep, true);
    p.yaw = from.yaw;
    if (deep) p.exit = { x: from.x, z: from.z };
    if (!goTo(r, p, s)) gone(p);
    snap(p);
  }
  /* And in again. */
  function goIn(r, p) {
    const s = p.spot;
    if (s?.up) {
      leaveSpot(p);
      p.do = 'walk'; p.goal = { enter: true, yaw: s.from.yaw, deep: 0.9 };
      straight(p, s.from.x, s.from.z);
    } else sendTo(p, { node: r.door.door, gate: r.door.gate, yaw: r.door.yaw, home: true, enter: !!r.h.door.deep, deep: r.h.door.deep });
  }
  function atHome(filling) {
    for (const r of living) {
      const p = r.p && !r.p.gone ? r.p : (r.p = null);
      const to = day.elsewhere?.includes(r.id) ? null : r.where(day);
      const s = to ? own[to.includes('.') ? to : `${r.home}.${to}`] : null; // at home, or over at somebody's
      if (p) p.over = !!to?.includes('.') || (p.over && p.spot !== s); // and until they are home from it
      if (!p) {
        if (s && !s.by && !s.coming && Math.hypot(s.x - her.x, s.z - her.z) < NEAR) comeOut(r, s, filling);
      } else if (p.spot !== s && !(p.held > clock) && !p.rising && !p.enter && !p.exit && p.do !== 'sitting' && !(s && (s.by || s.coming))) {
        // One floor to another is through the house, where nobody sees them.
        if (s && !!s.up === !!p.floor) goTo(r, p, s);
        else if (p.goal || p.do === 'linger') continue;
        else goIn(r, p);
      }
    }
  }

  let day = { hour: 12, weekday: 1, rain: 0, season: 'summer' }; // as neighbours.js wants to know it
  let tidyAt = 0;
  function tend(filling = false) {
    atHome(filling);
    const open = (s) => { const { from, to } = times(s) ?? POSTS[s.kind]; return hour >= from && hour < to; };
    // Whoever was still on the way to a stall when it shut has something else to do.
    for (const p of people) if (!p.gone && p.spot?.coming === p && p.spot.kind === 'sell' && !open(p.spot) && onward(p)) p.last = false;
    const wet = 1 - 0.75 * rain;
    const near = [];
    for (const s of spots) {
      if (s.kind === 'buy' || s.off) continue;
      const d = Math.hypot(s.x - her.x, s.z - her.z);
      if (d > NEAR || s.by || s.coming || s.next > clock || !open(s)) continue;
      near.push([d, s]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const done = new Set();
    let sent = 0;
    let posted = people.filter((p) => p.spot).length;
    /* When there are as many as there can be, those furthest off give up
       their places to somebody nearer, if that is out of her sight. */
    const makeRoom = (s) => {
      const d = Math.hypot(s.x - her.x, s.z - her.z) + 18;
      const p = people.find((q) => !q.gone && q.spot && q.spot !== meeting && !q.spot.theirs && Math.hypot(q.x - her.x, q.z - her.z) > d && !seen(q.x, q.z));
      if (!p) return false;
      gone(p);
      posted -= 1;
      return true;
    };
    for (const [, s] of near) {
      if (done.has(s) || (sent > 3 && !filling)) continue;
      const party = (s.group ?? [s]).filter((k) => !k.by && !k.coming);
      party.forEach((k) => done.add(k));
      const rule = POSTS[s.kind];
      const joined = (s.group ?? []).some((k) => k.by);
      // Whoever has said that they will wait for her does: they are not one of those of whom there may be fewer.
      if (!s.theirs && s !== meeting && !roll.chance(joined ? 0.95 : rule.full * (s.kind === 'sell' ? 1 : SHARE) * (s.stall ? 1 : wet))) { party.forEach((k) => { k.next = clock + roll.range(12, 45); }); continue; }
      if (posted + party.length > room.posted && !makeRoom(s)) break;
      for (const k of party) if (fill(k, filling)) { sent += 1; posted += 1; } else k.next = clock + 3;
    }

    /* The walkers. */
    const walking = people.filter((p) => p.do === 'walk' && !p.spot).length;
    const want = byHour(OUT, hour) * (1 - 0.5 * rain) * (1 - 0.45 * dark) * SHARE * room.out * (busy?.(her.x, her.z) ?? 1);
    for (let k = walking; k < want && k < walking + (filling ? 40 : 2) && people.length < room.all; k += 1) setOut(filling);
  }
  function setOut(filling) {
    if (people.length >= room.all) return;
    /* Out of a door, if there is one near enough to be worth it; or from
       round a corner. */
    let start = null;
    let out = 0;
    let deep = 0;
    if (!filling && aboutHer().doors.length && roll.chance(0.45)) {
      const d = roll.pick(aboutHer().doors);
      const r = Math.hypot(d.node.x - her.x, d.node.z - her.z);
      if (d.node.on && r > 5 && r < 60) { start = d.node; out = d.yaw || 1e-6; deep = d.deep; }
    }
    if (!start) {
      if (filling) {
        const list = walks.nodes.filter((n) => n.on && !n.theirs && n.door === undefined && Math.hypot(n.x - her.x, n.z - her.z) < 50 && Math.hypot(n.x - her.x, n.z - her.z) > 4 && likely(n));
        start = list.length ? roll.pick(list) : null;
      } else start = hiding(her.x, her.z, 9, 46);
    }
    if (!start) return;
    const p = person(start.x, start.z, undefined, out !== 0);
    if (!p) return;
    if (out) { // from inside, through the doorway
      p.x -= Math.sin(out) * deep;
      p.z -= Math.cos(out) * deep;
      p.yaw = out;
      p.exit = { x: start.x, z: start.z };
    }
    /* On their way past her: to somewhere on the far side of where she is,
       as often as not. */
    const near = goals.filter((g) => {
      const d = Math.hypot(g.node.x - start.x, g.node.z - start.z);
      return d > 12 && d < 110 && !g.spot;
    });
    if (!near.length) { gone(p); return; }
    const past = (g) => {
      const [ux, uz] = [g.node.x - start.x, g.node.z - start.z];
      const [vx, vz] = [her.x - start.x, her.z - start.z];
      const close = Math.hypot(g.node.x - her.x, g.node.z - her.z) < 40 ? 2.5 : 1;
      return (ux * vx + uz * vz > 0 ? 2.2 : 0.8) * close;
    };
    for (let k = 0; k < 3; k += 1) if (sendTo(p, roll.from(near.map((g) => [g, g.weight * past(g)])))) { p.yaw = out || facing(p); snap(p); return; }
    gone(p);
  }
  const facing = (p) => {
    const n = p.way?.[Math.min(p.way.length - 1, p.leg + (p.leg ? 0 : 1))];
    return n ? Math.atan2(n.x - p.x, n.z - p.z) : p.yaw;
  };

  /* ---- Walking ------------------------------------------------------- */

  let cars = [];
  const spare = { x: 0, z: 0 };
  /* A car a person might be about to step in front of: near enough and quick
     enough to be here before they are over. */
  const coming = (x, z, within = 2.6) => cars.some((c) => {
    if (c.speed < 0.6 || c.stopped) return false;
    const [dx, dz] = [x - c.x, z - c.z];
    const along = dx * Math.sin(c.heading) + dz * Math.cos(c.heading);
    const across = Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading));
    return along > -1 && along < c.speed * within + 3 && across < 5;
  });

  function walk(p, dt) {
    const way = p.way;
    if (p.exit) { // coming out through a doorway: nothing is in the way yet
      const d = Math.hypot(p.exit.x - p.x, p.exit.z - p.z);
      if (d < 0.12) p.exit = null;
      else { steer(p, p.exit.x, p.exit.z, p.who.pace, dt); return; }
    }
    if (!way) return;
    while (p.leg < way.length - 1) {
      const n = way[p.leg];
      const m = way[p.leg + 1];
      const past = (p.x - n.x) * (m.x - n.x) + (p.z - n.z) * (m.z - n.z) > 0;
      if (Math.hypot(n.x - p.x, n.z - p.z) < 0.5 || (past && p.leg > 0 && Math.hypot(n.x - p.x, n.z - p.z) < 1.1)) p.leg += 1;
      else break;
    }
    const n = way[p.leg];
    const last = p.leg === way.length - 1;
    const d = Math.hypot(n.x - p.x, n.z - p.z);
    // Near enough, if somebody is standing on the very place.
    if (last && (d < 0.35 || (d < 1 && p.stuck > 1 && !p.spot && !p.goal?.enter))) { arrive(p); return; }

    /* At the kerb: wait for whatever is coming. */
    const road = streets.onRoad(n.x, n.z, -0.2) || (p.leg > 0 && way[p.leg - 1].links.some((l) => l.to === n && l.road));
    const inRoad = streets.onRoad(p.x, p.z, -0.35);
    if (road && !inRoad && p.leg > 0) {
      const [mx, mz] = [p.x + (n.x - p.x) * 0.5, p.z + (n.z - p.z) * 0.5];
      /* After a while, anyone who can stop for them is expected to. */
      p.waits = (p.waits ?? 0) + dt;
      if (coming(mx, mz, p.waits > 3 ? 0.9 : 2.6)) {
        p.speed = 0; p.vx = p.vz = 0;
        p.waiting = true;
        p.face = Math.atan2(n.x - p.x, n.z - p.z);
        return;
      }
    }
    p.waiting = false;
    if (!road) p.waits = 0;

    /* To the right of the line, except where it is narrow. */
    let [tx, tz] = [n.x, n.z];
    if (!last && d > 0.8 && p.stuck < 0.7) {
      const o = Math.min(p.side, d * 0.3);
      const [ux, uz] = [(n.x - p.x) / d, (n.z - p.z) / d];
      tx += -uz * o; tz += ux * o;
    }
    const pace = p.who.pace * (rain > 0.3 ? 1.35 : 1) * (inRoad ? 1.15 : 1);
    steer(p, tx, tz, pace, dt);
  }

  /* Round a car that has stopped: along its side and behind it for choice,
     which lets it drive on. They used to walk up to the side of one and stand
     there, with it waiting for them to move and them for it. */
  const turned = [0, 0];
  function roundCar(p, c, dx, dz) {
    const [ex, ez] = [p.x - c.x, p.z - c.z];
    if (Math.abs(c.speed) > 0.5 || Math.abs(ex) > 4 || Math.abs(ez) > 4) return false;
    const [s, k] = [Math.sin(c.heading), Math.cos(c.heading)];
    const [along, across] = [ex * s + ez * k, ex * k - ez * s];
    let [da, dc] = [dx * s + dz * k, dx * k - dz * s];
    const [long, wide] = [c.long + BODY + 0.15, c.wide + BODY + 0.15];
    if (Math.abs(along + da * 0.5) > long || Math.abs(across + dc * 0.5) > wide) return false;
    if (Math.abs(across) > c.wide * 0.98) {
      if (dc * across >= 0) return false;
      [da, dc] = [p.about ?? -1, Math.sign(across) * (Math.abs(across) < wide ? 0.4 : 0)];
    } else {
      if (da * along >= 0) return false;
      [da, dc] = [Math.sign(along) * (Math.abs(along) < long ? 0.4 : 0), Math.sign(dc) || 1];
    }
    const l = Math.hypot(da, dc);
    turned[0] = (da * s + dc * k) / l;
    turned[1] = (da * k - dc * s) / l;
    return true;
  }

  function steer(p, tx, tz, pace, dt) {
    let dx = tx - p.x;
    let dz = tz - p.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    let slow = 1;
    /* Round whoever is in front: her, and each other. On the side they are
       already nearer to; unless there is a wall there, which is found out by
       getting nowhere, and then on the other. */
    const round = (x, z, r, first) => {
      const [ex, ez] = [x - p.x, z - p.z];
      const e = Math.hypot(ex, ez);
      if (e > r || e < 1e-4) return;
      const ahead = (ex * dx + ez * dz) / e;
      if (ahead < 0.25) return;
      const right = ex * -dz + ez * dx; // which side of the line they are
      const side = first && p.hand ? p.hand : right > 0 ? -1 : 1;
      if (first) p.round = side;
      const s = side * (1 - e / r) * 1.5 * (first ? 1 : 0.8);
      dx += -dz * s; dz += dx * s;
      if (e < 0.75) slow = Math.min(slow, 0.45);
    };
    if (!p.exit) {
      for (const c of cars) if (roundCar(p, c, dx, dz)) { [dx, dz] = turned; break; }
      if (her.foot) round(her.x, her.z, 1.7, true);
      for (const q of people) if (q !== p && !q.gone && Math.abs(q.x - p.x) < 1.2 && Math.abs(q.z - p.z) < 1.2) round(q.x, q.z, 1.15, false);
    }
    const l = Math.hypot(dx, dz) || 1;
    const k = 1 - Math.exp(-7 * dt);
    p.vx += ((dx / l) * pace * slow - p.vx) * k;
    p.vz += ((dz / l) * pace * slow - p.vz) * k;
  }

  function move(p, dt) {
    const [ox, oz] = [p.x, p.z];
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (!p.exit && !p.enter && !p.ghost) {
      solids.push(p.x, p.z, BODY - 0.03, spare);
      p.x = spare.x; p.z = spare.z;
      let shoved = false;
      for (const c of cars) {
        if (Math.abs(c.x - p.x) > 4 || Math.abs(c.z - p.z) > 4) continue;
        spare.x = p.x; spare.z = p.z;
        if (pushOut(c.solid, BODY + 0.05, spare)) { p.x = spare.x; p.z = spare.z; shoved = true; }
      }
      /* What does not move has the last word. Between a car in the road and a
         parked one they were pushed out of the first and into the second. */
      if (shoved) { solids.push(p.x, p.z, BODY - 0.03, spare); p.x = spare.x; p.z = spare.z; }
    }
    const gone1 = Math.hypot(p.x - ox, p.z - oz);
    const speed = gone1 / dt;
    p.speed += (speed - p.speed) * Math.min(1, dt * 10);
    if (gone1 > 0.02 * dt) {
      const to1 = Math.atan2(p.x - ox, p.z - oz);
      if (speed > 0.25) p.yaw += wrap(to1 - p.yaw) * (1 - Math.exp(-8 * dt));
    }
    /* Making no headway: first stop keeping right, then try another way. Headway
       is how far they are from where they were half a second ago or so, and not
       how fast they are moving: between her and a wall they were pushed to and
       fro, a step each frame, and stood there for good without being stuck. */
    if (p.do !== 'walk' || p.waiting || p.held > clock || !p.was) p.was = { x: p.x, z: p.z, t: 0 };
    else {
      const lag = 1 - Math.exp(-dt / 0.5);
      p.was.x += (p.x - p.was.x) * lag;
      p.was.z += (p.z - p.was.z) * lag;
      p.was.t += dt;
      const slow = p.was.t > 0.8 && Math.hypot(p.x - p.was.x, p.z - p.was.z) < p.who.pace * 0.5 * 0.3;
      p.stuck = slow ? p.stuck + dt : Math.max(0, p.stuck - dt * 2);
    }
    if (p.stuck < 0.1) p.tried = false;
    else if (p.stuck > 2 && !p.tried) { p.tried = true; p.about = -(p.about ?? -1); }
    if (p.stuck > 1 && !p.hand && p.round) p.hand = -p.round;
    if (p.hand && Math.hypot(her.x - p.x, her.z - p.z) > 2) p.hand = p.round = 0;
    if (p.stuck > 5) {
      p.stuck = 0;
      if (!seen(p.x, p.z)) gone(p);
      else if (p.own || !onward(p)) p.ghost = true;
    }
  }

  function arrive(p) {
    if (p.spot) {
      const s = p.spot;
      const [x, z] = [s.stand.x, s.stand.z];
      if (Math.hypot(x - p.x, z - p.z) > 0.3 && !p.last) { p.last = true; p.way = [{ x, z, links: [] }]; p.leg = 0; return; }
      p.last = false;
      if (s.high) { // turn round and sit
        p.do = 'sitting'; p.t = 0; p.from = { x: p.x, z: p.z }; p.way = null; p.vx = p.vz = 0; p.speed = 0;
        return;
      }
      const at = { x: p.x, z: p.z, yaw: p.yaw };
      settle(p, s);
      p.slide = { ...at, t: 0 };
      return;
    }
    const g = p.goal;
    p.goal = null;
    if (g?.enter) { p.enter = { yaw: g.yaw, t: 0, x: p.x, z: p.z, deep: g.deep }; p.do = 'enter'; p.way = null; return; }
    p.do = 'linger'; p.t = 0; p.until = clock + roll.range(3, 8); p.vx = p.vz = 0; p.home = !!g?.home;
    p.way = null;
  }

  /* ---- Being spoken to ------------------------------------------------ */

  /* Whoever she stops to talk to stops too, but not in the middle of a
     road, and not for longer than she stays. */
  function stopped(p) {
    if (!(p.held > clock)) return false;
    if (Math.hypot(her.x - p.x, her.z - p.z) > 5) { p.held = 0; return false; }
    if (p.do !== 'walk' && p.do !== 'linger') return false;
    return !p.exit && !streets.onRoad(p.x, p.z, -0.1);
  }
  const speaking = (p) => p.saying > clock;

  /** Who she could speak to from (x, z), facing `yaw`, and how far down the
      list of things to do there that comes: the nearest, and the most nearly
      in front of her. */
  function nearby(x, z, yaw, seat = null) {
    let best = null;
    for (const p of people) {
      if (p.gone || p.enter || p.exit || p.rising || p.fright > 0.2 || p.do === 'sitting') continue;
      const [dx, dz] = [p.x - x, p.z - z];
      const d = Math.hypot(dx, dz);
      // Over a counter is further than across a pavement.
      const passing = p.do === 'walk' && !(p.held > clock);
      if (d > (p.do === 'sell' ? 2.7 : passing ? 1.7 : 2.1)) continue;
      const a = Math.abs(wrap(Math.atan2(dx, dz) - yaw));
      if (!seat && a > (passing ? 0.8 : 1.5) && d > 0.7) continue;
      const score = d + 0.6 * Math.min(a, 1.5) + (passing ? 0.4 : 0);
      if (!best || score < best.score) best = { p, d, score };
    }
    return best;
  }

  /** Whoever is nearest to there, of those who can be seen. */
  function closest(x, z, within = 4.5) {
    let [best, far] = [null, within];
    for (const p of people) { const d = p.gone || p.here === 0 ? Infinity : Math.hypot(p.x - x, p.z - z); if (d < far) { far = d; best = p; } }
    return best;
  }

  /** Whether that is somewhere she could sit down. Not on what is somebody's own, unless it
      is kept for her; and not where there is a chair one evening in the year, on the others. */
  const free = (s) => !!s.high && s.kind !== 'game' && !(s.kind === 'own' && !s.guest) && !s.shut && !s.by && !s.coming;
  /** Somewhere for her to sit, likewise. */
  function seatNear(x, z, yaw) {
    let best = null;
    for (const s of spots) {
      if (!free(s)) continue;
      const [dx, dz] = [s.x - x, s.z - z];
      const d = Math.hypot(dx, dz);
      if (d > 1.35) continue;
      const score = d + 0.6 * Math.min(1.5, Math.abs(wrap(Math.atan2(dx, dz) - yaw)));
      if (!best || score < best.score) best = { spot: s, d, score };
    }
    return best;
  }

  /* ---- Out of the way of a car --------------------------------------- */

  function dodge(p, dt) {
    if (deaf || p.enter || p.do === 'sell') return false;
    for (const c of cars) {
      const [dx, dz] = [p.x - c.x, p.z - c.z];
      if (Math.abs(dx) > 16 || Math.abs(dz) > 16) continue;
      const [s, k] = [Math.sin(c.heading), Math.cos(c.heading)];
      const along = dx * s + dz * k;
      const across = dx * k - dz * s; // + is the car's left
      const quick = c.wants ? Math.max(1.2, c.speed) : c.speed;
      // Someone driving with care is trusted to stop, until it is nearly too late.
      const warn = c.careful ? 0.35 : 1.5;
      if (quick < 0.8 || along < -c.long || along > c.long + quick * warn + 0.6 || Math.abs(across) > c.wide + (c.careful ? 0.2 : 0.75)) continue;
      /* The side they are already nearer; from dead in front, the side that is
         off the road. */
      let side = Math.sign(across) || 1;
      if (Math.abs(across) < 0.5) {
        const off = (q) => streets.onRoad(p.x + k * q * 3, p.z - s * q * 3, 0);
        if (off(side) && !off(-side)) side = -side;
      }
      if (p.dodging) side = p.dodging;
      // Pushed up against a parked one, on that side: then the other, once this one is standing.
      p.shoved = c.speed < 0.8 ? (p.shoved ?? 0) + dt : 0;
      if (p.shoved > 1) { side = -side; p.shoved = 0; }
      p.dodging = side;
      p.fright = 1;
      p.startled = c;
      if (p.spot?.by === p && !p.spot.high) p.back = p.spot;
      const pace = 4.2;
      const q = 1 - Math.exp(-14 * dt);
      p.vx += (k * side * pace - p.vx) * q;
      p.vz += (-s * side * pace - p.vz) * q;
      return true;
    }
    p.dodging = p.shoved = 0;
    return false;
  }

  /* ---- How they stand ------------------------------------------------- */

  function gesture(p, w, t) {
    // One of the three or four things hands do while their owner is talking.
    const a = Math.sin(t * 2.1 + p.who.beat);
    const b = Math.sin(t * 3.3 + p.who.beat * 2);
    w[P.armR] = -0.45 + a * 0.25; w[P.elbowR] = -1.35 + b * 0.35; w[P.outR] = 0.15; w[P.rollR] = 0.35 - 0.3 * b;
    if (Math.sin(t * 0.5 + p.who.beat) > 0) { w[P.armL] = -0.4 - b * 0.2; w[P.elbowL] = -1.3 + a * 0.3; w[P.outL] = 0.15; w[P.rollL] = 0.35 + 0.3 * a; }
    w[P.nod] = 0.06 * Math.sin(t * 2.7);
    w[P.mouth] = Math.max(0, 0.45 + 0.35 * Math.sin(t * 17 + p.who.beat) + 0.35 * Math.sin(t * 11.3));
  }

  /* Arms folded: a doll's before its chest, and a body's one on top of the other. */
  const FOLDED = [[-0.5, -0.5, -1.75, -1.75, -0.18, -0.18, 0.95, 0.8], [-0.36, -0.30, -1.30, -1.47, -0.03, -0.01, 1.42, 1.38]];
  const folded = (w) => { [w[P.armL], w[P.armR], w[P.elbowL], w[P.elbowR], w[P.outL], w[P.outR], w[P.rollL], w[P.rollR]] = FOLDED[crowd ? 1 : 0]; };

  function poseFor(p, t) {
    const w = p.want;
    w.fill(0);
    const { who } = p;
    w[P.lean] = who.stoop ?? 0.02;
    w[P.nod] = -(who.stoop ?? 0) * 0.7;
    w[P.outL] = 0.09 * who.girth; w[P.outR] = 0.09 * who.girth;
    w[P.elbowL] = -0.18; w[P.elbowR] = -0.18 - 0.05 * (1 + Math.sin(who.beat * 9)); // and not the same on both sides
    const sway = Math.sin(t * 0.9 + who.beat);
    const spotted = p.spot?.by === p ? p.spot : null;
    let sat = 0;
    /* What they do at a place of their own; and they leave off, to talk. */
    const act = p.do !== 'own' ? p.do : spotted?.high ? 'sit' : p.held > clock && spotted?.how !== 'cross' ? 'stand' : spotted?.how;
    switch (act) {
      case 'work': // at a bench, a grill, an engine
        w[P.lean] = 0.26; w[P.nod] = 0.32;
        w[P.armL] = -0.9 + Math.sin(t * 1.9 + who.beat) * 0.1; w[P.armR] = -0.95 - Math.sin(t * 4.1 + who.beat) * 0.16 * (Math.sin(t * 0.6) > -0.3 ? 1 : 0);
        w[P.elbowL] = -0.6; w[P.elbowR] = -0.55;
        break;
      case 'under': // under a bonnet, as far as they go
        w[P.lean] = 0.82; w[P.nod] = 0.2;
        w[P.armL] = -1.15; w[P.elbowL] = -0.3; w[P.armR] = -1.25 + Math.sin(t * 3.7) * 0.14; w[P.elbowR] = -0.35 + Math.sin(t * 3.7) * 0.2;
        w[P.kneeL] = 0.12;
        break;
      case 'hang': { // the washing: up to the line, and down again for the next
        const up = clamp(Math.sin(t * 0.55 + who.beat) * 2.2, -1, 1) * 0.5 + 0.5;
        w[P.armL] = -0.7 - 1.6 * up; w[P.armR] = -0.7 - 1.65 * up;
        w[P.elbowL] = -0.55 + 0.2 * up; w[P.elbowR] = -0.5 + 0.2 * up + Math.sin(t * 5) * 0.08 * up;
        w[P.lean] = 0.22 * (1 - up); w[P.nod] = 0.25 - 0.5 * up;
        break;
      }
      case 'sit': case 'gate': case 'wait': case 'game': case 'cafe': {
        if (!spotted?.high) break;
        sat = 1;
        w[P.lean] = p.do === 'game' ? 0.34 : 0.05 + (who.stoop ?? 0) * 0.4;
        if (crowd) { w[P.armL] = -0.14; w[P.armR] = -0.18; w[P.elbowL] = -1.02; w[P.elbowR] = -0.98; w[P.rollL] = 0.25; w[P.rollR] = 0.3; } // a hand on each knee
        else { w[P.armL] = -0.55; w[P.armR] = -0.55; w[P.elbowL] = -0.85; w[P.elbowR] = -0.85; }
        if (p.do === 'game') {
          // One hand on a knee; the other moves a piece when it is their turn.
          const mine = Math.floor(t / 3.5 + (spotted.id % 2)) % 2 === 0;
          const go = mine ? Math.max(0, Math.sin((t % 3.5) / 3.5 * Math.PI)) : 0;
          w[P.armR] = -0.6 - go * 0.55; w[P.elbowR] = -0.9 + go * 0.55; w[P.nod] = 0.32;
        } else if (company(p) && talking(p, t)) gesture(p, w, t);
        break;
      }
      case 'talk':
        if (company(p) && talking(p, t)) gesture(p, w, t);
        else if (who.behind) { w[P.armL] = 0.42; w[P.armR] = 0.42; w[P.elbowL] = -0.55; w[P.elbowR] = -0.55; w[P.rollL] = 1.25; w[P.rollR] = 1.25; }
        else if (Math.sin(who.beat * 5) > 0) folded(w);
        w[P.nod] += 0.05 * Math.max(0, Math.sin(t * 3.1 + who.beat)); // yes, yes
        w[P.roll] = sway * 0.015;
        break;
      case 'play': { // hands together, and across, and faster every time
        const beat = Math.sin(t * 7.4 + spotted.group[0].id); const [a, b] = [Math.max(0, beat), Math.max(0, -beat)];
        w[P.armL] = -1.2 - 0.18 * a; w[P.armR] = -1.2 - 0.18 * b; w[P.elbowL] = -1.15 + 0.75 * a; w[P.elbowR] = -1.15 + 0.75 * b; w[P.outL] = 0.02; w[P.outR] = 0.02;
        w[P.roll] = beat * 0.05; w[P.nod] = 0.08;
        break;
      }
      case 'sell': {
        const c = Math.sin(t * 0.7 + who.beat);
        if (c > 0.35) { // seeing to the fruit
          w[P.lean] = 0.3; w[P.nod] = 0.25;
          w[P.armL] = -0.95 + Math.sin(t * 3 + who.beat) * 0.12; w[P.armR] = -0.95 - Math.sin(t * 3 + who.beat) * 0.12;
          w[P.elbowL] = -0.45; w[P.elbowR] = -0.45;
        } else if (c < -0.6) gesture(p, w, t);
        else { w[P.armL] = -0.25; w[P.armR] = -0.25; w[P.elbowL] = -1.0; w[P.elbowR] = -1.0; w[P.rollL] = 0.7; w[P.rollR] = 0.7; }
        break;
      }
      case 'buy':
        w[P.lean] = 0.16; w[P.nod] = 0.25;
        w[P.armR] = -0.95 + Math.sin(t * 2.3) * 0.2; w[P.elbowR] = -0.5;
        break;
      case 'keep': case 'cross':
        folded(w);
        w[P.roll] = sway * 0.02;
        break;
      default:
        if (who.behind) { w[P.armL] = 0.42; w[P.armR] = 0.42; w[P.elbowL] = -0.55; w[P.elbowR] = -0.55; w[P.outL] = -0.02; w[P.outR] = -0.02; w[P.rollL] = 1.25; w[P.rollR] = 1.25; }
        else if (p.phone) { w[P.armR] = -0.55; w[P.elbowR] = -1.55; w[P.outR] = 0; w[P.rollR] = 0.4; w[P.nod] = 0.3; }
        else if (p.speed < 0.2) w[P.roll] = sway * 0.02;
    }
    if (p.do === 'sitting') { const f = clamp((p.t - 0.25) / 0.6, 0, 1); sat = smooth(f); w[P.lean] += Math.sin(f * Math.PI) * 0.45; }
    if (p.rising) { const f = clamp(p.rising.t / 0.7, 0, 1); sat = 1 - smooth(f); w[P.lean] += Math.sin(f * Math.PI) * 0.5; }
    if (sat) {
      w[P.thighL] = -1.5 * sat; w[P.thighR] = -1.46 * sat; w[P.kneeL] = 1.46 * sat; w[P.kneeR] = 1.4 * sat;
    }
    p.sat = sat;

    if (speaking(p) && (!p.sat || p.own) && p.do !== 'sell') gesture(p, w, t);
    if (p.hello > 0) { // a hand up
      w[P.armR] = -2.55; w[P.elbowR] = -0.45 - 0.35 * Math.sin(t * 11); w[P.outR] = 0.3;
    }
    if (p.fright > 0.25) {
      w[P.armL] = -1.5; w[P.armR] = -1.5; w[P.elbowL] = -1.1; w[P.elbowR] = -1.1; w[P.outL] = 0.4; w[P.outR] = 0.4; w[P.lean] = -0.12;
    }
    return w;
  }
  const company = (p) => p.spot && (p.spot.group ?? spots.filter((s) => s.bench && s.bench === p.spot.bench)).some((s) => s.by && s.by !== p);
  /* Whose turn it is to talk, in a party: it goes round. */
  const talking = (p, t) => {
    const party = (p.spot.group ?? spots.filter((s) => s.bench === p.spot.bench)).filter((s) => s.by);
    return party[Math.floor(t / 3.7 + p.spot.id * 0) % party.length] === p.spot;
  };

  function pose(p, dt, t) {
    const w = poseFor(p, t);
    const q = p.pose;
    const k = 1 - Math.exp(-(p.fright > 0.25 ? 16 : 8) * dt);

    /* Where they are looking: at her, at a car, at whoever is talking, or
       where they are going. */
    let turn = 0;
    let tip = 0;
    const glance = (x, z, drop = 0) => {
      const a = wrap(Math.atan2(x - p.x, z - p.z) - p.yaw);
      if (Math.abs(a) > 2.1) return false;
      turn = clamp(a, -1.15, 1.15); tip = drop;
      return true;
    };
    const near = Math.hypot(her.x - p.x, her.z - p.z);
    const c = p.startled;
    if (c && p.fright > 0) glance(c.x, c.z);
    else if (p.waiting && cars.length) { const o = cars.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a)); glance(o.x, o.z); }
    else if (her.foot && near < (p.do === 'walk' ? 3.4 : 5) && (p.do !== 'game' || p.held > clock)) glance(her.x, her.z);
    else if (company(p) && p.do !== 'game') {
      const party = (p.spot.group ?? spots.filter((s) => s.bench === p.spot.bench)).filter((s) => s.by && s.by !== p);
      const o = party.find((s) => talking(s.by, t)) ?? party[0];
      if (o) glance(o.by.x, o.by.z);
    } else if (p.do !== 'walk') turn = 0.5 * Math.sin(t * 0.37 + p.who.beat) * Math.sin(t * 0.83 + p.who.beat * 3);
    p.look += (turn - p.look) * (1 - Math.exp(-6 * dt));
    w[P.turn] = p.look * 0.8;
    w[P.twist] = p.look * 0.25;
    w[P.nod] += tip;

    for (let i = 0; i < POSE; i += 1) q[i] += (w[i] - q[i]) * (i === P.mouth ? Math.min(1, dt * 22) : k);

    /* The legs, from how fast the ground is going by. */
    const h = p.who.height;
    const speed = p.speed;
    const go = clamp(speed / 1.1, 0, 1);
    const out = p.out ?? (p.out = new Float32Array(POSE));
    out.set(q);
    const bag = (p.who.style & STYLE.bag) !== 0; const loose = p.who.behind ? 0.05 : p.hello > 0 ? 0.3 : 1;
    if (crowd) {
      /* As she goes about, and by the same sums: they set off from the foot they stand
         on, finish the step they are in, and nothing of them turns all at once. */
      const b = bodyOf(p);
      let gone1 = Math.hypot(p.x - b.wx, p.z - b.wz); if (gone1 > 9 * dt + 0.05) gone1 = speed * dt; // put there
      b.wx = p.x; b.wz = p.z; stepOut(b, dt, speed, gone1, p.sat > 0);
      p.stride = b.stride; b.free[0] = loose * (bag ? 0.8 : 1); b.free[1] = loose * (p.phone ? 0.05 : bag ? 0.3 : 1);
      swingArms(out, b.phase, b.speed, b.stride, b.free[0], b.free[1], b.run);
    } else {
      p.stride += (go - p.stride) * (1 - Math.exp(-10 * dt));
      p.phase = (p.phase + (speed / ((0.95 + 0.42 * speed) * h)) * TAU * dt) % TAU; // two steps
      const run = clamp((speed - 1.9) / 1.6, 0, 1); const A = (0.42 + 0.3 * run) * p.stride * (p.who.style & STYLE.skirt ? 0.75 : 1);
      const s = Math.sin(p.phase); const c1 = Math.cos(p.phase);
      const legs = [-A * s, A * s, (0.1 + (0.72 + 0.5 * run) * Math.max(0, c1)) * p.stride, (0.1 + (0.72 + 0.5 * run) * Math.max(0, -c1)) * p.stride];
      if (p.sat < 0.5) for (let i = 0; i < 4; i += 1) out[i] = q[i] + legs[i];
      const swing = loose * (p.phone ? 0.05 : bag ? 0.6 : 1) * p.stride * (0.42 + 0.35 * run);
      out[P.armL] += swing * s; out[P.armR] -= (bag ? 0.35 : 1) * swing * s;
      if (run) { out[P.elbowL] -= run * 1.0; out[P.elbowR] -= run * 1.0; }
      out[P.lean] += 0.05 * p.stride + 0.12 * run;
      out[P.twist] += 0.07 * s * p.stride;
    }

    /* Down until the lower foot is on the ground, or the seat is under them. */
    const foot = (a, b) => THIGH * Math.cos(out[a]) + SHIN * Math.cos(out[a] + out[b]);
    const stand = Math.max(foot(0, 2), foot(1, 3)) - (THIGH + SHIN);
    const high = p.rising?.high ?? p.spot?.high;
    const seat = high ? (high + 0.13) / h - HIP_Y : 0;
    out[P.up] = p.sat ? stand * (1 - p.sat) + seat * p.sat : stand;
    p.high = high;
  }
  /* Straight to how they should be, for somebody nobody saw arrive. */
  function snap(p) {
    p.pose.set(poseFor(p, clock));
    pose(p, 0.001, clock);
  }

  /* ---- One step of the lot of them ----------------------------------- */

  let greetings = [];
  function step(p, dt) {
    p.t += dt;
    p.hello = Math.max(0, p.hello - dt);
    p.fright = Math.max(0, p.fright - dt * 1.1);
    const s = p.spot;
    const near = her.foot ? Math.hypot(her.x - p.x, her.z - p.z) : 99;

    if (p.rising) { // up off the bench
      const r = p.rising;
      r.t += dt;
      const f = smooth(clamp((r.t - 0.15) / 0.65, 0, 1));
      p.x = r.x + (r.to.x - r.x) * f;
      p.z = r.z + (r.to.z - r.z) * f;
      if (r.t > 0.85) p.rising = null;
    } else if (dodge(p, dt)) {
      move(p, dt);
    } else if (stopped(p)) {
      p.vx = p.vz = 0;
      p.speed *= Math.exp(-10 * dt);
      p.yaw += wrap(Math.atan2(her.x - p.x, her.z - p.z) - p.yaw) * (1 - Math.exp(-7 * dt));
    } else if (p.do === 'walk') {
      walk(p, dt);
      if (p.do === 'walk' && !p.waiting) move(p, dt);
      else if (p.waiting) p.yaw += wrap(p.face - p.yaw) * Math.min(1, dt * 5);
    } else if (p.do === 'sitting') {
      p.yaw += wrap(s.yaw - p.yaw) * (1 - Math.exp(-9 * dt));
      const f = smooth(clamp((p.t - 0.35) / 0.6, 0, 1));
      p.x = p.from.x + (s.x - p.from.x) * f;
      p.z = p.from.z + (s.z - p.from.z) * f;
      if (p.t > 1.05) { const pose0 = p.pose.slice(); settle(p, s); p.pose.set(pose0); }
    } else if (p.do === 'enter') {
      // In through the doorway, and that is the last anyone sees of them.
      const e = p.enter;
      e.t += dt;
      p.vx = -Math.sin(e.yaw) * 1.1;
      p.vz = -Math.cos(e.yaw) * 1.1;
      move(p, dt);
      if (Math.hypot(p.x - e.x, p.z - e.z) > e.deep || e.t > 5) gone(p);
      return;
    } else {
      p.vx = p.vz = 0;
      p.speed *= Math.exp(-10 * dt);
      if (p.back && s === p.back) { // back to where they were standing
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d > 0.12 && p.fright < 0.1) { steer(p, s.x, s.z, 1.1, dt); move(p, dt); } else if (d <= 0.12) p.back = null;
      } else if (p.slide) {
        p.slide.t = Math.min(1, p.slide.t + dt * 2.5);
        const f = smooth(p.slide.t);
        p.x = p.slide.x + (s.x - p.slide.x) * f;
        p.z = p.slide.z + (s.z - p.slide.z) * f;
        p.yaw = p.slide.yaw + wrap(s.yaw - p.slide.yaw) * f;
        if (f >= 1) p.slide = null;
      } else if (s && s.by === p && !s.high && p.do !== 'sell') {
        /* Standing about, they turn to her while they are talking, and back
           to where they were facing when she has gone. */
        const to = p.held > clock ? Math.atan2(her.x - p.x, her.z - p.z) : s.yaw;
        p.yaw += wrap(to - p.yaw) * (1 - Math.exp(-6 * dt));
      }
      if (s === meeting && near < 17 && clock > (p.waved ?? 0) && her.foot) { p.waved = clock + roll.range(4, 7); p.hello = 1.5; }
      if (p.own) {
        // Where they are next is for atHome() to say.
        if (p.do === 'linger' && !seen(p.x, p.z)) { gone(p); return; }
      } else if (p.do === 'linger') {
        // Home, and in at the door as soon as nobody is looking.
        if (p.home && !seen(p.x, p.z)) { gone(p); return; }
        if (clock > p.until && !(p.home && clock < p.until + 30 && hour > 20) && !onward(p)) p.until = clock + 5;
      } else {
        const rule = times(s) ?? POSTS[p.do];
        const shut = rule && (hour >= rule.to || hour < rule.from);
        if (p.held > clock) p.until = Math.max(p.until, p.held + 1);
        if (shut && !p.packing) { p.packing = true; p.until = Math.min(p.until, clock + roll.range(0.5, 7)); }
        if (clock > p.until && !p.back) {
          p.packing = false;
          if (s?.stall?.inside) { gone(p); return; }
          if (!onward(p)) p.until = clock + 6;
        }
      }
    }

    /* Out of her way, if she walks into them; and hello. */
    if (near < 0.62 && !s?.high && !p.enter && !p.exit) {
      // Straight back, or to one side for anyone with their back to a wall.
      const from = near > 0.01 ? Math.atan2(p.x - her.x, p.z - her.z) : p.yaw + Math.PI;
      let best = -1;
      for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
        solids.push(her.x + Math.sin(from + turn) * 0.62, her.z + Math.cos(from + turn) * 0.62, BODY - 0.03, spare);
        const room = Math.hypot(spare.x - her.x, spare.z - her.z);
        if (room > best + 0.02) { best = room; p.x = spare.x; p.z = spare.z; }
        if (best > 0.58) break;
      }
      if (s?.by === p) p.back = s;
    }
    if (near < 3.6 && p.who.warm > 0.55 && clock - p.greeted > 45 && !p.fright && p.do !== 'game'
      && Math.abs(wrap(Math.atan2(her.x - p.x, her.z - p.z) - p.yaw)) < 1.3) {
      p.greeted = clock;
      p.hello = 1.6;
      greetings.push(p);
    }
  }

  /* Lamplight on whoever is under a lamp. A sixth of them a frame. */
  let turnAt = 0;
  let real = false; // where the lamps light whoever is under them without being asked (lamps.js)
  function lampAt(x, z) {
    if (real) return 0;
    const on = uniforms.uLamp.value;
    let best = 0;
    if (on > 0) for (const l of centre.lamps) best = Math.max(best, 1 - Math.hypot(l.x - x, l.z - z) / l.r);
    return on * 0.55 * smooth(clamp(best * 1.6, 0, 1));
  }
  function light() {
    turnAt = (turnAt + 1) % 6;
    for (const p of people) {
      if (p.id % 6 !== turnAt) continue;
      p.lit = lampAt(p.x, p.z);
    }
  }

  /* As bodies.js wants them. Who somebody is does not change, but what they
     have on may: an apron at a stall. */
  const bodyOf = (p) => (p.b ??= { p: null, phase: 0.23, stride: 0, speed: 0, tall: 1.7 * p.who.height, free: [0, 0], wx: p.x, wz: p.z });
  function bodied(p, dt) {
    if (p.asOf !== p.who || p.asIn !== p.who.style) { p.as = dress(p.who, STYLE, cold); p.asOf = p.who; p.asIn = p.who.style; }
    const b = bodyOf(p); // bodies.js may have come since they were last seen to
    Object.assign(b, {
      x: p.x, y: p.y, z: p.z, yaw: p.yaw, tall: p.as.tall, girth: p.as.girth, hip: p.as.hip, p: p.out,
      sat: p.sat ?? 0, seat: (p.high ?? 0.45) - (p.y - (p.floor ?? 0) - GROUND), beat: p.who.beat, t: clock, apart: p.as.apart,
    });
    // And their feet stay where they were put, as hers do.
    b.feet ??= buildFeet(); b.feet.at(p.x, p.z, p.yaw, dt, (p.sat ?? 0) > 0.05, (b.last ?? null) !== null);
  }

  let filled = false;
  const MAX_STEP = 0.1;

  return {
    meshes: folk.meshes,
    triangles: folk.triangles,
    /** Drawn as `it` draws them from here on: bodies.js's crowd. */
    embody(it) {
      crowd = it;
      if (awaited) for (const p of people) p.here = 0;
      awaited = false;
      dollsShow(false);
      folk.meshes.push(it.group);
    },
    /** Whether to wait for that, with nobody drawn till then. */
    awaiting(so) {
      if (crowd || so === awaited) return;
      awaited = so;
      dollsShow(!so);
    },
    /** She has just come: the town is already going about its day. */
    arrive() { filled = false; her.spot = null; people.length = 0; for (const s of spots) { s.by = s.coming = null; s.next = 0; } for (const r of living) r.p = null; },
    /** One frame. `cars` is everything on wheels: { x, z, heading, speed,
        long, wide, solid, wants }, half its length and half its width, and
        whether it is waiting for whoever is in front of it. */
    update(dt, now) {
      hour = now.hour;
      rain = now.rain ?? 0;
      dark = Math.min(1, Math.max(0, -(now.sunAlt ?? 0) / 9));
      cold = now.season === 'winter' || now.season === 'autumn';
      day = { ...day, day: now.day, hour, rain, season: now.season, weekday: now.weekday ?? 1, elsewhere: now.elsewhere, tales: now.tales, feast: now.feast, helping: now.helping };
      Object.assign(her, now.her);
      cars = now.cars ?? [];
      eyeAt(now.camera);
      if (!filled) { filled = settling = true; tend(true); settling = false; }
      let left = Math.min(dt, 0.6);
      while (left > 1e-4) {
        const d = Math.min(left, MAX_STEP);
        left -= d;
        clock += d;
        if (clock > tidyAt) {
          tidyAt = clock + 0.5;
          for (const p of people) {
            const r = Math.hypot(p.x - her.x, p.z - her.z);
            if (r > FAR || (r > (p.do === 'walk' ? 58 : NEAR + 4) && !seen(p.x, p.z))) gone(p);
          }
          tend();
        }
        /* Should there be something wrong with one of them, they are gone: everybody else is not to
           stand still for it, and the picture with them. */
        for (const p of people) if (!p.gone) try { step(p, d); if (ground) p.y = under(p.x, p.z); if (!p.gone) pose(p, d, clock); } catch (err) { console.warn(`farm: ${p.own ?? 'somebody'} in the street`, err); gone(p); }
        for (let i = people.length - 1; i >= 0; i -= 1) if (people[i].gone) people.splice(i, 1);
      }
      light();
      this.look(now.camera);
    },
    realLamps() { real = true; },
    /** The nearest few to somewhere, for whoever's light they may be in. */
    about(x, z, n) {
      return people.map((p) => [(p.x - x) ** 2 + (p.z - z) ** 2, p]).sort((a, b) => a[0] - b[0]).slice(0, n)
        .map(([, p]) => ({ x: p.x, y: p.y, z: p.z, high: 1.72 * p.who.height * (p.sat > 0.5 ? 0.76 : 1), wide: 0.2 }));
    },
    /** Whether they take no notice of cars: to see what a car does then. */
    ignoreCars(so) { deaf = so; },
    /** For a test: nobody steps aside. */
    stubborn(on) { stubborn = on; },
    /** And: nobody is drawn but this one. */
    alone(id) { lone = id; },
    /** Only those a camera can see are sent to be drawn. */
    look(camera) {
      eyeAt(camera);
      folk.begin();
      const list = [];
      const now = performance.now(); const dt = Math.min(0.3, (now - lookedAt) / 1000); lookedAt = now;
      for (const p of people) {
        const d = Math.hypot(p.x - eye.x, p.z - eye.z);
        stepAside(p, dt);
        if (d < 78 && inPicture(p.x, p.z, 0.1)) list.push([d, p]);
      }
      list.sort((a, b) => a[0] - b[0]);
      if (her.foot) folk.shade(her.x, under(her.x, her.z), her.z);
      if (crowd) {
        crowd.begin();
        for (const [far, p] of list) if (p.out && (lone === null || p.id === lone)) { bodied(p, dt); crowd.add(p.as, p.b, far, p.here); if (p.here > 0) folk.shade(p.x, p.y, p.z, p.who.height * p.here); }
        drawn = crowd.end();
        folk.end();
        return drawn;
      }
      if (awaited) { folk.end(); drawn = 0; return drawn; }
      for (const [far, p] of list) if (p.out && (lone === null || p.id === lone)) folk.add(p.x, p.y, p.z, p.yaw, p.who.height, p.who.girth, p.who.style, p.lit, p.inks, p.out, far > PLAIN, p.here);
      drawn = folk.end();
      return drawn;
    },
    /** How far a car at (x, z) could go before the nearest person in its way,
        measured from its nose. */
    ahead(x, z, heading, long, wide) {
      const [s, k] = [Math.sin(heading), Math.cos(heading)];
      let best = Infinity;
      for (const p of people) {
        const [dx, dz] = [p.x - x, p.z - z];
        const along = dx * s + dz * k;
        if (along < 0 || along > 24) continue;
        if (Math.abs(dx * k - dz * s) < wide + BODY + 0.1) best = Math.min(best, along - long - BODY);
      }
      return best;
    },
    seen, inPicture,
    each(f) { for (const p of people) if (!p.gone && !p.enter && !p.exit) f(p); },
    close: (x, z, r) => people.some((p) => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r),
    /** How much lamplight there is on somebody standing at a point. */
    lampAt,
    nearby, closest, seatNear, free,
    /** Spoken to: they stop for her, and talk for a while. */
    hold(p, seconds) { p.held = clock + seconds + 1.5; p.saying = clock + seconds; },
    /** Where the head of somebody is, and going on being. */
    headOf: (p) => () => ({ x: p.x, y: p.y + 1.72 * p.who.height + (p.out?.[P.up] ?? 0), z: p.z }),
    /** She takes a seat, or gives it up. */
    sit(s) { her.spot = s; s.by = her; },
    rise() { const s = her.spot; her.spot = null; if (s?.by === her) { s.by = null; s.next = clock + 6; } return s; },
    /** Somebody to be waiting for her outside a door or a gate until told
        otherwise: `look` is { sort, name } and, if it is someone she has
        met, `who` they are. */
    await(place, look) {
      const was = meeting.by ?? meeting.coming;
      if (was) { leaveSpot(was); was.do = 'linger'; was.until = clock + 2.5; was.t = 0; }
      meeting.off = !place;
      if (!place) return;
      const [s, c] = [Math.sin(place.yaw), Math.cos(place.yaw)];
      let at = null;
      for (const [f, u] of [[0.35, -0.95], [0.35, 0.95], [0, -0.8], [0, 0.8], [0.6, -0.5], [0.6, 0.5], [0.3, 0], [0, 0]]) {
        const [x, z] = [place.x + s * f + c * u, place.z + c * f - s * u];
        if (!solids.hit(x, z, BODY + 0.03) && !streets.onRoad(x, z, 0) && !spots.some((k) => k !== meeting && Math.hypot(k.x - x, k.z - z) < 0.6)) { at = { x, z }; break; }
      }
      at ??= { x: place.x, z: place.z };
      Object.assign(meeting, at, { yaw: place.yaw, stand: at, look, next: 0, by: null, coming: null, node: walks.start(at.x, at.z) });
      if (!meeting.node) meeting.off = true;
    },
    /** Whoever is walking nearest by, sent to one of the places by its number. */
    sendTo(id) { const s = spots[id]; const p = people.filter((q) => q.do === 'walk' && !q.spot && !q.gone && !q.enter && !q.exit).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; return !!p && !s.by && !s.coming && sendToSpot(p, s); },
    /** And the one who asked walks there from here, when they have said
        thank you. */
    goAndWait(p) { if (!meeting.off && !meeting.by && !p.gone) sendToSpot(p, meeting); },
    /** Whoever lives here, by who they are, if they are out; and whether somebody
        who is out already is one of them. */
    resident: (id) => { const r = living.find((k) => k.id === id); return r?.p && !r.p.gone ? r.p : null; },
    /** Whether they are at one of their places, by its name: 'nino7.bed0'. */
    ownOf: (id) => { const p = living.find((k) => k.id === id)?.p; return p && !p.gone ? p : null; },
    isAt: (id, place) => { const r = living.find((k) => k.id === id); return !!r?.p && !r.p.gone && r.p.do === 'own' && r.p.spot === own[place]; },
    /** Those of them who are over at somebody else's, or on their way there or back. */
    /** Whether a seat of somebody's is one that she may sit down on, just now. */
    offer(place, so) { if (own[place]) own[place].shut = !so; },
    visitors: () => living.filter((r) => r.p?.over && !r.p.gone).map((r) => r.p),
    adopt(id, p) { const r = living.find((k) => k.id === id); if (r && p) { p.own = id; p.name = r.name; p.asked = true; r.p = p; p.goal = null; } },
    /** Whoever is waiting for her, once they are there. */
    waiting: () => (meeting.off ? null : meeting.by),
    waitingAt: () => (meeting.off ? null : { x: meeting.x, z: meeting.z }),
    /** Whoever has just said hello, once each. */
    greetings() { const g = greetings; greetings = []; return g; },
    people, spots,
    state: () => people.map((p) => ({
      id: p.id, sort: p.who.sort, do: p.do, x: p.x, y: p.y, z: p.z, yaw: p.yaw, speed: p.speed, height: p.who.height, style: p.who.style,
      spot: p.spot?.id ?? null, seated: p.sat > 0.9, waiting: !!p.waiting, hello: p.hello > 0, fright: p.fright, look: p.look, lit: p.lit,
      passing: !!(p.exit || p.enter), rising: !!p.rising, held: p.held > clock, says: p.saying > clock, here: p.here ?? 1, name: p.name?.[0] ?? null, own: p.own ?? null, how: p.do === 'own' ? p.spot?.how : null,
      onRoad: streets.onRoad(p.x, p.z, -0.4), crossing: streets.onRoad(p.x, p.z, -0.1),
    })),
    report: () => ({ drawn, bodies: crowd?.count() ?? null, patches: folk.patches(), people: people.length, spots: spots.length, triangles: folk.triangles, plain: folk.plain, ...tally }),
  };
}
