/* ways.js — how to get from one place to another without walking into anything.
 *
 * The yard at number 7 is behind a house, the farm is behind a garage, and the
 * way into it is under the grapes. A straight line from anywhere to anywhere is
 * a wall. So whoever goes somewhere there of their own accord, she to a job, the
 * dog after a wolf, goes by a way that is looked for first.
 *
 * It is looked for on a grid (A*), and then pulled tight, so that it is walked
 * in straight pieces from corner to corner as somebody would who lives there.
 * And not along the wall, where there is room to walk beside it. Nothing here
 * knows what is in the way: `blocked(x, z, room)` is asked, whether anything is
 * nearer than somebody needs, and `room` more than that.
 */

/** How far off what is in the way one would rather go, and what it is worth: so
    much longer a way. */
const ROOM = 0.2;
const TIGHT = 1.7;
const POCKET = 9; // as many places as are no room to be in

/** `area` is { minX, maxX, minZ, maxZ }. What `blocked` says is remembered, so it
    is for what does not move; `also` in find() is for what does. */
export function buildWays({ area, blocked, cell = 0.2 }) {
  const nx = Math.round((area.maxX - area.minX) / cell);
  const nz = Math.round((area.maxZ - area.minZ) / cell);
  const known = new Int8Array(nx * nz); // 0 not asked, 2 free, 1 only just, -1 not
  const X = (i) => area.minX + (i % nx + 0.5) * cell;
  const Z = (i) => area.minZ + (Math.floor(i / nx) + 0.5) * cell;
  const at = (x, z) => {
    const [i, k] = [Math.floor((x - area.minX) / cell), Math.floor((z - area.minZ) / cell)];
    return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i;
  };
  const free = (i) => {
    if (!known[i]) known[i] = blocked(X(i), Z(i), 0) ? -1 : blocked(X(i), Z(i), ROOM) ? 1 : 2;
    return known[i] > 0;
  };

  /* Used again for every search, and only what a search touched is put back. */
  const cost = new Float32Array(nx * nz).fill(Infinity);
  const from = new Int32Array(nx * nz).fill(-1);
  let touched = [];

  /** The nearest free cell to a place, within `reach`, or -1. */
  function nearest(x, z, open, reach) {
    let best = -1; let least = Infinity;
    const r = Math.ceil(reach / cell);
    const [ci, ck] = [Math.floor((x - area.minX) / cell), Math.floor((z - area.minZ) / cell)];
    for (let ring = 0; ring <= r; ring += 1) {
      // One ring further than the first that has one, whose corners are further off.
      if (best >= 0 && (ring - 1) * cell > least) break;
      for (let a = -ring; a <= ring; a += 1) for (let b = -ring; b <= ring; b += 1) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== ring) continue;
        const [i, k] = [ci + a, ck + b];
        if (i < 0 || k < 0 || i >= nx || k >= nz) continue;
        const n = k * nx + i; const d = Math.hypot(X(n) - x, Z(n) - z);
        if (d < least && open(n)) { best = n; least = d; }
      }
    }
    return best;
  }

  /** Is it clear all along a straight line? In a cell with room round it that is
      known; in any other it is asked of the place itself, for a cell is as much
      as a hand from the middle of it to the corner. With `room`, it is to be as
      clear as that all the way. */
  function clear(a, b, also, room) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(d / 0.1));
    for (let i = 1; i < n; i += 1) {
      const [x, z] = [a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n];
      const c = at(x, z);
      if (c < 0 || also?.(x, z)) return false;
      free(c);
      if (known[c] < 2 && (room || blocked(x, z, 0))) return false;
    }
    return true;
  }

  const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

  /** The corners of the way from `a` to `b`, `b` the last of them. If there is no
      standing at `b`, as near to it as there is; if there is no getting there,
      as near as there is of that. Null where there is no way at all.

      `b` can be a question too, asked of every place in turn, nearest first: is this
      one? Then it is to the first that is, or null. `shut` is for itself. */
  function find(a, b, also = null, shut = null) {
    const asked = typeof b === 'function';
    const open = also ? (i) => free(i) && !also(X(i), Z(i)) : free;
    const start = shut ? nearest(a.x, a.z, (i) => open(i) && !shut.has(i) && clear(a, { x: X(i), z: Z(i) }, null, false), 1) : nearest(a.x, a.z, open, 1.6);
    if (start < 0) return null;
    const there = asked ? -1 : at(b.x, b.z);
    const exact = there >= 0 && open(there);
    let goal = asked || exact ? there : nearest(b.x, b.z, open, 2.4);
    if (goal < 0 && !asked) return null;
    const [gx, gz] = asked ? [0, 0] : [X(goal), Z(goal)];
    const guess = asked ? () => 0 : (i) => { const [dx, dz] = [Math.abs(X(i) - gx), Math.abs(Z(i) - gz)]; return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz); };
    for (const i of touched) { cost[i] = Infinity; from[i] = -1; }
    touched = [start];
    cost[start] = 0;
    const heap = [[guess(start), start]];
    let near = start; let nearBy = guess(start); let got = start === goal;
    while (heap.length && !got) {
      const [f, i] = take(heap);
      if (f > cost[i] + guess(i) + 1e-4) continue; // a longer way to somewhere since reached
      if (asked && b(X(i), Z(i))) goal = i;
      if (i === goal) { got = true; break; }
      const [ci, ck] = [i % nx, Math.floor(i / nx)];
      for (const [di, dk, l] of STEPS) {
        const [ni, nk] = [ci + di, ck + dk];
        if (ni < 0 || nk < 0 || ni >= nx || nk >= nz) continue;
        const n = nk * nx + ni;
        if (!open(n)) continue;
        const c = cost[i] + l * cell * (known[n] < 2 ? TIGHT : 1);
        if (c >= cost[n] - 1e-4) continue; // what is kept is only so exact, and a way no better must not be looked into again
        // Not between two things that touch at the corner.
        if (di && dk && (!open(ck * nx + ni) || !open(nk * nx + ci))) continue;
        if (cost[n] === Infinity) touched.push(n);
        cost[n] = c; from[n] = i;
        const g = guess(n);
        if (g < nearBy) { near = n; nearBy = g; }
        put(heap, [c + g, n]);
      }
    }
    /* Between a car that has stopped and a lamp there is a place free as wide as a
       hand, and none next to it. Whoever is stood there gets out the way they got in:
       so from the next that is free, and is not behind something. */
    if (!got && touched.length < POCKET) {
      const on = find(a, b, also, new Set([...(shut ?? []), ...touched]));
      if (on || asked) return on;
      return [{ x: X(near), z: Z(near) }];
    }
    if (asked && !got) return null;
    const end = got ? goal : near;
    const cells = [];
    for (let i = end; i >= 0; i = from[i]) cells.push({ x: X(i), z: Z(i) });
    cells.reverse();
    if (got && exact) cells[cells.length - 1] = { x: b.x, z: b.z };
    /* Pulled tight: from where one is to the furthest of them that can be walked
       to with room to spare, or if there is none to the furthest at all. */
    const way = []; let here = { x: a.x, z: a.z }; let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !clear(here, cells[j], also, true)) j -= 1;
      if (j === i) {
        // Through a narrow place, and no further than to where it is wide again.
        while (j + 1 < cells.length && known[at(cells[j + 1].x, cells[j + 1].z)] < 2 && clear(here, cells[j + 1], also, false)) j += 1;
      }
      way.push(cells[j]); here = cells[j]; i = j + 1;
    }
    return way;
  }

  return { find, free: (x, z) => { const i = at(x, z); return i >= 0 && free(i); }, cells: nx * nz };
}

/* A heap of [how far, what], the least of them on top. */
function put(heap, item) {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up][0] <= heap[i][0]) return;
    [heap[up], heap[i]] = [heap[i], heap[up]]; i = up;
  }
}
function take(heap) {
  const top = heap[0]; const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    for (let i = 0; ;) {
      const [l, r] = [2 * i + 1, 2 * i + 2]; let least = i;
      if (l < heap.length && heap[l][0] < heap[least][0]) least = l;
      if (r < heap.length && heap[r][0] < heap[least][0]) least = r;
      if (least === i) break;
      [heap[least], heap[i]] = [heap[i], heap[least]]; i = least;
    }
  }
  return top;
}

/** How long a way is, from where it starts. */
export const lengthOf = (a, way) => way.reduce(([l, p], q) => [l + Math.hypot(q.x - p.x, q.z - p.z), q], [0, a])[0];
