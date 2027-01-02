/* The piano upstairs (piano.js), and what there is to play on it (tunes.js): first by
   themselves, as numbers; and then in the house, with a finger, with ten, with a table's
   own keys, and without a sound. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told', read: [] }, selectedSeed: null, unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1, inventory: { wheat: 9, corn: 9, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: false, musicOn: false, natureOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
/** Upstairs, standing before the stool. */
async function load(page, more = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
  await page.goto('/'); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async () => {
    const s = window.Farm3DScene; await s.solidsReady(); window.plan = await import('/plot.js'); if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    window.before = () => { s.enter('front'); const [a, b, , d] = s.interior().stands['piano stool']; s.putHerAt(...window.plan.houseToTown((a + b) / 2, d + 0.4), window.plan.LOT.yaw + Math.PI); }; window.before();
    /** What there is to be seen of it from here on, each time there is a picture. */
    window.seen = []; const look = () => { const { pianoState } = s; const p = pianoState(); if (p.on) window.seen.push({ t: performance.now(), down: p.down, hands: p.hands, wants: p.wants }); requestAnimationFrame(look); }; look();
    window.said = []; const b = window.Farm3DBridge; const say = b.announce; b.announce = (t) => { window.said.push(t); say(t); };
  });
}
const state = (page) => page.evaluate(() => window.Farm3DScene.pianoState());
const prompt = (page) => page.locator('#actionPrompt');
const sit = async (page) => { await page.waitForFunction(() => !window.Farm3DScene.pianoState().seated); await expect(prompt(page)).toHaveAttribute('aria-label', /Play the piano/); await expect(prompt(page)).toBeVisible(); await prompt(page).evaluate((b) => b.click()); await expect(page.locator('#piano')).toBeVisible({ timeout: 15_000 }); await page.locator('#piano').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished))); };
/** One finger on the glass, or one of several. */
const finger = (page, kind, id, key, { to = key } = {}) => page.evaluate(([k, i, on, over]) => {
  const at = (q) => { const b = document.querySelector(`#piano [data-key="${q}"]`).getBoundingClientRect(); return { clientX: b.x + b.width / 2, clientY: b.bottom - 8 }; };
  document.querySelector(`#piano [data-key="${on}"]`).dispatchEvent(new PointerEvent(k, { pointerId: i, pointerType: 'touch', isPrimary: i === 1, bubbles: true, cancelable: true, ...at(over) }));
}, [kind, id, key, to]);

