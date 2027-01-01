import { test, expect } from '@playwright/test';

/* The shops along the main road of Khoni, from inside (khonirooms.js): in at the door
   and out of it, up to whoever is behind the counter, and who else is there. What they
   sell is in counter.spec.js, and what the neighbours say to it in tales.spec.js. */

test.describe.configure({ timeout: 420_000 }); // a room is drawn at every step of it, and GitHub's slowest machine takes a minute and a half
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const EATS = { 'k-bread': 'Murtaz', 'k-khachapuri': 'Tsiuri', 'k-cafe': 'Nutsa', 'k-sweets': 'Marekhi', 'k-meat': 'Avto', 'k-wine': 'Badri', 'k-shop': 'Nunu' };
const DONE = { 'k-pharmacy': 'Ketevan', 'k-salon': 'Makvala', 'k-shoes': 'Vakhtang', 'k-flowers': 'Darejan', 'k-books': 'Omar', 'k-post': 'Lamzira', 'k-bank': 'Jemal' };
const TOWN = { 'k-church': 'Elene', 'k-museum': 'Eteri', 'k-theatre': 'Irma', 'k-townhall': 'Guranda', 'k-station': 'Nodar', 'k-guesthouse': 'Tamriko' };
const ALL = { 'k-school1': 'Lia', 'k-school2': 'Tamaz', 'k-hospital': 'Dr. Natela', 'k-police': 'Tengiz', 'k-petrol': 'Jumber' };
const HOME = { 'k-merab': 'Nestan', 'k-zhuzhuna': 'Zhuzhuna', 'k-gela': 'Gela', 'k-shalva': 'Zurab' };
/* The two halves of the main road by themselves, and what belongs to the town or is for
   whoever comes to it (khonitown.js, khoniway.js and khonipublic.js; more of that is in townrooms.spec.js
   and passing.spec.js); and the neighbours at home, who have athome.spec.js besides: each goes through every one of its rooms. */
const HALVES = [['where one eats', EATS], ['where one has something done', DONE], ['what is the town’s own', TOWN], ['what belongs to everybody', ALL], ['at the neighbours’', HOME]];
const makeSave = (more = {}) => ({
  coins: 900, day: 10, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'rich', 'tycoon'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
/** On the main road, at an hour that stands still until it is told to be another. */
async function inKhoni(page, { hour = 12, level = 'simple', dots = 0.4, rooms = true, ...save } = {}) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message)); page.on('console', (m) => { if (m.type() === 'warning' && /farm:/.test(m.text())) page.broke.push(m.text()); });
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave({ hour, ...save })]);
  await page.addInitScript((d) => { Object.defineProperty(window, 'devicePixelRatio', { get: () => d }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, dots);
  await page.goto(`/?graphics=${level}`);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async ([h, all]) => {
    const st = window.Farm3DBridge.getState(); window.itIs = h; Object.defineProperty(st, 'hour', { get: () => window.itIs, set() {}, enumerable: true, configurable: true });
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); s.khoniFolkOut(true); if (all) await s.roomsReady();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    /* In front of one of the doors, so far out from it, and turned to it. */
    window.before = (id, out = 0.9) => { const d = s.shopDoors().find((q) => q.id === id); return s.putHerAt(d.x + d.out.x * out, d.z + d.out.z * out, Math.atan2(-d.out.x, -d.out.z)) && d; };
  }, [hour, rooms]);
}

