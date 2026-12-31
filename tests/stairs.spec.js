/* Stairs are gone up and down as people do it, a foot to a tread. On an empty page first, where
   the farmer is moved by legs.js as the game does it, up and down a stair like the one at number 7;
   and then on those that there are. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block', viewport: { width: 320, height: 480 } });

async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
  await page.evaluate(async () => {
    const { asTheyAre, buildFigure, fetchBodies } = await import('/bodies.js'); const { DOWNSTAIRS, UPSTAIRS, buildLegs, flight } = await import('/legs.js');
    const stock = await fetchBodies({ size: 256 });
    window.stock = stock;
    /* `n` rises of `run`, from `top` down along z, and somebody on their way `up` it or down at
       `pace`, or as fast as one goes there; they stop as they come to `until`. A row to each picture. */
    window.climb = ({ who = 'female', up = true, pace = 4.2, fps = 60, top = 1.65, n = 10, run = 0.26, until = null, wait = 1 }) => {
      const f = flight(top, n, run); const fig = buildFigure(stock, asTheyAre(who, {}), { beat: 1 }); const legs = buildLegs(); const dt = 1 / fps; const rows = [];
      const at = { x: 0, z: up ? f.end + 2.6 : -2.6 }; const to = up ? Math.PI : 0; let facing = to; let stood = 0;
      for (let i = 0; i < 40 * fps && stood < wait; i += 1) {
        const from = at.z; const there = until !== null ? (up ? from < until : from > until) : up ? from < -1.8 : from > f.end + 1.8;
        const on = up ? from > -0.2 && from < f.end + 0.6 : from > -0.8 && from < f.end + 0.1;
        if (there) { at.z += (up ? -1 : 1) * legs.ease(dt); stood += dt; } else { const st = legs.steer(facing, to, on ? Math.min(pace, up ? UPSTAIRS : DOWNSTAIRS) : pace, dt); facing = st.facing; at.x += st.x; at.z += st.z; }
        const gone = Math.abs(at.z - from); legs.seen(dt); const base = f.up(at.z);
        fig.play(dt, { speed: gone / dt, gone, at: { x: at.x, z: at.z, yaw: facing, stair: at.z > -0.9 && at.z < f.end + 0.9 ? { s: at.z, x: 0, z: 1, f } : null }, ahead: legs.ahead(), goal: legs.goal(), bank: legs.lean(), push: legs.push(), arms: legs.arms(), far: 3 });
        const c = Math.cos(facing); const place = (name) => { const p = fig.joint(name); return [at.x + c * p[0] + Math.sin(facing) * p[2], base + p[1], at.z - Math.sin(facing) * p[0] + c * p[2]]; };
        rows.push({ t: i * dt, z: at.z, v: gone / dt, base, hips: place('hips'), head: place('head'), feet: fig.b.feet.state().map((q, k) => ({ is: q.is, z: q.z, ankle: place(k ? 'footR' : 'footL') })) });
      }
      const step = (z) => Math.min(n, Math.max(0, Math.ceil(z / run))); const high = (z) => top - (top / n) * step(z);
      /* What there is to be asked of it: on which treads each foot was put down, how high its ankle was over
         them; how near the ankle of one in the air came to what was under it; and how the head went. */
      const o = { put: [], over: [9, -9], clear: 9, jolt: 0, sinks: 9, rises: -9, took: rows.filter((r) => r.z > 0 && r.z < f.end).length * dt, still: rows.at(-1), n: rows.length };
      for (let i = 1; i < rows.length; i += 1) for (const s of [0, 1]) {
        const [a, b] = [rows[i - 1].feet[s], rows[i].feet[s]];
        if (b.is === 'down') { if (a.is !== 'down' || i === 1) o.put.push(step(b.z)); if (a.is === 'down' && rows[i].z > 0.3 && rows[i].z < f.end - 0.3) { const k = b.ankle[1] - high(b.z); o.over = [Math.min(o.over[0], k), Math.max(o.over[1], k)]; } } else o.clear = Math.min(o.clear, b.ankle[1] - high(b.ankle[2]));
      }
      const pace3 = (i, j) => rows[i][j].map((q, k) => (q - rows[i - 1][j][k]) / dt); for (let i = Math.round(0.8 * fps); i < rows.length; i += 1) { const [p, q] = [pace3(i - 1, 'head'), pace3(i, 'head')]; const d = Math.hypot(...p.map((v, k) => v - q[k])); if (d > o.jolt) { o.jolt = d; o.where = rows[i].z; } }
      for (const r of rows.slice(fps)) { o.sinks = Math.min(o.sinks, r.hips[1] - r.base); o.rises = Math.max(o.rises, r.hips[1] - r.base); }
      return o;
    };
  });
}
const once = (list) => list.filter((q, i) => q !== list[i - 1]); // each tread once, and in which order
const WAYS = [{}, { up: false }].flatMap((a) => [a, { ...a, pace: 1.8 }, { ...a, pace: 0.7 }, { ...a, who: 'male' }]);
const SHORT = [{ top: 0.6, n: 5, run: 0.38 }, { top: 0.5, n: 2, run: 0.6 }, { top: 0.373, n: 2, run: 0.3 }, { top: 0.187, n: 1, run: 0.27 }].flatMap((a) => [a, { ...a, up: false }]); // the City Hall's, the police's, and those down to the cellar: two outside, and one over the sill

