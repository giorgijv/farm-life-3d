/* ==================================================================
   The wheel, under a thumb
   ==================================================================

   A thumb on glass is no hand on a wheel: it is out by a centimetre, a quarter of
   a second late, and cannot feel where the middle is. So at the wheel with two
   thumbs the car knows what somebody who can drive would do without thinking of it,
   and does that much by itself.

   It runs true. Nothing asked of it, it keeps to the right-hand side of whatever road
     it is on, round the bends as well, and straight on at a crossroads.
   It takes the corner that is meant. The wheel turned over is for the next road on
     that side, and what is turned is as much as gets it round into that one.
   It lifts its foot: for a bend, for a corner, for what is in front of it.
   And it leaves the last word to the thumb: right over is off the road, if there is
     no road there, since that is the only way into somebody's yard.

   Going backwards it keeps to the way it came by, in the same manner.

   This is arithmetic on the middles of roads: it knows neither the picture nor the
   town. `roads` are { samples: [{ x, z }], half, top }, and { mid } if there is only
   room for one on it, and that one goes down the middle; headings are as scene.js has them,
   (sin h, cos h), and a wheel turned to the right is more than nothing.

     const wheel = buildWheel(roads)
     wheel.help({ x, z, heading, speed, steer }, clear) → { steer, top, road, turning } */

const CELL = 8;
const OFF = 2.4; // so far past the edge of it, it is still the road she is on
const HARD = 0.42; // a wheel turned further than this means a corner
const EARLY = 0.08;
const ASKEW = 0.22;
const INSIDE = 1.2;
const WIDE = 0.7; // to turn right it is taken that much out from the near side, before and after
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** What a thumb so far (px) to the side of where it came down is asking for. Fine near the middle. */
export function turned(px, reach = 58) {
  const k = clamp(Math.abs(px) - 5, 0, reach) / reach;
  return Math.sign(px) * k ** 1.35;
}

