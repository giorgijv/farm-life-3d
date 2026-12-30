/* The button held down until its ring is full: all there is of one kind of work, and
   not only the one she stands at (roundOf in script.js, goRound in scene.js). */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const KEY = 'farmLife3dSave_v1';
const ripe = (crop, more = {}) => ({ crop, plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false, ...more });
const empty = { crop: null, plantedAt: null, spoilsAt: null, rotten: false };
const makeSave = (more = {}) => ({
  coins: 5000, day: 3, hour: 11, clock: 'khoni', clockAsked: true, story: { at: 'told' }, selectedSeed: 'pumpkin', unlockedPlots: 16,
  plots: Array.from({ length: 16 }, (_, i) => ripe(i % 2 ? 'carrot' : 'wheat')),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb', 'master_farmer', 'rancher', 'poultry_farmer', 'shepherd'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, difficulty: 'normal',
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
async function load(page, more) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, makeSave(more)]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
}
/** Where it is that one, and not the next, that the button is about. */
const byPlot = async (page, id) => {
  const there = await page.evaluate(async (i) => {
    const s = window.Farm3DScene; const [c, d] = s.yardPoint(0, 0); const [e, f] = s.yardPoint(0, 1); const [ux, uz] = [e - c, f - d];
    window.beds ??= {}; for (const t of s.touchable()) if (t.is === 'plot') window.beds[t.id] = t.at;
    for (const off of [0.5, 0.3, 0.7, -0.5, 0]) { s.putHerAt(window.beds[i].x + ux * off, window.beds[i].z + uz * off, -1.5); for (let k = 0; k < 3; k += 1) await new Promise((r) => requestAnimationFrame(r)); if (new RegExp(`plot ${i + 1}$`).test(document.getElementById('actionPrompt').getAttribute('aria-label'))) return true; }
    return false;
  }, id);
  expect(there, `at plot ${id + 1}`).toBe(true);
};
/** A thumb on the button, for as long as it takes, or as is said: by the times written on it, and not by how
    long this machine was about it. One that is behind is half a second over a touch of sixty thousandths. */
async function hold(page, ms = 700, meanwhile = null) {
  const cdp = await page.context().newCDPSession(page); const b = await page.locator('#actionFace').boundingBox(); const at = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }];
  const down = Date.now() / 1000; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at, timestamp: down });
  const said = meanwhile && await meanwhile(cdp, at[0]);
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], ...(!meanwhile && { timestamp: down + ms / 1000 }) });
  return said;
}
const says = (page) => page.evaluate(() => { const b = document.getElementById('actionPrompt'); return [b.textContent, b.dataset.many ?? '', b.classList.contains('holding')]; });
const farm = (page) => page.evaluate(() => { const s = window.Farm3DBridge.getState(); return { coins: s.coins, crops: s.plots.map((p) => p.crop), inventory: s.inventory, round: window.Farm3DScene.going().round, toast: document.getElementById('toast').textContent }; });
/** Her own time, at once: until there is nothing more she is about. */
const done = (page) => expect.poll(() => page.evaluate(() => {
  const s = window.Farm3DScene; let at = s.farmerAt();
  for (let k = 0; k < 20; k += 1) { s.walkOn(0.2); const to = s.farmerAt(); window.gone = (window.gone ?? 0) + Math.hypot(to.x - at.x, to.z - at.z); at = to; }
  return s.pendingActions();
}), { timeout: 30_000 }).toBe(0);
/** All that is told, and not only the last of it. */
const listen = (page) => page.evaluate(() => { window.told = []; const t = document.getElementById('toast'); new MutationObserver(() => window.told.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); });

test('sixteen beds are picked and sown with two presses', async ({ page }) => {
  await load(page); await byPlot(page, 9); await listen(page);
  expect(await says(page)).toEqual(['Harvest', '×16', false]);
  const told = await hold(page, 700, () => says(page)); expect(told[0]).toBe('Pick all 16'); expect(told[2]).toBe(true);
  // Letting go of it is not another press, and she goes on by herself.
  expect((await farm(page)).round).toEqual({ type: 'plot', intent: 'harvest' });
  await expect(page.locator('#actionPrompt')).toHaveText(/Stop, with \d+ to go/);
  await done(page);
  let now = await farm(page);
  expect(now.crops.every((c) => c === null)).toBe(true); expect(now.inventory.wheat).toBeGreaterThanOrEqual(8); expect(now.inventory.carrot).toBeGreaterThanOrEqual(8);
  expect(now.toast).toBe(`In the storehouse: ${now.inventory.wheat} 🌾  ${now.inventory.carrot} 🥕`); // once, and not of every bed
  expect(await page.evaluate(() => window.told.filter((t) => /Harvested/.test(t)))).toEqual([]);
  expect(await page.evaluate(() => window.gone)).toBeLessThan(35); // from each to the nearest that is left
  await expect(page.locator('#actionPrompt')).toHaveText(/^Plant .*Pumpkin/);
  expect((await hold(page, 700, () => says(page)))[0]).toBe('Sow all 16 · 560💰');
  await done(page); now = await farm(page);
  expect(now.crops.every((c) => c === 'pumpkin')).toBe(true); expect(now.toast).toMatch(/^16 beds of .* pumpkin in the ground\.$/);
});

