/* Cooking in the half basement (cook.js), and what there is to be cooked (recipes.js):
   first as numbers, and then at the table and at the gas, with a thumb and with a key. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told', read: [] }, selectedSeed: null, unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1, inventory: { wheat: 9, corn: 5, greens: 9, tomato: 9, aubergine: 1, carrot: 9, pumpkin: 9, milk: 9, egg: 9, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, natureOn: false, volume: 0.7, onboarded: true, farmer: 'female',
};
/** Downstairs, in the middle of the kitchen, an arm's length from the gas. */
async function load(page, more = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, farmerFedUntil: Date.now() + 15e4, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async () => {
    const s = window.Farm3DScene; await s.solidsReady(); window.plan = await import('/plot.js'); if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    window.before = () => { s.enter('cellar'); s.putHerAt(...window.plan.houseToTown(-3.15, -0.95), window.plan.LOT.yaw - Math.PI / 2); }; window.before();
    window.said = []; const b = window.Farm3DBridge; const say = b.announce; b.announce = (t) => { window.said.push(t); say(t); };
    /** Done with the space bar to the end of it, or till step `k`: and what is in the pan is turned or taken off when it is `at` done. What there was to be seen is put down. */
    window.cook = (at, k = 99) => new Promise((done) => {
      const key = (kind) => window.dispatchEvent(new KeyboardEvent(kind, { key: ' ', bubbles: true, cancelable: true })); const seen = []; let down = false;
      const t = setInterval(() => {
        const x = s.kitchenState(); if (seen.at(-1)?.k !== x.k || x.ready) seen.push(x); if (x.view !== 'work' || (x.k >= k && x.ready)) { clearInterval(t); done(seen); return; } if (!x.ready) return;
        if (x.does === 'stir') { if (!down) key('keydown'); down = true; return; } if (down) { key('keyup'); down = false; } if (x.does !== 'fry' || x.p >= at) key('keydown');
      }, 60);
    });
  });
}
const state = (page) => page.evaluate(() => window.Farm3DScene.kitchenState());
const has = (page) => page.evaluate(() => { const b = window.Farm3DBridge; const s = b.kitchen.store(); return { bag: { ...s.bag }, ...Object.fromEntries(Object.keys(s.goods).map((k) => [k, s.have(k)])) }; });
const prompt = (page) => page.locator('#actionPrompt');
const begin = async (page) => { await expect(prompt(page)).toHaveAttribute('aria-label', /Cook something/); await expect(prompt(page)).toBeVisible(); await prompt(page).evaluate((b) => b.click()); await expect(page.locator('#cook')).toBeVisible({ timeout: 15_000 }); await page.locator('#cook').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished))); };
const dish = (page, id) => page.locator(`[data-dish="${id}"]`);

test('the dishes: what goes in is grown or sold here, what comes out can be eaten, and there is time to take it off', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const { RECIPES, judge, cameOut } = await import('/recipes.js'); const { goods, of, holds } = window.Farm3DBridge.kitchen.store(); const bad = [];
    for (const r of RECIPES) {
      for (const k of Object.keys(r.needs)) if (!goods[k]) bad.push([r.id, k]); for (const k of Object.keys(r.bag ?? {})) if (!of[k]) bad.push([r.id, k]);
      if (!(of[r.id]?.feeds > 0) || of[r.id].emoji !== r.emoji) bad.push([r.id, 'is not in the bag']); if (!(r.n[0] >= 1 && r.n[0] < r.n[1] && r.n[1] < r.n[2] && r.n[2] <= holds)) bad.push([r.id, 'how many']);
      if (!r.steps.some((s) => s.at === 'table') || !r.steps.some((s) => s.do === 'fry')) bad.push([r.id, 'steps']);
      for (const s of r.steps) { if (!s.says || (s.do === 'fry' ? !s.does : false)) bad.push([r.id, 'says nothing']); if (s.do === 'fry' && (s.good[1] - s.good[0]) * s.secs < 1.4) bad.push([r.id, 'no time', s.secs]); if (['cut', 'knead', 'fill'].includes(s.do) ? !(s.n > 2 && s.n < 13) : !(s.secs > 3 && s.secs < 12)) bad.push([r.id, 'long']); }
      const worth = Object.entries(r.needs).reduce((m, [k, n]) => m + n * goods[k].sellPrice, 0); if (!(worth > 0) && !r.bag) bad.push([r.id, 'for nothing']);
    }
    return { bad, ids: RECIPES.map((r) => r.id), at: [0.1, 0.4, 0.6, 0.8, 0.85, 0.98].map((p) => judge([0.55, 0.82], p)), worst: [cameOut([2, 2]), cameOut([2, 1]), cameOut([0, 2]), cameOut([])] };
  });
  expect(got.bad).toEqual([]); expect(got.at).toEqual([0, 1, 2, 2, 1, 0]); expect(got.worst).toEqual([2, 1, 0, 2]);
  // In this order for good: which of them have been cooked is kept by where they stand.
  expect(got.ids).toEqual(['mchadi', 'imeruli', 'soup', 'stew', 'pkhali', 'rolls', 'pie', 'pickles', 'tkemali', 'jam', 'compote', 'muraba', 'chiri']);
});

