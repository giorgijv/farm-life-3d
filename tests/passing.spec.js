import { test, expect } from '@playwright/test';

/* For whoever is only passing through Khoni (khoniway.js): the ticket office at the bus
   station and the guest house. That one gets into them and about in them is in
   khonirooms.spec.js, and that each line of their lists can be bought in counter.spec.js.
   Here it is what comes of it: a day in Kutaisi and the postcard from there (journey.js),
   a crate that goes there by itself, what nobody has come back for, and a night in a bed
   that somebody else has made. */

test.describe.configure({ timeout: 420_000 }); // a room is drawn at every step of it
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 900, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** In the town, at an hour that stands still: but if a good part of the day goes by at once, that it does. */
async function inKhoni(page, { hour = 12, level = 'simple', dots = 0.4, ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave({ hour, ...save })]);
  await page.addInitScript((d) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => d }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, dots);
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async ([h, coins]) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.st = st; window.itIs = h; const real = st.clock === 'khoni';
    Object.defineProperty(st, 'hour', { get: () => window.itIs, set(v) { if (!real && Math.abs(v - window.itIs) > 0.8) window.itIs = v; }, enumerable: true, configurable: true });
    window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.coins = coins;
    const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); s.khoniFolkOut(true); await s.roomsReady();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.into = async (id) => { if (s.interior()) s.leave(); const d = s.shopDoors().find((q) => q.id === id); s.putHerAt(d.x + d.out.x * 0.9, d.z + d.out.z * 0.9); if (!s.enter(id)) throw new Error(`${id} is shut`); await window.pictures(3); return s.interior().id; };
    /* Up to the counter with a touch on whoever is behind it, and what is then on the list. */
    window.toList = async () => {
      const { door } = s.interior(); s.putFarmerAt(door.inside.x, door.inside.z, Math.PI); await window.pictures(2); const t = s.touchable().find((q) => q.is === 'counter'); s.touchAt(t.x, t.y); const box = () => document.getElementById('counter');
      for (let i = 0; i < 160 && box()?.hidden !== false; i += 1) { s.walkOn(0.1); await window.pictures(1); }
      return Object.fromEntries([...document.querySelectorAll('.counter-line')].map((l) => [l.dataset.id, { name: l.querySelector('b').textContent, tells: l.querySelector('small').textContent, no: l.classList.contains('no') }]));
    };
    /* What there is at home in her arms, and the rest of it wherever it is. */
    window.carry = () => { b.load.unloadCar(); b.load.take(); return b.load.arms().map((g) => [g.key, g.qty]); };
    const { COUNTERS } = await import('./counters.js'); window.COUNTERS = COUNTERS; window.buy = (shop, line) => { const it = COUNTERS[shop].has(b.counter.now()).find((l) => l.id === line); return b.counter.buy(it.price, it.does); };
  }, [hour, save.coins ?? 900]);
}
const list = (page) => page.locator('#counter');
const card = (page) => page.locator('#postcard');
const into = (page, id) => page.evaluate((k) => window.into(k), id);
const press = (page, id) => list(page).locator(`.counter-line[data-id="${id}"]`).tap();
const now = (page) => page.evaluate(() => ({ hour: window.itIs, day: window.st.day, coins: window.st.coins, has: Object.values(window.st.inventory).reduce((a, b) => a + b, 0), in: window.Farm3DScene.interior()?.id ?? null, at: window.Farm3DScene.farmerAt(), kept: structuredClone(window.st.kept) }));
const goods = (more) => ({ ...makeSave().inventory, ...more });

