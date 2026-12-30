/* The map in the corner (townmap.js): where she stands, which way she is going, where she
   has come from, and where her car is. */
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
async function load(page, more = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.4 }));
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
    const { MAP: { north } } = await import('./khonimap.js'); const s = window.Farm3DScene; const yaw = Math.atan2(north.x * w, north.z * w);
    for (let i = 0; i < 12; i += 1) { s.putHerAt(x + Math.sin(yaw) * i * 2.2, z + Math.cos(yaw) * i * 2.2, yaw); await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => requestAnimationFrame(r)); }
  }, [at, way]);
  await go(1); let m = await written(page); const b = await page.locator('#townMap canvas').boundingBox(); const mid = b.width / 2;
  expect(m.wind).toBe('north'); expect(m.here[0]).toBe('St. Nino Street'); expect(m.here[1]).toMatch(/^north( · car \d+ m)?$/); expect(m.been).toBeGreaterThan(8);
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