for (const [half, SHOPS] of HALVES) test(`${half}: gone in at with a touch on the door, and out of again into the same street`, async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const out = [];
    for (const id of ids) {
      const o = { id, seen: false }; let d = null;
      // Whoever goes by in front of the door has the touch, and so it is tried again when they have.
      for (let go = 0; go < 6 && !s.interior(); go += 1) {
        if (go) s.khoniPeopleRun(6); d = window.before(id, 3); s.khoniStandBehind(d.x + d.out.x * 3, d.z + d.out.z * 3, Math.atan2(-d.out.x, -d.out.z)); await window.pictures(3);
        const t = s.touchable().find((k) => k.is === 'enter' && k.id === id); o.seen = !!t?.ahead && t.seen; if (t) s.touchAt(t.x, t.y);
        for (let k = 0; k < 50 && !s.interior(); k += 1) { s.walkOn(0.1); await window.pictures(1); }
      }
      o.in = s.interior()?.id ?? null; o.name = s.interior()?.name; await window.pictures(3); o.leave = document.getElementById('actionPrompt').textContent;
      // The door again, from the inside; and what is out there is where it was.
      const l = s.touchable().find((k) => k.is === 'leave'); if (l) s.touchAt(l.x, l.y);
      for (let k = 0; k < 80 && s.interior(); k += 1) { s.walkOn(0.1); await window.pictures(1); }
      const at = s.farmerAt(); o.out = !s.interior(); o.off = Math.hypot(at.x - d.outside.x, at.z - d.outside.z); o.faces = Math.cos(at.facing - Math.atan2(d.out.x, d.out.z)); o.free = s.khoniHit(at.x, at.z, 0.2, s.house().up > 1) === null; out.push(o);
    }
    return out;
  }, Object.keys(SHOPS));
  for (const o of got) { expect({ ...o, off: 0, faces: 0 }).toEqual({ id: o.id, seen: true, in: o.id, name: expect.stringMatching(/^[A-Z]/), leave: '🚪 Back out to the street', out: true, off: 0, faces: 0, free: true }); expect(o.off, o.id).toBeLessThan(0.9); expect(o.faces, o.id).toBeGreaterThan(0.6); }
  expect(page.broke).toEqual([]);
});

for (const [half, SHOPS] of HALVES) test(`${half}: pushed on into the door she is in, and pushed on out of it she is out, and does not go straight back`, async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const out = [];
    for (const id of ids) {
      await new Promise((r) => setTimeout(r, 650)); const square = () => { const d = window.before(id); s.khoniStandBehind(d.x + d.out.x * 0.9, d.z + d.out.z * 0.9, Math.atan2(-d.out.x, -d.out.z)); return d; };
      square(); await window.pictures(2); const d = square(); const o = { id };
      // By her steps, and from square in front of it: in so many pictures of a slow machine the camera had swung round a little, she went in askew, and came straight back half a metre beside the door.
      for (let k = 0; k < 40 && !s.interior(); k += 1) s.pushOn(0, -1, 0.1); s.pushOn(0, -1, 1.2); o.in = s.interior()?.id ?? null; o.straight = Math.cos(s.farmerAt().facing - Math.PI) > 0.95; // on into the room, whichever way the street runs that it is in
      await new Promise((r) => setTimeout(r, 450)); // not twice through it in one push
      for (let k = 0; k < 60 && s.interior(); k += 1) s.pushOn(0, 1, 0.1); o.out = !s.interior();
      const { x, z } = s.farmerAt(); s.pushOn(0, 1, 1); await window.pictures(2); const b = s.farmerAt(); o.on = !s.interior() && ((b.x - x) * d.out.x + (b.z - z) * d.out.z) / Math.hypot(b.x - x, b.z - z) > 0.8; out.push(o); // straight on, and not along the wall
      if (s.interior()) s.leave(); // so that it is the one she is stuck in that is named, and not the next
    }
    return out;
  }, Object.keys(SHOPS));
  expect(got).toEqual(Object.keys(SHOPS).map((id) => ({ id, in: id, straight: true, out: true, on: true })));
});

/* Half a metre further along than the door, with the wall or a coat stand in front of her: in, and
   out again. From further than that it is the shop's window she is at, and there she stays. */
