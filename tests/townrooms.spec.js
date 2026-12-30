import { test, expect } from '@playwright/test';

/* What belongs to the town of Khoni, from inside (khonitown.js): the church, the museum,
   the theatre and the town hall. That one gets into them, and about in them, is in
   khonirooms.spec.js, and that each line of their lists can be bought in counter.spec.js.
   Here it is what there is to be looked at, the candles, an evening at the play, and what
   the town hall gives one: a name for the farm, and a stall. */

test.describe.configure({ timeout: 420_000 }); // a room is drawn at every step of it
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const ROOMS = ['k-church', 'k-museum', 'k-theatre', 'k-townhall'];
const makeSave = (more = {}) => ({
  coins: 900, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** On the main road, at an hour that stands still: but if a whole evening goes by at once, that it does. */
async function inKhoni(page, { hour = 12, level = 'simple', dots = 0.4, ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave({ hour, ...save })]);
  await page.addInitScript((d) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => d }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, dots);
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async ([h, coins]) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.st = st; window.itIs = h; const real = st.clock === 'khoni';
    Object.defineProperty(st, 'hour', { get: () => window.itIs, set(v) { if (!real && Math.abs(v - window.itIs) > 0.8) window.itIs = v; }, enumerable: true, configurable: true });
    window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    // And nothing is paid but for what one does in here.
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id).filter((id) => !['local_knowledge', 'a_regular'].includes(id)); st.subsidiesPaid = 1e6; st.coins = coins;
    const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); s.khoniFolkOut(true); await s.roomsReady();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.into = async (id) => { if (s.interior()) s.leave(); const d = s.shopDoors().find((q) => q.id === id); s.putHerAt(d.x + d.out.x * 0.9, d.z + d.out.z * 0.9); if (!s.enter(id)) throw new Error(`${id} is shut`); await window.pictures(3); return s.interior().id; };
    /* Up to something in there with a touch on it, and what is then to be read. */
    window.upTo = async (is, id) => {
      const { door } = s.interior(); s.putFarmerAt(door.inside.x, door.inside.z, Math.PI); await window.pictures(2); const t = s.touchable().find((q) => q.is === is && (!id || q.id === id)); const box = () => document.getElementById('counter');
      if (!t?.ahead) return null; s.touchAt(t.x, t.y); for (let i = 0; i < 160 && box()?.hidden !== false; i += 1) { s.walkOn(0.1); await window.pictures(1); } return window.panel();
    };
    window.panel = () => {
      const c = document.getElementById('counter'); if (!c || c.hidden) return null; const seen = (q) => { const e = c.querySelector(q); return e && !e.hidden ? e.textContent : null; };
      return { name: c.querySelector('h2').textContent, says: seen('.counter-says'), read: c.querySelector('.counter-card').hidden ? null : [...c.querySelectorAll('.counter-card p')].map((p) => p.textContent), lines: c.querySelector('.counter-list').hidden ? [] : [...c.querySelectorAll('.counter-line')].map((l) => l.dataset.id), foot: seen('.counter-purse') };
    };
    const { COUNTERS } = await import('./counters.js'); window.buy = (shop, line) => { const it = COUNTERS[shop].has(b.counter.now()).find((l) => l.id === line); return b.counter.buy(it.price, it.does); };
  }, [hour, save.coins ?? 900]);
}
const list = (page) => page.locator('#counter');
const into = (page, id) => page.evaluate((k) => window.into(k), id);
const upTo = (page, is, id) => page.evaluate(([a, b]) => window.upTo(a, b), [is, id]);
const kept = (page) => page.evaluate(() => structuredClone(window.st.kept));

