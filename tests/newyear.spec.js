/* New Year in Khoni (docs/NEWYEAR_PLAN.md): when it is, what is up then and what it costs to draw
   (newyear.js), and what there is of it in her own house (chichilaki.js). */
import { test, expect } from '@playwright/test';

test.describe.configure({ timeout: 300_000 });
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 900, day: 10, hour: 20, clock: 'quick', clockAsked: true, story: { at: 'told', read: [] }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50, inventory: { wheat: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8, muted: true, musicOn: false, natureOn: false, volume: 0.7, onboarded: true, farmer: 'female',
};
/** In the town, on a day and at an hour that stand still until they are told to be others. */
async function inKhoni(page, more = {}) {
  page.broke = []; page.asked = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('request', (r) => { const f = /(newyear|chichilaki)\.js/.exec(r.url()); if (f) page.asked.push(f[1]); });
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/?graphics=simple'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async (hour) => {
    const b = window.Farm3DBridge; const st = window.st = b.getState(); window.itIs = hour; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.kept.seen = st.day; const s = window.Farm3DScene; await s.solidsReady(); s.khoniTrafficOut(true);
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.on = async (day) => { st.day = day; st.kept.seen = day; await window.pictures(3); return s.newYear(); };
    const { COUNTERS } = await import('./counters.js'); window.has = (shop) => COUNTERS[shop].has(b.counter.now()).map((l) => l.id); window.buy = (shop, line) => { const it = COUNTERS[shop].has(b.counter.now()).find((l) => l.id === line); return it ? b.counter.buy(it.price, it.does).done : null; };
  }, more.hour ?? 20);
}

test('by Khoni’s own clock it goes on from the twentieth of December to the nineteenth of January, and by the quick one it is all in the week that is winter', async ({ page }) => {
  await inKhoni(page);
  const r = await page.evaluate(() => {
    const h = () => window.Farm3DBridge.holiday(); const out = { quick: [], real: {} }; for (let d = 20; d <= 30; d += 1) { st.day = d; out.quick.push(h()); } for (const d of [50, 56]) { st.day = d; out.quick.push(h()); }
    st.clock = 'khoni'; const real = Date.now; // in Khoni it is four hours later than in Greenwich
    try { for (const t of ['2026-12-19T19:59Z', '2026-12-19T20:01Z', '2026-12-31T12:00Z', '2026-12-31T20:01Z', '2027-01-07T08:00Z', '2027-01-13T12:00Z', '2027-01-19T12:00Z', '2027-01-19T20:01Z', '2027-07-01T12:00Z', '2026-11-30T12:00Z']) { Date.now = () => Date.parse(t); out.real[t] = h(); } } finally { Date.now = real; st.clock = 'quick'; } return out;
  });
  expect(r.quick).toEqual([null, null, -2, -1, 0, 1, 7, 13, 19, null, null, -2, 19]);
  expect(Object.values(r.real)).toEqual([null, -11, 0, 1, 7, 13, 19, null, null, null]);
});