export function buildWheel(roads, { half: body = 0.8, turn = 1.5 } = {}) {
  const cells = new Map();
  const list = roads.filter((r) => r.samples.length > 1).map((r, id) => {
    const pts = r.samples;
    const far = [0];
    for (let i = 1; i < pts.length; i += 1) far.push(far[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const road = { id: r.id ?? id, half: r.half, pts, far, long: far[far.length - 1], top: r.top ?? Infinity, mid: !!r.mid };
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [p, q] = [pts[i], pts[i + 1]];
      if (far[i + 1] - far[i] < 1e-6) continue;
      for (let a = Math.floor(Math.min(p.x, q.x) / CELL); a <= Math.floor(Math.max(p.x, q.x) / CELL); a += 1) {
        for (let b = Math.floor(Math.min(p.z, q.z) / CELL); b <= Math.floor(Math.max(p.z, q.z) / CELL); b += 1) {
          const k = `${a},${b}`;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push({ road, i });
        }
      }
    }
    return road;
  });

  /** Where on a road, s along it, that is, and which way it goes there. */
  function at(road, s) {
    const { pts, far } = road;
    let [a, b] = [0, pts.length - 1];
    while (b - a > 1) { const m = (a + b) >> 1; if (far[m] <= s) a = m; else b = m; }
    const l = far[b] - far[a] || 1;
    const f = clamp((s - far[a]) / l, 0, 1);
    return { x: pts[a].x + (pts[b].x - pts[a].x) * f, z: pts[a].z + (pts[b].z - pts[a].z) * f, dx: (pts[b].x - pts[a].x) / l, dz: (pts[b].z - pts[a].z) / l };
  }

  /** The nearest place on every road within reach, once for each of them. */
  function near(x, z, reach) {
    const best = new Map();
    for (let a = Math.floor((x - reach) / CELL); a <= Math.floor((x + reach) / CELL); a += 1) {
      for (let b = Math.floor((z - reach) / CELL); b <= Math.floor((z + reach) / CELL); b += 1) {
        for (const { road, i } of cells.get(`${a},${b}`) ?? []) {
          const [p, q] = [road.pts[i], road.pts[i + 1]];
          const [dx, dz] = [q.x - p.x, q.z - p.z];
          const l = road.far[i + 1] - road.far[i];
          const f = clamp(((x - p.x) * dx + (z - p.z) * dz) / (l * l), 0, 1);
          const d = Math.hypot(x - p.x - dx * f, z - p.z - dz * f);
          if (d < reach && d < (best.get(road)?.d ?? Infinity)) best.set(road, { road, d, s: road.far[i] + l * f });
        }
      }
    }
    return [...best.values()];
  }

  /** From s along a road, `far` on the way she is going, and on into whichever goes
      on from the end of it. */
  function onward(road, s, way, far, hops = 3) {
    const to = s + far * way;
    if (to >= 0 && to <= road.long) { const p = at(road, to); return { ...p, dx: p.dx * way, dz: p.dz * way, road }; }
    const end = at(road, way > 0 ? road.long : 0);
    const [dx, dz] = [end.dx * way, end.dz * way];
    const left = far - (way > 0 ? road.long - s : s);
    let next = null;
    if (hops) {
      for (const n of near(end.x, end.z, 1.5)) {
        if (n.road === road) continue;
        const p = at(n.road, n.s);
        for (const w of [1, -1]) {
          if ((w > 0 ? n.road.long - n.s : n.s) < 0.5) continue; // there is none of it that way
          const c = (p.dx * dx + p.dz * dz) * w;
          if (c > 0.72 && c > (next?.c ?? 0)) next = { ...n, w, c };
        }
      }
    }
    if (next) return onward(next.road, next.s, next.w, left, hops - 1);
    return { x: end.x + dx * left, z: end.z + dz * left, dx, dz, road, ends: true, past: left };
  }

  /* The middle of her own side of a road; and of one there is only room for one on,
     hardly over at all. */
  const side = (road) => (road.mid ? 0 : road.half < 2 ? Math.min(0.25, Math.max(0, road.half - body - 0.25)) : road.half * 0.5);
  const over = (p, by) => ({ x: p.x - p.dz * by, z: p.z + p.dx * by });

  let was = null; // the road she was on, which it takes something to be off
  let corner = null; // the one she is turning into
  let spent = false; // she is round it, and the thumb has not come back yet
  let bent = false; // nor from a bend of the road she is on

  function onWhich(x, z, heading) {
    const [hx, hz] = [Math.sin(heading), Math.cos(heading)];
    let best = null;
    for (const n of near(x, z, 8)) {
      if (n.d > n.road.half + OFF) continue;
      const p = at(n.road, n.s);
      const c = p.dx * hx + p.dz * hz;
      const off = Math.acos(clamp(Math.abs(c), 0, 1));
      if (off > 0.95) continue;
      const score = n.d / n.road.half + off * 2 - (n.road === was ? 0.25 : 0);
      if (!best || score < best.score) best = { ...n, way: c < 0 ? -1 : 1, off, score, p };
    }
    return best;
  }

  /* What there is to turn into on that side, from where she is or will be in as
     long as it takes to slow for it. The nearest that is a real turn. */
  function cornerTo(x, z, heading, speed, sign, on) {
    const reach = 5.5 + speed * 0.55;
    const least = Math.abs(speed) < 1 ? 0.12 : 0.45; // stood waiting, she may be half round already
    const [hx, hz] = [Math.sin(heading), Math.cos(heading)];
    let best = null;
    for (const n of near(x + hx * reach * 0.5, z + hz * reach * 0.5, reach * 0.5 + 3)) {
      // Where it comes nearest to the line she is on.
      const p = at(n.road, n.s);
      const [ox, oz] = [p.x - x, p.z - z];
      const ahead = ox * hx + oz * hz;
      if (ahead < -1.5 || ahead > reach) continue;
      for (const w of [1, -1]) {
        if ((w > 0 ? n.road.long - n.s : n.s) < 3) continue;
        const q = onward(n.road, n.s, w, 4);
        const by = -wrap(Math.atan2(q.x - p.x, q.z - p.z) - heading); // to the right of her is more
        if (by * sign < least || by * sign > 2.5) continue;
        if (n.road === on?.road && on.way === w) continue; // that is only the bend she is in
        const score = Math.abs(ahead - 2) + Math.abs(Math.abs(by) - 1.5);
        if (!best || score < best.score) best = { road: n.road, s: n.s, way: w, score, sign };
      }
    }
    return best;
  }

  /* Round it as somebody who can drive goes: straight on until it is time, and then
     in one arc, of a size that has it come out in the middle of its own side. So it
     is over neither the near corner nor the far edge, whenever it was asked for. */
  function round(car, to) {
    const n = near(car.x, car.z, 16).find((k) => k.road === to.road);
    if (!n) return null;
    const s = to.way > 0 ? Math.max(n.s, to.s) : Math.min(n.s, to.s);
    const e = over(onward(to.road, s, to.way, 1.5), side(to.road) - (to.sign > 0 ? WIDE : 0));
    const q = onward(to.road, s, to.way, 4.5);
    const [hx, hz] = [Math.sin(car.heading), Math.cos(car.heading)];
    const left = -wrap(Math.atan2(q.dx, q.dz) - car.heading) * to.sign; // of the turn, still to be made
    if (left < 0.12) return null;
    // How far on it is to where the line she is on meets the one she wants.
    const cross = hx * q.dz - hz * q.dx;
    const far = Math.abs(cross) < 0.05 ? 0 : ((e.x - car.x) * q.dz - (e.z - car.z) * q.dx) / cross;
    const lean = Math.tan(Math.min(left, 2.6) / 2);
    const slow = to.sign > 0 ? 3.4 : 4.4; // the near corner is the sharper
    // Where the smallest arc there is at that speed begins; and still going faster, a little before it.
    const begin = (slow / turn) * lean;
    const now = to.now || far <= begin + car.speed * 0.03 + Math.max(0, car.speed - slow) * EARLY;
    to.now = now;
    return { now, steer: to.sign * (far <= 0.05 ? 1 : clamp(begin / far, 0.2, 1)), top: now ? (far < begin * 0.6 ? 3 : slow) : Math.sqrt(slow * slow + 2 * 8 * Math.max(0, far - begin)) };
  }

  const towards = (car, p) => wrap(Math.atan2(p.x - car.x, p.z - car.z) - car.heading);

  /* Stopped at the end of a road, for as long as nobody has said which way. */
  function before(road, s, way, x, z) {
    const last = onward(road, s, way, 14);
    if (!last.ends) return Infinity;
    const to = (last.x - x) * last.dx + (last.z - z) * last.dz - last.past; // how far it is to there
    return Math.sqrt(2 * 7 * Math.max(0, to - 0.6));
  }

  /** Backwards. */
  function back({ x, z, heading, steer, over: past }) {
    corner = null;
    const on = onWhich(x, z, heading);
    const asked = Math.abs(steer);
    if (!on) return { steer, top: Infinity, road: null, turning: false };
    was = on.road;
    const p = onward(on.road, on.s, -on.way, 2.8);
    const goal = over(p, -side(p.road)); // the same side of it as she is on, which looking that way is the other
    const run = clamp(wrap(Math.atan2(goal.x - x, goal.z - z) - heading - Math.PI) * 2, -0.9, 0.9);
    const keep = Math.max(0, 1 - asked / HARD);
    const end = asked < HARD && !past ? before(on.road, on.s, -on.way, x, z) : Infinity;
    return { steer: steer * (1 - keep) + run * keep, top: asked < HARD ? Math.min(on.road.top, end) : Infinity, road: on.road, turning: false, ends: end < 1 };
  }

  /** `clear(p)`: is there nothing in the way between here and there? */
  function help(car, clear = () => true) {
    const { x, z, heading, speed, steer } = car;
    const hard = Math.abs(steer) > HARD;
    let on = onWhich(x, z, heading);

    /* A corner that has been asked for is gone round, for as long as it is being
       asked for and until she is in it. */
    const sign = Math.sign(steer);
    if (corner && (!hard || corner.sign !== sign || on?.road === corner.road && on.way === corner.way && on.off < 0.3)) { spent = hard && corner.sign === sign; corner = null; }
    if (!hard) spent = bent = false;
    if (hard && !corner && (!spent || Math.abs(speed) < 1)) { // stood waiting with the wheel over, it is asked again
      corner = cornerTo(x, z, heading, speed, sign, on);
      if (corner) spent = bent = false;
    }
    const bend = corner && round(car, corner);
    if (!bend) {
      if (corner) { // round it already: then that is the one she is on
        spent ||= !!corner.now;
        const n = near(x, z, 8).find((k) => k.road === corner.road);
        if (n) { const p = at(n.road, n.s); on = { ...n, p, way: corner.way, off: Math.acos(clamp((p.dx * Math.sin(heading) + p.dz * Math.cos(heading)) * corner.way, -1, 1)) }; }
      }
      corner = null;
    }
    else if (bend.now || !on) { was = corner.road; return { steer: bend.steer, top: bend.top, road: corner.road, turning: true }; }
    if (!on) { was = null; return { steer, top: hard ? 4.6 : Infinity, road: null, turning: false }; }
    was = on.road;

    // Not along it yet, as after a corner: that first, by a nearer mark and at no great speed.
    const askew = on.off > ASKEW;
    const look = on.road.mid ? 2.1 : askew ? 3 : on.road.half < 2 ? clamp(1.6 + speed * 0.25, 2.4, 3.2) : clamp(2.6 + speed * 0.5, 3, 8.5); // a lane has no room to cut across a bend in
    const p = onward(on.road, on.s, on.way, look);
    /* On the inside of a bend there is less room than there looks. */
    const into = -wrap(Math.atan2(p.dx, p.dz) - Math.atan2(on.p.dx * on.way, on.p.dz * on.way));
    const own = Math.max(0, side(p.road) - (bend && corner.sign > 0 ? WIDE : 0) - clamp(into * INSIDE, 0, 1));
    // Round what is stood at the side of it, if there is room to.
    let goal = over(p, own);
    for (const by of [own, own * 0.4, -own * 0.3, -own]) { const g = over(p, by); if (clear(g)) { goal = g; break; } }
    const run = clamp(-towards(car, goal) * 2.2, -0.9, 0.9);

    /* How near she is to leaving it, on the side she is being turned to. */
    const across = (x - at(on.road, on.s).x) * -on.p.dz * on.way + (z - at(on.road, on.s).z) * on.p.dx * on.way;
    const out = -Math.sin(wrap(heading - Math.atan2(on.p.dx * on.way, on.p.dz * on.way))) * speed;
    const edge = clamp((Math.abs(across + out * 0.45) - (on.road.half - body - 0.35)) / 0.5, 0, 1) * (Math.sign(across + out * 0.45) === sign || !sign ? 1 : 0);
    /* It has been heard, and is waiting for the corner. Where there is none, but the
       road itself goes that way, that was what was meant, and not off the edge of it. */
    const far = onward(on.road, on.s, on.way, 7);
    const curve = -wrap(Math.atan2(far.dx, far.dz) - Math.atan2(on.p.dx * on.way, on.p.dz * on.way)) * sign;
    if (hard && !bend && !spent && curve > 0.25) bent = true;
    // And turned a little along with a bend, that is the same wish twice over.
    const asked = bend || spent || bent ? 0 : Math.abs(steer) * (hard || curve < 0.12 ? 1 : 0.15);
    const keep = asked > 0.9 ? 0 : Math.max(1 - asked / HARD, edge * 0.9);
    const mixed = asked < 0.02 ? run : sign * asked * (1 - Math.min(1, Math.max(0, keep) * 0.75)) + run * Math.max(0, keep);

    /* As fast as the next of it can be gone round. */
    let top = on.road.top;
    let then = { dx: on.p.dx * on.way, dz: on.p.dz * on.way };
    for (const f of [3, 6, 9, 12]) {
      const q = onward(on.road, on.s, on.way, f);
      const bend = Math.acos(clamp(then.dx * q.dx + then.dz * q.dz, -1, 1));
      if (bend > 0.12) top = Math.min(top, Math.max(4.2, Math.sqrt(((3 / bend) * turn * 0.72) ** 2 + 2 * 9 * Math.max(0, f - 5))));
      then = q;
    }
    if (askew) top = Math.min(top, 4.6);
    if (bend) top = Math.min(top, bend.top); else if (hard && !spent) top = Math.min(top, 5.5);
    const end = !bend && asked < 0.9 && !car.over ? before(on.road, on.s, on.way, x, z) : Infinity; // `over`: she means to go on over it
    top = Math.min(top, end);
    return { steer: clamp(mixed, -1, 1), top, road: on.road, turning: false, ends: end < 1 };
  }
  return { help, back, onWhich, roads: list, forget: () => { was = corner = null; } };
}
