import { test, expect } from '@playwright/test';

/* What is sold in the open in Khoni (OUTDOORS in khonisites.js): at four tables in the
   covered bazaar, and in the four kiosks at the bus station; and under a parasol in the park. That each line of what they
   have can be bought is in counter.spec.js. Here it is that somebody is there when they
   ought to be, that one gets to see both of them over the list, what is in the kiosks,
   and what comes of the things that nobody else in the town has: her own cheese for her
   own milk, a spice, a hive. */

test.describe.configure({ timeout: 420_000 }); // they are drawn at every step of it, and GitHub's slowest machine takes its time
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const HALL = { 'm-cheese': 'Neli', 'm-honey': 'Bondo', 'm-spice': 'Nargiza', 'm-nuts': 'Eldar' };
const PARK = { 'p-seeds': 'Sonia' };
const KIOSKS = { 's-drinks': 'Rezo', 's-khachapuri': 'Shorena', 's-papers': 'Zaur', 's-flowers': 'Mzia' };
const makeSave = (more = {}) => ({
  coins: 900, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** In the town, at an hour that stands still until it is told to be another. */
async function inKhoni(page, { hour = 12, level = 'simple', dots = 0.4, ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave({ hour, ...save })]);
  await page.addInitScript((d) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => d }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, dots);
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async ([h, coins]) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.st = st; window.itIs = h; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.coins = coins;
    const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true);
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.theirs = (id) => s.khoniCentre().counters.find((c) => c.id === id);
    /* Up to one of them, with the camera behind her; and as long as it takes for somebody to be there. */
    window.upTo = async (id) => {
      const { buyer } = window.theirs(id); s.putFarmerAt(buyer.x, buyer.z, buyer.yaw); s.khoniStandBehind(buyer.x, buyer.z, buyer.yaw); await window.pictures(2);
      for (let k = 0; k < 90 && s.reachable()?.type !== 'counter'; k += 1) { s.khoniPeopleRun(1, 0.1); await window.pictures(1); }
      return s.reachable()?.type ?? null;
    };
    const { COUNTERS } = await import('./counters.js'); window.COUNTERS = COUNTERS; window.buy = (shop, line) => { const it = COUNTERS[shop].has(b.counter.now()).find((l) => l.id === line); return b.counter.buy(it.price, it.does); };
  }, [hour, save.coins ?? 900]);
}
const list = (page) => page.locator('#counter');
const upTo = (page, id) => page.evaluate((k) => window.upTo(k), id);

for (const [where, THEY] of [['in the covered bazaar', HALL], ['at the bus station', KIOSKS], ['inside the gate of the park', PARK]]) test(`${where} there is somebody behind each of them, who has a list, and both of them are to be seen over it`, async ({ page }) => {
  await inKhoni(page);
  for (const [id, who] of Object.entries(THEY)) {
    expect(await upTo(page, id), id).toBe('counter'); await expect(page.locator('#actionPrompt')).toContainText(`See what ${who} has`); await page.locator('#actionPrompt').tap(); await expect(list(page)).toBeVisible();
    await expect(list(page).locator('.counter-says')).toContainText(`${who}: “`);
    // The camera comes round to one side of the two of them, and has neither behind the other, nor under the list.
    const both = () => page.evaluate(async (k) => { await window.pictures(3); const s = window.Farm3DScene; const { seller, buyer } = window.theirs(k); const [a, b] = [s.onScreen(buyer.x, 1.5, buyer.z), s.onScreen(seller.x, 1.5, seller.z)]; return { apart: Math.abs(a.x - b.x) > 34, in: [a, b].every((p) => p.ahead && p.x > 8 && p.x < innerWidth - 8 && p.y > 40 && p.y < document.getElementById('counter').getBoundingClientRect().top - 8) }; }, id);
    await expect.poll(both, { timeout: 30_000, message: id }).toEqual({ apart: true, in: true });
    // A line of it bought, there and then; and further on it is put away by itself.
    const coins = () => page.evaluate(() => window.st.coins); const before = await coins(); const line = list(page).locator('.counter-line:not(.no)').first(); const price = parseInt(await line.locator('.counter-price').textContent(), 10); await line.tap(); await expect.poll(coins).toBe(before - price);
    await page.evaluate((k) => { const { buyer: b } = window.theirs(k); window.Farm3DScene.putFarmerAt(b.x - Math.sin(b.yaw) * 2.4, b.z - Math.cos(b.yaw) * 2.4); }, id); await expect(list(page)).toBeHidden();
  }
  expect(page.broke).toEqual([]);
});

