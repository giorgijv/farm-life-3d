/* For the winter: what comes off the trees in the yard (orchard.js), what is made of it at the
   stove (recipes.js, those with a jar), and the shelf that it stands on (larder.js). */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const [SPRING, SUMMER, AUTUMN, WINTER] = [3, 10, 17, 24]; // a day in each
const save = {
  coins: 100, day: SUMMER, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told', read: [] }, selectedSeed: null, unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1, inventory: { cucumber: 9, greens: 9, corn: 4 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, natureOn: false, volume: 0.7, onboarded: true, farmer: 'female',
};
async function load(page, more = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, farmerFedUntil: Date.now() + 15e4, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/'); await page.waitForFunction(() => window.Farm3DScene?.orchardState(), null, { timeout: 60_000 });
  await page.evaluate(async () => {
    const s = window.Farm3DScene; await s.solidsReady(); const plan = window.plan = await import('/plot.js'); if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    window.said = []; const b = window.Farm3DBridge; const say = b.announce; b.announce = (t) => { window.said.push(t); say(t); };
    /** At a tree, so far from it. */
    window.under = (sort, off = 0.6) => { const [, x, z] = plan.PLAN.fruit.find(([k]) => k === sort); const [a, c] = plan.lotToTown(x - off * 0.7, z + off * 0.7); s.putHerAt(a, c, plan.LOT.yaw); };
    window.below = (u, v, turn = 0) => { if (!s.interior()) s.enter('cellar'); s.putHerAt(...plan.houseToTown(u, v), plan.LOT.yaw + turn); };
    window.cook = (at) => new Promise((done) => {
      const key = (kind) => window.dispatchEvent(new KeyboardEvent(kind, { key: ' ', bubbles: true, cancelable: true })); const seen = []; let down = false;
      const t = setInterval(() => {
        const x = s.kitchenState(); if (seen.at(-1)?.k !== x.k || x.ready) seen.push(x); if (x.view !== 'work') { clearInterval(t); done(seen); return; } if (!x.ready) return;
        if (x.does === 'stir') { if (!down) key('keydown'); down = true; return; } if (down) { key('keyup'); down = false; } if (x.does !== 'fry' || x.p >= at) key('keydown');
      }, 60);
    });
  });
}
const prompt = (page) => page.locator('#actionPrompt'); const press = (page) => prompt(page).evaluate((b) => b.click());
const orchard = (page) => page.evaluate(() => window.Farm3DScene.orchardState());
const bag = (page) => page.evaluate(() => ({ ...window.Farm3DBridge.getState().bag })); const jars = (page) => page.evaluate(() => ({ ...window.Farm3DBridge.kept().jars }));

test('each tree is picked when there is something on it to be seen, and every one of them has its time', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async (days) => {
    const s = window.Farm3DScene; const b = window.Farm3DBridge; const { FRUITS } = await import('/nino7.js'); const out = {}; const seen = {};
    const when = { summer: ['summer'], autumn: ['autumn'], late: ['autumn', 'winter'] };
    for (const day of days) { b.getState().day = day; const is = b.currentSeason(); out[is] = s.orchardState().ripe; seen[is] = Object.keys(FRUITS).filter((k) => when[FRUITS[k].when].includes(is)); }
    return { out, seen, of: window.plan.PLAN.fruit.map(([k]) => k), known: Object.keys(b.kitchen.store().of) };
  }, [SPRING, SUMMER, AUTUMN, WINTER]);
  for (const season of ['spring', 'summer', 'autumn', 'winter']) expect([...got.out[season]].sort(), season).toEqual([...got.seen[season]].sort());
  expect(got.out.spring).toEqual([]); expect(got.out.winter).toEqual(['persimmon']); for (const sort of got.of) { expect(Object.values(got.out).some((l) => l.includes(sort)), sort).toBe(true); expect(got.known, sort).toContain(sort); }
});

