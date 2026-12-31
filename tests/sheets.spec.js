/* The other tabs where the picture is all there is on the screen (sheets.css): over
   the farm and not instead of it, and put away the way a telephone's own are. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const save = {
  coins: 5000, day: 9, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: 'pumpkin', unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: 'carrot', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })),
  pasture: true, cows: [{ id: 1, state: 'hungry', feedAt: null }], chickens: [{ id: 2, state: 'hungry', feedAt: null }], sheep: [], nextAnimalId: 3,
  inventory: { wheat: 9, corn: 6, carrot: 0, pumpkin: 3, milk: 0, egg: 2, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, more = {}) {
  await page.addInitScript((v) => { if (!localStorage.getItem('farmLife3dSave_v1')) localStorage.setItem('farmLife3dSave_v1', JSON.stringify(v)); }, { ...save, ...more, lastSeenAt: Date.now() });
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await expect(page.locator('body')).toHaveClass(/hand/);
}
const tab = (page, what) => page.locator(`.tab-btn[data-tab="${what}"]`);
const up = (page) => page.evaluate(() => document.body.classList.contains('sheet'));
const still = (page) => page.waitForFunction(() => document.getAnimations().every((a) => !['sheet-up', 'sheet-in'].includes(a.animationName) || a.playState !== 'running'));
/** One finger, from here by so much, in as many goes and as long as that takes a hand. */
async function stroke(page, [x, y], [dx, dy], { steps = 8, each = 16, over = true } = {}) {
  const cdp = await page.context().newCDPSession(page);
  const at = (k) => [{ x: x + (dx * k) / steps, y: y + (dy * k) / steps }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let k = 1; k <= steps; k += 1) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(k) }); await page.waitForTimeout(each); }
  if (over) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return cdp;
}

test('the market comes up over the farm, which goes on; and any other is one touch from there', async ({ page }) => {
  await load(page);
  await page.locator('#menuBtn').tap(); await tab(page, 'market').tap();
  await expect(page.locator('#marketTab')).toBeVisible(); await expect(page.locator('#sheetTitle')).toHaveText('Market'); await still(page);
  // The farm is drawn, and she is to be seen in what is left of it.
  await expect.poll(() => page.evaluate(() => { const h = window.Farm3DScene.herOnScreen(); const t = document.getElementById('sheetTop').getBoundingClientRect().top; return h.ahead && h.y > 40 && h.y < t - 20 && Math.abs(h.x - innerWidth / 2) < 60; })).toBe(true);
  const on = await page.evaluate(async () => { const s = window.Farm3DScene; const was = s.framesDrawn?.() ?? 0; const hour = window.Farm3DBridge.getState().hour; await new Promise((r) => { setTimeout(r, 2600); }); /* the clock moves once a second, or when it gets to it */ return [s.drawCost().calls > 20, window.Farm3DBridge.getState().hour !== hour, was]; });
  expect(on.slice(0, 2)).toEqual([true, true]);
  for (const q of ['#driveStick', '#actionPrompt', '#seedHand', '#menuBtn', '#townMap']) await expect(page.locator(q)).toBeHidden();
  await expect(page.locator('#coinsLabel')).toBeVisible(); // what one has, where it is being spent
  // The farm behind it knows of what is done on it: with nothing to spend, there is no seed she could take.
  const dear = () => page.locator('.seed-btn:disabled').count(); expect(await dear()).toBe(0); await page.evaluate(() => { window.Farm3DBridge.getState().coins = 0; });
  const purse = await page.evaluate(() => window.Farm3DBridge.getState().coins);
  await page.locator('#sellList button:enabled').first().tap(); await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().coins)).toBeGreaterThan(purse);
  await expect.poll(dear).toBeGreaterThan(0);
  for (const [what, says] of [['animals', 'Animals'], ['city', 'Farm City'], ['achievements', 'Awards'], ['dream', 'Dream']]) { await tab(page, what).tap(); await expect(page.locator(`#${what}Tab`)).toBeVisible(); await expect(page.locator('#sheetTitle')).toHaveText(says); expect(await page.locator('.tab-screen:not(#farmTab):visible').count()).toBe(1); }
  await tab(page, 'farm').tap(); expect(await up(page)).toBe(false); await expect(page.locator('#menuBtn')).toBeVisible();
  // And then she is in the middle again, as large as she was.
  await expect.poll(() => page.evaluate(() => { const h = window.Farm3DScene.herOnScreen(); return Math.abs(h.y / innerHeight - 0.5) < 0.2; })).toBe(true);
});

