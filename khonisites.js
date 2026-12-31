/* khonisites.js — where Khoni's public buildings stand.
 *
 * The map this town is traced from shows streets and green areas and does not
 * say what stands where. The open street map says some of it: that St. George's is
 * on the other side of the street from the park, by itself; and that something as
 * large as a town hall stands across the main road from it (© OpenStreetMap
 * contributors). The rest was chosen by eye. What they are is Khoni's; what like
 * is this game's.
 *
 * `px` is the middle of the building on that map, `w` along its front and `d`
 * back from it, and `yaw` the way its front looks (0 is +z). They are here, by
 * themselves, because two things have to agree on them: whatever builds them
 * and whatever must not build there.
 */
import { STAND, stand, toWorld } from './khonimap.js';

const site = (px, w, d, yaw, more) => { const [x, z] = toWorld(px); return { x, z, w, d, yaw, ...more }; };
export const SITES = {
  church: site([302, 573], 9, 13, 2.985), // its door to the west, as they are
  theatre: site([384.8, 663.8], 12, 8, -0.199),
  museum: site([246.9, 616.1], 9, 6.4, -1.941),
  townhall: site([72.2, 634.8], 14, 10, 2.513),
  market: site([128, 776], 14, 8.6, 1.42),
  flatsA: site([500.1, 925.4], 22, 8, 0.027),
  flatsB: site([575.2, 926.8], 22, 8, -0.09),
  guesthouse: site([1009.3, 1719.2], 12, 9, 2.19),
  /* And these have a place of their own on the open map (landmarks.js). `to` is as far as
     the paving goes in front of the door; the rest is what stands about there: [across, out]. */
  school1: site([54.7, 500.3], 21, 8.4, 1.03, { wall: '#e4c3a0', to: 9.3, ends: [[0, 9.3, 2.6]], lights: [[-5.6, 6.4]], trees: [[-9, 6.4, 'round', 7], [6.4, 6.2, 'round', 6.4], [10.2, 6.4, 'round', 7.2]] }),
  school2: site([233.1, 666.9], 21, 14, 2.33, { wall: '#ead6a8', deep: 8.4, to: 13.8, court: [-7.4, 7.7], lights: [[2.6, 8.2]], trees: [[7.6, 9.6, 'round', 6.6]], ends: [[0, 13.8, 2.6]] }),
  hospital: site([309.4, 956.4], 20, 9, 1.83, { to: 20.4, ends: [[0, 20.4, 3]], stands: { kind: 'van', at: [3.7, 12.3], turn: 0, bay: [1.9, 5.5, 9.1, 15.2], paint: '#f1f3f2', band: '#c8463c' }, lights: [[-3.1, 11], [3.1, 16]], trees: [[-8.4, 9.4, 'cypress', 7.5], [8.4, 9.4, 'cypress', 7.8], [-6.6, 14.6, 'round', 6.8], [7.2, 14, 'magnolia', 5], [-9.4, 17.4, 'pine', 7.5]] }),
  police: site([228.6, 841.1], 10, 6.6, 2.86, { to: 11.2, ends: [[0, 10.6, 2.4]], stands: { kind: 'saloon', at: [4.3, 6.5], turn: 1, bay: [1.4, 6.8, 4.9, 7.8], paint: '#eceeef', band: '#1f4f86' }, lights: [[-2.8, 5.6]], trees: [[-7.4, 0.5, 'cypress', 6.5], [7.4, -1, 'round', 6]] }),
  petrol: site([889.1, 1479], 8.4, 4.6, 0.12, { to: 20, wide: 18, drives: [[[-6.4, 11.6], [6.4, 11.6], [3.5, 20.6], [-8.5, 17.3]], [[6.4, 4.5], [16.2, 4.5], [10.2, 11.6], [6.4, 11.6]]], board: [-8.7, 12.4], ends: [[-3, 19, 6], [13, 8, 5]], lights: [[7.4, 2.2]], tubes: [[-2.6, 8, 4.15], [2.6, 8, 4.15]], trees: [[-6.6, -1, 'poplar', 7.5]] }),
};

/* What is sold in the open: at the four tables in the covered hall, and out of the four
   kiosks at the station, from the left. What each is called, the sign over it
   (khonicentre.js), whose it is, and what sort of somebody: they are the same every day
   (people.js). */
