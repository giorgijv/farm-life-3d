import { test, expect } from '@playwright/test';

/* All the other houses of Khoni, and the flats (households.js, everybody.js): that each of
   them has somebody in it and a room that one can walk about in, that one gets to every door,
   and that what is made there can be had. How a counter works, and what things do, is in
   counter.spec.js; and what is said over a photograph, in townrooms.spec.js. */

test.describe.configure({ timeout: 210_000 }); // a room is drawn at every step of it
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
    const doorOf = (id) => s.homeDoors().find((q) => q.id === id);
    const { houseOf } = await import('./households.js'); window.houseOf = houseOf; window.the = (what) => s.homeDoors().map((d) => houseOf(d.id)).filter(what);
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


test('somebody lives in every one of them, no two called the same, and next door they make something else; and it is the same every time', async ({ page }) => {
  await inTheStreet(page);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const doors = s.homeDoors().map((d) => [d.id, d.room]); const hh = await import('./households.js'); const { COUNTERS, LOOKS } = await import('./counters.js'); const all = doors.map(([id]) => hh.houseOf(id));
    // Asked afresh, and in another order.
    const again = await import('./households.js?again'); again.settle([...doors].reverse()); const said = [];
    for (const h of all) { hh.listed(h); const c = COUNTERS[h.id]; for (const hour of [9, 14, 20]) { window.itIs = hour; for (const l of c.has(window.Farm3DBridge.counter.now())) said.push(l.name, l.tells); } said.push(c.who, c.says, c.thanks, ...Object.values(LOOKS[h.id]).flatMap((k) => [k.name, ...k.says]), hh.nobodyIn(h.id, { hour: 23 }), hh.greets(h)(9, {})); }
    const count = (of) => all.reduce((n, h) => ({ ...n, [of(h)]: (n[of(h)] ?? 0) + 1 }), {}); const near = all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.make === b.make && Math.hypot(a.x - b.x, a.z - b.z) < 25).map((b) => `${a.id} ${b.id}`));
    return { doors: s.khoniHomes().length - 4 + 6 - all.length /* the four neighbours have their own; and the flats */, n: all.length, names: new Set(all.map((h) => h.who)).size - all.length, makes: count((h) => h.make), families: count((h) => h.family.id), flats: all.filter((h) => h.kind === 'flat').length, near, same: JSON.stringify(all) === JSON.stringify(doors.map(([id]) => again.houseOf(id))), odd: said.filter((t) => typeof t !== 'string' || t.length < 2 || /[{}|]|undefined|NaN|null/.test(t)), known: all.filter((h) => ['Merab', 'Nestan', 'Tsiala', 'Tako', 'Vato', 'Zhuzhuna', 'Gela', 'Shalva'].includes(h.who)).length };
  });
  expect(r.n).toBeGreaterThan(230); expect(r).toMatchObject({ doors: 0, names: 0, flats: 6, near: [], same: true, odd: [], known: 0 });
  expect(Object.keys(r.makes)).toHaveLength(20); expect(Object.keys(r.families)).toHaveLength(14); for (const n of [...Object.values(r.makes), ...Object.values(r.families)]) expect(n).toBeGreaterThanOrEqual(4); expect(Math.max(...Object.values(r.makes))).toBeLessThan(19);
});

test('there is a way on foot from the gate to every one of the doors, and there it is that one and no other', async ({ page }) => {
  await inTheStreet(page);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.khoniFolkOut(true); const homes = s.khoniHomes(); const out = []; const prompt = document.getElementById('actionPrompt'); const talk = s.khoniSpots().filter((k) => k.kind === 'talk'); let far = 0;
    for (const d of s.homeDoors()) {
      const h = homes.find((q) => `h-${q.id}` === d.id); const from = h ? h.gate : { x: d.x + d.out.x * 9, z: d.z + d.out.z * 9 }; const [a, b] = h ? [h.gate.x - h.door.x, h.gate.z - h.door.z] : [d.out.x, d.out.z]; const l = Math.hypot(a, b);
      const put = [1.2, 0.6, 0, 2, 3].some((k) => s.putHerAt(from.x + (a / l) * k, from.z + (b / l) * k)); const at = s.farmerAt(); far = Math.max(far, Math.hypot(at.x - d.outside.x, at.z - d.outside.z)); s.goTo(d.outside.x, d.outside.z); const to = s.walkOn(60); const off = Math.hypot(to.x - d.outside.x, to.z - d.outside.z);
      // Nobody stands and talks in front of it.
      const before = talk.filter((k) => { const [x, z] = [k.x - d.x, k.z - d.z]; const o = x * d.out.x + z * d.out.z; return o > -0.3 && o < 2 && Math.abs(x * d.out.z - z * d.out.x) < 0.8; }).map((k) => k.id);
      if (!put || off > 0.3 || before.length) out.push([d.id, put, +off.toFixed(2), before]);
    }
    const labels = []; for (const d of s.homeDoors().filter((_, i, all) => i % 18 === 4 || i >= all.length - 6)) { s.putHerAt(d.outside.x, d.outside.z, Math.atan2(-d.out.x, -d.out.z)); await window.pictures(3); labels.push([prompt.textContent, `🚪 Knock at ${window.houseOf(d.id).who}’s`]); }
    return { out, far, labels };
  });
  expect(r.out).toEqual([]); expect(r.far).toBeGreaterThan(4); expect(r.labels.length).toBeGreaterThan(15); for (const [is, was] of r.labels) expect(is).toBe(was);
});

