import { test, expect } from '@playwright/test';

/* The last of the neighbours' story: the other letter, telling the four of them, and
   the evening under the grapes (feastMoves in script.js, SUNDAY in tales.js, feast.js). */

const SAVE_KEY = 'farmLife3dSave_v1';
const KNOWN = ['merab', 'nestan', 'tako', 'vato', 'tsiala', 'zhuzhuna', 'gela', 'shalva'];
const FAR = { merab: { part: 4, on: 9, at: {} }, zhuzhuna: { part: 2, on: 9, at: { fault: 99 } }, gela: { part: 3, on: 9, at: {} }, shalva: { part: 2, on: 9, at: {} } };
const ALL = { merab: 1, zhuzhuna: 1, gela: 1, shalva: 1 };
const makeSave = (more = {}) => ({
  coins: 100, day: 15, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
  neighbours: Object.fromEntries(KNOWN.map((k) => [k, { met: 7, last: 14, told: { first: 'thanks' } }])), tales: structuredClone(FAR), ...more,
});
async function load(page, save = {}) {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.goto('/?graphics=simple');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => { const show = window.showToast; window.toldSoFar = []; window.showToast = (m) => { window.toldSoFar.push(m); show(m); }; return window.Farm3DScene.solidsReady(); });
}
/** Another day and hour, held still. */
const itIs = (page, day, hour) => page.evaluate(([d, h]) => {
  const st = window.Farm3DBridge.getState(); delete st.hour; st.day = d;
  Object.defineProperty(st, 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
  window.feastMoves();
}, [day, hour]);
/** Put down somewhere on number 7's own plan, looking some way, with everybody where they are by then. */
const stand = (page, x, z, turn = 0) => page.evaluate(([u, v, t]) => {
  const s = window.Farm3DScene; const yaw = s.nino7().lot.yaw + t; s.khoniTrafficOut(true);
  if (!s.putHerAt(...s.nino7At(u, v), yaw)) throw new Error('there is no standing there');
  s.khoniStandBehind(...s.nino7At(u, v), yaw); return new Promise((done) => setTimeout(done, 400));
}, [x, z, turn]);
const inTown = (page) => page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); });
const feast = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.Farm3DBridge.getState().feast)));
const toldOf = (page, what) => page.evaluate((w) => window.toldSoFar.filter((m) => m.includes(w)).length, what);

test('a letter comes when all four have got far enough, and it is read once', async ({ page }) => {
  await load(page, { tales: { ...FAR, gela: { part: 2, on: 9, at: {} } } });
  await page.evaluate(() => window.feastMoves());
  expect(await feast(page)).toBeNull(); // not with one of them still in the middle of it
  await page.evaluate(() => { Object.assign(window.Farm3DBridge.getState().tales.gela, { part: 3, on: 15 }); window.feastMoves(); });
  expect(await feast(page)).toBeNull(); // nor on the same day
  await itIs(page, 16, 10);
  expect(await feast(page)).toEqual({ at: 'letter', on: 16, told: {} });
  expect(await toldOf(page, 'there is sand in it')).toBe(1);
  const note = page.locator('#storyNote');
  await expect(note).toContainText('A letter from the sea');
  await page.locator('#storyGo').click();
  const letter = page.locator('#letter');
  await expect(letter).toBeVisible();
  await expect(letter).toContainText('I’ll come on Sunday');
  await expect(letter.locator('.letter-front')).toBeHidden();
  await expect(letter.locator('.letter-back')).toBeHidden();
  await expect(page.locator('#letterSkip')).toBeHidden();
  await page.locator('#letterGo').click();
  await expect(letter).toBeHidden();
  expect((await feast(page)).at).toBe('coming');
  await expect(note).toContainText('She’s coming on Sunday');
  await expect(note).toContainText('Tell Merab, Zhuzhuna, Gela and Shalva');
  // And it can be read again, and is the same one.
  await page.evaluate(() => window.openLetter());
  await expect(letter.locator('.letter-second')).toBeVisible();
});