test('nothing on any of them is too small, too wide or out of reach, either way up', async ({ page }) => {
  test.slow();
  await load(page);
  for (const [width, height] of [[390, 780], [320, 568], [844, 390], [568, 320]]) {
    await page.setViewportSize({ width, height });
    for (const what of ['animals', 'market', 'settings', 'city', 'achievements', 'dream']) {
      await page.evaluate((w) => { document.querySelector('.tab-btn[data-tab="farm"]').click(); document.querySelector(w === 'settings' ? '.menu-more[data-more="settings"]' : `.tab-btn[data-tab="${w}"]`).click(); document.querySelectorAll('#marketTab details').forEach((d) => { d.open = true; }); }, what); await still(page);
      const { wrong, left, far } = await page.evaluate(() => {
        const [W, H] = [innerWidth, innerHeight]; const page = document.querySelector('.tab-screen:not(#farmTab, .hidden)'); const p = page.getBoundingClientRect(); const wrong = [];
        if (page.scrollWidth > page.clientWidth + 1) wrong.push(`${page.scrollWidth} across, in ${page.clientWidth}`);
        for (const e of document.querySelectorAll('.tab-screen:not(#farmTab, .hidden) :is(button, summary, input[type=range]), .sheet-top button, #tabbar .tab-btn')) { if (!e.checkVisibility()) continue; const b = e.getBoundingClientRect(); if (Math.min(b.width, b.height) < 43.5 && e.type !== 'range') wrong.push(`${e.id || e.textContent.trim().slice(0, 24)} is ${b.width.toFixed(0)} by ${b.height.toFixed(0)}`); if (b.left < p.left - 1 || b.right > W + 1) wrong.push(`${e.id || e.textContent.trim().slice(0, 24)} sticks out`); }
        const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) { const e = walk.currentNode.parentElement; if (!walk.currentNode.textContent.trim() || !e.checkVisibility()) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 12) wrong.push(`letters of ${f.toFixed(1)} px: ${walk.currentNode.textContent.trim().slice(0, 24)}`); }
        const top = document.getElementById('sheetTop').getBoundingClientRect(); const names = [...document.querySelectorAll('#tabbar .tab-btn')].map((e) => e.getBoundingClientRect());
        return { wrong, left: W > H ? top.left / W : top.top / H, far: Math.max(...names.map((b) => H - (b.top + b.bottom) / 2)) };
      });
      const where = `${what}, ${width} by ${height}`;
      expect.soft(wrong, where).toEqual([]);
      expect(left, where).toBeGreaterThan(0.25); // of the farm, still there
      expect(far, where).toBeLessThan(48); // the names, from the bottom edge
    }
  }
});

const bare = { cows: [], chickens: [], sheep: [] };
for (const [farm, more] of [['new', { ...bare, pasture: false, coins: 95 }], ['with a long house and nobody in it', { ...bare, pasture: true, coins: 5 }], ['that does well', { coins: 90000 }]]) {
  test(`every word on them can be read on what it stands on: a farm ${farm}`, async ({ page }) => {
    await load(page, more);
    let words = 0;
    for (const what of ['animals', 'market', 'settings', 'city', 'achievements', 'dream']) {
      await page.evaluate((w) => { document.querySelector('.tab-btn[data-tab="farm"]').click(); document.querySelector(w === 'settings' ? '.menu-more[data-more="settings"]' : `.tab-btn[data-tab="${w}"]`).click(); }, what);
      const got = await page.evaluate(() => {
        const ink = (c) => { const [r, g, b, a = 1] = c.match(/[\d.]+/g).map(Number); return /^color/.test(c) ? [r * 255, g * 255, b * 255, a] : [r, g, b, a]; };
        const light = (c) => { const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
        const page = document.querySelector('.tab-screen:not(#farmTab, .hidden)'); const pale = []; let n = 0;
        const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const e = walk.currentNode.parentElement; const said = walk.currentNode.textContent.trim();
          // A button is lit from above and its letters have a shade of their own.
          if (!/[\p{L}\d]/u.test(said) || !e.checkVisibility() || e.closest('button, [aria-disabled="true"]')) continue;
          const sheets = [];
          for (let p = e; p; p = p.parentElement) { const st = getComputedStyle(p); const many = st.backgroundImage.match(/(rgba?|color)\([^)]*\)/g); if (many) sheets.push(ink(many[many.length >> 1])); sheets.push(ink(st.backgroundColor)); if (sheets.at(-1)[3] > 0.95) break; }
          const on = sheets.reverse().reduce((a, b) => over(b, a), [255, 255, 255, 1]); const [a, b] = [light(over(ink(getComputedStyle(e).color), on)), light(on)].sort((p, q) => q - p); n += 1;
          if ((a + 0.05) / (b + 0.05) < 4.5) pale.push(`${((a + 0.05) / (b + 0.05)).toFixed(1)} ${e.className || e.tagName}: ${said.slice(0, 40)}`);
        }
        return { pale, n };
      });
      words += got.n; expect.soft(got.pale, what).toEqual([]);
    }
    expect(words).toBeGreaterThan(80);
  });
}

