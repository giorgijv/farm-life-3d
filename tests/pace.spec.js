import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/* How fast it is (docs/ART_BIBLE.md §86): what is sent for before there is anything
   to see, who the front door waits for, what happens when the line drops, and
   what the player can open to see how the machine is doing. */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female',
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
const withSave = (page) => page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, makeSave()]);
const since = (page) => page.evaluate(() => window.Farm3DScene?.howFast().since);
const OUT_THERE = [...fs.readFileSync('outthere.js', 'utf8').matchAll(/from '\.\/([^']+)'/g)].map(([, f]) => f);

/* It is drawn here by a machine with no graphics card, and everything that comes after
   the first picture comes a picture at a time: so a small one, and a coarse one. In a window
   the size of a desk it was past two minutes on GitHub before the door could be opened. */
test.use({ viewport: { width: 360, height: 420 } });
test.beforeEach(({ page }) => page.addInitScript(() => {
  const until = setInterval(() => { if (window.Farm3DScene) { clearInterval(until); window.Farm3DScene.giveWay(5); } }, 50);
}));

/** Everything asked for, by name, and which of it before there was a picture. */
function listen(page) {
  const asked = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol)) asked.push({ host: u.host, file: decodeURIComponent(u.pathname.slice(1)) || 'index.html' }); });
  return { asked, names: () => [...new Set(asked.map((a) => a.file))] };
}
const weight = (files) => files.reduce((n, f) => {
  if (!fs.existsSync(f)) return n;
  const raw = fs.readFileSync(f);
  return n + (/\.(js|css|html|json|glb|webmanifest)$/.test(f) ? zlib.gzipSync(raw).length : raw.length);
}, 0);