test('each of the four is told, does something about it, and the mark goes on to the next', async ({ page }) => {
  await load(page, { day: 16, hour: 18, feast: { at: 'coming', on: 15, told: {} } });
  await itIs(page, 16, 18); await inTown(page); await stand(page, -6.7, 15.5);
  const r = await page.evaluate(async () => {
    const { NEIGHBOURS } = await import('./neighbours.js'); const { speak, reply } = await import('./sayings.js'); const { neighbours, story } = window.Farm3DBridge;
    const out = [];
    for (const id of ['merab', 'zhuzhuna', 'gela', 'shalva']) {
      const n = { hour: 18, rain: 0, season: 'spring', ...neighbours.now(false) };
      const asks = speak(id, n, neighbours.memory(id)); const key = asks.answers[1].key; const said = reply(id, asks.ask, key, n);
      const wife = id === 'merab' ? speak('nestan', n, neighbours.memory('nestan')).ask ?? null : null; // it is him it is said to
      neighbours.told(id, asks.ask, key, NEIGHBOURS[id].home, said.deed);
      out.push({ id, ask: asks.ask, says: asks.en.length > 60 && said.en.length > 20, wife, left: story.then()?.who ?? null, again: speak(id, { hour: 18, rain: 0, season: 'spring', ...neighbours.now(false) }, neighbours.memory(id)).ask ?? null });
    }
    return out;
  });
  expect(r.map((o) => [o.ask, o.says, o.wife])).toEqual(Array.from({ length: 4 }, () => ['sunday', true, null]));
  expect(r.map((o) => o.left)).toEqual([['zhuzhuna', 'gela', 'shalva'], ['gela', 'shalva'], ['shalva'], null]);
  for (const o of r) expect(o.again).not.toBe('sunday');
  expect((await feast(page)).told).toEqual(ALL);
  await expect(page.locator('#storyNote')).toBeHidden(); // nothing to be done until Sunday
});

test('she waits for a Sunday, and for all of them to have been told; and nobody is late for it', async ({ page }) => {
  await load(page, { day: 19, feast: { at: 'coming', on: 19, told: { merab: 1, gela: 1 } } });
  // The twenty-first is a Sunday, and two days after the letter: too soon.
  await itIs(page, 21, 9); expect((await feast(page)).at).toBe('coming'); expect(await toldOf(page, 'not on the minibus')).toBe(0);
  await itIs(page, 27, 9); expect((await feast(page)).at).toBe('coming');
  await itIs(page, 28, 9); await page.evaluate(() => window.feastMoves());
  expect(await toldOf(page, 'Next Sunday, then. Zhuzhuna and Shalva have not been told yet.')).toBe(1);
  await page.evaluate(() => Object.assign(window.Farm3DBridge.getState().feast.told, { zhuzhuna: 1, shalva: 1 }));
  await itIs(page, 28, 11); expect((await feast(page)).at).toBe('coming'); // a card is a card, whoever is told that same day
  await itIs(page, 35, 9); expect(await feast(page)).toMatchObject({ at: 'laid', day: 35 });
  await expect(page.locator('#storyNote')).toContainText('This evening, at five');
  await itIs(page, 35, 17.1); expect(await toldOf(page, 'There is a horn in St. Nino Street')).toBe(1);
  await expect(page.locator('#storyNote')).toContainText('They are all there');
  // Slept through it.
  await itIs(page, 36, 7);
  expect(await feast(page)).toMatchObject({ at: 'coming', on: 35, told: ALL });
  expect(await toldOf(page, 'with one place free')).toBe(1);
  await itIs(page, 42, 8); expect(await feast(page)).toMatchObject({ at: 'laid', day: 42 });
  // And what is kept is only what could have been.
  const kept = await page.evaluate(() => [null, 'x', { at: 'never' }, { at: 'over' }, { at: 'laid', on: 3, day: 5, told: { merab: 1, nobody: 1 }, horn: 'x' }].map((f) => window.cleanFeast(f, 9)));
  expect(kept).toEqual([null, null, null, { at: 'coming', on: 9, told: {} }, { at: 'laid', on: 3, told: { merab: 1 }, day: 5 }]);
});