test('they come to their tables on foot, each to the one that is theirs, and round behind it', async ({ page }) => {
  await inKhoni(page);
  const r = await page.evaluate(async (names) => {
    const s = window.Farm3DScene; const them = () => s.khoniPeople().who.filter((p) => names.includes(p.name)); const o = { ways: [], most: {}, through: [] };
    // From the point of the walks that a place belongs to there is a straight way to it, for all of the places there are.
    const clear = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1) + 1; for (let i = 0; i <= n; i += 1) if (s.khoniHit(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 0.24) !== null) return false; return true; };
    for (const k of s.khoniSpots()) if (k.from && !clear(k.stand, k.from)) o.ways.push(`${k.kind} ${k.id}`);
    // Watched from the first moment, nobody is there out of nothing: they are sent for, and she waits.
    const all = names.map((n, i) => window.theirs(['m-cheese', 'm-honey', 'm-spice', 'm-nuts'][i])); const { x, z } = all[1].buyer; const back = { x: x - Math.sin(all[1].buyer.yaw) * 3.2, z: z - Math.cos(all[1].buyer.yaw) * 3.2 };
    s.putFarmerAt(back.x, back.z, all[1].buyer.yaw); s.khoniStandBehind(back.x, back.z, all[1].buyer.yaw); await window.pictures(2); let t = 0; const there = () => all.filter((c) => s.khoniSpots().some((k) => k.kind === 'sell' && k.by && Math.hypot(k.x - c.seller.x, k.z - c.seller.z) < 0.05)).length;
    for (; t < 150 && there() < 4; t += 1) { s.khoniPeopleRun(1, 0.1); for (const n of names) o.most[n] = Math.max(o.most[n] ?? 0, them().filter((p) => p.name === n).length); for (const p of them()) { const h = s.khoniHit(p.x, p.z, 0.1); if (h) o.through.push(`${p.name} in ${h.id ?? h}`); } if (t % 20 === 0) await window.pictures(1); }
    o.there = there(); o.waited = t; o.who = all.map((c) => them().find((p) => Math.hypot(p.x - c.seller.x, p.z - c.seller.z) < 0.4)?.name ?? null); return o;
  }, Object.values(HALL));
  expect(r).toMatchObject({ ways: [], through: [], there: 4, who: Object.values(HALL) }); expect(r.waited).toBeGreaterThan(3); expect(Object.values(r.most), 'and there is only one of each').toEqual([1, 1, 1, 1]);
});

test('before they open and after they have shut there is nobody, and it is said when there is; the shutters come down and go up', async ({ page }) => {
  await inKhoni(page, { hour: 5 }); const kiosks = () => page.evaluate(() => window.Farm3DScene.khoniKiosks());
  // Once she is near enough, and not before: they are not there to be seen from the main road.
  expect(await kiosks()).toBe(null);
  for (const [id, opens, says] of [['s-papers', '07:00', '🔒 The shutter is down. The kiosks open at 07:00.'], ['m-honey', '07:00', '🔒 Nobody is selling now. The bazaar opens at 07:00.']]) {
    await page.evaluate(async (k) => { const s = window.Farm3DScene; const { buyer } = window.theirs(k); s.putFarmerAt(buyer.x, buyer.z, buyer.yaw); s.khoniStandBehind(buyer.x, buyer.z, buyer.yaw); s.khoniPeopleRun(4, 0.1); await window.pictures(3); }, id);
    const prompt = page.locator('#actionPrompt'); await expect(prompt).toContainText(opens); await expect(prompt).toContainText('🔒'); await page.evaluate(() => { document.getElementById('toast').textContent = ''; }); await prompt.tap(); await expect(page.locator('#toast')).toHaveText(says);
  }
  await page.evaluate(async () => { await window.upTo('s-papers'); }); await expect.poll(async () => (await kiosks())?.shut, { timeout: 60_000 }).toBe(1);
  expect(await page.evaluate(() => window.Farm3DScene.khoniSpots().filter((k) => k.kind === 'sell' && k.by !== null).length)).toBe(0);
  await page.evaluate(() => { window.itIs = 9; }); await expect.poll(async () => (await kiosks()).shut, { timeout: 60_000 }).toBe(0); expect(await upTo(page, 's-papers')).toBe('counter');
  const k = await kiosks(); expect(k.visible).toBe(true); expect(k.triangles).toBeGreaterThan(5000); expect(k.triangles).toBeLessThan(14_000); // what stands on the shelves in there
  // At seven in the evening the hall is shut, and here they go on for another hour.
  await page.evaluate(() => { window.itIs = 19; }); expect(await upTo(page, 's-papers')).toBe('counter'); expect((await kiosks()).shut).toBe(0); expect(await page.evaluate(() => { const b = window.Farm3DBridge; return ['bazaar', 'kiosks'].map((p) => b.isOpen(p)); })).toEqual([false, true]);
  await page.evaluate(() => { window.itIs = 20.5; }); await expect.poll(async () => (await kiosks()).shut, { timeout: 60_000 }).toBe(1); expect(page.broke).toEqual([]);
});

