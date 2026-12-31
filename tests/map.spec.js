/* The map in the corner (townmap.js): where she stands, which way she is going, where she
   has come from, where her car is, and where the farm house and the bazaar are. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 500, day: 3, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: 'pumpkin', unlockedPlots: 16,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: 0, spoilsAt: null, rotten: false })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1, inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb'],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
/** `dots`: how many to a pixel of the page. Few are quick; but the colours of something small are to be told by more. */
async function load(page, more = {}, dots = 0.4) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript((d) => Object.defineProperty(window, 'devicePixelRatio', { get: () => d }), dots);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.waitForFunction(() => window.Farm3DScene.townMap()?.hidden === false, null, { timeout: 30_000 });
}
/** Long enough for the lines under it to be written again. */
const written = (page) => page.evaluate(async () => { const t = performance.now(); while (performance.now() - t < 300) await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => requestAnimationFrame(r)); return window.Farm3DScene.townMap(); });
/** What colour it is there, in pixels of the page from its corner. */
const ink = (page, x, y) => page.locator('#townMap canvas').evaluate((c, [a, b]) => { const k = c.width / c.clientWidth; return [...c.getContext('2d').getImageData(Math.round(a * k), Math.round(b * k), 1, 1).data].slice(0, 3); }, [x, y]);
const red = ([r, g, b]) => r > 170 && g < 130 && b < 130; const blue = ([r, g, b]) => b > 150 && r < 110;

test('it says which of eight ways she is going, and does not waver between two', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const { windOf, WINDS } = await import('./townmap.js'); const { MAP } = await import('./khonimap.js'); const s = window.Farm3DScene;
    const plain = { x: 0, z: -1 }; const deg = Math.PI / 180; // north is up, and she faces x = sin, z = cos
    const all = Array.from({ length: 8 }, (_, i) => WINDS[windOf((180 - i * 45) * deg, plain)]);
    // Turning a little at a time, there and back again, over the line between two of them.
    let was = null; const over = []; for (const a of [10, 20, 24, 21, 24, 20, 28, 32, 25, 20, 12]) { was = windOf((180 - a) * deg, plain, was); over.push(WINDS[was]); }
    // In Khoni north is to the right of the map, as on the map it was drawn after.
    const north = Math.atan2(MAP.north.x, MAP.north.z); const [x, z] = [s.farmerAt().x, s.farmerAt().z];
    return { all, over, town: WINDS[windOf(north, MAP.north)], right: s.onTownMap(x + MAP.north.x * 20, z + MAP.north.z * 20)[0] - s.onTownMap(x, z)[0] };
  });
  expect(got.all).toEqual(['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']);
  expect(got.over).toEqual([...Array(6).fill('north'), 'north', ...Array(3).fill('north-east'), 'north']);
  expect(got.town).toBe('north'); expect(got.right).toBeGreaterThan(10);
});