test('there is a fir in the park, and lights over the main road, from then until it is over; and nothing of it is sent for before', async ({ page }) => {
  await inKhoni(page); const look = (day) => page.evaluate((d) => window.on(d), day);
  expect(await look(10)).toBe(null); expect(await look(21)).toBe(null); expect(page.asked).toEqual([]);
  await look(22); await expect.poll(() => look(22), { timeout: 30_000 }).toMatchObject({ there: true }); expect(page.asked).toEqual(['newyear', 'chichilaki']);
  const up = await page.evaluate(async () => {
    const s = window.Farm3DScene; const n = s.newYear(); const { fir, lights } = n; const all = s.newYearLights(); const { park } = s.khoniCentre();
    const foot = (x, z) => s.khoniHit(x, z, 0.3)?.id ?? null; const over = all.filter(([x, , z]) => s.khoniOnRoad(x, z)); const round = all.filter(([x, , z]) => Math.hypot(x - fir.x, z - fir.z) < 3);
    return { strings: n.strings, stars: n.stars, lights, all: all.length, over: over.length, low: Math.min(...over.map((p) => p[1])), round: round.length, lowest: Math.min(...round.map((p) => p[1])), highest: Math.max(...round.map((p) => p[1])), h: fir.h, in: foot(fir.x, fir.z), wide: [0, 1, 2, 3, 4, 5].map((k) => foot(fir.x + Math.sin(k) * 2.3, fir.z + Math.cos(k) * 2.3)), walk: Math.hypot(fir.x - park.x, fir.z - park.z) - park.round, sold: n.sold };
  });
  expect(up.strings).toBeGreaterThan(8); expect(up.stars).toBeGreaterThan(up.strings); expect(up.over).toBeGreaterThan(150); expect(up.low).toBeGreaterThan(3.9); // and a bus goes under all of them
  expect(up.round).toBeGreaterThan(150); expect(up.lowest).toBeGreaterThan(1); expect(up.lowest).toBeLessThan(up.h * 0.35); expect(up.highest).toBeGreaterThan(up.h * 0.98); expect(up.in).toBe('fir'); expect(up.wide).not.toContain('fir'); expect(up.wide.filter((k) => k === null).length).toBeGreaterThan(3); expect(up.walk).toBeGreaterThan(1.3); expect(up.sold).toBeGreaterThan(3);
  // And on the first day of spring it has gone, and one walks where it was.
  expect(await look(29)).toMatchObject({ there: false }); expect(await page.evaluate(() => { const { fir } = window.Farm3DScene.newYear(); return window.Farm3DScene.khoniHit(fir.x, fir.z, 0.3)?.id ?? null; })).toBe(null); expect(await look(50)).toMatchObject({ there: true }); expect(page.asked).toHaveLength(2); expect(page.broke).toEqual([]);
});

test('a shaved tree is to be had at Eldar’s and a string of lights at Nunu’s, for as long as it goes on: the one stands in her room until it is over, and the other is there again the next year', async ({ page }) => {
  await inKhoni(page, { hour: 12 }); const lists = (day) => page.evaluate(async (d) => { await window.on(d); return [window.has('m-nuts').includes('chichilaki'), window.has('k-shop').includes('bulbs')]; }, day);
  expect(await lists(15)).toEqual([false, false]); expect(await lists(22)).toEqual([true, true]); await expect.poll(() => page.evaluate(() => window.Farm3DScene.newYear()?.there ?? null), { timeout: 30_000 }).toBe(true);
  const lights = () => page.evaluate(async () => { await window.pictures(3); return window.Farm3DScene.newYear().lights; }); const before = await lights(); const { hers, own } = await page.evaluate(() => window.Farm3DScene.newYear()); expect(hers).toBeGreaterThan(30);
  expect(await page.evaluate(() => [window.buy('m-nuts', 'chichilaki'), window.buy('m-nuts', 'chichilaki'), window.buy('k-shop', 'bulbs'), window.buy('k-shop', 'bulbs')])).toEqual([true, false, true, false]); expect(await lights()).toBe(before + hers);
  expect(await page.evaluate((list) => list.every(([x, y, z]) => window.Farm3DScene.inNino7(x, z) && y > 2.5), own)).toBe(true);
  const room = () => page.evaluate(async () => {
    const s = window.Farm3DScene; const plan = await import('/plot.js'); if (!s.interior()) { s.enter('front'); await window.pictures(2); } await window.pictures(3); const put = (u, v) => s.putHerAt(...plan.houseToTown(u, v), plan.LOT.yaw);
    return { there: s.chichilaki(), in: put(4.27, -0.9), chair: put(3.71, -0.35), round: put(2.62, -1.05) };
  });
  await expect.poll(async () => (await room()).there, { timeout: 30_000 }).toBe(true); expect(await room()).toEqual({ there: true, in: false, chair: true, round: true });
  await page.evaluate(async () => { st.day = 29; await window.pictures(3); }); await expect.poll(() => page.evaluate(() => st.kept.chichilaki ?? null), { timeout: 20_000 }).toBe(null); expect(await room()).toMatchObject({ there: false, in: true }); expect(await page.evaluate(() => st.kept.bulbs)).toBe(22);
  await page.evaluate(() => window.Farm3DScene.leave()); await page.evaluate(() => window.on(50)); expect(await lights()).toBe(before + hers); expect(await lists(50)).toEqual([true, true]); expect(page.broke).toEqual([]);
});

