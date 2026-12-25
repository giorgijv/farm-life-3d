/* The front door (atDoor, pictureUp, firstSteps and openMenu in script.js, and
   atTheDoor in scene.js): the garden is there before anything is asked, one
   thing is asked, and then somebody is standing in it. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const home = {
  coins: 100, day: 1, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
const coarse = (page) => page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.3 }));
const card = (page) => page.addInitScript(() => {
  const g = WebGL2RenderingContext.prototype.getParameter;
  WebGL2RenderingContext.prototype.getParameter = function named(q) { return q === 37446 ? 'Apple GPU' : g.call(this, q); };
});
/** `more` is a save, or null for somebody who was never here. */
async function load(page, address = '/', more = null) {
  if (more) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...home, ...more, lastSeenAt: Date.now() }]);
  await page.route(/\/(people|beasts)\//, (r) => r.abort());
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.resolve(); });
}
const isWhole = (page) => page.evaluate(() => document.body.classList.contains('whole'));

test('a stranger sees the garden, is asked one thing, and is on the way to it', async ({ page }) => {
  test.slow(); // the whole of the town, on a processor
  await page.setViewportSize({ width: 390, height: 780 });
  await coarse(page); await card(page);
  const sent = []; page.on('request', (r) => sent.push(new URL(r.url()).pathname));
  await load(page);
  // Before anything is drawn there is a picture of it, the one that fits, and one question.
  expect(sent).toContain('/door/tall.webp'); expect(sent).not.toContain('/door/wide.webp');
  await expect(page.locator('.farmer-option')).toHaveCount(2);
  await expect(page.locator('#pickerDifficulty')).toBeHidden(); await expect(page.locator('#pickerClock')).toBeHidden();
  // Then the garden itself, over the whole of the screen, and nobody in it.
  await expect(page.locator('body')).toHaveClass(/drawn/, { timeout: 60_000 });
  expect(await isWhole(page)).toBe(true);
  await expect(page.locator('.door-view')).toHaveCSS('opacity', '0', { timeout: 20_000 });
  for (const sel of ['.tabbar', '#coinsLabel', '#driveStick', '#wholeBtn', '#firstSteps']) await expect(page.locator(sel)).toBeHidden();
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.doorAt(0).is), { timeout: 20_000 }).toBe(true);
  // Which is of the bus station, over the yard to the platform, with the names of things on it.
  await expect(page.locator('.door-name')).toContainText('bus station');
  const from = await page.evaluate(() => { const s = window.Farm3DScene, c = s.cameraAt(); return { place: s.khoniPlaceName(c.x, c.z)?.id, c, people: s.khoniPeople().who.map(({ id, x, z }) => ({ id, x, z })) }; });
  expect(from.place).toBe('station'); expect(from.c.y).toBeLessThan(3);
  // One tap, and it is behind whoever it is, where the minibus has set them down.
  await page.locator('.farmer-option').first().click();
  await expect(page.locator('#farmerPicker')).toBeHidden({ timeout: 30_000 }); // it waits for whoever it is to be ready, a while
  // Nobody is dealt again while they are being looked at: they have walked on, if anything.
  const jumped = await page.evaluate((was) => { const now = window.Farm3DScene.khoniPeople().who; const both = was.map((p) => [p, now.find((q) => q.id === p.id)]).filter(([, q]) => q); return { both: both.length, far: both.filter(([p, q]) => Math.hypot(p.x - q.x, p.z - q.z) > 40).length }; }, from.people);
  expect(jumped.both).toBeGreaterThan(10); expect(jumped.far).toBe(0);
  await expect.poll(() => page.evaluate(() => { const d = window.Farm3DScene.doorAt(null); return d.is || d.coming; }), { timeout: 40_000 }).toBe(false);
  const got = await page.evaluate(() => { const s = window.Farm3DScene, her = s.farmerAt(); return { place: s.khoniPlaceName(her.x, her.z)?.id, held: s.handheld() }; });
  expect(got.place).toBe('station');
  expect(got.held.on).toBe(true); expect(got.held.away).toBeGreaterThan(2.5); expect(got.held.away).toBeLessThan(6.2);
  // What to do first, once the letter has been read; and it is said until it is done.
  await expect(page.locator('#firstSteps')).toBeHidden();
  await expect(page.locator('#letter')).toBeVisible({ timeout: 40_000 });
  await page.locator('#letterGo').click();
  await expect(page.locator('#firstSteps')).toContainText(/walk/i);
  await expect(page.locator('#driveStick')).toBeVisible(); await expect(page.locator('#coinsLabel')).toBeVisible();
  await page.evaluate(() => window.Farm3DScene.drive(0, 1));
  await expect(page.locator('#firstSteps')).toBeHidden({ timeout: 40_000 });
  await page.evaluate(() => window.Farm3DScene.drive(0, 0));
  // Seeds are for when there is somewhere to put them.
  await page.evaluate(() => { window.Farm3DBridge.story.key(); const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-5.3, -9)); });
  await expect(page.locator('#firstSteps')).toContainText('Pick a seed', { timeout: 40_000 });
});

