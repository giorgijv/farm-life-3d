import { test, expect } from '@playwright/test';

/* What there is over the counters: the list (counter.js), what is on it (counters.js),
   and what each thing on it does (DOES in script.js). */

const SAVE_KEY = 'farmLife3dSave_v1';
const SHOPS = { bakery: 'Nana', cafe: 'Lia', restaurant: 'Tornike', pharmacy: 'Manana', grocer: 'Vazha' };
const makeSave = (more = {}) => ({
  coins: 5000, day: 10, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'rich', 'tycoon'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** The hour stands still, unless there is something about it that is to move. */
async function load(page, save = {}, { still = true, whole = false } = {}) {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.goto('/?graphics=simple');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async ([stop, coins]) => {
    const st = window.Farm3DBridge.getState(); const { hour } = st; if (stop) Object.defineProperty(st, 'hour', { get: () => hour, set() {}, enumerable: true, configurable: true });
    const show = window.showToast; window.toldSoFar = []; window.showToast = (m) => { window.toldSoFar.push(m); show(m); };
    await window.Farm3DScene.solidsReady(); window.Farm3DScene.toOldFarm(); st.coins = coins; // and not what the day brought besides
  }, [still, save.coins ?? 5000]);
  if (whole) await page.evaluate(() => document.body.classList.contains('whole') || document.getElementById('wholeBtn').click());
}
/** In at the door and up to the counter. */
const goIn = (page, id) => page.evaluate(async (shop) => {
  const s = window.Farm3DScene; if (s.interior()) s.leave(); if (!s.enter(shop)) throw new Error(`${shop} is shut`);
  const z = s.interior().counterZone; s.putFarmerAt((z.minX + z.maxX) / 2, (z.minZ + z.maxZ) / 2, Math.PI);
}, id);
const list = (page) => page.locator('#counter');
const open = async (page, id) => {
  await goIn(page, id); const prompt = page.locator('#actionPrompt');
  await expect(prompt).toContainText('See what there is'); await prompt.click(); await expect(list(page)).toBeVisible();
};
const state = (page, ...keys) => page.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, structuredClone(window.Farm3DBridge.getState()[k])])), keys);

test('there is somebody behind every counter, and none of it is fetched before the first', async ({ page }) => {
  const got = []; page.on('request', (r) => { if (/\/counters?\.(js|css)/.test(r.url())) got.push(r.url()); });
  await load(page); expect(got).toEqual([]);
  for (const [id, who] of Object.entries(SHOPS)) {
    await open(page, id);
    await expect(list(page).getByRole('heading')).toHaveText(await page.evaluate(() => window.Farm3DScene.interior().name));
    await expect(list(page).locator('.counter-says')).toContainText(`${who}: “`);
    expect(await list(page).locator('.counter-line').count()).toBeGreaterThanOrEqual(3);
    // Away from the counter, and it is put down.
    await page.evaluate(() => { const s = window.Farm3DScene; const z = s.interior().counterZone; s.putFarmerAt((z.minX + z.maxX) / 2, z.maxZ + 1.2, 0); });
    await expect(list(page)).toBeHidden();
  }
  expect(got).toHaveLength(3);
});

test.describe('On the first visit, with nothing put by yet', () => {
  test.use({ serviceWorkers: 'block' });
  test('a line that drops while the list is coming does not shut the shop: it is there at the next touch', async ({ page }) => {
    let asked = 0; await page.route('**/counter.js', (route) => { asked += 1; return asked === 1 ? route.abort('connectionreset') : route.continue(); });
    await load(page); await goIn(page, 'bakery'); /* and it is asked for as soon as she is in */ await expect.poll(() => asked).toBe(1); const prompt = page.locator('#actionPrompt'); await expect(prompt).toContainText('See what there is');
    // Whoever is at the counter touches it again, and does not begin the game again. It may be a while coming; and once it is there, there is no button to touch.
    await expect(async () => { if (!(await list(page).isVisible())) await prompt.click({ timeout: 2000 }); await expect(list(page)).toBeVisible({ timeout: 3000 }); }).toPass({ timeout: 30_000 }); expect(asked).toBeGreaterThan(1);
  });
});