const open = async (page, what = 'market') => { await page.evaluate((w) => document.querySelector(`.tab-btn[data-tab="${w}"]`).click(), what); expect(await up(page)).toBe(true); await still(page); };

test('it is put away with a stroke, and by one that is long enough', async ({ page }) => {
  test.setTimeout(120_000);
  await load(page);
  await open(page); await stroke(page, [195, 230], [0, 160]); await expect.poll(() => up(page)).toBe(false);
  // Not by a little, and then it is where it was.
  await open(page); await stroke(page, [195, 230], [0, 40], { each: 60 }); await page.waitForTimeout(300); expect(await up(page)).toBe(true);
  expect(await page.evaluate(() => document.body.style.getPropertyValue('--pull'))).toBe('0px');
  // The farm comes down with it while it is held.
  const cdp = await stroke(page, [195, 230], [0, 80], { over: false }); expect(await page.evaluate(() => Math.round(document.getElementById('sheetTop').getBoundingClientRect().top))).toBeGreaterThan(270); expect(await page.evaluate(() => window.Farm3DBridge.covered().bottom)).toBeLessThan(0.66);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await page.waitForTimeout(250); expect(await up(page)).toBe(true);
  // By what is on it, but only from its top: further down that is how one gets back up.
  await stroke(page, [195, 640], [0, -260]); await expect.poll(() => page.evaluate(() => document.getElementById('marketTab').scrollTop)).toBeGreaterThan(100);
  await stroke(page, [195, 420], [0, 120], { each: 30 }); await page.waitForTimeout(250); expect(await up(page)).toBe(true);
  await page.evaluate(() => { document.getElementById('marketTab').scrollTop = 0; }); await stroke(page, [195, 420], [0, 200]); await expect.poll(() => up(page)).toBe(false);
  // On its side it goes the way it came.
  await page.setViewportSize({ width: 844, height: 390 }); await open(page); await stroke(page, [560, 25], [150, 0]); await expect.poll(() => up(page)).toBe(false);
  await open(page, 'animals'); await stroke(page, [500, 200], [180, 8]); await expect.poll(() => up(page)).toBe(false);
});

test('and by its cross, by touching the farm, and by the telephone’s own way back', async ({ page }) => {
  test.setTimeout(120_000);
  await load(page);
  const her = () => page.evaluate(() => window.Farm3DScene.farmerAt());
  const at = await her();
  await open(page); await page.locator('#sheetDown').tap(); expect(await up(page)).toBe(false);
  // The map and what is written under it are there again as soon as the sheet is gone, under the same finger: and it was not they that were touched.
  for (const [x, y] of [[200, 120], [330, 50], [330, 120]]) { await open(page); await page.touchscreen.tap(x, y); await expect.poll(() => up(page)).toBe(false); await page.waitForTimeout(120); await expect(page.locator('#townMap')).not.toHaveClass(/open/); expect(await page.evaluate(() => window.Farm3DScene.going().on)).toBe(false); }
  await page.locator('#townMap').tap(); await expect(page.locator('#townMap')).toHaveClass(/open/); await page.keyboard.press('Escape'); await expect(page.locator('#townMap')).not.toHaveClass(/open/); // but by itself it is
  // Back: once for the sheet, once for the menu, once for the map; and the farm is still there.
  const url = page.url();
  await open(page); await page.goBack({ waitUntil: 'commit' }).catch(() => {}); await expect.poll(() => up(page)).toBe(false);
  await page.locator('#menuBtn').tap(); await page.evaluate(() => window.history.back()); await expect.poll(() => page.evaluate(() => document.body.classList.contains('menu'))).toBe(false);
  await page.locator('#townMap').tap(); await expect(page.locator('#townMap')).toHaveClass(/open/); await page.evaluate(() => window.history.back()); await expect(page.locator('#townMap')).not.toHaveClass(/open/);
  expect(page.url()).toBe(url); await expect(page.locator('body')).toHaveClass(/hand/); expect(await her()).toEqual(at);
});