test('cherries: up into the tree with the one hand and the bowl in the other, seen from the side; and once a day', async ({ page }) => {
  await load(page); await page.evaluate(() => window.under('cherry')); await expect(prompt(page)).toHaveAttribute('aria-label', /Pick some cherries/); await press(page);
  const seen = await page.evaluate(() => new Promise((done) => { const all = []; /* At every picture, and not by the clock: a slow machine is busy for longer than one of them takes. */ const look = () => { const o = window.Farm3DScene.orchardState(); if (o.on) all.push({ t: o.t, up: o.hands[1][1], bowl: o.hands[0][1], held: o.held, hid: document.getElementById('actionPrompt').hidden }); else if (all.length) { done(all); return; } requestAnimationFrame(look); }; look(); }));
  // Three times up over her head and down again, and there is more in the bowl each time; the other hand stays where it is.
  let went = 0; for (let i = 1; i < seen.length; i += 1) if (seen[i - 1].up < 1.7 && seen[i].up >= 1.7) went += 1; expect(went).toBe(3); expect(Math.max(...seen.map((s) => s.up))).toBeGreaterThan(1.9); expect(Math.min(...seen.map((s) => s.up))).toBeLessThan(1.35);
  for (const s of seen) { expect(s.bowl).toBeGreaterThan(1); expect(s.bowl).toBeLessThan(1.15); } expect(seen[0].held).toBeLessThan(2); expect(seen.at(-1).held).toBeGreaterThan(5); expect(seen.at(-2).hid).toBe(true);
  expect(await bag(page)).toEqual({ cherry: 2 }); expect(await page.evaluate(() => window.Farm3DBridge.kept().picked)).toEqual({ day: SUMMER, of: ['cherry'] }); expect(await page.evaluate(() => window.said.at(-1))).toMatch(/^🍒🍒 Into your bag/);
  await page.waitForTimeout(400); expect(await page.evaluate(() => window.Farm3DScene.reachable()?.sort ?? null)).toBe(null); expect((await orchard(page)).ripe).not.toContain('cherry'); expect((await orchard(page)).ripe).toContain('plum');
  await page.evaluate(() => { window.Farm3DBridge.getState().day += 1; }); await expect(prompt(page)).toHaveAttribute('aria-label', /Pick some cherries/); expect(page.broke).toEqual([]);
});

test('where the camera is when she picks: to the side of her, with the tree not before her', async ({ page }) => {
  await load(page); await page.evaluate(() => window.under('plum')); await expect(prompt(page)).toHaveAttribute('aria-label', /plums/); await press(page); await page.waitForFunction(() => window.Farm3DScene.orchardState().t > 1.9);
  const off = await page.evaluate(() => { const s = window.Farm3DScene; const me = s.farmerAt(); const c = s.cameraAt(); const [, x, z] = window.plan.PLAN.fruit.find(([k]) => k === 'plum'); const [a, b] = window.plan.lotToTown(x, z); const to = Math.atan2(a - me.x, b - me.z); const from = Math.atan2(c.x - me.x, c.z - me.z); const d = Math.abs(Math.atan2(Math.sin(from - to), Math.cos(from - to))); return d; });
  expect(off).toBeGreaterThan(1.1); // from the front it would be nought, and from behind her pi
  expect(off).toBeLessThan(2.5);
});

test('with a full bag she leaves them where they are, and whoever walks off in the middle has picked nothing', async ({ page }) => {
  await load(page, { bag: { cherry: 6 } }); await page.evaluate(() => window.under('cherry')); await expect(prompt(page)).toHaveAttribute('aria-label', /cherries/); await press(page); await expect.poll(() => page.evaluate(() => window.said.at(-1))).toMatch(/no more room/);
  expect((await orchard(page)).on).toBeNull(); expect(await bag(page)).toEqual({ cherry: 6 }); expect((await orchard(page)).ripe).toContain('cherry');
  await page.evaluate(() => { delete window.Farm3DBridge.getState().bag.cherry; }); await press(page); await page.waitForFunction(() => window.Farm3DScene.orchardState().t > 0.5); await page.keyboard.down('ArrowDown'); await page.waitForFunction(() => !window.Farm3DScene.orchardState().on); await page.keyboard.up('ArrowDown');
  expect(await bag(page)).toEqual({}); expect((await orchard(page)).ripe).toContain('cherry');
  // And one that has room for only the one of them takes the one.
  await page.evaluate(() => { window.Farm3DBridge.getState().bag.cherry = 5; window.under('cherry'); }); await expect(prompt(page)).toHaveAttribute('aria-label', /cherries/); await press(page); await page.waitForFunction(() => window.Farm3DBridge.getState().bag.cherry === 6, null, { timeout: 15_000 });
});

test('a tree that is touched is gone to, and picked when she is there', async ({ page }) => {
  await load(page, { day: AUTUMN });
  // Before the apples as they are looked at, from wherever there is nothing else to be touched between.
  const at = await page.evaluate(async () => {
    const s = window.Farm3DScene; const [, x, z] = window.plan.PLAN.fruit.find(([k]) => k === 'apple'); const [a, b] = window.plan.lotToTown(x, z); const pictures = async (n) => { for (let i = 0; i < n; i += 1) await new Promise((r) => requestAnimationFrame(r)); };
    for (let i = 0; i < 12; i += 1) {
      const to = (i * Math.PI) / 6; const [px, pz] = [a + Math.sin(to) * 2.6, b + Math.cos(to) * 2.6]; if (!s.putHerAt(px, pz, to + Math.PI)) continue; s.khoniStandBehind(px, pz, to + Math.PI + 0.3); await pictures(4);
      const all = s.touchable().filter((k) => k.ahead && k.seen); const t = all.find((k) => k.is === 'fruit' && k.id === 'apple'); if (t && t.x > 30 && t.x < 360 && t.y > 130 && t.y < 600 && !all.some((k) => k !== t && Math.hypot(k.x - t.x, k.y - t.y) < 90)) return [t.x, t.y];
    }
    return null;
  });
  expect(at).toBeTruthy(); await page.touchscreen.tap(...at);
  await expect.poll(() => page.evaluate(() => { window.Farm3DScene.walkOn(0.2); return window.Farm3DScene.orchardState().on ?? document.getElementById('actionPrompt').getAttribute('aria-label'); }), { timeout: 20_000 }).toMatch(/apple/);
  await page.waitForFunction(() => window.Farm3DBridge.getState().bag.apple === 2, null, { timeout: 20_000 });
});