test('whatever is on a list does something, for those who need it; and is not sold to those who do not', async ({ page }) => {
  await load(page);
  const r = await page.evaluate(async () => {
    const { COUNTERS } = await import('./counters.js'); const { counter } = window.Farm3DBridge; const st = window.Farm3DBridge.getState(); const out = []; let so = null; await counter.ready(); const { load } = window.Farm3DBridge;
    // And of the houses that are anybody's one for each thing that is made in them, which between them have all there is off the stove.
    const { settle, listed } = await import('./households.js'); const made = new Map(); for (const h of settle(Array.from({ length: 125 }, (_, i) => [`h-${i}`, { kind: 'oda', x: i * 90, z: 0 }])).values()) if (!made.has(h.make)) { made.set(h.make, h); listed(h); }
    let hour = 11; Object.defineProperty(st, 'hour', { get: () => hour, set() {}, enumerable: true, configurable: true });
    const need = () => {
      const now = Date.now();
      Object.assign(st, { coins: 5000, bag: {}, seedBag: {}, quick: null, quiet: 0, read: 0, torch: false, farmerFedUntil: now - 1000, dogs: [{ id: 2, state: 'hungry', feedAt: null, starvesAt: now + 5000, starvingWarned: false, shiftHours: null }],
        chickens: [{ id: 1, name: 'A', state: 'hungry', feedAt: null, starvesAt: now + 5000, starvingWarned: false, legacy: false }] });
      Object.assign(st, { compost: 0, cows: [{ id: 3, name: 'B', state: 'producing', feedAt: now - 1000, starvesAt: null, starvingWarned: false, legacy: false }], kept: { boots: { until: st.day + 2 }, bank: { in: 1000 }, ...(so === 'owes' && { bank: { in: 1000, owes: 340, by: st.day + 3 } }), ...(so === 'bees' && { hive: 5 }), seen: st.day } });
      // Something in her arms that somebody could want of her: more milk than she can carry. And the hour that a bed is made up for.
      if (so === 'bees') st.bag.honey = 1; load.unloadCar(); Object.assign(st.inventory, { milk: 30, wool: 7 }); load.take(); hour = so === 'night' ? 21 : 11;
      st.tales.zhuzhuna = { part: 0, on: st.day, at: {}, want: null, away: null, gossip: st.day }; // and she has said something about her today
      Object.assign(st.plots[0], { crop: 'carrot', plantedAt: now / 1000 - 1e6, spoilsAt: now + 5000, rotten: false }); counter.now(); // which looks through what is kept, before it is compared
    };
    const seen = () => { const { coins, ...rest } = structuredClone({ coins: st.coins, bag: st.bag, seedBag: st.seedBag, quick: st.quick, quiet: st.quiet, read: st.read, torch: st.torch, dog: [st.dogs[0].state, st.dogs[0].shiftHours], fed: st.farmerFedUntil > Date.now(), hen: [st.chickens[0].state, st.chickens[0].starvesAt], cow: st.cows[0].feedAt, compost: st.compost, kept: st.kept, bed: st.plots[0].spoilsAt, store: st.inventory }); return { coins, rest: JSON.stringify(rest) }; };
    const once = { owes: 'loan', bees: 'yours', night: 'night' }; // what is only there if one owes something, keeps bees, or is there late
    for (const [id, c, how] of [...Object.entries(COUNTERS), ['k-bank', COUNTERS['k-bank'], 'owes'], ['m-honey', COUNTERS['m-honey'], 'bees'], ['k-guesthouse', COUNTERS['k-guesthouse'], 'night']]) for (const line of (so = how ?? null, need(), c.has(counter.now())).map((l) => l.id).filter((l) => (how ? l === once[how] : l !== 'night'))) {
      need(); const it = c.has(counter.now()).find((l) => l.id === line); if (it.write !== undefined) it.does = { name: 'Three Roses' };
      st.coins = it.price - 1; const { rest } = seen(); const short = counter.buy(it.price, it.does); const poor = !it.price || (!short.done && short.says.includes('1💰') && st.coins === it.price - 1 && seen().rest === rest);
      need(); const before = seen(); const said = counter.buy(it.price, it.does); const after = seen();
      const o = { of: `${id} ${line}`, done: said.done, paid: before.coins - after.coins === it.price - (it.gives ?? 0), does: before.rest !== after.rest || said.says.length > 10, tells: it.tells.length > 20, poor };
      // Over and over, until there is no use for any more of it: and then no coin is taken.
      let n = 0; while (n < 60 && counter.buy(0, it.does).done) n += 1; st.coins = 5000; const { coins } = st; const no = counter.buy(it.price, it.does); o.enough = n < 60 && !no.done && no.says.length > 10 && st.coins === coins;
      out.push(o);
    }
    return out;
  });
  expect(r.length).toBeGreaterThanOrEqual(168); // five shops in Farm City, and in Khoni fourteen, eight in the open, eleven that are nobody's shop, four where somebody lives round number seven, and twenty who make something
  for (const o of r) expect(o).toEqual({ of: o.of, done: true, paid: true, does: true, tells: true, enough: true, poor: true });
});