const NARROW = ['k-museum', 'k-theatre', 'k-merab', 'k-shalva']; // up steps no wider than they need to be, with a rail or a pillar to either side
for (const [half, SHOPS] of HALVES) test(`${half}: a little beside the door and pressed on towards it, she goes the last bit by herself`, async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const out = { tried: 0, wrong: [], ins: {}, outs: {} }; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const push = (x, z, seconds) => { const yaw = s.cameraYaw(); const [c, n] = [Math.cos(yaw), Math.sin(yaw)]; s.pushOn(x * c - z * n, x * n + z * c, seconds); };
    for (const id of ids) {
      const d = s.shopDoors().find((q) => q.id === id); out.ins[id] = 0; out.outs[id] = 0;
      // How far from the door's post, and by how much the stick is turned away from it.
      for (const [by, turn, want, off = 1.1] of [[0.9, 0, false], [-0.9, 0, false], [0.1, 0.45, false, 0.6], [-0.1, -0.45, false, 0.6], [0.35, 0, true], [-0.35, 0, true]]) {
        const a = Math.sign(by) * (d.half + Math.abs(by)); const [x, z] = [d.x + d.out.x * off + d.out.z * a, d.z + d.out.z * off - d.out.x * a]; const [ix, iz] = [-d.out.x, -d.out.z]; const yaw = Math.atan2(ix, iz);
        if (s.khoniHit(x, z, 0.3) || !s.putHerAt(x, z, yaw)) continue; // a tub of flowers, or whatever it is
        const [c, n] = [Math.cos(turn), Math.sin(turn)]; push(ix * c - iz * n, ix * n + iz * c, want ? 2.5 : 1.2); out.tried += 1;
        if ((s.interior()?.id === id) !== want) out.wrong.push(['in', id, by, turn, s.interior()?.id ?? null]);
        if (!s.interior()) continue;
        out.ins[id] += 1; await wait(450); const { door } = s.interior(); const b = Math.sign(by) * ((door.x1 - door.x0) / 2 + 0.35);
        s.putFarmerAt(door.inside.x - door.out.x * 0.5 + door.out.z * b, door.inside.z - door.out.z * 0.5 - door.out.x * b, Math.atan2(door.out.x, door.out.z));
        // Not from in the middle of a chair: that has her out of it at once, and somewhere else.
        const p = s.farmerAt(); push(door.out.x, door.out.z, 0.1); const q = s.farmerAt(); const clear = Math.hypot(q.x - p.x, q.z - p.z) < 0.25 && Math.abs((q.x - p.x) * door.out.z - (q.z - p.z) * door.out.x) < 0.03;
        if (clear) { push(door.out.x, door.out.z, 2.5); out.tried += 1; if (s.interior()) out.wrong.push(['out', id, by]); else out.outs[id] += 1; }
        if (s.interior()) s.leave(); await wait(650);
      }
    }
    return out;
  }, Object.keys(SHOPS));
  expect(got.wrong).toEqual([]); expect(Object.keys(got.ins).filter((id) => !got.ins[id])).toEqual(Object.keys(SHOPS).filter((id) => NARROW.includes(id)));
  expect(Object.values(got.outs).filter((n) => n).length).toBeGreaterThanOrEqual(Object.keys(SHOPS).filter((id) => !NARROW.includes(id)).length * 0.7);
});

test('and with the stick held all the way, picture after picture, she is in and stays in', async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = [];
    for (const [id, by] of [['k-bread', 0.45], ['k-cafe', -0.45], ['k-bank', 0.45]]) {
      const d = s.shopDoors().find((q) => q.id === id); const a = Math.sign(by) * (d.half + Math.abs(by)); const [x, z] = [d.x + d.out.x * 1.1 + d.out.z * a, d.z + d.out.z * 1.1 - d.out.x * a]; const yaw = Math.atan2(-d.out.x, -d.out.z);
      s.putHerAt(x, z, yaw); s.khoniStandBehind(x, z, yaw); s.drive(0, -1); const until = performance.now() + 30_000; while (!s.interior() && performance.now() < until) await window.pictures(1);
      const o = [id, s.interior()?.id ?? null]; await new Promise((r) => setTimeout(r, 1200)); o.push(s.interior()?.id ?? null); s.drive(0, 0); await window.pictures(1); if (s.interior()) s.leave(); await new Promise((r) => setTimeout(r, 650)); out.push(o);
    }
    return out;
  });
  expect(got).toEqual(['k-bread', 'k-cafe', 'k-bank'].map((id) => [id, id, id]));
});

