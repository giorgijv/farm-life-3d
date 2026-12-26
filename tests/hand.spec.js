/* What lies over the picture where the farm is held in a hand (hand.css): that it
   is within reach, out of the way, big enough and no more than there need be. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 5000, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: 'pumpkin', unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: 'carrot', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 9, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, more = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => { Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }); window.felt = []; navigator.vibrate = (ms) => { window.felt.push(ms); return true; }; });
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await expect(page.locator('body')).toHaveClass(/hand/);
}
const frames = (page, n = 3) => page.evaluate(async (k) => { for (let i = 0; i < k; i += 1) await new Promise((r) => requestAnimationFrame(r)); }, n);
/** By the bed in the middle, with it in reach. */
const byTheBed = (page) => page.evaluate(() => { const s = window.Farm3DScene; window.bed ??= s.touchable().find((t) => t.is === 'plot' && t.id === 9).at; s.putHerAt(window.bed.x + 0.8, window.bed.z, -1.5); });

test('a telephone gives all of itself to the farm, with a layout for thumbs; a mouse has the other', async ({ page, browser }) => {
  await load(page);
  await expect(page.locator('body')).toHaveClass(/whole/); // though what it can draw is the simple picture
  await expect(page.locator('#wholeBtn')).toBeHidden(); await expect(page.locator('.tabbar')).toBeHidden();
  const table = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false, serviceWorkers: 'block' }); const p = await table.newPage();
  await p.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, save]);
  await p.goto(page.url()); await p.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await expect(p.locator('body')).not.toHaveClass(/whole/);
  await p.keyboard.press('f'); await expect(p.locator('body')).toHaveClass(/whole/); await expect(p.locator('body')).not.toHaveClass(/hand/);
  await expect(p.locator('#seedHand')).toBeHidden(); await expect(p.locator('#wholeBtn')).toBeVisible();
  await table.close();
});

