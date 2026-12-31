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
           than the verge outside it. */
        const [C, S, step] = [Math.cos(h.yaw), Math.sin(h.yaw), 0.2];
        const key = (x, z) => `${Math.round((x - h.gate.x) / step)},${Math.round((z - h.gate.z) / step)}`;
        const been = new Set([key(h.gate.x, h.gate.z)]);
        const todo = [[h.gate.x, h.gate.z]];
        while (todo.length) {
          const [x, z] = todo.pop();
          for (const [a, b] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
            const [u, v] = [x + a, z + b];
            const [p, q] = [(u - h.x) * C - (v - h.z) * S, (u - h.x) * S + (v - h.z) * C];
            if (Math.abs(p) > h.w / 2 + 0.4 || Math.abs(q) > h.d / 2 + 1.5 || been.has(key(u, v)) || s.khoniHit(u, v, 0.24)) continue;
            been.add(key(u, v)); todo.push([u, v]);
          }
        }
        const near = ({ x, z }) => [...Array(9)].some((_, i) => been.has(key(x + ((i % 3) - 1) * step, z + (Math.floor(i / 3) - 1) * step)));
        return {
          who: h.who, room: been.size * step * step, door: near(h.door),
          // Where they stand, or get up to; and of hers, not the one that is at number 7.
          reached: Object.fromEntries(Object.entries(h.places).filter(([k, p]) => !p.up && k !== 'fence').map(([k, p]) => [k, near(p.stand)])),
          stuck: Object.entries(h.places).filter(([, p]) => !p.up && s.khoniHit(p.stand.x, p.stand.z, 0.24)).map(([k]) => k),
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
    expect(by.merab.reached).toHaveProperty('yellow');
    expect(by.shalva.reached).toHaveProperty('seat7');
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
        out[h.who] = { found: [...found], cars: h.cars, lamps: h.lamps.length, seats: Object.values(h.places).filter((p) => p.guest).length };
      }
      return out;
    });
    expect(r.merab.found).toEqual(expect.arrayContaining(['swing', 'line', 'flowers', 'arch', 'parked', 'stair']));
    expect(r.shalva.found).toEqual(expect.arrayContaining(['table', 'bench', 'barrel', 'jar', 'grill', 'stair', 'parked']));
    expect(r.gela.found).toEqual(expect.arrayContaining(['workbench', 'engine', 'covered', 'tyres', 'parked']));
    expect(r.zhuzhuna.found).toEqual(expect.arrayContaining(['woodpile', 'pots']));
    // One table with room at it for the whole street; two lamps to work and to sit under.
    expect(r.shalva.seats).toBe(9);
    expect([r.shalva.lamps, r.gela.lamps, r.zhuzhuna.lamps]).toEqual([1, 1, 0]);
    // The soldier's and Zurab's are white, both of them; of Gela's two one has its front wheels up on something.
    for (const who of ['merab', 'shalva']) expect(r[who].cars.map((c) => c.kind), who).toEqual(['saloon']);
    expect(r.gela.cars.length).toBe(2);
    expect(r.gela.cars.filter((c) => c.pitch > 0.05).length).toBe(1);
  });

  test('the soldier’s and Zurab’s are gone in at up their stairs, and not from under them', async ({ page }) => {
    test.setTimeout(240_000); await load(page); await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.khoniTrafficOut(true); });
    for (const [who, high] of [['merab', 1.64], ['shalva', 1.99]]) {
      const r = await page.evaluate(async ([k, name]) => {
        const s = window.Farm3DScene; const h = s.khoniHomes().find((q) => q.who === k); const { knock, up } = h.room; const near = () => { const p = s.farmerAt(); return Math.hypot(p.x - knock.x, p.z - knock.z); }; const frame = () => new Promise((d) => requestAnimationFrame(d));
        // Under it, by the wall, there is nothing to knock at; and if she is put up there it is the floor that she is on.
        const [a, b] = [Math.sin(h.yaw), Math.cos(h.yaw)]; s.putHerAt(h.gate.x + a * 1.2, h.gate.z + b * 1.2, h.yaw + Math.PI); await frame(); const below = [s.house().up, s.reachable()?.type ?? null];
        // Sent to the door from the street she takes the stair, a step at a time, and is let in there.
        // And looked at twenty times in each second of it, all in one go: once a picture was three steps at a time where there are few of those.
        s.goTo(knock.x, knock.z); const heights = [0]; for (let k = 0; k < 1200 && near() > 0.35; k += 1) { s.walkOn(0.05); const u = s.house().up; if (u !== heights.at(-1)) heights.push(u); }
        for (let i = 0; i < 20; i += 1) { s.walkOn(0.05); await frame(); } const at = { near: near(), up: s.house().up, label: s.reachable()?.label ?? s.reachable()?.name, type: s.reachable()?.type, id: s.reachable()?.id };
        await s.roomsReady(); const went = s.enter(`k-${k}`); const { room } = { room: s.interior()?.id }; s.leave(); await frame(); await frame();
        return { below, up, at, steps: heights.length, most: Math.max(...heights.slice(1).map((v, i) => Math.abs(v - heights[i]))), went, room, out: [near(), s.house().up], name };
      }, [who, who]);
      expect(r.below[0], who).toBe(0); expect(r.up, who).toBeCloseTo(high, 2); expect(r.at, who).toMatchObject({ type: 'enter', id: `k-${who}` }); expect(r.at.up, who).toBeCloseTo(high, 2); expect(r.at.near, who).toBeLessThan(0.5);
      expect(r.steps, who).toBeGreaterThan(6); expect(r.most, who).toBeLessThan(0.1); expect([r.went, r.room], who).toEqual([true, `k-${who}`]); expect(r.out[0], who).toBeLessThan(1); expect(r.out[1], who).toBeCloseTo(high, 2);
    }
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
        for (const p of s.khoniPeopleRun(4).filter((q) => !q.own)) { about += 1; for (const h of mine) if (inside(h, p) && from(h, p) > 0.5) seen.add(`${h.who}: ${p.do}`); }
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