test('up it is two at a time, and one for whoever takes their time; down it is one, and none is left out', async ({ page }) => {
  await bare(page);
  for (const fps of [120, 60, 30, 10]) {
    const [up, slow, down] = await page.evaluate((k) => [{}, { pace: 0.7 }, { up: false }].map((a) => window.climb({ ...a, fps: k }).put), fps);
    expect(once(up), `${fps} pictures a second`).toEqual([10, 8, 6, 4, 2, 0]); expect(once(slow), `${fps}`).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]); expect(once(down), `${fps}`).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  }
});

test('what stands is on a tread and not over it, and what is in the air goes over the edges and not through them', async ({ page }) => {
  await bare(page);
  for (const a of [...WAYS, ...SHORT]) {
    const o = await page.evaluate((q) => window.climb(q), a); const what = JSON.stringify(a);
    // An ankle is seven centimetres over what it stands on, or nine and a half if he has boots on; and higher as the heel comes up.
    if (o.over[0] < 9) { expect(o.over[0], what).toBeGreaterThan(a.who ? 0.09 : 0.06); expect(o.over[1], what).toBeLessThan(0.32); } expect(o.clear, what).toBeGreaterThan(0);
  }
});

test('nothing of it jerks: not on to the first tread, nor off the last', async ({ page }) => {
  await bare(page);
  for (const a of [...WAYS, ...SHORT]) {
    const o = await page.evaluate((q) => window.climb(q), a); const what = JSON.stringify(a);
    expect(o.jolt, `${what} at ${o.where}`).toBeLessThan(0.95); expect(o.sinks, what).toBeGreaterThan(0.68); expect(o.rises, what).toBeLessThan(0.98);
  }
});

test('whoever stops half way stands there, with both feet on something', async ({ page }) => {
  await bare(page);
  for (const up of [true, false]) {
    const { still, base } = await page.evaluate((q) => { const o = window.climb({ up: q, until: 1.2, wait: 2 }); return { still: o.still, base: o.still.base }; }, up);
    for (const f of still.feet) { expect(f.is).toBe('down'); const tread = Math.ceil(f.z / 0.26); expect(f.ankle[1] - (1.65 - 0.165 * tread)).toBeGreaterThan(0.06); expect(f.ankle[1] - (1.65 - 0.165 * tread)).toBeLessThan(0.08); expect(Math.abs(f.z - still.z)).toBeLessThan(0.3); }
    expect(still.v).toBe(0); expect(still.hips[1] - base).toBeGreaterThan(0.75);
  }
});

