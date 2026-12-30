import { test, expect } from '@playwright/test';

/* Khoni park (khonipark.js): that one can walk in by every gate of it, and nowhere else;
   that people keep to the walks and the trees off them; and the birds (birds.js), which
   go up, come down, come for seeds, and go to bed. That there is somebody behind the
   seeds is in stalls.spec.js. */

test.describe.configure({ timeout: 300_000 });
test.use({ serviceWorkers: 'block', viewport: { width: 640, height: 420 } });
const makeSave = (more = {}) => ({
  coins: 900, day: 8, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50, inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** In the park, at an hour that stands still until it is told to be another. */
async function inThePark(page, { hour = 12, level = 'simple', ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript((v) => { localStorage.setItem('farmLife3dSave_v1', JSON.stringify(v)); Element.prototype.requestFullscreen = () => Promise.resolve(); Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.5 }); }, makeSave({ hour, ...save }));
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async (h) => {
    const st = window.Farm3DBridge.getState(); window.itIs = h; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight();
    window.park = s.khoniCentre().park;
    window.off = (x, z) => Math.min(Math.hypot(x - window.park.x, z - window.park.z) - window.park.round, ...window.park.legs.map(({ a, b, half }) => { const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f) - half; }));
    window.within = (x, z, poly) => { let is = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) { const [p, q] = [poly[i], poly[j]]; if ((p[1] > z) !== (q[1] > z) && x < ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]) + p[0]) is = !is; } return is; };
  }, hour);
  await page.waitForFunction(() => { try { return !!window.Farm3DScene.khoniBirds(); } catch { return false; } }, null, { timeout: 60_000 });
}

test('one walks in by each of its eight gates and as far as the monument, and by nowhere else', async ({ page }) => {
  await inThePark(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const { park } = window; const D = 0.3; const key = (i, j) => `${i},${j}`;
    /* All that can be got to from the monument, a foot at a time; `shut` are gates one does not go through. */
    const reach = (shut) => {
      const seen = new Set(); const [i0, j0] = [Math.round((park.x - 5.6) / D), Math.round((park.z + 0.4) / D)]; const next = [[i0, j0]]; seen.add(key(i0, j0));
      while (next.length) {
        const [i, j] = next.pop();
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [a, b] = [i + u, j + v]; const [x, z] = [a * D, b * D];
          if (seen.has(key(a, b)) || Math.hypot(x - park.x, z - park.z) > 70 || s.khoniHit(x, z, 0.3) || shut.some((g) => Math.abs((x - g.x) * Math.cos(g.yaw) - (z - g.z) * Math.sin(g.yaw)) < g.w / 2 + 1.2 && Math.abs((x - g.x) * Math.sin(g.yaw) + (z - g.z) * Math.cos(g.yaw)) < 0.5)) continue;
          seen.add(key(a, b)); next.push([a, b]);
        }
      }
      return seen;
    };
    const before = (g) => key(Math.round((g.x + Math.sin(g.yaw) * 3.2) / D), Math.round((g.z + Math.cos(g.yaw) * 3.2) / D));
    const all = reach([]); const none = reach(park.gates); const by = park.gates.map((g) => reach(park.gates.filter((q) => q !== g)).has(before(g)));
    return { n: park.gates.length, open: park.gates.filter((g) => all.has(before(g))).length, by, still: park.gates.filter((g) => none.has(before(g))).length, inside: none.size * D * D };
  });
  expect(r.n).toBe(8); expect(r.open).toBe(8);
  expect(r.by, 'through each of them by itself').toEqual(Array(8).fill(true));
  expect(r.still, 'and not through the wall').toBe(0);
  expect(r.inside).toBeGreaterThan(2000); // square metres
  expect(page.broke).toEqual([]);
});

