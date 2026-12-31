import { test, expect } from '@playwright/test';

/* The four neighbours at home (athome.js). That one gets into them and about in them is in
   khonirooms.spec.js, and that each line of their lists can be bought in counter.spec.js.
   Here it is who opens and when nobody does, who else is in, what there is once a day, and
   what comes of it: socks, a coffee cup, two children in the yard at six, and a ball. */

test.describe.configure({ timeout: 420_000 }); // a room is drawn at every step of it
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const KNOWN = Object.fromEntries(['merab', 'nestan', 'tsiala', 'tako', 'vato', 'zhuzhuna', 'gela', 'shalva'].map((id) => [id, { met: 8, last: 8, told: { first: 'thanks' } }]));
const tale = (more = {}) => ({ part: 0, on: 8, at: { fault: 60 }, want: null, away: null, ...more });
const TALES = (more = {}) => Object.fromEntries(['merab', 'zhuzhuna', 'gela', 'shalva'].map((id) => [id, tale(more[id])]));
const makeSave = (more = {}) => ({
  coins: 900, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8, neighbours: KNOWN, tales: TALES(),
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** In St. Nino Street, on a dry day, at an hour that stands still until it is told to be another. */
async function inTheStreet(page, { hour = 12, level = 'simple', dots = 0.4, rooms = true, ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave({ hour, ...save })]);
  await page.addInitScript((d) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => d }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, dots);
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async ([h, all, coins]) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.st = st; window.itIs = h;
    Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.coins = coins;
    const s = window.Farm3DScene; await s.solidsReady(); window.dry = (rain = 0) => s.weather({ cover: rain, rain, wet: rain, grey: rain, mist: 0 }); window.dry();
    s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); if (all) await s.roomsReady();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    const doorOf = (id) => s.shopDoors().find((q) => q.id === id);
    window.before = (id) => { if (s.interior()) s.leave(); const d = doorOf(id); return s.putHerAt(d.x + d.out.x * 0.9, d.z + d.out.z * 0.9, Math.atan2(-d.out.x, -d.out.z)); };
    /* Knocked: who is in then, or what is said instead. */
    window.knock = async (id) => { window.before(id); await window.pictures(2); const t = document.getElementById('toast'); t.textContent = ''; const label = document.getElementById('actionPrompt').textContent; const went = s.enter(id); await window.pictures(3); return { went, in: s.interior()?.id ?? null, says: t.textContent, label, guests: s.whoIsIn()?.guests ?? null }; };
    /* Something off one of the lists, as if it had been touched there. */
    const { COUNTERS } = await import('./counters.js'); window.lines = (shop) => COUNTERS[shop].has(b.counter.now());
    window.buy = (shop, line) => { const it = window.lines(shop).find((l) => l.id === line); return b.counter.buy(it.price, it.does); };
    /* Until six the next morning, and what is said then. */
    window.nextDay = async (n = 1) => { st.day += n; window.itIs = 5.5; b.counter.now(); await window.pictures(2); window.told.length = 0; window.itIs = 6.2; for (let k = 0; k < 200 && !window.told.length; k += 1) await new Promise((r) => setTimeout(r, 50)); return window.told.join(' | '); };
  }, [hour, rooms, save.coins ?? 900]);
}
const list = (page) => page.locator('#counter');
const knock = (page, id, hour = null, day = null, rain = 0) => page.evaluate(([k, h, d, r]) => { if (h !== null) window.itIs = h; if (d !== null) window.st.day = d; window.dry(r); return window.knock(k); }, [id, hour, day, rain]);