/* ------------------------------------------------------------------------ */

const HOURS = { morning: 9.8, noon: 11.7, afternoon: 15.7, evening: 18.6, late: 23.8 };
/** In the street in front of number 7, at an hour of a day: 9 is a Tuesday and 7 a
    Sunday, and both of them dry. */
async function inTheStreet(page, { hour = 15.7, day = 9, at = [-4, 17], ...save } = {}) {
  await load(page, { hour, day, ...save });
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); });
  expect(await page.evaluate((p) => { const s = window.Farm3DScene; return s.putHerAt(...s.nino7At(...p)); }, at)).toBe(true);
  await page.evaluate(() => { window.Farm3DScene.khoniPeopleRun(30); });
}
const who = (page) => page.evaluate(() => Object.fromEntries(window.Farm3DScene.khoniPeopleRun(0.05).filter((p) => p.own).map((p) => [p.own, p])));
const memory = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).neighbours, SAVE_KEY);
/** Right up to one of them, turned to them. */
/* And with `speak`, spoken to in the same breath: on a slow machine there is time between
   the one and the other for somebody else to come by, who then answers. */
const upTo = (page, id, speak = false) => page.evaluate(([k, say]) => {
  const s = window.Farm3DScene;
  const p = s.khoniPeopleRun(0.05).find((q) => q.own === k);
  if (!p) return false;
  for (const r of [1.2, 1.5, 1.8, 2]) {
    for (let i = 0; i < 16; i += 1) {
      const a = p.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39;
      const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
      if (s.khoniHit(x, z, 0.3) || !s.putHerAt(x, z, Math.atan2(p.x - x, p.z - z))) continue;
      if (s.khoniLife().target?.what !== 'talk' || s.khoniLife().target.person !== p.id) continue;
      if (!say) return true;
      const t = s.reachable();
      s.townAct(t);
      return { button: t.label, ...s.khoniLife().said };
    }
  }
  return false;
}, [id, speak]);
const talk = async (page, id) => {
  const said = await upTo(page, id, true);
  expect(said, `up to ${id}`).toBeTruthy();
  return said;
};
const frames = (page, n = 3) => page.evaluate((k) => new Promise((done) => { const tick = () => (k-- > 0 ? requestAnimationFrame(tick) : done()); tick(); }), n);