export const OUTDOORS = {
  'm-cheese': { name: 'Neli’s Cheese', sign: 'cheese', wares: 'dairy', who: ['Neli', 'ნელი'], sort: 'bebia', seed: 5 },
  'm-honey': { name: 'Bondo’s Honey', sign: 'honey', wares: 'honey', who: ['Bondo', 'ბონდო'], sort: 'papa', seed: 8 },
  'm-spice': { name: 'Nargiza’s Spices', sign: 'spice', wares: 'spice', who: ['Nargiza', 'ნარგიზა'], sort: 'woman', seed: 3 },
  'm-nuts': { name: 'Eldar’s Walnuts', sign: 'nuts', wares: 'sweet', who: ['Eldar', 'ელდარი'], sort: 'man', seed: 4 },
  's-drinks': { name: 'Rezo’s Drinks', sign: 'drinks', who: ['Rezo', 'რეზო'], sort: 'man', seed: 11 },
  's-khachapuri': { name: 'Shorena’s Pasties', sign: 'khachapuri', who: ['Shorena', 'შორენა'], sort: 'woman', seed: 6 },
  's-papers': { name: 'Zaur’s Papers', sign: 'papers', who: ['Zaur', 'ზაური'], sort: 'papa', seed: 2 },
  's-flowers': { name: 'Mzia’s Flowers', sign: 'flowers', who: ['Mzia', 'მზია'], sort: 'bebia', seed: 9 },
  // And one inside the gate of the park, with a parasol (khonipark.js).
  'p-seeds': { name: 'Sonia’s Seeds', who: ['Sonia', 'სონია'], sort: 'bebia', seed: 7, open: 'park' },
};

/* The stretch of the main road that is shops on both sides, from the corner of the
   park down past the bazaar, by the names of its pieces. No house has its gate on
   it. */
export const HIGH_STREET = ['WS-C', 'C-LP1', 'LP1-D', 'D-LP2', 'LP2-G1'];

/* Where the minibus stops on the main road for St. Nino Street: on the verge a few steps
   short of the corner, on the side that goes to the bazaar. */
export const CORNER = { x: 125.5, z: 241.1, w: 4.4, d: 2.4, yaw: -0.52 };

/* Gegia Street, which begins across the main road from the petrol station and is as it is
   there: house by house along both sides, each in its garden, behind a low wall of river
   stones or a fence of iron. `s` is how far along it; side 1 is the right, going out of town.
   To the left it begins with an open corner under some big trees, and the ground where the
   boys play. Nobody's own house or fence is one of them: there are about as many, and of
   those sorts. */
const own = (side, s, w, d, kind, fence, trees, look) => ({ side, s, w, d, as: { kind, fence, trees, look } });
export const GEGIA = {
  street: 'RD-rlE',
  open: [{ side: -1, s: 30.5, w: 14, d: 9 }, { side: -1, s: 15, w: 12, d: 4 }],
  wall: { side: -1, s: 45.4, w: 18, d: 0.4 }, // and behind it the end of a garden of the main road's
  crossing: 46.5,
  homes: [
    own(1, 22, 13.6, 14.6, 'brick', 'stone', ['persimmon', 'plum', 'apple', 'fig'], { white: false }),
    own(1, 35.6, 14.6, 18, 'twoStorey', 'stone', ['walnut', 'plum', 'fig'], { wall: '#e6d3ae' }),
    own(1, 50.4, 13.4, 19, 'brick', 'panel', ['apple', 'walnut', 'persimmon'], { white: false, wall: '#b5694c', lower: '#b5694c' }),
    own(1, 64, 13.4, 26, 'brick', 'stone', ['pine', 'pine', 'pine', 'cypress'], { white: true }),
    own(1, 77.6, 13, 26, 'cottage', 'iron', ['pine', 'persimmon', 'pine', 'hazel'], { roof: '#b0533f' }),
    own(1, 90.7, 12.8, 26, 'brick', 'stone', ['magnolia', 'apple', 'walnut'], { white: false }),
    own(1, 124, 15.4, 26, 'twoStorey', 'wall', ['palm', 'persimmon', 'plum'], { wall: '#f5f1e6' }),
    own(1, 139.5, 14, 22, 'oda', 'stone', ['walnut', 'apple', 'persimmon'], {}),
    own(-1, 64.4, 13, 20, 'oda', 'picket', ['walnut', 'fig', 'apple'], {}),
    own(-1, 77.5, 13.6, 26, 'cottage', 'iron', ['persimmon', 'plum', 'magnolia'], { wall: '#b5694c', roof: '#a3a9ae' }),
    own(-1, 91.2, 15, 26, 'brick', 'stone', ['apple', 'walnut'], { white: false, wall: '#dcb06c', lower: '#e6d3ae' }),
    own(-1, 106.3, 14, 24, 'brick', 'iron', ['plum', 'fig', 'persimmon'], { white: false }),
    own(-1, 120.4, 14.4, 18, 'twoStorey', 'stone', ['persimmon', 'walnut'], { wall: '#c98a6b' }),
    own(-1, 135, 13, 13.4, 'brick', 'sheet', ['apple', 'plum'], { white: false }),
  ],
};