test('one knocks, and not at any hour; and nobody opens who is somewhere else', async ({ page }) => {
  await inTheStreet(page);
  for (const [id, name, from, to] of [['k-merab', 'Merab’s', 7.5, 21.5], ['k-zhuzhuna', 'Zhuzhuna’s', 8, 21], ['k-gela', 'Gela’s', 8, 23], ['k-shalva', 'Zurab’s', 9, 23.5]]) {
    const opens = `${String(Math.floor(from)).padStart(2, '0')}:${from % 1 ? '30' : '00'}`;
    for (const h of [from - 0.1, to + 0.1]) { const r = await knock(page, id, h % 24); expect(r, `${name} at ${h}`).toMatchObject({ went: false, in: null, label: expect.stringContaining(`🌙 Not before ${opens}, at ${name}`) }); if (h < 12) expect(r.says).toBe(`🌙 There is no light on. One does not knock at ${name} before ${opens}.`); await page.waitForTimeout(h < 12 ? 100 : 4100); }
    for (const h of [from + 0.1, to - 0.1]) expect(await knock(page, id, h), `${name} at ${h}`).toMatchObject({ went: true, in: id, label: expect.stringContaining(`🚪 Knock at ${name}`), says: expect.stringMatching(/“.{12,}”/) });
  }
  // The evening that they are all at the table of number 7; and what each of two of them has to do besides.
  const out = async (id, hour) => { await page.waitForTimeout(4100); const r = await knock(page, id, hour); expect(r.in, id).toBe(null); return r.says; };
  await page.evaluate(() => { window.itIs = 12; window.st.feast = { at: 'laid', on: 8, day: window.st.day, horn: window.st.day, told: { merab: 1, zhuzhuna: 1, gela: 1, shalva: 1 } }; });
  for (const id of ['k-merab', 'k-shalva']) expect(await out(id, 18)).toBe('🍇 Nobody is in. They are all at your table, and there is a place free.');
  expect(await out('k-gela', 16.5)).toContain('Gela is at the bus station'); expect((await knock(page, 'k-gela', 15.5)).in).toBe('k-gela');
  await page.evaluate(() => { window.st.feast = null; Object.assign(window.st.tales.shalva, { part: 1, on: window.st.day - 2 }); });
  expect(await out('k-shalva', 9.5)).toContain('Zurab is at your gate'); expect((await knock(page, 'k-shalva', 13)).in).toBe('k-shalva');
  expect(page.broke).toEqual([]);
});

test('who is not out in the street is in, and nobody is in both places', async ({ page }) => {
  await inTheStreet(page, { level: 'medium' }); await page.waitForFunction(() => window.Farm3DScene.khoniPeople().bodies, null, { timeout: 60_000 }); await knock(page, 'k-merab', 8, 10); await expect.poll(() => page.evaluate(() => window.Farm3DScene.whoIsIn().real)).toBe(true);
  // The day of the week is the day by seven: 10 is a Wednesday, and 13 a Saturday.
  for (const [day, hour, rain, n, who] of [
    [10, 12, 0, 0, 'school, work, and the bench'], [10, 13, 0, 1, 'Tsiala has come in'], [10, 14.35, 0, 3, 'and two are back from school'], [10, 17, 0, 0, 'all of them are out'],
    [10, 20.5, 0, 3, 'Merab is still at his car'], [10, 21.2, 0, 2, 'and now the little ones are in bed'], [13, 13.5, 0, 4, 'on a Saturday'], [10, 12, 1, 1, 'rain'], [10, 16, 1, 3, 'rain, after school'], [13, 11, 1, 4, 'rain, on a Saturday'],
  ]) expect((await knock(page, 'k-merab', hour, day, rain)).guests, who).toBe(n);
  // The other three live alone. At Zurab's there is somebody all the same, if they can not sit outside.
  for (const id of ['k-zhuzhuna', 'k-gela']) expect((await knock(page, id, 16, 10, 1)).guests, id).toBe(0);
  expect((await knock(page, 'k-shalva', 15, 10, 0)).guests).toBe(0); expect((await knock(page, 'k-shalva', 15, 10, 1)).guests).toBeGreaterThan(1);
  // Whoever opens was outside a moment ago, and comes in with her: out there nobody is left standing who is in here as well.
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const there = () => s.khoniPeople().who.some((p) => p.own === 'gela'); const o = {};
    window.dry(); window.itIs = 12; window.st.day = 10; window.before('k-gela'); for (let k = 0; k < 60 && !there(); k += 1) { s.khoniPeopleRun(2, 0.25); await window.pictures(1); } o.outside = there();
    s.enter('k-gela'); await window.pictures(2); s.khoniPeopleRun(40, 0.25); await window.pictures(2); o.while = there(); o.in = s.interior().id;
    s.leave(); for (let k = 0; k < 60 && !there(); k += 1) { s.khoniPeopleRun(2, 0.25); await window.pictures(1); } o.after = there(); return o;
  });
  expect(r).toEqual({ outside: true, while: false, in: 'k-gela', after: true }); expect(page.broke).toEqual([]);
});