test('whatever there is to be looked at is gone up to with a touch, and there is something to be read about it', async ({ page }) => {
  await inKhoni(page, { kept: { ticket: 3 } }); let n = 0;
  for (const id of ROOMS) {
    await into(page, id);
    const { there, all } = await page.evaluate(async (room) => { const { LOOKS } = await import('./counters.js'); return { there: window.Farm3DScene.touchable().filter((t) => t.is === 'look').map((t) => t.id).sort(), all: Object.fromEntries(Object.entries(LOOKS[room]).filter(([, l]) => l.name).map(([k, l]) => [k, l.name])) }; }, id);
    expect(there, id).toEqual(Object.keys(all).sort());
    for (const look of there) {
      const got = await upTo(page, 'look', look); expect(got, `${id} ${look}`).toMatchObject({ name: all[look], says: null, lines: [] }); expect(got.read.join('').length, `${id} ${look}`).toBeGreaterThan(80); n += 1;
      // She goes on, and it is put away.
      expect(await page.evaluate(async () => { const s = window.Farm3DScene; const { door } = s.interior(); s.putFarmerAt(door.inside.x, door.inside.z); await window.pictures(3); return window.panel(); })).toBe(null);
    }
  }
  expect(n).toBe(13); expect(page.broke).toEqual([]);
});

test('in the museum it is a ticket first, bought where one stands; and whoever has seen all six knows the town', async ({ page }) => {
  await inKhoni(page, { coins: 100 }); await into(page, 'k-museum'); const coins = () => page.evaluate(() => window.st.coins);
  expect(await upTo(page, 'look', 'axe')).toMatchObject({ name: 'An axe', says: expect.stringMatching(/^Eteri: “A ticket first/), read: null, lines: ['ticket'], foot: null });
  expect((await kept(page)).cases).toBeUndefined(); await list(page).locator('.counter-line').tap(); await expect(list(page).locator('.counter-card p').first()).toBeVisible();
  expect(await page.evaluate(() => window.panel())).toMatchObject({ name: 'An axe', says: null, lines: [], foot: '1 of 6 seen' }); expect(await coins()).toBe(88);
  // The same thing again is not another one.
  expect((await upTo(page, 'look', 'axe')).foot).toBe('1 of 6 seen'); let foot = '';
  for (const [i, look] of ['town', 'jar', 'letters', 'silk', 'chonguri'].entries()) { ({ foot } = await upTo(page, 'look', look)); expect(foot).toContain(`${i + 2} of 6`); }
  expect(foot).toBe('6 of 6. Eteri: “That was all of it. Now you know more about the town than the mayor does.”');
  await expect.poll(() => page.evaluate(() => window.st.unlockedAchievements.includes('local_knowledge'))).toBe(true); expect(await coins()).toBe(128);
  // It is good for ever, and so is what one has seen.
  await page.evaluate(() => window.saveState()); expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).kept, SAVE_KEY)).toMatchObject({ ticket: 10, cases: 63 }); expect(page.broke).toEqual([]);
});

test('a candle burns among the others until the day is over, and for whoever has nothing it costs nothing', async ({ page }) => {
  await inKhoni(page, { coins: 7 }); await into(page, 'k-church');
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const now = async () => { await window.pictures(3); return { ...s.interiorLights().moved, coins: window.st.coins }; }; const light = (id, n) => Array.from({ length: n }, () => window.buy('k-church', id).done); const o = { before: await now() };
    o.up = light('up', 4); o.three = await now(); o.down = light('down', 4); o.six = await now(); window.st.day += 1; o.next = await now(); o.again = light('down', 1); o.then = await now(); return o;
  });
  expect(r.before.hers).toBe(0); expect(r.before.burning).toBeGreaterThan(3); expect(r.up).toEqual([true, true, true, false]); expect(r.three).toEqual({ burning: r.before.burning + 3, hers: 3, coins: 1 });
  expect(r.down).toEqual([true, true, true, false]); expect(r.six).toEqual({ burning: r.before.burning + 6, hers: 6, coins: 0 }); expect(r.next.hers).toBe(0); expect(r.again).toEqual([true]); expect(r.then).toMatchObject({ hers: 1, coins: 0 }); expect(page.broke).toEqual([]);
});

/* An evening: bought over the counter, and gone through with a finger. What is said is
   gathered as it is said, for a picture may be a second long. */