for (const [clock, hour, back] of [['quick', 9.1, 15.1], ['khoni', 9.1, 9.1]]) test(`to Kutaisi with what she has in her arms, and back on the platform with the money for it (${clock === 'quick' ? 'six hours later' : 'and by the clock of Khoni no time at all'})`, async ({ page }) => {
  await inKhoni(page, { hour, clock, inventory: goods({ tomato: 30 }) }); expect(await page.evaluate(() => window.carry())).toEqual([['tomato', 24]]); await into(page, 'k-station');
  const { gate, here } = await page.evaluate(() => ({ gate: goodPrice('tomato'), here: bazaarPrice('tomato') * 24 })); const there = Math.round((gate * 5) / 3) * 24; expect(there).toBeGreaterThan(here * 1.2);
  const lines = await page.evaluate(() => window.toList()); expect(lines.kutaisi.tells).toContain(`The 24 things that you have with you fetch ${there}💰 there. At the bazaar it would be ${here}.`); if (clock === 'quick') expect(lines.kutaisi.tells).toContain('The one at 9:40, and you are back at about 16:00.');
  await press(page, 'kutaisi'); await expect(list(page).locator('.counter-says')).toContainText('Stand one'); await expect(card(page)).toBeVisible({ timeout: 30_000 });
  // It is all settled before the card is there to be read, and so nobody can lose it over that.
  const over = await now(page); expect(over.hour).toBeCloseTo(back, 5); expect(over).toMatchObject({ day: 10, coins: 900 - 14 + there, has: 6, in: null, kept: { trip: 10, trips: 1 } }); expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).coins, SAVE_KEY)).toBe(over.coins);
  await expect(card(page).getByRole('heading')).toHaveText('The Green Bazaar'); await expect(card(page).locator('.postcard-sold')).toHaveText(`Sold 24🍅 for ${there}💰.`); await expect(card(page).getByRole('img')).toHaveAttribute('aria-label', /Green Bazaar, in Kutaisi/);
  // Nobody hurries her; nothing goes on behind it, whatever she presses; and then she stands where one gets off.
  const { station } = await page.evaluate(() => { const { x, z } = window.Farm3DScene.khoniCentre().station; return { station: { x, z } }; }); expect(Math.hypot(over.at.x - station.x, over.at.z - station.z)).toBeLessThan(0.6);
  await page.keyboard.down('w'); await page.waitForTimeout(400); await page.keyboard.up('w'); const still = await now(page); expect(Math.hypot(still.at.x - over.at.x, still.at.z - over.at.z)).toBeLessThan(0.01); await expect(card(page)).toBeVisible();
  await card(page).getByRole('button', { name: 'Back to Khoni' }).tap(); await expect(card(page)).toHaveCount(0); await expect.poll(() => page.evaluate(() => window.told.some((t) => t.startsWith('🚌 Khoni again, and it is ')))).toBe(true);
  await expect.poll(() => page.evaluate(() => document.getElementById('sleepVeil').classList.contains('down'))).toBe(false);
  // Once a day.
  expect(await page.evaluate(() => window.buy('k-station', 'kutaisi'))).toMatchObject({ done: false, says: expect.stringContaining('It will still be there tomorrow') }); expect(page.broke).toEqual([]);
});

test('there are four postcards, one after another, each with something on it; and Escape puts one away', async ({ page }) => {
  await inKhoni(page, { hour: 8, coins: 500 }); const seen = [];
  for (let i = 0; i < 5; i += 1) {
    await page.evaluate((day) => { window.st.day = day; window.itIs = 8; window.buy('k-station', 'kutaisi'); }, 20 + i); await expect(card(page)).toBeVisible({ timeout: 30_000 });
    const r = await page.evaluate(() => {
      const c = document.querySelector('#postcard canvas'); const g = c.getContext('2d'); const { data } = g.getImageData(0, 0, c.width, c.height); const seenIt = new Set(); let empty = 0;
      for (let k = 0; k < data.length; k += 4 * 53) { seenIt.add(`${data[k] >> 4},${data[k + 1] >> 4},${data[k + 2] >> 4}`); if (data[k + 3] < 255) empty += 1; }
      return { name: document.querySelector('#postcard h2').textContent, colours: seenIt.size, empty, words: document.querySelector('.postcard-text').textContent.length, sold: !!document.querySelector('.postcard-sold') };
    });
    expect(r.colours, r.name).toBeGreaterThan(80); expect(r.empty, r.name).toBe(0); expect(r.words, r.name).toBeGreaterThan(120); expect(r.sold).toBe(false); seen.push(r.name);
    await page.keyboard.press(i % 2 ? 'Enter' : 'Escape'); await expect(card(page)).toHaveCount(0); await expect.poll(() => page.evaluate(() => document.getElementById('sleepVeil').classList.contains('down'))).toBe(false);
  }
  expect(new Set(seen.slice(0, 4)).size).toBe(4); expect(seen[4]).toBe(seen[0]); expect((await now(page)).kept).toMatchObject({ trip: 24, trips: 5 }); expect(page.broke).toEqual([]);
});