test('its trees are tall, and none stands on a walk or before a bench; and more than a quarter of the walks lie right under them', async ({ page }) => {
  await inThePark(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const { park, off } = window; const wide = { plane: 0.36, lime: 0.3, spruce: 0.17, cedar: 0.33, magnolia: 0.24, willow: 0.44, palm: 0.2 };
    const seats = s.khoniCentre().seats.filter((b) => Math.hypot(b.x - park.x, b.z - park.z) < 40);
    let [n, under] = [0, 0];
    for (const { a, b } of park.legs) for (let f = 0.1; f < 0.95; f += 0.05) { const [x, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; n += 1; if (park.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.h * wide[t.kind])) under += 1; }
    return { n: park.trees.length, kinds: [...new Set(park.trees.map((t) => t.kind))].sort(), tall: Math.max(...park.trees.map((t) => t.h)), on: park.trees.filter((t) => off(t.x, t.z) < 0.4).length, knees: park.trees.filter((t) => seats.some((b) => Math.hypot(b.x + Math.sin(b.yaw) * 0.9 - t.x, b.z + Math.cos(b.yaw) * 0.9 - t.z) < 0.9)).length, shade: under / n, seats: seats.filter((b) => !b.game).length, games: seats.filter((b) => b.game).length };
  });
  expect(r.n).toBeGreaterThan(60); expect(r.tall).toBeGreaterThan(12); expect(r.kinds).toEqual(['cedar', 'lime', 'magnolia', 'palm', 'plane', 'spruce', 'willow']);
  expect(r.on).toBe(0); expect(r.knees).toBe(0); expect(r.shade).toBeGreaterThan(0.25); expect(r.seats).toBeGreaterThan(18); expect(r.games).toBe(6);
});

test('people come to it: they walk where the walks are, sit, play, and say what one says in a park', async ({ page }) => {
  await inThePark(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const { park, off, within } = window; const green = s.khoniStreets().greens.park; s.putHerAt(park.x - 6, park.z); const o = { walk: 0, grass: 0, most: 0, does: {} }; const sat = s.khoniCentre().seats.filter((b) => Math.hypot(b.x - park.x, b.z - park.z) < 45); const near = (p, g, d) => Math.hypot(p.x - g.x, p.z - g.z) < d;
    for (let k = 0; k < 40; k += 1) {
      const here = s.khoniPeopleRun(3).filter((p) => within(p.x, p.z, green)); o.most = Math.max(o.most, here.length);
      for (const p of here) {
        o.does[p.do] = (o.does[p.do] ?? 0) + 1;
        if (p.do !== 'walk' || p.passing || p.spot !== null) continue;
        o.walk += 1;
        // To a bench, a table, the swings, the seeds and the basin one goes over the grass.
        if (off(p.x, p.z) > 0.9 && !sat.some((b) => near(p, b, 3.4)) && !park.play.some((g) => near(p, g, g.r + 1.2)) && !near(p, park.basin, 5) && !near(p, park.seeds, 3.6) && !park.gates.some((g) => near(p, g, 9.6)) && !near(p, { x: -198.6, z: -209.4 }, 5.6)) o.grass += 1;
      }
    }
    return o;
  });
  expect(r.most, JSON.stringify(r)).toBeGreaterThan(12); expect(r.walk).toBeGreaterThan(30);
  expect(r.grass / r.walk, JSON.stringify(r)).toBeLessThan(0.06);
  for (const what of ['sit', 'game', 'play']) expect(r.does[what] ?? 0, what).toBeGreaterThan(0);
  const said = await page.evaluate(async () => { const { buildTalk } = await import('./talk.js'); const s = window.Farm3DScene; const town = { walks: { doors: [], gates: [] }, centre: { places: [] }, placeName: (x) => (x ? { id: 'park' } : null) }; let k = 0; const talk = buildTalk({ town, random: () => { k = (k + 0.618034) % 1; return k; } }); const all = (x) => { const o = new Set(); for (let i = 0; i < 300; i += 1) o.add(talk.speak({ id: 5, do: 'sit', x, z: 0, who: { sort: 'papa', warm: 1 } }, { hour: 12, season: 'summer', rain: 0, busy: true }).en); return [...o].join(' '); }; return [all(1), all(0)].map((t) => /pigeons/.test(t) && /willow/.test(t)); });
  expect(said).toEqual([true, false]);
});