test('what is between her and a tree: a house hides it, and its own leaves, a crown or somebody else’s tree do not', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const { Solids, plainSight } = await import('/khoni.js'); const from = { x: 0, y: 3, z: 0 }; const to = { x: 10, y: 2, z: 0 };
    const see = (fill, a = from) => { const [views, walls] = [new Solids(), new Solids()]; fill(views, walls); return plainSight(views, walls, a, to); };
    return { open: see(() => {}), itself: see((v, w) => { w.post(10, 0, 0.2, 2); v.box(10, 0, 3, 3, 0, 4, 'crown').y0 = 1; }), other: see((v, w) => { w.post(5, 0, 0.3, 3); v.box(5, 0, 3, 3, 0, 4, 'crown').y0 = 1; }), vines: see((v) => { v.box(5, 0, 4, 4, 0, 3, 'arbour').y0 = 2.3; }), house: see((v) => v.box(5, 0, 4, 4, 0.3, 6, 'house')), wall: see((v, w) => w.box(5, 0, 0.3, 6, 0, 4)), low: see((v, w) => w.box(5, 0, 0.3, 6, 0, 1)), under: see((v) => { v.box(5, 0, 3, 3, 0, 6, 'house').y0 = 4; }) };
  });
  expect(got).toEqual({ open: true, itself: true, other: true, vines: true, house: false, wall: false, low: true, under: true });
});

test('cherry jam: stoned, stirred, and taken off in time; the jars fill on the table, and then they are on the shelf and not in the bag', async ({ page }) => {
  await load(page, { bag: { cherry: 2, loaf: 1 } }); await page.evaluate(() => window.below(-3.15, -0.95, -Math.PI / 2)); await expect(prompt(page)).toHaveAttribute('aria-label', /Cook something/); expect(await page.evaluate(() => window.Farm3DScene.larderState().n)).toBe(0);
  await press(page); await expect(page.locator('#cook')).toBeVisible({ timeout: 15_000 });
  // What there is everything for is what one sees first.
  const order = await page.locator('.cook-dish').evaluateAll((l) => l.map((b) => [b.dataset.dish, b.classList.contains('cant')])); expect(order.slice(0, 3)).toEqual([['mchadi', false], ['pickles', false], ['jam', false]]); expect(order.slice(3).every(([, cant]) => cant)).toBe(true); expect(order.length).toBe(13);
  await page.locator('[data-dish="jam"]').click(); const seen = await page.evaluate(() => window.cook(0.7)); const step = (k) => seen.filter((s) => s.k === k && s.ready);
  expect(step(0)[0]).toMatchObject({ does: 'cut', at: 'table', jars: 0 }); expect(step(1)[0]).toMatchObject({ does: 'stir', at: 'stove', seen: { pot: true, pan: false } }); expect(step(3).at(-1)).toMatchObject({ does: 'fill', at: 'table', jars: 3, seen: { knife: false } });
  expect(seen.at(-1)).toMatchObject({ view: 'done', out: 2, n: 3 }); expect(await jars(page)).toEqual({ jam: 3 }); expect(await bag(page)).toEqual({ loaf: 1 }); await expect(page.locator('.cook-says')).toHaveText(/3 jars, and on to the shelf/); await expect(page.locator('.cook-eat')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.larderState().n)).toBe(3); await expect.poll(async () => (await page.evaluate(() => window.Farm3DScene.kitchenState())).jars).toBe(3); expect(page.broke).toEqual([]);
});