test('nothing played with is out of reach, too small, over anything else or more than it need be', async ({ page }) => {
  test.slow();
  await load(page);
  const look = () => page.evaluate(() => {
    const [W, H] = [innerWidth, innerHeight]; const m = new Uint8Array(W * H);
    const seen = (e) => !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 0;
    /* What it hides, round where it is round. */
    const paint = (e, inset = 0) => {
      const b = e.getBoundingClientRect(); const [w, h, l, t] = [b.width - inset * 2, b.height - inset * 2, b.left + inset, b.top + inset]; const by = getComputedStyle(e).borderTopLeftRadius;
      const r = inset ? w / 2 : Math.min(parseFloat(by) * (by.endsWith('%') ? w / 100 : 1) || 0, w / 2, h / 2);
      for (let y = Math.max(0, Math.floor(t)); y < Math.min(H, t + h); y += 1) for (let x = Math.max(0, Math.floor(l)); x < Math.min(W, l + w); x += 1) { const [dx, dy] = [Math.max(l + r - x, x - (l + w - r), 0), Math.max(t + r - y, y - (t + h - r), 0)]; if (dx * dx + dy * dy <= r * r) m[y * W + x] = 1; }
    };
    const all = (qs) => qs.flatMap((q) => [...document.querySelectorAll(q)]).filter(seen);
    all(['.stats', '#townMap', '.ap-face', '.ap-say', '#seedHand', '#menuBtn', '.errand-note', '.street-name']).forEach((e) => paint(e)); all(['#driveStick']).forEach((e) => paint(e, 32));
    const far = (e) => { const b = (e.querySelector('.ap-face') ?? e).getBoundingClientRect(); const [x, y] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2]; return Math.min(Math.hypot(x, H - y), Math.hypot(W - x, H - y)); };
    const played = all(['#driveStick', '#actionPrompt', '#seedHand', '#menuBtn']); const others = all(['#townMap', '.errand-note:not(.here)', '#wholeBtn', '.seed-btn', '.tab-btn', '.farmer-feed-btn']);
    const wrong = [];
    for (const e of played) if (far(e) > 200) wrong.push(`${e.id} is ${far(e).toFixed(0)} px off`);
    for (const e of [...played, ...others]) { const b = e.getBoundingClientRect(); if (Math.min(b.width, b.height) < 44) wrong.push(`${e.id || e.className} is ${b.width.toFixed(0)} by ${b.height.toFixed(0)}`); }
    if (played.length + others.length > 5) wrong.push(`there are ${played.length + others.length} of them`);
    const walk = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const p = walk.currentNode.parentElement; const b = p.getBoundingClientRect(); if (!walk.currentNode.textContent.trim() || !seen(p) || b.width < 2 || b.bottom < 0 || b.top > H || getComputedStyle(p).clipPath !== 'none') continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < 12) wrong.push(`letters of ${f} px in ${p.id || p.className}`); }
    const boxes = all(['.stats', '#townMap', '#actionPrompt', '#seedHand', '#menuBtn', '.errand-note', '.street-name', '#driveStick']).map((e) => [e.id || e.className, e.getBoundingClientRect()]);
    boxes.forEach(([p, a], i) => {
      if (a.left < -0.5 || a.right > W + 0.5 || a.top < -0.5 || a.bottom > H + 0.5) wrong.push(`${p} is off the screen`);
      for (const [q, b] of boxes.slice(i + 1)) if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) wrong.push(`${p} is over ${q}`);
    });
    return { covered: (100 * m.reduce((a, b) => a + b, 0)) / (W * H), there: [...played, ...others].map((e) => e.id || e.className), wrong };
  });
  for (const state of ['bed', 'street', 'way']) {
    await byTheBed(page); // where the beds are is asked while they are to be asked about
    await page.evaluate((what) => {
      const s = window.Farm3DScene; const now = window.Farm3DBridge.getState();
      now.story = what === 'way' ? { at: 'way', first: true, picked: 0, earned: 0 } : { at: 'told' };
      if (what === 'street') s.putHerAt(...s.nino7At(0, 17), 0);
      if (what === 'way') { const c = s.khoniCentre().station; s.putHerAt(c.x + 14, c.z, 0); }
    }, state);
    await expect(page.locator(state === 'bed' ? '#seedHand' : state === 'way' ? '#storyNote' : '.street-name')).toBeVisible({ timeout: 15_000 });
    if (state === 'bed') await expect(page.locator('#actionPrompt')).toHaveText('Harvest');
    for (const font of ['', "'DejaVu Sans', Verdana"]) {
      await page.evaluate((f) => { document.body.style.fontFamily = f; }, font);
      for (const [width, height] of [[390, 780], [360, 640], [320, 568], [430, 932], [844, 390], [667, 375], [568, 320]]) {
        await page.setViewportSize({ width, height }); await frames(page, 2);
        const { covered, there, wrong } = await look(); const where = `${width} by ${height}, ${state}${font && ', wide letters'}`;
        expect(wrong, where).toEqual([]);
        expect(there, where).toEqual(expect.arrayContaining(['driveStick', 'menuBtn', 'townMap']));
        expect(covered, where).toBeLessThan(Math.min(width, height) < 360 ? 14 : 10);
      }
    }
    await page.setViewportSize({ width: 390, height: 780 });
  }
});