test('one may turn round half way, and go along a wide one or aslant', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { asTheyAre, buildFigure } = await import('/bodies.js'); const { buildLegs, flight } = await import('/legs.js');
    /* A piece of the way at a time: until when, and which way. How high the ankles are over the tread that each foot is on, how far
       the hips come down, and the greatest jerk of the head. */
    const walk = (plan, [top, n, run], z, pace = 1.6) => {
      const f = flight(top, n, run); const fig = buildFigure(window.stock, asTheyAre('female', {}), { beat: 1 }); const legs = buildLegs(); const dt = 1 / 60; const at = { x: 0, z }; let facing = plan[0][1]; const off = [0, 0]; const o = { over: [9, -9], none: 0, sinks: 9, jolt: 0 }; let was = null; let v = null; let t = 0;
      for (const [until, to] of plan) for (; t < until; t += dt) {
        const from = { ...at }; const st = legs.steer(facing, to, pace, dt); facing = st.facing; at.x += st.x; at.z += st.z; const gone = Math.hypot(at.x - from.x, at.z - from.z); legs.seen(dt);
        fig.play(dt, { speed: gone / dt, gone, at: { x: at.x, z: at.z, yaw: facing, stair: at.z > -0.9 && at.z < f.end + 0.9 ? { s: at.z, x: 0, z: 1, f } : null }, ahead: legs.ahead(), goal: legs.goal(), bank: legs.lean(), push: legs.push(), arms: legs.arms(), far: 3 });
        const [c, s] = [Math.cos(facing), Math.sin(facing)]; const base = f.up(at.z); const place = (q) => { const p = fig.joint(q); return [at.x + c * p[0] + s * p[2], base + p[1], at.z - s * p[0] + c * p[2]]; };
        fig.b.feet.state().forEach((q, k) => { if (q.is !== 'down' || at.z < -0.85 || at.z > f.end + 0.85) return; const e = place(k ? 'footR' : 'footL')[1] - q.y; const on = [-0.06, 0.06].map((d) => top - (top / n) * Math.min(n, Math.max(0, Math.ceil((q.z + d) / run)))); if (!on.some((y) => Math.abs(y - q.y) < 0.01)) o.none = Math.max(o.none, off[k] += dt); else off[k] = 0; o.over = [Math.min(o.over[0], e), Math.max(o.over[1], e)]; });
        const h = place('head'); if (was && t > 0.5) { const w = h.map((q, k) => (q - was[k]) / dt); if (v) o.jolt = Math.max(o.jolt, Math.hypot(...w.map((q, k) => q - v[k]))); v = w; } was = h; o.sinks = Math.min(o.sinks, place('hips')[1] - base);
      }
      return o;
    };
    const U = Math.PI; const [house, hall] = [[1.89, 10, 0.26], [0.54, 5, 0.38]]; const o = { 'up, and down again': walk([[1.4, U], [3, 0]], house, 2.4), 'down, and up again': walk([[1.4, 0], [3, U]], house, 0.1, 1.15), 'along one': walk([[2, U / 2]], hall, 0.6) };
    for (const a of [15, 30, 45, 60, 75]) { o[`up, ${a} degrees off`] = walk([[2, U + (a * U) / 180]], hall, 1.6); o[`down, ${a} degrees off`] = walk([[2, (a * U) / 180]], hall, 0, 1.15); } return o;
  });
  for (const [what, o] of Object.entries(got)) { expect(o.none, `${what}: for so long a foot is on nothing`).toBeLessThan(0.12); expect(o.over[0], what).toBeGreaterThan(0.06); expect(o.over[1], what).toBeLessThan(0.3); expect(o.sinks, what).toBeGreaterThan(0.62); expect(o.jolt, what).toBeLessThan(0.95); }
});