test.describe('how fast it is', () => {
  test.use({ serviceWorkers: 'block' });

  test('the middle one of the last half minute, and the slowest in a hundred', async ({ page }) => {
    await page.goto('/icons/icon-192.png');
    const got = await page.evaluate(async () => {
      const { buildPace } = await import('/pace.js');
      const none = buildPace().read();
      const some = buildPace(200);
      for (let i = 0; i < 500; i += 1) some.took(900); // long ago, and not to be counted
      for (let i = 0; i < 200; i += 1) some.took(i % 50 === 7 ? 120 : 33);
      const few = buildPace(); few.took(20); few.took(40); few.took(30);
      return { none, some: some.read(), few: few.read() };
    });
    expect(got.none).toEqual({ many: 0, often: 0, slow: 0, worst: 0 });
    expect(got.some.many).toBe(200);
    expect(got.some.often).toBeCloseTo(1000 / 33, 3);
    expect(got.some.slow).toBe(120);
    expect(got.some.worst).toBe(120);
    expect(got.few.often).toBeCloseTo(1000 / 30, 3);
    expect(got.few.worst).toBe(40);
  });

  /* A screen goes sixty or ninety times a second and is never on the hair. None of the
     machines this is tried on is as quick as that, so its time is made for it: each of
     its turns is one of a screen's, however long it took. */
  for (const hz of [60, 90, 120]) {
    test(`on a screen that goes ${hz} times a second there are thirty pictures, and none is late`, async ({ page }) => {
      await withSave(page);
      await page.addInitScript((every) => {
        const real = window.requestAnimationFrame.bind(window); let was = null; let at = performance.now(); let k = 0;
        window.requestAnimationFrame = (then) => real((t) => { if (t !== was) { was = t; k += 1; at += every + Math.sin(k * 2.4) * 0.12; } then(at); });
      }, 1000 / hz);
      await page.goto('/');
      await expect.poll(() => page.evaluate(() => window.Farm3DScene?.howFast().many ?? 0), { timeout: 60_000 }).toBeGreaterThan(40);
      const got = await page.evaluate(() => window.Farm3DScene.howFast());
      expect(got.often).toBeGreaterThan(29); expect(got.often).toBeLessThan(31);
      expect(got.slow).toBeLessThan(35);
    });
  }

  test('what is out there is sent for when there is something to see, and what is never drawn is not', async ({ page }) => {
    test.setTimeout(300_000);
    await withSave(page);
    const { names } = listen(page);
    await page.goto('/?graphics=medium');
    await expect.poll(async () => (await since(page))?.picture ?? null, { timeout: 200_000 }).not.toBeNull();
    const before = names().filter((f) => !OUT_THERE.includes(f) && f !== 'outthere.js');
    // It may have been a moment before we looked, so what came when is asked of the browser.
    const late = await page.evaluate((files) => {
      const { picture } = window.Farm3DScene.howFast().since;
      return performance.getEntriesByType('resource').filter((e) => files.some((f) => new URL(e.name).pathname === `/${f}`)).filter((e) => e.startTime < picture).map((e) => `${e.name} ${Math.round(e.startTime - picture)}`);
    }, [...OUT_THERE, 'outthere.js', 'people/theirs.bin']);
    expect(late).toEqual([]);
    expect(OUT_THERE.length).toBeGreaterThan(8);
    // Her, and the sheets she is covered with, meanwhile.
    expect(before).toEqual(expect.arrayContaining(['people/hers.bin', 'people/skin.webp', 'people/cloth.webp']));
    // The rest is what the picture waits for, and it was 1.65 MB before anybody looked.
    const needed = before.filter((f) => !/^(people|beasts)\//.test(f));
    expect(weight(needed)).toBeGreaterThan(600_000);
    expect(weight(needed)).toBeLessThan(1_030_000); // 45 kB of it the neighbours, whose houses are in it

    await page.evaluate(() => window.Farm3DScene.peopled());
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    const all = names();
    expect(all).toEqual(expect.arrayContaining(['outthere.js', ...OUT_THERE, 'beasts/beasts.bin', 'people/theirs.bin']));
    // There is a better car and there are better animals: not a model of any kind, nor what reads them.
    expect(all.filter((f) => /\.glb$|GLTFLoader/.test(f))).toEqual([]);
    expect(await page.evaluate(() => { const { coach, kit } = window.Farm3DScene.car(); return { coach, kit }; })).toEqual({ coach: true, kit: 0 });
  });

  test('the door waits for her, and for nobody else', async ({ page }) => {
    test.setTimeout(300_000);
    let let_ = null;
    const held = new Promise((done) => { let_ = done; });
    await page.route('**/people/theirs.bin', async (r) => { await held; await r.continue(); });
    await page.goto('/?graphics=medium');
    await expect.poll(async () => (await since(page))?.door ?? null, { timeout: 200_000 }).not.toBeNull();
    const { picture, door } = await since(page);
    expect(door).toBeGreaterThanOrEqual(picture);
    // And she is who she is going to be, with the town still to come.
    expect(await page.evaluate(() => window.Farm3DScene.khoniPeople().bodies)).toBeNull();
    let_();
    expect(await page.evaluate(() => window.Farm3DScene.peopled())).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.khoniPeople().bodies)).not.toBeNull();
  });

  test('a line that drops is tried again, and Farm City is there after all', async ({ page }) => {
    await withSave(page);
    let dropped = 0;
    await page.route(/\/(outthere|civic)\.js/, (r) => { if (dropped < 2) { dropped += 1; return r.abort(); } return r.continue(); });
    await page.goto('/');
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    expect(dropped).toBe(2);
    expect(await page.evaluate(() => window.Farm3DScene.civicClock())).not.toBeNull();
    expect(await page.evaluate(() => window.Farm3DScene.shopWindows().length)).toBe(6);
  });

  test('and with none of it at all, there is still the garden', async ({ page }) => {
    test.setTimeout(120_000);
    await withSave(page);
    const wrong = [];
    page.on('pageerror', (e) => wrong.push(e.message));
    await page.route(/\/outthere\.js/, (r) => r.abort());
    await page.goto('/');
    await expect.poll(async () => (await since(page))?.door ?? null, { timeout: 60_000 }).not.toBeNull();
    // Out of town, and up a High Street that is not there, and home again.
    await page.evaluate(async () => {
      const s = window.Farm3DScene;
      s.travel('farm');
      for (let i = 0; i < 10; i += 1) await new Promise((r) => requestAnimationFrame(r));
      s.travel('khoni');
    });
    const { many } = await page.evaluate(() => window.Farm3DScene.howFast());
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.howFast().many), { timeout: 30_000 }).toBeGreaterThan(many + 10);
    expect(await page.evaluate(() => window.Farm3DScene.place())).toBe('khoni');
    expect(wrong).toEqual([]);
  });

  test('a car is somewhere to be from the first, and the kit\'s if there is no better', async ({ page }) => {
    test.setTimeout(300_000);
    await withSave(page);
    const { names } = listen(page);
    await page.route(/\/outthere\.js/, (r) => r.abort());
    await page.goto('/?graphics=medium');
    await expect.poll(async () => (await since(page))?.picture ?? null, { timeout: 200_000 }).not.toBeNull();
    // Nothing to see of it yet; but it is there to walk into, and to get into.
    const solid = await page.evaluate(() => { const c = window.Farm3DScene.car(); return { stands: c.stands, x: c.x, z: c.z, kit: c.kit, coach: c.coach }; });
    expect(solid.stands).toEqual([solid.x, solid.z]);
    expect(solid.kit).toBe(0);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.car().kit), { timeout: 150_000 }).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.Farm3DScene.car().coach)).toBe(false);
    expect(names().filter((f) => f.startsWith('assets/models/car/') && f.endsWith('.glb'))).toEqual(['assets/models/car/sedan.glb']);
    // The animals she has are the old ones, then: their pens come with the rest of it.
    expect(await page.evaluate(() => window.Farm3DScene.herded())).toBe(false);
    await expect.poll(() => names().filter((f) => f.startsWith('assets/models/cube-pets/') && f.endsWith('.glb')).length).toBeGreaterThan(3);
  });

  test('the player can open how it is running, copy it, and keep it over the farm', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await withSave(page);
    const { asked } = listen(page);
    await page.goto('/');
    await expect.poll(async () => (await since(page))?.door ?? null, { timeout: 60_000 }).not.toBeNull();
    await page.waitForFunction(() => window.Farm3DScene.howFast().many > 20);
    await expect(page.locator('#paceNow')).toBeHidden();

    await page.getByRole('button', { name: /Market/ }).click();
    await expect(page.locator('#howFastList')).toBeHidden();
    await page.getByText('How is it running?').click();
    const rows = page.locator('#howFastList > div');
    await expect(rows).toHaveCount(6);
    const now = await page.evaluate(() => window.Farm3DScene.howFast());
    // Nothing is being drawn here, so it is what it was on the farm.
    await expect(rows.nth(0)).toContainText(`${Math.round(now.often)}, of the 30`);
    await expect(rows.nth(1)).toContainText(`${Math.round(now.slow)} ms`);
    await expect(rows.nth(2)).toContainText('Simple');
    await expect(rows.nth(2)).toContainText(`${now.dots[0]} × ${now.dots[1]}`);
    await expect(rows.nth(3)).toContainText(now.card);
    await expect(rows.nth(4)).toContainText(`${(now.since.picture / 1000).toFixed(1)} seconds`);

    await page.locator('#howFastCopy').click();
    await expect(page.locator('.toast', { hasText: 'Copied' })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const said = await rows.evaluateAll((some) => some.map((r) => `${r.children[0].textContent}: ${r.children[1].textContent}`));
    expect(copied.split('\n')).toEqual(said);

    await page.locator('#howFastShow').click();
    await page.locator('#tabbar [data-tab="farm"]').click();
    await expect(page.locator('#paceNow')).toHaveText(/^\d+ a second · slowest \d+ ms$/);
    await page.reload();
    await expect(page.locator('#paceNow')).toHaveText(/^\d+ a second · slowest \d+ ms$/, { timeout: 60_000 });
    // Nobody else is told any of it.
    expect([...new Set(asked.map((a) => a.host))]).toEqual([new URL(page.url()).host]);
  });
});