test('whatever the button can be about has a drawing of its own, and what can only be told is no button', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(() => {
    const { of, names, draw, crop, crops, told } = window.FarmIcons; const kinds = [
      ...['plant', 'harvest', 'clear', 'unlock'].map((intent) => ({ type: 'plot', intent })), ...['cow', 'chicken', 'sheep'].map((kind) => ({ type: 'animal', kind, intent: 'collect' })), { type: 'animal', kind: 'cow', intent: 'feed' },
      { type: 'store', act: 'take' }, { type: 'store', act: 'back' }, { type: 'privy', act: 'in' }, { type: 'privy', act: 'out' }, { type: 'car' }, { type: 'park' }, { type: 'halt' }, { type: 'enter' }, { type: 'enter', shut: true }, { type: 'leave' }, { type: 'counter' },
      ...['talk', 'accept', 'deliver', 'key', 'ride', 'sit', 'stand', 'sell', 'shut', 'fetch', 'far'].map((what) => ({ type: 'town', town: true, what })),
    ];
    const drawn = kinds.map(of); const shapes = names.map((n) => draw(n));
    return { missing: drawn.filter((n) => !names.includes(n)), alike: shapes.length - new Set(shapes).size, used: new Set(drawn).size, crops, own: new Set(crops.map(crop)).size, sown: Object.keys(window.Farm3DBridge.CROPS ?? {}), told: kinds.filter(told).map((k) => k.what ?? k.type) };
  });
  expect(got.missing).toEqual([]); expect(got.alike).toBe(0); expect(got.used).toBeGreaterThan(24); expect(got.own).toBe(8);
  expect(got.told).toEqual(['enter', 'shut', 'fetch', 'far']);
  // The words are the ones there always were; the telephone's little pictures are not to be seen in them.
  const said = await page.evaluate(() => { window.Farm3DBridge.showPrompt({ type: 'town', town: true, what: 'sell', label: '🧺 Sell it all for 120💰' }); const b = document.getElementById('actionPrompt'); const parts = [...document.getElementById('actionSay').children]; return { all: b.textContent.trim(), seen: parts.filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.textContent).join(''), svg: document.getElementById('actionFace').querySelectorAll('svg').length, told: b.classList.contains('told') }; });
  expect(said).toEqual({ all: '🧺 Sell it all for 120💰', seen: 'Sell it all for 120💰', svg: 1, told: false });
  // What is to be sown is what is drawn, and with nothing to sow it is no button either.
  const sow = await page.evaluate(() => { const st = window.Farm3DBridge.getState(); const b = document.getElementById('actionPrompt'); const as = document.createElement('span'); as.innerHTML = window.FarmIcons.crop('pumpkin'); const face = () => [document.getElementById('actionFace').innerHTML === as.innerHTML, b.classList.contains('told')]; window.Farm3DBridge.showPrompt({ type: 'plot', plot: 2, intent: 'plant' }); const one = face(); st.selectedSeed = null; window.Farm3DBridge.showPrompt({ type: 'plot', plot: 2, intent: 'plant' }); return [one, face()]; });
  expect(sow).toEqual([[true, false], [false, true]]);
});

test('the seed is in her hand by the beds, and the rest of them are behind it', async ({ page }) => {
  await load(page); await byTheBed(page);
  const inHand = page.locator('#seedHand'); const tray = page.locator('#seedBar');
  await expect(inHand).toBeVisible(); await expect(inHand).toHaveAccessibleName('Pumpkin in hand, 35 coins a bed. Another seed'); await expect(page.locator('#seedHandCost')).toHaveText('35'); await expect(tray).toBeHidden();
  await inHand.tap(); await expect(tray).toBeVisible(); await expect(inHand).toBeHidden(); await expect(page.locator('#actionPrompt')).toBeHidden();
  const far = await tray.locator('.seed-btn').evaluateAll((all) => Math.max(...all.map((e) => { const b = e.getBoundingClientRect(); return Math.hypot(innerWidth - (b.left + b.right) / 2, innerHeight - (b.top + b.bottom) / 2); })));
  expect(far).toBeLessThan(230); // the furthest of eight, once
  await tray.locator('.seed-btn').nth(5).tap();
  await expect(tray).toBeHidden(); await expect(inHand).toHaveAccessibleName(/^Tomato in hand, 27 coins/);
  expect(await page.evaluate(() => window.Farm3DBridge.getState().selectedSeed)).toBe('tomato');
  // Touched beside, they go down again, and that is all that does.
  const at = await page.evaluate(() => window.Farm3DScene.farmerAt());
  await inHand.tap(); await expect(tray).toBeVisible(); await page.touchscreen.tap(290, 330); await expect(tray).toBeHidden();
  expect(await page.evaluate(() => window.Farm3DScene.going().on)).toBe(false); expect(await page.evaluate(() => window.Farm3DScene.farmerAt())).toEqual(at);
  // In the street there is no use for them, and there they are not.
  await inHand.tap(); await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(0, 17), 0); });
  await expect(inHand).toBeHidden(); await expect(tray).toBeHidden(); expect(await page.evaluate(() => document.body.classList.contains('seeds'))).toBe(false);
});

