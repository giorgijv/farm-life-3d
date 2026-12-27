import { test, expect } from '@playwright/test';

/* What comes of having something done along the main road of Khoni (deeds.js): hair and
   boots that are to be seen, a rose that grows, the bank, the post, the paper, a book.
   That each line of the lists can be bought is in counter.spec.js, and that one can get
   to them in khonirooms.spec.js. Here it is what happens after that, from day to day. */

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 5000, day: 10, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'rich', 'tycoon'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** The hour stands still, and `day` goes on when it is told to. */
async function load(page, save = {}, level = 'simple') {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async (coins) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.itIs = st.hour; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.coins = coins; window.st = st; // and nothing is paid for being so many days old
    const { COUNTERS } = await import('./counters.js');
    /* Bought, off the list as it is at that moment. */
    window.buy = (shop, line) => { const it = COUNTERS[shop].has(b.counter.now()).find((l) => l.id === line); return b.counter.buy(it.price, it.does); };
    /* So many days on, one at a time, and each of them looked at. */
    const seen = () => new Promise((done) => { const wait = () => (st.kept.seen === st.day || !Object.keys(st.kept).length ? done() : setTimeout(wait, 40)); wait(); });
    window.daysOn = async (n) => { await seen(); for (let i = 0; i < n; i += 1) { st.day += 1; await seen(); } };
  }, save.coins ?? 5000);
}

test('what is kept of it is looked through when it is loaded, whatever is in there', async ({ page }) => {
  await load(page, { kept: { hair: { cut: 9, colour: -1, beard: 'yes' }, boots: { until: 'x' }, roses: [3, 'x', -4, 5, 6, 7, 8, 9], post: { what: 'cow', back: 2 }, bank: { in: 1e12, owes: 'all', by: null }, book: {}, nothing: 5, looks: 12.7, candles: { day: 9, up: 99, down: -2 }, ticket: 'yes', cases: 1e9, plays: 2.5, seat: null, stall: Infinity, name: '  <i>Any   farm at all, and a good deal more than that' } });
  const kept = await page.evaluate(() => { window.Farm3DBridge.counter.now(); return structuredClone(window.st.kept); });
  // There is such a cut, such a colour, and a beard or none.
  const { cut, colour, beard } = kept.hair; expect([0, 1, 2]).toContain(cut); expect([0, 1, 2, 3, 4]).toContain(colour); expect([0, 1]).toContain(beard); expect(kept.boots).toBeUndefined(); expect(kept.roses).toEqual([3, 5, 6, 7]); expect(kept.post).toBeUndefined();
  expect(kept.bank ?? { in: 5000 }).toEqual({ in: expect.any(Number) }); expect(kept.bank?.in ?? 0).toBeLessThanOrEqual(5000); expect(kept).not.toHaveProperty('nothing'); expect(page.broke).toEqual([]);
  // Three candles are the most, there are six things in the museum, and a board is only so long.
  expect(kept).toMatchObject({ candles: { day: 9, up: 3, down: 0 }, cases: 63, plays: 2, name: 'iAny farm at all, and' }); for (const k of ['ticket', 'seat', 'stall']) expect(kept, k).not.toHaveProperty(k);
  for (const bad of [null, 7, 'x', []]) expect(await page.evaluate((k) => { window.st.kept = k; return typeof window.Farm3DBridge.counter.now().hair.cut; }, bad), String(bad)).toBe('number');
});