test('she is in the middle of it, facing as she faces, with where she has been behind her', async ({ page }) => {
  await load(page);
  // Along St. Nino Street, north and then back again.
  const at = await page.evaluate(() => window.Farm3DScene.nino7At(0, 17));
  const go = (way) => page.evaluate(async ([[x, z], w]) => {
    const { MAP: { north } } = await import('./khonimap.js'); const s = window.Farm3DScene; const yaw = Math.atan2(north.x * w, north.z * w); let stood = 0; // somebody's house may be in the way
    for (let i = 0; i < 12; i += 1) { stood += s.putHerAt(x + Math.sin(yaw) * i * 2.2, z + Math.cos(yaw) * i * 2.2, yaw); await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => requestAnimationFrame(r)); }
    return stood;
  }, [at, way]);
  const stood = await go(1); expect(stood).toBeGreaterThan(6); let m = await written(page); const b = await page.locator('#townMap canvas').boundingBox(); const mid = b.width / 2;
  expect(m.wind).toBe('north'); expect(m.here[0]).toBe('St. Nino Street'); expect(m.here[1]).toMatch(/^north( · car \d+ m)?$/); expect(m.been).toBeGreaterThanOrEqual(stood);
  await expect(page.locator('.where-now')).toBeVisible(); await expect(page.locator('.where-now b')).toHaveText('St. Nino Street');
  expect(red(await ink(page, mid, mid)), 'she is in the middle').toBe(true);
  // In front of her it is lit, and to the side of her it is not. North is to the right.
  const pale = async (x, y = mid) => { const [r, g] = await ink(page, x, y); return r - g; };
  const ahead = [14, 17, 20]; const [lit, side] = [[], []]; for (const d of ahead) { lit.push(await pale(mid + d)); side.push(await pale(mid, mid - d), await pale(mid, mid + d)); }
  expect(Math.min(...lit)).toBeGreaterThan(20); expect(Math.max(...side)).toBeLessThan(20);
  await go(-1); m = await written(page); expect(m.wind).toBe('south');
  const after = []; for (const d of ahead) after.push(await pale(mid - d)); expect(Math.min(...after)).toBeGreaterThan(20);
  // Put down somewhere else altogether she has not walked there.
  await page.evaluate(() => { const c = window.Farm3DScene.khoniCentre().station; window.Farm3DScene.putHerAt(c.x - 14, c.z, 0); }); m = await written(page); expect(m.been).toBeLessThan(3);
});

test('her car has a pin with its point on the spot; from further off it is at the edge, on the side to go to', async ({ page }) => {
  await load(page);
  const see = async (dx, dz) => { await page.evaluate(([a, b]) => { const s = window.Farm3DScene; const c = s.car(); window.put1 = [s.putHerAt(c.x + a, c.z + b, 0)]; }, [dx, dz]); const m = await written(page); return { ...m, ...await page.evaluate(() => { const s = window.Farm3DScene; const [c, h] = [s.car(), s.farmerAt()]; return { put1: window.put1[0], on: s.onTownMap(c.x, c.z), far: Math.hypot(c.x - h.x, c.z - h.z), her: s.onTownMap(h.x, h.z) }; }) }; };
  const b = await page.locator('#townMap canvas').boundingBox(); const R = b.width / 2;
  let near = null; for (const [x, z] of [[14, 22], [16, 20], [-14, 22], [18, 14], [-20, 10], [14, -20], [-14, -20]]) { near = await see(x, z); if (near.put1 && near.far > 14) break; }
  expect(near.put1).toBe(true); expect(near.car.held).toBe(false);
  expect(Math.hypot(near.car.x - near.on[0], near.car.y - near.on[1])).toBeLessThan(0.6);
  expect(blue(await ink(page, near.car.x - Math.sin(-near.car.lean) * 7, near.car.y - Math.cos(near.car.lean) * 7)), 'the pin, over its point').toBe(true);
  expect(near.here[1]).toMatch(new RegExp(`^[a-z-]+ · car ${Math.round(near.far / 5) * 5} m$`));
  // From the other end of the town.
  const c = await page.evaluate(() => { const s = window.Farm3DScene; const { station } = s.khoniCentre(); const q = s.car(); return [station.x - 14 - q.x, station.z - q.z]; });
  const far = await see(...c); expect(far.far).toBeGreaterThan(200); expect(far.car.held).toBe(true);
  const [ex, ey] = [far.car.x - R, far.car.y - R]; expect(Math.hypot(ex, ey)).toBeLessThan(R); expect(Math.hypot(ex, ey)).toBeGreaterThan(R - 9); // round as the map is, and not in a corner that is not there
  const way = Math.atan2(far.on[1] - far.her[1], far.on[0] - far.her[0]); expect(Math.abs(Math.atan2(ey, ex) - way)).toBeLessThan(0.02);
  expect(far.here[1]).toContain(`car ${Math.round(far.far / 10) * 10} m`);
  // On the big one it is where it stands, and so is she, and both are said.
  await page.locator('#townMap').tap(); await expect(page.locator('#townMap')).toHaveClass(/open/); const open = await written(page); const on = await page.evaluate(() => { const s = window.Farm3DScene; const q = s.car(); return s.onTownMap(q.x, q.z); });
  expect(Math.hypot(open.car.x - on[0], open.car.y - on[1])).toBeLessThan(0.6); expect(open.car.held).toBe(false); await expect(page.locator('.where-now')).toBeHidden(); await page.keyboard.press('Escape');
  // At the wheel of it there is nothing to look for.
  await page.evaluate(() => window.Farm3DScene.board()); const drives = await written(page); expect(drives.car).toBe(null); expect(drives.here[1]).toMatch(/^[a-z-]+$/);
});