test('indoors Merab tells one while he is in, and Zurab says what he is drinking to; and each time it is the next', async ({ page }) => {
  await inTheStreet(page, { hour: 13.5 });
  /* Walked up to whatever it is, and the button pressed: what it said, and what is on the card then. */
  const ask = (id, look) => page.evaluate(async ([id2, l]) => {
    const s = window.Farm3DScene; const t = s.interior().looks.find((q) => q.id === l); if (!t) return null; s.goTo(t.stand.x, t.stand.z); const far = () => { const p = s.interior().at; return Math.hypot(p.x - t.stand.x, p.z - t.stand.z); }; for (let i = 0; i < 200 && far() > 0.15; i += 1) { s.walkOn(0.1); await window.pictures(1); } await window.pictures(3); const label = document.getElementById('actionPrompt').textContent; 
    window.runPrompt(); const box = document.getElementById('counter'); for (let i = 0; i < 300 && box.hidden; i += 1) await window.pictures(1); const r = { got: far() < 0.2, label, open: !box.hidden, title: box.querySelector('h2').textContent, card: [...box.querySelectorAll('.counter-card p')].map((p) => p.textContent) }; box.querySelector('.counter-shut').click(); return { ...r, id2 };
  }, [id, look]);
  const { army, toasts } = await page.evaluate(async () => { const { ARMY, TOASTS } = await import('./yarns.js'); return { army: ARMY.map(([a]) => a), toasts: TOASTS.map(([a]) => a) }; });
  // On a Wednesday at noon he is at work, and his chair is empty; on a Saturday he is in it.
  await knock(page, 'k-merab', 13.5, 10); expect(await ask('k-merab', 'yarn')).toBeNull(); expect((await ask('k-merab', 'chest')).title).toBe('His box from the army');
  await knock(page, 'k-merab', 13.5, 13); for (const name of army.slice(0, 3)) { const r = await ask('k-merab', 'yarn'); expect(r).toMatchObject({ open: true, title: name }); expect(r.label).toContain('Ask Merab about the army'); expect(r.card.length).toBe(4); }
  await knock(page, 'k-shalva', 13.5, 13); for (const name of toasts.slice(0, 2)) { const r = await ask('k-shalva', 'yarn'); expect(r).toMatchObject({ open: true, title: name }); expect(r.card.at(-1)).toMatch(/Gaumarjos[!.]”$/); }
  // And whatever else there is to look at in the two rooms is walked up to round the furniture, the hatch and the horns at the back too.
  for (const [id, all] of [['k-shalva', ['toasts', 'horns', 'hatch', 'clock']], ['k-merab', ['chest', 'trail', 'duties', 'heights']]]) { await knock(page, id, 13.5, 13); for (const look of all) expect(await ask(id, look), look).toMatchObject({ got: true, open: true, label: expect.stringContaining('Look at') }); }
  expect(await page.evaluate(() => [window.st.kept.army, window.st.kept.toast])).toEqual([3, 2]); expect(page.broke).toEqual([]);
});