test('corn bread from the flour to the plate: at the table, then at the gas, and golden; and one of them is eaten there', async ({ page }) => {
  await load(page); const was = await has(page); await begin(page); await page.waitForFunction(() => window.Farm3DScene.kitchenState().stands === 'stove');
  // On her feet before it, with nothing to walk with or press but what is there.
  await page.waitForTimeout(600); const at = await page.evaluate(() => { const s = window.Farm3DScene; const [u, v] = window.plan.townToHouse(s.farmerAt().x, s.farmerAt().z); const shown = (q) => { const el = document.querySelector(q); return !!el && getComputedStyle(el).visibility !== 'hidden' && el.offsetParent !== null; }; return { u, v, on: [shown('.drive-stick'), shown('#actionPrompt'), shown('.town-map'), shown('.seed-bar')] }; });
  expect(Math.abs(at.u + 3.18), JSON.stringify(at)).toBeLessThan(0.06); expect(Math.abs(at.v + 0.545)).toBeLessThan(0.06); expect(at.on).toEqual([false, false, false, false]);
  await dish(page, 'mchadi').click(); await page.waitForFunction(() => window.Farm3DScene.kitchenState().ready); expect(await state(page)).toMatchObject({ stands: 'table', does: 'knead', at: 'table', dish: 'mchadi', seen: { board: true, dough: true, knife: false, pan: false, pot: false } });
  expect(await page.evaluate(() => window.Farm3DScene.farmerClip())).not.toMatch(/sit/i);
  const seen = await page.evaluate(() => window.cook(0.62)); const at2 = (k) => seen.filter((x) => x.k === k && x.ready).at(-1);
  expect(at2(1)).toMatchObject({ stands: 'stove', does: 'fry', seen: { pan: true, pot: false, dough: false } }); expect(seen.at(-1)).toMatchObject({ view: 'done', out: 2, n: 3 });
  // Her hands are over the board, in front of her, and not in it.
  for (const [x, y, z] of at2(0).hands) { expect(Math.abs(x)).toBeLessThan(0.2); expect(y).toBeGreaterThan(0.8); expect(y).toBeLessThan(1); expect(z).toBeGreaterThan(0.25); }
  await expect(page.locator('.cook-says')).toHaveText('Golden, all over! 3 of them.'); expect(await has(page)).toEqual({ ...was, corn: 3, bag: { mchadi: 3 } });
  const fed = () => page.evaluate(() => window.Farm3DBridge.getState().farmerFedUntil); const before = await fed(); await page.getByRole('button', { name: 'Eat one now' }).click(); expect((await has(page)).bag).toEqual({ mchadi: 2 }); await expect(page.locator('.cook-plate')).toHaveText('🥮🥮');
  expect(await fed() - before).toBeGreaterThan(2e4);
  await page.getByRole('button', { name: 'Something else' }).click(); await expect(dish(page, 'mchadi')).toContainText('3/2');
  await page.getByRole('button', { name: 'Step back' }).click(); await expect(page.locator('#cook')).toBeHidden(); await expect(prompt(page)).toHaveAttribute('aria-label', /Cook something/, { timeout: 10_000 }); await expect(prompt(page)).toBeVisible();
  expect(await page.evaluate(() => document.body.classList.contains('at-stove'))).toBe(false); expect(page.broke).toEqual([]);
  const kept = await page.evaluate(async () => { const { clean } = await import('./deeds.js'); const k = window.Farm3DBridge.kept(); return [k.cook, clean(k).cook, clean({ cook: { day: 2, of: 99, made: 1e9 } }).cook, clean({ cook: 'x' }).cook]; });
  expect(kept.slice(0, 2)).toEqual([{ day: 3, of: 0, made: 1 }, { day: 3, of: 0, made: 1 }]); expect(kept[2].of).toBeLessThan(16); expect(kept[2].made).toBeLessThan(65536); expect(kept[3]).toBeUndefined();
});