test('a farm from before there was anybody to choose is chosen for in its own garden', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 780 });
  await coarse(page); await card(page);
  await load(page, '/', { farmer: null, story: null, coins: 777 });
  await expect(page.locator('body')).toHaveClass(/drawn/, { timeout: 60_000 });
  await expect(page.locator('.door-name')).toContainText('7 St. Nino Street');
  await page.evaluate(() => window.Farm3DScene.giveWay(5));
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.doorAt(0).is), { timeout: 20_000 }).toBe(true);
  // Which looks out over that, too, and not over the bus station.
  expect(await page.evaluate(() => { const s = window.Farm3DScene, c = s.cameraAt(), { lot } = s.nino7(); return Math.hypot(c.x - lot.x, c.z - lot.z); })).toBeLessThan(14);
  await page.locator('.farmer-option').first().click();
  await expect.poll(() => page.evaluate(() => { const d = window.Farm3DScene.doorAt(null); return d.is || d.coming; }), { timeout: 60_000 }).toBe(false);
  const off = await page.evaluate(() => { const s = window.Farm3DScene, her = s.farmerAt(), [x, z] = s.nino7At(-3.2, 9.4); return Math.hypot(her.x - x, her.z - z); });
  expect(off).toBeLessThan(0.6);
  expect(await page.evaluate(() => window.Farm3DBridge.getState().coins)).toBe(777);
});

test('whoever chooses before it is up waits at the door, and not for ever', async ({ page }) => {
  let open; const shut = new Promise((r) => { open = r; });
  await page.route('**/scene.js', async (r) => { await shut; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await page.locator('.farmer-option').first().click();
  await expect(page.locator('.door-wait')).toBeVisible();
  await expect(page.locator('.farmer-picker-panel')).toBeHidden(); // asked and answered
  expect(await page.evaluate(() => window.Farm3DBridge.atDoor())).toBe(true);
  // Something is drawn, and that is that.
  open();
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await expect(page.locator('#farmerPicker')).toBeHidden({ timeout: 30_000 });
});

test('should it never come, the page is there', async ({ page }) => {
  await page.route('**/scene.js', (r) => r.abort());
  await page.goto('/');
  await page.locator('.farmer-option').first().click();
  await expect(page.locator('.door-wait')).toBeVisible();
  await expect(page.locator('#farmerPicker')).toBeHidden({ timeout: 25_000 });
  await expect(page.locator('.tabbar')).toBeVisible();
});

test('the first things to do, in turn, and only for somebody who has not', async ({ page }) => {
  await load(page, '/', { onboarded: false });
  const say = page.locator('#firstSteps');
  await expect(say).toBeHidden(); // the page has its own way of saying it
  await page.evaluate(() => window.Farm3DBridge.pictureUp('medium'));
  await expect(say).toContainText(/arrow keys/);
  // Put somewhere is not walked there.
  await page.evaluate(() => { const [x, z] = window.Farm3DScene.nino7At(-3.2, 9.4); window.Farm3DScene.putHerAt(x, z, 0); });
  await page.waitForTimeout(1000);
  await expect(say).toContainText(/arrow keys/);
  await page.evaluate(() => window.Farm3DScene.drive(0, 1));
  await expect(say).toContainText('Pick a seed', { timeout: 20_000 });
  await page.evaluate(() => window.Farm3DScene.drive(0, 0));
  await page.locator('#seedBar .seed-btn').first().click();
  // Which are out of sight from there: so it is said where they are, until she is among them.
  await expect(say).toContainText('through under the grapes');
  await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-5.3, -9)); });
  await expect(say).toContainText('empty bed');
  await page.evaluate(() => { const s = window.Farm3DBridge.getState(); s.plots[0].crop = 'wheat'; s.plots[0].plantedAt = Date.now() / 1000; });
  await expect(say).toContainText('wheat in the ground');
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).onboarded, SAVE_KEY)).toBe(true);
  await expect(say).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('#onboardingBanner')).toBeHidden();
});

test('there is a way to everything else over the picture', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await load(page, '/', {});
  await expect(page.locator('#menuBtn')).toBeHidden(); // the page has its tabs
  await page.evaluate(() => window.Farm3DBridge.pictureUp('medium'));
  const menu = page.locator('#menuBtn'), tabs = page.locator('#tabbar .tab-btn');
  await expect(page.locator('#tabbar')).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  for (let i = 0; i < 6; i += 1) {
    const b = await tabs.nth(i).boundingBox();
    expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= 390 && b.y + b.height <= 780 && b.height >= 44, JSON.stringify(b)).toBe(true);
    expect(await tabs.nth(i).evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })).toBe(true);
  }
  await expect(page.locator('#helpBtn')).toBeVisible(); await expect(page.locator('#muteBtn')).toBeVisible();
  // Escape shuts it and no more than it; the picture shuts it; so does going somewhere.
  await page.keyboard.press('Escape'); await expect(page.locator('#tabbar')).toBeHidden(); expect(await isWhole(page)).toBe(true);
  await page.keyboard.press('m'); await expect(page.locator('#tabbar')).toBeVisible();
  await page.mouse.click(300, 420); await expect(page.locator('#tabbar')).toBeHidden();
  await menu.click(); await page.locator('.tab-btn[data-tab="market"]').click();
  await expect(page.locator('#marketTab')).toBeVisible();
  await page.locator('.tab-btn[data-tab="farm"]').click();
  await expect(page.locator('#tabbar')).toBeHidden(); expect(await isWhole(page)).toBe(true);
});

