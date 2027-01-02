/* A dog in the street, petted (docs/ART_BIBLE.md §144): the button and the touch, the two of
   them (strays.js, bodies.js), and what puts an end to it. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
const KEY = 'farmLife3dSave_v1';
const save = (more = {}) => ({
  coins: 500, day: 3, hour: 12, clock: 'khoni', clockAsked: true, story: { at: 'told' }, selectedSeed: 'pumpkin', unlockedPlots: 16, plots: Array.from({ length: 16 }, () => null),
  pasture: true, cows: [{ id: 1, state: 'hungry', feedAt: null }], chickens: [], sheep: [], nextAnimalId: 4, inventory: { wheat: 9, corn: 9, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest', 'green_thumb', 'master_farmer', 'rancher', 'poultry_farmer', 'shepherd'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 }, difficulty: 'normal',
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
async function load(page, { url = '/', ...more } = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, save(more)]);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.35 }); Element.prototype.requestFullscreen = () => Promise.resolve();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    const s = () => window.Farm3DScene;
    /** Her on the grass of St. Nino Street, further along each time she is asked, with a dog that far off and that much to the left of where she looks; until `done` says so. */
    window.byADog = async (done, { far = 1.2, left = 0, kind = 'dog', off = 3, places = 40, start = 0 } = {}) => {
      const e = s().khoniStreets().edges.find((k) => k.name === 'nino' && !k.beyond);
      for (let k = 0; k < places; k += 1) {
        const i = Math.round(((50 + ((k + start) * 7) % 40) / e.length) * (e.pts.length - 1)); const [p, q, r] = [e.pts[i], e.pts[i + 1], e.pts[i - 1]]; const l = Math.hypot(q[0] - r[0], q[1] - r[1]); const [dx, dz] = [(q[0] - r[0]) / l, (q[1] - r[1]) / l]; const yaw = Math.atan2(dx, dz);
        const [x, z] = [p[0] - dz * off, p[1] + dx * off]; if (!s().putHerAt(x, z, yaw)) continue;
        for (let n = 0; n < 6; n += 1) { s()[kind === 'dog' ? 'khoniDog' : 'khoniCow'](x + far * Math.sin(yaw + left), z + far * Math.cos(yaw + left), 60); await window.pictures(2); const got = done(s().reachable()); if (got) return got; }
      }
      return null;
    };
    window.theDog = () => { const p = s().petting(); return p && s().khoniStrays().find((b) => b.id === p.id); };
  });
  await page.goto(url);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 60_000 });
  await page.evaluate(async () => { const s = window.Farm3DScene; await s.solidsReady(); if (s.place() !== 'khoni') s.travel('khoni'); });
  await page.waitForFunction(() => window.Farm3DScene.khoniStrays().some((b) => b.kind === 'dog'), null, { timeout: 60_000 });
  await page.evaluate(() => Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => 12, set() {}, enumerable: true, configurable: true }));
}

test('she gets down to it with her hand on its head, seen from the side, and then it goes along with her', async ({ page }) => {
  test.setTimeout(240_000);
  await load(page, { url: '/?graphics=medium' });
  await page.waitForFunction(() => window.Farm3DScene.herded(), null, { timeout: 120_000 });
  const pets = async () => { expect(await page.evaluate(() => window.byADog((t) => t?.what === 'pet' && t.label, { far: 1.5, left: 0.1 }))).toBe('🐕 Pet the dog'); return page.evaluate(async () => {
    const s = window.Farm3DScene; { const h = s.farmerAt(); s.khoniStandBehind(h.x, h.z, h.facing); } // the camera behind her, or it would be at the side already
    const q = s.farmerAt(); const c0 = s.cameraAt(); const was = Math.abs(Math.sin(Math.atan2(c0.x - q.x, c0.z - q.z) - q.facing));
    document.getElementById('actionPrompt').click(); const out = { was, off: [], sits: 0, offered: 0, held: 0, n: 0 }; const all = []; const t0 = performance.now(); let from = null;
    while (performance.now() - t0 < 90_000) {
      await window.pictures(1); const p = s.petting(); if (!p) break;
      const [b, her] = [window.theDog(), s.farmerAt()]; out.n += 1; if (s.reachable()) out.offered += 1; if (!p.down) continue;
      from ??= performance.now(); out.down = true; all.push({ d: Math.hypot(b.x - her.x, b.z - her.z), looks: Math.cos(b.yaw - Math.atan2(her.x - b.x, her.z - b.z)), v: b.v });
      if (p.to && performance.now() - from > 1600) out.off.push(Math.hypot(...p.hand.map((v, i) => v - p.to[i])));
      const c = s.cameraAt(); out.side = Math.abs(Math.sin(Math.atan2(c.x - (b.x + her.x) / 2, c.z - (b.z + her.z) / 2) - Math.atan2(b.x - her.x, b.z - her.z)));
    }
    const her = s.farmerAt(); const [mate] = s.khoniStrays().filter((b) => b.mate).sort((a, b) => Math.hypot(a.x - her.x, a.z - her.z) - Math.hypot(b.x - her.x, b.z - her.z));
    return { ...out, off: out.off.sort((a, b) => a - b), last: all[all.length >> 1], // the middle of it: at the end a car may come, and it jumps aside
       mate: mate && Math.hypot(mate.x - her.x, mate.z - her.z), said: document.body.textContent.includes('Good dog. It is coming along for a bit.') };
  }); };
  // It is over in six seconds. Where there is hardly a picture in one of those it can be over between two, and then it is asked again.
  let got = await pets(); let side = got.side; const off = [...got.off]; for (let i = 0; i < 3 && (off.length < 5 || !(side > 0.6)); i += 1) { got = await pets(); off.push(...got.off); side = Math.max(side ?? 0, got.side ?? 0); } off.sort((a, b) => a - b);
  expect(got.down).toBe(true); expect(got.offered).toBe(0);
  expect(got.last.d).toBeGreaterThan(0.6); expect(got.last.d).toBeLessThan(0.95); expect(got.last.looks).toBeGreaterThan(0.9); expect(got.last.v).toBeLessThan(0.1);
  expect(off.length).toBeGreaterThan(3); expect(off[0]).toBeLessThan(0.09); expect(off[Math.floor(off.length / 2)]).toBeLessThan(0.15); expect(off.at(-1)).toBeLessThan(0.22); // it follows by a picture, and with few of those that is further
  expect(got.was).toBeLessThan(0.2); expect(side).toBeGreaterThan(0.6); // or she is in front of it
  expect(got.mate).toBeLessThan(2.5); expect(got.said).toBe(true);
});