test('soup: cut on the board, stirred for as long as the button is held, and in the picture above what there is to press', async ({ page }) => {
  await load(page, { inventory: { ...save.inventory, carrot: 2 } }); await begin(page); await dish(page, 'soup').click(); const go = page.locator('.cook-do');
  await page.waitForFunction(() => window.Farm3DScene.kitchenState().ready); await expect(go).toHaveText('🔪 Cut'); const first = await state(page); for (let i = 0; i < 5; i += 1) await go.tap(); await page.waitForTimeout(200);
  const half = await state(page); expect(half.p).toBeCloseTo(0.5, 2); expect(half.bits).toBeGreaterThan(first.bits + 15); expect(half.whole).toBeLessThan(first.whole); expect(half.seen.knife).toBe(true);
  await page.evaluate(() => window.cook(0.7, 1)); await expect(go).toHaveText('🥄 Hold, and stir'); const box = await go.boundingBox();
  // Let alone, nothing comes of it; held, it goes round.
  const p0 = (await state(page)).p; await page.waitForTimeout(400); expect((await state(page)).p).toBe(p0);
  await page.evaluate(([x, y]) => document.querySelector('.cook-do').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y })), [box.x + 40, box.y + 30]);
  await page.waitForTimeout(900); const p1 = (await state(page)).p; expect(p1).toBeGreaterThan(p0 + 0.1); await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, bubbles: true })));
  await page.waitForTimeout(150); const p2 = (await state(page)).p; await page.waitForTimeout(300); expect((await state(page)).p).toBe(p2);
  const pot = await page.evaluate(() => { const s = window.Farm3DScene; const [x, z] = window.plan.houseToTown(-3.7, -0.545); return { ...s.onScreen(x, 1, z), top: document.getElementById('cook').getBoundingClientRect().top }; }); expect(pot.x).toBeGreaterThan(40); expect(pot.x).toBeLessThan(350); expect(pot.y).toBeGreaterThan(90); expect(pot.y).toBeLessThan(pot.top - 30);
  // Seen from inside the kitchen, from above the pot, and past her, not through her.
  const from = await page.evaluate(() => { const s = window.Farm3DScene; const c = s.cameraAt(); const h = s.farmerAt(); const [u, v] = window.plan.townToHouse(c.x, c.z); const [x, z] = window.plan.houseToTown(-3.7, -0.545); const d = Math.hypot(c.x - x, c.z - z); return { u, v, y: c.y, aside: Math.abs((h.x - x) * (c.z - z) - (h.z - z) * (c.x - x)) / d, d }; });
  expect(from.u, JSON.stringify(from)).toBeGreaterThan(-3.2); expect(from.v).toBeLessThan(-0.545); expect(from.y).toBeGreaterThan(1.6); expect(from.aside).toBeGreaterThan(0.24); expect(from.d).toBeGreaterThan(1.2); expect(from.d).toBeLessThan(3.2);
  const end = await page.evaluate(() => window.cook(0.7)); expect(end.at(-1)).toMatchObject({ view: 'done', n: 3 }); expect(end.find((x) => x.k === 2 && x.ready).seen).toMatchObject({ pot: true, in1: true, pan: false });
  expect(await has(page)).toMatchObject({ carrot: 0, greens: 8, tomato: 8, bag: { soup: 3 } });
  // And no more of it, for want of carrots: it says so, and nothing is begun.
  await page.getByRole('button', { name: 'Something else' }).click(); await expect(dish(page, 'soup')).toHaveAttribute('aria-disabled', 'true'); await dish(page, 'soup').click({ force: true }); await expect(page.locator('.cook-says')).toHaveText('For soup there is not enough carrot.'); expect((await state(page)).view).toBe('list');
});

