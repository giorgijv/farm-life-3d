import { test, expect } from '@playwright/test';

/* The four houses round number 7, and whoever lives in them: where they stand
   and what is in the yards (nextdoor.js). */

const SAVE_KEY = 'farmLife3dSave_v1';
const makeSave = (more = {}) => ({
  coins: 100, day: 1, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});

async function load(page, { hour = 12, ...save } = {}) {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.evaluate((h) => Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => h, set() {}, enumerable: true, configurable: true }), hour);
}

test.describe('The neighbours: their houses', () => {
  test('stand round number 7 as they were drawn, all open to the street but one', async ({ page }) => {
    await load(page);
    const { of, streets } = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { x, z, yaw } = s.nino7().lot;
      const plan = (p) => { const [a, b] = [p.x - x, p.z - z]; return [a * Math.cos(yaw) - b * Math.sin(yaw), a * Math.sin(yaw) + b * Math.cos(yaw)]; };
      const homes = s.khoniHomes().filter((h) => h.who);
      return {
        of: Object.fromEntries(homes.map((h) => [h.who, { at: plan(h.house), gate: plan(h.gate), turn: Math.cos(h.yaw - yaw), shut: !!h.shut }])),
        streets: Object.fromEntries(homes.map((h) => [h.who, s.khoniPlaceName(h.gate.x, h.gate.z)?.en])),
      };
    });
    expect(Object.keys(of).sort()).toEqual(['gela', 'merab', 'shalva', 'zhuzhuna']);
    /* The drawing has two rows with the street between them. On top, the one who
       mends cars, then the farm, a gap, and the old lady; below, the one with the
       bottle under the first of those, and the soldier under the farm. */
    const { merab, shalva, gela, zhuzhuna } = of;
    expect(gela.at[0]).toBeLessThan(-13); expect(Math.abs(gela.at[1])).toBeLessThan(14);
    expect(zhuzhuna.at[0]).toBeGreaterThan(26); expect(Math.abs(zhuzhuna.at[1])).toBeLessThan(16);
    expect(Math.abs(merab.at[0])).toBeLessThan(7); expect(merab.at[1]).toBeGreaterThan(22);
    expect(shalva.at[0]).toBeLessThan(merab.at[0] - 8); expect(shalva.at[1]).toBeGreaterThan(22);
    // Three of them are on her street: his turned as hers is, the other two facing it.
    for (const who of ['merab', 'shalva', 'gela']) expect(streets[who], who).toBe('St. Nino Street');
    expect(gela.turn).toBeGreaterThan(0.99); expect(merab.turn).toBeLessThan(-0.9); expect(shalva.turn).toBeLessThan(-0.9);
    expect(gela.gate[1]).toBeGreaterThan(gela.at[1]);
    expect(Object.entries(of).filter(([, h]) => h.shut).map(([who]) => who)).toEqual(['zhuzhuna']);
  });

  test('can be gone into and all about, except by the gate that is shut', async ({ page }) => {
    await load(page);
    const got = await page.evaluate(() => {
      const s = window.Farm3DScene;
      return s.khoniHomes().filter((h) => h.who).map((h) => {
        /* Everywhere that can be walked to from the gate without going more
           than a step off the plot. */
        const [C, S, step] = [Math.cos(h.yaw), Math.sin(h.yaw), 0.2];
        const key = (x, z) => `${Math.round((x - h.gate.x) / step)},${Math.round((z - h.gate.z) / step)}`;
        const been = new Set([key(h.gate.x, h.gate.z)]);
        const todo = [[h.gate.x, h.gate.z]];
        while (todo.length) {
          const [x, z] = todo.pop();
          for (const [a, b] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
            const [u, v] = [x + a, z + b];
            const [p, q] = [(u - h.x) * C - (v - h.z) * S, (u - h.x) * S + (v - h.z) * C];
            if (Math.abs(p) > h.w / 2 + 0.4 || Math.abs(q) > h.d / 2 + 0.9 || been.has(key(u, v)) || s.khoniHit(u, v, 0.24)) continue;
            been.add(key(u, v)); todo.push([u, v]);
          }
        }
        const near = ([x, z]) => [...Array(9)].some((_, i) => been.has(key(x + ((i % 3) - 1) * step, z + (Math.floor(i / 3) - 1) * step)));
        return {
          who: h.who, room: been.size * step * step, door: near([h.door.x, h.door.z]),
          reached: Object.fromEntries(Object.entries(h.places).filter(([, p]) => !p[3]).map(([k, p]) => [k, near(p)])),
          stuck: Object.entries(h.places).filter(([, p]) => !p[3] && s.khoniHit(p[0], p[1], 0.24)).map(([k]) => k),
        };
      });
    });
    const by = Object.fromEntries(got.map((g) => [g.who, g]));
    expect(got.flatMap((g) => g.stuck)).toEqual([]);
    for (const who of ['merab', 'shalva', 'gela']) {
      expect(by[who].door, who).toBe(true);
      expect(Object.entries(by[who].reached).filter(([, ok]) => !ok), who).toEqual([]);
      expect(by[who].room, who).toBeGreaterThan(40);
    }
    expect(by.merab.reached).toHaveProperty('swing');
    expect(by.shalva.reached).toHaveProperty('table');
    expect(by.gela.reached).toHaveProperty('sheet');
    // At hers there is the strip outside the gate, and that is all there is.
    expect(by.zhuzhuna.door).toBe(false);
    expect(by.zhuzhuna.reached).toEqual({ gate: true });
    expect(by.zhuzhuna.room).toBeLessThan(18);
  });

  test('have in the yard what whoever lives there would have, and it is all really there', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const out = {};
      for (const h of s.khoniHomes().filter((k) => k.who)) {
        const [C, S] = [Math.cos(h.yaw), Math.sin(h.yaw)];
        const found = new Set();
        for (let a = -h.w / 2 + 0.3; a < h.w / 2 - 0.2; a += 0.15) {
          for (let b = -h.d / 2 + 0.3; b < h.d / 2 - 0.2; b += 0.15) {
            const hit = s.khoniHit(h.x + a * C + b * S, h.z - a * S + b * C, 0.05);
            if (hit) found.add(hit.id);
          }
        }
        out[h.who] = { found: [...found], cars: h.cars, lamps: h.lamps.length, seats: h.seats?.length ?? 0 };
      }
      return out;
    });
    expect(r.merab.found).toEqual(expect.arrayContaining(['swing', 'line', 'tub', 'parked']));
    expect(r.shalva.found).toEqual(expect.arrayContaining(['table', 'bench', 'barrel', 'bottles', 'jar', 'grill']));
    expect(r.gela.found).toEqual(expect.arrayContaining(['workbench', 'engine', 'covered', 'tyres', 'parked']));
    expect(r.zhuzhuna.found).toEqual(expect.arrayContaining(['woodpile', 'pots']));
    // One table with room at it for the whole street; two lamps to work and to sit under.
    expect(r.shalva.seats).toBe(8);
    expect([r.shalva.lamps, r.gela.lamps, r.zhuzhuna.lamps]).toEqual([1, 1, 0]);
    // The soldier's is a jeep. Of the other two, one has its front wheels up on something.
    expect(r.merab.cars.map((c) => c.kind)).toEqual(['jeep']);
    expect(r.gela.cars.length).toBe(2);
    expect(r.gela.cars.filter((c) => c.pitch > 0.05).length).toBe(1);
  });

  test('are theirs: no stranger goes in, or waits at the gate with an errand', async ({ page }) => {
    await load(page);
    await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(0, 18)); });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const mine = s.khoniHomes().filter((h) => h.who);
      const inside = (h, { x, z }) => h.yard.reduce((in_, [a, b], i) => {
        const [c, d] = h.yard[(i + 1) % h.yard.length];
        return (b > z) !== (d > z) && x < ((c - a) * (z - b)) / (d - b) + a ? !in_ : in_;
      }, false);
      // An open gate has a line across it, and somebody making room for somebody else
      // on the pavement can have a foot over that. In is further than half a metre.
      const from = (h, { x, z }) => Math.min(...h.yard.map(([a, b], i) => {
        const [c, d] = h.yard[(i + 1) % h.yard.length];
        const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
        return Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z);
      }));
      const seen = new Set();
      let about = 0;
      for (let i = 0; i < 100; i += 1) {
        for (const p of s.khoniPeopleRun(4)) { about += 1; for (const h of mine) if (inside(h, p) && from(h, p) > 0.5) seen.add(`${h.who}: ${p.do}`); }
      }
      const { gates } = s.khoniWalks();
      const at = s.khoniPlaces().filter((p) => p.home);
      return {
        seen: [...seen], about: about / 100, theirs: at.filter((p) => p.theirs).map((p) => p.id).sort(), all: at.length,
        ids: mine.map((h) => `gate-${h.id}`).sort(), noFurther: gates.filter((g) => g.gate === g.door).map((g) => g.id), shut: mine.filter((h) => h.shut).map((h) => h.id),
      };
    });
    expect(r.about).toBeGreaterThan(20);
    expect(r.seen).toEqual([]);
    // An errand to one of them that is under way still has somewhere to go; there are no new ones.
    expect(r.theirs).toEqual(r.ids);
    expect(r.all).toBeGreaterThan(100);
    expect(r.noFurther).toEqual(r.shut);
  });
});