test('nobody has a place to stand and talk in front of a door', async ({ page }) => {
  await inKhoni(page, { rooms: false });
  const r = await page.evaluate(() => {
    const s = window.Farm3DScene; const c = s.khoniCentre(); const doors = [...c.shops.map((k) => [k.id, k.door]), ...Object.entries(c.places).filter(([, p]) => p.door).map(([id, p]) => [id, p.door])]; const talk = s.khoniSpots().filter((k) => k.kind === 'talk');
    return { doors: doors.length, talk: talk.length, before: doors.flatMap(([id, d]) => talk.filter((k) => { const [x, z] = [k.x - d.x, k.z - d.z]; const off = x * Math.sin(d.yaw) + z * Math.cos(d.yaw); return off > -0.3 && off < 3 && Math.abs(x * Math.cos(d.yaw) - z * Math.sin(d.yaw)) < 1; }).map((k) => `${k.id} at ${id}`)) };
  });
  expect(r.doors).toBeGreaterThan(20); expect(r.talk).toBeGreaterThan(20); expect(r.before).toEqual([]);
});

for (const [half, SHOPS] of HALVES) test(`${half}: there is somebody behind every counter, who is gone up to with a touch and has a list`, async ({ page }) => {
  await inKhoni(page);
  for (const [id, who] of Object.entries(SHOPS)) {
    const r = await page.evaluate(async (shop) => {
      window.Farm3DBridge.getState().farmerFedUntil = Date.now() + 60_000; // she could do with something, or at Merab's there is nothing for her
      const s = window.Farm3DScene; window.before(shop); if (!s.enter(shop)) return 'shut'; await window.pictures(3);
      const k = s.touchable().find((q) => q.is === 'counter'); if (!k?.ahead) return 'not to be seen'; s.touchAt(k.x, k.y);
      for (let i = 0; i < 120 && document.getElementById('counter')?.hidden !== false; i += 1) { s.walkOn(0.1); await window.pictures(1); }
      const { keeper, at, counterZone: z } = s.interior(); return { near: Math.hypot(keeper.x - at.x, keeper.z - at.z) < 3.2, in: at.x > z.minX - 0.05 && at.x < z.maxX + 0.05 && at.z > z.minZ - 0.05 && at.z < z.maxZ + 0.05 };
    }, id);
    expect(r, id).toEqual({ near: true, in: true });
    const list = page.locator('#counter'); await expect(list).toBeVisible(); await expect(list.locator('.counter-says')).toContainText(`${who}: “`);
    // A line of it bought, there and then. (After a seat at the theatre there is a play, and after a ticket to Kutaisi one is not here.)
    if (id !== 'k-theatre') { const before = await page.evaluate(() => window.Farm3DBridge.getState().coins); const line = list.locator(`.counter-line:not(.no)${id === 'k-station' ? ':not([data-id=kutaisi])' : ''}`).filter({ has: page.locator('.counter-price', { hasText: /^\d/ }) }).first(); // at Zurab's the first of all is his treat
     const price = parseInt(await line.locator('.counter-price').textContent(), 10); await line.tap();
    await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().coins)).toBe(before - price); }
    await list.getByRole('button', { name: 'Leave the counter' }).tap(); await expect(list).toBeHidden(); await page.evaluate(() => window.Farm3DScene.leave());
  }
  expect(page.broke).toEqual([]);
});

