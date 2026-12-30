/* A newer version of the game (sw.js, the top of index.html, and `NEWER` in script.js):
   that it is there on the first visit after it, and all of it; that whoever is playing goes
   on with the one that they began with until they take the other; and that there is always
   a whole one with no net at all, or with one that does not answer. */
import { test, expect } from '@playwright/test';
import http from 'http';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '..');
const page0 = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const NOW = Number(/<html[^>]* data-version="v(\d+)"/.exec(page0)?.[1]);
const NEXT = NOW + 7;
test.describe.configure({ timeout: 240_000 }); // most of them load the whole game three or four times
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };

/* The worker as it was up to v112, in short: a page from the net, all else as it was put by. */
const BEFORE = {
  'index.html': '<!DOCTYPE html><title>Before</title><script src="script.js"></script>',
  'script.js': "navigator.serviceWorker.register('sw.js'); self.madeIn = { 'script.js': 'before' };",
  'scene.js': "(self.madeIn ??= {})['scene.js'] = 'before'; self.Farm3DScene = {};",
  'sw.js': `const V = 'farm-life-3d-v112';
    self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(V); await Promise.allSettled(['./', './index.html', './script.js', './scene.js'].map((u) => c.add(u))); await self.skipWaiting(); })()));
    self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
    self.addEventListener('fetch', (e) => { const { request } = e; if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
      const keep = (r) => { if (r.ok) { const copy = r.clone(); caches.open(V).then((c) => c.put(request, copy)); } return r; };
      if (request.mode === 'navigate') { e.respondWith(fetch(request).then(keep).catch(() => caches.match('./index.html'))); return; }
      e.respondWith(caches.match(request).then((hit) => { const net = fetch(request).then(keep).catch(() => hit); return hit || net; })); });`,
};

/* A place for it to be served from, as it is really served: a browser may keep a file for ten
   minutes without asking. (Not if anything is turned back on its way by `page.route`: then it
   keeps nothing, and so the people and the beasts are missing here.) Every script says which
   release it is of. */
const test1 = test.extend({
  site: async ({}, use) => {
    let [now, silent] = [NOW, false];
    const made = (rel) => {
      if (now === 'before') return BEFORE[rel] ?? null;
      const file = path.join(ROOT, rel); if (/^(people|beasts)\//.test(rel) || !file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return null;
      if (rel === 'index.html') return page0.replace(`data-version="v${NOW}"`, `data-version="v${now}"`);
      if (rel === 'sw.js') return fs.readFileSync(file, 'utf8').replace(`'farm-life-3d-v${NOW}'`, `'farm-life-3d-v${now}'`);
      if (rel.endsWith('.js')) return `${fs.readFileSync(file, 'utf8')}\n;(self.madeIn ??= {})[${JSON.stringify(rel)}] = ${JSON.stringify(now)};`;
      return fs.readFileSync(file);
    };
    const server = http.createServer((req, res) => {
      if (silent) return; // it is taken, and nothing is said
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
      const body = made(rel); const tag = `"${now}-${rel}"`; const kept = { ETag: tag, 'Cache-Control': now === 'before' ? 'max-age=0' : 'max-age=600' };
      if (body === null) res.writeHead(404).end('Not found');
      else if (req.headers['if-none-match'] === tag) res.writeHead(304, kept).end();
      else res.writeHead(200, { ...kept, 'Content-Type': TYPES[path.extname(rel)] ?? 'application/octet-stream' }).end(body);
    });
    await new Promise((ok) => { server.listen(0, '127.0.0.1', ok); });
    const shut = () => new Promise((ok) => { server.close(ok); server.closeAllConnections(); });
    await use({ url: `http://127.0.0.1:${server.address().port}/?graphics=simple`, release: (v) => { now = v; }, silence: (is) => { silent = is; server.closeAllConnections(); /* those that were never answered as well: a browser has six, and no more */ }, shut });
    await shut();
  },
});

const SAVE = 'farmLife3dSave_v1';
const save = {
  coins: 123, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })), pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 }, stats: { totalHarvested: 0, totalCoinsEarned: 0 },
  unlockedAchievements: ['first_harvest'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, muted: true, musicOn: false, volume: 0.7, onboarded: true,
};
/** Somebody with a farm, or without one yet; whose clock can be put on, and stays so. */
async function somebody(page, { farmer = 'female' } = {}) {
  await page.addInitScript(([k, v]) => {
    const real = Date.now; Date.now = () => real() + Number(sessionStorage.getItem('later') ?? 0);
    if (v && !localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ ...v, farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now() }));
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 });
  }, [SAVE, farmer && { ...save, farmer }]);
  page.visits = 0; page.on('domcontentloaded', () => { page.visits += 1; });
}
/** Which releases the scripts of the page are of that is open, when it is up; and how many scripts. */
const madeIn = async (page) => {
  await page.waitForFunction(() => window.Farm3DScene && self.madeIn?.['scene.js'], null, { timeout: 90_000 });
  const all = Object.values(await page.evaluate(() => self.madeIn)); return { of: [...new Set(all)], many: all.length > 40 };
};
const kept = (page) => page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('farm-life-3d-')).map((n) => Number(n.split('-v')[1])).sort());
/** Its worker is there, has put by what there is, and is in charge. For that the one before
    it has to have nothing to do. A browser stops it then; but not while somebody has a
    debugger on it, which is how a test is run: every fifth time it was never done. (With
    none, thirty times out of thirty: at once, or after half a minute.) So it is stopped here. */
