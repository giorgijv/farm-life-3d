/* On a telephone's home screen (renderHomeScreen in script.js, and the manifest):
   either way up, with nothing of the browser round it; how to get it there, in the
   words for the telephone it is; and that an iPhone keeps another farm there. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const save = {
  coins: 100, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, { away = 0, fromHome = false } = {}) {
  await page.addInitScript(([v, ago]) => { if (!localStorage.getItem('farmLife3dSave_v1')) localStorage.setItem('farmLife3dSave_v1', JSON.stringify({ ...v, lastSeenAt: Date.now() - ago })); }, [save, away]);
  await page.addInitScript((home) => {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 });
    if (home) Object.defineProperty(navigator, 'standalone', { get: () => true });
    // What is said to whoever comes back is said when they have looked round: here, when it is asked for.
    const later = window.setTimeout; window.setTimeout = (f, ms, ...more) => { if (ms !== 25_000) return later(f, ms, ...more); window.wouldSay = f; return 0; };
  }, fromHome);
  await page.route(/\/(people|beasts)\//, (r) => r.abort());
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await expect(page.locator('body')).toHaveClass(/hand/);
}
const settings = (page) => page.evaluate(() => document.querySelector('.menu-more[data-more="settings"]').click());
/** What Chrome does when a page could be put on the home screen. */
const mayBePut = (page) => page.evaluate(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true }); window.put = 0;
  e.prompt = async () => { window.put += 1; }; e.userChoice = Promise.resolve({ outcome: 'dismissed' });
  window.dispatchEvent(e); return e.defaultPrevented;
});
const [box, how, btn] = ['#homeScreen', '#homeScreenHow', '#homeScreenBtn'];

test('it opens either way up, with nothing round it, and there are pictures of it', async ({ page, request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.orientation).toBe('any'); expect(m.display).toBe('standalone'); expect(m.display_override[0]).toBe('fullscreen');
  await page.goto('/icons/icon-192.png');
  expect(m.screenshots.map((s) => s.form_factor).sort()).toEqual(['narrow', 'wide']);
  for (const { src, sizes } of [...m.screenshots, ...m.icons]) {
    const real = await page.evaluate((u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(`${i.naturalWidth}x${i.naturalHeight}`); i.onerror = no; i.src = u; }), `/${src}`);
    expect(real, src).toBe(sizes);
  }
});

test('where the telephone will do it, it is one button, and only while it will', async ({ page }) => {
  await load(page); await settings(page);
  await expect(page.locator(box)).toBeVisible(); await expect(page.locator(btn)).toBeHidden(); await expect(page.locator(how)).toContainText('browser’s own menu');
  expect(await mayBePut(page)).toBe(true); // or it puts a bar of its own over the farm
  await expect(page.locator(btn)).toBeVisible(); await expect(page.locator(how)).toContainText('Your farm comes with it');
  await page.locator(btn).tap(); expect(await page.evaluate(() => window.put)).toBe(1);
  await expect(page.locator(btn)).toBeHidden(); // it may be asked with once
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled'))); await expect(page.locator(how)).toContainText('It is there now');
});

test('opened from there it is not offered, nor spoken of', async ({ page }) => {
  await load(page, { away: 9e6, fromHome: true }); await mayBePut(page); await settings(page);
  await expect(page.locator('#downloadSaveBtn')).toBeVisible(); await expect(page.locator(box)).toBeHidden();
  expect(await page.evaluate(() => { window.wouldSay?.(); return typeof window.wouldSay; })).toBe('undefined'); await expect(page.locator('#toast')).not.toContainText('home screen');
});

test.describe('an iPhone', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  test('says how, and that the farm has to be carried over; and once, to who comes back', async ({ page }) => {
    await load(page, { away: 9e6 }); await page.evaluate(() => window.wouldSay());
    await expect(page.locator('#toast')).toContainText('home screen');
    await settings(page); await expect(page.locator(btn)).toBeHidden();
    for (const word of ['Share', 'Add to Home Screen', 'farm of its own', 'Download Save', 'Load Save']) await expect(page.locator(how)).toContainText(word);
    expect(await page.evaluate(() => { const [a, b] = ['homeScreenHow', 'downloadSaveBtn'].map((id) => document.getElementById(id).getBoundingClientRect().top); return a < b; })).toBe(true); // further down, as it says
    expect(await page.evaluate(() => localStorage.getItem('farmLife3dHomeTold'))).toBe('yes');
  });
  test('and nothing to somebody who has only just come', async ({ page }) => {
    await load(page, { away: 60_000 });
    expect(await page.evaluate(() => [typeof window.wouldSay, localStorage.getItem('farmLife3dHomeTold')])).toEqual(['undefined', null]);
  });
  test('and never again to who has been told', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('farmLife3dHomeTold', 'yes'));
    await load(page, { away: 9e6 }); expect(await page.evaluate(() => typeof window.wouldSay)).toBe('undefined');
  });
});