test('the pigeons are on the round by day; they go up when one runs at them, and come down where one is not', async ({ page }) => {
  await inThePark(page);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const { park } = window; const run = (n) => { s.khoniPeopleRun(n); return s.khoniBirds(); }; const of = (b, kind) => b.birds.filter((q) => q.kind === kind); const down = (b) => of(b, 'pigeon').filter((q) => q.do !== 'fly' && q.do !== 'off' && Math.hypot(q.x - park.x, q.z - park.z) < 9);
    const o = {}; s.putHerAt(-189.3, -170.4); let b = run(3); o.at = down(b).length; o.flat = b.birds.filter((q) => q.kind !== 'swallow' && q.do !== 'fly' && q.do !== 'off').every((q) => q.y < 0.1 && !s.khoniHit(q.x, q.z, 0.05)); o.swallows = of(b, 'swallow').map((q) => q.y); o.sparrows = of(b, 'sparrow').length;
    const [first] = down(b); const from = down(b).map((q) => q.id);
    s.putHerAt(first.x, first.z); b = run(1.4); o.up = of(b, 'pigeon').filter((q) => from.includes(q.id) && (q.do === 'fly' || q.do === 'off')).length; b = run(2); o.high = Math.max(...of(b, 'pigeon').map((q) => q.y));
    o.near = 0; for (let k = 0; k < 40 && down(s.khoniBirds()).length < 10; k += 1) run(1); b = s.khoniBirds(); o.back = down(b).length; o.least = Math.min(...down(b).map((q) => Math.hypot(q.x - first.x, q.z - first.z)));
    // And no two of them in one place.
    b = run(4); const g = down(b); o.apart = Math.min(9, ...g.flatMap((p, i) => g.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.z - q.z)))); return o;
  });
  expect(r.at, JSON.stringify(r)).toBeGreaterThan(8); expect(r.flat).toBe(true); expect(r.sparrows).toBeGreaterThan(5);
  expect(r.swallows.length).toBeGreaterThan(5); expect(Math.min(...r.swallows)).toBeGreaterThan(7);
  expect(r.up, JSON.stringify(r)).toBeGreaterThan(7); expect(r.high).toBeGreaterThan(3.5);
  expect(r.back, JSON.stringify(r)).toBeGreaterThan(7); expect(r.least).toBeGreaterThan(0.6); expect(r.apart).toBeGreaterThan(0.1);
  expect(page.broke).toEqual([]);
});