test('nine of them at one table, a seat free, a word from every one, and whose house it is', async ({ page }) => {
  await load(page, { day: 21, hour: 19, feast: { at: 'laid', on: 15, day: 21, told: ALL } });
  await itIs(page, 21, 19); await inTown(page); await stand(page, -7.95, -2.05, Math.PI);
  await page.waitForFunction(() => window.Farm3DScene.khoniPeopleRun(0.1).filter((p) => p.own && p.do === 'own' && p.seated).length === 9);
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const { lot } = s.nino7();
    const on = (p) => { const [a, b] = [p.x - lot.x, p.z - lot.z]; return [a * Math.cos(lot.yaw) - b * Math.sin(lot.yaw), a * Math.sin(lot.yaw) + b * Math.cos(lot.yaw)].map((v) => Math.round(v * 100) / 100); };
    const wrap = (v) => Math.abs(v - Math.PI * 2 * Math.round(v / (Math.PI * 2)));
    const all = s.khoniPeopleRun(0.1).filter((p) => p.own);
    // Everybody looks at the table: the middle of it is before them, and not behind.
    const looks = all.every((p) => { const [x, z] = on(p); const to = Math.atan2(Math.max(-11.4, Math.min(-7.5, x)) - x, -3.7 - z); return wrap(p.yaw - lot.yaw - to) < 0.5; });
    return { who: Object.fromEntries(all.map((p) => [p.own, on(p)])), looks, lost: s.khoniWalks().lostAt, table: !!s.khoniHit(...s.nino7At(-9, -3.7), 0.1), label: s.reachable()?.label };
  });
  expect(Object.keys(r.who).sort()).toEqual([...KNOWN, 'natela'].sort());
  expect(r.lost).toEqual([]); expect(r.table).toBe(true); expect(r.looks).toBe(true);
  const seats = Object.values(r.who); for (const [i, a] of seats.entries()) for (const b of seats.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.7);
  expect(r.label).toBe('🪑 Sit down');
  // Down on the one that is free; and she is next to it, at the end.
  await page.evaluate(() => window.Farm3DScene.townAct(window.Farm3DScene.reachable()));
  /* And she is to be seen there. Vines are held up by posts, one of which stood in the
     middle of the picture: it is come round to where there is none. */
  let was = null;
  await expect.poll(async () => { const now = await page.evaluate(() => { const { x, z } = window.Farm3DScene.cameraAt(); return [x, z]; }); const still = !!was && Math.hypot(now[0] - was[0], now[1] - was[1]) < 0.02; was = now; return still; }, { timeout: 15000, intervals: [400] }).toBe(true);
  expect(await page.evaluate(() => { const s = window.Farm3DScene; const { x, z } = s.farmerAt(); return [s.khoniPost({ x, z }, s.cameraAt(), 0.1), s.khoniClear({ x, y: 1.1, z }, s.cameraAt()) > 0.95]; })).toEqual([false, true]);
  const words = await page.evaluate(async () => {
    const { speak } = await import('./sayings.js'); const { neighbours } = window.Farm3DBridge; const n = { hour: 19, rain: 0, season: 'spring', ...neighbours.now(false) };
    return ['merab', 'nestan', 'tako', 'vato', 'tsiala', 'zhuzhuna', 'gela', 'shalva'].map((id) => { const m = neighbours.memory(id); const a = speak(id, n, m); const b = speak(id, n, { ...m, heard: [a.en] }); return [a.en.length > 20, b.en !== a.en, !a.ask, speak(id, n, null).en === a.en]; });
  });
  for (const w of words) expect(w).toEqual([true, true, true, true]);
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.reachable()?.label), { timeout: 15000 }).toMatch(/^💬 Talk to (Natela|Nestan)$/);
  const asked = await page.evaluate(async () => {
    const { speak, reply } = await import('./sayings.js'); const { neighbours, getState } = window.Farm3DBridge; const n = { hour: 19, rain: 0, season: 'spring', ...neighbours.now(false) };
    const q = speak('natela', n, neighbours.memory('natela')); const st = getState();
    delete st.hour; st.hour = 19; const { coins } = st;
    neighbours.told('natela', q.ask, 'ours', 'merab', reply('natela', 'first', 'ours', n).deed);
    return { text: q.en, answers: q.answers.map((a) => a.key), coins };
  });
  expect(asked.text).toContain('what’s become of my house'); expect(asked.answers).toEqual(['yours', 'ours', 'mine']);
  await expect.poll(async () => (await page.evaluate(() => window.Farm3DBridge.getState().hour)) >= 23, { timeout: 15000 }).toBe(true);
  expect(await toldOf(page, 'There were seventeen toasts, and the last of them was to you')).toBe(1);
  await page.evaluate(() => window.checkAchievements?.());
  const now = await page.evaluate(() => { const st = window.Farm3DBridge.getState(); return { at: st.feast.at, coins: st.coins, won: st.unlockedAchievements }; });
  expect(now.at).toBe('over'); expect(now.won).toContain('whole_street'); expect(now.coins).toBeGreaterThanOrEqual(asked.coins + 300);
});

