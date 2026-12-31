/* walks.js — the ways there are to walk about Khoni.
 *
 * A web of points a few steps apart: down both sides of every street, on the
 * pavement where there is one and at the edge of the road where there is not;
 * round the corners and over the crossings; all about the park, the garden
 * and the bazaar; and a thread out to every gate, door, bench and stall. A
 * person going somewhere is given the shortest way along it.
 *
 * Every link is tried against the town's own solids as it is laid, by a body
 * a little wider than the ones that will use it, so that a way that exists is
 * a way that can be walked. Where the straight line between two points is not
 * clear, `tie` looks for one that is.
 */
import { inside } from './khonimap.js';

const BODY = 0.34;
const PACE = 3; // between one point and the next, along a street

export function layWalks({ streets, solids, homes, centre, visits = {} }) {
  const nodes = [];
  const cells = new Map();
  const CELL = 4;
  const key = (i, j) => i * 4096 + j;

  function add(x, z, more = {}) {
    const n = { i: nodes.length, x, z, links: [], ...more };
    nodes.push(n);
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(n);
    return n;
  }
  /** The nodes within `r` of a point, nearest first. */
  function near(x, z, r, test = null) {
    const out = [];
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i += 1) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j += 1) {
        for (const n of cells.get(key(i, j)) ?? []) {
          const d = Math.hypot(n.x - x, n.z - z);
          if (d <= r && (!test || test(n))) out.push([d, n]);
        }
      }
    }
    return out.sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  }

  /* Can a body get straight from one to the other? */
  function clear(a, b, r = BODY) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(d / 0.25));
    for (let i = 0; i <= n; i += 1) {
      const f = i / n;
      if (solids.hit(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, r)) return false;
    }
    return true;
  }

  function link(a, b, road = null) {
    if (a === b || a.links.some((l) => l.to === b)) return;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const over = road ?? streets.onRoad((a.x + b.x) / 2, (a.z + b.z) / 2, -0.3);
    // Out in the road is a longer way than it measures.
    const cost = d * (over ? 1.8 : 1);
    a.links.push({ to: b, d, cost, road: over });
    b.links.push({ to: a, d, cost, road: over });
  }

  /* A way round what is between two points, on a small grid, then pulled
     tight. Null if there is none within a few steps of the straight line. */
  function tie(a, b) {
    if (clear(a, b)) { link(a, b); return true; }
    const S = 0.4;
    const pad = 5;
    const x0 = Math.min(a.x, b.x) - pad;
    const z0 = Math.min(a.z, b.z) - pad;
    const w = Math.ceil((Math.max(a.x, b.x) + pad - x0) / S);
    const h = Math.ceil((Math.max(a.z, b.z) + pad - z0) / S);
    if (w * h > 9000) return false;
    const at = (k) => ({ x: x0 + (k % w) * S, z: z0 + Math.floor(k / w) * S });
    const cell = (p) => Math.round((p.x - x0) / S) + Math.round((p.z - z0) / S) * w;
    const from = new Int32Array(w * h).fill(-1);
    const goal = cell(b);
    let edge = [cell(a)];
    from[edge[0]] = edge[0];
    while (edge.length && from[goal] < 0) {
      const next = [];
      for (const k of edge) {
        const i = k % w;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = k + di + dj * w;
          if (i + di < 0 || i + di >= w || j < 0 || j >= w * h || from[j] >= 0) continue;
          const p = at(j);
          if (j !== goal && solids.hit(p.x, p.z, BODY)) continue;
          from[j] = k;
          next.push(j);
        }
      }
      edge = next;
    }
    if (from[goal] < 0) return false;
    const way = [b];
    for (let k = from[goal]; from[k] !== k; k = from[k]) way.push(at(k));
    way.push(a);
    way.reverse();
    let last = a;
    let i = 0;
    while (i < way.length - 1) {
      let j = way.length - 1;
      while (j > i + 1 && !clear(way[i], way[j])) j -= 1;
      if (!clear(way[i], way[j], BODY - 0.08)) return false;
      const n = j === way.length - 1 ? b : add(way[j].x, way[j].z);
      link(last, n);
      last = n;
      i = j;
    }
    return true;
  }

  /* ---- Down both sides of every street ------------------------------ */

  const others = (e) => (k) => k === e;
  const ends = new Map(); // junction -> the last point of each side of each road into it
  for (const e of streets.edges) {
    if (e.beyond) continue;
    const s = e.samples;
    const sides = {};
    for (const side of [-1, 1]) {
      const out = e.pave ? e.half + e.pave * 0.5 : e.half + 0.3;
      const line = [];
      const steps = Math.max(1, Math.round(e.length / PACE));
      let k = 0;
      /* Every few steps; and right at a crossing, where it is known where one is. */
      const wants = Array.from({ length: steps + 1 }, (_, i) => (e.length * i) / steps);
      for (const over of e.over ?? []) wants[wants.reduce((a, w, i) => (Math.abs(w - over) < Math.abs(wants[a] - over) ? i : a), 0)] = over;
      for (const want of wants) {
        while (k < s.length - 2 && s[k + 1].s < want) k += 1;
        const [p, q] = [s[k], s[k + 1]];
        const f = Math.max(0, Math.min(1, (want - p.s) / (q.s - p.s || 1)));
        const [px, pz] = [p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f];
        const [nx, nz] = [p.nx + (q.nx - p.nx) * f, p.nz + (q.nz - p.nz) * f];
        for (const d of [out, out - 0.45, out + 0.45, out - 0.9]) {
          const x = px + nx * d * side;
          const z = pz + nz * d * side;
          const o = streets.nearest(x, z, 6, others(e));
          if (o && o.distance < o.edge.half + 0.1) break; // that is another road
          if (solids.hit(x, z, BODY)) continue;
          line.push(add(x, z, { edge: e, side, s: want }));
          break;
        }
      }
      for (let i = 1; i < line.length; i += 1) tie(line[i - 1], line[i]);
      sides[side] = line;
      if (!line.length) continue;
      for (const [id, n] of [[e.a, line[0]], [e.b, line.at(-1)]]) {
        if (!ends.has(id)) ends.set(id, []);
        ends.get(id).push(n);
      }
    }
    /* Over the road in the middle of a long street: anywhere on a small one,
       now and then on the main road; and where there are crossings, on them. */
    const every = e.cls === 'main' || e.cls === 'highway' ? 7 : 3;
    sides[1].forEach((n, i) => {
      if (e.over ? !e.over.includes(n.s) : i % every !== 1) return;
      const m = sides[-1].reduce((a, b) => (Math.abs(b.s - n.s) < Math.abs((a?.s ?? 1e9) - n.s) ? b : a), null);
      if (m && Math.abs(m.s - n.s) < 2 && clear(n, m)) link(n, m, true);
    });
  }
  /* Round each corner, and over the mouth of each road, in turn. */
  for (const [id, list] of ends) {
    const c = streets.nodes[id];
    list.sort((a, b) => Math.atan2(a.z - c.z, a.x - c.x) - Math.atan2(b.z - c.z, b.x - c.x));
    if (list.length < 2) continue;
    list.forEach((n, i) => {
      const m = list[(i + 1) % list.length];
      if (Math.hypot(n.x - m.x, n.z - m.z) < 16) tie(n, m);
    });
  }

  /* ---- The open places ---------------------------------------------- */

  const lawns = [...Object.values(streets.greens), centre.square, centre.yard].filter(Boolean);
  for (const poly of lawns) {
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    // Between the kiosks and the platform it is as wide as that, and aslant; and in the park they keep to the walks, or nearly.
    const trodden = poly === streets.greens.park ? centre.park.trodden : null;
    const S = poly === centre.yard || trodden ? 1.2 : 2.4;
    const grid = new Map();
    for (let i = 0, x = Math.min(...xs); x <= Math.max(...xs); x += S, i += 1) {
      for (let j = 0, z = Math.min(...zs); z <= Math.max(...zs); z += S, j += 1) {
        if (!inside(poly, x, z) || (trodden && !trodden(x, z)) || solids.hit(x, z, BODY + 0.08) || streets.onRoad(x, z, 0)) continue;
        const n = add(x, z, { open: true });
        grid.set(`${i},${j}`, n);
        for (const [a, b] of [[-1, 0], [0, -1], [-1, -1], [-1, 1]]) {
          const m = grid.get(`${i + a},${j + b}`);
          if (m && clear(n, m)) link(n, m);
        }
      }
    }
    // And out to the pavement, wherever there is nothing in between.
    for (const n of grid.values()) {
      for (const m of near(n.x, n.z, 3.6, (k) => k.edge)) if (clear(n, m)) link(n, m);
    }
  }

  /* ---- A thread to everywhere worth going ---------------------------- */

  const lost = [];
  /* Where there are crossings the way to a door is not straight over the road. */
  const painted = streets.edges.some((e) => e.over);
  const over = (n, m) => painted && [0.25, 0.5, 0.75].some((f) => streets.onRoad(n.x + (m.x - n.x) * f, n.z + (m.z - n.z) * f, -0.3));
  /* A place to go, tied to the web by the nearest points that can be got to. */
  function reach(x, z, more) {
    const n = add(x, z, more);
    let tied = 0;
    for (const m of near(x, z, 9, (k) => k !== n && (k.edge || k.open))) {
      if (clear(n, m) && !over(n, m)) { link(n, m); tied += 1; }
      if (tied > 1) return n;
    }
    if (!tied) {
      for (const m of near(x, z, more.place ? 22 : 14, (k) => k !== n && (k.edge || k.open)).filter((m) => !over(n, m)).slice(0, 6)) {
        if (tie(n, m)) return n;
      }
      lost.push(more);
    }
    return n;
  }
  const gates = homes.map((h) => {
    const g = reach(h.gate.x, h.gate.z, { gate: h.id });
    // Where the gate is kept shut, that is as far as anybody gets.
    const door = h.shut ? g : add(h.door.x, h.door.z, { door: h.id });
    if (!h.shut && !tie(g, door)) lost.push({ door: h.id });
    return { id: h.id, gate: g, door, yaw: h.house.yaw, often: h.often, who: h.who };
  });
  /* What there is to do in a yard, for whoever lives there; out in the street,
     it is a place like any other. Nothing leads on from any of it. */
  const posts = {};
  for (const h of homes) {
    for (const [k, p] of Object.entries((h.who && h.places) || {})) {
      if (p.up) continue; // upstairs
      const { x, z } = p.stand;
      const id = { door: `${h.id}:${k}` };
      const n = inside(h.yard, x, z) ? add(x, z, id) : reach(x, z, id);
      if (!n.links.length && !tie(n, gates.find((g) => g.id === h.id).gate)) lost.push(id);
      posts[`${h.who}.${k}`] = n;
    }
  }
  /* And where they are asked in: one way, from the street, with places to stand at
     the end of it or along it (`from`: which bend of it). */
  for (const [who, { way, places }] of Object.entries(visits)) {
    const bends = way.map(({ x, z }, i) => { const id = { door: `${who}:${i}`, theirs: who, visit: who }; return i ? add(x, z, id) : reach(x, z, id); });
    const on = (n, m) => { if (clear(n, m, 0.2)) link(n, m); else lost.push({ door: `${n.door} to ${m.door}` }); };
    for (let i = 1; i < bends.length; i += 1) on(bends[i - 1], bends[i]);
    for (const [k, p] of Object.entries(places)) {
      const n = add(p.stand.x, p.stand.z, { door: `${who}:${k}`, theirs: who, visit: who });
      if (p.from !== null) on(bends[p.from ?? bends.length - 1], n);
      if (p.beside) on(posts[`${who}.${p.beside}`], n);
      posts[`${who}.${k}`] = n;
    }
  }
  /* A yard that is somebody's in particular is no place for anybody else to
     have come from. */
  for (const h of homes) if (h.who) for (const n of nodes) if (n.gate === undefined && inside(h.yard, n.x, n.z)) n.theirs = h.who;
  /* In under the roof of the bazaar, and round behind the tables there; and in at the gate of the
     ground on Gegia Street. `out` is which point of it is the one outside, and nobody comes from the others. */
  for (const [place, way, out] of [['hall', centre.hall, 2], ['pitch', centre.pitch?.ways, 0]]) {
    (way ?? []).map(([x, z], i) => (i === out ? reach : add)(x, z, i === out ? { place } : { theirs: place }))
      .forEach((n, i, all) => { if (i && !tie(all[i - 1], n)) lost.push({ door: `${place}:${i}` }); });
  }
  const doors = [...centre.shops.map((s) => ({ ...s, shop: true })), ...centre.places.filter((p) => p.id !== 'market')]
    .map((p) => ({ id: p.id, shop: !!p.shop, yaw: p.door.yaw, node: reach(p.door.x, p.door.z, { place: p.id }) }));

  /* ---------------------------------------------------------------- */

  /* What can be got to from what: only the largest web is any use. */
  let best = 0;
  let sizes = [];
  for (const n of nodes) {
    if (n.web !== undefined) continue;
    const stack = [n];
    const web = sizes.length;
    let size = 0;
    n.web = web;
    while (stack.length) {
      const m = stack.pop();
      size += 1;
      for (const l of m.links) if (l.to.web === undefined) { l.to.web = web; stack.push(l.to); }
    }
    sizes.push(size);
    if (size > sizes[best]) best = web;
  }
  for (const n of nodes) n.on = n.web === best;

  /* The shortest way from one point to another, as the points on it, both
     ends included. A* on a heap. */
  let run = 0;
  function way(from, to) {
    if (!from.on || !to.on) return null;
    run += 1;
    const heap = [];
    const push = (n, f) => {
      let i = heap.length;
      heap.push([f, n]);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          const [l, r] = [i * 2 + 1, i * 2 + 2];
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top[1];
    };
    from.run = run; from.g = 0; from.back = null; from.shut = false;
    push(from, 0);
    while (heap.length) {
      const n = pop();
      if (n === to) {
        const out = [];
        for (let k = to; k; k = k.back) out.push(k);
        return out.reverse();
      }
      if (n.shut) continue;
      n.shut = true;
      for (const l of n.links) {
        const m = l.to;
        // Nobody takes a short cut through a stranger's yard, unless that is where they are going, or have been.
        if (m.door !== undefined && m !== to && !(m.visit && (m.visit === to.visit || m.visit === from.visit))) continue;
        const g = n.g + l.cost;
        if (m.run === run && m.g <= g) continue;
        m.run = run; m.g = g; m.back = n; m.shut = false;
        push(m, g + Math.hypot(m.x - to.x, m.z - to.z));
      }
    }
    return null;
  }

  return {
    posts,
    nodes, near, way, clear, reach, gates, doors, lost,
    /* The nearest point someone standing here could set off from. */
    start(x, z) {
      const list = near(x, z, 9, (n) => n.on);
      return list.find((n) => clear({ x, z }, n, 0.26)) ?? list[0] ?? null;
    },
    report: () => ({
      points: nodes.length, links: nodes.reduce((a, n) => a + n.links.length, 0) / 2,
      cut: nodes.filter((n) => !n.on).length, lost: lost.length,
    }),
  };
}