test('each of the rooms is as big as its house allows, nothing in it is in anything else, and one gets to all of the floor, the table, the photograph and the corner', async ({ page }) => {
  await inTheStreet(page);
  const rooms = await page.evaluate(async () => {
    const s = window.Farm3DScene; const [{ roomSpecOf }, { buildInterior }, { layOut }] = await Promise.all([import('./khonirooms.js'), import('./interiors.js'), import('./everybody.js')]); const out = [];
    for (const d of s.homeDoors()) {
      const spec = roomSpecOf(d.id, d.name, d.room); const room = buildInterior(spec); const { report: r, walk, solids } = room; const plan = layOut(spec.room, spec.door.x, spec.house); const R = 0.28; // as in scene.js
      const hit = (x, z) => solids.boxes.some((b) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ)) < R) || solids.posts.some((p) => Math.hypot(p.x - x, p.z - z) < R + p.r);
      const cell = 0.1; const nx = Math.floor((walk.maxX - walk.minX) / cell); const nz = Math.floor((walk.maxZ - walk.minZ) / cell); const at = (i, j) => [walk.minX + (i + 0.5) * cell, walk.minZ + (j + 0.5) * cell]; const free = []; for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) free.push(!hit(...at(i, j)));
      const first = Math.min(nz - 1, Math.floor((r.door.inside.z - walk.minZ) / cell)) * nx + Math.floor((r.door.inside.x - walk.minX) / cell); const seen = new Set([first]); const todo = [first];
      while (todo.length) { const k = todo.pop(); const [i, j] = [k % nx, Math.floor(k / nx)]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [p, q] = [i + a, j + b]; const n = q * nx + p; if (p >= 0 && p < nx && q >= 0 && q < nz && free[n] && !seen.has(n)) { seen.add(n); todo.push(n); } } }
      const zone = r.counterZone; let served = 0; let lost = 0; free.forEach((f, k) => { const [x, z] = at(k % nx, Math.floor(k / nx)); if (seen.has(k) && x > zone.minX && x < zone.maxX && z > zone.minZ && z < zone.maxZ) served += 1; if (f && !seen.has(k) && z > r.keeper.z + 0.36) lost += 1; }); // from the back of the table on: what is behind that is theirs
      const near = room.looks.map((l) => Math.min(...[...seen].map((k) => { const [x, z] = at(k % nx, Math.floor(k / nx)); return Math.hypot(x - l.stand.x, z - l.stand.z); })));
      // The furniture by its plan: what stands on the floor is not in what else does. A chair is pushed in at a table and at a desk.
      const own = solids.boxes.filter((b) => !['chair', 'stool'].includes(b.id)); const into = own.flatMap((a, i) => own.slice(i + 1).filter((b) => Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 0.03 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 0.03).map((b) => `${a.id} in ${b.id}`));
      const sticks = solids.boxes.filter((b) => b.minX < r.floor.minX - 0.05 || b.maxX > r.floor.maxX + 0.05 || b.minZ < r.floor.minZ - 0.05 || b.maxZ > r.floor.maxZ + 0.05).map((b) => b.id); const things = plan.put.map((q) => q.id);
      out.push({ id: d.id, free: free[first], into, sticks, lost, served: +(served * 0.01).toFixed(2), floor: +(seen.size * 0.01).toFixed(1), looks: near.every((n) => n < 0.1), wide: r.floor.width <= d.room.w && r.floor.depth <= d.room.d, triangles: r.triangles, corner: things.includes('corner'), cooks: things.includes('kitchen') || things.includes('cook'), sleeps: things.some((t) => ['bed', 'sofa', 'shut'].includes(t)), n: things.length }); room.undo();
    }
    return out;
  });
  expect(rooms.length).toBeGreaterThan(230);
  for (const r of rooms) { expect(r, r.id).toMatchObject({ free: true, into: [], sticks: [], looks: true, wide: true, corner: true, cooks: true, sleeps: true }); expect(r.lost, r.id).toBeLessThan(16); expect(r.served, r.id).toBeGreaterThan(0.4); expect(r.floor, r.id).toBeGreaterThan(5); expect(r.triangles, r.id).toBeLessThan(16_000); expect(r.n, r.id).toBeGreaterThanOrEqual(8); }
});