for (const [half, SHOPS] of HALVES) test(`${half}: each room is inside its own four walls, and there is a way to all of the floor that is not stood on`, async ({ page }) => {
  await inKhoni(page);
  const rooms = await page.evaluate(async (ids) => {
    const s = window.Farm3DScene; const { shops, places } = s.khoniCentre(); const out = [];
    for (const id of ids) {
      window.before(id); s.enter(id); const r = s.interior(); const shop = shops.find((q) => `k-${q.trade}` === id) ?? places.find((q) => `k-${q.id}` === id) ?? s.khoniHomes().find((h) => h.who && `k-${h.who}` === id).room; const { walk } = r; const own = Object.entries(r.pieces);
      const cell = 0.1; const nx = Math.floor((walk.maxX - walk.minX) / cell); const nz = Math.floor((walk.maxZ - walk.minZ) / cell); const at = (i, j) => [walk.minX + (i + 0.5) * cell, walk.minZ + (j + 0.5) * cell];
      const free = []; for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) free.push(!s.blocked(...at(i, j)));
      const first = Math.floor((r.door.inside.z - walk.minZ) / cell - 0.5) * nx + Math.floor((r.door.inside.x - walk.minX) / cell); const seen = new Set([first]); const todo = [first];
      while (todo.length) { const k = todo.pop(); const [i, j] = [k % nx, Math.floor(k / nx)]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const [p, q] = [i + a, j + b]; const n = q * nx + p; if (p >= 0 && p < nx && q >= 0 && q < nz && free[n] && !seen.has(n)) { seen.add(n); todo.push(n); } } }
      const all = free.filter(Boolean).length; const z = r.counterZone; let served = 0; for (const k of seen) { const [x, y] = at(k % nx, Math.floor(k / nx)); if (x > z.minX && x < z.maxX && y > z.minZ && y < z.maxZ) served += 1; }
      // And that it is walked on, and she is not put somewhere else by the first step of it.
      const shoved = []; for (const u of [0.01, 0.25, 0.5, 0.75, 0.99]) for (const v of [0.01, 0.5, 0.99]) { const [x, y] = [walk.minX + (walk.maxX - walk.minX) * u, walk.minZ + (walk.maxZ - walk.minZ) * v]; if (s.blocked(x, y)) continue; s.putFarmerAt(x, y); const b = s.pushOn(0, -1, 0.02, 0.02); if (Math.hypot(b.x - x, b.z - y) > 0.1) shoved.push([u, v]); }
      // Behind the counter is somewhere she has no business to be.
      const behind = free.reduce((n, f, k) => n + (f && !seen.has(k) && at(k % nx, Math.floor(k / nx))[1] < z.minZ ? 1 : 0), 0);
      // (A shop ends there. In a hall the counter is in a corner of it, and what is behind that is the hall: there it is only not where somebody stands already.)
      const crept = [...seen].filter((k) => { const [x, y] = at(k % nx, Math.floor(k / nx)); return x > z.minX && x < z.maxX && y < z.minZ - 0.7 && (shops.includes(shop) || Math.hypot(x - r.keeper.x, y - r.keeper.z) < 0.4); }).length;
      out.push({ id, shoved, crept, wide: r.floor.width <= shop.w, deep: r.floor.depth <= shop.d, lost: all - seen.size - behind, floor: +(seen.size * cell * cell).toFixed(1), served: +(served * cell * cell).toFixed(2), triangles: r.triangles, sticks: own.filter(([, b]) => b.minX < r.floor.minX - 0.05 || b.maxX > r.floor.maxX + 0.05 || b.minZ < r.floor.minZ - 0.05 || b.maxZ > r.floor.maxZ + 0.05).map(([n]) => n) });
      s.leave();
    }
    return out;
  }, Object.keys(SHOPS));
  for (const r of rooms) { expect(r, r.id).toMatchObject({ shoved: [], crept: 0, wide: true, deep: true, sticks: [] }); expect(r.lost, r.id).toBeLessThan(8); expect(r.floor, r.id).toBeGreaterThan(5); expect(r.served, r.id).toBeGreaterThan(0.5); expect(r.triangles, r.id).toBeLessThan(35_000); } // the street outside, which is not drawn meanwhile, is three times that
});