const lines = (page) => page.evaluate(async () => { const { playOf } = await import('./counters.js'); return playOf(window.st.day).lines.map(([who, text]) => `${['Ia', 'Dato'][who]}: ${text}`); });
const now = (page) => page.evaluate(() => { const said = document.querySelector('.speech-said'); return { sits: window.Farm3DScene.sitsIn(), says: said && !said.hidden && said.checkVisibility() ? `${said.querySelector('strong').textContent}: ${said.querySelector('span').textContent}` : null }; });
for (const [clock, hour, after] of [['quick', 18.2, 21.5], ['khoni', 13.4, 13.4]]) test(`an evening at the theatre, ${clock === 'quick' ? 'and it is late when one comes out' : 'which by the clock of Khoni takes no longer than it takes to read'}`, async ({ page }) => {
  await inKhoni(page, { hour, clock, coins: 500, kept: { plays: 3 } }); await into(page, 'k-theatre'); const { day } = await page.evaluate(() => ({ day: window.st.day }));
  expect((await upTo(page, 'counter')).lines).toEqual(['seat', 'plate']); await list(page).locator('.counter-line').first().tap();
  await page.waitForFunction(() => window.Farm3DScene.sitsIn(), null, { timeout: 60_000 }); await expect(list(page)).toBeHidden(); expect(await page.evaluate(() => window.itIs)).toBeCloseTo(clock === 'quick' ? 19.02 : hour, 5);
  // Whatever it is outside, it is evening in there: the curtain is open, and the light is on the stage.
  await expect.poll(() => page.evaluate(() => { const { open, light } = window.Farm3DScene.interiorLights().moved; return open > 0.9 && light < 0.45; }), { timeout: 30_000 }).toBe(true);
  const want = await lines(page); const said = [];
  for (let i = 0; i < 400; i += 1) { const { sits, says } = await now(page); if (!sits) break; if (says && says !== said.at(-1)) { said.push(says); await page.touchscreen.tap(195, 340); } else if (!says && said.length === want.length) await page.touchscreen.tap(195, 340); else await page.waitForTimeout(60); }
  expect(said).toEqual(want); await expect.poll(() => page.evaluate(() => window.told.some((t) => t.includes('You will sleep well on that')))).toBe(true);
  const end = await page.evaluate(() => ({ hour: window.itIs, day: window.st.day, coins: window.st.coins, in: window.Farm3DScene.interior()?.id, sat: window.Farm3DScene.isSat(), kept: structuredClone(window.st.kept), told: window.told }));
  expect(end.hour).toBeCloseTo(after, 5); expect(end).toMatchObject({ day, coins: 500 - 35 + 60, in: 'k-theatre', sat: false, kept: { seat: day, plays: 7 } }); // the third of three
  expect(end.told.filter((t) => t.includes('Touch the picture'))).toHaveLength(0); // which is said to whoever has not been before
  // Once is enough for one day.
  expect(await page.evaluate(() => window.buy('k-theatre', 'seat'))).toMatchObject({ done: false, says: expect.stringContaining('today') }); expect(page.broke).toEqual([]);
});

test('who slips out in the middle has missed the end of it, and nothing else; and tomorrow there is another', async ({ page }) => {
  await inKhoni(page, { hour: 18, coins: 500 }); await into(page, 'k-theatre'); await page.evaluate(() => window.buy('k-theatre', 'seat'));
  await expect.poll(async () => (await now(page)).says, { timeout: 60_000 }).not.toBe(null); expect(await page.evaluate(() => window.told.some((t) => t.includes('Touch the picture')))).toBe(true);
  const up = page.locator('#actionPrompt'); await expect(up).toContainText('Slip out'); await up.tap(); await expect.poll(async () => (await now(page)).sits).toBe(false);
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.isSat())).toBe(false);
  // Nobody goes on talking to an empty seat, and it is not half past nine.
  await page.waitForTimeout(6500); expect(await now(page)).toEqual({ sits: false, says: null }); const r = await page.evaluate(() => ({ hour: window.itIs, late: window.told.some((t) => t.includes('sleep well on that')) })); expect(r.hour).toBeCloseTo(19.02, 5); expect(r.late).toBe(false);
  await page.evaluate(() => { window.st.day += 1; window.buy('k-theatre', 'seat'); }); await expect.poll(async () => (await now(page)).sits, { timeout: 30_000 }).toBe(true); expect(page.broke).toEqual([]);
});

