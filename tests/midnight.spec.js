/* The nights that there are rockets (midnight.js), what they look like (fireworks.js), and the ones
   out of the box from Zaur that she lights herself. */
import { test, expect } from '@playwright/test';

test.describe.configure({ timeout: 300_000 });
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 900, day: 24, hour: 20, clock: 'quick', clockAsked: true, story: { at: 'told', read: [] }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50, inventory: { wheat: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8, muted: true, musicOn: false, natureOn: false, volume: 0.7, onboarded: true, farmer: 'female',
};
/** In the town, on a day and at an hour that stand still until they are told to be others. */
async function inKhoni(page, more = {}) {
  page.broke = []; page.asked = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('request', (r) => { const f = /(midnight|fireworks)\.js/.exec(r.url()); if (f) page.asked.push(f[1]); });
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/?graphics=simple'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async (hour) => {
    const b = window.Farm3DBridge; const st = window.st = b.getState(); window.itIs = hour; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    window.said = []; const say = b.announce; b.announce = (t) => { window.said.push(t); say(t); };
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.kept.seen = st.day; const s = window.Farm3DScene; await s.solidsReady(); s.khoniTrafficOut(true);
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.on = async (day, h) => { st.day = day; st.kept.seen = day; window.itIs = h; await window.pictures(3); };
  }, more.hour ?? 20);
}
const sent = (page) => expect.poll(() => page.evaluate(() => !!window.Farm3DScene.rockets()), { timeout: 30_000 }).toBe(true);
const button = (page) => page.locator('#actionPrompt');

test('when it is: on two evenings in the year, more of them towards twelve, everybody at once after it, and by three it is quiet', async ({ page }) => {
  await inKhoni(page, { hour: 12 });
  const r = await page.evaluate(async () => {
    const b = window.Farm3DBridge; const out = { quick: [], real: {} }; for (let d = 20; d <= 30; d += 1) { st.day = d; out.quick.push(b.eve()); } st.clock = 'khoni'; const real = Date.now;
    try { for (const t of ['2026-12-30T19:30Z', '2026-12-31T19:59Z', '2026-12-31T20:01Z', '2027-01-01T20:30Z', '2027-01-13T19:00Z', '2027-01-13T20:10Z', '2027-01-14T20:10Z']) { Date.now = () => Date.parse(t); out.real[t] = b.eve(); } } finally { Date.now = real; st.clock = 'quick'; }
    const { gapOf } = await import('/midnight.js'); const mid = (...a) => { const g = gapOf(...a); return g && (g[0] + g[1]) / 2; }; out.gaps = [mid(null, 20, 1.6), mid('eve', 17, 1.6), mid('eve', 19, 1.6), mid('eve', 22, 1.6), mid('eve', 23.5, 1.6), mid('night', 0.05, 1.6), mid('night', 0.8, 1.6), mid('night', 1.55, 1.6), mid('night', 2, 1.6), mid('night', 3.2, 1.6)]; return out;
  });
  expect(r.quick).toEqual([null, null, null, null, 'eve', 'night', null, 'eve', 'night', null, null]); expect(Object.values(r.real)).toEqual([null, 'eve', 'night', null, 'eve', 'night', null]);
  const [none, soon, early, late, last, twelve, on, end, after, three] = r.gaps; expect([none, soon, three]).toEqual([null, null, null]); expect(early).toBeGreaterThan(late); expect(late).toBeGreaterThan(last); expect(last).toBeGreaterThan(twelve * 5); expect(twelve).toBeLessThan(on); expect(end).toBeLessThan(on); expect(after).toBeGreaterThan(10 * on);
});