test('let go of early it is for the one, and off the edge it is for none', async ({ page }) => {
  await load(page); await byPlot(page, 9);
  await hold(page, 60); await expect.poll(async () => (await farm(page)).crops.filter((c) => c === null).length).toBe(1);
  expect((await farm(page)).round).toBe(null);
  await byPlot(page, 5);
  // Off it after a fifth of a second, however long after that this machine hears of it.
  await page.evaluate(() => new Promise((r) => { const b = document.getElementById('actionPrompt'); const ev = (type, at, x, y) => { const e = new PointerEvent(type, { bubbles: true, isPrimary: true, button: 0, pointerType: 'touch', clientX: x, clientY: y }); Object.defineProperty(e, 'timeStamp', { value: at }); b.dispatchEvent(e); }; ev('pointerdown', 1000, 340, 730); setTimeout(() => { ev('pointermove', 1200, 120, 570); setTimeout(r, 600); }, 600); }));
  const now = await farm(page); expect(now.round).toBe(null); expect(now.crops.filter((c) => c === null).length).toBe(1);
  expect((await says(page))[2]).toBe(false);
});

test('a telephone that is behind hears late that the finger is up, and it is still for the one', async ({ page }) => {
  await load(page); await byPlot(page, 9);
  const how = await page.evaluate(() => { // with the times written on it
    const s = window.Farm3DBridge.getState(); s.plots.forEach((p) => { if (!p.crop) { p.crop = 'wheat'; p.plantedAt = Date.now() / 1000 - 3e5; } });
    const b = document.getElementById('actionPrompt'); const ev = (type, at) => { const e = new PointerEvent(type, { bubbles: true, isPrimary: true, button: 0, pointerType: 'touch' }); Object.defineProperty(e, 'timeStamp', { value: at }); b.dispatchEvent(e); };
    window.Farm3DScene.halt(); return new Promise((r) => { requestAnimationFrame(() => { ev('pointerdown', 1000); setTimeout(() => { const begun = !!window.Farm3DScene.going().round; ev('pointerup', 1090); b.click(); r([begun, window.Farm3DScene.going().round, s.plots.filter((p) => !p.crop).length]); }, 600); }); });
  });
  expect(how).toEqual([true, null, 1]);
});

test('a thumb on the stick, the button again, or somewhere else to go, ends it where it is', async ({ page }) => {
  await load(page);
  const left = async () => (await farm(page)).crops.filter((c) => c !== null).length;
  const begun = async () => { await byPlot(page, 9); await hold(page); await expect.poll(async () => (await farm(page)).round).not.toBe(null); };
  await begun(); await page.locator('#actionPrompt').tap(); expect((await farm(page)).round).toBe(null); const one = await left(); expect(one).toBeGreaterThan(8); await page.waitForTimeout(500); expect(await left()).toBe(one);
  await page.evaluate(() => { window.Farm3DBridge.getState().plots.forEach((p) => { if (!p.crop) { p.crop = 'wheat'; p.plantedAt = Date.now() / 1000 - 3e5; } }); });
  await begun(); await page.evaluate(() => { window.Farm3DScene.drive(0, 1); }); await expect.poll(async () => (await farm(page)).round).toBe(null); await page.evaluate(() => window.Farm3DScene.drive(0, 0));
  await page.evaluate(() => { window.Farm3DBridge.getState().plots.forEach((p) => { if (!p.crop) { p.crop = 'wheat'; p.plantedAt = Date.now() / 1000 - 3e5; } }); });
  await begun(); await page.evaluate(() => { const s = window.Farm3DScene; s.goTo(...s.yardPoint(4, 12)); }); expect((await farm(page)).round).toBe(null); expect(await page.evaluate(() => window.Farm3DScene.going().on)).toBe(true);
});

