/* citizens.js — who there is in Farm City, at the market and along the lanes
 * between.
 *
 * They are the people of people.js, the same as Khoni's: out of a door or from
 * round a corner, with somewhere to be; at a table outside the café, on a bench
 * by the fountain, behind every one of the stalls. What is different out here
 * is only the place, and this is the place put the way people.js asks for one:
 * roads with junctions where the lanes meet, what is in the way, where the
 * doors are and where there is a seat.
 *
 * It is all of the country and not just the town, because the way from the one
 * to the market is a lane like any other, and somebody may be walking along it.
 * But there is not much of a town, so there are not many of them; and away from
 * it hardly anybody (`busy`).
 */
import { Solids, clearView } from './khoni.js';
import { askRoads, inside, sampled } from './khonimap.js';
import { layWalks } from './walks.js';
import { buildPeople } from './people.js';
import { buildTalk } from './talk.js';

/* All there is to be at once: a phone draws these as well as the street. */
const ROOM = { all: 36, posted: 23, drawn: 31, out: 0.62 };
const MEETS = 1.2; // a lane that ends this near another ends on it

/* What they talk about, where that is not what anybody would: see talk.js. */
const SAYS = {
  sell: [
    'All of it from round here. I could tell you which field.',
    'Early for the best of it, late for the bargains.',
    'If it isn’t on the table, ask. There’s more in the box.',
  ],
  cafe: [
    'I only came in for five minutes. That was an hour ago.',
    'The cake is better than the coffee, and the coffee’s good.',
    'From this table you can see everybody who comes to town.',
  ],
  sit: [
    'I could listen to that fountain all day. Some days I do.',
    'Best seat in Farm City, and it doesn’t cost a thing.',
  ],
  keep: [
    'Quiet just now. Come in and look round, looking’s free.',
    'We’re open. I only came out for the air.',
  ],
  child: [
    'I put a coin in the fountain. I’m not telling you what I wished.',
    'I know how many steps the City Hall has. I’ve jumped down all of them.',
  ],
  anyone: [
    'You’ve come over from Khoni? It’s a good road, once you’re on it.',
    'Hardware & Feed will have it. If they haven’t, you didn’t need it.',
    'I set my watch by the City Hall clock.',
    'The market’s at the far end of the road, past the old farm.',
    'They used to grow everything at that old farm. Then somebody moved to Khoni.',
  ],
  ...Object.fromEntries(['before', 'after', 'late'].map((when) => [when, ['They’ve a fir in the park in Khoni, with a star on it. We’ve had a meeting about one.', 'If you want to see lights, it’s Khoni you want. The whole of the main road, and the park.']])),
};

/** The lanes as a network: cut wherever another begins or ends on them. A
    route is { id, points: [[x, z]…], half, pave, over: [[x, z]…] }. */
function network(routes) {
  const nodes = {};
  const edges = [];
  const nodeAt = ([x, z]) => {
    const was = Object.values(nodes).find((n) => Math.hypot(n.x - x, n.z - z) < MEETS);
    if (was) return was;
    const id = `n${Object.keys(nodes).length}`;
    nodes[id] = { id, x, z, edges: [] };
    return nodes[id];
  };
  const nearestOf = (points, [x, z]) => points.reduce((a, [px, pz], i) => {
    const d = Math.hypot(px - x, pz - z);
    return d < a.d ? { i, d } : a;
  }, { i: 0, d: Infinity });
  const ends = routes.flatMap((r) => [r.points[0], r.points.at(-1)]);
  for (const r of routes) {
    const last = r.points.length - 1;
    const cuts = new Set([0, last]);
    for (const end of ends) {
      const { i, d } = nearestOf(r.points, end);
      if (d < MEETS && i > 4 && i < last - 4) cuts.add(i);
    }
    const at = [...cuts].sort((a, b) => a - b);
    for (let k = 1; k < at.length; k += 1) {
      const some = r.points.slice(at[k - 1], at[k] + 1);
      const [a, b] = [nodeAt(some[0]), nodeAt(some.at(-1))];
      const { samples, length } = sampled(some, 1.6);
      const edge = { id: `${r.id}:${k}`, a: a.id, b: b.id, cls: 'lane', name: null, half: r.half, pave: r.pave ?? 0, samples, length, beyond: false };
      if (r.over) {
        edge.over = r.over.map((p) => nearestOf(samples.map((q) => [q.x, q.z]), p)).filter((q) => q.d < 1.2).map((q) => samples[q.i].s);
      }
      edges.push(edge);
      a.edges.push(edge);
      b.edges.push(edge);
    }
  }
  return { nodes, edges, ...askRoads(edges) };
}