test('they keep hours, and say when; and who sits there is there when they would be', async ({ page }) => {
  await inKhoni(page, { level: 'medium' });
  await page.waitForFunction(() => window.Farm3DScene.khoniPeople().bodies, null, { timeout: 60_000 });
  const at = (id, hour) => page.evaluate(async ([shop, h]) => { const s = window.Farm3DScene; window.itIs = h; window.before(shop); const told = document.getElementById('toast'); told.textContent = ''; if (!s.enter(shop)) return told.textContent; await window.pictures(3); const { guests, real } = s.whoIsIn(); s.leave(); return real ? guests : 'not yet'; }, [id, hour]);
  expect(await at('k-cafe', 12)).toBe(3); expect(await at('k-cafe', 21)).toBe(1); expect(await at('k-khachapuri', 12)).toBe(3); expect(await at('k-khachapuri', 18)).toBe(2); expect(await at('k-sweets', 11)).toBe(0); expect(await at('k-sweets', 16)).toBe(2); expect(await at('k-wine', 16)).toBe(0); expect(await at('k-salon', 11)).toBe(3); expect(await at('k-pharmacy', 9)).toBe(1); expect(await at('k-books', 15)).toBe(1); expect(await at('k-bank', 10)).toBe(2);
  for (const [id, opens] of [['k-bread', '06:00'], ['k-khachapuri', '09:00'], ['k-cafe', '08:00'], ['k-sweets', '09:00'], ['k-meat', '07:00'], ['k-wine', '10:00'], ['k-shop', '07:00'], ['k-pharmacy', '08:00'], ['k-salon', '09:00'], ['k-shoes', '09:00'], ['k-flowers', '08:00'], ['k-books', '10:00'], ['k-post', '09:00'], ['k-bank', '09:00']]) { const said = await at(id, 2); if (id === 'k-bread') expect(said).toBe('🔒 Shut. The Bread Oven opens at 06:00.'); else expect(typeof said, id).toBe('string'); expect(await page.evaluate((k) => window.Farm3DBridge.opensAt(k), id)).toBe(opens); } // it is not said again at every door for some seconds
  expect(await at('k-bread', 6.5)).toBe(0);
  // In the church in the morning, and with three singing at five, with a class in the museum, and at a rehearsal; at the play itself; and at the town hall there is always somebody waiting.
  for (const [id, hour, n] of [['k-church', 8.5, 1], ['k-church', 13, 1], ['k-church', 17, 4], ['k-church', 18.5, 1], ['k-museum', 12, 3], ['k-museum', 15, 1], ['k-theatre', 13, 0], ['k-theatre', 16, 4], ['k-theatre', 20, 9], ['k-townhall', 12, 3], ['k-station', 9, 2], ['k-station', 13, 0], ['k-station', 15, 1], ['k-guesthouse', 3, 0], ['k-guesthouse', 8, 3], ['k-guesthouse', 12, 0], ['k-guesthouse', 15, 1], ['k-guesthouse', 19, 3]]) expect(await at(id, hour), `${id} at ${hour}`).toBe(n);
  for (const [id, opens] of [['k-church', '08:00'], ['k-museum', '10:00'], ['k-theatre', '12:00'], ['k-townhall', '09:00'], ['k-station', '06:30']]) { expect(typeof await at(id, 3), id).toBe('string'); expect(await page.evaluate((k) => window.Farm3DBridge.opensAt(k), id)).toBe(opens); }
});

test('what is in them is not fetched before somebody is near a door, and then she is let in as soon as it is there', async ({ page }) => {
  const got = []; page.on('request', (r) => { if (/(khonirooms|khonishops|roomkit)\.js/.test(r.url())) got.push(r.url()); });
  let let_ = null; const held = new Promise((r) => { let_ = r; }); await page.route(/khonirooms\.js/, async (route) => { await held; await route.continue(); });
  await inKhoni(page, { rooms: false });
  await page.evaluate(async () => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-4, 17)); await window.pictures(4); }); expect(got).toEqual([]);
  expect(await page.evaluate(async () => { const s = window.Farm3DScene; window.before('k-wine'); await window.pictures(4); return [s.enter('k-wine'), s.interior()]; })).toEqual([true, null]); expect(got).toHaveLength(1);
  let_(); await page.waitForFunction(() => window.Farm3DScene.interior()?.id === 'k-wine');
});