test.describe('The neighbours: the people in them', () => {
  test('are always the same ones, each where the hour and the day would have them', async ({ page }) => {
    await inTheStreet(page);
    const found = await page.evaluate((hours) => {
      const s = window.Farm3DScene;
      const st = window.Farm3DBridge.getState();
      let [day, hour] = [9, 12];
      Object.defineProperty(st, 'hour', { get: () => hour, set() {}, configurable: true });
      Object.defineProperty(st, 'day', { get: () => day, set() {}, configurable: true });
      const homes = Object.fromEntries(s.khoniHomes().filter((h) => h.who).map((h) => [h.who, h]));
      const out = {};
      for (const [name, d] of [['tuesday', 9], ['sunday', 7]]) {
        for (const [when, h] of Object.entries(hours)) {
          [day, hour] = [d, h];
          out[`${name} ${when}`] = Object.fromEntries(s.khoniPeopleRun(45).filter((p) => p.own && p.do === 'own').map((p) => {
            const at = Object.values(homes).flatMap((k) => Object.entries(k.places).map(([q, v]) => [`${k.who}.${q}`, Math.hypot(v.x - p.x, v.z - p.z)])).sort((a, b) => a[1] - b[1])[0];
            return [p.own, at[1] < 0.3 ? at[0] : 'nowhere'];
          }));
        }
      }
      return out;
    }, HOURS);
    const line = { nestan: 'merab.line', tsiala: 'merab.bench' };
    const swings = { tako: 'merab.yellow', vato: 'merab.red' };
    // He is at work on a Tuesday, and the children at school; and on a Sunday the hammering goes on.
    expect(found['tuesday morning']).toEqual({ ...line, gela: 'gela.under', zhuzhuna: 'zhuzhuna.balcony' });
    expect(found['sunday morning']).toEqual({ ...line, merab: 'merab.boot', gela: 'gela.under', zhuzhuna: 'zhuzhuna.balcony' });
    expect(found['tuesday noon']).toEqual({ tsiala: 'merab.bench', gela: 'gela.hoist', zhuzhuna: 'zhuzhuna.balcony', shalva: 'shalva.gate' });
    expect(found['sunday noon']).toEqual({ ...found['tuesday noon'], merab: 'merab.path', ...swings });
    // Somebody is looking in over the fence.
    expect(found['tuesday afternoon']).toEqual({ ...swings, tsiala: 'merab.bench', gela: 'gela.under', zhuzhuna: 'zhuzhuna.fence', shalva: 'shalva.head' });
    expect(found['tuesday evening']).toMatchObject({ merab: 'merab.boot', nestan: 'merab.lawn', shalva: 'shalva.grill', gela: 'gela.bench' });
    for (const d of ['tuesday', 'sunday']) expect(found[`${d} late`]).toEqual({});
  });

  test('come out at their own doors and go in at them again, and never from nowhere while she looks', async ({ page }) => {
    await inTheStreet(page, { hour: 14.2, at: [2, 16.4] });
    // She looks over at their house, and the camera with her. No car stops for her where it would stand: it stayed at her shoulder until that was gone.
    await page.evaluate(() => {
      const s = window.Farm3DScene; s.khoniTrafficOut(true);
      const { house } = s.khoniHomes().find((h) => h.who === 'merab');
      const [x, z] = s.nino7At(2, 16.4);
      s.putHerAt(x, z, Math.atan2(house.x - x, house.z - z));
    });
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const home = s.khoniHomes().find((h) => h.who === 'merab'); const { bench } = home.places;
      /* It comes from the bus station, and close behind her, and then goes back as far as it
         has room for: so many pictures, which are half a second on one machine and ten on
         another. Until their bench is in it, and it has come to rest, nobody is looking at
         that, and then whoever comes out is simply there. */
      const { clientWidth, clientHeight } = document.getElementById('farmCanvas');
      const inIt = (eye) => { const p = s.onScreen(bench.x, 1.1, bench.z); return p.ahead && p.x > 0 && p.x < clientWidth && p.y > 0 && p.y < clientHeight && s.khoniClear({ x: bench.x, y: 1.1, z: bench.z }, eye) > 0.99; };
      let still = 0; let last = null;
      for (let i = 0; i < 300 && still < 4; i += 1) {
        await new Promise((q) => requestAnimationFrame(q));
        const { from } = s.khoniView();
        still = last && inIt(from) && Math.hypot(from.x - last.x, from.y - last.y, from.z - last.z) < 0.03 ? still + 1 : 0; last = from;
      }
      if (still < 4) { const p = s.onScreen(bench.x, 1.1, bench.z); return { looking: false, eye: last, her: s.farmerAt(), clear: s.khoniClear({ x: bench.x, y: 1.1, z: bench.z }, last), p, clientWidth, clientHeight }; }
      const st = window.Farm3DBridge.getState();
      let hour = 14.2;
      Object.defineProperty(st, 'hour', { get: () => hour, set() {}, configurable: true });
      const out = { looking: true, before: s.khoniPeopleRun(1).filter((p) => p.own === 'tsiala').length, from: null, sat: false, walked: 0, back: null };
      hour = 15.6;
      let was = null;
      for (let i = 0; i < 1200 && !out.sat; i += 1) {
        const p = s.khoniPeopleRun(0.05).find((q) => q.own === 'tsiala');
        if (p && !out.from) out.from = Math.hypot(p.x - home.door.x, p.z - home.door.z);
        if (p && was) out.walked = Math.max(out.walked, Math.hypot(p.x - was.x, p.z - was.z));
        out.sat = !!p?.seated; was = p;
      }
      hour = 21;
      for (let i = 0; i < 1600; i += 1) {
        const p = s.khoniPeopleRun(0.05).find((q) => q.own === 'tsiala');
        if (!p) { out.back = Math.hypot(was.x - home.door.x, was.z - home.door.z); break; }
        out.walked = Math.max(out.walked, Math.hypot(p.x - was.x, p.z - was.z)); was = p;
      }
      return out;
    });
    expect(r.looking, JSON.stringify(r)).toBe(true);
    expect(r.before).toBe(0);
    expect(r.sat).toBe(true);
    // Out through the doorway, there in steps, and in through it.
    expect(r.from).toBeLessThan(1.6);
    expect(r.walked).toBeLessThan(0.2);
    expect(r.back).toBeLessThan(1.6);
  });

  test('whoever is called away again the moment they have got somewhere simply goes', async ({ page }) => {
    /* They came to a place, had not quite taken it yet, and their hour was over: from then on they
       were on their way to a place that they had no more, and not one picture was drawn after that. */
    const wrong = []; page.on('console', (m) => { if (/farm:/.test(m.text())) wrong.push(m.text()); }); await inTheStreet(page, { hour: 8 });
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene; let hour = 8; Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => hour, set() {}, configurable: true }); s.khoniTrafficOut(true); const out = {};
      const of = (id, seconds = 0.05) => s.khoniPeopleRun(seconds, 0.05).find((p) => p.own === id);
      /* Who, in whose hour they are first, when they go somewhere else, and when they are to be home; and how long they have been there when they are called away. */
      for (const [id, one, two, home] of [['nestan', 9, 18, 21], ['zhuzhuna', 14, 15.5, 23], ['gela', 9, 12, 23]]) for (const after of [0, 0.1, 0.2, 0.3]) {
        hour = one; of(id, 40); hour = two; let was = null; let came = false; for (let i = 0; i < 1400 && !came; i += 1) { const p = of(id); came = p?.do === 'own' && was === 'walk'; was = p?.do; }
        if (after) of(id, after); hour = home; of(id, 60); (out[id] ??= []).push(came ? of(id)?.do ?? 'in' : 'never came');
      }
      return out;
    });
    expect(wrong).toEqual([]); for (const [id, all] of Object.entries(r)) expect(all, id).toEqual(['in', 'in', 'in', 'in']);
  });

  test('and if something is wrong with one of them the others do not stand still for it', async ({ page }) => {
    const wrong = []; page.on('console', (m) => { if (/farm:/.test(m.text())) wrong.push(m.text()); }); page.on('pageerror', (e) => wrong.push(`thrown: ${e.message}`));
    await page.route('**/people.js', async (r) => { const q = await r.fetch(); const text = await q.text(); const a = "    p.t += dt;\n"; expect(text.split(a)).toHaveLength(2); await r.fulfill({ response: q, body: text.replace(a, `${a}    if (window.ill && p.own === 'nestan') p.nobody.x = 0;\n`) }); });
    await inTheStreet(page, { hour: 18 });
    const r = await page.evaluate(() => { const s = window.Farm3DScene; const there = (id) => s.khoniPeopleRun(0.05).some((p) => p.own === id); const before = there('nestan'); window.ill = true; const all = s.khoniPeopleRun(3); const ill = all.some((p) => p.own === 'nestan'); window.ill = false; s.khoniPeopleRun(20); return { before, ill, others: all.length, after: there('nestan') }; });
    expect(r).toMatchObject({ before: true, ill: false, after: true }); expect(r.others).toBeGreaterThan(4); expect(wrong.length).toBeGreaterThan(0); expect(wrong.filter((q) => !/farm: nestan in the street/.test(q))).toEqual([]);
  });

  test('ask something the first time, and it can be answered in more ways than yes', async ({ page }) => {
    await inTheStreet(page);
    const said = await talk(page, 'gela');
    expect(said.name).toBe('Gela');
    expect(said.text).toContain('Sorry about the noise');
    await frames(page);
    const box = page.locator('#answers');
    await expect(box).toBeVisible();
    await expect(box.getByRole('button')).toHaveCount(3);
    // One thing at a time to press; and somebody who cannot see them is told what they are.
    await expect(page.locator('#actionPrompt')).toBeHidden();
    await expect(page.locator('#reachStatus')).toHaveText(/^You can say: 1, .* 2, .* 3, /);
    expect(await memory(page)).toEqual({}); // not met until there has been an answer
    await box.getByRole('button', { name: /under the sheet/ }).click();
    expect((await page.evaluate(() => window.Farm3DScene.khoniLife().said)).text).toContain('Eleven years');
    await frames(page);
    await expect(box).toBeHidden();
    expect((await memory(page)).gela).toEqual({ met: 9, last: 9, told: { first: 'sheet' } });

    // The same with a key; and walked away from, it is as if it had not been asked.
    await talk(page, 'tsiala');
    await frames(page);
    await expect(box).toBeVisible();
    await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-8, 17)); });
    await frames(page);
    await expect(box).toBeHidden();
    expect(await memory(page)).not.toHaveProperty('tsiala');
    expect((await talk(page, 'tsiala')).text).toContain('found your bed');
    await frames(page);
    await page.keyboard.press('1');
    expect((await memory(page)).tsiala.told).toEqual({ first: 'her' });
  });

  test('remember it the next day, and after a reload; and no two of them say the same', async ({ page }) => {
    await inTheStreet(page, { day: 10, neighbours: { gela: { met: 9, last: 9, told: { first: 'sheet' } }, tsiala: { met: 9, last: 9, told: { first: 'thanks' } } } });
    expect((await talk(page, 'gela')).text).toBe('You’ve been looking at the sheet again. Everybody does. It’s a good sheet.');
    expect((await memory(page)).gela.last).toBe(10);
    // Not the same thing twice in a row, and good morning only once.
    const more = [];
    for (let i = 0; i < 6; i += 1) more.push(await talk(page, 'gela'));
    for (let i = 1; i < more.length; i += 1) expect(more[i].text).not.toBe(more[i - 1].text);
    expect(more.every((w) => w.ka === null)).toBe(true);
    expect((await talk(page, 'tsiala')).text).toContain('tomato bed');
    await expect(page.locator('#answers')).toBeHidden();
    // Somebody she has not met is still a stranger.
    expect((await talk(page, 'shalva')).text).toContain('nothing in their hand');
  });

  test('look like who they are: a grandmother is one, and a child is a child', async ({ page }) => {
    await load(page);
    const figures = await page.evaluate(async () => {
      const { NEIGHBOURS } = await import('./neighbours.js');
      const { dress } = await import('./bodies.js');
      const { STYLE } = await import('./folk.js');
      const at = (now) => Object.fromEntries(Object.entries(NEIGHBOURS).map(([id, n]) => [id, dress(n.look(now), STYLE, now.season === 'winter').figure]));
      return { summer: at({ hour: 12, weekday: 6, season: 'summer', rain: 0 }), winter: at({ hour: 8, weekday: 2, season: 'winter', rain: 0 }), sorts: Object.fromEntries(Object.entries(NEIGHBOURS).map(([id, n]) => [id, n.look({ hour: 12, weekday: 6, season: 'summer', rain: 0 }).sort === n.sort])) };
    });
    expect(figures.summer).toEqual({ merab: 'gio', nestan: 'ana', tako: 'gogo', vato: 'bichi', tsiala: 'bebia', zhuzhuna: 'bebia', gela: 'zaza', shalva: 'papa', natela: 'bebia' });
    expect(figures.winter).toMatchObject({ nestan: 'eka', tako: 'zurab', vato: 'zurab', tsiala: 'bebia', zhuzhuna: 'bebia', shalva: 'papa' });
    expect(Object.values(figures.sorts)).toEqual(Array(9).fill(true));
  });

  test('have something to say on every kind of day, and nobody else has their names', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(async () => {
      const { NEIGHBOURS } = await import('./neighbours.js'); const { speak, reply } = await import('./sayings.js');
      const { buildTalk } = await import('./talk.js');
      const wrong = [];
      const lines = new Set();
      const farms = [{ hens: 0, cows: 0, sheep: 0, pigs: 0, dogs: 0, cats: 0, ripe: 0, rotten: 0, coins: 0 }, { hens: 3, cows: 1, sheep: 1, pigs: 1, dogs: 1, cats: 1, ripe: 6, rotten: 2, coins: 900 }];
      for (const id of Object.keys(NEIGHBOURS)) {
        const first = speak(id, { hour: 12, weekday: 2, season: 'summer', rain: 0, day: 3, farm: farms[0] }, null);
        if (!(first.answers?.length >= 2 && first.answers.length <= 3)) wrong.push(`${id}: ${first.answers?.length} answers`);
        for (const { key, label } of first.answers) {
          if (!reply(id, 'first', key)?.en || !label) wrong.push(`${id}: no reply to ${key}`);
          for (const season of ['spring', 'summer', 'autumn', 'winter']) {
            for (const hour of [8, 12, 19]) {
              for (const weekday of [0, 3]) {
                for (const rain of [0, 0.8]) {
                  for (const farm of farms) {
                    for (const last of [3, 2]) {
                      const w = speak(id, { hour, weekday, season, rain, day: 3, farm }, { met: 1, last, told: { first: key } });
                      if (!w?.en || /undefined|null|NaN/.test(w.en)) wrong.push(`${id} ${season} ${hour}: ${w?.en}`);
                      lines.add(w.en);
                    }
                  }
                }
              }
            }
          }
        }
        if (reply(id, 'first', 'nonsense') !== null || reply(id, 'never', 'thanks') !== null) wrong.push(`${id} answers anything`);
      }
      const names = Object.values(NEIGHBOURS).map((n) => n.name[0]);
      const said = new Set();
      const talk = buildTalk({ town: { walks: { doors: [], gates: [] }, centre: { places: [] }, placeName: () => null } });
      for (const sort of ['woman', 'man', 'bebia', 'papa', 'girl', 'boy']) for (let i = 1; i < 90; i += 1) said.add(talk.nameOf({ id: i, who: { sort } })[0]);
      return { wrong, lines: lines.size, shared: names.filter((n) => said.has(n)), known: said.size, names: new Set(names).size };
    });
    expect(r.wrong).toEqual([]);
    expect(r.lines).toBeGreaterThan(50);
    expect(r.known).toBe(46);
    expect(r.shared).toEqual([]);
    expect(r.names).toBe(9);
  });

  test('it is Tsiala who has the key, and it is Tsiala who goes home to her bench with nothing more to carry', async ({ page }) => {
    await load(page, { hour: 11, day: 1, story: { at: 'way', first: true } });
    await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(6, 16.6)); });
    await frames(page, 4);
    const waits = await page.evaluate(() => { const s = window.Farm3DScene; const all = s.khoniPeopleRun(12); const w = s.khoniLife().waiting; return { named: all.filter((p) => p.name === 'Tsiala').map((p) => p.id), w }; });
    expect(waits.named).toEqual([waits.w]); // one of her, at the gate
    await page.evaluate(() => { const s = window.Farm3DScene; const { waitingAt } = s.khoniLife(); for (const [a, b] of [[1.2, 0], [0, 1.2], [-1.2, 0], [0, -1.2]]) {
      // Looking at her: whoever nobody is looking at does not have to walk home.
      const to = Math.atan2(-a, -b); if (s.putHerAt(waitingAt.x + a, waitingAt.z + b, to)) { s.khoniStandBehind(waitingAt.x + a, waitingAt.z + b, to); break; }
    } });
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.khoniLife().target?.what)).toBe('key');
    await page.evaluate(() => { const s = window.Farm3DScene; s.townAct(s.reachable()); });
    const after = await page.evaluate((id) => {
      const s = window.Farm3DScene;
      const bench = s.khoniHomes().find((h) => h.who === 'merab').places.bench;
      for (let i = 0; i < 90; i += 1) {
        const all = s.khoniPeopleRun(1).filter((p) => p.name === 'Tsiala');
        if (all.length !== 1) return { all: all.length, i };
        if (all[0].seated) return { same: all[0].id === id, at: Math.hypot(all[0].x - bench.x, all[0].z - bench.z) };
      }
      return null;
    }, waits.w);
    expect(after?.same).toBe(true);
    expect(after.at).toBeLessThan(0.3);
  });

  test('are on the map by name, once she knows whose house it is', async ({ page }) => {
    await inTheStreet(page, { neighbours: { gela: { met: 9, last: 9, told: { first: 'sheet' } } } });
    const written = () => page.evaluate(() => new Promise((done) => {
      const all = new Set();
      const { fillText } = CanvasRenderingContext2D.prototype;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...at) { all.add(text); return fillText.call(this, text, ...at); };
      let n = 6;
      const tick = () => { n -= 1; if (n) requestAnimationFrame(tick); else { CanvasRenderingContext2D.prototype.fillText = fillText; done([...all]); } };
      tick();
    }));
    await page.locator('.town-map').click();
    const before = await written();
    expect(before).toEqual(expect.arrayContaining(['Farm house', 'Gela']));
    for (const name of ['Merab', 'Zurab', 'Zhuzhuna']) expect(before).not.toContain(name);
    // Whoever is told by one of a family knows the house, and it has one name.
    await page.keyboard.press('Escape');
    await page.evaluate(() => { window.Farm3DBridge.neighbours.told('tsiala', 'first', 'thanks'); });
    await page.locator('.town-map').click();
    const after = await written();
    expect(after).toContain('Merab');
    expect(after).not.toContain('Tsiala');
    expect(after).not.toContain('Zurab');
  });

  test('a save cannot make them remember what nobody could have said', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(() => {
      const { neighbours, ...save } = JSON.parse(JSON.stringify(window.Farm3DBridge.getState()));
      const as = (n) => window.migrateSave({ ...save, neighbours: n }).neighbours;
      return {
        none: as(undefined), wrong: [as(null), as('gela'), as([1]), as({ gela: null }), as({ gela: { met: 'x' } }), as({ gela: { met: 0 } }), as({ stranger: { met: 2 } })],
        kept: as({ gela: { met: 2, last: 5, told: { first: 'sheet' } } }),
        cleaned: as({ gela: { met: 4.7, last: 1, told: { first: '<b>', 'a b': 'x', ok: 'yes', n: 3 }, more: 1 }, merab: { met: 1 } }),
      };
    });
    expect(r.none).toEqual({});
    for (const w of r.wrong) expect(w).toEqual({});
    expect(r.kept).toEqual({ gela: { met: 2, last: 5, told: { first: 'sheet' } } });
    expect(r.cleaned).toEqual({ gela: { met: 4, last: 4, told: { ok: 'yes' } }, merab: { met: 1, last: 1, told: {} } });
  });
});

