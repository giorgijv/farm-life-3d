import { test, expect } from '@playwright/test';

/* Farm City's two that are not shops (offices.js): the City Hall and the Police Station.
   That one gets up to both doors and in at them, what there is in there, and what comes of
   what they have over the counter; and the roof. How a counter works, and what the simple
   things do, is in counter.spec.js. */

test.describe.configure({ timeout: 420_000 }); // a room is drawn at every step of it
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const bed = (crop) => ({ crop, plantedAt: crop ? 1 : null, spoilsAt: null, rotten: false });
const makeSave = (more = {}) => ({
  coins: 900, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => bed(null)), hurricanesSeen: 0,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** On High Street, on a dry day, with nobody else about, at an hour that stands still until it is told to be another. */
async function inFarmCity(page, { hour = 12, level = 'simple', dots = 0.4, ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave({ hour, ...save })]);
  await page.addInitScript((d) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => d }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, dots);
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async ([h, coins]) => {
    const b = window.Farm3DBridge; const st = b.getState(); window.st = st; window.itIs = h;
    Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    window.told = []; const show = window.showToast; window.showToast = (m) => { window.told.push(m); show(m); };
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    // And nothing is paid but for what one does in here.
    await b.counter.ready(); st.unlockedAchievements = ACHIEVEMENTS.map((a) => a.id); st.subsidiesPaid = 1e6; st.coins = coins;
    const s = window.Farm3DScene; await s.solidsReady(); s.weather({ cover: 0, rain: 0, wet: 0, grey: 0, mist: 0 });
    s.board(); s.travel('country'); s.alight(); await s.citizens(); s.citizensOut(true); await s.officesReady();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.doorOf = (id) => s.shopDoors().find((q) => q.id === id);
    window.into = async (id) => { if (s.interior() || s.aloft()) s.leave(); const { outside } = window.doorOf(id); s.putFarmerAt(outside.x, outside.z); if (!s.enter(id)) throw new Error(`${id} is shut`); await window.pictures(3); return s.interior().id; };
    window.panel = () => {
      const c = document.getElementById('counter'); if (!c || c.hidden) return null; const seen = (q) => { const e = c.querySelector(q); return e && !e.hidden ? e.textContent : null; };
      return { name: c.querySelector('h2').textContent, says: seen('.counter-says'), read: c.querySelector('.counter-card').hidden ? null : [...c.querySelectorAll('.counter-card p')].map((p) => p.textContent), lines: c.querySelector('.counter-list').hidden ? [] : [...c.querySelectorAll('.counter-line')].map((l) => l.dataset.id) };
    };
    /* Up to something with a touch on it, and what is then to be read. */
    window.upTo = async (is, id) => {
      if (s.interior()) { const { door } = s.interior(); s.putFarmerAt(door.inside.x, door.inside.z, Math.PI); } await window.pictures(2); const t = s.touchable().find((q) => q.is === is && (!id || q.id === id));
      if (!t?.ahead) return null; s.touchAt(t.x, t.y); for (let i = 0; i < 160 && document.getElementById('counter')?.hidden !== false; i += 1) { s.walkOn(0.1); await window.pictures(1); } return window.panel();
    };
    const { COUNTERS } = await import('./counters.js'); window.lines = (shop) => COUNTERS[shop].has(b.counter.now());
    window.buy = (shop, line) => { const it = window.lines(shop).find((l) => l.id === line); return b.counter.buy(it.price, it.does); };
    /* Until six the next morning, and what is said then. */
    window.nextDay = async (n = 1) => { st.day += n; window.itIs = 5.5; await window.pictures(2); window.told.length = 0; window.itIs = 6.2; for (let k = 0; k < 80 && st.kept.seen !== st.day; k += 1) await new Promise((r) => setTimeout(r, 50)); return window.told.join(' | '); };
  }, [hour, save.coins ?? 900]);
}
const list = (page) => page.locator('#counter');
const into = (page, id) => page.evaluate((k) => window.into(k), id);
const upTo = (page, is, id) => page.evaluate(([a, b]) => window.upTo(a, b), [is, id]);