test('it goes as far as the money does, and says so; the rotten are cleared with the picking, and no bed is bought', async ({ page }) => {
  await load(page, { coins: 180, unlockedPlots: 12, plots: Array.from({ length: 16 }, (_, i) => (i < 9 ? { ...empty } : i < 12 ? ripe('carrot', { rotten: i === 10 }) : { ...empty })) });
  await byPlot(page, 5);
  expect((await hold(page, 700, () => says(page)))[0]).toBe('Sow 5 of 9 · 175💰');
  await done(page); let now = await farm(page);
  expect(now.coins).toBe(5); expect(now.crops.filter((c) => c === 'pumpkin').length).toBe(5); expect(now.toast).toBe('That was all the money goes to: 4 beds are still empty.');
  // Begun at a ripe one or at a rotten one, it is both.
  expect(await page.evaluate(() => ['harvest', 'clear'].map((intent) => window.Farm3DBridge.roundOf({ type: 'plot', plot: 10, intent }).can))).toEqual([3, 3]);
  await byPlot(page, 10); expect((await says(page))[0]).toBe('Clear the rot');
  await hold(page); await done(page); now = await farm(page);
  expect(now.crops.slice(9, 12)).toEqual([null, null, null]); expect(now.inventory.carrot).toBeGreaterThan(0); expect(await page.evaluate(() => window.Farm3DBridge.getState().unlockedPlots)).toBe(12);
  // At the one she could buy it is only itself.
  await byPlot(page, 12); expect(await says(page)).toEqual([expect.stringMatching(/Unlock/), '', false]); await hold(page); expect((await farm(page)).round).toBe(null);
});

test('the feeding, and then the milking: every animal there is feed for', async ({ page }) => {
  test.slow();
  const hungry = (id) => ({ id, state: 'hungry', feedAt: null });
  await load(page, { cows: [hungry(1), hungry(2)], chickens: [hungry(3), hungry(4)], sheep: [hungry(5)], nextAnimalId: 6, inventory: { wheat: 40, corn: 2, carrot: 40, pumpkin: 0, milk: 0, egg: 0, wool: 0 } });
  const what = await page.evaluate(() => { const b = window.Farm3DBridge; const r = b.roundOf({ type: 'animal', intent: 'feed' }); return { all: r.all, can: r.can, cows: r.jobs.filter((j) => j.kind === 'cow').length, needs: Object.fromEntries(['cow', 'chicken', 'sheep'].map((k) => [k, b.ANIMALS[k].feed])) }; });
  expect(what.all).toBe(5); expect(what.can).toBe(3 + what.cows); expect(what.cows).toBe(Math.floor(2 / what.needs.cow.amount)); // the corn goes to so many cows, and the rest get theirs
  await page.evaluate(() => window.Farm3DScene.goRound({ type: 'animal', kind: 'chicken', id: 3, intent: 'feed' }));
  await done(page);
  const fed = await page.evaluate(() => { const s = window.Farm3DBridge.getState(); return [...s.cows, ...s.chickens, ...s.sheep].filter((a) => a.state === 'producing').length; });
  expect(fed).toBe(what.can); expect((await farm(page)).toast).toBe(`That was all the feed there is: ${5 - what.can} still hungry.`);
  await page.evaluate(() => { const s = window.Farm3DBridge.getState(); for (const a of [...s.cows, ...s.chickens, ...s.sheep]) if (a.state === 'producing') a.feedAt = Date.now() / 1000 - 9e5; });
  expect(await page.evaluate(() => window.Farm3DScene.goRound({ type: 'animal', kind: 'chicken', id: 3, intent: 'collect' }))).toBe(true);
  await done(page); const now = await farm(page); expect(now.inventory.egg).toBeGreaterThanOrEqual(2); expect(now.inventory.wool).toBeGreaterThanOrEqual(1); expect(now.toast).toMatch(/^In the storehouse: /);
});

test('with the space bar it is the one as it goes down, and held on to the rest; and it is told of once', async ({ page }) => {
  await load(page); await byPlot(page, 9);
  await page.keyboard.press('Space'); await expect.poll(async () => (await farm(page)).crops.filter((c) => c === null).length).toBe(1); expect((await farm(page)).round).toBe(null);
  await byPlot(page, 5); await page.keyboard.press('Space'); await expect(page.locator('#toast')).toHaveText('Keep the button pressed and she sees to all of them.');
  await byPlot(page, 6); await page.keyboard.down('Space'); await page.waitForTimeout(600); await page.keyboard.down('Space'); // as a key does that is held
  await expect.poll(async () => (await farm(page)).round).not.toBe(null); await page.keyboard.up('Space'); await done(page);
  expect((await farm(page)).crops.every((c) => c === null)).toBe(true);
  await page.evaluate(() => { document.getElementById('toast').textContent = ''; window.Farm3DBridge.getState().plots.forEach((p) => { p.crop = 'wheat'; p.plantedAt = Date.now() / 1000 - 3e5; }); });
  for (const id of [9, 5]) { await byPlot(page, id); await page.keyboard.press('Space'); await page.waitForTimeout(150); } expect((await farm(page)).toast).not.toMatch(/Keep/);
});