test('what they have there is had once a day, whatever it is, and tomorrow again; and that is kept', async ({ page }) => {
  await inTheStreet(page, { hour: 13 });
  await page.evaluate(() => window.knock('k-gela'));
  await page.evaluate(() => { const s = window.Farm3DScene; const t = s.touchable().find((q) => q.is === 'counter'); s.touchAt(t.x, t.y); }); await expect.poll(() => page.evaluate(async () => { window.Farm3DScene.walkOn(0.25); await window.pictures(1); return document.getElementById('counter')?.hidden; })).toBe(false);
  const coffee = list(page).locator('.counter-line[data-id="flask"]'); await coffee.tap(); await expect.poll(() => page.evaluate(() => window.st.coins)).toBe(894); expect(await page.evaluate(() => window.st.quick?.by)).toBe(0.15);
  await expect(coffee).toHaveClass(/no/); await expect(coffee.locator('small')).toContainText('Tomorrow there is another');
  // Not even if it has worn off; nor after the game has been away.
  expect(await page.evaluate(() => { window.st.quick = null; const r = window.buy('k-gela', 'flask'); window.saveState?.(); return [r.done, window.st.coins]; })).toEqual([false, 894]);
  const again = await page.evaluate((k) => { const kept = JSON.parse(localStorage.getItem(k)).kept; return kept.had; }, SAVE_KEY); expect(again).toEqual({ day: 10, of: ['flask'] });
  // And it goes by the name: no two houses have the same. (Gela's coffee was once the end of Zhuzhuna's.)
  expect(await page.evaluate(() => { const all = []; for (const h of [9, 14, 20]) { window.itIs = h; for (const id of ['k-merab', 'k-zhuzhuna', 'k-gela', 'k-shalva']) for (const l of window.lines(id)) if (l.does.daily) all.push(`${id} ${l.does.daily[0]}`); } window.itIs = 13; const names = [...new Set(all)].map((n) => n.split(' ')[1]); return { n: names.length, one: new Set(names).size }; })).toEqual({ n: 16, one: 16 });
  // Potatoes are another matter, and so is somebody else's coffee.
  const r = await page.evaluate(() => { window.st.farmerFedUntil = Date.now() + 1000; const o = { potatoes: window.buy('k-gela', 'potatoes').done }; o.hers = window.buy('k-zhuzhuna', 'cup').done; window.st.day += 1; window.st.quick = null; o.tomorrow = window.buy('k-gela', 'flask').done; o.kept = window.st.kept.had; return o; });
  expect(r.potatoes).toBe(true); expect(r.tomorrow).toBe(true); expect(r.kept).toEqual({ day: 11, of: ['flask'] }); expect(r.hers).toBe(true);
  // And rubbish in the save is thrown out, not eaten.
  expect(await page.evaluate(async () => { const { clean } = await import('./deeds.js'); return [{ had: { day: 3, of: 'x' } }, { had: { day: 'x', of: [] } }, { had: { day: 3, of: ['coffee', 4, null] }, cup: 'x', kids: 5 }].map((k) => { const { had, cup, kids } = clean(k); return { had, cup, kids }; }); })).toEqual([{}, {}, { had: { day: 3, of: ['coffee'] }, kids: 5 }]);
  expect(page.broke).toEqual([]);
});

test('three of wool are a pair of socks, which are a present for whoever one likes', async ({ page }) => {
  await inTheStreet(page, { hour: 13, inventory: { ...makeSave().inventory, wool: 5 } }); const knit = () => page.evaluate(() => { const { done, says } = window.buy('k-merab', 'socks'); return { done, says, wool: window.st.inventory.wool, bag: window.st.bag.socks ?? 0, coins: window.st.coins }; });
  expect(await knit()).toEqual({ done: false, says: 'You have as much as that, but it is not here.', wool: 5, bag: 0, coins: 900 });
  await page.evaluate(() => { const { load } = window.Farm3DBridge; load.unloadCar(); load.take(); }); expect(await knit()).toEqual({ done: true, says: expect.any(String), wool: 2, bag: 1, coins: 900 }); expect(await page.evaluate(() => window.Farm3DBridge.load.arms().map((g) => [g.key, g.qty]))).toEqual([['wool', 2]]);
  await page.evaluate(() => { window.st.day += 1; }); expect(await knit()).toMatchObject({ done: false, says: 'That takes three of wool, and you have 2 with you.', wool: 2 });
  // What each of them says to a pair, and does for it, is in tales.spec.js.
  expect(page.broke).toEqual([]);
});

test('what is in the cup is so: what the bazaar wants the day after, and what the sky does', async ({ page }) => {
  await inTheStreet(page, { hour: 13 });
  const r = await page.evaluate(async () => {
    const { skyOf } = await import('./deeds.js'); const { bazaar } = window.Farm3DBridge; const o = []; const { st } = window;
    for (let i = 0; i < 3; i += 1) { const { done, says } = window.buy('k-zhuzhuna', 'cup'); const twice = window.buy('k-zhuzhuna', 'cup').done; st.day += 1; st.quick = null; st.read = 0; o.push({ done, twice, says, wish: GOODS[bazaarWish()].name.toLowerCase(), sky: skyOf(st.day, currentSeason()).toLowerCase() }); }
    return { o, bazaar: typeof bazaar };
  });
  for (const { done, twice, says, wish, sky } of r.o) { expect({ done, twice }).toEqual({ done: true, twice: false }); expect(says).toContain(` ${wish}.`); expect(says).toContain(sky); } expect(new Set(r.o.map((q) => q.says)).size).toBeGreaterThan(1); expect(page.broke).toEqual([]);
});

