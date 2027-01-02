import { test, expect } from '@playwright/test';

/* The story (STORY in script.js, and arrival.js): off the minibus at the bus
   station with a letter, through the town to number 7, the key, and the first
   day's work there, up to the first hen. */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 100, day: 1, hour: 9, clock: 'quick', clockAsked: true, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: false, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: false, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
const OLD = { onboarded: true, pasture: true, coins: 740, day: 12, subsidiesPaid: 99, unlockedAchievements: ['first_harvest', 'first_animal'], chickens: [{ id: 1, state: 'hungry', hungrySince: Date.now() / 1000 }], nextAnimalId: 2, stats: { totalHarvested: 90, totalCoinsEarned: 900 }, inventory: { wheat: 14, corn: 0, carrot: 6, pumpkin: 0, milk: 0, egg: 2, wool: 0 } };

/** A page with this save, or, with null, one nobody has ever played on. */
async function load(page, save = {}) {
  if (save) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
}
const now = (page) => page.evaluate(() => ({
  on: window.Farm3DBridge.story.on(), her: window.Farm3DScene.farmerAt(), ...window.Farm3DScene.arrival(),
  what: document.getElementById('storyNote').hidden ? null : document.getElementById('storyWhat').textContent,
  how: document.getElementById('storyHow').textContent, far: document.getElementById('storyFar').textContent,
}));
const state = (page) => page.evaluate(() => window.Farm3DBridge.getState());
const letter = (page) => page.locator('#letter');
const note = (page) => page.locator('#storyNote');
/** What of it is the letter: the rest of it is the way there. */
const post = (page) => page.locator('#storyPost');
/** Put down so far out from the narrow gate, on the street, looking in. */
const outside = (page, off) => page.evaluate((d) => { const s = window.Farm3DScene, { wicket, lot } = s.nino7(); return s.putHerAt(wicket.x + Math.sin(lot.yaw) * d, wicket.z + Math.cos(lot.yaw) * d, lot.yaw + Math.PI); }, off);
const goIn = (page) => page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-5.3, -9)); });

/** In a page: whether a point is on number 7's own ground. */
const withInside = (page) => page.addInitScript(() => {
  window.inside = (s, x, z) => { const { lot: { x: lx, z: lz, yaw } } = s.nino7(); const [a, b] = [x - lx, z - lz]; const [c, k] = [Math.cos(yaw), Math.sin(yaw)]; return Math.abs(a * c - b * k) < 13 && Math.abs(a * k + b * c) < 14; };
});
test.beforeEach(({ page }) => withInside(page));