test('nothing of it is sent for on any other evening; and at twelve they go up all round her, a good many of them where she is looking', async ({ page }) => {
  await inKhoni(page, { day: 23, hour: 23 }); await page.evaluate(() => window.pictures(5)); expect(page.asked).toEqual([]); expect(await page.evaluate(() => window.Farm3DScene.rockets())).toBe(null);
  await page.evaluate(async () => { const s = window.Farm3DScene; const { fir } = s.newYear() ?? { fir: { x: -192.5, z: -186 } }; s.putFarmerAt(fir.x + 6, fir.z + 7, -2.4); await window.on(25, 0.3); }); await sent(page); expect(page.asked.sort()).toEqual(['fireworks', 'midnight']);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; await window.pictures(3); const a = s.rockets(); const b = s.rocketsRun(40); const c = s.cameraAt(); const her = s.farmerAt(); await window.pictures(3); return { drawn: s.rockets().sky.drawn - a.sky.drawn, lit: b.lit - a.lit, sorts: Object.keys(b.sky.sorts).sort(), burst: b.sky.burst, last: b.sky.last, lawns: b.lawns, off: Math.hypot(b.sky.last.x - her.x, b.sky.last.z - her.z), c: !!c, flash: b.sky.flash };
  });
  expect(r.drawn).toBeGreaterThan(0); expect(r.lit).toBeGreaterThan(20); expect(r.lit).toBeLessThan(60); expect(r.burst).toBeGreaterThan(18); expect(r.sorts).toEqual(['crackle', 'palm', 'peony', 'ring', 'willow']); expect(r.lawns).toBeGreaterThan(1); expect(r.last.y).toBeGreaterThan(25);
  // It is seen first and heard afterwards: a third of a second for every hundred metres.
  expect(r.last.heardIn).toBeCloseTo(r.last.off / 340, 5); expect(r.last.off).toBeLessThan(160);
  expect(page.broke).toEqual([]);
});

test('the light of them on the snow comes and goes no oftener than twice in a second, and not at all for whoever has asked for things to be still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await inKhoni(page, { day: 25, hour: 1.5 }); await sent(page);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { fir } = s.newYear(); s.putFarmerAt(fir.x + 6, fir.z + 7, -2.4); let was = s.rocketsRun(4).sky.flash; const at = []; let burst = s.rockets().sky.burst; const before = burst; let much = 0; let t = 0;
    for (let k = 0; k < 1000; k += 1) { const { sky } = s.rocketsRun(0.02, 0.02); t += 0.02; if (sky.flash > was + 0.02 && (!at.length || t - at.at(-1) > 0.1)) at.push(t); was = sky.flash; much = Math.max(much, sky.flash); burst = sky.burst; }
    const lit = async () => { let most = 0; for (let k = 0; k < 40; k += 1) { s.rocketsRun(0.1, 0.02); await window.pictures(1); most = Math.max(most, s.rockets().light); } return most; };
    window.lit = lit; return { burst: burst - before, flashes: at.length, much, closest: Math.min(...at.slice(1).map((x, i) => x - at[i])), still: await lit(), up: s.rockets().up };
  });
  expect(r.burst).toBeGreaterThan(44); expect(r.flashes).toBeGreaterThan(20); expect(r.closest).toBeGreaterThan(0.45); expect(r.flashes).toBeLessThanOrEqual(41); expect(r.much).toBeGreaterThan(0.3); expect([r.still, r.up]).toEqual([0, 0]);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); expect(await page.evaluate(() => window.lit())).toBeGreaterThan(0.2); await expect.poll(() => page.evaluate(() => window.Farm3DScene.rockets().up), { timeout: 20_000 }).toBeGreaterThan(0.2);
});

test('at twelve she is told, and only once; whoever is by puts a hand up; and nobody has gone home', async ({ page }) => {
  await inKhoni(page, { hour: 23.5 }); await sent(page);
  const many = () => page.evaluate(async () => { const s = window.Farm3DScene; const { fir } = s.newYear() ?? { fir: { x: -192.5, z: -186 } }; s.putFarmerAt(fir.x + 6, fir.z + 7, -2.4); await window.pictures(2); return s.khoniPeopleRun(50, 0.1).length; });
  const eve = await many(); await page.evaluate(() => { window.said.length = 0; return window.on(25, 0.02); }); await page.evaluate(() => window.pictures(4));
  const said = await page.evaluate(() => ({ said: window.said.filter((t) => t.includes('Twelve')), hello: window.Farm3DScene.khoniPeople().who.filter((p) => p.hello).length })); expect(said.said).toEqual(['🎆 Twelve o’clock. გილოცავთ ახალ წელს! Happy New Year!']); expect(said.hello).toBeGreaterThan(0);
  await page.evaluate(() => window.on(25, 12)); await page.evaluate(() => window.on(26, 23.9)); const other = await many(); expect(eve).toBeGreaterThan(other + 4); expect(page.broke).toEqual([]);
});