test('all the rest is behind one button, in the same corner; and it answers the finger', async ({ page }) => {
  await load(page, { story: { at: 'way', first: true, picked: 0, earned: 0 } });
  await page.evaluate(() => { const s = window.Farm3DScene; const c = s.khoniCentre().station; s.putHerAt(c.x + 14, c.z, 0); });
  const menu = page.locator('#menuBtn'); const more = (what) => page.locator(`.menu-more[data-more="${what}"]`);
  await menu.tap(); expect(await page.evaluate(() => window.felt)).toEqual([8]);
  for (const what of ['map', 'help', 'sound', 'letter', 'page']) await expect(more(what)).toBeVisible();
  await expect(page.locator('.tab-btn')).toHaveCount(6); await expect(page.locator('#storyPost')).toBeHidden();
  await more('sound').tap(); await expect(page.locator('#moreSound')).toHaveText('Sound is on'); await expect(more('map')).toBeVisible(); // that is told where it is
  // Touched beside it goes down again, and that is all that does.
  const at = await page.evaluate(() => window.Farm3DScene.farmerAt()); await page.touchscreen.tap(60, 330); await expect(more('help')).toBeHidden();
  expect(await page.evaluate(() => window.Farm3DScene.going().on)).toBe(false); expect(await page.evaluate(() => window.Farm3DScene.farmerAt())).toEqual(at); await page.locator('#menuBtn').tap();
  await more('letter').tap(); await expect(page.locator('#letter')).toBeVisible(); await page.locator('#letterGo').tap();
  await menu.tap(); await more('map').tap(); await expect(page.locator('#townMap')).toHaveAttribute('aria-expanded', 'true'); await expect(menu).toBeHidden(); await page.keyboard.press('Escape'); await expect(menu).toBeVisible();
  await menu.tap(); await more('help').tap(); await expect(page.locator('#helpPanel')).toBeVisible(); await page.keyboard.press('Escape');
  await menu.tap(); await more('page').tap(); await expect(page.locator('body')).not.toHaveClass(/whole|hand/); await expect(page.locator('.menu-more').first()).toBeHidden();
  await page.locator('#wholeBtn').tap(); await expect(page.locator('body')).toHaveClass(/hand/);
  // The one large button is felt more than the rest; and nobody who would rather not has it at all.
  await page.evaluate(() => { const s = window.Farm3DScene; s.keepOn(); window.felt.length = 0; }); await expect(page.locator('#actionPrompt')).toHaveText('✋ Stop here');
  await page.locator('#actionPrompt').tap(); expect(await page.evaluate(() => window.felt)).toEqual([14]);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await menu.tap(); expect(await page.evaluate(() => window.felt)).toEqual([14]);
});

test('the slip is a way there from far off, and by it only something to read', async ({ page }) => {
  await load(page, { story: { at: 'way', first: true, picked: 0, earned: 0 } });
  await page.evaluate(() => { const s = window.Farm3DScene; const c = s.khoniCentre().station; s.putHerAt(c.x + 14, c.z, 0); });
  const note = page.locator('#storyNote'); await expect(note).toBeVisible(); await expect(note).not.toHaveClass(/here/);
  await page.locator('#storyGo').tap(); await expect.poll(() => page.evaluate(() => window.Farm3DScene.going().on)).toBe(true);
  await page.evaluate(() => { const s = window.Farm3DScene; s.halt(); s.putHerAt(...s.nino7At(-3, 14), 0); });
  await expect(note).toHaveClass(/here/, { timeout: 15_000 });
  const b = await note.boundingBox(); expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [b.x + b.width / 2, b.y + b.height / 2])).toBe('farmCanvas');
});