test('everybody wishes her a happy one, on the days that it is', async ({ page }) => {
  await inKhoni(page, { hour: 12 });
  const said = await page.evaluate(async () => {
    const { buildTalk } = await import('/talk.js'); const s = window.Farm3DScene; const town = { streets: { edges: [], junctions: [] }, homes: [], centre: s.khoniCentre(), walks: { doors: [], gates: [] } }; const talk = buildTalk({ town, random: () => 0.3 }); let id = 1;
    const to = (holiday, hour) => talk.speak({ id: id++, who: { sort: 'woman' }, do: 'walk', x: 0, z: 0 }, { hour, holiday, season: 'winter', rain: 0, goods: [], busy: true }).ka;
    return { summer: to(null, 12), before: to(-3, 12), noon: to(0, 12), eve: to(0, 21), day: to(1, 12), noel: to(7, 12), old: to(13, 20), after: to(14, 9), last: to(19, 12) };
  });
  const [hello, year, noel, old] = ['გამარჯობა!', 'გილოცავთ ახალ წელს!', 'გილოცავთ შობას!', 'გილოცავთ ძველით ახალ წელს!']; expect(said).toEqual({ summer: hello, before: hello, noon: hello, eve: year, day: year, noel, old, after: old, last: hello });
});

test('all of it together is hardly anything to draw, in the park and along the whole of the main road, by day and after dark', async ({ page }) => {
  await inKhoni(page); await page.evaluate(() => window.on(24)); await expect.poll(() => page.evaluate(() => window.Farm3DScene.newYear()?.there ?? null), { timeout: 30_000 }).toBe(true);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { fir } = s.newYear(); const { park } = s.khoniCentre(); const main = s.khoniStreets().edges.filter((e) => e.cls === 'main' && e.length > 12);
    const inPark = [[fir.x + 5, fir.z + 3], [park.gates[0].x - 3, park.gates[0].z]]; const spots = [...inPark, ...main.map((e) => e.pts[Math.floor(e.pts.length / 2)])];
    const cost = async (day) => { await window.on(day); const out = []; for (const hour of [12, 21]) { window.itIs = hour; await window.pictures(3); for (const [x, z] of spots) for (const yaw of [0, 1.57, 3.14, -1.57]) { const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)]; out.push({ park: spots.indexOf(spots.find((p) => p[0] === x && p[1] === z)) < 2, ...s.drawCostFrom([x - dx * 4, 2.2, z - dz * 4], [x + dx * 3, 1.4, z + dz * 3]) }); } } return out; };
    const [up, not] = [await cost(24), await cost(21)]; const most = (list, k) => Math.max(...list.map((c) => c[k]));
    return { calls: Math.max(...up.map((c, i) => c.calls - not[i].calls)), triangles: Math.max(...up.map((c, i) => c.triangles - not[i].triangles)), park: [most(up.filter((c) => c.park), 'calls'), most(up.filter((c) => c.park), 'triangles')] };
  });
  expect(r.calls).toBeGreaterThan(0); expect(r.calls).toBeLessThan(9); expect(r.triangles).toBeLessThan(6000); expect(r.park[0]).toBeLessThan(130); expect(r.park[1]).toBeLessThan(95_000); expect(page.broke).toEqual([]);
});