test('both have a door that is to be seen, and a way up to it for whoever is on foot; and what is beside it is in the way', async ({ page }) => {
  await inFarmCity(page);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const c = await s.civic(); const o = {};
    for (const [id, up] of [['hall', 0.54], ['police', 0.46]]) {
      const d = window.doorOf(id); s.putFarmerAt(d.x + d.out.x * (id === 'hall' ? 5 : 4) + (id === 'hall' ? 0.6 : 0), d.z + d.out.z * (id === 'hall' ? 5 : 4), Math.PI); const highs = [s.house().up];
      const ok = s.goTo(d.outside.x, d.outside.z); for (let i = 0; i < 60 && s.going().on; i += 1) { s.walkOn(0.1); highs.push(s.house().up); } await window.pictures(3);
      const at = s.farmerAt(); o[id] = { ok, far: Math.hypot(at.x - d.outside.x, at.z - d.outside.z), highs, up, asks: document.getElementById('actionPrompt').textContent }; s.putFarmerAt(d.x + d.out.x * 0.4, d.z + d.out.z * 0.4); highs.push(s.house().up);
    }
    const { hall, police } = c; const side = (r2, along, out) => s.blocked(r2.x + r2.faceZ * along + r2.faceX * out, r2.z - r2.faceX * along + r2.faceZ * out); const front = hall.deep / 2;
    // The pillars, the balustrade at either end of the porch, and the rails at the police's.
    o.stops = [side(hall, hall.half - 0.1, front + 0.8), side(hall, -hall.half + 0.1, front + 0.8), side(police, police.along + 1.02, police.deep / 2 + 0.6), side(police, police.along - 1.02, police.deep / 2 + 0.6)];
    let pillars = 0; let was = false; for (let a = -hall.half; a <= hall.half; a += 0.05) { const on = side(hall, a, front + 1.5); if (on && !was) pillars += 1; was = on; } o.pillars = pillars - 2; o.columns = hall.columns;
    /* What one sees of the door is before the wall and not behind it. */
    const THREE = await import('three'); const { buildCivic } = await import('./civic.js'); const built = buildCivic({ hall: { x: 0, z: 0, yaw: 0 }, police: { x: 60, z: 0, yaw: 0 }, plaza: { minX: -5.6, maxX: 5.6, minZ: 34, maxZ: 41, fountain: { x: 0, z: 37 }, flagpole: { x: -4.6, z: 35 }, beds: [[4.5, 35]] } }).object; built.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(); const face = (x, y) => { ray.set(new THREE.Vector3(x, y, 20), new THREE.Vector3(0, 0, -1)); return ray.intersectObject(built, true).find((h) => h.point.z < hall.deep / 2 + 0.3)?.point.z ?? null; };
    o.door = [face(0.45, 1.9), face(-0.45, 1.9)]; o.wall = face(1.6, 1.9); o.notice = face(-3.6, 1.95); return o;
  });
  for (const id of ['hall', 'police']) {
    expect(r[id].ok, id).toBe(true); expect(r[id].far, id).toBeLessThan(0.35); expect(r[id].highs[0], id).toBeLessThan(0.05); expect(Math.abs(r[id].highs.at(-1) - r[id].up), id).toBeLessThan(0.025);
    r[id].highs.slice(1).forEach((h, i) => { expect(h - r[id].highs[i], `${id}, step ${i}`).toBeGreaterThan(-0.001); expect(h - r[id].highs[i], `${id}, step ${i}`).toBeLessThan(0.36); });
  }
  expect(r.hall.asks).toContain('Go into the City Hall'); expect(r.police.asks).toContain('Go into the Police Station'); expect(r.stops).toEqual([true, true, true, true]); expect(r.pillars).toBe(r.columns);
  for (const z of [...r.door, r.notice]) expect(z - r.wall).toBeGreaterThan(0.015); expect(page.broke).toEqual([]);
});