test.describe('The arrival', () => {
  test('whoever has just been chosen gets off the minibus with a bag and a letter, and is told where to go', async ({ page }) => {
    await load(page, null);
    await page.locator('.farmer-option').first().click();
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.arrival().bag), { timeout: 30_000 }).toBe(true);
    const got = await now(page);
    // On the platform, with the minibus still standing there.
    expect(await page.evaluate(() => { const { x, z } = window.Farm3DScene.farmerAt(); return window.Farm3DScene.khoniPlaceName(x, z)?.id; })).toBe('station');
    expect(got.bus).toBe('here');
    expect(got.shut).toBe(true);
    // The letter says where, and there is a drawing of it with everything in it.
    await expect(letter(page)).toBeVisible({ timeout: 20_000 });
    await expect(letter(page)).toContainText('St. Nino Street, number 7');
    await expect(letter(page).locator('.letter-back')).toBeHidden();
    expect(await letter(page).locator('svg text').allTextContents()).toEqual(expect.arrayContaining(['Farm', 'grapes', 'garage', 'house', 'toilet', 'pig', 'cow', 'hens', 'yard', 'gate']));
    await expect(note(page)).toBeHidden();
    await expect(page.locator('#letterGo')).toBeFocused();
    await page.locator('#letterGo').click();
    await expect(letter(page)).toBeHidden();
    // Then it stays on the screen, with how far it is, and the map marks it.
    await expect(note(page)).toContainText('St. Nino Street, 7');
    await expect(page.locator('#storyFar')).toHaveText(/^[78]\d0 m/);
    const marks = await page.evaluate(() => { const s = window.Farm3DScene; return { marks: s.townMap().marks, wicket: s.nino7().wicket }; });
    expect(marks.marks.length).toBe(1);
    expect(Math.hypot(marks.marks[0].x - marks.wicket.x, marks.marks[0].z - marks.wicket.z)).toBeLessThan(0.1);
    // The page does not go on about seeds to somebody who has not got there.
    await expect(page.locator('#onboardingBanner')).toBeHidden();
    // Nearer is less far.
    await page.evaluate(() => { const s = window.Farm3DScene, g = s.khoniPlaces().find((p) => p.home && Math.hypot(p.x, p.z) < 60); s.putHerAt(g.x, g.z); });
    await expect(page.locator('#storyFar')).toHaveText(/^3\d0 m/);
  });

  test('anybody can be asked the way, says it by the streets there are, and asks for nothing', async ({ page }) => {
    test.setTimeout(120_000); // whoever is there has to be found first
    await load(page, { story: { at: 'way', first: true } });
    await expect.poll(async () => (await now(page)).way?.length ?? 0, { timeout: 30_000 }).toBeGreaterThan(300);
    const way = (await now(page)).way;
    expect(way.length).toBeLessThan(950);
    expect(way.turns.map((t) => t.name).filter(Boolean)).toEqual(['kakabadze', 'senaki', 'martvili', 'main', 'nino']);
    expect(way.said).toMatch(/main road.*St\. Nino Street is on the right/);
    await page.waitForFunction(() => window.Farm3DScene.khoniLife().said !== undefined, null, { timeout: 60_000 }); // what they speak in has come
    const heard = await page.evaluate(async () => {
      const s = window.Farm3DScene; const out = [];
      for (let k = 0; k < 400 && out.length < 6; k += 1) {
        s.khoniPeopleRun(0.4);
        const p = s.khoniPeople().who.find((q) => !q.passing && !q.onRoad && !out.some((o) => o.id === q.id));
        if (!p) continue;
        s.putHerAt(p.x + 0.9, p.z, -Math.PI / 2);
        await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
        const t = s.reachable();
        if (t?.what !== 'talk') continue;
        s.townAct(t);
        out.push({ id: p.id, label: t.label, said: s.khoniLife().said?.text, offer: s.reachable()?.what });
      }
      return out;
    });
    expect(heard.length).toBeGreaterThan(3);
    for (const h of heard) {
      expect(h.label).toMatch(/^💬 Ask .+ the way$/);
      expect(h.said).toMatch(/St\. Nino Street|iron gate/);
      expect(h.offer).not.toBe('accept');
    }
  });

  test('what is said is over when she has walked away from it, and not when she has only turned round', async ({ page }) => {
    await load(page, { story: { at: 'way', first: true } });
    await outside(page, 3);
    await expect(page.locator('#actionPrompt')).toContainText('Talk to Tsiala', { timeout: 30_000 });
    await page.locator('#actionPrompt').click();
    // How far from the gate, and whether the camera is on it.
    const got = await page.evaluate(async () => {
      const s = window.Farm3DScene; const { x, z } = s.nino7().wicket; const [a, b] = s.nino7At(0, 60); const n = Math.hypot(a - x, b - z); const [u, v] = [(a - x) / n, (b - z) / n]; const out = [];
      for (const [far, back] of [[6.8, true], [12, false], [12, true]]) { // between the trees in the yard over the road
        const [p, q] = [x + u * far, z + v * far]; const yaw = Math.atan2(u, v) + (back ? 0 : Math.PI);
        const stood = s.putHerAt(p, q, yaw); s.khoniStandBehind(p, q, yaw); for (let k = 0; k < 3; k += 1) await new Promise((r) => requestAnimationFrame(r));
        out.push([stood, s.khoniLife().said?.name ?? null]);
      }
      return out;
    });
    expect(got).toEqual([[true, 'Tsiala'], [true, 'Tsiala'], [true, null]]);
  });

  test('the gate is shut until the neighbour has given the key, and then it is her own', async ({ page }) => {
    await load(page, { story: { at: 'way', first: true } });
    await outside(page, 3);
    // As far as the gate, with the stick held at it, and no further.
    await page.evaluate(() => { const s = window.Farm3DScene, { lot } = s.nino7(); s.driveInYard(0, -1); return lot.id; });
    await page.waitForTimeout(2500);
    const shut = await page.evaluate(() => { const s = window.Farm3DScene; s.drive(0, 0); const { x, z } = s.farmerAt(); return { inside: inside(s, x, z), gates: s.nino7().gates.map((g) => g.open) }; });
    expect(shut.gates).toEqual([0, 0, 0]);
    expect((await now(page)).far).toMatch(/^Here/);
    await expect(page.locator('#actionPrompt')).toContainText('Talk to Tsiala', { timeout: 15_000 });
    // Somebody is there, an old woman, and it is she who has it.
    await expect.poll(() => page.evaluate(() => { window.Farm3DScene.khoniPeopleRun(0.5); const l = window.Farm3DScene.khoniLife(); return window.Farm3DScene.khoniPeople().who.find((p) => p.id === l.waiting)?.sort; }), { timeout: 15_000 }).toBe('bebia');
    await page.locator('#actionPrompt').click();
    const said = await page.evaluate(() => window.Farm3DScene.khoniLife().said);
    expect(said.name).toBe('Tsiala');
    expect(said.text).toContain('key');
    await expect.poll(async () => (await now(page)).on).toBe('vines');
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.nino7().gates[2].open), { timeout: 15_000 }).toBeGreaterThan(0.9);
    await expect(note(page)).toContainText('under the grapes');
    // She has been looking after a bed for them, and it is ripe.
    const s = await state(page);
    expect(s.plots.filter((p) => p.crop).map((p) => p.crop)).toEqual(['tomato']);
    // In at the farm, and the bag is put down.
    expect((await now(page)).bag).toBe(true);
    await goIn(page);
    await expect.poll(async () => (await now(page)).on).toBe('sow');
    await expect.poll(async () => (await now(page)).bag).toBe(false);
  });

  test('the minibus goes there too, as far as the gate', async ({ page }) => {
    await load(page, { story: { at: 'way', first: true } });
    const at = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      s.khoniBus('station');
      for (let k = 0; k < 400; k += 1) {
        const bus = s.khoniTraffic().cars.find((c) => c.why === 'stop');
        if (bus) { s.putHerAt(bus.x + 2, bus.z, 0); await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }); const t = s.reachable(); if (t?.what === 'ride') { s.townAct(t); return { label: t.label, ...s.farmerAt() }; } }
        s.khoniPeopleRun(1);
      }
      return null;
    });
    expect(at?.label).toContain('St. Nino Street');
    const r = await page.evaluate(({ x, z }) => { const s = window.Farm3DScene, { wicket } = s.nino7(); return { off: Math.hypot(x - wicket.x, z - wicket.z), inside: inside(s, x, z), on: window.Farm3DBridge.story.on() }; }, at);
    expect(r.off).toBeLessThan(5); expect(r.inside).toBe(false); expect(r.on).toBe('way');
  });

  test('somebody who closes it on the way is back at the bus station, and somebody in a hurry is at home', async ({ page }) => {
    await load(page, { story: { at: 'way', first: true } });
    await expect.poll(async () => (await now(page)).bag, { timeout: 30_000 }).toBe(true);
    await outside(page, 6);
    await page.reload();
    await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
    await expect.poll(async () => (await now(page)).far, { timeout: 30_000 }).toMatch(/[78]\d0 m/);
    await expect(letter(page)).toBeHidden(); // it has been read
    await post(page).click();
    await expect(letter(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(letter(page)).toBeHidden();
    expect((await now(page)).on).toBe('way');
    await post(page).click();
    await page.locator('#letterSkip').click();
    await expect.poll(async () => (await now(page)).on).toBe('sow');
    const got = await page.evaluate(() => { const s = window.Farm3DScene, { x, z } = s.farmerAt(); return { inside: inside(s, x, z), shut: s.arrival().shut, beds: window.Farm3DBridge.getState().plots.filter((p) => p.crop).length }; });
    expect(got).toEqual({ inside: true, shut: false, beds: 1 });
  });
});