/** `boxes` and `posts` are what cannot be walked through, as scene.js keeps
    them; `stalls` { x, z, yaw }; `seats` as people.js has them; `doors`
    { id, x, z, yaw }, a step out from each; `houses` { id, x, z, yaw, often },
    whose front is whichever way that is, and `often` how much call there is to
    go there; `squares` polygons; `lamps` { x, z, r }. `heightAt` is the lie of
    the land, and `lift` how much higher a road is. It is done in three goes, with
    a `breath` between them, since there is a game being played meanwhile. */
export async function buildCitizens({ routes, boxes, posts, stalls, seats, doors, houses, squares, lamps = [], uniforms, hours = {}, heightAt, lift, breath = () => {} }) {
  const solids = new Solids();
  for (const b of boxes) {
    if (b.id === 'stall') continue;
    solids.box((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2, b.maxX - b.minX, b.maxZ - b.minZ, 0, b.maxY, b.id);
  }
  for (const p of posts) solids.post(p.x, p.z, p.r, p.height ?? 2, p.id);
  /* She is kept off a stall by its awning; whoever sells at it stands under that,
     so for them it is as big as its table is. */
  const places = stalls.map(({ x, z, yaw }) => {
    solids.box(x, z, 2.4, 0.95, yaw, 0.95, 'stall');
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    return { x, z, yaw, seller: { x: x - s * 0.85, z: z - c * 0.85, yaw }, buyer: { x: x + s * 0.95, z: z + c * 0.95, yaw: yaw + Math.PI } };
  });
  const views = new Solids(); // nothing overhead that anybody could be hidden by

  const streets = { ...network(routes), greens: Object.fromEntries(squares.map((q, i) => [`square${i}`, q])) };
  await breath();
  /* A house has no door marked on it out here, so it is wherever the front of
     it comes to; and the step from there to the gate is nothing. */
  const homes = houses.map(({ id, x, z, yaw, often }) => {
    let r = 0;
    while (r < 14 && (r < 1 || solids.hit(x + Math.sin(yaw) * r, z + Math.cos(yaw) * r, 0.42))) r += 0.1;
    const door = { x: x + Math.sin(yaw) * r, z: z + Math.cos(yaw) * r };
    return { id, door, gate: { x: door.x + Math.sin(yaw) * 0.6, z: door.z + Math.cos(yaw) * 0.6 }, house: { yaw }, often };
  });
  const centre = { seats, stalls: places, lamps, places: [], shops: doors.map(({ id, x, z, yaw }) => ({ id, door: { x, z, yaw } })) };
  await breath();
  const walks = layWalks({ streets, solids, homes, centre });
  await breath();
  const town = { streets, solids, walks, homes, centre, view: (a, b) => clearView(views, a, b, solids) };

  /* How much of a town it is: by how far off the pavements are, or the market. */
  const paved = routes.filter((r) => r.pave).flatMap((r) => r.points.filter((_, i) => i % 20 === 0));
  const near = (d, from, to) => Math.min(1, Math.max(0, (to - d) / (to - from)));
  const busy = (x, z) => {
    const street = Math.min(...paved.map(([a, b]) => Math.hypot(a - x, b - z)));
    const stall = Math.min(...stalls.map((s) => Math.hypot(s.x - x, s.z - z)));
    return Math.max(0.1, near(street, 10, 40), 0.6 * near(stall, 10, 36));
  };

  /* The ground is as high as it is, and tarmac and paving are laid on it. */
  const { onRoad: onStreet } = askRoads(streets.edges.filter((e) => e.pave));
  const ground = (x, z) => heightAt(x, z) + (streets.onRoad(x, z) || onStreet(x, z, 2.4) || squares.some((q) => inside(q, x, z)) ? lift : 0);
  /* There are few enough stalls that one with nobody behind it is noticed. */
  const open = { ...hours, bazaar: { ...hours.bazaar, full: 1 } };
  const people = buildPeople({ town, uniforms, seed: 23, hours: open, ground, busy, room: ROOM });
  const talk = buildTalk({ town: { walks: { doors: [], gates: [] } }, says: SAYS });
  return { town, people, talk, walks, busy, ground };
}