test('left alone it is black, and there is less of it; put back in the middle, nothing has gone', async ({ page }) => {
  await load(page); const was = await has(page); await begin(page); await dish(page, 'mchadi').click(); await page.evaluate(() => window.cook(0.62, 1)); expect((await has(page)).corn).toBe(was.corn);
  await page.getByRole('button', { name: 'Put it back' }).click(); expect(await state(page)).toMatchObject({ view: 'list', dish: null }); expect(await has(page)).toEqual(was);
  await dish(page, 'mchadi').click(); const seen = await page.evaluate(() => window.cook(9)); expect(seen.at(-1)).toMatchObject({ view: 'done', out: 0, n: 1 }); expect(await has(page)).toEqual({ ...was, corn: 3, bag: { mchadi: 1 } }); await expect(page.locator('.cook-says')).toHaveText('Well. One of it can be eaten, if one scrapes.');
  // It had told her, in the words and in the colour of it.
  expect(await page.evaluate(() => window.Farm3DBridge.kept().cook)).toEqual({ day: 3, of: 0, made: 1 });
});

test('what lies in the car is not cooked with; six in the bag are enough; and a bag of walnuts is part of it', async ({ page }) => {
  await load(page, { bag: { mchadi: 4, walnuts: 1 }, inventory: { ...save.inventory, aubergine: 2, greens: 3 } }); await begin(page);
  await dish(page, 'mchadi').click({ force: true }); await expect(page.locator('.cook-says')).toHaveText(/some of those in your bag still/); await expect(dish(page, 'pkhali')).toContainText('3/4'); await expect(dish(page, 'rolls')).toHaveAttribute('aria-disabled', 'false');
  const car = await page.evaluate(() => { const { load: l, kitchen: k } = window.Farm3DBridge; const all = () => ['aubergine', 'pumpkin', 'milk'].map((g) => k.store().have(g)); const was = all(); l.take(); const arms = all(); const inArms = l.arms().map((g) => g.key); l.stow(); const gone = Object.fromEntries(l.car().map((g) => [g.key, g.qty])); const then = all(); l.unloadCar(); l.putBack(); return { was, arms, inArms, gone, then, back: all() }; });
  expect(car.inArms.length).toBeGreaterThan(0); expect(car.arms).toEqual(car.was); expect(car.back).toEqual(car.was); expect(car.then).toEqual(['aubergine', 'pumpkin', 'milk'].map((k, i) => car.was[i] - (car.gone[k] ?? 0))); expect(car.then).not.toEqual(car.was);
  const got = await page.evaluate(async () => { const { RECIPES } = await import('/recipes.js'); const k = window.Farm3DBridge.kitchen; const r = RECIPES.find((q) => q.id === 'rolls'); const n = [k.made(r, 3, 5), k.made(r, 3, 5)]; const s = k.store(); return { n, left: s.have('aubergine'), bag: { ...s.bag }, kept: window.Farm3DBridge.kept().cook }; });
  expect(got).toEqual({ n: [3, 0], left: 0, bag: { mchadi: 4, rolls: 3 }, kept: { day: 3, of: 5, made: 32 } });
});