for (const [name, width, height] of [['a big phone', 393, 852], ['a small one', 320, 568], ['held sideways', 740, 360]]) test(`on ${name} both of them are in the picture, and so is what they say; and where there is a list, she is beside it`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage(); await inKhoni(page, { hour: 18.5, coins: 5000, kept: { ticket: 1 } });
  const free = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const out = []; const host = document.getElementById('farmScene').getBoundingClientRect();
    for (const id of ids) {
      if (id === 'k-museum' || id === 'k-townhall') window.itIs = 13; await window.into(id);
      for (const t of s.touchable().filter((q) => ['look', 'counter'].includes(q.is))) {
        if (!await window.upTo(t.is, t.id)) { out.push(`${id} ${t.id}: not got to`); continue; }
        for (let k = 0; k < 30; k += 1) await window.pictures(1); const b = document.getElementById('counter').getBoundingClientRect(); const [foot, head] = [s.herOnScreen(0.05), s.herOnScreen(1.7)].map((p) => ({ x: host.left + p.x, y: host.top + p.y }));
        const [right, bottom] = b.width > innerWidth * 0.8 ? [innerWidth, b.top] : [b.left, innerHeight]; if (head.x < 6 || head.x > right - 6 || head.y < 0 || foot.y > bottom + 2) out.push(`${id} ${t.id ?? 'counter'}: ${[head.x, head.y, foot.y].map(Math.round)} of ${[right, bottom].map(Math.round)}`);
        document.querySelector('.counter-shut').click();
      }
    }
    return out;
  }, ROOMS); expect(free).toEqual([]);
  await page.evaluate(async () => { window.itIs = 18.5; await window.into('k-theatre'); window.buy('k-theatre', 'seat'); }); await expect.poll(async () => (await now(page)).says, { timeout: 60_000 }).not.toBe(null);
  const both = await page.evaluate(async () => {
    const s = window.Farm3DScene; await window.pictures(20); const { stage } = s.interior(); const said = document.querySelector('.speech-said').getBoundingClientRect(); const at = stage.map((h) => s.onScreen(h.x, h.y, h.z)); const her = s.herOnScreen(1.2);
    return { at: at.map((p) => [p.x, p.y].map(Math.round)), feet: stage.map((h) => Math.round(s.onScreen(h.x, h.y - 1.75, h.z).y)), ahead: at.every((p) => p.ahead), her: [her.x, her.y].map(Math.round), said: [said.left, said.top, said.right, said.bottom].map(Math.round) };
  });
  expect(both.ahead).toBe(true); for (const [x, y] of [...both.at, both.her]) { expect(x, JSON.stringify(both)).toBeGreaterThan(8); expect(x, JSON.stringify(both)).toBeLessThan(width - 8); expect(y, JSON.stringify(both)).toBeGreaterThan(20); expect(y, JSON.stringify(both)).toBeLessThan(height - 8); }
  const [l, t, r, b] = both.said; expect([l >= 0, t >= 0, r <= width, b <= height], JSON.stringify(both)).toEqual([true, true, true, true]); expect(page.broke).toEqual([]); await page.context().close();
});