test('in both of them whatever there is to be looked at is gone up to with a touch, and so is the counter', async ({ page }) => {
  await inFarmCity(page);
  for (const [id, name, looks, lines] of [['hall', 'City Hall', ['clock', 'mayors', 'model'], ['insure', 'form', 'bench', 'roof']], ['police', 'Police Station', ['board', 'cell', 'cup'], ['patrol', 'coat', 'major', 'coffee']]]) {
    expect(await into(page, id)).toBe(id); const n = await page.evaluate(() => window.Farm3DScene.interior()); expect(n.triangles, id).toBeGreaterThan(5000); expect(n.triangles, id).toBeLessThan(20_000);
    expect(await page.evaluate(() => window.Farm3DScene.touchable().filter((t) => t.is === 'look').map((t) => t.id).sort()), id).toEqual(looks);
    for (const look of looks) { const got = await upTo(page, 'look', look); expect(got, `${id} ${look}`).toMatchObject({ says: null, lines: [] }); expect(got.read.join('').length, `${id} ${look}`).toBeGreaterThan(80); }
    const over = await upTo(page, 'counter'); expect(over.lines, id).toEqual(lines); expect(over.says, id).toMatch(id === 'hall' ? /^Venera: “/ : /^Tristan: “/); expect(over.name).toBe(name);
  }
  expect(page.broke).toEqual([]);
});

test('the clock goes in there as a clock of that length has to; and the City Hall keeps hours, but the police do not', async ({ page }) => {
  await inFarmCity(page); await into(page, 'hall');
  const swings = await page.evaluate(async () => { const out = []; for (let i = 0; i < 40; i += 1) { await window.pictures(1); out.push(window.Farm3DScene.interiorLights().moved); } return out; });
  for (const { pendulum, period } of swings) { expect(Math.abs(pendulum)).toBeLessThan(0.0851); expect(period).toBeCloseTo(2 * Math.PI * Math.sqrt(1.5 / 9.81), 6); } expect(new Set(swings.map((q) => q.pendulum.toFixed(5))).size).toBeGreaterThan(5);
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const o = { said: [] }; s.leave(); const go = async (id, h) => { window.itIs = h; const { outside } = window.doorOf(id); s.putFarmerAt(outside.x, outside.z); const t = document.getElementById('toast'); t.textContent = ''; const went = s.enter(id); if (!went) o.said.push(t.textContent); if (went) { await window.pictures(2); s.leave(); } return went; };
    for (const h of [7.9, 8, 17.9, 18.1, 3]) o[h] = [await go('hall', h), await go('police', h)]; return o;
  });
  expect(r).toMatchObject({ 7.9: [false, true], 8: [true, true], 17.9: [true, true], 18.1: [false, true], 3: [false, true] }); expect(r.said[0]).toBe('🔒 Shut. The City Hall opens at 08:00.'); expect(page.broke).toEqual([]);
});