test('one touch buys a line of it, and it is said what came of it', async ({ page }) => {
  await load(page, { coins: 60, farmerFedUntil: Date.now() + 30_000 }); await open(page, 'bakery');
  const line = (what) => list(page).locator('.counter-line', { hasText: what });
  await expect(list(page).locator('.counter-purse')).toHaveText('60💰 in your purse');
  await line('One for the road').click();
  await expect(list(page).locator('.counter-purse')).toHaveText('30💰 in your purse, and 1 🍞 in the bag');
  expect(await state(page, 'coins', 'bag')).toEqual({ coins: 30, bag: { loaf: 1 } });
  await line('A loaf, still warm').click(); expect((await state(page, 'coins')).coins).toBe(2);
  // Not enough for that; and it says so, in so many words, and to those who cannot see it.
  await expect(line('Tea and a scone')).toHaveAttribute('aria-disabled', 'true');
  await line('Tea and a scone').click({ force: true }); // which a thumb does, whatever it is told
  await expect(list(page).locator('.counter-says')).toHaveText('That is 12💰 more than you have.');
  expect((await state(page, 'coins')).coins).toBe(2);
  await expect(list(page).locator('.counter-says')).toHaveAttribute('role', 'status');
  // It is kept.
  await page.evaluate(() => window.saveState?.()); expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).bag, SAVE_KEY)).toEqual({ loaf: 1 });
});

test('it can be left as anything can: the cross, and Escape', async ({ page }) => {
  await load(page); await open(page, 'cafe'); const prompt = page.locator('#actionPrompt');
  await expect(prompt).toBeHidden(); // there is the list to press, and nothing else
  await list(page).getByRole('button', { name: 'Leave the counter' }).click(); await expect(list(page)).toBeHidden(); await expect(prompt).toBeVisible();
  await prompt.click(); await expect(list(page)).toBeVisible(); await page.keyboard.press('Escape'); await expect(list(page)).toBeHidden();
  expect(await page.evaluate(() => window.Farm3DScene.interior()?.id)).toBe('cafe'); // of the shop itself she is still in
  await prompt.click(); await expect(list(page)).toBeVisible();
  // And by its number, for whoever has keys to press.
  const { coins } = await state(page, 'coins'); await page.keyboard.press('1'); await expect.poll(async () => (await state(page, 'coins')).coins).toBe(coins - 12);
});