test.describe('The first day', () => {
  test('goes from one thing to the next, to the first hen, and then it is over', async ({ page }) => {
    test.slow();
    await load(page, { story: { at: 'way', first: true } });
    await page.evaluate(() => window.Farm3DBridge.story.key());
    await goIn(page);
    await expect(note(page)).toContainText('Sow a bed');
    await page.locator('#seedBar .seed-btn').first().click();
    await page.evaluate(() => window.Farm3DBridge.runPlotIntent?.(1, 'plant') ?? (() => { const s = window.Farm3DBridge.getState(); s.plots[1].crop = 'wheat'; s.plots[1].plantedAt = Date.now() / 1000; })());
    await expect(note(page)).toContainText('Pick what’s ripe');
    await page.evaluate(() => window.Farm3DBridge.runPlotIntent(0, 'harvest'));
    await expect(note(page)).toContainText('Fetch it from the garage');
    expect((await state(page)).inventory.tomato).toBeGreaterThan(0);
    await page.evaluate(() => window.Farm3DBridge.load.take());
    await expect(note(page)).toContainText('Sell it at the bazaar');
    await expect(page.locator('#storyFar')).toHaveText(/\d0 m/);
    const before = (await state(page)).coins;
    const earned = await page.evaluate(() => window.Farm3DBridge.khoni.sell(false));
    // The back of the letter, with something in it for the straw.
    await expect(letter(page)).toBeVisible();
    await expect(letter(page)).toContainText('120 coins');
    await expect(letter(page).locator('.letter-plan')).toBeHidden();
    await expect(page.locator('#letterSkip')).toBeHidden();
    expect((await state(page)).coins).toBe(before + earned + 120);
    await page.locator('#letterGo').click();
    await expect(note(page)).toContainText('Make up the long house');
    // Once, however often it is opened again.
    await page.reload();
    await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
    await expect(note(page)).toContainText('Make up the long house');
    expect((await state(page)).coins).toBe(before + earned + 120);
    await expect(letter(page)).toBeHidden();
    await page.locator('.tab-btn[data-tab="animals"]').click();
    await page.locator('#buyPastureBtn').click();
    await page.locator('#buyChickenBtn').click();
    await expect.poll(async () => (await state(page)).story.at).toBe('told');
    await page.locator('.tab-btn[data-tab="farm"]').click();
    await expect(note(page)).toBeHidden();
    expect((await state(page)).chickens.length).toBe(1);
  });

  test('what has been done already is not asked for, in whatever order it was done', async ({ page }) => {
    await load(page, { story: { at: 'vines', first: true, picked: 0, earned: 0 }, pasture: true, stats: { totalHarvested: 3, totalCoinsEarned: 40 }, unlockedAchievements: ['first_harvest'], plots: Array.from({ length: 16 }, (_, i) => (i ? { crop: null, plantedAt: null } : { crop: 'pumpkin', plantedAt: Date.now() / 1000 })) });
    await goIn(page);
    await expect(note(page)).toContainText('Get the first hen');
    // And what was in the letter is there all the same.
    expect((await state(page)).coins).toBe(220);
  });

  test('without a town to do it in there is still the letter, and the first day', async ({ page }) => {
    await page.route('**/scene.js', (r) => r.abort());
    await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, makeSave({ story: { at: 'letter', first: true } })]);
    await page.goto('/');
    await expect(letter(page)).toBeVisible({ timeout: 25_000 });
    await page.locator('#letterGo').click();
    await expect(note(page)).toContainText('Sow a bed');
  });
});