test('up to the clock and out on the roof: there is a rail all round, a table that says what one sees, and a door to come down by', async ({ page }) => {
  await inFarmCity(page); await into(page, 'hall'); await upTo(page, 'counter'); await list(page).locator('.counter-line[data-id="roof"]').tap();
  // There is time to read what she says to it first.
  await expect(list(page).locator('.counter-says')).toContainText('unhooks the rope'); await page.waitForFunction(() => window.Farm3DScene.aloft(), null, { timeout: 30_000 }); await expect(list(page)).toBeHidden();
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; await window.pictures(3); const c = await s.civic(); const up = s.aloft(); const o = { coins: window.st.coins, high: up.high, in: s.interior(), edges: [] };
    // As far as one gets to every side, and never over it nor through the tower.
    for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { s.putFarmerAt(up.from.x, up.from.z); await window.pictures(1); s.pushOn(x / Math.hypot(x, z), z / Math.hypot(x, z), 6, 0.05); const p = s.farmerAt(); o.edges.push([p.x - c.hall.x, p.z - c.hall.z, s.house().up]); if (!s.aloft()) return { ...o, down: [x, z] }; }
    o.half = [c.hall.half, c.hall.deep / 2]; s.putFarmerAt(up.from.x, up.from.z); return o;
  });
  expect(r.coins).toBe(896); expect(r.in).toBe(null); expect(r.high).toBeGreaterThan(7); for (const [x, z, y] of r.edges) { expect(Math.abs(x)).toBeLessThan(r.half[0]); expect(Math.abs(z)).toBeLessThan(r.half[1]); expect(y).toBe(r.high); }
  expect(Math.max(...r.edges.map((e) => Math.abs(e[0])))).toBeGreaterThan(r.half[0] - 0.6);
  // A finger on the floor of it is a way across it, and one on the table is a way up to that.
  const over = await page.evaluate(async () => { const s = window.Farm3DScene; const up = s.aloft(); const [x, z] = [up.from.x + 3, up.from.z - 1]; const p = s.onScreen(x, up.high, z); const went = p.ahead && s.touchAt(p.x, p.y); s.walkOn(4); await window.pictures(2); const q = s.farmerAt(); return { went, off: Math.hypot(q.x - x, q.z - z), up: s.house().up === up.high }; });
  expect(over).toMatchObject({ went: true, up: true }); expect(over.off).toBeLessThan(0.6);
  const table = await upTo(page, 'look', 'plate'); expect(table).toMatchObject({ name: 'What one is looking at', lines: [] }); expect(table.read.join('')).toContain('SOUTH');
  // Down by the door that one came out of, and there one is before the City Hall.
  await page.evaluate(async () => { const s = window.Farm3DScene; const { door } = s.aloft(); s.putFarmerAt(door.x + 0.5, door.z + 0.9); await window.pictures(3); }); const prompt = page.locator('#actionPrompt'); await expect(prompt).toContainText('Down again');
  // To be touched, or simply walked in at; but along the wall one goes past it.
  const at = (x, z) => page.evaluate(async ([a, b]) => { const s = window.Farm3DScene; const { door } = s.aloft(); s.putFarmerAt(door.x + 0.9, door.z + 0.7); await window.pictures(2); const k = s.cameraYaw(); s.pushOn(a * Math.cos(k) - b * Math.sin(k), a * Math.sin(k) + b * Math.cos(k), 1.8, 0.05); return s.farmerAt().x - door?.x; }, [x, z]);
  expect(await at(-0.75, -0.66)).toBeLessThan(-0.4); expect(await page.evaluate(() => !!window.Farm3DScene.aloft())).toBe(true); await page.evaluate(async () => { const s = window.Farm3DScene; const { door } = s.aloft(); s.putFarmerAt(door.x, door.z + 1.2); await window.pictures(2); }); await prompt.tap();
  await expect.poll(() => page.evaluate(() => { const s = window.Farm3DScene; const { outside } = window.doorOf('hall'); const p = s.farmerAt(); return !s.aloft() && Math.hypot(p.x - outside.x, p.z - outside.z) < 0.6 && Math.abs(s.house().up - 0.54) < 0.02; })).toBe(true); expect(page.broke).toEqual([]);
});