test.describe('The neighbours: what there is to say to them', () => {
  test('is clear of everything else on the screen, on any of them', async ({ page }) => {
    test.setTimeout(240_000); // which GitHub's slowest machine needs half of
    // The browser's part of it is the browser's: over the whole screen for real, a window is not to be had in another size.
    await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.resolve(); });
    await inTheStreet(page);
    const longest = await page.evaluate(async () => {
      const { NEIGHBOURS } = await import('./neighbours.js'); const { speak } = await import('./sayings.js');
      const all = Object.keys(NEIGHBOURS).map((id) => speak(id, { hour: 12, weekday: 2, season: 'summer', rain: 0, day: 3, farm: {} }, null).answers);
      return all.sort((a, b) => b.reduce((n, k) => n + k.label.length, 0) - a.reduce((n, k) => n + k.label.length, 0))[0];
    });
    expect(longest).toHaveLength(3);
    const wrong = [];
    for (const whole of [false, true]) {
      if (whole) await page.evaluate(() => document.getElementById('wholeBtn').click());
      for (const [width, height] of [[320, 568], [360, 740], [390, 844], [768, 1024], [568, 320], [740, 360], [844, 390], [1280, 720]]) {
        await page.setViewportSize({ width, height });
        await frames(page, 2);
        // Somebody speaking, and from as high up in the picture as can be, each side of it.
        for (const id of ['shalva', 'tsiala']) {
          expect(await upTo(page, id)).toBe(true);
          await page.evaluate(() => { const s = window.Farm3DScene; s.townAct(s.reachable()); });
          await frames(page, 3);
          wrong.push(...await page.evaluate(([list, size]) => {
            /* The longest there are, whoever it is. While somebody waits for an answer the button is
               for that and is put away; here nobody asked, and it may be about somebody else going by. */
            const button = document.getElementById('actionPrompt'); const waits = window.Farm3DScene.khoniLife().target?.what === 'answer';
            if (waits) window.waited = (window.waited ?? 0) + 1;
            if (waits && !button.hidden) return [`${size} the button is there, and so is a question`];
            window.Farm3DBridge.showPrompt(null); showAnswers([...list]);
            const seen = (el) => { if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return r.width && c.visibility !== 'hidden' && c.display !== 'none' ? r : null; };
            const over = (a, b) => a && b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
            const host = document.querySelector('.farm-scene').getBoundingClientRect();
            const out = [];
            const buttons = [...document.querySelectorAll('#answers button')];
            const others = ['.drive-stick', '.whole-btn', '.town-map', '.action-prompt', '.errand-note:not([hidden])', ...(document.body.classList.contains('whole') ? ['.topbar'] : [])];
            for (const [i, b] of buttons.entries()) {
              const r = seen(b);
              if (!r || r.height < 43.9) out.push(`${size} answer ${i + 1} is ${r?.height}`);
              if (r.left < host.left || r.right > host.right || r.top < host.top || r.bottom > host.bottom) out.push(`${size} answer ${i + 1} sticks out`);
              for (const o of others) for (const el of document.querySelectorAll(o)) if (over(r, seen(el))) out.push(`${size} answer ${i + 1} and ${o}`);
              for (const c of buttons.slice(i + 1)) if (over(r, seen(c))) out.push(`${size} answers over each other`);
            }
            const said = seen(document.querySelector('.speech-said'));
            if (!said) out.push(`${size} nothing is said`);
            for (const o of ['.town-map', ...(document.body.classList.contains('whole') ? ['.topbar'] : [])]) if (over(said, seen(document.querySelector(o)))) out.push(`${size} what is said and ${o}`);
            return out;
          }, [longest, `${width}x${height}${whole ? ' whole' : ''}`]));
          await page.evaluate(() => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(-8, 17)); });
          await frames(page, 2);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(await page.evaluate(() => window.waited)).toBeGreaterThan(8); // and somebody did ask
  });
});

test('a neighbour who is spoken to before the words have come says them when they have', async ({ page }) => {
  let send; const kept = new Promise((r) => { send = r; });
  await page.route('**/outthere.js*', async (route) => { await kept; await route.continue(); });
  // Not by inTheStreet(), which waits for all of it.
  await page.addInitScript(([k, v]) => { localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, makeSave({ day: 9, hour: 15.7 })]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(-4, 17)); s.khoniPeopleRun(30); });
  const did = await upTo(page, 'tsiala', true);
  expect(did.button).toMatch(/Tsiala/); expect(did.text).toBeUndefined();
  send();
  await expect.poll(() => page.evaluate(() => window.Farm3DScene.khoniLife().said?.name), { timeout: 30_000 }).toBe('Tsiala');
});