test('what the farm is called is written with the keys there are, and is on a board over the gate; and so is a stall', async ({ page }) => {
  const got = []; page.on('request', (r) => { if (/nameplate\.js/.test(r.url())) got.push(r.url()); }); await inKhoni(page, { coins: 900 }); await into(page, 'k-townhall'); const coins = () => page.evaluate(() => window.st.coins);
  expect((await upTo(page, 'counter')).lines).toEqual(['stall', 'name']); const field = list(page).getByLabel('What the farm is called', { exact: true }); const says = list(page).locator('.counter-says'); expect(await field.inputValue()).toMatch(/^[A-Z][a-z]/); // somebody has thought of one already
  expect(await field.evaluate((e) => [parseFloat(getComputedStyle(e).fontSize) >= 16, e.offsetHeight >= 44])).toEqual([true, true]); // or a telephone makes everything larger to write in it
  // With numbers in it, which outside of it are the lines of the list; and things that nobody can paint.
  await field.fill(''); await field.pressSequentially('2 Goats & <b>1 Nana'); expect(await coins()).toBe(900); await field.press('Enter'); await expect(says).toHaveText('“2 Goats & b1 Nana”. She blots it, and reads it out to the whole room.');
  expect(await coins()).toBe(860); expect((await kept(page)).name).toBe('2 Goats & b1 Nana'); await expect(field).toHaveValue('2 Goats & b1 Nana');
  // The same again is no use to anybody, and nothing at all cannot be written down.
  await list(page).locator('.counter-line').nth(1).tap({ force: true }); await expect(says).toHaveText('That is what it is called.'); await field.fill(' <> '); await field.press('Enter'); await expect(says).toContainText('Something has to be written there'); expect(await coins()).toBe(860);
  await field.fill('ნინოს ბაღი'); await field.press('Enter'); await expect.poll(async () => (await kept(page)).name).toBe('ნინოს ბაღი'); expect(await coins()).toBe(820);
  await field.press('Escape'); await expect(list(page)).toBeVisible(); await page.keyboard.press('1'); await expect(says).toContainText('The one by the bus stop'); expect(await coins()).toBe(170); expect((await kept(page)).stall).toBe(10); await page.keyboard.press('Escape'); await expect(list(page)).toBeHidden();
  // Over the gate it is high enough for a van, and over the stall there is nobody else's before it.
  const boards = () => page.evaluate(() => { const s = window.Farm3DScene; const { called, gate, gates } = s.nino7(); const { stalls, stop } = s.khoniCentre(); const c = called?.stall; const mine = c && stalls.find((t) => Math.hypot(t.x - c.x, t.z - c.z) < 1.4); const front = (t, far) => s.khoniHit(t.x + Math.sin(t.yaw) * far, t.z + Math.cos(t.yaw) * far, 0.3) === null; const off = (t) => Math.hypot(t.x - stop.x, t.z - stop.z); return { called, gate, gates, mine: !!mine, free: mine && front(mine, 2.6), nearest: mine && stalls.filter((t) => front(t, 2.6)).every((t) => off(t) >= off(mine)) }; });
  await page.evaluate(() => window.Farm3DScene.leave()); await expect.poll(async () => (await boards()).called?.stall?.y ?? null).not.toBe(null); const r = await boards();
  expect(r.called.is).toContain('ნინოს ბაღი/'); expect(r.called.gate.low).toBeGreaterThan(2.35); expect(r.called.stall.low).toBeGreaterThan(1.9); expect(r).toMatchObject({ mine: true, free: true, nearest: true }); expect(got).toHaveLength(1);
  // And it is there the next time, without anybody having to ask for it.
  await page.evaluate(() => window.saveState()); await page.reload(); await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 }); await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); });
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.nino7().called?.is ?? null), { timeout: 30_000 }).toContain('ნინოს ბაღი/'); expect(page.broke).toEqual([]);
});

test('a farm without a name has no board, and nothing is fetched for one', async ({ page }) => {
  const got = []; page.on('request', (r) => { if (/(nameplate|evening)\.js/.test(r.url())) got.push(r.url()); }); await inKhoni(page);
  await page.evaluate(async () => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-4, 17)); await window.pictures(8); }); expect(await page.evaluate(() => window.Farm3DScene.nino7().called)).toBe(null); expect(got).toEqual([]);
});