test('one knocks, and not before eight; and nobody opens who is at work, or on a bench until one, unless it rains', async ({ page }) => {
  await inTheStreet(page, { level: 'medium' }); await page.waitForFunction(() => window.Farm3DScene.khoniPeople().bodies, null, { timeout: 60_000 });
  const who = await page.evaluate(() => Object.fromEntries(['alone', 'papa', 'pair', 'single', 'family', 'three'].map((f) => { const h = window.the((q) => q.family.id === f && q.kind !== 'flat')[0]; return [f, { id: h.id, who: h.who }]; })));
  const at = async (f, hour, day = null, rain = 0) => { const { id, who: name } = who[f]; const r = await knock(page, id, hour, day, rain); expect(r.label, `${f} at ${hour}`).toContain(`🚪 Knock at ${name}’s`); return { ...r, name }; };
  const wait = () => page.waitForTimeout(4100); // it is not said again at every door for some seconds
  let r = await at('alone', 7.8); expect(r).toMatchObject({ went: false, in: null }); expect(r.says).toBe(`🌙 There is no light on at ${r.name}’s. One does not knock before eight.`);
  r = await at('alone', 8.1); expect(r).toMatchObject({ went: true, in: who.alone.id, guests: 0 }); expect(r.says).toMatch(/^👵 “.{8,}”$/);
  r = await at('alone', 21.4); expect(r.went).toBe(true); r = await at('alone', 21.6); expect(r.went).toBe(false);
  // Day ten is a Wednesday, and thirteen a Saturday.
  await wait(); r = await at('single', 12, 10); expect(r.went).toBe(false); expect(r.says).toMatch(new RegExp(`^🚪 .*(${r.name} (is at work|works)|Back at half past five)`)); expect((await at('single', 17.7, 10)).went).toBe(true); expect((await at('single', 12, 13)).went).toBe(true);
  await wait(); r = await at('papa', 11, 10); expect(r.went).toBe(false); expect(r.says).toMatch(/until lunch|until one/); expect((await at('papa', 13.1, 10)).went).toBe(true); expect((await at('papa', 11, 10, 1)).went).toBe(true);
  // And who else is about: a husband who goes to the same benches; children at school, at play, and at home.
  expect((await at('pair', 11, 10)).guests).toBe(0); expect((await at('pair', 15, 10)).guests).toBe(1); for (const [hour, day, n] of [[12, 10, 0], [15, 10, 2], [16.5, 10, 0], [19, 10, 3], [12, 13, 3]]) expect((await at('family', hour, day)).guests, `at the family’s, at ${hour} on day ${day}`).toBe(n);
  expect(page.broke).toEqual([]);
});