test('what is in the car goes along where that stands at the door, and does not where it stands somewhere else; and there is a last bus', async ({ page }) => {
  await inKhoni(page, { hour: 10, inventory: goods({ egg: 40 }) }); await into(page, 'k-station'); const { arms, car } = await page.evaluate(() => { const { load } = window.Farm3DBridge; return { arms: load.arms().length, car: load.car().length }; }); expect([arms, car]).toEqual([0, 1]);
  expect((await page.evaluate(() => window.toList())).kutaisi.tells).toContain('You have nothing with you to sell there.'); await page.keyboard.press('Escape'); await expect(list(page)).toBeHidden();
  await page.evaluate(async () => { const s = window.Farm3DScene; const d = s.shopDoors().find((q) => q.id === 'k-station'); s.putCarAt(d.x + d.out.x * 3.4, d.z + d.out.z * 3.4, 0); await window.pictures(2); });
  expect((await page.evaluate(() => window.toList())).kutaisi.tells).toContain('The 40 things that you have with you');
  // Whatever is handed over goes out of her arms first, and then out of the car; and what is laid at home after that is at home.
  expect(await page.evaluate(() => { const { st } = window; const where = () => Object.values(whereIs('egg')); const all = [where()]; load.arms.egg = 15; load.car.egg = 25; all.push(where()); partWith('egg', 30); all.push(st.inventory.egg, where()); partWith('egg', 10); st.inventory.egg = 6; all.push(where()); st.inventory.egg = 40; load.car.egg = 40; return all; })).toEqual([[0, 40, 0], [15, 25, 0], 10, [0, 10, 0], [0, 0, 6]]);
  // At half past two there is still one that one gets home from, and after that there is not. By the clock of Khoni it does not matter.
  const why = (h, clock = 'quick') => page.evaluate(([at, c]) => { window.itIs = at; window.st.clock = c; const it = window.COUNTERS['k-station'].has(window.Farm3DBridge.counter.now()).find((l) => l.id === 'kutaisi'); return window.Farm3DBridge.counter.whyNot(it.does); }, [h, clock]);
  expect(await why(14.3)).toBe(''); expect(await why(14.5)).toContain('none that brings you back today'); expect(await why(17, 'khoni')).toBe('');
  // And what is said of the times is what is on the board out there.
  const { bus, board } = await page.evaluate(async () => { const { BUS } = await import('./counters.js'); const { LEAVES } = await import('./station.js'); return { bus: BUS, board: LEAVES.find((l) => l.en === 'Kutaisi') }; }); expect(bus.from).toBe(board.from); expect(bus.every).toBe(board.every); expect(((bus.last - bus.from) * 60) % bus.every).toBeCloseTo(0, 6); expect(bus.last + bus.takes).toBeLessThan(20.5);
});