test('Tako and Vato are in the yard at six, and nobody is hungry after that, nor the storehouse emptier', async ({ page }) => {
  const now = Date.now(); const hen = (id) => ({ id, name: `H${id}`, state: 'hungry', feedAt: null, starvesAt: now + 9e8, starvingWarned: true, legacy: false });
  await inTheStreet(page, { hour: 13, chickens: [hen(1), hen(2)], inventory: { ...makeSave().inventory, wheat: 7, corn: 7 } });
  const promised = await page.evaluate(() => { const a = window.buy('k-merab', 'kids'); const b = window.buy('k-merab', 'kids'); return { a: a.done, b: b.done, says: b.says, hens: window.st.chickens.map((c) => c.state) }; });
  expect(promised).toEqual({ a: true, b: false, says: 'They have promised already, both of them, and shaken hands on it.', hens: ['hungry', 'hungry'] });
  const said = await page.evaluate(() => window.nextDay()); expect(said).toContain('🧒 Tako and Vato have been in the yard since six.');
  expect(await page.evaluate(() => ({ hens: window.st.chickens.map((c) => c.state), wheat: window.st.inventory.wheat, corn: window.st.inventory.corn, kids: window.st.kept.kids ?? null }))).toEqual({ hens: ['producing', 'producing'], wheat: 7, corn: 7, kids: null });
  // Once, and not every morning from then on. And with no animals there is nothing to promise.
  expect(await page.evaluate(async () => { for (const c of window.st.chickens) Object.assign(c, { state: 'hungry', feedAt: null, starvesAt: Date.now() + 9e8 }); window.st.day += 1; window.itIs = 6.5; await window.pictures(3); await new Promise((r) => setTimeout(r, 1500)); return window.st.chickens.map((c) => c.state); })).toEqual(['hungry', 'hungry']);
  expect(await page.evaluate(() => { window.st.chickens = []; return window.buy('k-merab', 'kids'); })).toMatchObject({ done: false, says: 'You have no animals for them to see to.' }); expect(page.broke).toEqual([]);
});

test('Zhuzhuna takes back what she has said, for a candle; and gives back a ball, for which there is a fence', async ({ page }) => {
  await inTheStreet(page, { hour: 13 });
  const r = await page.evaluate(() => {
    const { st } = window; const o = {}; o.nothing = window.buy('k-zhuzhuna', 'unsaid'); st.tales.zhuzhuna.gossip = st.day; const price = () => bazaarPrice('tomato'); const low = price(); const { done } = window.buy('k-zhuzhuna', 'unsaid'); o.done = done; o.better = price() > low; o.gossip = st.tales.zhuzhuna.gossip ?? null; o.fault = st.tales.zhuzhuna.at.fault;
    o.ball = window.buy('k-zhuzhuna', 'ball').done; o.bag = { ...st.bag }; return o;
  });
  expect(r).toEqual({ nothing: { done: false, says: 'She has not said anything about you today. Yet.' }, done: true, better: true, gossip: null, fault: 14, ball: true, bag: { ball: 1 } }); expect(page.broke).toEqual([]);
});

test('it gets dark behind their windows when it does outside', async ({ page }) => {
  await inTheStreet(page, { level: 'medium' }); const dark = async (id, h) => { await knock(page, id, h); return page.evaluate(async () => { await window.pictures(4); return window.Farm3DScene.interiorLights().moved?.dark; }); };
  for (const id of ['k-merab', 'k-shalva', 'k-gela', 'k-zhuzhuna']) { expect(await dark(id, 13), id).toBeLessThan(0.05); }
  for (const [id, h] of [['k-merab', 21.4], ['k-shalva', 23], ['k-gela', 22.5]]) expect(await dark(id, h), id).toBeGreaterThan(0.9);
});

test('none of it is fetched before one is near a door, and it is there when there is no net', async ({ page }) => {
  const got = []; page.on('request', (r) => { const m = r.url().match(/\/(athome|homekit)\.js/); if (m) got.push(m[1]); }); await inTheStreet(page, { rooms: false }); expect(got.filter((f) => f === 'athome')).toEqual([]);
  const { sw, html } = await page.evaluate(async () => ({ sw: await (await fetch('sw.js')).text(), html: await (await fetch('index.html')).text() })); for (const f of ['athome.js', 'homekit.js']) { expect(sw).toContain(`./${f}`); expect(html).not.toContain(f); }
});