test('the farm house and the bazaar have a mark each: on the spot when it is near, at the edge on the side to go to when it is not', async ({ page }) => {
  await load(page, {}, 2);
  const where = await page.evaluate(() => { const { places, station } = window.Farm3DScene.khoniCentre(); window.bazaar = places.find((p) => p.id === 'market'); return { market: window.bazaar, station }; });
  const see = async ([x, z]) => {
    await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(a, b, 0), [x, z]); const m = await written(page);
    const on = await page.evaluate(async () => { const s = window.Farm3DScene; const { houseToTown } = await import('./plot.js'); const market = window.bazaar; const c = document.querySelector('#townMap canvas'); return { home: s.onTownMap(...houseToTown(0, 0)), bazaar: s.onTownMap(market.x, market.z), mid: c.clientWidth / 2, size: c.clientWidth < 115 ? 7.5 : 9 }; });
    return { ...m, on, home: m.spots.find((q) => q.kind === 'home'), bazaar: m.spots.find((q) => q.kind === 'bazaar') };
  };
  const orange = ([r, g, b]) => r > 180 && g > 80 && g < 150 && b < 90; const green = ([r, g, b]) => g > 110 && r < 90 && b < 120;
  /** What is under one of them, on its disc and below what is drawn on it. */
  const under = async (m, q) => ink(page, q.x, q.y + m.on.size * 0.74);
  /** And in the lower middle of it: there a house has its door, and a stall what is sold across. */
  const within = async (m, q) => { const all = []; for (const d of [-0.5, 0, 0.5]) all.push(Math.min(...await ink(page, q.x, q.y + m.on.size * 0.36 + d))); return Math.max(...all) > 185; };
  // Before her own gate the house is where it is, and the bazaar at the edge.
  const home = await see(await page.evaluate(() => window.Farm3DScene.nino7At(0, 17)));
  expect(home.spots.map((q) => q.kind)).toEqual(['home', 'bazaar']); expect(home.home.held).toBe(false); expect(Math.hypot(home.home.x - home.on.home[0], home.home.y - home.on.home[1])).toBeLessThan(2);
  expect(orange(await under(home, home.home)), 'the house').toBe(true); expect(home.bazaar.held).toBe(true); expect(green(await under(home, home.bazaar)), 'the stall').toBe(true); expect([await within(home, home.home), await within(home, home.bazaar)]).toEqual([false, true]);
  // At the bazaar it is the other way about.
  const there = await see([where.market.x + 12, where.market.z]);
  expect(there.bazaar.held).toBe(false); expect(Math.hypot(there.bazaar.x - there.on.bazaar[0], there.bazaar.y - there.on.bazaar[1])).toBeLessThan(2); expect(there.home.held).toBe(true); expect(orange(await under(there, there.home))).toBe(true);
  // From wherever it is, what is at the edge is on the side to go to, within the map, and clear of the car's pin, of the other and of the letter for north.
  for (const [x, z] of [[where.station.x - 14, where.station.z], [where.market.x + 12, where.market.z], await page.evaluate(() => window.Farm3DScene.nino7At(0, 17))]) {
    const m = await see([x, z]); const { mid, size } = m.on; const clear = [[m.car.x + Math.sin(m.car.lean) * 14, m.car.y - Math.cos(m.car.lean) * 14, 7]];
    for (const kind of ['home', 'bazaar']) {
      const q = m[kind]; if (!q.held) continue;
      const out = Math.hypot(q.x - mid, q.y - mid); expect(out).toBeLessThan(mid - size); expect(out).toBeGreaterThan(mid - size - 6);
      let off = Math.atan2(q.y - mid, q.x - mid) - Math.atan2(m.on[kind][1] - mid, m.on[kind][0] - mid); off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); expect(off, `${kind} is on that side`).toBeLessThan(1.45);
      for (const [a, b, r] of clear) expect(Math.hypot(q.x - a, q.y - b), `${kind} is clear of what is there`).toBeGreaterThan(size + r - 1);
    }
    expect(Math.hypot(m.home.x - m.bazaar.x, m.home.y - m.bazaar.y)).toBeGreaterThan(size * 2);
  }
  // On the big one both are where they are, and it says in words what they are, once each.
  await page.evaluate(() => { const p = CanvasRenderingContext2D.prototype; const was = p.fillText; window.wrote = []; p.fillText = function wrote(t, ...a) { window.wrote.push(t); return was.call(this, t, ...a); }; });
  await page.locator('#townMap').tap(); await expect(page.locator('#townMap')).toHaveClass(/open/); await page.evaluate(() => { window.wrote = []; }); const open = await written(page);
  const on = await page.evaluate(async () => { const s = window.Farm3DScene; const { houseToTown } = await import('./plot.js'); const market = window.bazaar; return [s.onTownMap(...houseToTown(0, 0)), s.onTownMap(market.x, market.z)]; });
  open.spots.forEach((q, i) => { expect(q.held).toBe(false); expect(Math.hypot(q.x - on[i][0], q.y - on[i][1])).toBeLessThan(3); });
  const words = await page.evaluate(() => [...new Set(window.wrote)]); expect(words).toContain('Farm house'); expect(words).toContain('Bazaar'); expect(words).not.toContain('No. 7'); expect(open.names).not.toContain('Bazaar');
  // Each is said over what it is about, the house's over the car's where that stands at home; and none of the names is under any of them.
  const over = Object.fromEntries(open.signs.map((q) => [q.text, q])); expect(Object.keys(over).sort()).toEqual(['Bazaar', 'Farm house', 'Your car']);
  expect(over['Your car'].y).toBeLessThan(open.car.y); expect(over['Farm house'].y).toBeLessThan(over['Your car'].y - 15); expect(Math.abs(over['Farm house'].x - over['Your car'].x)).toBeLessThan(30);
  const hidden = open.written.flatMap((l) => open.signs.filter((q) => l.spots.some(([a, b]) => Math.abs(a / open.dots - q.x) < q.long - 3 && Math.abs(b / open.dots - q.y) < q.high)).map((q) => `${l.text} under ${q.text}`)); expect(hidden).toEqual([]);
  expect(open.names).toContain('I. Gogebashvili Street'); expect(open.names).toContain('Bus stop');
  await page.keyboard.press('Escape');
  // There is neither of them in the country.
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('country'); }); expect((await written(page)).spots).toEqual([]);
});