test('a crate goes there without her, one a day, and the money for it is there in the morning', async ({ page }) => {
  await inKhoni(page, { hour: 15, inventory: goods({ carrot: 10, egg: 30 }) }); await into(page, 'k-station'); expect((await page.evaluate(() => window.toList())).crate).toMatchObject({ no: true, tells: 'You have nothing in your arms that could be put in it.' });
  await page.keyboard.press('Escape'); const arms = await page.evaluate(() => window.carry()); expect(arms.reduce((n, [, q]) => n + q, 0)).toBe(24); const pays = await page.evaluate((all) => all.reduce((sum, [key, n]) => sum + n * Math.round(goodPrice(key) * 1.5), 0), arms);
  expect((await page.evaluate(() => window.toList())).crate.tells).toContain(`tomorrow morning there are ${pays}💰 for it`); await press(page, 'crate'); await expect(list(page).locator('.counter-says')).toContainText('your name on the lid');
  expect(await now(page)).toMatchObject({ coins: 895, has: 16, kept: { crate: { day: 10, pays } } }); expect(await page.evaluate(() => window.Farm3DBridge.load.arms())).toEqual([]);
  // Only one of them, however much there is; and it is hers however often the game is opened in between.
  await page.evaluate(() => window.carry()); expect(await page.evaluate(() => window.buy('k-station', 'crate'))).toMatchObject({ done: false, says: expect.stringContaining('on its way already') }); await page.evaluate(() => window.saveState()); expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).kept.crate, SAVE_KEY)).toEqual({ day: 10, pays });
  await page.evaluate(() => { window.st.day = 11; window.itIs = 7; }); await expect.poll(async () => (await now(page)).coins, { timeout: 30_000 }).toBe(895 + pays); expect((await now(page)).kept.crate).toBeUndefined(); expect(await page.evaluate((n) => window.told.some((t) => t.startsWith(`📦 The driver has been: ${n}💰`)), pays)).toBe(true);
  expect(await page.evaluate(() => window.buy('k-station', 'crate').done)).toBe(true); expect(page.broke).toEqual([]);
});

test('out of the lost property there is another thing every day, and only the one; and each of them is good for something', async ({ page }) => {
  await inKhoni(page, { hour: 12, coins: 5000 });
  const r = await page.evaluate(async () => {
    const { st } = window; const b = window.Farm3DBridge; const out = []; const what = () => JSON.stringify([st.bag, st.seedBag, st.quick, st.quiet, { ...st.kept, lost: 0, seen: 0 }]);
    for (let d = 40; d < 49; d += 1) { Object.assign(st, { day: d, bag: {}, seedBag: {}, quick: null, quiet: 0, kept: { seen: d } }); const it = () => window.COUNTERS['k-station'].has(b.counter.now()).find((l) => l.id === 'lost'); const { name, price } = it(); const was = what(); const got = window.buy('k-station', 'lost').done; const again = window.buy('k-station', 'lost'); out.push({ name, price, got, does: what() !== was, again: again.done, says: again.says, lost: st.kept.lost === d }); }
    return out;
  });
  for (const o of r) expect(o).toEqual({ name: o.name, price: o.price, got: true, does: true, again: false, says: 'That was all there is for today. Something else always turns up.', lost: true });
  expect(new Set(r.slice(0, 8).map((o) => o.name)).size).toBe(8); expect(r[8].name).toBe(r[0].name); for (const o of r) expect(o.price, o.name).toBeGreaterThan(5);
});