for (const farmer of ['female', 'male']) test(`hair is cut and dyed, and boots are put on, and all of it is to be seen (${farmer})`, async ({ page }) => {
  await load(page, { farmer, clock: 'quick' }, 'medium');
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); }); await page.waitForFunction(() => window.Farm3DScene.herLooks().figure, null, { timeout: 60_000 });
  const looks = () => page.evaluate(async () => { for (let i = 0; i < 4; i += 1) await new Promise(requestAnimationFrame); return window.Farm3DScene.herLooks(); });
  const was = await looks(); expect(was.figure.boots).toBe(0); const cuts = [was.figure.cut]; const colours = [String(was.figure.hair)]; const wood = [was.doll['farmer-hair']];
  for (let i = 0; i < 2; i += 1) { expect(await page.evaluate(() => window.buy('k-salon', 'cut').done)).toBe(true); cuts.push((await looks()).figure.cut); }
  expect(new Set(cuts).size).toBe(3); expect(await page.evaluate(() => window.buy('k-salon', 'cut').done)).toBe(true); expect((await looks()).figure.cut).toBe(cuts[0]); // and round again
  for (let i = 0; i < 4; i += 1) { await page.evaluate(() => window.buy('k-salon', 'colour')); const l = await looks(); colours.push(String(l.figure.hair)); wood.push(l.doll['farmer-hair']); }
  expect(new Set(colours).size).toBe(5); expect(new Set(wood).size).toBe(5);
  expect(await page.evaluate(() => window.buy('k-shoes', 'boots').done)).toBe(true); const shod = await looks(); expect(shod.figure.boots).toBe(farmer === 'male' ? 2 : 1); expect(shod.doll['farmer-boots']).not.toBe(was.doll['farmer-boots']);
  const list = await page.evaluate(async () => (await import('./counters.js')).COUNTERS['k-salon'].has(window.Farm3DBridge.counter.now()).map((l) => l.id)); expect(list.includes('beard')).toBe(farmer === 'male');
  if (farmer === 'male') { const chin = was.figure.beard; await page.evaluate(() => window.buy('k-salon', 'beard')); expect((await looks()).figure.beard).toBeGreaterThan(chin + 0.3); await page.evaluate(() => window.buy('k-salon', 'beard')); expect((await looks()).figure.beard).toBe(chin); }
  // It is all still there when the game is opened again.
  await page.evaluate(() => { window.buy('k-salon', 'cut'); window.saveState?.(); }); const kept = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).kept, SAVE_KEY); expect(kept.hair).toMatchObject({ cut: 1, colour: 4 }); expect(kept.boots.until).toBe(30); expect(page.broke).toEqual([]);
});

test('boots are three weeks of quicker feet, new soles two more, and it is said when they let the water in', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(async () => {
    const pace = () => Math.round(window.Farm3DBridge.pace() * 100) / 100; const o = { plain: pace(), none: window.buy('k-shoes', 'mend').done };
    window.buy('k-shoes', 'boots'); o.on = pace(); o.twice = window.buy('k-shoes', 'boots').done; await window.daysOn(20); o.last = pace(); o.mended = window.buy('k-shoes', 'mend').done; await window.daysOn(14); o.still = pace(); o.quiet = window.told.some((t) => t.includes('let the water in')); await window.daysOn(1); o.gone = pace(); return o;
  });
  expect(r).toEqual({ plain: 1, none: false, on: 1.08, twice: false, last: 1.08, mended: true, still: 1.08, quiet: false, gone: 1 });
  await expect.poll(() => page.evaluate(() => window.told.filter((t) => t.includes('let the water in')).length)).toBe(1);
});

test('the bazaar pays more to somebody who is well turned out, the day after a line in the paper, and at a stall of one’s own', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(async () => {
    // The dearest there is, so that a twentieth of it is not lost in the rounding.
    const pays = () => Object.keys(GOODS).map((k) => bazaarPrice(k)).reduce((a, b) => a + b, 0); const { day } = window.st; const at = (n) => { window.st.day = day + n; return pays(); }; const o = {}; const plain = [0, 1, 2].map(at); window.st.day = day;
    window.buy('k-salon', 'set'); o.set = [0, 1, 2].map((n) => at(n) / plain[n]); window.st.day = day; window.st.kept = {}; window.buy('k-shoes', 'shine'); o.shine = [0, 1].map((n) => at(n) / plain[n]); window.st.day = day; window.st.kept = {};
    window.buy('k-post', 'notice'); o.notice = [0, 1, 2].map((n) => at(n) / plain[n]); window.st.day = day; window.st.kept = {};
    window.buy('k-townhall', 'stall'); o.stall = [0, 1, 2].map((n) => at(n) / plain[n]); return o; // and that is for good
  });
  const near = (list, want) => list.forEach((v, i) => expect(v, `${list}`).toBeCloseTo(want[i], 1.6)); near(r.set, [1.05, 1.05, 1]); near(r.shine, [1.05, 1]); near(r.notice, [1, 1.1, 1]); near(r.stall, [1.1, 1.1, 1.1]);
});