/* And in the game: the treads she uses are those that are drawn. */
const SAVE_KEY = 'farmLife3dSave_v1';
async function game(page) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript((k) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }); if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, muted: true, onboarded: true, farmer: 'female', hurricanesSeen: 9, farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now() })); }, SAVE_KEY);
  await page.goto('/?graphics=medium'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async () => {
    for (const k of ['drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; // it is numbers that are asked for, and not to be painted
    const s = window.Farm3DScene; await s.solidsReady(); s.khoniTrafficOut(true); s.khoniFolkOut(true); for (let i = 0; i < 400 && !s.onFoot().feet; i += 1) await new Promise((r) => setTimeout(r, 100));
    /* From (x, z) to (tx, tz), a thirtieth of a second at a time. Each foot that is put down: how high she has it, and how high what is drawn there is. */
    window.over = ([x, z], [tx, tz], put, top, low = 0) => { // `low`: what those treads begin from
      const yaw = Math.atan2(tx - x, tz - z); if (put(x, z, yaw) === false) return null; s.pushOn(0, 0, 1.5, 0.05, true); const long = Math.hypot(tx - x, tz - z); const o = { feet: [], fast: 0, highs: [] }; let was = [null, null]; let before = s.farmerAt();
      for (let i = 0; i < 400; i += 1) {
        const a = s.farmerAt(); if (Math.hypot(tx - a.x, tz - a.z) < 0.15 || Math.hypot(a.x - x, a.z - z) > long) break;
        const k = s.cameraYaw(); const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)]; s.pushOn(dx * Math.cos(k) - dz * Math.sin(k), dx * Math.sin(k) + dz * Math.cos(k), 1 / 30, 1 / 30, true);
        const b = s.farmerAt(); const up = s.house().up; const ground = s.farmerFeet() - up; if (up > top * 0.3 && up < top * 0.9) o.fast = Math.max(o.fast, Math.hypot(b.x - before.x, b.z - before.z) * 30); before = b; o.highs.push(up);
        s.onFoot().feet.forEach((f, j) => { const at = f.is === 'down' ? `${f.x.toFixed(2)},${f.z.toFixed(2)}` : null; if (at && at !== was[j]) o.feet.push([f.y - low, s.drawnAt(f.x, f.z, ground + up + 0.7) - ground]); was[j] = at; });
      }
      o.end = s.farmerAt(); o.left = Math.hypot(tx - o.end.x, tz - o.end.z); return o;
    };
  });
}
/** What is so of any of them, gone up or down: up it is at least every second tread, and down it is each; but one of two or three is over in a step. */
function right(o, what, rises, { up }) {
  expect(o, what).not.toBeNull(); expect(o.left, what).toBeLessThan(0.4); const treads = new Set(o.feet.map(([y]) => y.toFixed(2))); expect(treads.size, `${what}: ${[...treads]}`).toBeGreaterThanOrEqual(rises < 4 ? 1 : up ? Math.ceil(rises / 2) + 1 : rises);
  o.feet.forEach(([y, drawn], i) => expect(Math.abs(y - drawn), `${what}: put at ${y.toFixed(3)}, and what is there is at ${drawn}`).toBeLessThan(y < 0.01 ? 0.07 : 0.02)); // the grass at the foot of it is not as high as the street
  o.highs.slice(1).forEach((h, i) => expect((h - o.highs[i]) * (up ? 1 : -1), what).toBeGreaterThan(-0.001)); // and never the other way
  if (rises > 5) expect(o.fast, what).toBeLessThan(1.75); // up five wide ones one may well come running
}
for (const k of ['front', 'back']) test(`up and down the stair ${k === 'front' ? 'before' : 'behind'} number 7; and before the door she stands on what lies there`, async ({ page }) => {
  await game(page);
  const got = await page.evaluate(async (which) => {
    const s = window.Farm3DScene; const { HOUSE, STAIR_END, STAIR_OUT, doorSteps, houseToTown } = await import('/plot.js'); const { front } = HOUSE.stairs; const v = HOUSE.side.k - 0.47; const door = houseToTown(...doorSteps(which).out);
    const [foot, top] = which === 'front' ? [houseToTown(front.u, HOUSE.side.f + STAIR_OUT + 1.4), houseToTown(front.u, HOUSE.side.f + 0.75)] : [houseToTown(STAIR_END - 1.2, v), houseToTown(3.1, v)];
    const o = { up: window.over(foot, top, s.putHerAt, HOUSE.up), down: window.over(top, foot, s.putHerAt, HOUSE.up) };
    s.putHerAt(...door); s.pushOn(0, 0, 0.1, 0.05, true); o.stands = [s.farmerFeet(), s.drawnAt(...door, 2.5)]; return o;
  }, k);
  right(got.up, 'up', 10, { up: true }); right(got.down, 'down', 10, { up: false });
  expect(Math.abs(got.stands[0] - got.stands[1])).toBeLessThan(0.02); expect(page.broke).toEqual([]);
});

test('and the two down to each of the half cellar\'s doors', async ({ page }) => {
  await game(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { HOUSE, SUNK, houseToTown } = await import('/plot.js'); const o = {}; const put = (x, z, yaw) => s.putHerAt(x, z, yaw, true);
    for (const [id, { from: [u, v], way: [a, b] }] of Object.entries(HOUSE.porches)) { const [top, foot] = [-0.7, 1].map((k) => houseToTown(u + a * k, v + b * k)); o[id] = { up: window.over(foot, top, put, SUNK, SUNK), down: window.over(top, foot, put, SUNK, SUNK) }; }
    return o;
  });
  expect(Object.keys(got)).toHaveLength(2);
  for (const [k, { up, down }] of Object.entries(got)) { right(up, `${k}, up`, 2, { up: true }); right(down, `${k}, down`, 2, { up: false }); expect(Math.max(...down.highs) - Math.min(...down.highs), k).toBeGreaterThan(0.35); }
  expect(page.broke).toEqual([]);
});

test('and those before the City Hall and the police', async ({ page }) => {
  await game(page);
  const civic = await page.evaluate(async () => {
    const s = window.Farm3DScene; await s.travel('country'); await s.civic(); await s.citizensOut(true); const doors = await s.shopDoors(); const o = {}; for (let i = 0; i < 400 && !s.onFoot().feet; i += 1) await new Promise((r) => setTimeout(r, 100));
    for (const [id, high, rises] of [['hall', 0.6, 5], ['police', 0.5, 2]]) {
      const d = doors.find((q) => q.id === id); const [foot, top] = [id === 'hall' ? 5.4 : 3, 0.4].map((k) => [d.x + d.out.x * k, d.z + d.out.z * k]);
      o[id] = { rises, up: window.over(foot, top, s.putFarmerAt, high), down: window.over(top, foot, s.putFarmerAt, high) };
    }
    return o;
  });
  for (const [k, { up, down, rises }] of Object.entries(civic)) { right(up, `${k}, up`, rises, { up: true }); right(down, `${k}, down`, rises, { up: false }); }
  expect(page.broke).toEqual([]);
});