test('hers: three in a box, one stood up and lit at arm’s length, and then she is off, turns round, and there it goes', async ({ page }) => {
  await inKhoni(page, { day: 23, hour: 21 });
  const bought = await page.evaluate(async () => { const { COUNTERS } = await import('./counters.js'); const b = window.Farm3DBridge; const it = COUNTERS['s-papers'].has(b.counter.now()).find((l) => l.id === 'rockets'); const ok = b.counter.buy(it.price, it.does).done; window.st.day = 10; const summer = COUNTERS['s-papers'].has(b.counter.now()).some((l) => l.id === 'rockets'); window.st.day = 23; return { ok, n: window.st.bag.rocket, summer }; }); expect(bought).toEqual({ ok: true, n: 3, summer: false });
  await sent(page); await page.evaluate(async () => { const s = window.Farm3DScene; const plan = await import('/plot.js'); window.plan = plan; });
  // By day there is nothing to light, and in the road it is not done.
  const road = await page.evaluate(async () => { const s = window.Farm3DScene; const e = s.khoniStreets().edges.find((k) => k.cls === 'main' && k.length > 50); const [x, z] = e.pts[Math.floor(e.pts.length / 2)]; s.putFarmerAt(x, z, 0); window.itIs = 12; await window.pictures(4); const day = s.reachable()?.what ?? null; window.itIs = 21; await window.pictures(4); return { day, night: s.reachable()?.what ?? null }; }); expect(road).toEqual({ day: null, night: 'rocket' });
  await expect(button(page)).toHaveAttribute('aria-label', /Light a rocket/); await button(page).evaluate((b) => b.click()); await expect.poll(() => page.evaluate(() => window.said.at(-1))).toContain('Not in the road'); expect(await page.evaluate(() => window.st.bag.rocket)).toBe(3);
  // Out on the grass of the stadium there is room.
  const spot = await page.evaluate(async () => { const s = window.Farm3DScene; const { pitch } = s.khoniCentre(); for (let k = 0; k < 60; k += 1) { const a = k * 2.4; const [x, z] = [pitch.x + Math.cos(a) * k * 0.3, pitch.z + Math.sin(a) * k * 0.3]; s.putFarmerAt(x, z, 0.6); await window.pictures(1); if (!s.khoniHit(x, z, 3)) break; } await window.pictures(3); return s.farmerAt(); });
  await button(page).evaluate((b) => b.click());
  const seen = await page.evaluate(() => new Promise((done) => { const s = window.Farm3DScene; const all = []; const look = () => { const r = s.rockets(); const me = s.farmerAt(); if (r.mine) all.push({ lit: r.mine.lit, up: !!r.mine.up, tube: r.tube, off: Math.hypot(me.x - r.mine.x, me.z - r.mine.z), n: window.st.bag.rocket ?? 0, gaze: r.up, to: Math.abs(Math.atan2(Math.sin(me.facing - Math.atan2(r.mine.x - me.x, r.mine.z - me.z)), Math.cos(me.facing - Math.atan2(r.mine.x - me.x, r.mine.z - me.z)))) }); else if (all.length) { done({ all, r }); return; } requestAnimationFrame(look); }; look(); }));
  const at = (f) => seen.all.filter(f); expect(at((s) => !s.lit).every((s) => s.n === 3 && s.off < 0.9)).toBe(true); expect(at((s) => s.lit).every((s) => s.n === 2)).toBe(true);
  const gone = at((s) => s.up)[0]; expect(gone.off).toBeGreaterThan(3.2); expect(gone.to).toBeLessThan(0.35); expect(gone.tube).toBe(false); expect(Math.max(...seen.all.map((s) => s.gaze))).toBeGreaterThan(0.25); expect(seen.r.hers).toBe(1); expect(spot).toBeTruthy(); expect(page.broke).toEqual([]);
});

test('thought better of, before there is a match to it, it is in her bag still', async ({ page }) => {
  await inKhoni(page, { day: 23, hour: 21, bag: { rocket: 1 } }); await sent(page);
  await page.evaluate(async () => { const s = window.Farm3DScene; const { pitch } = s.khoniCentre(); s.putFarmerAt(pitch.x, pitch.z, 0.6); await window.pictures(3); }); await button(page).evaluate((b) => b.click()); await expect.poll(() => page.evaluate(() => window.Farm3DScene.rockets().mine?.lit ?? null)).toBe(false);
  await page.keyboard.down('ArrowUp'); await expect.poll(() => page.evaluate(() => window.Farm3DScene.rockets().mine)).toBe(null); await page.keyboard.up('ArrowUp'); expect(await page.evaluate(() => [window.st.bag.rocket, window.Farm3DScene.rockets().tube])).toEqual([1, false]); expect(page.broke).toEqual([]);
});