test('up there the camera goes round the tower with her, and the evening lies on the floor without an edge in it', async ({ page }) => {
  // On a machine without a graphics card this is the first thing that is left out of a picture: here it is not.
  let held = false; await page.route('**/picture.js', async (route) => { const got = await route.fetch(); const text = await got.text(); held = text.includes('behind = gap > 43 ?'); await route.fulfill({ response: got, body: text.replace('behind = gap > 43 ?', 'behind = gap > 1e9 ?') }); });
  await inFarmCity(page, { level: 'medium' }); expect(held).toBe(true); await into(page, 'hall');
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.goAloft(); await window.pictures(3); const up = s.aloft(); const tower = up.solids.boxes.find((b) => b.maxX - b.minX < 4 && b.minX < up.door.x && b.maxX > up.door.x); const o = { hidden: [], rows: null };
    const behind = () => { const [p, c] = [s.farmerAt(), s.cameraAt()]; for (let t = 0; t <= 1; t += 0.02) { const [x, z] = [p.x + (c.x - p.x) * t, p.z + (c.z - p.z) * t]; if (x > tower.minX && x < tower.maxX && z > tower.minZ && z < tower.maxZ) return true; } return false; };
    for (const [dx, dz] of [[3.6, -0.4], [6.6, -3], [3.6, -5.8], [0.4, -3]]) { s.putFarmerAt(up.from.x + dx, up.from.z + dz); await window.pictures(1); let n = 0; for (let k = 0; k < 90; k += 1) { await window.pictures(1); if (!behind()) { n += 1; if (n > 5) break; } } if (n <= 5) o.hidden.push([dx, dz]); }
    // In the evening the whole of the floor is in the shade of the rail.
    s.leave(); await window.into('hall'); s.goAloft(); window.itIs = 19.9; await window.pictures(6); s.drawCost(); const img = new Image(); img.src = document.getElementById('farmCanvas').toDataURL(); await img.decode(); const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const [x, w] = [Math.round(img.width * 0.62), Math.round(img.width * 0.3)]; o.rows = []; for (let y = Math.round(img.height * 0.68); y < img.height * 0.97; y += 1) { const { data } = g.getImageData(x, y, w, 1); let sum = 0; for (let k = 0; k < data.length; k += 4) sum += data[k]; o.rows.push(sum / w); } return o;
  });
  expect(r.hidden).toEqual([]); const steps = r.rows.slice(8).map((v, i) => Math.abs(v - r.rows[i])); expect(r.rows.length).toBeGreaterThan(60); expect(Math.max(...r.rows)).toBeGreaterThan(8); expect(Math.max(...steps)).toBeLessThan(5); expect(page.broke).toEqual([]);
});

test('what the storm flattens is paid for to the last coin, if it was in the book; but not once it has been on the radio', async ({ page }) => {
  const plots = ['wheat', 'corn', 'tomato', 'aubergine', 'wheat'].map(bed); await inFarmCity(page, { plots: [...plots, ...Array.from({ length: 11 }, () => bed(null))], day: 10 });
  const r = await page.evaluate(async () => {
    const { st } = window; const o = { costs: window.lines('hall').find((l) => l.id === 'insure').price, worth: ['wheat', 'corn', 'tomato', 'aubergine', 'wheat'].reduce((n, k) => n + CROPS[k].seedCost, 0) }; o.first = window.buy('hall', 'insure').done; o.twice = window.buy('hall', 'insure').says; const { coins } = st;
    window.resolveHurricane(); o.flat = st.plots.filter((p) => p.crop).length; o.claim = st.kept.claim; o.said = await window.nextDay(); o.paid = st.coins - coins; o.left = [st.kept.claim, st.kept.insured];
    // It was for the one.
    st.plots[0] = { crop: 'corn', plantedAt: 1, spoilsAt: null, rotten: false }; window.resolveHurricane(); await window.nextDay(); o.more = st.coins - coins - o.paid;
    st.hurricanesSeen = 0; st.day = 11; o.eleventh = window.Farm3DBridge.counter.whyNot({ insure: 1 }); st.day = 12; o.twelfth = window.Farm3DBridge.counter.whyNot({ insure: 1 }); return o;
  });
  expect(r).toMatchObject({ costs: 16, first: true, twice: expect.stringContaining('in the book already'), flat: 0, claim: r.worth, paid: r.worth, left: [undefined, undefined], more: 0, eleventh: '', twelfth: 'It has been on the radio. We also have a radio.' }); expect(r.said).toContain(`From the City Hall: ${r.worth}💰`); expect(page.broke).toEqual([]);
});

