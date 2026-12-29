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

const site = (px, w, d, yaw) => { const [x, z] = toWorld(px); return { x, z, w, d, yaw }; };
export const SITES = {
  church: site([302, 573], 9, 13, 2.985), // its door to the west, as they are
  theatre: site([384.8, 663.8], 12, 8, -0.199),
  museum: site([246.9, 616.1], 9, 6.4, -1.941),
  townhall: site([72.2, 634.8], 14, 10, 2.513),
  market: site([128, 776], 14, 8.6, 1.42),
  flatsA: site([500.1, 925.4], 22, 8, 0.027),
  flatsB: site([575.2, 926.8], 22, 8, -0.09),
  guesthouse: site([1009.3, 1719.2], 12, 9, 2.19),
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
};

/* The stretch of the main road that is shops on both sides, from the corner of the
   park down past the bazaar, by the names of its pieces. No house has its gate on
   it. */
export const HIGH_STREET = ['WS-C', 'C-LP1', 'LP1-D', 'D-LP2', 'LP2-G1'];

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