test('under the roof of the hall it is a shade darker by day than out in the sun, it does not rain in, and there are lamps', async ({ page }) => {
  await inKhoni(page, { hour: 13 });
  const r = await page.evaluate(() => { const s = window.Farm3DScene; const c = s.khoniCentre(); const tables = c.counters.filter((k) => k.id.startsWith('m-')); const near = (p) => c.lamps.filter((l) => Math.hypot(l.x - p.x, l.z - p.z) < 8).length; return { in: tables.map((k) => s.khoniRoofed(k.buyer.x, k.buyer.z)), out: [s.khoniRoofed(c.stop.x, c.stop.z), s.khoniRoofed(...s.nino7At(0, 10))], lamps: tables.map((k) => near(k.buyer)) }; });
  for (const v of r.in) expect(v).toBeGreaterThan(0.9); expect(r.out).toEqual([0, 0]); for (const n of r.lamps) expect(n).toBeGreaterThan(0);
});

test('four of one’s own milk are two of her cheeses, if one has brought it', async ({ page }) => {
  await inKhoni(page, { inventory: { ...makeSave().inventory, milk: 6 } });
  const r = await page.evaluate(() => {
    const b = window.Farm3DBridge; const { st } = window; const line = () => { const it = window.COUNTERS['m-cheese'].has(b.counter.now()).find((l) => l.id === 'swap'); return b.counter.whyNot(it.does); }; const o = {}; const has = () => [st.inventory.milk, st.bag.sulguni ?? 0, st.coins];
    // All of it is in the car, and that is not by.
    o.home = line(); b.load.unloadCar(); b.load.take(); o.arms = b.load.arms().map((g) => `${g.key} ${g.qty}`); o.ready = line(); o.done = window.buy('m-cheese', 'swap').done; o.after = has(); o.left = line(); o.again = window.buy('m-cheese', 'swap').done; o.still = has(); st.inventory.milk = 0; o.none = line(); return o;
  });
  expect(r).toEqual({ home: 'You have as much as that, but it is not here.', arms: ['milk 6'], ready: '', done: true, after: [2, 2, 900], left: 'That takes four of milk, and you have 2 with you.', again: false, still: [2, 2, 900], none: 'That takes four of milk, and you have none with you.' });
});

test('with her spice what one cooks at home is good for a quarter longer, for a week', async ({ page }) => {
  await inKhoni(page, { inventory: { ...makeSave().inventory, pumpkin: 40 } });
  const r = await page.evaluate(async () => {
    const { st } = window; const meal = () => { st.farmerFedUntil = Date.now(); window.feedFarmer(); return (st.farmerFedUntil - Date.now()) / farmerMealMs(); }; const o = { plain: meal(), done: window.buy('m-spice', 'mix').done, twice: window.buy('m-spice', 'mix').done }; const { day } = st;
    o.days = [0, 1, 6, 7].map((n) => { st.day = day + n; return meal(); }); return o;
  });
  expect(r.plain).toBeCloseTo(1, 2); expect(r).toMatchObject({ done: true, twice: false }); [1.25, 1.25, 1.25, 1].forEach((v, i) => expect(r.days[i], `day ${i}`).toBeCloseTo(v, 2));
});