test('at the bazaar what she has cooked is sold after the rest of it: the dearest first, and six a day', async ({ page }) => {
  await load(page, { bag: { mchadi: 3, rolls: 2, soup: 4, loaf: 1 }, inventory: { ...save.inventory, tomato: 3 } });
  const at = await page.evaluate(() => {
    const s = window.Farm3DScene; s.leave('cellar'); window.Farm3DBridge.load.take(); const { stalls } = s.khoniCentre(); s.putHerAt(stalls[0].buyer.x, stalls[0].buyer.z); s.khoniPeopleRun(20);
    for (const q of stalls) if (s.khoniSpots().some((k) => k.kind === 'sell' && k.by !== null && Math.hypot(k.x - q.seller.x, k.z - q.seller.z) < 0.1) && s.putHerAt(q.buyer.x, q.buyer.z, q.buyer.yaw)) { window.again = () => s.putHerAt(q.buyer.x, q.buyer.z, q.buyer.yaw); return s.khoniLife().target; }
    return null;
  });
  expect(at.what).toBe('sell'); await expect(prompt(page)).toHaveAttribute('aria-label', /Sell it all/); await prompt(page).evaluate((b) => b.click());
  await expect(prompt(page)).toHaveAttribute('aria-label', /Sell what you have cooked for \d+💰/); const says = Number((await prompt(page).getAttribute('aria-label')).match(/\d+/)[0]); const purse = () => page.evaluate(() => window.Farm3DBridge.getState().stats.totalCoinsEarned); const had = await purse();
  expect(says).toBe(await page.evaluate(() => { const { of } = window.Farm3DBridge.kitchen.store(); const f = fetches(); return 2 * Math.round(of.rolls.pays * f) + 4 * Math.round(of.soup.pays * f); }));
  // What she has earned, and not what is in her purse: the first sale of all has a prize to it.
  await prompt(page).evaluate((b) => b.click()); expect(await purse() - had).toBe(says); expect((await has(page)).bag).toEqual({ mchadi: 3, loaf: 1 }); expect(await page.evaluate(() => window.Farm3DBridge.kept().cook)).toMatchObject({ out: 3, n: 6 });
  await page.evaluate(() => window.again()); await page.waitForTimeout(300); await expect(prompt(page)).not.toHaveAttribute('aria-label', /cooked/);
  // The next morning somebody is hungry again; and what has been cooked is worth more than what went into it, if it was done well.
  await page.evaluate(() => { window.Farm3DBridge.getState().day += 1; window.again(); }); await expect(prompt(page)).toHaveAttribute('aria-label', /Sell what you have cooked/);
  const worth = await page.evaluate(async () => { const { RECIPES } = await import('/recipes.js'); const { goods, of } = window.Farm3DBridge.kitchen.store(); return RECIPES.filter((r) => !r.jar).map((r) => { const raw = Object.entries(r.needs).reduce((m, [k, n]) => m + n * goods[k].sellPrice * 1.25, 0) + 15 * (r.bag?.walnuts ?? 0); return [r.id, +(r.n[2] * of[r.id].pays / raw).toFixed(2), +(r.n[0] * of[r.id].pays / raw).toFixed(2)]; }); });
  for (const [id, well, badly] of worth) { expect(well, id).toBeGreaterThan(1.3); expect(well, id).toBeLessThan(1.75); expect(badly, id).toBeLessThan(0.62); }
  const kept = await page.evaluate(async () => { const { clean } = await import('./deeds.js'); return [clean({ cook: { day: 2, of: 1, made: 3, out: 2, n: 4 } }).cook, clean({ cook: { day: 2, of: 1, made: 3, out: 'x', n: 4 } }).cook]; }); expect(kept).toEqual([{ day: 2, of: 1, made: 3, out: 2, n: 4 }, { day: 2, of: 1, made: 3 }]);
});

test('it is smelt over the road: whoever is spoken to that day or the day after has something to say about it', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const { NEIGHBOURS } = await import('./neighbours.js'); const { speak } = await import('./sayings.js'); const n = { hour: 11, rain: 0, season: 'spring', ...window.Farm3DBridge.neighbours.now(false), day: 20, tales: {}, feast: null };
    const says = (id, heard, last = 19) => speak(id, { ...n, heard }, { met: 2, last, told: {}, heard: [] }, () => 0).en; const out = { same: [], not: [], all: Object.keys(NEIGHBOURS) };
    for (const id of out.all) { const now = says(id, { cooked: 20 }); if (now === says(id, { cooked: 19 }) && now !== says(id, {})) out.same.push(id); if (says(id, { cooked: 18 }) === now) out.not.push(id); } return out;
  });
  expect(got.same).toEqual(got.all); expect(got.not).toEqual([]); expect(await page.evaluate(() => window.Farm3DBridge.neighbours.now(false).heard?.cooked ?? null)).toBe(null);
});

test('touched from across the room she goes to it; and whoever walks off, or is out of the house, has done with it', async ({ page }) => {
  await load(page); await page.evaluate(() => window.Farm3DScene.putHerAt(...window.plan.houseToTown(-2.2, -2.2), 0)); await page.waitForTimeout(600);
  const [x, y] = await page.evaluate(() => { const t = window.Farm3DScene.touchable().find((k) => k.is === 'stove'); return [t.x, t.y]; }); await page.touchscreen.tap(x, y);
  await expect.poll(() => page.evaluate(() => { window.Farm3DScene.walkOn(0.2); return window.Farm3DScene.kitchenState().stands; }), { timeout: 20_000 }).toBe('stove'); await expect(page.locator('#cook')).toBeVisible({ timeout: 15_000 });
  await dish(page, 'mchadi').click(); await page.waitForTimeout(700); await page.keyboard.down('ArrowDown'); await expect(page.locator('#cook')).toBeHidden(); await page.keyboard.up('ArrowDown'); expect((await has(page)).corn).toBe(5);
  await page.evaluate(() => window.before()); await begin(page); await page.keyboard.press('Escape'); await expect(page.locator('#cook')).toBeHidden();
  await page.waitForFunction(() => !window.Farm3DScene.kitchenState().stands); await page.evaluate(() => window.before()); await begin(page); await dish(page, 'mchadi').click(); await page.evaluate(() => window.Farm3DScene.leave('cellar')); await expect(page.locator('#cook')).toBeHidden(); expect(page.broke).toEqual([]);
});