async function settled(page, v) {
  const browser = await page.context().newCDPSession(page); await browser.send('ServiceWorker.enable'); let told = 0;
  await expect.poll(async () => {
    const [is, waits] = await page.evaluate(async () => { const at = await navigator.serviceWorker.getRegistration(); return [navigator.serviceWorker.controller?.state === 'activated' ? (await caches.keys()).map((n) => Number(n.split('-v')[1])).join() : '', !!at?.waiting && !at.installing]; }).catch(() => ['', false]);
    told = waits ? told + 1 : 0; if (told > 3) { told = 0; await browser.send('ServiceWorker.stopAllWorkers'); }
    return is;
  }, { timeout: 90_000 }).toBe(String(v));
  await browser.detach();
}
/** What is only sent for when it is wanted, and by then through the worker. Of which one was
    just stopped (above), with what it was asked for in its hands: so once more, as the game does. */
const LATE = ['counter.js', 'counters.js', 'feast.js', 'deeds.js', 'raiders.js', 'gale.js', 'roomkit.js'];
const late = (page) => page.evaluate((all) => Promise.all(all.map((f) => import(`./${f}`).catch(() => new Promise((r) => { setTimeout(r, 1000); }).then(() => import(`./${f}`))))).then(() => {}), LATE);
const whole = (v) => ({ of: [v], many: true });

test1('the page and its worker say the same version', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  expect(NOW).toBeGreaterThan(112); expect(/CACHE_VERSION = 'farm-life-3d-v(\d+)'/.exec(sw)[1]).toBe(String(NOW));
});

test1('whoever last came before there was any of this has all of it on the first visit', async ({ page, site }) => {
  site.release('before'); await page.goto(site.url); await settled(page, 112);
  await page.reload(); expect(await page.evaluate(() => self.madeIn['script.js'])).toBe('before');
  site.release(NOW); await somebody(page); await page.goto(site.url);
  expect(await madeIn(page)).toEqual(whole(NOW));
  await settled(page, NOW); // the old one's place is empty
  // That was once; and it is not done again.
  page.visits = 0; await page.reload(); expect(await madeIn(page)).toEqual(whole(NOW)); expect(page.visits).toBe(1);
});

test1('a newer one is there on the first visit after it, all of it; and with no net it is there again', async ({ page, site }) => {
  await somebody(page); await page.goto(site.url); expect(await madeIn(page)).toEqual(whole(NOW)); await settled(page, NOW); await late(page);
  site.release(NEXT); page.visits = 0; await page.goto(site.url);
  // Nor is it given anything that the browser itself remembers from a minute ago, with nobody asked.
  await madeIn(page); await late(page); expect(await madeIn(page)).toEqual(whole(NEXT));
  // Its worker takes over behind it, and nothing need be said of that, nor begun again.
  await settled(page, NEXT); expect(page.visits).toBe(1); await expect(page.locator('#newerNote')).toBeHidden();
  await site.shut(); await page.reload(); expect(await madeIn(page)).toEqual(whole(NEXT));
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).coins, SAVE)).toBe(123);
});