test('sent home to bed, or somewhere on the map, from beside a counter: out of the door, and on the way', async ({ page }) => {
  await inKhoni(page, { hour: 21 }); const inside = () => page.evaluate(() => window.Farm3DScene.interior()?.id ?? null);
  const inTheCafe = () => page.evaluate(async () => { const s = window.Farm3DScene; window.before('k-cafe'); s.enter('k-cafe'); await window.pictures(4); });
  await inTheCafe(); expect(await inside()).toBe('k-cafe'); const bed = page.locator('#sleepBtn'); await expect(bed).toHaveText(/Home to bed/); await bed.tap(); expect(await inside()).toBe(null);
  const walked = () => page.evaluate(() => { const s = window.Farm3DScene; const a = s.farmerAt(); const d = s.shopDoors().find((k) => k.id === 'k-cafe'); s.walkOn(3); const b = s.farmerAt(); return { on: s.going().on || Math.hypot(b.x - d.x, b.z - d.z) > 4, far: Math.hypot(b.x - a.x, b.z - a.z) }; });
  const home = await walked(); expect(home.on).toBe(true); expect(home.far).toBeGreaterThan(3);
  // By the map, which lies open over the shop as it does over the street.
  await inTheCafe(); await page.locator('#townMap').tap(); await expect(page.locator('#townMap')).toHaveClass(/open/); const box = await page.locator('#townMap').boundingBox(); await page.touchscreen.tap(box.x + box.width * 0.45, box.y + box.height * 0.3);
  expect(await inside()).toBe(null); expect((await walked()).far).toBeGreaterThan(3); expect(page.broke).toEqual([]);
});

for (const [name, width, height] of [['a big phone', 393, 852], ['a small one', 320, 568], ['held sideways', 740, 360]]) for (const [half, SHOPS] of HALVES) {
  test(`${half}: on ${name} she is to be seen wherever she stands in them, and clear of the thumbs`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage(); await inKhoni(page);
    const wrong = await page.evaluate(async (ids) => {
      const s = window.Farm3DScene; const out = [];
      for (const id of ids) {
        window.before(id); s.enter(id); const { walk } = s.interior();
        for (const u of [0.02, 0.5, 0.98]) for (const v of [0.02, 0.5, 0.98]) {
          s.putFarmerAt(walk.minX + (walk.maxX - walk.minX) * u, walk.minZ + (walk.maxZ - walk.minZ) * v); await window.pictures(1); for (let k = 0; k < 40; k += 1) s.interiorFraming(); await window.pictures(2);
          const [a, b] = [s.herOnScreen(0.05), s.herOnScreen(1.7)]; const host = document.getElementById('farmScene').getBoundingClientRect(); const x = host.left + a.x; const [foot, head] = [host.top + a.y, host.top + b.y]; const say = `${id} ${u} ${v}`;
          if (x < 8 || x > innerWidth - 8 || head < 0 || foot > innerHeight - 4) out.push(`${say}: out of the picture at ${Math.round(x)}, ${Math.round(head)} to ${Math.round(foot)}`);
          if (s.onScreen(s.farmerAt().x, 1, s.farmerAt().z).metre < (innerWidth > innerHeight ? 24 : 40)) out.push(`${say}: ${Math.round(foot - head)} px of her`);
          for (const q of ['#actionPrompt', '#menuBtn', '#townMap', '.stats']) { const e = document.querySelector(q); const r = e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' ? e.getBoundingClientRect() : null; if (r?.width && x > r.left && x < r.right && head + 6 > r.top && head + 6 < r.bottom) out.push(`${say}: her head is under ${q}`); }
        }
        s.leave();
      }
      return out;
    }, Object.keys(SHOPS));
    expect(wrong).toEqual([]); await page.context().close();
  });
}

