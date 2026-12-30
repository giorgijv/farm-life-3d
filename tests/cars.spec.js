/* The cars of graphics step six (coachwork.js, riders.js). The shapes are asked
   about on an empty page; one page has the game in it, as small as it goes. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  day: 3, hour: 11, coins: 500, unlockedPlots: 16, plots: [], cows: [], chickens: [], sheep: [], wolves: [], thieves: [],
  inventory: { wheat: 30, greens: 0, corn: 0, cucumber: 0, carrot: 5, tomato: 10, pumpkin: 5, aubergine: 0, milk: 0, egg: 0, wool: 0 },
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
  await page.evaluate(async () => { window.C = await import('/coachwork.js'); });
}

test('every car is the size of one, shut all round, on its wheels, and less of it far off', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => Object.keys(window.C.BODY).flatMap((kind) => [0, 1, 2].map((level) => {
    const { solid, glass } = window.C.beat(kind, level); const lo = [9, 9, 9]; const hi = [-9, -9, -9]; let bad = 0; const parts = new Set();
    for (const set of [solid, glass]) { for (let i = 0; i < set.pos.length; i += 1) { const v = set.pos[i]; if (!Number.isFinite(v)) bad += 1; lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); } for (const i of set.idx) if (i >= set.pos.length / 3) bad += 1; }
    const g = solid.geometry(); const { normal, ink } = g.attributes; let flat = 0;
    const used = new Set(g.index.array); // some points were put down that no triangle goes to
    for (const i of used) { const l = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)); if (Math.abs(l - 1) > 0.05) flat += 1; parts.add(Math.round(ink.getW(i) * (ink.normalized || ink.getW(i) <= 1 ? 255 : 1))); }
    return { kind, level, size: hi.map((h, i) => h - lo[i]), low: lo[1], triangles: (solid.idx.length + glass.idx.length) / 3, glass: glass.idx.length / 3, bad, flat: flat / used.size, parts: [...parts].sort((a, b) => a - b), want: { L: window.C.BODY[kind].L, H: window.C.BODY[kind].H } };
  })));
  expect(got.length).toBeGreaterThanOrEqual(18);
  const was = {};
  for (const g of got) {
    const who = `${g.kind} ${g.level}`;
    expect(g.bad, who).toBe(0);
    expect(g.flat, who).toBeLessThan(0.02);
    expect(Math.abs(g.low), who).toBeLessThan(g.level === 2 ? 0.04 : 0.03); // on the road, and not through it; far off a wheel has seven sides
    // As long, wide and high as cars are; and a minibus or a truck.
    expect(g.size[2], who).toBeGreaterThan(3); expect(g.size[2], who).toBeLessThan(7.5);
    expect(g.size[0], who).toBeGreaterThan(1.45); expect(g.size[0], who).toBeLessThan(2.6);
    expect(g.size[1], who).toBeGreaterThan(1.3); expect(g.size[1], who).toBeLessThan(3.2);
    expect(g.glass, who).toBeGreaterThan(g.level === 2 ? 3 : 20);
    if (g.level) expect(g.triangles, who).toBeLessThan(was[g.kind] * 0.7);
    else { expect(g.triangles, who).toBeLessThan(24_000); expect(g.parts, who).toEqual(expect.arrayContaining([0, 1, 3, 4])); } // paint, the rest of it, and lamps at both ends
    was[g.kind] = g.triangles;
  }
});

test('whoever drives has a seat inside it and both hands on the wheel', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const [B, G, R] = await Promise.all([import('/bodies.js'), import('/gait.js'), import('/riders.js')]);
    const stock = await B.fetchBodies({ size: 256 }); await stock.rest(); const out = { hands: [], seats: [] };
    for (const f of stock.figures.values()) { if (['bichi', 'gogo'].includes(f.name)) continue; const b = { ...B.atEase(), tall: f.tall, sat: 1, seat: 0.42, p: new Float32Array(G.POSE) }; out.hands.push([f.name, R.reach(f, b, { x: 0.15, y: 0.25, z: 0.4 })]); }
    for (const kind of Object.keys(window.C.BODY)) for (const [x, y, z] of window.C.seatsOf(kind)) { const { L, W, H } = window.C.BODY[kind]; out.seats.push([kind, Math.abs(x) < W - 0.25 && Math.abs(z) < L - 0.3 && y > 0.25 && y < H - 0.9]); }
    // A street of them: the same people in the same car each time, and none in the road.
    const riders = R.buildRiders(stock); const tally = () => { riders.begin(); for (let i = 0; i < 8; i += 1) riders.board({ own: i / 8 + 0.03, kind: i % 2 ? 'saloon' : 'van', bus: i === 0, x: i * 5, z: 0, yaw: 0.3 }, 8); riders.end(); return riders.crowd.count().people; };
    out.aboard = [tally(), tally()];
    riders.begin(); riders.board({ own: 0.03, kind: 'van', bus: true, x: 0, z: 0, yaw: 0 }, 60); riders.end(); out.far = riders.crowd.count().people;
    return out;
  });
  expect(got.hands.length).toBeGreaterThan(10);
  for (const [who, off] of got.hands) expect(off, who).toBeLessThan(0.06);
  for (const [kind, fits] of got.seats) expect(fits, kind).toBe(true);
  expect(got.aboard[0]).toBeGreaterThan(8); // a driver to each, and some with them
  expect(got.aboard[1]).toBe(got.aboard[0]);
  expect(got.far).toBe(1); // from down the street, only the driver
});

test('they come when the town is up, hers among them, and she can still get into it', async ({ page }) => {
  test.setTimeout(420_000);
  const said = [];
  page.on('console', (m) => { if (/error|warning/.test(m.type()) && /GL_INVALID|INVALID_OP|shader error|program/i.test(m.text()) && !/CONTEXT_LOST|context lost/i.test(m.text())) said.push(m.text().slice(0, 300)); });
  await page.setViewportSize({ width: 360, height: 420 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  await page.route(/\/(people|beasts)\//, (r) => r.abort());
  await page.goto('/?graphics=medium');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  // Until hers has come there is no shade lying where it is going to stand.
  const bare = () => page.evaluate(() => { const s = window.Farm3DScene; const t = s.khoniTraffic(); return [s.car().coach, t.shades - t.shown.near - t.shown.far]; });
  await page.waitForFunction(() => window.Farm3DScene.khoniTraffic().shades > 0, null, { timeout: 60_000 });
  expect(await bare()).toEqual([false, 0]);
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
  expect(await page.evaluate(() => window.Farm3DScene.coached())).toBe(true);
  await expect.poll(bare).toEqual([true, 1]);
  const got = await page.evaluate(async () => {
    window.pictures = (n) => new Promise((done) => { let i = 0; const next = () => { i += 1; if (i > n) done(); else requestAnimationFrame(next); }; next(); });
    const s = window.Farm3DScene; await window.pictures(3);
    const car = s.car(); const t = s.khoniTraffic(); const out = { car, drawn: t.coaches.drawn, shown: t.shown.near + t.shown.far };
    // Up to it, and in, and a little way along.
    s.putHerAt(car.x + 1.6, car.z); out.board = s.board(); await window.pictures(2);
    // In the middle of town, where there are some on the move.
    s.alight(); s.putHerAt(-85.1, -12.9); s.khoniPeopleRun(15); await window.pictures(3); const c = s.khoniTraffic(); out.busy = [c.coaches.drawn, c.shown.near + c.shown.far, c.cars.length];
    s.putHerAt(car.x + 1.6, car.z); s.board(); await window.pictures(2);
    const from = [s.car().x, s.car().z]; for (let i = 0; i < 25; i += 1) { s.drive(0, -1); await window.pictures(1); } s.drive(0, 0);
    out.went = Math.hypot(s.car().x - from[0], s.car().z - from[1]);
    return out;
  });
  expect(got.car).toMatchObject({ coach: true, kit: 0 }); // and nothing left to see of the one it was
  expect(got.drawn).toBeGreaterThan(0);
  expect(got.drawn).toBe(got.shown); // every one of those in sight
  expect(got.busy[0]).toBe(got.busy[1]);
  expect(got.busy[2]).toBeGreaterThan(4);
  expect(got.car.stands[0]).toBeCloseTo(got.car.x, 1);
  expect(got.went).toBeGreaterThan(0.5);
  expect(said).toEqual([]);
});