test1('if the net goes in the middle of it the last one is there, all of it; and what was put by wrong is put right', async ({ page, site }) => {
  await somebody(page); await page.goto(site.url); expect(await madeIn(page)).toEqual(whole(NOW)); await settled(page, NOW);
  // One thing is not what it should be: that is seen once, and it is fetched again behind it.
  await page.evaluate(async (v) => {
    const cache = await caches.open(`farm-life-3d-v${v}`); const at = new URL('pace.js', location.href).href; const hit = await cache.match(at);
    await cache.put(at, new Response((await hit.text()).replace(/= \d+;$/, "= 'wrong';"), { headers: { 'Content-Type': 'text/javascript' } }));
  }, NOW);
  await page.reload(); expect((await madeIn(page)).of.sort()).toEqual([NOW, 'wrong']);
  await page.reload(); expect(await madeIn(page)).toEqual(whole(NOW));
  // The page of the newer one has come, and then nothing more does.
  site.release(NEXT); await page.goto(site.url, { waitUntil: 'commit' }); expect(await page.evaluate(() => document.documentElement.dataset.version)).toBe(`v${NEXT}`);
  await site.shut(); await page.goto(site.url); expect(await madeIn(page)).toEqual(whole(NOW));
});

test1('whoever is playing goes on with the one that they began with, until they take the other', async ({ page, site }) => {
  await somebody(page); await page.goto(site.url); await madeIn(page); await settled(page, NOW);
  await page.evaluate(() => document.querySelector('.menu-more[data-more="settings"]')?.click());
  await expect(page.locator('#versionSays')).toContainText(`Number ${NOW}.`); await expect(page.locator('#newerBtn')).toBeHidden();
  // It is asked for every ten minutes, or when they come back; and that there is one is said, and no more than said.
  site.release(NEXT); page.visits = 0; const look = () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await look(); await page.waitForTimeout(1500); expect(await kept(page)).toEqual([NOW]);
  await page.evaluate(() => sessionStorage.setItem('later', String(11 * 60_000))); await look();
  await expect(page.locator('#newerNote')).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('#versionSays')).toContainText(`number ${NEXT}`); await expect(page.locator('#newerBtn')).toBeVisible();
  expect(await kept(page)).toEqual([NOW, NEXT]);
  // What is only sent for now is of the version of all the rest.
  expect(await page.evaluate(async () => { await import('./khonirooms.js'); return [self.madeIn['khonirooms.js'], [...new Set(Object.values(self.madeIn))]]; })).toEqual([NOW, [NOW]]);
  expect(page.visits).toBe(0);
  // And they take it.
  await page.locator('#newerNote').click();
  await expect.poll(() => page.evaluate(() => self.madeIn?.['scene.js']).catch(() => 0), { timeout: 90_000 }).toBe(NEXT);
  expect(await madeIn(page)).toEqual(whole(NEXT)); await settled(page, NEXT);
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).coins, SAVE)).toBe(123); expect(page.visits).toBe(1);
});

test1('it is taken by itself where that is in nobody’s way: at the door, and on coming back after a while', async ({ page, site }) => {
  await somebody(page); await page.goto(site.url); await madeIn(page); await settled(page, NOW);
  const fed = () => page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); return Math.round((s.farmerFedUntil - Date.now()) / 1000); }, SAVE);
  const hide = (is) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { get: () => h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, is);
  // They go, and are gone three hours; and somewhere in that it came.
  await hide(true); const before = await fed(); site.release(NEXT);
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((at) => at.update())); await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((at) => !!at.waiting)), { timeout: 90_000 }).toBe(true);
  await expect.poll(() => kept(page)).toEqual([NOW, NEXT]); await page.evaluate(() => sessionStorage.setItem('later', String(3 * 3600_000))); page.visits = 0;
  await hide(false);
  await expect.poll(() => page.evaluate(() => self.madeIn?.['scene.js']).catch(() => 0), { timeout: 90_000 }).toBe(NEXT);
  expect(await madeIn(page)).toEqual(whole(NEXT)); expect(page.visits).toBe(1);
  // They are no hungrier for it than when they went.
  expect(Math.abs((await fed()) - before)).toBeLessThan(120);
});

test1('with a net that does not answer, what was put by is there within some seconds, and all of it', async ({ page, site }) => {
  await somebody(page, { farmer: null }); await page.goto(site.url); await madeIn(page); await settled(page, NOW);
  site.release(NEXT); site.silence(true); page.visits = 0; const t0 = Date.now();
  await page.goto(site.url, { waitUntil: 'commit' }); expect(Date.now() - t0).toBeLessThan(20_000);
  expect(await madeIn(page)).toEqual(whole(NOW));
  // It answers again, and there is a newer one: nobody has come in yet, and so that is where they come in.
  site.silence(false); await page.evaluate(() => navigator.serviceWorker.getRegistration().then((at) => at.update()));
  await expect.poll(() => page.evaluate(() => self.madeIn?.['scene.js']).catch(() => 0), { timeout: 90_000 }).toBe(NEXT);
  expect(await madeIn(page)).toEqual(whole(NEXT)); expect(page.visits).toBe(2);
});