test('with a mouse, on the very words of it, a click is for the one and held down it is for all', async ({ browser }) => {
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 1100, height: 700 } });
  await load(page); await byPlot(page, 9);
  const words = await page.locator('#actionSay span').last().boundingBox(); await page.mouse.move(words.x + words.width / 2, words.y + words.height / 2);
  await page.mouse.down(); await expect.poll(async () => (await says(page))[0]).toMatch(/all 16/); await page.mouse.up(); // the words are others by now
  await expect.poll(async () => (await farm(page)).crops.filter((c) => c === null).length).toBe(1); expect((await farm(page)).round).toBe(null);
  await byPlot(page, 5); await page.mouse.down(); await expect.poll(async () => (await farm(page)).round).not.toBe(null); await page.mouse.up(); await done(page);
  expect((await farm(page)).crops.every((c) => c === null)).toBe(true);
  await page.close();
});

test('whoever has asked for less movement has it done without the walk', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page); await byPlot(page, 9); const at = await page.evaluate(() => window.Farm3DScene.farmerAt());
  await hold(page); await expect.poll(async () => (await farm(page)).crops.filter((c) => c !== null).length).toBe(0); expect((await farm(page)).round).toBe(null); // as soon as this machine hears of it
  expect(await page.evaluate(() => window.Farm3DScene.farmerAt())).toEqual(at);
});

test('a press is for what was on the button when the finger came down, and a bed is never bought by one that was late', async ({ page }) => {
  await load(page, { coins: 900, unlockedPlots: 9, plots: Array.from({ length: 16 }, (_, i) => (i === 8 ? ripe('wheat') : { ...empty })) });
  const open = () => page.evaluate(() => { const s = window.Farm3DBridge.getState(); return [s.unlockedPlots, s.coins, s.inventory.wheat]; });
  // Each time she is moved on to the next bed, which is for sale: while the finger is down, or just before it comes.
  const go = (when) => page.evaluate(async ([a, b, w]) => {
    const s = window.Farm3DScene; const btn = document.getElementById('actionPrompt'); const st = window.Farm3DBridge.getState(); const says = () => btn.textContent;
    const [c, d] = s.yardPoint(0, 0); const [e, f] = s.yardPoint(0, 1); const at = (i) => { const t = s.plotAt(i); const [x, z] = s.yardPoint(t.x, t.z); return [x + (e - c) * 0.5, z + (f - d) * 0.5]; };
    const until = async (re) => { for (let k = 0; k < 200 && !re.test(says()); k += 1) await new Promise((r) => { requestAnimationFrame(r); }); return re.test(says()); };
    const press = (type) => btn.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, button: 0, pointerId: 9, pointerType: 'touch' }));
    if (st.plots[a].crop !== 'wheat') Object.assign(st.plots[a], { crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, rotten: false });
    s.putHerAt(...at(a), -1.5); if (!await until(/^Harvest/)) return `not at ${a + 1}: ${says()}`;
    if (w === 'during') press('pointerdown');
    s.putHerAt(...at(b), -1.5); if (!await until(/Unlock/)) return `not at ${b + 1}: ${says()}`;
    if (w === 'meant') await new Promise((r) => { setTimeout(r, 400); });
    if (w !== 'during') press('pointerdown');
    press('pointerup'); btn.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: w === 'key' ? 0 : 1 })); return 'pressed';
  }, [8, 9, when]);
  await page.evaluate(() => { const s = window.Farm3DBridge.getState(); s.selectedSeed = null; });
  expect(await go('during')).toBe('pressed'); const [beds, coins, wheat] = await open();
  expect([beds, coins]).toEqual([9, 900]); expect(wheat).toBeGreaterThan(0);
  expect(await go('late')).toBe('pressed'); const then = await open();
  expect(then.slice(0, 2)).toEqual([9, 900]); expect(then[2]).toBeGreaterThan(wheat);
  // And who stands there and reads it, buys it.
  expect(await go('meant')).toBe('pressed'); const [now, left] = await open();
  expect(now).toBe(10); expect(left).toBeLessThan(900);
  // Nor is a finger that came down once and slid off again what a key is for, later on.
  await page.evaluate(() => { const b = document.getElementById('actionPrompt'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, button: 0, pointerId: 9 })); b.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 9 })); });
  await page.evaluate(async () => { const s = window.Farm3DBridge.getState(); s.unlockedPlots = 9; const b = document.getElementById('actionPrompt'); for (let k = 0; k < 200 && !/Unlock/.test(b.textContent); k += 1) await new Promise((r) => { requestAnimationFrame(r); }); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })); });
  expect((await open())[0]).toBe(10);
});