test('what is in the bag is eaten at the end of their strength, the least of it first', async ({ page }) => {
  await load(page, { bag: { loaf: 1, apple: 1, nothing: 3, dinner: -2 }, seedBag: { carrot: 999, straw: 2 }, quick: { by: 9, until: 'x' } });
  expect(await state(page, 'bag', 'seedBag', 'quick', 'quiet')).toEqual({ bag: { apple: 1, loaf: 1 }, seedBag: { carrot: 24 }, quick: null, quiet: 0 });
  const starve = () => page.evaluate(() => { const st = window.Farm3DBridge.getState(); st.farmerFedUntil = Date.now() - 50; });
  await starve(); await expect.poll(async () => (await state(page, 'bag')).bag, { timeout: 15_000 }).toEqual({ loaf: 1 });
  expect(await page.evaluate(() => window.toldSoFar.filter((m) => m.includes('there was an apple in the bag')).length)).toBe(1);
  await starve(); await expect.poll(async () => (await state(page, 'bag')).bag, { timeout: 15_000 }).toEqual({});
  expect((await state(page, 'gameOver')).gameOver).toBeFalsy();
  // And with nothing in it, it is as it always was.
  await starve(); await expect.poll(() => page.evaluate(() => window.toldSoFar.some((m) => /exhausted/i.test(m))), { timeout: 15_000 }).toBe(true);
});

test('seed by the bag is sown before any is bought, and the button says so', async ({ page }) => {
  await load(page, { coins: 300 }); const seed = await page.evaluate(async () => {
    const { COUNTERS } = await import('./counters.js'); const { counter } = window.Farm3DBridge; const line = COUNTERS.grocer.has(counter.now()).find((l) => l.id === 'seed'); counter.buy(line.price, line.does);
    const [key] = Object.keys(line.does.seeds); return { key, price: line.price, cost: CROPS[key].seedCost };
  });
  expect(seed.price).toBe(seed.cost * 5); const left = 300 - seed.price;
  expect(await state(page, 'coins', 'seedBag', 'selectedSeed')).toEqual({ coins: left, seedBag: { [seed.key]: 6 }, selectedSeed: seed.key });
  // Six beds of it, and only the seventh is paid for.
  await page.evaluate(() => { for (let i = 0; i < 7; i += 1) window.plantSeed(i); });
  const after = await state(page, 'coins', 'seedBag', 'plots');
  expect(after.plots.filter((p) => p.crop === seed.key).length).toBe(7); expect(after.coins).toBe(left - seed.cost); expect(after.seedBag[seed.key] ?? 0).toBe(0);
});

test('a coffee is six hours of quicker feet, and wax for the ears a week of good mornings, by either clock', async ({ page }) => {
  await load(page, {}, { still: false });
  const r = await page.evaluate(() => {
    const b = window.Farm3DBridge; const st = b.getState(); const hour = (day, h) => { delete st.hour; st.day = day; Object.defineProperty(st, 'hour', { value: h, writable: true, enumerable: true, configurable: true }); }; const pace = () => Math.round(b.pace() * 100) / 100; const out = {};
    hour(10, 11); out.plain = pace(); b.counter.buy(12, { quick: { by: 0.15, hours: 6 } }); out.coffee = pace(); hour(10, 16.9); out.late = pace(); hour(10, 17.1); out.gone = pace();
    st.quick = null; st.clock = 'khoni'; hour(10, 20); b.counter.buy(24, { quiet: 7 }); out.evening = pace();
    out.mornings = Array.from({ length: 10 }, (_, i) => { hour(11 + i, 8); return pace(); }); hour(11, 12.1); out.noon = pace(); hour(11, 3); out.night = pace();
    st.clock = 'quick'; return out;
  });
  expect(r).toEqual({ plain: 1, coffee: 1.15, late: 1.15, gone: 1, evening: 1, mornings: [...Array(7).fill(1.1), 1, 1, 1], noon: 1, night: 1 });
});