test('the stick gets her up again, a car gets the dog away, and neither a cow nor what is behind her is a dog to be petted', async ({ page }) => {
  test.setTimeout(240_000);
  await load(page);
  // A picture's worth of a doll as well as of a body: there is none here. And a car may come by and have the dog away before she is down.
  let up = null; for (let i = 0; i < 3 && !up?.down; i += 1) { expect(await page.evaluate(() => window.byADog((t) => t?.what === 'pet', {}))).toBe(true); up = await page.evaluate(async () => {
    const s = window.Farm3DScene; const from = s.farmerAt(); document.getElementById('actionPrompt').click(); const t0 = performance.now();
    do await window.pictures(1); while (s.petting() && !s.petting().down && performance.now() - t0 < 60_000); const down = !!s.petting()?.down; await window.pictures(1); const clip = s.farmerClip();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true })); await window.pictures(3); const still = !!s.petting(); const t1 = performance.now();
    const gone = () => Math.hypot(s.farmerAt().x - from.x, s.farmerAt().z - from.z); while (gone() < 0.6 && performance.now() - t1 < 20_000) await window.pictures(1); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', code: 'ArrowDown', bubbles: true }));
    return { down, clip, still, went: gone(), fuss: s.khoniStrays().filter((b) => b.fuss).length };
  }); }
  expect(up).toMatchObject({ down: true, clip: 'pick-up', still: false, fuss: 0 }); expect(up.went).toBeGreaterThan(0.5);

  const not = await page.evaluate(async () => {
    const out = {}; const s = window.Farm3DScene; const [e] = [s.khoniStreets().edges.find((k) => k.name === 'nino' && !k.beyond)];
    // Of the one that has been put there, and not of another that has come up by itself.
    out.never = async (how) => {
      let is = 0; const { far = 1.2, left = 0 } = how; s.khoniStraysAnew(); await window.pictures(2); // or the last one still hears that it is wanted
      await window.byADog((t) => { const { x, z, facing } = s.farmerAt(); if (t?.what === 'pet' && (t.b.kind !== 'dog' || Math.hypot(t.b.x - x - far * Math.sin(facing + left), t.b.z - z - far * Math.cos(facing + left)) < 0.3)) is += 1; return false; }, { places: 14, ...how }); return is;
    };
    const [cow, there, behind, far] = [await out.never({ kind: 'cow' }), await out.never({}), await out.never({ left: Math.PI, far: 1.5 }), await out.never({ far: 3.2 })]; // one that was in reach a moment ago stays so as far as three metres
    const cars = s.khoniTraffic().cars.map((c) => ({ x: c.x, z: c.z, heading: c.yaw, speed: 0, long: c.long, wide: c.wide, waited: 1 })); const left = cars.map((c) => s.khoniDogBefore(c, false, 6, 0, true));
    return { there, cow, behind, far, cars: left.length, held: left.filter(([, held]) => held).length, long: e.length > 100 };
  });
  expect(not.long).toBe(true); console.log(JSON.stringify(not)); expect(not.there).toBeGreaterThan(35); expect(not.cow).toBeLessThan(3); expect(not.behind).toBeLessThan(3); expect(not.far).toBeLessThan(3); // of 84
  expect(not.cars).toBeGreaterThan(3); expect(not.held).toBe(0);
});

test('a dog that is touched is gone to and petted, wherever it has got to in the meantime', async ({ page }) => {
  test.setTimeout(240_000);
  await load(page, { farmer: 'male' });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const far = (start) => window.byADog(() => { const own = s.khoniStrays().find((b) => b.kind === 'dog').id; const t = s.touchable().find((k) => k.is === 'dog' && k.id === own && k.ahead && k.seen && k.x > 60 && k.x < 330 && k.y > 120 && k.y < 620); return t && { id: t.id, x: t.x, y: t.y }; }, { far: 5, left: 0.2, start });
    for (let k = 0; k < 4; k += 1) {
      const t = await far(k); if (!t) continue; /* somewhere else each time: there may be something in the way */ const from = s.farmerAt();
      const dog = s.khoniStrays().find((b) => b.kind === 'dog'); if (dog.id !== t.id || !s.touchAt(t.x, t.y)) continue; const t0 = performance.now(); let down = null;
      // It does not wait for her: it is found where it has gone to, four metres on.
      await window.pictures(2); s.khoniDog(dog.x + 4 * Math.sin(from.facing), dog.z + 4 * Math.cos(from.facing), 60);
      while (performance.now() - t0 < 40_000 && down === null) { await window.pictures(1); const p = s.petting(); if (p?.down) down = p.id; }
      const her = s.farmerAt(); if (down !== null) return { same: down === t.id, went: Math.hypot(her.x - from.x, her.z - from.z) };
    }
    return null;
  });
  expect(got).toMatchObject({ same: true }); expect(got.went).toBeGreaterThan(2);
});