test('a rose is planted by the path, grows, and is in flower in a week: and from then on there is a bunch every week', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(-7, 11)); const look = async () => { for (let i = 0; i < 4; i += 1) await new Promise(requestAnimationFrame); return s.nino7().bought.map((b) => ({ ...b, in: s.khoniHit(b.x, b.z, 0.1)?.id ?? s.khoniHit(b.x, b.z, 0.1) })); };
    const o = { before: await look() }; window.buy('k-flowers', 'pot'); [o.first] = await look(); await window.daysOn(3); window.buy('k-flowers', 'pot'); o.third = await look(); await window.daysOn(3); o.sixth = await look(); o.bag6 = window.st.bag.flowers ?? 0; await window.daysOn(1); o.seventh = await look(); o.bag7 = window.st.bag.flowers;
    await window.daysOn(3); o.bag10 = window.st.bag.flowers; await window.daysOn(4); o.bag14 = window.st.bag.flowers; for (let i = 0; i < 2; i += 1) window.buy('k-flowers', 'pot'); o.more = window.buy('k-flowers', 'pot'); o.all = (await look()).length; return o;
  });
  expect(r.before).toEqual([]); expect(r.first).toMatchObject({ flowers: false, in: 'rose' }); expect(r.first.tall).toBeLessThan(0.45); expect(r.third).toHaveLength(2); expect(r.third[0].tall).toBeGreaterThan(r.first.tall + 0.2); expect(r.sixth[0].flowers).toBe(false); expect(r.seventh[0]).toMatchObject({ flowers: true }); expect(r.seventh[0].tall).toBeGreaterThan(1); expect(r.seventh[1].flowers).toBe(false);
  expect([r.bag6, r.bag7, r.bag10, r.bag14]).toEqual([0, 1, 2, 3]); expect(r.more).toMatchObject({ done: false, says: expect.stringContaining('no more room') }); expect(r.all).toBe(4); expect(page.broke).toEqual([]);
});

test('salt hurries whatever has eaten by a quarter, once a day; and leaf mould goes in with the next four beds', async ({ page }) => {
  const fed = Date.now() - 1000; const cow = { id: 1, name: 'A', state: 'producing', feedAt: fed, starvesAt: null, starvingWarned: false, legacy: false };
  await load(page, { cows: [cow] });
  const r = await page.evaluate(() => {
    const c = window.st.cows[0]; const was = c.feedAt; const o = { done: window.buy('k-pharmacy', 'salt').done, by: (was - c.feedAt) / animalProduceTime(ANIMALS.cow, c), again: window.buy('k-pharmacy', 'salt').done };
    window.st.day += 1; c.state = 'hungry'; o.hungry = window.buy('k-pharmacy', 'salt').done; window.buy('k-flowers', 'mould'); window.st.selectedSeed = 'carrot'; for (let i = 0; i < 5; i += 1) window.plantSeed(i); o.dug = window.st.plots.slice(0, 5).map((p) => !!p.dug); return o;
  });
  expect(r).toEqual({ done: true, by: expect.closeTo(0.25, 3), again: false, hungry: false, dug: [true, true, true, true, false] });
});

test('the almanac says every morning for two weeks what the sky then does', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(async () => {
    const { showers } = await import('./weather.js'); const { says } = window.buy('k-books', 'almanac'); const out = []; const first = window.told.length;
    for (let i = 0; i < 15; i += 1) { await window.daysOn(1); await new Promise((f) => setTimeout(f, 60)); const { day } = window.st; const said = window.told.slice(first).filter((t) => t.startsWith('📖')).length; out.push({ day, wet: showers(day, seasonOn(day)).length > 0, said }); }
    return { says, out, texts: window.told.filter((t) => t.startsWith('📖')), storm: nextHurricaneDay() };
  });
  expect(r.says).toMatch(/^Tomorrow: .+ storm/);
  // They come one after another, so far apart that each can be read; the first is there at once.
  expect(r.texts[0]).toMatch(/^📖 The almanac, for today: /); expect(/Rain|rain|Snow/.test(r.texts[0])).toBe(r.out[0].wet);
  const all = await page.evaluate(async () => { const { skyOf } = await import('./deeds.js'); const { showers } = await import('./weather.js'); const wrong = []; for (let d = 1; d < 120; d += 1) for (const season of ['spring', 'summer', 'autumn', 'winter']) { const wet = showers(d, season); const said = skyOf(d, season); if (/^(Heavy rain|Rain|Snow) from/.test(said) !== wet.length > 0 || (wet.length && !said.includes(`${String(Math.floor(wet[0][0])).padStart(2, '0')}:00`))) wrong.push([d, season, said]); } return wrong; }); expect(all).toEqual([]);
});