test('nothing is put by until she can be let in; and then all that this machine draws with is', async ({ page }) => {
  test.setTimeout(300_000);
  await withSave(page);
  await page.addInitScript(() => {
    // After half a minute it is not waited for any longer, and this may be as slow a machine as that.
    const later = window.setTimeout;
    window.setTimeout = (what, ms, ...a) => (ms === 30_000 ? 0 : later(what, ms, ...a));
    const real = ServiceWorkerContainer.prototype.register;
    ServiceWorkerContainer.prototype.register = function register(...a) { window.putBy = performance.now(); return real.apply(this, a); };
  });
  await page.goto('/?graphics=medium');
  await page.waitForFunction(() => window.putBy, null, { timeout: 200_000 });
  const { door } = await since(page);
  expect(door).not.toBeNull();
  expect(await page.evaluate(() => window.putBy)).toBeGreaterThan(door - 50);
  const wanted = [...fs.readFileSync('sw.js', 'utf8').matchAll(/'\.\/((?:people|beasts)\/[^']+)'/g)].map(([, f]) => f);
  // What is on the disk is what is put by, whatever either is called.
  const there = ['people', 'beasts'].flatMap((d) => fs.readdirSync(d).map((f) => path.posix.join(d, f)));
  expect(wanted.toSorted()).toEqual(there.toSorted());
  await expect.poll(() => page.evaluate(async (files) => {
    const had = await Promise.all(files.map((f) => caches.match(f)));
    return had.filter(Boolean).length;
  }, wanted), { timeout: 60_000 }).toBe(wanted.length);
});

/* The plain scripts share one room: of two functions in it with the same name the later
   one is called, and nobody says so. That is how a farmer could sell the same milk for ever. */
test('no two functions in the plain scripts have the same name', () => {
  const scripts = [...fs.readFileSync('index.html', 'utf8').matchAll(/<script src="([^"]+)"/g)].map(([, f]) => f); expect(scripts).toContain('script.js');
  const names = scripts.flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/^(?:async )?function\*? ([\w$]+)|^(?:const|let|var|class) ([\w$]+)/gm)].map((m) => m[1] ?? m[2]));
  expect(names.length).toBeGreaterThan(300); expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});

/* And nor does anybody say so inside a function, a module's as well: that is how whoever was
   new here got off the minibus at a house that they had not yet been told of. */
test('nowhere have two functions side by side the same name', () => {
  const twice = []; let seen = 0;
  for (const f of fs.readdirSync('.').filter((k) => k.endsWith('.js'))) {
    const rooms = []; // the names there are at each depth, as far as the lines have not come back out of it
    for (const [i, line] of fs.readFileSync(f, 'utf8').split('\n').entries()) {
      if (!line.trim()) continue;
      const deep = line.match(/^ */)[0].length; while (rooms.length && rooms.at(-1).deep > deep) rooms.pop();
      const name = line.match(/^ *(?:export )?(?:async )?function\*? ([\w$]+)/)?.[1]; if (!name) continue;
      if (rooms.at(-1)?.deep !== deep) rooms.push({ deep, names: new Set() });
      const { names } = rooms.at(-1); if (names.has(name)) twice.push(`${f}:${i + 1} ${name}`); names.add(name); seen += 1;
    }
  }
  expect(seen).toBeGreaterThan(1000); expect(twice).toEqual([]);
});