test('a night in the guest house: nobody hammers, there is breakfast, and one gets up beside the bed as if one had slept for two', async ({ page }) => {
  // Gela is at it tonight, and at home one would hear him.
  await inKhoni(page, { hour: 21, tales: { gela: { part: 0, on: 1, at: {} } }, farmerFedUntil: Date.now() + 1000 }); await page.evaluate(() => { window.st.farmerFedUntil = Date.now() + 60_000; }); await into(page, 'k-guesthouse');
  const early = await page.evaluate(() => { window.itIs = 18; const it = window.COUNTERS['k-guesthouse'].has(window.Farm3DBridge.counter.now())[0]; const why = window.Farm3DBridge.counter.whyNot(it.does); window.itIs = 21; return why; }); expect(early).toContain('the night begins at eight');
  // Nobody pays for it twice who presses twice.
  await page.evaluate(() => window.toList()); await press(page, 'night'); await expect(list(page).locator('.counter-says')).toContainText('second blanket'); expect(await page.evaluate(() => window.buy('k-guesthouse', 'night'))).toMatchObject({ done: false, says: 'It is all made up for you already.' });
  await expect.poll(() => page.evaluate(() => window.told.find((t) => t.includes('Good morning!')) ?? null), { timeout: 30_000 }).toMatch(/Good morning! It is 0\d:00, day 11, and you have had breakfast already/);
  const r = await now(page); expect(r).toMatchObject({ day: 11, coins: 860, in: 'k-guesthouse' }); expect(r.hour).toBeGreaterThan(4.9); expect(r.hour).toBeLessThan(8.1); await expect(list(page)).toBeHidden();
  // Beside the bed, where there is room to stand; and from there one gets out again.
  const beside = await page.evaluate(() => { const s = window.Farm3DScene; const i = s.interior(); const { x, z } = s.farmerAt(); const { bed } = i.pieces; return { off: Math.hypot(Math.max(bed.minX - x, 0, x - bed.maxX), Math.max(bed.minZ - z, 0, z - bed.maxZ)), free: !s.blocked(x, z) }; }); expect(beside.off).toBeLessThan(0.6); expect(beside.free).toBe(true);
  const way = await page.evaluate(async () => { const s = window.Farm3DScene; const { door } = s.interior(); s.goTo(door.inside.x, door.inside.z); for (let k = 0; k < 120 && s.interior(); k += 1) { s.walkOn(0.1); const { x, z } = s.farmerAt(); if (Math.hypot(x - door.inside.x, z - door.inside.z) < 0.5) return 'there'; if (k % 10 === 0) await window.pictures(1); } return s.interior() ? 'stuck' : 'out'; }); expect(way).not.toBe('stuck');
  // Quicker until the evening, as after a book; and not hungry.
  const then = await page.evaluate(() => { const b = window.Farm3DBridge; const { st } = window; const o = { fed: (st.farmerFedUntil - Date.now()) / farmerMealMs() }; o.pace = Math.round(b.pace() * 100) / 100; window.itIs = 19.9; o.late = Math.round(b.pace() * 100) / 100; window.itIs = 20.2; o.gone = Math.round(b.pace() * 100) / 100; return o; }); expect(then).toMatchObject({ pace: 1.15, late: 1.15, gone: 1 }); expect(then.fed).toBeGreaterThan(0.95); expect(page.broke).toEqual([]);
});

test('by the clock of Khoni nobody is sent to bed there either: breakfast now, and a good morning tomorrow', async ({ page }) => {
  await inKhoni(page, { hour: 16, clock: 'khoni' }); await into(page, 'k-guesthouse');
  const r = await page.evaluate(() => { const b = window.Farm3DBridge; const { st } = window; const { day } = st; st.farmerFedUntil = Date.now(); const o = { done: window.buy('k-guesthouse', 'night').done, fed: Math.round((st.farmerFedUntil - Date.now()) / farmerMealMs()), again: window.buy('k-guesthouse', 'night').done, hour: st.hour, day: st.day - day }; const pace = (d, h) => { st.day = day + d; window.itIs = h; return Math.round(b.pace() * 100) / 100; }; o.next = [pace(1, 8), pace(1, 19), pace(2, 8)]; return o; });
  expect(r).toEqual({ done: true, fed: 1, again: false, hour: 16, day: 0, next: [1.15, 1.15, 1] }); await page.waitForTimeout(3200); expect(await page.evaluate(() => document.getElementById('sleepVeil').classList.contains('down'))).toBe(false); // and it does not get dark over it
});