for (const [half, SHOPS] of HALVES) test(`${half}: as far as the street knows she is a step inside the door, wherever she is in there`, async ({ page }) => {
  await inKhoni(page);
  const got = await page.evaluate(async (ids) => { const s = window.Farm3DScene; const out = []; for (const id of ids) { const d = window.before(id); s.enter(id); const { walk } = s.interior(); s.putFarmerAt(walk.maxX, walk.minZ); await window.pictures(3); const m = s.whereabouts(); out.push([id, +Math.hypot(m.x - d.x, m.z - d.z).toFixed(2)]); s.leave(); } return out; }, Object.keys(SHOPS));
  for (const [id, off] of got) expect(off, id).toBeCloseTo(1.2, 1); // and not out on the road, or in the house next door
});

for (const level of ['simple', 'medium']) test(`a torch lights the road in front of her after dark, and not by day (${level})`, async ({ page }) => {
  await inKhoni(page, { level, hour: 23.5, dots: 0.5 });
  const lit = await page.evaluate(async () => {
    const s = window.Farm3DScene; const st = window.Farm3DBridge.getState(); const canvas = document.querySelector('#farmScene canvas');
    // Where the lamps are furthest off, whichever street that is, looking along it.
    const { lampOf } = await import('/lamps.js'); const lamps = s.khoniCentre().lamps.map(lampOf);
    const [, x, z, way] = s.khoniStreets().edges.filter((e) => !e.beyond && e.cls === 'street').flatMap((e) => e.pts.slice(0, -1).map(([a, b], i) => [Math.min(...lamps.map((l) => Math.hypot(l.x - a, l.z - b) - l.reach)), a, b, Math.atan2(e.pts[i + 1][0] - a, e.pts[i + 1][1] - b)])).sort((a, b) => b[0] - a[0])[0];
    s.putHerAt(x, z, way); s.khoniStandBehind(s.farmerAt().x, s.farmerAt().z, way);
    const c = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }); const g = c.getContext('2d', { willReadFrequently: true });
    // How bright it is at each of some places before her: one or another is behind her, or a fence.
    const look = async () => {
      await window.pictures(10); const was = s.drawn(); while (s.drawn() === was) await window.pictures(1); const at = s.farmerAt(); const k = canvas.width / canvas.clientWidth; const out = []; g.drawImage(canvas, 0, 0, c.width, c.height);
      for (const on of [1.8, 2.3, 2.8, 3.3]) for (const aside of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9]) { const p = s.onScreen(at.x + Math.sin(way) * on - Math.cos(way) * aside, 0.05, at.z + Math.cos(way) * on + Math.sin(way) * aside); const d = g.getImageData(Math.round(p.x * k) - 1, Math.round(p.y * k) - 1, 3, 3).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2]; out.push(sum / 27); }
      return out;
    };
    await new Promise((r) => setTimeout(r, 2500)); const before = await look(); st.torch = true; const night = await look(); st.torch = false; const after = await look(); st.torch = true; const dark = before.map((v, i) => Math.max(v, after[i])); window.itIs = 12; await new Promise((r) => setTimeout(r, 2500)); st.torch = false; const plain = [await look()]; st.torch = true; const day = await look(); st.torch = false; plain.push(await look()); return { dark, night, day, plain };
  });
  const more = lit.night.map((v, i) => v / lit.dark[i]).sort((a, b) => b - a); expect(more[3], more.map((v) => v.toFixed(2)).join(' ')).toBeGreaterThan(2); // at four of them at the least
  const mean = (l) => l.reduce((n, v) => n + v, 0) / l.length; const [least, most] = lit.plain.map(mean).sort((a, b) => a - b); // the grass moves, with it and without
  expect(mean(lit.day)).toBeGreaterThan(least - 4); expect(mean(lit.day)).toBeLessThan(most + 4);
});