/* What must be left free: the ground each of them stands on, and as far as the street in
   front of those that have paving to it. */
export const KEPT = Object.values(SITES).flatMap((s) => {
  if (!s.to) return [s];
  const v = (s.to + s.d / 2) / 2;
  return [s, { x: s.x + Math.sin(s.yaw) * v, z: s.z + Math.cos(s.yaw) * v, w: s.wide ?? s.w, d: s.to - s.d / 2, yaw: s.yaw }];
});

/* The old cemetery (`graveyard` in khonimap.js): the path through it, from the corner of
   the main road to the lane behind; and in which of its sides there is a gate, how far along. */
export const GROUND = {
  way: [[408, 1207], [415, 1216], [434, 1262], [445, 1310], [436, 1362], [424, 1412], [404, 1448], [391, 1468]].map(toWorld),
  gates: { 7: 0.5, 14: 0.5 },
};

/* The bazaar and the minibus stand: the ground inside the little loop and the
   strip between it and the street behind, on the map. The tables are in the middle
   of the loop. */
export const BAZAAR = [[118, 726], [168, 733], [206, 716], [262, 772], [262, 800], [236, 824], [176, 812], [94, 806], [92, 780], [108, 748]].map(toWorld);
export const STALLS_AT = toWorld([213, 772]);

/* The bus station (station.js), which is in the corner the map has its pin in:
   by (u, v), along P. Kakabadze Street from the crossing and back from it. The
   yard is as much of the corner as the street behind it leaves. */
const across = (u, v, w, d, turn = 0) => ({ x: stand(u, v)[0], z: stand(u, v)[1], w, d, yaw: STAND.yaw + turn });
export const YARD = [[3, 2.2], [34.2, 2.2], [34.2, 19], [21.5, 19], [17, 16.4], [11, 13.2], [5, 10], [3, 8.6]].map(([u, v]) => stand(u, v));
export const STATION = {
  platform: { u0: 12.6, u1: 27.4, v0: 10.3, v1: 13.1 },
  waits: [19.4, 11.4], // where to stand for the next one
  office: across(31, 16.7, 6, 3.6),
  kiosks: across(23.6, 16.9, 8.2, 2.2),
  flats: across(23, -8.6, 20, 6.6, Math.PI),
  lights: [[30.4, 12.2], [11.4, 3.4]],
  trees: [[5.3, 8.4, 'pine', 6.4], [8.2, 10.4, 'pine', 7.2], [11.2, 11.9, 'pine', 5.6]],
  parked: [
    { u: 15.6, v: 4.7, kind: 'van', paint: '#f2f0ea' },
    { u: 22, v: 4.75, kind: 'van', paint: '#dfe3e6' },
    { u: 32, v: 8.4, kind: 'saloon', paint: '#c9b48a', turn: Math.PI / 2 },
  ],
};

/** An oriented rectangle's four corners. */
export function corners({ x, z, w, d, yaw }, pad = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hx = w / 2 + pad;
  const hz = d / 2 + pad;
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}

/** Do two convex shapes, given by their corners, overlap? */
export function overlap(a, b) {
  for (let which = 0; which < 2; which += 1) {
    const poly = which ? b : a;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1];
      const nz = p[0] - q[0];
      let a0 = Infinity; let a1 = -Infinity; let b0 = Infinity; let b1 = -Infinity;
      for (let k = 0; k < a.length; k += 1) { const t = a[k][0] * nx + a[k][1] * nz; if (t < a0) a0 = t; if (t > a1) a1 = t; }
      for (let k = 0; k < b.length; k += 1) { const t = b[k][0] * nx + b[k][1] * nz; if (t < b0) b0 = t; if (t > b1) b1 = t; }
      if (a1 <= b0 + 1e-6 || b1 <= a0 + 1e-6) return false;
    }
  }
  return true;
}