test('with no line to the rest of the world she is told; and the next time it is there', async ({ page }) => {
  await page.route('**/cook.js', (r) => r.abort()); await load(page); await expect(prompt(page)).toHaveAttribute('aria-label', /Cook something/); await prompt(page).evaluate((b) => b.click());
  await expect(prompt(page)).toHaveAttribute('aria-label', /Step back/, { timeout: 10_000 }); await expect.poll(() => page.evaluate(() => window.said.at(-1))).toMatch(/wants a line/); expect(await page.evaluate(() => document.body.classList.contains('at-stove'))).toBe(false);
  await prompt(page).evaluate((b) => b.click()); await expect(prompt(page)).toHaveAttribute('aria-label', /Cook something/, { timeout: 10_000 }); await page.unroute('**/cook.js'); await begin(page);
});

test('what it sounds like: a knife, dough, a pan and a pot are heard, none of them louder than it should be, and nothing at all where it is off', async ({ page }) => {
  await page.route('**/bare.html', async (r) => { const index = await (await page.request.get('/index.html')).text(); r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` }); }); await page.goto('/bare.html');
  const got = await page.evaluate(async () => {
    const { buildKitchenSounds } = await import('/cook.js'); const RATE = 22050; const out = {};
    const often = (d) => { const a = [...d.subarray(RATE / 2)].map(Math.abs).sort((p, q) => p - q); return a[a.length >> 1]; }; // what there is of it between the crackles
    const hear = async (does, volume = 0.7, as = (d) => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0)) => { const ctx = new OfflineAudioContext(1, RATE, RATE); const k = buildKitchenSounds(() => ({ ctx, volume })); does(k); for (let t = 0.05; t < 0.95; t += 0.05) ctx.suspend(t).then(() => { does(k, true); ctx.resume(); }); return as((await ctx.startRendering()).getChannelData(0)); };
    for (const n of ['cut', 'knead', 'turn', 'fill']) out[n] = await hear((k, later) => { if (!later) k[n](); }); out.packs = await hear((k, later) => { if (!later) k.fill(true); });
    out.fries = await hear((k) => k.heat(1, 0)); out.boils = await hear((k) => k.heat(0.15, 1)); out.off = await hear((k) => { k.cut(); k.heat(1, 1); }, 0); out.low = [await hear((k) => k.heat(1, 0), 0.7, often), await hear((k) => k.heat(0.15, 1), 0.7, often)]; return out;
  });
  for (const n of ['cut', 'knead', 'turn', 'fill', 'packs', 'fries', 'boils']) { expect(got[n], n).toBeGreaterThan(0.015); expect(got[n], n).toBeLessThan(0.3); } expect(got.off).toBe(0); for (const v of got.low) { expect(v).toBeGreaterThan(0.001); expect(v).toBeLessThan(0.05); }
});

for (const [w, h] of [[320, 568], [844, 390], [1280, 720]]) {
  test(`it fits ${w} × ${h}: nothing to press is small or out of the picture`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await load(page); await begin(page);
    const look = () => page.evaluate(() => ({ top: document.getElementById('cook').getBoundingClientRect().top, press: [...document.querySelectorAll('.cook-up, .cook-do, .cook-row button, .cook-dish')].filter((el) => el.offsetParent).map((el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, el.className]; }) }));
    const check = ({ top, press }, least) => { expect(press.length).toBeGreaterThanOrEqual(least); expect(top / h).toBeGreaterThan(0.45); for (const [l, t, r, b, what] of press) { expect(b - t, what).toBeGreaterThanOrEqual(43.5); expect(b, what).toBeLessThanOrEqual(h + 1); expect(t, what).toBeGreaterThanOrEqual(top - 1); if (!/cook-dish/.test(what)) { expect(l, what).toBeGreaterThanOrEqual(-1); expect(r, what).toBeLessThanOrEqual(w + 1); } } };
    check(await look(), 8); await dish(page, 'imeruli').click(); await page.waitForFunction(() => window.Farm3DScene.kitchenState().ready); check(await look(), 2); expect((await look()).press.find(([, , , , c]) => c === 'cook-do')).toBeTruthy();
  });
}