for (const [name, width, height, whole = true] of [['held upright', 390, 780], ['small and old', 320, 568], ['on its side', 740, 360], ['small, on its side', 568, 320], ['with the page round it', 390, 780, false]]) {
  test(`on a phone, ${name}: all of it can be read and pressed, and she is still to be seen`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage();
    await load(page, { bag: { loaf: 2, apple: 4, dinner: 1 } }, { whole });
    for (const id of ['grocer', 'restaurant']) {
      await open(page, id); await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        // At the worst of times: hungry, at bedtime, and just being told something long.
        document.getElementById('farmerStrip').classList.add('tired', 'bedtime'); for (const e of document.querySelectorAll('.farmer-feed-btn')) { e.hidden = false; e.classList.remove('full'); } showToast('“Afternoon! What’s it for? No, tell me what it’s for, and I’ll tell you what you want. And then I’ll wrap it up.”');
        const box = document.getElementById('counter'); const b = box.getBoundingClientRect(); const listBox = box.querySelector('.counter-list'); const lines = [...box.querySelectorAll('.counter-line')];
        const last = lines.at(-1); last.scrollIntoView({ block: 'nearest' }); const at = last.getBoundingClientRect(); const over = document.elementFromPoint(at.left + at.width - 24, at.top + at.height / 2);
        const lying = new Set(); for (let u = 0.03; u < 1; u += 0.045) for (let v = 0.08; v < 1; v += 0.045) { const e = document.elementFromPoint(b.left + b.width * u, b.top + b.height * v); if (!box.contains(e)) lying.add(e?.id || e?.className || String(e)); }
        const s = window.Farm3DScene; const p = s.herOnScreen(1.2); const host = document.getElementById('farmScene').getBoundingClientRect();
        const m = document.getElementById('toast').getBoundingClientRect(); if (m.right > b.left + 1 && m.left < b.right - 1 && m.bottom > b.top + 1 && m.top < b.bottom - 1) lying.add(`what is told, ${[m.left, m.top, m.right, m.bottom].map(Math.round)} on ${[b.left, b.top].map(Math.round)}`);
        if (m.left < 0 || m.right > innerWidth || m.height > 150) lying.add(`what is told is ${Math.round(m.width)} by ${Math.round(m.height)}`);
        return { lying: [...lying], inside: (b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1) || [b.left, b.top, b.right, b.bottom, innerWidth, innerHeight, document.body.className], sideways: listBox.scrollWidth - listBox.clientWidth, low: Math.min(...lines.map((l) => l.offsetHeight)), cross: box.querySelector('.counter-shut').offsetWidth, last: last.contains(over) || `${over?.tagName} ${over?.id} ${over?.className}`,
          small: Math.min(...[...box.querySelectorAll('b, small, p, .counter-price')].map((e) => parseFloat(getComputedStyle(e).fontSize))), her: p && [host.left + p.x, host.top + p.y], box: [b.left, b.top] };
      });
      expect({ ...r, her: 0, box: 0 }).toEqual({ lying: [], inside: true, sideways: 0, low: expect.any(Number), cross: 48, last: true, small: expect.any(Number), her: 0, box: 0 });
      expect(r.low).toBeGreaterThanOrEqual(56); expect(r.small).toBeGreaterThanOrEqual(13);
      // In what is left of the picture, and not behind it.
      if (width < height) expect(r.her[1]).toBeLessThan(r.box[1] - 10); else expect(r.her[0]).toBeLessThan(r.box[0] - 10);
      // The way back puts it down, as it does whatever else is up; and she is in the shop still.
      if (id === 'grocer' && whole) await page.evaluate(() => history.back()); else await list(page).getByRole('button', { name: 'Leave the counter' }).tap();
      await expect(list(page)).toBeHidden(); expect(await page.evaluate(() => window.Farm3DScene.interior()?.id)).toBe(id);
    }
    await page.context().close();
  });
}