test('trade is on one and the settings on another; in the page they are together as they were', async ({ page }) => {
  await load(page);
  await page.locator('#menuBtn').tap(); await page.locator('.menu-more[data-more="settings"]').tap();
  await expect(page.locator('#sheetTitle')).toHaveText('Settings'); await expect(page.locator('#difficultyChoice')).toBeVisible(); await expect(page.locator('#sellList')).toBeHidden();
  await expect(page.locator('.tab-btn.active')).toHaveCount(0);
  await tab(page, 'market').tap(); await expect(page.locator('#sheetTitle')).toHaveText('Market'); await expect(page.locator('#sellList')).toBeVisible(); await expect(page.locator('#difficultyChoice')).toBeHidden();
  await page.locator('#toSettings').scrollIntoViewIfNeeded(); await page.locator('#toSettings').tap(); await expect(page.locator('#difficultyChoice')).toBeVisible();
  expect(await page.evaluate(() => document.getElementById('marketTab').scrollTop)).toBe(0);
  await tab(page, 'farm').tap(); await page.locator('#menuBtn').tap(); await page.locator('.menu-more[data-more="page"]').tap(); await expect(page.locator('body')).not.toHaveClass(/whole/); await tab(page, 'market').tap();
  expect(await up(page)).toBe(false); await expect(page.locator('#sellList')).toBeVisible(); await expect(page.locator('#difficultyChoice')).toBeVisible(); await expect(page.locator('#farmTab')).toBeHidden(); await expect(page.locator('#toSettings')).toBeHidden(); await expect(page.locator('#sheetTop')).toBeHidden();
});

test('how to play begins with how she is steered, in the words for what steers her, and says where things are', async ({ page }) => {
  await load(page);
  const said = () => page.evaluate(() => { document.getElementById('helpBtn').click(); const b = document.getElementById('helpBody'); const r = [b.querySelector('h3').textContent.trim(), b.querySelector('section').textContent, (b.textContent.match(/(Market|Settings) → Difficulty/) ?? [])[0]]; document.getElementById('helpCloseBtn').click(); return r; });
  const thumbs = await said(); expect(thumbs[0]).toMatch(/Getting about$/); expect(thumbs[1]).toMatch(/left thumb/); expect(thumbs[1]).not.toMatch(/arrow keys/); expect(thumbs[2]).toBe('Settings → Difficulty');
  await page.evaluate(() => document.querySelector('.menu-more[data-more="page"]').click()); expect((await said())[2]).toBe('Market → Difficulty');
});

test('with a keyboard it is read with the keys she is steered with, and she stays where she is', async ({ page }) => {
  await load(page);
  await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(0, 17), 0); document.querySelector('.tab-btn[data-tab="market"]').click(); }); await still(page);
  const at = await page.evaluate(() => window.Farm3DScene.farmerAt());
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(500); await page.keyboard.up('ArrowUp'); await page.keyboard.press('w');
  expect(await page.evaluate(() => window.Farm3DScene.farmerAt())).toEqual(at);
  await page.keyboard.press('Escape'); expect(await up(page)).toBe(false); await expect(page.locator('body')).toHaveClass(/whole/);
  await page.keyboard.down('ArrowUp'); await expect.poll(() => page.evaluate(() => window.Farm3DScene.farmerAt())).not.toEqual(at); await page.keyboard.up('ArrowUp');
});