test('a form is answered on the third morning, now with money and now with regret; and only one at a time', async ({ page }) => {
  await inFarmCity(page);
  const r = await page.evaluate(async () => {
    const { st } = window; const o = []; st.kept.seen = st.day;
    for (let i = 0; i < 4; i += 1) { const was = [st.coins, st.seedBag.carrot ?? 0]; const { done } = window.buy('hall', 'form'); const again = window.buy('hall', 'form').done; const days = [await window.nextDay(), await window.nextDay(), await window.nextDay()].map((t) => /fund/.test(t)); o.push([done, again, days, st.coins - was[0], (st.seedBag.carrot ?? 0) - was[1]]); } return { o, forms: st.kept.forms };
  });
  const after = [false, false, true]; expect(r.o).toEqual([[true, false, after, 50, 0], [true, false, after, -10, 6], [true, false, after, 80, 0], [true, false, after, 50, 0]]); expect(r.forms).toBe(4); expect(page.broke).toEqual([]);
});

test('the bench on the square says whose it is, and from then on everything is worth a twentieth more', async ({ page }) => {
  await inFarmCity(page, { kept: { name: 'Seven Oaks' } });
  const r = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { st } = window; const worth = () => Object.fromEntries(['wheat', 'corn', 'tomato', 'aubergine', 'wool'].map((k) => [k, goodPrice(k)])); const plate = async () => { await window.pictures(3); return (await s.civic()).plaza.plate; }; const o = { before: worth(), none: await plate() };
    o.done = window.buy('hall', 'bench').done; o.twice = window.buy('hall', 'bench').done; o.after = worth(); o.plate = await plate(); o.coins = st.coins; delete st.kept.name; o.nameless = await plate(); window.saveState(); return o;
  });
  expect(r).toMatchObject({ none: '', done: true, twice: false, plate: 'Seven Oaks', nameless: 'From a farmer', coins: 450 }); for (const [k, v] of Object.entries(r.before)) expect(r.after[k], k).toBe(Math.round(v * 1.05)); expect(r.after.aubergine).toBe(21); expect(r.after.wheat).toBe(3); // as she says
  expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).kept.bench, SAVE_KEY)).toBe(10); expect(page.broke).toEqual([]);
});

test('three nights no wolf stays for the police car, and for a week no crow for one of straw in a uniform, which stands by the beds', async ({ page }) => {
  await inFarmCity(page, { chickens: [1, 2, 3].map((id) => ({ id, state: 'hungry', feedAt: null })), plots: ['wheat', 'corn', 'tomato', 'carrot', ...Array(12).fill(null)].map(bed) }); const got = []; page.on('request', (r) => { if (/scarecrow\.js/.test(r.url())) got.push(r.url()); });
  const r = await page.evaluate(async () => {
    const { st } = window; const { day } = st; window.updateRaids = () => {}; const o = { patrol: [window.buy('police', 'patrol').done, window.buy('police', 'patrol').done], coat: [window.buy('police', 'coat').done, window.buy('police', 'coat').done] };
    o.wolves = [0, 1, 2, 3].map((n) => { st.day = day + n; window.resolveWolfRaid(); return st.chickens.length; }); o.wolf = window.told.filter((t) => t.startsWith('🚓')).length;
    o.crows = [0, 3, 6, 7].map((n) => { st.day = day + n; window.resolvePestRaid(); return st.plots.filter((p) => p.crop).length; }); o.crow = window.told.filter((t) => t.startsWith('👮')).length; st.day = day; return o;
  });
  expect(r).toEqual({ patrol: [true, false], coat: [true, false], wolves: [3, 3, 3, 2], wolf: 3, crows: [4, 4, 4, 3], crow: 3 }); expect(got).toEqual([]);
  // It is at home that there is something to be seen of it, and on the eighth day there is not.
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); }); await expect.poll(() => page.evaluate(() => window.Farm3DScene.nino7Coat()?.there ?? null), { timeout: 60_000 }).toBe(true); expect(got).toHaveLength(1);
  const at = await page.evaluate(() => { const s = window.Farm3DScene; const c = s.nino7Coat(); const far = Array.from({ length: 16 }, (_, i) => s.plotAt(i)).map((p) => { const [x, z] = s.nino7At(-9.8 + p.x, -11 + p.z); return Math.hypot(x - c.x, z - c.z); }); return { near: Math.min(...far), road: s.khoniOnRoad(c.x, c.z), in: s.khoniHit(c.x, c.z, 0.05)?.id ?? null }; }); expect(at.near).toBeLessThan(2); expect(at.near).toBeGreaterThan(0.8); expect(at).toMatchObject({ road: false, in: null });
  await page.evaluate(() => { window.st.day += 7; }); await expect.poll(() => page.evaluate(() => window.Farm3DScene.nino7Coat().there)).toBe(false); expect(page.broke).toEqual([]);
});