test('a shelf that is full of one sort takes no more of that; and another sort goes up as ever', async ({ page }) => {
  await load(page, { kept: { jars: { pickles: 4, jam: 3 } }, bag: { cherry: 2 } }); await page.evaluate(() => window.below(-3.15, -0.95, -Math.PI / 2)); await expect(prompt(page)).toHaveAttribute('aria-label', /Cook something/); await press(page); await expect(page.locator('#cook')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-dish="pickles"]')).toHaveClass(/cant/); await expect(page.locator('[data-dish="jam"]')).not.toHaveClass(/cant/); await page.locator('[data-dish="pickles"]').click({ force: true }); await expect(page.locator('.cook-says')).toHaveText(/no more room for those on your shelf/);
  await page.locator('[data-dish="tkemali"]').click({ force: true }); await expect(page.locator('.cook-says')).toHaveText('For tkemali there is not enough plums.'); // and it is said in words
});

test('the shelf by the kitchen door: every jar has its own place on the boards, is taken down into the bag, and goes back up', async ({ page }) => {
  await load(page, { kept: { jars: { pickles: 6, tkemali: 1, muraba: 4 } } }); await page.evaluate(() => window.below(-0.68, 0.84, 2.4)); await expect(prompt(page)).toHaveAttribute('aria-label', /What you have put by/);
  const on = await page.evaluate(() => { const { stand, n } = window.Farm3DScene.larderState(); const [x0, x1, z0, z1, h] = window.Farm3DScene.interior().stands.jams; return { n, h, all: Object.values(stand).flat(), within: Object.values(stand).flat().every(([x, y, z]) => x - 0.05 >= x0 && x + 0.05 <= x1 && z - 0.05 >= z0 && z + 0.05 <= z1 && y < h) }; });
  expect(on.n).toBe(11); expect(on.within).toBe(true); for (const [i, a] of on.all.entries()) for (const b of on.all.slice(0, i)) expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])).toBeGreaterThan(0.095);
  await press(page); await expect(page.locator('#counter')).toBeVisible({ timeout: 15_000 }); await expect(page.locator('.counter-line')).toHaveCount(3); const coins = await page.evaluate(() => window.Farm3DBridge.getState().coins); await page.locator('[data-id="tkemali"]').click();
  await expect(page.locator('[data-id="back"]')).toBeVisible(); await expect(page.locator('[data-id="tkemali"]')).toHaveCount(0); expect(await bag(page)).toEqual({ tkemali: 1 }); expect(await jars(page)).toEqual({ pickles: 6, muraba: 4 }); await expect.poll(() => page.evaluate(() => window.Farm3DScene.larderState().n)).toBe(10);
  await page.locator('[data-id="back"]').click(); expect(await bag(page)).toEqual({}); expect(await jars(page)).toEqual({ pickles: 6, tkemali: 1, muraba: 4 }); expect(await page.evaluate(() => window.Farm3DBridge.getState().coins)).toBe(coins);
  // And it is there in the morning.
  await page.evaluate(() => window.Farm3DBridge.commitSave()); const kept = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).kept.jars, SAVE_KEY); expect(kept).toEqual({ pickles: 6, tkemali: 1, muraba: 4 }); expect(page.broke).toEqual([]);
});

test('with nothing on it as yet, it says where one would have it from', async ({ page }) => {
  await load(page); await page.evaluate(() => window.below(-0.68, 0.84, 2.4)); await expect(prompt(page)).toHaveAttribute('aria-label', /What you have put by/); await press(page); await expect(page.locator('#counter')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.counter-says')).toHaveText(/Cherries and plums come off your own trees in summer/); await expect(page.locator('.counter-line')).toHaveCount(0);
});

test('in the winter the bazaar pays more for a jar, and no more for a bowl of soup', async ({ page }) => {
  await load(page);
  const got = await page.evaluate((days) => { const b = window.Farm3DBridge; const st = b.getState(); return days.map((day) => { st.day = day; return ['jam', 'soup'].map((k) => { st.bag = { [k]: 2 }; const f = fetches(); return b.khoni.dishes() / f / b.kitchen.store().of[k].pays / 2; }); }); }, [SUMMER, WINTER]);
  const [[jam, soup], [late, later]] = got; expect(jam).toBeGreaterThan(0.9); expect(jam).toBeLessThan(1.1); expect(soup).toBeGreaterThan(0.9); expect(soup).toBeLessThan(1.1); expect(later / soup).toBeGreaterThan(0.9); expect(later / soup).toBeLessThan(1.1); expect(late / jam).toBeGreaterThan(1.4); expect(late / jam).toBeLessThan(1.8);
});

test('what a save says about it is looked through first', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => { const { clean } = await import('/deeds.js'); return [clean({ jars: { jam: 3, soup: 4, tkemali: -1, chiri: 99, rubbish: 2 } }).jars, clean({ jars: 'x' }).jars, clean({ picked: { day: 4, of: ['cherry', 'melon', 3] } }).picked, clean({ picked: { of: ['cherry'] } }).picked]; });
  expect(got).toEqual([{ jam: 3, chiri: 6 }, undefined, { day: 4, of: ['cherry'] }, undefined]);
});