test.describe('A farm that was here before', () => {
  test('is asked once, keeps everything it has, and is let alone when it says no', async ({ page }) => {
    await load(page, OLD);
    const card = page.locator('#storyCard');
    await expect(card).toBeVisible({ timeout: 20_000 });
    await expect(note(page)).toBeHidden();
    await expect(letter(page)).toBeHidden();
    expect((await now(page)).shut).toBe(false); // it is their own gate meanwhile
    const has = ({ coins, inventory, chickens, day }) => [coins, inventory, chickens.length, day];
    const before = has(await state(page));
    await page.locator('#storyNoBtn').click();
    await expect(card).toBeHidden();
    await page.reload();
    await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
    await page.waitForTimeout(1200);
    await expect(card).toBeHidden();
    expect(has(await state(page))).toEqual(before);
  });

  test('is known for one though it is older than there being anybody to choose', async ({ page }) => {
    const plots = makeSave().plots;
    const asked = (save) => page.evaluate((s) => window.migrateSave(s).story, { ...makeSave({ farmer: null }), ...save });
    await load(page);
    // A bed that was sown, something in the store, a cow, or a second day.
    expect(await asked({ plots: [{ crop: 'wheat', plantedAt: 1 }, ...plots.slice(1)] })).toBeNull();
    expect(await asked({ inventory: { wheat: 1 } })).toBeNull();
    expect(await asked({ cows: [{ id: 1, state: 'hungry', feedAt: null }] })).toBeNull();
    expect(await asked({ day: 2 })).toBeNull();
    // Nothing at all: somebody who looked in once, and went.
    expect(await asked({})).toMatchObject({ at: 'letter', first: true });
  });

  test('can arrive all the same, from wherever they are, and it ends at the beds', async ({ page }) => {
    const errand = { kind: 'fetch', good: 'egg', qty: 2, pay: 16, who: 'Levan', ka: 'ლევანი', sort: 'man', place: 'church', where: 'St. George’s' };
    await load(page, { ...OLD, story: { at: 'told' }, errand });
    await expect(page.locator('#errandNote')).toBeVisible({ timeout: 20_000 });
    const { coins } = await state(page);
    // Out in the country, in the car.
    await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); s.travel('country'); s.board(); });
    await page.locator('.tab-btn[data-tab="market"]').click();
    await page.locator('#storyAgainBtn').click();
    await expect.poll(async () => (await now(page)).bus, { timeout: 30_000 }).toBe('here');
    expect(await page.evaluate(() => ({ in: window.Farm3DScene.atWheel(), place: window.Farm3DScene.place() }))).toEqual({ in: false, place: 'khoni' });
    await expect(letter(page)).toBeVisible({ timeout: 20_000 });
    await page.locator('#letterGo').click();
    await expect(page.locator('#errandNote')).toBeHidden(); // one thing at a time
    await outside(page, 2);
    await expect(page.locator('#actionPrompt')).toContainText('Talk to Tsiala', { timeout: 15_000 });
    await page.locator('#actionPrompt').click();
    // The same errand, and whoever asked for it, waiting where they were.
    const place = await page.evaluate(() => ({ at: window.Farm3DScene.khoniLife().waitingAt, church: window.Farm3DScene.khoniPlaces().find((p) => p.id === 'church') }));
    expect(Math.hypot(place.at.x - place.church.x, place.at.z - place.church.z)).toBeLessThan(2);
    await goIn(page);
    await expect.poll(async () => (await state(page)).story.at).toBe('told');
    await expect(page.locator('#errandNote')).toBeVisible();
    const s = await state(page);
    expect([s.coins, s.inventory.wheat, s.chickens.length, s.plots.filter((p) => p.crop).length, s.errand.who]).toEqual([coins, 14, 1, 0, 'Levan']);
  });

  test('a story that was written by nobody is not one', async ({ page }) => {
    await load(page, { ...OLD, story: { at: '<b>', first: 'yes', picked: -4 } });
    expect((await state(page)).story).toBeNull();
  });
});