test('gone in at with a touch on the door and up to the table with another, a line is bought; the photograph and the corner are looked at; and out again', async ({ page }) => {
  await inTheStreet(page, { farmerFedUntil: Date.now() + 60_000 }); const bought = new Set();
  const ids = await page.evaluate(() => [window.the((h) => h.kind === 'oda' && h.make === 'bread')[0], window.the((h) => h.kind === 'cottage' && h.make === 'herbs')[0], window.the((h) => h.kind === 'twoStorey' && h.make === 'radio')[0], window.the((h) => h.kind === 'flat')[0]].map((h) => [h.id, h.who]));
  for (const [id, who] of ids) {
    const went = await page.evaluate(async (door) => {
      const s = window.Farm3DScene; window.itIs = 18; s.khoniFolkOut(true); s.khoniTrafficOut(true); const d = s.homeDoors().find((q) => q.id === door); const [x, z] = [d.x + d.out.x * 2.2, d.z + d.out.z * 2.2]; const put = s.putHerAt(x, z) || s.putHerAt(d.outside.x, d.outside.z); s.khoniStandBehind(s.farmerAt().x, s.farmerAt().z, Math.atan2(-d.out.x, -d.out.z)); await window.pictures(3);
      const t = s.touchable().find((k) => k.is === 'enter' && k.id === door); if (t) s.touchAt(t.x, t.y); for (let k = 0; k < 60 && !s.interior(); k += 1) { s.walkOn(0.1); await window.pictures(1); } const inside = s.interior()?.id; await window.pictures(3); const leave = document.getElementById('actionPrompt').textContent;
      const k = s.touchable().find((q) => q.is === 'counter'); s.touchAt(k.x, k.y); for (let i = 0; i < 120 && document.getElementById('counter')?.hidden !== false; i += 1) { s.walkOn(0.1); await window.pictures(1); } return { put, seen: !!t, inside, leave };
    }, id);
    expect(went).toEqual({ put: true, seen: true, inside: id, leave: '🚪 Back out to the street' }); await expect(list(page)).toBeVisible(); await expect(list(page).locator('h2')).toHaveText(`${who}’s`); await expect(list(page).locator('.counter-says')).toContainText(`${who}: “`); await expect(list(page).locator('.counter-line')).toHaveCount(2);
    const line = list(page).locator('.counter-line:not(.no)').first(); if (await line.count()) { const coins = await page.evaluate(() => window.st.coins); const price = parseInt(await line.locator('.counter-price').textContent(), 10); bought.add(await line.getAttribute('data-id')); await line.tap(); await expect.poll(() => page.evaluate(() => window.st.coins)).toBe(coins - price); }
    await list(page).getByRole('button', { name: 'Leave the counter' }).tap(); await expect(list(page)).toBeHidden();
    // What there is to be looked at has words to it, and is touched like the rest.
    const looks = await page.evaluate(async () => { const s = window.Farm3DScene; const { LOOKS } = await import('./counters.js'); const { id, looks: all } = s.interior(); const names = s.touchable().filter((q) => q.is === 'look').map((q) => q.id); s.leave(); return { names, has: Object.keys(LOOKS[id]), all }; });
    expect(looks.has.sort()).toEqual(['corner', 'photo']); expect(looks.names.sort()).toEqual(['corner', 'photo']);
  }
  expect(bought.size).toBeGreaterThanOrEqual(3); expect(page.broke).toEqual([]);
});

test('what there is of a thing is once a day, and not once in every house that makes it', async ({ page }) => {
  await inTheStreet(page);
  const r = await page.evaluate(async () => {
    const { listed } = await import('./households.js'); const [a, b] = window.the((h) => h.make === 'honey'); listed(a); listed(b); const buy = (h) => { const { coins } = window.st; const jars = window.st.bag?.honey ?? 0; const { done } = window.buy(h.id, 'h-honey'); return [done, coins - window.st.coins, (window.st.bag?.honey ?? 0) - jars]; };
    const first = buy(a); const second = buy(b); await window.nextDay(); return { first, second, tomorrow: buy(b), two: a.id !== b.id };
  });
  expect(r).toEqual({ first: [true, 29, 1], second: [false, 0, 0], tomorrow: [true, 29, 1], two: true });
});

test('of all the rooms that one has been in the last four are left standing, and what the others took up is given back', async ({ page }) => {
  await inTheStreet(page, { level: 'medium' });
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; window.itIs = 18.5; const ids = window.the((h) => h.kind === 'oda').slice(0, 6).flatMap((h, k) => [h.id, ['k-bread', 'k-books', 'k-flowers', 'k-shoes', 'k-sweets', 'k-wine'][k]]); const took = []; const kept = [];
    // Past all of them first: what stands about there comes with the first look at it, and stays.
    for (let n = 0; n < 2; n += 1) for (const id of ids) { const { outside } = [...s.homeDoors(), ...s.shopDoors()].find((d) => d.id === id); s.putHerAt(outside.x, outside.z); await window.pictures(3); }
    for (const id of ids) { if (id.startsWith('k-')) { const { outside } = s.shopDoors().find((d) => d.id === id); s.putHerAt(outside.x, outside.z); if (!s.enter(id)) return id; await window.pictures(3); } else await window.knock(id); s.leave(); await new Promise((r) => setTimeout(r, 380)); await window.pictures(2); const { geometries, textures } = s.drawCost(); took.push([geometries - s.khoni().yards.sent, textures]); kept.push(s.roomsStanding()); }
    const back = await window.knock(ids[0]); return { ids, took, last: kept.at(-1), most: Math.max(...kept.map((k) => k.length)), back: back.in, bodies: s.khoniPeople().bodies };
  });
  expect(r.most).toBe(4); expect(r.last).toEqual(r.ids.slice(-4)); expect(r.back).toBe(r.ids[0]);
  const [g, t] = [0, 1].map((k) => Math.max(...r.took.slice(7).map((q) => q[k])) - Math.max(...r.took.slice(3, 7).map((q) => q[k]))); expect(g, JSON.stringify(r.took)).toBeLessThan(45); // and a room is thirty and more, eight of them expect(t, JSON.stringify(r.took)).toBeLessThan(8); expect(page.broke).toEqual([]);
});