test('whoever is sent home is shown the house with a ring round it, and no second mark on it', async ({ page }) => {
  await load(page, { story: { at: 'way', first: true, picked: 0, earned: 0 } }, 1);
  const m = await written(page); const home = m.spots.find((q) => q.kind === 'home'); expect(home.ring).toBeTruthy(); expect(m.spots.find((q) => q.kind === 'bazaar').ring).toBe(null);
  const size = await page.locator('#townMap canvas').evaluate((c) => (c.clientWidth < 115 ? 7.5 : 9)); const [r, g, b] = [1, 3, 5].map((i) => parseInt(home.ring.slice(i, i + 2), 16));
  // The ring is of the colour that the errand's mark has: all round it, but for where something else lies on it.
  const off = []; for (let k = 0; k < 8; k += 1) { const got = await ink(page, home.x + Math.cos(k * 0.785) * (size + 2.9), home.y + Math.sin(k * 0.785) * (size + 2.9)); off.push(Math.round(Math.hypot(got[0] - r, got[1] - g, got[2] - b))); }
  console.log(off.join()); expect(off.filter((d) => d < 60).length).toBeGreaterThan(3);
});

test('nobody is shown a car before they have been let in at their own gate', async ({ page }) => {
  await load(page, { story: { at: 'way', first: true, picked: 0, earned: 0 } });
  const m = await written(page); expect(m.car).toBe(null); expect(m.here[1]).toMatch(/^[a-z-]+$/); expect(m.marks.length).toBe(1);
});