test('a parcel is answered in three days, and there is never nothing in it', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(async () => {
    const o = {}; window.buy('k-post', 'parcel'); o.second = window.buy('k-post', 'chest').done; await window.daysOn(2); o.early = window.st.bag.tangerine ?? 0; await window.daysOn(1); o.small = window.st.bag.tangerine; window.st.bag = {}; o.next = window.buy('k-post', 'chest').done; await window.daysOn(3); o.big = window.st.bag.tangerine; o.seed = window.st.seedBag.greens; o.on = !!window.st.kept.post; return o;
  });
  expect(r).toEqual({ second: false, early: 0, small: 3, next: true, big: 5, seed: 4, on: false });
  await expect.poll(() => page.evaluate(() => window.told.filter((t) => t.startsWith('✉️ From the sea')).length), { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
});

test('the bank: what is put by grows a little every night, and what is borrowed they come for', async ({ page }) => {
  await load(page, { coins: 1000 });
  const r = await page.evaluate(async () => {
    const { st } = window; const o = {}; window.buy('k-bank', 'more'); o.put = [st.coins, st.kept.bank.in]; await window.daysOn(1); o.night = st.kept.bank.in; await window.daysOn(9); o.ten = st.kept.bank.in; window.buy('k-bank', 'fetch'); o.fetched = [st.coins, st.kept.bank.in]; const left = st.kept.bank.in; window.buy('k-bank', 'all'); o.all = [st.coins === 600 + left, st.kept.bank ?? null];
    st.coins = 0; window.buy('k-bank', 'loan'); o.lent = st.coins; o.twice = window.Farm3DBridge.counter.buy(0, { borrow: 1 }).done; await window.daysOn(7); o.week = [st.coins, st.kept.bank.owes]; st.coins = 200; await window.daysOn(1); o.came = [st.coins, st.kept.bank.owes]; st.coins = 500; await window.daysOn(1); o.rest = [st.coins, st.kept.bank ?? null];
    // And given back by oneself, before that.
    st.coins = 0; window.buy('k-bank', 'loan'); st.coins = 400; o.back = [window.buy('k-bank', 'loan').done, st.coins, st.kept.bank ?? null]; return o;
  });
  expect(r).toEqual({ put: [500, 500], night: 505, ten: expect.any(Number), fetched: [600, r.ten - 100], all: [true, null], lent: 300, twice: false, week: [300, 340], came: [20, 160], rest: [340, null], back: [true, 60, null] });
  expect(r.ten).toBeGreaterThanOrEqual(550); expect(r.ten).toBeLessThan(556);
});

test('a novel is read in bed, and it is a good day after it; by the clock of Khoni as well', async ({ page }) => {
  await load(page, { clock: 'khoni', hour: 20 });
  const r = await page.evaluate(() => { const { st } = window; window.itIs = 20; const pace = () => Math.round(window.Farm3DBridge.pace() * 100) / 100; const o = { done: window.buy('k-books', 'novel').done, evening: pace(), two: window.buy('k-books', 'novel').done }; st.day += 1; window.itIs = 9; o.morning = pace(); window.itIs = 17; o.afternoon = pace(); st.day += 1; window.itIs = 9; o.after = pace(); return o; });
  expect(r).toEqual({ done: true, evening: 1, two: false, morning: 1.15, afternoon: 1.15, after: 1 });
});

test('it is not in the first picture of a game that has nothing of it, and is there by itself in one that has', async ({ page, browser }) => {
  const got = []; page.on('request', (r) => { if (/\/(deeds|khonishops|roomkit)\.js/.test(r.url())) got.push(r.url()); });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, makeSave()]); await page.goto('/?graphics=simple'); await page.waitForFunction(() => !!window.Farm3DScene); await page.waitForTimeout(2500); expect(got).toEqual([]);
  const other = await (await browser.newContext({ serviceWorkers: 'block' })).newPage(); await other.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, makeSave({ kept: { bank: { in: 500 }, seen: 7 } })]); await other.goto('/?graphics=simple');
  await other.waitForFunction(() => window.Farm3DBridge?.getState().kept.seen === 10, null, { timeout: 30_000 }); expect(await other.evaluate(() => window.Farm3DBridge.getState().kept.bank.in)).toBe(515); await other.context().close();
});