test('the tunes: each bar of each hand is as long as a bar is, the tune is one note at a time, and both are on the piano', async ({ page }) => {
  await page.route('**/bare.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })); await page.goto('/bare.html');
  const got = await page.evaluate(async () => {
    const { TUNES, keyOf, read } = await import('/tunes.js'); const bad = []; const sharp = [];
    for (const t of TUNES) {
      const [r, l] = [read(t.right), read(t.left)];
      for (const [hand, h] of Object.entries({ r, l })) { h.bars.forEach((b, i) => { const want = (t.up ?? 0) + (i + (t.up ? 0 : 1)) * t.bar; if (Math.abs(b - want) > 1e-9) bad.push([t.id, hand, i + 1, b, want]); }); if (h.notes.some((n) => !(n.key >= 28 && n.key <= 100) || !(n.long > 0))) bad.push([t.id, hand, 'keys']); }
      if (r.long !== l.long) bad.push([t.id, r.long, l.long]);
      for (let i = 1; i < r.notes.length; i += 1) if (r.notes[i].at < r.notes[i - 1].at + r.notes[i - 1].long - 1e-9) bad.push([t.id, 'two at once', i]);
      // Nothing held against its neighbour a half tone off for a beat or more, but for the one of them that is written so.
      for (const a of r.notes) for (const b of l.notes) if (Math.min(a.at + a.long, b.at + b.long) - Math.max(a.at, b.at) > 0.99 && Math.abs(a.key - b.key) === 1) sharp.push(t.id);
    }
    const small = read('C4:1 D4 | E4:.5 -  F4+A4:1 _ | G4:3');
    return { bad, sharp: [...new Set(sharp)], ids: TUNES.map((t) => t.id), keys: ['C4', 'A4', 'F#3', 'B1'].map(keyOf), small };
  });
  expect(got.bad).toEqual([]); expect(got.sharp.filter((id) => id !== 'slow')).toEqual([]); expect(new Set(got.ids).size).toBe(7); expect(got.keys).toEqual([60, 69, 54, 35]);
  expect(got.small.bars).toEqual([2, 5, 8]); expect(got.small.notes.map((n) => [n.at, n.key, n.long])).toEqual([[0, 60, 1], [1, 62, 1], [2, 64, 0.5], [3, 65, 1], [3, 69, 2], [5, 67, 3]]);
});

test('the strings: each is in tune, those between two of them as well; a tune is heard, and never too loud; and nothing at all where it is off', async ({ page }) => {
  await page.route('**/bare.html', async (r) => { const index = await (await page.request.get('/index.html')).text(); r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` }); }); await page.goto('/bare.html');
  const got = await page.evaluate(async () => {
    const { buildStrings } = await import('/piano.js'); const { TUNES, read } = await import('/tunes.js'); const RATE = 32000; const out = { off: {}, tunes: {} };
    const hear = async (secs, notes, volume = 0.7) => { const ctx = new OfflineAudioContext(1, RATE * secs, RATE); const p = buildStrings(() => ({ ctx, volume })); for (const [key, how] of notes) p.strike(key, how); return (await ctx.startRendering()).getChannelData(0); };
    for (const key of [40, 52, 60, 61, 62, 69, 76]) {
      const s = await hear(1, [[key, {}]]); const f = 440 * 2 ** ((key - 69) / 12); // how far its first part has turned in a twentieth of a second, against how far it should have
      const turned = (from) => { let c = 0; let d = 0; for (let i = 0; i < 6400; i += 1) { const w = (2 * Math.PI * f * (from + i)) / RATE; const win = 1 - Math.cos((2 * Math.PI * i) / 6400); c += s[from + i] * Math.cos(w) * win; d += s[from + i] * Math.sin(w) * win; } return Math.atan2(-d, c); };
      const by = turned(4800) - turned(3200); out.off[key] = 1200 * Math.log2(1 + Math.atan2(Math.sin(by), Math.cos(by)) / (2 * Math.PI * f * 0.05));
    }
    for (const t of TUNES) { const d = await hear(8, [[t.right, 0.74], [t.left, 0.5]].flatMap(([h, hard]) => read(h).notes.filter((n) => n.at * t.beat < 7).map((n) => [n.key, { late: n.at * t.beat, long: n.long * t.beat, hard }]))); out.tunes[t.id] = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); }
    out.none = (await hear(1, [[60, {}]], 0)).every((v) => v === 0);
    const long = await hear(3, [[60, { long: 0.5 }]]); const loud = (from) => Math.sqrt(long.subarray(from * RATE, (from + 0.2) * RATE).reduce((a, v) => a + v * v, 0)); out.gone = loud(1.6) / loud(0.2);
    return out;
  });
  for (const [key, cents] of Object.entries(got.off)) expect(Math.abs(cents), `${key}`).toBeLessThan(4);
  for (const [id, most] of Object.entries(got.tunes)) { expect(most, id).toBeGreaterThan(0.2); expect(most, id).toBeLessThan(0.95); }
  expect(got.none).toBe(true); expect(got.gone).toBeLessThan(0.02);
});

test('she sits down at it and the keys are in the picture; it is listened to, with her hands where the notes are; and she gets up again', async ({ page }) => {
  await load(page); const was = await page.evaluate(() => window.Farm3DScene.farmerAt()); await sit(page);
  // On the stool, facing it, with nothing to walk with or press but what is there.
  await page.waitForFunction(() => window.Farm3DScene.khoniLife().seated); await page.waitForTimeout(300);
  const at = await page.evaluate(() => { const s = window.Farm3DScene; const [u, v] = window.plan.townToHouse(s.farmerAt().x, s.farmerAt().z); const [a, b, c, d] = s.interior().stands['piano stool']; const shown = (q) => { const el = document.querySelector(q); return !!el && getComputedStyle(el).visibility !== 'hidden' && el.offsetParent !== null; }; return { u, v, stool: [a, b, c, d], stick: shown('.drive-stick'), press: shown('#actionPrompt'), map: shown('.town-map'), in: document.activeElement.id }; });
  await page.waitForFunction(() => window.Farm3DScene.pianoState().sits); expect(Math.abs(at.u - (at.stool[0] + at.stool[1]) / 2), JSON.stringify(at)).toBeLessThan(0.06); expect(Math.abs(at.v - (at.stool[2] + at.stool[3]) / 2)).toBeLessThan(0.12); expect(at.in).toBe('piano'); expect([at.stick, at.press, at.map]).toEqual([false, false, false]);
  await expect(page.locator('#piano')).toHaveCSS('visibility', 'visible');
  await page.getByRole('button', { name: 'Listen' }).click(); await expect(page.locator('.piano-says')).toHaveText('Ah! vous dirai-je, maman: she plays it.');
  await page.waitForFunction(() => { const keys = window.seen.flatMap((p) => p.down); return [60, 67, 69, 65, 48].every((k) => keys.includes(k)); }, null, { timeout: 20_000 });
  const got = await page.evaluate(() => { const first = []; for (const { down } of window.seen) for (const k of down) if (k >= 58 && first.at(-1) !== k) first.push(k); return { first, last: window.seen.slice(-20) }; });
  expect(got.first.slice(0, 5)).toEqual([60, 67, 69, 67, 65]);
  for (const { hands, wants } of got.last) for (const i of [0, 1]) expect(Math.abs(hands[i][0] - wants[i][0]) + Math.abs(hands[i][1] - wants[i][1]), JSON.stringify([hands, wants])).toBeLessThan(0.09);
  // The picture has come down to her: the keys are in what the panel leaves of it.
  const keys = await page.evaluate(() => { const s = window.Farm3DScene; const box = document.getElementById('piano').getBoundingClientRect(); const [a, b, c] = s.interior().stands['piano stool']; const on = (u, v, y) => { const [x, z] = window.plan.houseToTown(u, v); const q = s.onScreen(x, y, z); return { x: q.x, y: q.y }; }; return { top: box.top, left: on((a + b) / 2 - 0.45, c - 0.3, 0.68), right: on((a + b) / 2 + 0.3, c - 0.3, 0.68) }; });
  expect(keys.right.x - keys.left.x).toBeGreaterThan(170);
  for (const p of [keys.left, keys.right]) { expect(p.x).toBeGreaterThan(-60); expect(p.x).toBeLessThan(400); expect(p.y).toBeGreaterThan(100); expect(p.y).toBeLessThan(keys.top); }
  expect(await page.evaluate(() => window.Farm3DBridge.kept().piano)).toMatchObject({ learnt: 0 });
  await page.getByRole('button', { name: 'Get up' }).click(); await expect(page.locator('#piano')).toBeHidden(); await expect(prompt(page)).toHaveAttribute('aria-label', /Play the piano/, { timeout: 10_000 });
  const up = await page.evaluate(() => window.Farm3DScene.farmerAt()); expect(Math.hypot(up.x - was.x, up.z - was.z)).toBeLessThan(0.6); expect(await page.evaluate(() => document.body.classList.contains('at-piano'))).toBe(false); expect(page.broke).toEqual([]);
});

test('touched from across the room, she goes to it and sits down', async ({ page }) => {
  await load(page); await page.evaluate(() => window.Farm3DScene.putHerAt(...window.plan.houseToTown(2.2, 0.9), 0)); await page.waitForTimeout(600);
  const [x, y] = await page.evaluate(() => { const t = window.Farm3DScene.touchable().find((k) => k.is === 'piano'); return [t.x, t.y]; }); await page.touchscreen.tap(x, y);
  await expect.poll(() => page.evaluate(() => { window.Farm3DScene.walkOn(0.2); return window.Farm3DScene.pianoState().sits; }), { timeout: 20_000 }).toBe(true); await expect(page.locator('#piano')).toBeVisible({ timeout: 15_000 });
});

test('a tune is learnt: the next key is lit, a wrong one is no harm, and the last one is kept for good', async ({ page }) => {
  await load(page); await sit(page); await page.locator('[data-tune="slow"]').click(); await page.getByRole('button', { name: 'Learn it' }).click();
  const notes = await page.evaluate(async () => { const { TUNES, read } = await import('/tunes.js'); return read(TUNES.find((t) => t.id === 'slow').right).notes.map((n) => n.key); });
  await expect(page.locator(`.next[data-key="${notes[0]}"]`)).toHaveCount(1); await finger(page, 'pointerdown', 1, notes[0] - 1); await finger(page, 'pointerup', 1, notes[0] - 1); expect((await state(page)).k).toBe(0);
  for (const [i, key] of notes.entries()) { expect(await state(page), `${i}`).toMatchObject({ how: 'learns', next: key, k: i }); await finger(page, 'pointerdown', 1, key); await finger(page, 'pointerup', 1, key); }
  await expect(page.locator('.piano-says')).toHaveText('That was all of it, and it was you.', { timeout: 15_000 }); await expect(page.locator('[data-tune="slow"]')).toHaveClass(/known/); await expect(page.locator('[data-tune="joy"]')).not.toHaveClass(/known/);
  expect(await page.evaluate(() => ({ kept: window.Farm3DBridge.kept().piano, day: window.Farm3DBridge.getState().day }))).toMatchObject({ kept: { day: 3, learnt: 16 }, day: 3 });
  await page.reload(); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 }); const kept = await page.evaluate(async () => { const { clean } = await import('./deeds.js'); const k = window.Farm3DBridge.kept(); return [k.piano, clean(k).piano, clean({ piano: { day: 2, learnt: 999 } }).piano, clean({ piano: 'x' }).piano]; });
  expect(kept).toEqual([{ day: 3, learnt: 16 }, { day: 3, learnt: 16 }, { day: 2, learnt: expect.any(Number) }, undefined]); expect(kept[2].learnt).toBeLessThan(128);
});

test('several fingers, one that slides, a table’s own keys; and whoever wants to go gets up', async ({ page }) => {
  await load(page); await sit(page); const down = async () => (await state(page)).down.sort();
  await finger(page, 'pointerdown', 1, 60); await finger(page, 'pointerdown', 2, 64); expect(await down()).toEqual([60, 64]);
  await finger(page, 'pointermove', 2, 64, { to: 65 }); expect(await down()).toEqual([60, 65]); await finger(page, 'pointerup', 1, 60); expect(await down()).toEqual([65]); await finger(page, 'pointerup', 2, 65); expect(await down()).toEqual([]);
  const from = (await state(page)).from; await page.getByRole('button', { name: 'Higher keys' }).click(); expect((await state(page)).from).toBe(from + 12); await page.getByRole('button', { name: 'Lower keys' }).click();
  // A is C, W is C sharp: and she does not walk off with either.
  const sat = await page.evaluate(() => window.Farm3DScene.farmerAt()); const keys = []; for (const k of ['a', 'w', 's']) { await page.keyboard.down(k); keys.push(...await down()); await page.keyboard.up(k); } expect(keys[1] - keys[0]).toBe(1); expect(keys[2] - keys[0]).toBe(2); expect(keys[0] % 12).toBe(0);
  expect((await state(page)).sits).toBe(true); const still = await page.evaluate(() => window.Farm3DScene.farmerAt()); expect(Math.hypot(still.x - sat.x, still.z - sat.z)).toBeLessThan(0.03); // but for the last of sitting down, on a slow machine
  await page.keyboard.press('Escape'); await expect(page.locator('#piano')).toBeHidden(); await expect(prompt(page)).toHaveAttribute('aria-label', /Play the piano/, { timeout: 10_000 });
  await sit(page); await page.keyboard.down('ArrowDown'); await expect(page.locator('#piano')).toBeHidden(); await page.keyboard.up('ArrowDown');
  // And out of the house some other way, with a tune going: it does not stay in the picture.
  await page.evaluate(() => window.before()); await sit(page); await page.getByRole('button', { name: 'Listen' }).click(); await page.evaluate(() => window.Farm3DScene.leave('front')); await expect(page.locator('#piano')).toBeHidden(); expect(page.broke).toEqual([]);
});

test('where the sound is off it says so, and turns it on; and what plays in the background stops for it', async ({ page }) => {
  await load(page, { muted: true, musicOn: true }); await sit(page); await expect(page.locator('.piano-says')).toHaveText('The sound is off.'); const on = page.getByRole('button', { name: 'Turn the sound on' });
  await on.click(); await expect(on).toBeHidden(); await expect(page.locator('.piano-says')).toHaveText('Touch the keys. Or choose a tune.');
  expect(await page.evaluate(() => ({ muted: window.Farm3DBridge.getState().muted, music: window.Farm3DBridge.sound().music }))).toEqual({ muted: false, music: false });
  await page.getByRole('button', { name: 'Get up' }).click(); expect(await page.evaluate(() => window.Farm3DBridge.sound().music)).toBe(true);
});

test('with no line to the rest of the world she sits there and is told; and the next time it is there', async ({ page }) => {
  await page.route('**/piano.js', (r) => r.abort()); await load(page); await expect(prompt(page)).toHaveAttribute('aria-label', /Play the piano/); await prompt(page).evaluate((b) => b.click());
  await expect(prompt(page)).toHaveAttribute('aria-label', /Get up/, { timeout: 10_000 }); await expect.poll(() => page.evaluate(() => window.said.at(-1))).toMatch(/wants a line/); expect(await page.evaluate(() => document.body.classList.contains('at-piano'))).toBe(false);
  await prompt(page).evaluate((b) => b.click()); await expect(prompt(page)).toHaveAttribute('aria-label', /Play the piano/, { timeout: 10_000 }); await page.unroute('**/piano.js'); await sit(page);
});

test('it is heard over the road: whoever is spoken to that day or the day after has something to say about it', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const { NEIGHBOURS } = await import('./neighbours.js'); const { speak } = await import('./sayings.js'); const n = { hour: 11, rain: 0, season: 'spring', ...window.Farm3DBridge.neighbours.now(false), day: 20, tales: {}, feast: null };
    const says = (id, heard, last = 19) => speak(id, { ...n, heard }, { met: 2, last, told: {}, heard: [] }, () => 0).en; const about = /piano|play/i; const out = { now: [], then: [], not: [], twice: [] };
    for (const id of Object.keys(NEIGHBOURS)) { if (about.test(says(id, { played: 20, tunes: 1 }))) out.now.push(id); if (about.test(says(id, { played: 19, tunes: 1 }))) out.then.push(id); if (about.test(says(id, { played: 17, tunes: 7 })) || about.test(says(id, {}))) out.not.push(id); }
    return { ...out, all: Object.keys(NEIGHBOURS), seven: says('zhuzhuna', { played: 20, tunes: 7 }) };
  });
  expect(got.now).toEqual(got.all); expect(got.then).toEqual(got.all); expect(got.not).toEqual([]); expect(got.seven).toMatch(/All seven/);
});

for (const [w, h] of [[320, 568], [844, 390], [1280, 720]]) {
  test(`it fits ${w} × ${h}: nothing to press is small or out of the picture, and no key is too narrow for a finger`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await load(page, { muted: true }); await sit(page); await page.waitForTimeout(450);
    const got = await page.evaluate(() => { const box = (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom, el.className, el.textContent]; }; return { press: [...document.querySelectorAll('.piano-up, .piano-do, .piano-move')].map(box), keys: [...document.querySelectorAll('.piano-white')].map(box), tunes: [...document.querySelectorAll('.piano-tune')].map(box), top: document.getElementById('piano').getBoundingClientRect().top }; });
    for (const [l, t, r, b, , what] of [...got.press, ...got.keys]) { expect(l, what).toBeGreaterThanOrEqual(-1); expect(r, what).toBeLessThanOrEqual(w + 1); expect(t, what).toBeGreaterThanOrEqual(got.top - 1); expect(b, what).toBeLessThanOrEqual(h + 1); }
    for (const [, t, , b, , what] of [...got.press, ...got.tunes]) expect(b - t, what).toBeGreaterThanOrEqual(43.5); for (const [l, t, r, b] of got.keys) { expect(r - l).toBeGreaterThanOrEqual(29); expect(b - t).toBeGreaterThanOrEqual(80); }
    expect(got.top / h).toBeGreaterThan(0.28);
  });
}