test('a glass of seeds brings them to her feet, and when there are none left they go home; and at dusk they have all gone to bed', async ({ page }) => {
  // Whoever walks in among them has them up and home as well: here nobody does.
  let alone = 0; await page.route('**/birds.js*', async (route) => { const r = await route.fetch(); const is = await r.text(); const body = is.replace('peopleAt = people.state()', 'peopleAt = []'); alone += body !== is; await route.fulfill({ response: r, body }); });
  await inThePark(page); expect(alone).toBe(1);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const b = window.Farm3DBridge; const { seeds } = window.park; const o = {}; window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    s.putFarmerAt(seeds.buyer.x, seeds.buyer.z, seeds.buyer.yaw); s.khoniPeopleRun(3); await b.counter.ready();
    for (let k = 0; k < 90 && s.reachable()?.type !== 'counter'; k += 1) { s.khoniPeopleRun(1, 0.1); await new Promise((d) => requestAnimationFrame(d)); }
    o.type = s.reachable()?.type; const close = () => s.khoniBirds().birds.filter((q) => q.kind === 'pigeon' && q.do !== 'fly' && Math.hypot(q.x - seeds.buyer.x, q.z - seeds.buyer.z) < 5).length;
    o.before = close(); const coins = b.getState().coins; document.getElementById('actionPrompt').click(); await new Promise((d) => setTimeout(d, 300)); const line = [...document.querySelectorAll('#counter .counter-line')].find((l) => /pigeons/.test(l.textContent)); o.line = !!line; line?.click(); o.paid = coins - b.getState().coins;
    o.says = document.getElementById('counter').textContent; for (let k = 0; k < 24 && close() < 12; k += 1) s.khoniPeopleRun(1); o.come = close();
    // On their feet, and nowhere that any of them lives.
    const strays = () => { const { birds, homes } = s.khoniBirds(); return birds.filter((q) => q.kind === 'pigeon' && q.do !== 'fly' && Math.hypot(q.x - seeds.buyer.x, q.z - seeds.buyer.z) > 5 && !homes.some((h) => h.kind === 'pigeon' && Math.hypot(q.x - h.x, q.z - h.z) < h.r + 2.1)).length; };
    s.khoniPeopleRun(20); o.walked = strays();
    // And she goes, as she too would have them up when there is no more to be had of her.
    const [ux, uz] = [seeds.buyer.x - window.park.x, seeds.buyer.z - window.park.z]; const far = 1 + 15 / Math.hypot(ux, uz); s.putHerAt(window.park.x + ux * far, window.park.z + uz * far);
    s.khoniPeopleRun(50); o.later = close(); o.lost = strays();
    window.itIs = 21.5; s.khoniPeopleRun(14); o.night = s.khoniBirds().birds.map((q) => q.do).filter((d) => d !== 'gone').length; o.idle = s.throwSeeds();
    window.itIs = 9; s.khoniPeopleRun(9); o.morning = s.khoniBirds().birds.filter((q) => q.kind === 'pigeon' && q.do !== 'fly' && q.do !== 'gone').length; return o;
  });
  expect(r.type, JSON.stringify(r)).toBe('counter'); expect(r.line).toBe(true); expect(r.paid).toBe(2); expect(r.says).toMatch(/out of nowhere there are \d+ of them/);
  expect(r.come, JSON.stringify(r)).toBeGreaterThan(9); expect(r.come).toBeGreaterThan(r.before + 5); expect(r.later, JSON.stringify(r)).toBeLessThan(3); expect(r.walked).toBe(0); expect(r.lost).toBe(0);
  expect(r.night, JSON.stringify(r)).toBe(0); expect(r.idle).toBe(0); expect(r.morning).toBeGreaterThan(9);
});

for (const [season, day, much] of [['winter', 22, 0], ['summer', 8, 5]]) test(`there are ${much ? '' : 'no '}swallows over it in ${season}`, async ({ page }) => {
  await inThePark(page, { day });
  const r = await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(-189.3, -170.4); s.khoniPeopleRun(3); const { birds } = s.khoniBirds(); return [window.Farm3DBridge.currentSeason(), birds.filter((b) => b.kind === 'swallow').length, birds.length]; });
  expect(r[0]).toBe(season); if (much) expect(r[1]).toBeGreaterThan(much); else expect(r[1]).toBe(0); expect(r[2]).toBeGreaterThan(12);
});

test('it costs what a corner of the town may, from the gate, from the middle, and with all its people', async ({ page }) => {
  await inThePark(page);
  const worst = await page.evaluate(() => {
    const s = window.Farm3DScene; const { park } = window; const most = { calls: 0, triangles: 0 };
    for (const [x, z] of [[park.x - 4, park.z + 7], [-219, -181.8], [-194.5, -159], [-160, -178]]) { s.putHerAt(x, z); s.khoniPeopleRun(10); for (let k = 0; k < 8; k += 1) { const [u, v] = [Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)]; const c = s.drawCostFrom([x - u * 7, 3.4, z - v * 7], [x + u * 3, 1.1, z + v * 3]); most.calls = Math.max(most.calls, c.calls); most.triangles = Math.max(most.triangles, c.triangles); } }
    return most;
  });
  test.info().annotations.push({ type: 'seen', description: JSON.stringify(worst) });
  expect(worst.calls).toBeLessThan(130); expect(worst.triangles).toBeLessThan(95_000);
});