test('a hive stands under the plum tree from then on: they are out by day, there is a jar every four days, and none in the winter', async ({ page }) => {
  await inKhoni(page, { hour: 12 }); const got = []; page.on('request', (r) => { if (/hive\.js/.test(r.url())) got.push(r.url()); });
  const look = () => page.evaluate(async () => { const s = window.Farm3DScene; const h = s.nino7Hive(); if (!h) return null; s.putFarmerAt(...s.nino7At(-6, 4)); await window.pictures(4); return { ...s.nino7Hive(), in: s.khoniHit(h.x, h.z, 0.05)?.id ?? null }; });
  await page.evaluate(async () => { const s = window.Farm3DScene; s.putFarmerAt(...s.nino7At(-6, 4)); await window.pictures(4); }); expect(await look()).toBe(null); expect(got).toEqual([]);
  expect(await page.evaluate(() => [window.buy('m-honey', 'hive').done, window.buy('m-honey', 'hive').done])).toEqual([true, false]); await expect.poll(async () => (await look())?.flying ?? null, { timeout: 30_000 }).toBe(true); expect(await look()).toMatchObject({ there: true, in: 'hive' }); expect(got).toHaveLength(1);
  await page.evaluate(() => { window.itIs = 22; }); await expect.poll(async () => (await look()).flying, { timeout: 30_000 }).toBe(false); await page.evaluate(() => { window.itIs = 12; });
  // In the winter they keep to their box, on the dry days as well.
  const cold = await page.evaluate(async () => { const { st } = window; const s = window.Farm3DScene; const was = st.day; s.weather({ cover: 0.2, rain: 0, wet: 0, grey: 0, mist: 0 }); const out = []; for (const d of [21, 22, 25, 28, 29]) { st.day = d; await window.pictures(3); out.push(`${seasonOn(d)} ${s.nino7Hive().flying}`); } st.day = was; st.kept.seen = was; await window.pictures(3); s.weather(null); return out; });
  expect(cold).toEqual(['autumn true', 'winter false', 'winter false', 'winter false', 'spring true']);
  // A jar on every fourth day after it has come, in every season but one; and Bondo takes them back again.
  const r = await page.evaluate(async () => {
    const { st } = window; const seen = () => new Promise((done) => { const wait = () => (st.kept.seen === st.day ? done() : setTimeout(wait, 40)); wait(); }); const o = { on: st.kept.hive, jars: [], sells: [] }; await seen();
    for (let i = 0; i < 40; i += 1) { const had = st.bag.honey ?? 0; st.day += 1; await seen(); if ((st.bag.honey ?? 0) > had) o.jars.push([st.day, seasonOn(st.day)]); st.bag.honey = 0; }
    st.bag.honey = 2; const { coins } = st; o.sells = [window.buy('m-honey', 'yours').done, st.bag.honey, st.coins - coins]; delete st.bag.honey; o.none = window.COUNTERS['m-honey'].has(window.Farm3DBridge.counter.now()).some((l) => l.id === 'yours'); return o;
  });
  expect(r.on).toBe(10); expect(r.jars.length).toBeGreaterThan(4); for (const [day, season] of r.jars) { expect((day - 10) % 4, `day ${day}`).toBe(0); expect(season).not.toBe('winter'); } expect(r.sells).toEqual([true, 1, 24]); expect(r.none).toBe(false); expect(page.broke).toEqual([]);
});

for (const [name, width, height] of [['a small phone', 320, 568], ['one held sideways', 740, 360]]) test(`on ${name} there is room for the list and for the two of them`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage(); await inKhoni(page);
  for (const id of ['m-spice', 's-khachapuri', 's-flowers']) {
    expect(await upTo(page, id), id).toBe('counter'); await page.locator('#actionPrompt').tap(); await expect(list(page)).toBeVisible();
    const r = () => page.evaluate(async (k) => { await window.pictures(3); const s = window.Farm3DScene; const { seller, buyer } = window.theirs(k); const b = document.getElementById('counter').getBoundingClientRect(); const [right, bottom] = b.width > innerWidth * 0.8 ? [innerWidth, b.top] : [b.left, innerHeight]; return [buyer, seller].every((p) => { const q = s.onScreen(p.x, 1.5, p.z); return q.ahead && q.x > 4 && q.x < right - 4 && q.y > 4 && q.y < bottom - 4; }); }, id);
    await expect.poll(r, { timeout: 30_000, message: id }).toBe(true); await list(page).getByRole('button', { name: 'Leave the counter' }).tap();
  }
});