test('what is on the table there goes by the hour, and a bath is seen to do one good', async ({ page }) => {
  await inKhoni(page, { hour: 8 });
  const r = await page.evaluate(() => { const b = window.Farm3DBridge; const { st } = window; const at = (h) => { window.itIs = h; const it = window.COUNTERS['k-guesthouse'].has(b.counter.now()).find((l) => l.id === 'table'); return [it.name, it.does.feed]; }; const o = { table: [6, 10.9, 11, 16.9, 17, 21.9, 23].map(at) }; window.itIs = 12; const pays = () => bazaarPrice('aubergine') * 1000 + bazaarPrice('pumpkin'); const plain = pays(); o.bath = window.buy('k-guesthouse', 'bath').done; o.more = pays() > plain; o.pace = Math.round(b.pace() * 100) / 100; o.again = window.buy('k-guesthouse', 'bath').done; st.day += 1; o.tomorrow = pays() > plain; return o; });
  expect(r.table.map(([name]) => name.split(',')[0])).toEqual(['Breakfast', 'Breakfast', 'Tea out of the samovar', 'Tea out of the samovar', 'Supper', 'Supper', 'Tea out of the samovar']); expect(r).toMatchObject({ bath: true, more: true, pace: 1.1, again: false });
});

test('by day there is a garden outside its windows, and at night there is the night', async ({ page }) => {
  await inKhoni(page, { hour: 12 }); await into(page, 'k-guesthouse');
  const dark = (h) => page.evaluate(async (at) => { window.itIs = at; await window.pictures(3); return window.Farm3DScene.interiorLights().moved?.dark ?? null; }, h);
  expect(await dark(12)).toBeLessThan(0.1); expect(await dark(23)).toBeGreaterThan(0.9); expect(await dark(9)).toBeLessThan(0.1); expect(page.broke).toEqual([]);
});

test('neither the trip nor the rooms are fetched before they are wanted, and they are there without a net', async ({ page }) => {
  const got = []; page.on('request', (r) => { const m = r.url().match(/\/(journey|khoniway)\.js/); if (m) got.push(m[1]); }); await inKhoni(page, { hour: 9 }); expect(got.filter((k) => k === 'journey')).toEqual([]);
  await page.evaluate(() => window.buy('k-station', 'kutaisi')); await expect(card(page)).toBeVisible({ timeout: 30_000 }); expect(got.filter((k) => k === 'journey')).toEqual(['journey']);
  const { sw, html } = await page.evaluate(async () => ({ sw: await (await fetch('sw.js')).text(), html: await (await fetch('index.html')).text() })); for (const f of ['journey', 'khoniway', 'kiosks', 'presents', 'hive']) { expect(sw, f).toContain(`./${f}.js`); expect(html, f).not.toContain(`${f}.js`); }
});

for (const [name, width, height] of [['a small phone', 320, 568], ['one held sideways', 740, 360], ['the smallest there is, sideways', 568, 320], ['a table', 1280, 800]]) test(`the postcard on ${name}: all of it can be read, and the way back is under the thumb`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 1000, serviceWorkers: 'block' })).newPage(); await inKhoni(page, { hour: 9, inventory: goods({ tomato: 24 }) }); await page.evaluate(() => { window.carry(); window.buy('k-station', 'kutaisi'); });
  await expect(card(page)).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(700);
  const r = await page.evaluate(() => { const box = document.getElementById('postcard'); const b = box.getBoundingClientRect(); const go = box.querySelector('.postcard-go'); const text = box.querySelector('.postcard-text'); const pic = box.querySelector('canvas').getBoundingClientRect(); const scrolls = [box, text].filter((e) => e.scrollHeight > e.clientHeight + 1).length; go.scrollIntoView({ block: 'nearest' }); const q = go.getBoundingClientRect(); return { in: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, go: q.top >= 0 && q.bottom <= innerHeight && q.height >= 48, wide: box.scrollWidth <= box.clientWidth + 1, pic: +(pic.width / pic.height).toFixed(2), big: pic.width, scrolls }; });
  expect(r).toMatchObject({ in: true, go: true, wide: true, pic: 1.5 }); expect(r.big).toBeGreaterThan(200); expect(r.scrolls).toBeLessThanOrEqual(1); await card(page).getByRole('button').tap(); await expect(card(page)).toHaveCount(0);
});