test('out of town it is the country, with its own names, and touching it sends nobody anywhere', async ({ page }) => {
  await load(page);
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('country'); });
  let m = await written(page); expect([m.hidden, m.of, m.here[0]]).toEqual([false, 'the country', 'Road to Khoni']); await expect(page.locator('#townMap')).toHaveAccessibleName('Open the map of the country');
  const names = [];
  for (const [x, z] of [[3.2, 37.8], [16.4, 0], [30, 18], [-19, -6], [25, -28.4], [2, -30]]) { await page.evaluate(([a, b]) => window.Farm3DScene.putCarAt(a, b, 0), [x, z]); names.push((await written(page)).here[0]); }
  expect(names).toEqual(['Market', 'Road to Farm City', 'Road to the Villa', 'Road to the Country House', 'High Street', 'Town Square']);
  // Out of the car, and into a shop: she is at its door, and the car is where it was.
  await page.evaluate(() => { const s = window.Farm3DScene; s.putCarAt(9, -28.6, 1.6); s.alight(); });
  const out = await written(page); expect(out.car.held).toBe(false);
  await page.evaluate(() => window.Farm3DScene.enter('grocer')); m = await written(page);
  const door = await page.evaluate(() => { const s = window.Farm3DScene; const c = s.car(); const o = s.onTownMap(c.x, c.z); const out = s.shopDoors().find((d) => d.id === 'grocer').outside; return { o, her: s.onTownMap(out.x, out.z), mid: document.querySelector('#townMap canvas').clientWidth / 2 }; });
  expect(Math.hypot(door.her[0] - door.mid, door.her[1] - door.mid), 'she is just inside the door of it').toBeLessThan(3);
  expect(Math.hypot(m.car.x - door.o[0], m.car.y - door.o[1])).toBeLessThan(0.6); expect(m.here[0]).toMatch(/High Street|Town Square/);
  await page.evaluate(() => window.Farm3DScene.leave('grocer'));
  await page.locator('#townMap').tap(); m = await written(page); expect(m.open).toBe(true); expect(m.names.sort()).toEqual(['City Hall', 'Country House', 'Farm City', 'Market', 'To Khoni', 'Villa']);
  await expect(page.locator('.map-feet')).toBeHidden(); const b = await page.locator('#townMap canvas').boundingBox(); const [u, v] = await page.evaluate(() => window.Farm3DScene.onTownMap(24, -29.6)); await page.touchscreen.tap(b.x + u, b.y + v); // further along the street she is in
  await expect(page.locator('#townMap')).not.toHaveClass(/open/); expect(await page.evaluate(() => { const s = window.Farm3DScene; const a = s.farmerAt(); s.walkOn(2); const e = s.farmerAt(); return [!!s.going().on, Math.hypot(e.x - a.x, e.z - a.z) < 0.1]; })).toEqual([false, true]);
  // And back in Khoni it is Khoni's again.
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); }); m = await written(page); expect(m.of).toBe('Khoni');
});