test('Major comes home with one, once; he has eaten, and is hungry again when any dog would be, and so is the one from the barracks', async ({ page }) => {
  // One of those that were given before, whose supper was written down in thousandths of a second: it would have lasted him fifty thousand years.
  await inFarmCity(page, { dogs: [{ id: 7, state: 'producing', feedAt: Date.now() }] });
  const r = await page.evaluate(async () => {
    const { st } = window; const now = () => Date.now() / 1000; const o = { old: st.dogs[0].feedAt - now(), before: window.lines('police').map((l) => l.id) }; st.pasture = false; o.nowhere = window.buy('police', 'major').says; st.pasture = true; const { coins } = st;
    o.done = window.buy('police', 'major').done; o.costs = coins - st.coins; o.after = window.lines('police').map((l) => l.id); o.dogs = st.dogs.length; o.fed = now() - st.dogs[1].feedAt; o.on = st.dogs.map((d) => d.state);
    const { neighbours } = window.Farm3DBridge; st.tales.merab = { part: 0, on: 8, at: {}, want: null, away: null }; neighbours.told('merab', 'wolf', 'dog', 'merab', { part: 1, give: { dog: 1 } }); o.third = now() - st.dogs[2].feedAt;
    const shift = animalProduceTime(ANIMALS.dog, st.dogs[1]); for (const d of st.dogs) d.feedAt -= shift + 5; for (let k = 0; k < 100 && st.dogs.some((d) => d.state === 'producing'); k += 1) await new Promise((q) => setTimeout(q, 50)); o.later = st.dogs.map((d) => d.state); return o;
  });
  expect(r.old).toBeLessThan(1); expect(r.before).toContain('major'); expect(r.nowhere).toContain('where he would be sleeping'); expect(r).toMatchObject({ done: true, costs: 90, dogs: 2, on: ['producing', 'producing'], later: ['hungry', 'hungry', 'hungry'] }); expect(r.after).not.toContain('major');
  for (const s of [r.fed, r.third]) { expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThan(30); } expect(page.broke).toEqual([]);
});

for (const [name, width, height] of [['a big phone', 393, 852], ['a small one', 320, 568], ['held sideways', 740, 360]]) test(`on ${name} she is in the picture before everything there is in there, and beside what there is to read`, async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage(); await inFarmCity(page);
  const free = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = []; const host = document.getElementById('farmScene').getBoundingClientRect();
    for (const id of ['hall', 'police']) {
      await window.into(id);
      for (const t of s.touchable().filter((q) => ['look', 'counter'].includes(q.is))) {
        if (!await window.upTo(t.is, t.id)) { out.push(`${id} ${t.id}: not got to`); continue; }
        await window.pictures(30); const b = document.getElementById('counter').getBoundingClientRect(); const [foot, head] = [s.herOnScreen(0.05), s.herOnScreen(1.7)].map((p) => ({ x: host.left + p.x, y: host.top + p.y }));
        const [right, bottom] = b.width > innerWidth * 0.8 ? [innerWidth, b.top] : [b.left, innerHeight]; if (head.x < 6 || head.x > right - 6 || head.y < 0 || foot.y > bottom + 2) out.push(`${id} ${t.id ?? 'counter'}: ${[head.x, head.y, foot.y].map(Math.round)} of ${[right, bottom].map(Math.round)}`);
        document.querySelector('.counter-shut').click();
      }
    }
    return out;
  }); expect(free).toEqual([]); expect(page.broke).toEqual([]);
});