for (const [w, h] of [[360, 640], [390, 844], [844, 390]]) {
  test(`the letter and the note fit a screen ${w} by ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await load(page, { story: { at: 'way', first: true } });
    await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.resolve(); window.Farm3DBridge.pictureUp('medium'); });
    await expect.poll(async () => (await now(page)).bag, { timeout: 30_000 }).toBe(true);
    await expect(note(page)).toBeVisible();
    const box = (sel) => page.locator(sel).boundingBox();
    const apart = (a, b) => a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
    const n = await box('#storyNote');
    expect(n.height).toBeGreaterThanOrEqual(44); expect(n.x).toBeGreaterThanOrEqual(0); expect(n.x + n.width).toBeLessThanOrEqual(w);
    await page.waitForTimeout(400);
    for (const other of ['.town-map', '#menuBtn', '#coinsLabel', '#driveStick', '#wholeBtn']) expect(apart(n, await box(other)), other).toBe(true);
    await post(page).click();
    // All of it can be got to, and what is pressed is big enough to press.
    for (const id of ['#letterGo', '#letterSkip']) {
      await page.locator(id).scrollIntoViewIfNeeded();
      const b = await box(id);
      expect(b.height).toBeGreaterThanOrEqual(44); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(w); expect(b.y + b.height).toBeLessThanOrEqual(h);
    }
    const sheet = await page.evaluate(() => { const s = document.querySelector('.letter-sheet'); return { over: s.scrollWidth - s.clientWidth, plan: document.querySelector('.letter-plan').getBoundingClientRect().width }; });
    expect(sheet.over).toBeLessThanOrEqual(0); expect(sheet.plan).toBeGreaterThan(200);
  });
}

test('and every other size, in the page and over the whole screen, and in wide letters', async ({ page }) => {
  test.slow();
  /* Where things lie is what is measured, fifty-six times over, and not the town:
     that is not drawn meanwhile (as in mobile.spec.js). */
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    const waiting = [];
    let held = false;
    window.requestAnimationFrame = (f) => (held ? waiting.push(f) : real(f));
    window.holdStill = (yes) => { held = yes; if (!yes) waiting.splice(0).forEach((f) => real(f)); };
    Element.prototype.requestFullscreen = () => Promise.resolve();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // the letter is there at once, and does not unfold
  await load(page, { story: { at: 'way', first: true } });
  await page.evaluate(() => window.Farm3DBridge.pictureUp('simple'));
  await expect.poll(async () => (await now(page)).bag, { timeout: 30_000 }).toBe(true);
  // Beside a minibus, which has the button say something, and stopped there.
  await page.evaluate(async () => {
    const s = window.Farm3DScene;
    s.khoniBus('station');
    for (let k = 0; k < 400; k += 1) {
      const bus = s.khoniTraffic().cars.find((c) => c.why === 'stop');
      if (bus) s.putHerAt(bus.x + 2, bus.z, 0);
      await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
      if (s.reachable()?.what === 'ride') break;
      s.khoniPeopleRun(1);
    }
    window.holdStill(true);
  });
  await expect(page.locator('#actionPrompt')).toContainText('St. Nino Street');
  await expect(note(page)).toBeVisible();
  const look = (width) => page.evaluate(async (w) => {
    while (document.documentElement.clientWidth !== w) await new Promise((r) => { setTimeout(r, 5); });
    const box = (q) => document.querySelector(q).getBoundingClientRect();
    const bad = document.documentElement.scrollWidth > w ? [`the page is ${document.documentElement.scrollWidth} across`] : [];
    const [n, s] = [box('#storyNote'), box('#farmScene')];
    if (n.left < s.left || n.right > s.right || n.top < s.top || n.bottom > s.bottom) bad.push('the note is not all in the picture');
    if (n.height < 44) bad.push(`the note is ${n.height} high`);
    for (const q of ['.town-map', '#menuBtn', '.stats', '.street-name', '#driveStick', '#wholeBtn', '#actionPrompt']) {
      const b = box(q);
      if (b.width && n.left < b.right && b.left < n.right && n.top < b.bottom && b.top < n.bottom) bad.push(`the note and ${q}`);
    }
    document.getElementById('storyPost').click();
    for (const over of [false, true]) {
      const sheet = document.querySelector('.letter-sheet');
      document.getElementById('letter').classList.toggle('over', over);
      if (sheet.scrollWidth > sheet.clientWidth) bad.push(`the letter is ${sheet.scrollWidth} across`);
      for (const id of ['letterGo', 'letterSkip']) {
        const e = document.getElementById(id);
        e.scrollIntoView({ block: 'nearest' });
        const b = e.getBoundingClientRect();
        if (b.width && (b.height < 44 || b.left < 0 || b.right > w || b.top < 0 || b.bottom > window.innerHeight + 0.5)) bad.push(`${id} cannot be got at`);
      }
    }
    document.getElementById('letterGo').click();
    return { bad, whole: document.body.classList.contains('whole') };
  }, width);
  for (const whole of [false, true]) {
    if (whole) await page.evaluate(() => document.getElementById('wholeBtn').click());
    for (const font of ['', "'DejaVu Sans', Verdana"]) {
      await page.evaluate((f) => { document.body.style.fontFamily = f; }, font);
      for (const [width, height] of [[320, 568], [360, 740], [375, 667], [393, 851], [600, 960], [768, 1024], [1024, 768], [1280, 800], [568, 320], [640, 360], [667, 375], [740, 360], [851, 393], [932, 430]]) {
        await page.setViewportSize({ width, height });
        const got = await look(width);
        expect.soft(got.bad, `${width} by ${height}${whole ? ', the whole of it' : ''}${font && ', in wide letters'}`).toEqual([]);
        expect(got.whole).toBe(whole);
      }
    }
  }
});

test('with something to sell she is sent to a stall with somebody at it, and not into whoever is buying there', async ({ page }) => {
  test.slow();
  await load(page, { story: { at: 'sell', first: true, picked: 3, earned: 0 }, onboarded: true, hour: 11, inventory: { wheat: 0, corn: 0, tomato: 3, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; window.Farm3DBridge.load.take(); const { stop } = s.khoniCentre(); const out = { seen: 0, round: 0, wrong: [] };
    for (let k = 0; k < 90; k += 1) {
      const a = k * 2.4; const r = 3 + (k % 5) * 2; if (!s.putHerAt(stop.x + Math.cos(a) * r, stop.z + Math.sin(a) * r, 0)) continue;
      if (k % 3 === 0) { // now and then somebody sets off for the one that she is nearest to
        const all = s.khoniSpots(); const me = s.farmerAt(); const off = (p, q) => Math.hypot(p.x - q.x, p.z - q.z); const [q] = all.filter((p) => p.kind === 'sell' && p.by).sort((m, n) => off(m, me) - off(n, me));
        if (q) s.khoniSendTo(all.filter((f) => f.kind === 'buy').sort((m, n) => off(m, q) - off(n, q))[0].id);
      }
      s.khoniPeopleRun(3, 0.25); const { mark } = s.arrival(); const her = s.farmerAt(); const spots = s.khoniSpots(); if (!mark?.stand) continue;
      const by = (kind, p) => spots.find((q) => q.kind === kind && Math.hypot(q.x - p.x, q.z - p.z) < 0.05);
      const stalls = spots.filter((q) => q.kind === 'sell' && q.by).map((q) => { const [front] = spots.filter((f) => f.kind === 'buy').sort((m, n) => Math.hypot(m.x - q.x, m.z - q.z) - Math.hypot(n.x - q.x, n.z - q.z)); return { front, free: !front.by && !front.coming, far: Math.hypot(front.x - her.x, front.z - her.z) }; }).sort((m, n) => m.far - n.far);
      const to = by('buy', mark.stand); const far = Math.hypot(to.x - her.x, to.z - her.z); out.seen += 1;
      if (!by('sell', mark)?.by) out.wrong.push('nobody sells there');
      else if (far > 1.2 && (to.by || to.coming) && stalls.some((t) => t.free && t.far < far + 7.9)) out.wrong.push('there was a free one'); // where she is at one already, it stays that one: see below
      if (!stalls[0].free && to.id !== stalls[0].front.id) out.round += 1; // the nearest had somebody at it
    }
    /* And there herself, it is that one she is at, whoever else is on their way to it. */
    out.stays = { asked: 0, others: 0, moved: 0 };
    for (let k = 0; k < 60 && !(out.stays.others > 2 && k > 8); k += 1) {
      const spots = s.khoniSpots(); const her = s.farmerAt(); const fronts = spots.filter((q) => q.kind === 'buy'); const near = (q) => fronts.reduce((m, n) => (Math.hypot(n.x - q.x, n.z - q.z) < Math.hypot(m.x - q.x, m.z - q.z) ? n : m));
      const sold = spots.filter((q) => q.kind === 'sell' && q.by).map(near); if (!sold.length) { s.khoniPeopleRun(3, 0.25); continue; }
      const mine = near(her); if (Math.hypot(mine.x - her.x, mine.z - her.z) > 0.6 || !sold.includes(mine)) { const to = sold.find((q) => q.coming) ?? sold[k % sold.length]; if (!to.by) s.putHerAt(to.x, to.z, to.yaw); s.khoniPeopleRun(0.5, 0.25); continue; }
      if (!mine.coming && k % 2) { s.khoniSendTo(mine.id); s.khoniPeopleRun(0.5, 0.25); } // and somebody else sets off for hers
      const { mark } = s.arrival(); out.stays.asked += 1; const [now] = s.khoniSpots().filter((q) => q.id === mine.id); if (now.coming || now.by) out.stays.others += 1;
      if (!mark?.stand || Math.hypot(mark.stand.x - mine.x, mark.stand.z - mine.z) > 0.05 || !mark.near) out.stays.moved += 1;
      s.khoniPeopleRun(1.5, 0.25); if (!sold.some((q) => q.coming) && k % 6 === 5) s.putHerAt(her.x + 4, her.z + 4, 0);
    }
    return out;
  });
  expect(got.seen).toBeGreaterThan(30); expect(got.wrong).toEqual([]); expect(got.round, JSON.stringify(got)).toBeGreaterThan(5);
  expect(got.stays.asked).toBeGreaterThan(4); expect(got.stays.others, 'somebody else on their way to hers').toBeGreaterThan(0); expect(got.stays.moved).toBe(0);
});

test('nothing comes for the first bed she ever sowed, on the day she sowed it; and the day after that it may', async ({ page }) => {
  await load(page, { story: { at: 'pick', first: true } });
  const got = await page.evaluate(() => {
    const st = window.Farm3DBridge.getState(); const out = {};
    for (const [name, day, at] of [['first', 1, 'pick'], ['next', 2, 'pick'], ['told', 1, 'told']]) {
      Object.assign(st, { day }); st.story.at = at; st.plots.forEach((p) => Object.assign(p, { crop: null, plantedAt: null })); Object.assign(st.plots[0], { crop: 'wheat', plantedAt: Date.now(), rotten: false });
      st.nextPestRaidAt = Date.now() - 1; window.updateRaids(); out[name] = [st.plots[0].crop, st.nextPestRaidAt > Date.now()];
    }
    return out;
  });
  expect(got).toEqual({ first: ['wheat', true], next: [null, true], told: [null, true] });
});

test('who is asked before there is anything to answer with answers as soon as there is', async ({ page }) => {
  // What people speak in comes after the first picture (outthere.js), and on a slow line some time after.
  let send; const kept = new Promise((r) => { send = r; });
  await page.route('**/outthere.js*', async (route) => { await kept; await route.continue(); });
  await load(page, { story: { at: 'way', first: true } });
  const ask = () => page.evaluate(async () => {
    const s = window.Farm3DScene;
    for (let k = 0; k < 400; k += 1) {
      s.khoniPeopleRun(0.4);
      const p = s.khoniPeople().who.find((q) => !q.passing && !q.onRoad);
      if (!p) continue;
      s.putHerAt(p.x + 0.9, p.z, -Math.PI / 2);
      await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
      const t = s.reachable();
      if (t?.what === 'talk') return { did: s.townAct(t), who: t.label.replace(/^💬 Ask (.+) the way$/, '$1'), said: s.khoniLife().said ?? null };
    }
    return null;
  });
  const asked = await ask();
  expect(asked.did).toBe(true); expect(asked.said).toBe(null);
  send();
  const said = () => page.evaluate(() => window.Farm3DScene.khoniLife().said ?? null);
  await expect.poll(async () => (await said())?.name, { timeout: 30_000 }).toBe(asked.who);
  expect((await said()).text).toMatch(/St\. Nino Street|iron gate/);
});