test('the whole screen is given to whoever has not said otherwise, and to no one who has', async ({ page }) => {
  await load(page, '/', {});
  // Without a card it is the page, and so it is when one is being tried out by its address.
  await expect.poll(() => page.evaluate(() => localStorage.getItem('farmLife3dDrawn')), { timeout: 30_000 }).toBe('simple');
  expect(await isWhole(page)).toBe(false);
  await page.evaluate(() => window.Farm3DBridge.pictureUp('high')); expect(await isWhole(page)).toBe(true);
  // The next time it is so from the start, before there is anything to see.
  await page.route('**/scene.js', (r) => r.abort());
  await page.reload(); expect(await isWhole(page)).toBe(true);
  await page.goto('/?graphics=simple'); expect(await isWhole(page)).toBe(false);
  // Somebody who has put it away has put it away.
  await page.goto('/'); expect(await isWhole(page)).toBe(true);
  await page.keyboard.press('Escape'); expect(await isWhole(page)).toBe(false);
  await page.reload(); expect(await isWhole(page)).toBe(false);
  await page.evaluate(() => window.Farm3DBridge.pictureUp('high')); expect(await isWhole(page)).toBe(false);
});

for (const [name, w, h] of [['held up', 390, 780], ['on its side', 640, 340], ['a computer', 1280, 800]]) {
  test(`what an old farm has to say is said over the picture: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const [then, empty] = [Date.now() - 6e5, { crop: null, plantedAt: null }];
    await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...home, clockAsked: false, clock: undefined, lastSeenAt: then, plots: [{ crop: 'wheat', plantedAt: Date.now() / 1000 - 300 }, ...Array.from({ length: 15 }, () => empty)] }]);
    await page.addInitScript(() => localStorage.setItem('farmLife3dDrawn', 'medium'));
    await page.route('**/scene.js', (r) => r.abort());
    await page.goto('/');
    expect(await isWhole(page)).toBe(true);
    const news = page.locator('#welcomeBack'), clock = page.locator('#clockCard');
    const fits = async (l) => { const b = await l.boundingBox(); expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= w && b.y + b.height <= h, JSON.stringify(b)).toBe(true); };
    await expect(news).toBeVisible(); await expect(news).toContainText('ripened'); await fits(news);
    await expect(clock).toBeHidden(); // one at a time
    await page.locator('#welcomeDismissBtn').click();
    await expect(news).toBeHidden(); await expect(clock).toBeVisible(); await fits(clock);
    await page.locator('#clockCardChoice [data-clock="quick"]').click();
    await expect(clock).toBeHidden();
  });
}

for (const [name, w, h] of [['held up', 390, 780], ['smallest', 320, 568], ['on its side', 844, 390], ['small, on its side', 640, 340], ['a computer', 1280, 800]]) {
  test(`the question fits: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.route('**/scene.js', (r) => r.abort());
    await page.goto('/');
    await expect(page.locator('.farmer-option')).toHaveCount(2);
    const box = async (sel) => page.locator(sel).boundingBox();
    for (const sel of ['.door-name', '.farmer-option:nth-child(1)', '.farmer-option:nth-child(2)', '#pickerMore summary']) { const b = await box(sel); expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= w && b.y + b.height <= h, `${sel} ${JSON.stringify(b)}`).toBe(true); }
    const [a, b] = [await box('.door-name b'), await box('.farmer-picker-panel')];
    expect(a.y + a.height <= b.y || a.x + a.width <= b.x || b.x + b.width <= a.x, JSON.stringify([a, b])).toBe(true);
    // And what else there is to choose can be got at, however small it is.
    await page.locator('#pickerMore summary').click();
    await page.locator('#pickerClock [data-clock="khoni"]').click();
    await expect(page.locator('#pickerClock [data-clock="khoni"]')).toHaveAttribute('aria-pressed', 'true');
  });
}

test('the picture does not take the screen from somebody who is at another tab', async ({ page }) => {
  await load(page, '/', {});
  const got = await page.evaluate(() => {
    const o = {}; const tab = (t) => document.querySelector(`.tab-btn[data-tab="${t}"]`).click(); const whole = () => document.body.classList.contains('whole');
    tab('market'); window.Farm3DBridge.pictureUp('medium'); o.reading = whole(); o.market = document.getElementById('marketTab').offsetHeight > 0;
    tab('farm'); window.Farm3DBridge.pictureUp('medium'); o.farm = whole(); return o;
  });
  expect(got).toEqual({ reading: false, market: true, farm: true });
});