test('the table stays, and so do they, every one of them; and she comes back on Sundays', async ({ page }) => {
  await load(page, { day: 24, hour: 18, feast: { at: 'over', on: 15, day: 21, told: ALL }, neighbours: Object.fromEntries([...KNOWN, 'natela'].map((k) => [k, { met: 7, last: 21, told: { first: k === 'natela' ? 'ours' : 'thanks' } }])) });
  await itIs(page, 24, 18); await inTown(page); await stand(page, -7.95, -2.05, Math.PI);
  const table = () => page.evaluate(() => window.Farm3DScene.table());
  await expect.poll(table).toEqual({ table: true, laid: false });
  expect(await page.evaluate(() => window.Farm3DScene.reachable()?.label)).toBe('🪑 Sit down'); // whenever she likes
  const who = await page.evaluate(async () => {
    const { NEIGHBOURS } = await import('./neighbours.js'); const { speak } = await import('./sayings.js'); const { neighbours } = window.Farm3DBridge;
    const at = (day, weekday, hour) => { const n = { ...neighbours.now(false), hour, rain: 0, season: 'spring', day, weekday }; return Object.keys(NEIGHBOURS).filter((id) => NEIGHBOURS[id].where(n)); };
    const n = { ...neighbours.now(false), hour: 16, rain: 0, season: 'spring', day: 28, weekday: 0 };
    return { friday: at(26, 5, 18), sunday: at(28, 0, 16), where: NEIGHBOURS.natela.where(n), says: speak('natela', n, neighbours.memory('natela')).en.length > 10 };
  });
  expect(who.friday).toEqual(expect.arrayContaining(['merab', 'tsiala', 'gela', 'shalva', 'zhuzhuna'])); expect(who.friday).not.toContain('natela');
  expect(who.sunday).toContain('natela'); expect(who.where).toBe('beside'); expect(who.says).toBe(true);
  // Nobody gets up from their own table to walk through that one.
  expect(await page.evaluate(() => window.Farm3DScene.khoniHit(...window.Farm3DScene.nino7At(-9, -3.7), 0.1) !== null)).toBe(true);
});

test('there is none of it, and nothing is fetched for it, before there is to be one', async ({ page }) => {
  const got = []; page.on('request', (r) => { if (r.url().includes('feast.js')) got.push(r.url()); });
  await load(page); await itIs(page, 15, 12); await inTown(page); await stand(page, -7.95, -2.05, Math.PI);
  expect(await page.evaluate(() => [window.Farm3DScene.table(), !!window.Farm3DScene.khoniHit(...window.Farm3DScene.nino7At(-10.4, -3.7), 0.1), window.Farm3DScene.reachable()?.what ?? null])).toEqual([null, false, null]);
  expect(got).toEqual([]);
  // Nor is a thumb sent to a chair that is not there yet, when it is a bed that was meant.
  const chairs = () => page.evaluate(() => { const s = window.Farm3DScene; const { lot } = s.nino7(); return s.touchable().filter((t) => t.is === 'seat').map((t) => { const [a, b] = [t.at.x - lot.x, t.at.z - lot.z]; return [a * Math.cos(lot.yaw) - b * Math.sin(lot.yaw), a * Math.sin(lot.yaw) + b * Math.cos(lot.yaw)]; }).filter(([u, v]) => u > -13 && u < -6 && v > -6 && v < -1.5).length; });
  expect(await chairs()).toBe(0);
  await page.evaluate(() => { window.Farm3DBridge.getState().feast = { at: 'over', on: 8, day: 14, told: {} }; });
  await expect.poll(chairs, { timeout: 15_000 }).toBeGreaterThan(0); // and it was looked for in the right place
});
