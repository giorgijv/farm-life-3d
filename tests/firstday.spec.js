/* The first day, from off the minibus to the next morning, on six telephones, with
   nothing but a finger: what is said is done, by touching what says it. Nothing is
   looked up and nobody is put anywhere, only the town's clock is run on: while she is
   on her way, and once, to the evening. At every turn of it what is over the picture is looked at (layout.js), on
   glass with the notch and the round corners that telephone has. */
import { test, expect } from '@playwright/test';
import { layout } from './layout.js';

test.use({ serviceWorkers: 'block', hasTouch: true, isMobile: true });
const PHONES = [
  ['small and old', 320, 568, {}],
  ['a plain one', 360, 640, {}],
  ['with a notch', 390, 844, { top: 47, bottom: 34 }],
  ['a large one', 412, 915, { top: 32, bottom: 20 }],
  ['with a notch, on its side', 844, 390, { left: 47, right: 47, bottom: 21 }],
  ['a plain one, on its side', 667, 375, {}],
];
for (const [name, width, height, safe] of PHONES) {
  test(`a day, bed to bed: ${name}, ${width} by ${height}`, async ({ page }) => {
    test.setTimeout(420_000);
    await page.setViewportSize({ width, height });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: 0, ...safe } });
    await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.3 }));
    await page.addInitScript(() => { window.touches = 0; window.addEventListener('touchstart', () => { window.touches += 1; }, { capture: true, passive: true }); });
    await page.route(/\/(people|beasts)\//, (r) => r.abort());
    const broke = []; page.on('pageerror', (e) => broke.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
    await page.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.resolve(); return window.Farm3DScene.solidsReady(); });

    const [slip, button, letter] = ['#storyNote', '#actionPrompt', '#letter'].map((q) => page.locator(q));
    const story = () => page.evaluate(() => window.Farm3DBridge.getState().story.at);
    // How far along something is goes on moving for as long as it grows, and is on no telephone's picture.
    const still = () => expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getTiming().iterations !== Infinity && !a.effect.target?.className?.includes?.('progress-fill')).map((a) => `${a.animationName ?? a.transitionProperty} of ${a.effect.target?.id || a.effect.target?.className}`)), { timeout: 15_000 }).toEqual([]);
    const looks = async (where, chosen = false) => { await still(); const { wrong, covered } = await layout(page, safe); expect.soft(wrong.filter((w) => !(chosen && w.startsWith('there are'))), where).toEqual([]); if (!chosen) expect.soft(covered, where).toBeLessThan(Math.min(width, height) < 330 ? 21 : 18.5); }; // since the map says more than it did: see hand.spec.js
    const finger = async (at) => { for (const [k, [x, y]] of at.entries()) { await cdp.send('Input.dispatchTouchEvent', { type: k ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(30); } await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    /** By touching the slip, and then she goes there. */
    const there = async (says) => {
      await expect(slip).toContainText(says, { timeout: 15_000 });
      const here = () => slip.evaluate((e) => e.classList.contains('here'));
      // It is written once in a while, and may not have caught up with what is new.
      await expect.poll(async () => (await here()) === (await page.evaluate(() => window.Farm3DScene.arrival().mark.near)), { timeout: 15_000 }).toBe(true);
      if (await here()) return;
      await page.locator('#storyGo').tap();
      /* And then it says so, and is no button any more; or it is about the next thing. That
         she goes no more is not enough: a slow machine may not have come to the touch yet, and
         then somebody who has not set out looks like somebody who is there. */
      await expect.poll(async () => { const goes = await page.evaluate(() => { const s = window.Farm3DScene; for (let k = 0; k < 4; k += 1) { s.walkOn(0.5); s.khoniPeopleRun(0.5, 0.1); } return s.going().on; }); return goes ? false : !(await slip.isVisible()) || (await here()) || !(await slip.innerText()).includes(says); }, { timeout: 75_000, intervals: [30] }).toBe(true);
    };
    const press = async (says) => { await expect(button).toContainText(says, { timeout: 15_000 }); await button.tap(); };

    // One question, and a letter.
    for (const b of await page.locator('.farmer-option').all()) { const box = await b.boundingBox(); expect(box.x).toBeGreaterThanOrEqual(safe.left ?? 0); expect(box.y + box.height).toBeLessThanOrEqual(height - (safe.bottom ?? 0)); expect(box.height).toBeGreaterThan(44); }
    await page.locator('.farmer-option').first().tap();
    await expect(letter).toBeVisible({ timeout: 30_000 });
    await still(); // it unfolds, and is smaller for as long as it does
    const away = await page.locator('#letterGo').boundingBox(); expect(away.y + away.height).toBeLessThanOrEqual(height - (safe.bottom ?? 0)); expect(away.height).toBeGreaterThanOrEqual(44);
    await page.locator('#letterGo').tap(); await expect(letter).toBeHidden();

    // Three things about thumbs, each done where the dot is.
    const says = page.locator('.first-steps'); const dot = page.locator('.first-dot');
    const at = async () => { const b = await dot.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    await expect(says).toContainText(/walk/i); await expect(dot).toBeVisible(); await looks('walking');
    const [x, y] = await at(); await finger([[x, y], [x, y - 20], [x, y - 40], ...Array(20).fill([x, y - 40])]);
    await expect(says).toContainText(/look/i, { timeout: 15_000 }); await looks('looking round');
    const [i, k] = await at(); await finger(Array.from({ length: 12 }, (_, n) => [i - n * 8, k]));
    await expect(says).toBeHidden({ timeout: 15_000 });

    await looks('at the station'); expect(await story()).toBe('way');
    await there('7'); await looks('at the gate'); await press('Tsiala');
    await expect.poll(story, { timeout: 15_000 }).not.toBe('way'); await looks('with the key');
    // In at the gate and under the grapes; a packet of seed, and a bed.
    await there('To the farm'); await expect.poll(story, { timeout: 15_000 }).toBe('sow');
    await expect(page.locator('#seedHand')).toBeVisible({ timeout: 15_000 }); await looks('by the beds');
    await page.locator('#seedHand').tap(); await expect(page.locator('.seed-btn').first()).toBeVisible(); await looks('the seeds', true);
    await page.locator('.seed-btn:not(:disabled)').first().tap();
    await there('Sow'); await looks('at a bed'); await press('Plant');
    await expect.poll(story, { timeout: 15_000 }).toBe('pick'); await there('Pick'); await looks('at the tomatoes');
    for (let n = 0; n < 6 && (await story()) === 'pick'; n += 1) { await there('Pick'); await press('Harvest'); await page.waitForTimeout(400); }
    // To the garage for it, and to a stall with somebody at it.
    await expect.poll(story, { timeout: 15_000 }).toBe('sell'); await there('garage'); await looks('at the garage'); await press('Load up');
    await there('bazaar'); await looks('at the bazaar'); await press('Sell it all');
    await expect(letter).toBeVisible({ timeout: 20_000 }); await page.locator('#letterGo').tap(); await expect(letter).toBeHidden();
    // Straw and a hen, which are on a sheet, and the slip is the way to that.
    for (const [what, next] of [['#buyPastureBtn', 'hen'], ['#buyChickenBtn', 'told']]) {
      if (!(await page.locator(what).isVisible())) { await expect(slip).toContainText('Touch here'); await page.locator('#storyGo').tap(); }
      await still(); await page.locator(what).tap(); await expect.poll(story, { timeout: 15_000 }).toBe(next);
    }
    await page.locator('#sheetDown').tap(); await expect(slip).toBeHidden(); await looks('that was the day');
    // And when it is late, bed.
    await page.evaluate(() => { window.Farm3DBridge.getState().hour = 20.5; });
    const bed = page.locator('#sleepBtn'); await expect(bed).toBeVisible({ timeout: 15_000 }); await expect(bed).toHaveText(/Home to bed/); await looks('in the evening');
    await bed.tap(); await expect.poll(() => page.evaluate(() => { const s = window.Farm3DScene; for (let k = 0; k < 4; k += 1) { s.walkOn(0.5); s.khoniPeopleRun(0.5, 0.1); } return window.Farm3DBridge.getState().day; }), { timeout: 60_000, intervals: [30] }).toBe(2);
    expect(await page.evaluate(() => { const { x, z } = window.Farm3DScene.farmerAt(); return window.Farm3DScene.isHome(x, z); })).toBe(true); await looks('the next morning');
    const touches = await page.evaluate(() => window.touches); console.log(`${name}: ${touches} touches`);
    expect(touches).toBeGreaterThan(15); expect(touches).toBeLessThan(32);
    expect(broke).toEqual([]);
  });
}
