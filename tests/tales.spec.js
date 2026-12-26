import { test, expect } from '@playwright/test';

/* What comes of knowing the neighbours: their stories, in parts, and what they
   ask for and do besides (tales.js). */

const SAVE_KEY = 'farmLife3dSave_v1';
const bed = (crop) => ({ crop, plantedAt: crop ? 1 : null, spoilsAt: null, rotten: false });
const makeSave = (more = {}) => ({
  coins: 100, day: 9, hour: 12, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => bed(null)), hurricanesSeen: 9,
  pasture: true, cows: [], chickens: [], sheep: [], nextAnimalId: 50,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  nextWolfRaidAt: Date.now() + 9e8, nextPestRaidAt: Date.now() + 9e8,
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(), ...more,
});
const met = (...ids) => Object.fromEntries(ids.map((id) => [id, { met: 8, last: 8, told: { first: 'thanks' } }]));
const tale = (part, more = {}) => ({ part, on: 8, at: { fault: 8 }, want: null, away: null, ...more });

async function load(page, save = {}) {
  await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, makeSave(save)]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => window.Farm3DScene.solidsReady());
}
/** In the street in front of number 7, on a dry day: 9 to 12 are a Tuesday to a Friday. */
async function inTheStreet(page, { hour = 18, ...save } = {}) {
  await load(page, { hour, ...save });
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(-4, 17)); });
  await itIs(page, { hour });
}
/** Another day, or another hour of it, and time for everybody to have got to where they are then. */
const itIs = (page, { hour, day = null }) => page.evaluate(([h, d]) => {
  const st = window.Farm3DBridge.getState();
  if (d) st.day = d;
  Object.defineProperty(st, 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
  window.Farm3DScene.khoniPeopleRun(40, 0.1);
}, [hour, day]);
const upTo = (page, id) => page.evaluate((k) => {
  const s = window.Farm3DScene;
  const p = s.khoniPeopleRun(0.05).find((q) => q.own === k);
  if (!p) return false;
  for (const r of [1.2, 1.5, 1.8, 2]) {
    for (let i = 0; i < 16; i += 1) {
      const a = p.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39;
      const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
      if (s.khoniHit(x, z, 0.3) || !s.putHerAt(x, z, Math.atan2(p.x - x, p.z - z))) continue;
      if (s.khoniLife().target?.what === 'talk' && s.khoniLife().target.person === p.id) return true;
    }
  }
  return false;
}, id);
/** Goes up to somebody: what the button says, and what they say. */
const talk = async (page, id) => {
  expect(await upTo(page, id), `up to ${id}`).toBe(true);
  return page.evaluate(() => { const s = window.Farm3DScene; const t = s.reachable(); s.townAct(t); return { button: t.label, ...s.khoniLife().said }; });
};
/** An armful out of the storehouse, with nothing of it left in the car. */
const armful = (page) => page.evaluate(() => { const { load: l } = window.Farm3DBridge; l.unloadCar(); return l.take(); });
const answer = (page, key) => page.evaluate((k) => { window.Farm3DScene.answer(k); return window.Farm3DScene.khoniLife().said.text; }, key);
const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.Farm3DBridge.getState())));
const toast = (page) => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
const frames = (page, n = 3) => page.evaluate((k) => new Promise((done) => { const tick = () => (k-- > 0 ? requestAnimationFrame(tick) : done()); tick(); }), n);

test.describe('Merab over the road', () => {
  test('sees to the fence, goes away for three days, and comes back to hear how it went', async ({ page }) => {
    await inTheStreet(page, { neighbours: met('merab', 'nestan'), tales: { merab: tale(0) }, inventory: { milk: 5, egg: 5, tomato: 9, carrot: 9 }, cows: [{ id: 1, state: 'hungry', feedAt: null }] });
    expect((await talk(page, 'merab')).text).toContain('tracks along your fence');
    expect(await answer(page, 'fence')).toContain('It’ll hold a week');
    let { tales } = await state(page);
    expect(tales.merab).toMatchObject({ part: 1, on: 9, fence: 16, at: { wolf: 9 } });

    // One part of it at a time: not on the day after, but on the one after that.
    await itIs(page, { hour: 18, day: 10 });
    expect((await talk(page, 'merab')).text).not.toContain('into the hills');
    await itIs(page, { hour: 18, day: 11 });
    expect((await talk(page, 'merab')).text).toContain('Would you look in on them?');
    await answer(page, 'course');
    expect((await state(page)).tales.merab).toMatchObject({ part: 2, on: 11, away: { from: 12, to: 14 } });

    // He is not there. Nestan is, and it is nothing, and then it is something.
    await itIs(page, { hour: 18, day: 12 });
    const there = await page.evaluate(() => window.Farm3DScene.khoniPeopleRun(0.05).map((p) => p.own).filter(Boolean));
    expect(there).toContain('nestan');
    expect(there).not.toContain('merab');
    const asks = await talk(page, 'nestan');
    expect(asks.text).toBe('Nothing, we need nothing! … Two of milk and three eggs, if you’ve got them. He always brings it home with him, and I’ve told the children he’s only late.');
    await answer(page, 'bring');
    expect((await state(page)).tales.merab.want).toEqual({ milk: 2, egg: 3 });

    // It is on the farm, and has to be fetched: what is at home is not along.
    const reminds = await talk(page, 'nestan');
    expect(reminds).toMatchObject({ button: '💬 Talk to Nestan', text: expect.stringContaining('Two of milk and three eggs.') });
    await frames(page, 4);
    await expect(page.locator('#errandNote')).toContainText('🥛 2/2 🥚 3/3 → Nestan');
    await armful(page);
    const { coins } = await state(page);
    const thanks = await talk(page, 'nestan');
    expect(thanks).toMatchObject({ button: '🧺 Give Nestan the 2🥛 3🥚', text: expect.stringContaining('You’re the round one') });
    let now = await state(page);
    expect([now.inventory.milk, now.inventory.egg, now.coins]).toEqual([3, 2, coins]); // and nothing for it
    expect(now.tales.merab).toMatchObject({ part: 3, on: 12, want: null });
    await frames(page, 4);
    await expect(page.locator('#errandNote')).toBeHidden();

    // Home on the fifteenth and not before, with something from the stables.
    await itIs(page, { hour: 18, day: 13 });
    expect(await upTo(page, 'merab')).toBe(false);
    const { compost } = now;
    await itIs(page, { hour: 15.7, day: 16 }); // the fifteenth is wet
    await itIs(page, { hour: 18, day: 16 });
    expect((await talk(page, 'merab')).text).toContain('Don’t open it indoors');
    expect(await answer(page, 'what')).toContain('Four horses’ worth');
    now = await state(page);
    expect(now.compost).toBe(compost + 6);
    expect(now.tales.merab.part).toBe(4);
  });

  test('keeps a wolf out with a fence for a week, or with a dog from the barracks', async ({ page }) => {
    await load(page, { neighbours: met('merab'), tales: { merab: tale(1, { fence: 12 }) }, chickens: [1, 2, 3].map((id) => ({ id, state: 'hungry', feedAt: null })) });
    const raid = (day) => page.evaluate((d) => { window.Farm3DBridge.getState().day = d; window.resolveWolfRaid(); return window.Farm3DBridge.getState().chickens.length; }, day);
    expect(await raid(9)).toBe(3);
    expect(await toast(page)).toContain('Merab’s boards held');
    expect(await raid(12)).toBe(3);
    expect(await raid(13)).toBe(2); // and after that it has found the hole
    // The dog comes having eaten, and is on watch from the first night.
    await page.evaluate(() => { const { neighbours, getState } = window.Farm3DBridge; getState().tales.merab.part = 0; neighbours.told('merab', 'wolf', 'dog', 'merab', { part: 1, give: { dog: 1 } }); });
    const { dogs } = await state(page);
    expect(dogs.map((d) => d.state)).toEqual(['producing']);
    expect(await raid(14)).toBe(2);
    expect(await raid(15)).toBe(2);
    // A dog is only spoken of where there is somewhere to keep one.
    const offers = await page.evaluate(async () => {
      const { speak } = await import('./neighbours.js');
      const n = { hour: 18, weekday: 2, rain: 0, season: 'summer', day: 9, farm: { can: [] }, tales: { merab: { part: 0, on: 8, at: {} } } };
      return [true, false].map((home) => speak('merab', { ...n, farm: { ...n.farm, home } }, { met: 8, last: 8, told: {} }).answers.map((a) => a.key));
    });
    expect(offers).toEqual([['fence', 'dog', 'wait'], ['fence', 'wait']]);
  });

  test('comes in at the gate, picks what is ripe bed after bed, and goes home', async ({ page }) => {
    const plots = ['wheat', 'corn', 'tomato', 'carrot', null, null, 'pumpkin', null].map(bed);
    await inTheStreet(page, { neighbours: met('merab'), tales: { merab: tale(4) }, plots: [...plots, ...Array.from({ length: 8 }, () => bed(null))] });
    expect((await talk(page, 'merab')).button).toBe('💬 Talk to Merab');
    expect(await answer(page, 'yes')).toContain('I know where you keep the crates');
    const went = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { lot } = s.nino7();
      const on = (p) => { const [a, b] = [p.x - lot.x, p.z - lot.z]; return [a * Math.cos(lot.yaw) - b * Math.sin(lot.yaw), a * Math.sin(lot.yaw) + b * Math.cos(lot.yaw)]; };
      const out = { through: 0, solid: 0, picked: [], rows: [], home: null };
      let before = null;
      for (let t = 0; t < 160; t += 0.1) {
        const p = s.khoniPeopleRun(0.1, 0.1).find((q) => q.own === 'merab');
        if (!p) break;
        const [x, z] = on(p);
        if (before && before.z > 12.1 && z <= 12.1) { out.through = x; out.open = s.nino7().gates.find((g) => !g.car).open; }
        const left = window.Farm3DBridge.getState().plots.filter((q) => q.crop).length;
        if (before && left !== before.left) { out.picked.push(left); out.rows.push([+x.toFixed(1), +z.toFixed(1)]); }
        if (s.khoniHit(p.x, p.z, 0.1)) out.solid += 1;
        if (before && z > 14 && out.picked.length && p.do === 'own') { out.home = [x, z]; break; }
        before = { x, z, left };
      }
      return out;
    });
    expect(went.through, 'in at the narrow gate').toBeGreaterThan(-7.45);
    expect(went.through).toBeLessThan(-6);
    expect(went.open, 'which opens for him').toBeGreaterThan(0.6);
    expect(went.solid).toBe(0);
    expect(went.picked).toEqual([4, 3, 2, 1, 0]); // one after another
    for (const [x, z] of went.rows) { expect(x).toBeCloseTo(-6.7, 0); expect(z).toBeLessThan(-8); }
    expect(new Set(went.rows.map(([, z]) => z)).size).toBe(2); // both of the rows with something in them
    expect(went.home).not.toBeNull();
    const { inventory, tales } = await state(page);
    expect(['wheat', 'corn', 'tomato', 'carrot', 'pumpkin'].every((k) => inventory[k] > 0)).toBe(true);
    // Once a day; and there is nothing left to offer to do either.
    expect(tales.merab.at.help).toBe(9);
    expect(await toast(page)).toMatch(/Merab has picked it all: |unlocked/);
  });

  test('has it done all the same, whether or not anybody is there to see it', async ({ page }) => {
    const plots = [...['wheat', 'corn', 'tomato'].map(bed), ...Array.from({ length: 13 }, () => bed(null))];
    await load(page, { neighbours: met('merab'), tales: { merab: tale(4) }, plots });
    await page.evaluate(() => window.Farm3DBridge.neighbours.told('merab', 'help', 'yes', 'merab', { pick: true }));
    expect((await state(page)).plots.filter((p) => p.crop).length).toBe(3);
    // Off the page before he has got there.
    await page.reload();
    await page.waitForFunction(() => !!window.Farm3DScene);
    const { plots: after, inventory } = await state(page);
    expect(after.filter((p) => p.crop).length).toBe(0);
    expect(inventory.wheat * inventory.corn * inventory.tomato).toBeGreaterThan(0);
  });

  test('saves half of what a storm would have had, if he is there and has been met', async ({ page }) => {
    await load(page, { day: 28 });
    const storm = (tales) => page.evaluate((t) => {
      const st = window.Farm3DBridge.getState();
      Object.assign(st, { tales: t, day: 28, barn: null });
      st.inventory.corn = 20; st.inventory.wheat = 9;
      window.resolveHurricane();
      return [st.inventory.corn, st.inventory.wheat];
    }, tales);
    expect(await storm({})).toEqual([0, 0]);
    expect(await storm({ merab: tale(2) })).toEqual([10, 4]);
    expect(await toast(page)).toContain('Merab got 14 of them under his own roof');
    expect(await storm({ merab: tale(2, { away: { from: 27, to: 29 } }) })).toEqual([0, 0]);
  });
});

test.describe('Zhuzhuna over the side street', () => {
  test('finds fault every few days; and it costs something to see to it, or something not to', async ({ page }) => {
    await inTheStreet(page, { hour: 14, day: 9, neighbours: met('zhuzhuna'), tales: { zhuzhuna: tale(2, { at: { fault: 6 } }) }, pigs: [{ id: 1, state: 'hungry', feedAt: null }], inventory: { corn: 10, egg: 4 } });
    const pays = () => page.evaluate(() => bazaarPrice('corn'));
    const usual = await pays();
    expect((await talk(page, 'zhuzhuna')).text).toContain('Your pig.');
    await expect(page.locator('#answers button')).toHaveText(['1🪣 I’ll see to it (8💰)', '2🥚 Would you like some eggs?', '3😐 It stays as it is']);
    const { coins } = await state(page);
    expect(await answer(page, 'see')).toBe('We’ll see if you do. I’ll be looking.');
    expect((await state(page)).coins).toBe(coins - 8);
    expect((await talk(page, 'zhuzhuna')).text).not.toContain('Your pig.'); // that was today's
    expect(await pays()).toBe(usual);

    // Three days on, and it is to stay as it is.
    await itIs(page, { hour: 14, day: 12 });
    expect((await talk(page, 'zhuzhuna')).text).toContain('Your pig.');
    await answer(page, 'stays');
    expect(await toast(page)).toContain('They pay a tenth less');
    const less = await pays();
    expect(less).toBeLessThan(usual);
    expect((await page.evaluate(() => { window.renderBazaar(); return document.getElementById('bazaarSays').textContent; }))).toContain('Zhuzhuna has been telling them about number 7');
    // By tomorrow they have something else to talk about.
    await page.evaluate(() => { window.Farm3DBridge.getState().day = 13; });
    expect((await state(page)).tales.zhuzhuna.gossip).toBe(12);
    expect(await page.evaluate(() => talkedOf())).toBe(false);

    // Eggs are small, and are worth some quiet.
    await page.evaluate(() => { const { getState, neighbours } = window.Farm3DBridge; getState().day = 15; neighbours.told('zhuzhuna', 'fault', 'eggs', 'zhuzhuna', { take: { egg: 2 }, quiet: 4 }); });
    const now = await state(page);
    expect([now.inventory.egg, now.tales.zhuzhuna.at.fault]).toEqual([2, 19]);
  });

  test('says so at the bazaar if nobody comes to hear it, but not before it was said', async ({ page }) => {
    await load(page, { day: 9, neighbours: met('zhuzhuna'), tales: { zhuzhuna: tale(2, { at: { fault: 8 } }) } });
    const on = (day) => page.evaluate((d) => { const st = window.Farm3DBridge.getState(); st.day = d; window.updateNeighbours(); const { gossip = null, nagged = null } = st.tales.zhuzhuna; return [nagged, gossip]; }, day);
    expect(await on(10)).toEqual([null, null]);
    expect(await on(11)).toEqual([11, null]);
    expect(await toast(page)).toContain('Zhuzhuna has something to say about number 7');
    expect(await on(12)).toEqual([11, null]);
    expect(await on(13)).toEqual([11, 13]);
    expect(await on(14)).toEqual([11, 13]); // and it begins again from there
    expect(await on(16)).toEqual([16, 13]);
    // Somebody who has been away for a fortnight is told again first.
    expect(await on(30)).toEqual([30, 13]);
  });

  test('wants five carrots, and pays for them; and then shouts at a wolf, some nights', async ({ page }) => {
    await inTheStreet(page, { hour: 14, day: 10, neighbours: met('zhuzhuna'), tales: { zhuzhuna: tale(0) }, inventory: { carrot: 7 }, chickens: [1, 2, 3].map((id) => ({ id, state: 'hungry', feedAt: null })) });
    expect((await talk(page, 'zhuzhuna')).text).toBe('Carrots. Five. And not the small ones. I’ve seen the small ones.');
    await answer(page, 'sale');
    // An armful has them in it, whatever is dearer.
    await page.evaluate(() => { window.Farm3DBridge.getState().inventory.pumpkin = 60; });
    await armful(page);
    expect(await page.evaluate(() => window.Farm3DBridge.load.arms().find((g) => g.key === 'carrot')?.qty)).toBe(5);
    const { coins } = await state(page);
    const thanks = await talk(page, 'zhuzhuna');
    expect(thanks).toMatchObject({ button: '🧺 Give Zhuzhuna the 5🥕', text: 'They’re small. Here. Five coins, and that’s four too many.' });
    let now = await state(page);
    expect([now.inventory.carrot, now.coins, now.tales.zhuzhuna.part]).toEqual([2, coins + 5, 1]);
    await itIs(page, { hour: 14, day: 12 });
    expect((await talk(page, 'zhuzhuna')).text).toContain('I shouted at it. Not for your sake.');
    await answer(page, 'thanks');
    now = await state(page);
    expect(now.tales.zhuzhuna.part).toBe(2);
    // One night in two, and never by day.
    const raid = (hour, roll) => page.evaluate(([h, r]) => {
      const st = window.Farm3DBridge.getState();
      Object.defineProperty(st, 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
      const { random } = Math; Math.random = () => r;
      window.resolveWolfRaid();
      Math.random = random;
      return st.chickens.length;
    }, [hour, roll]);
    expect(await raid(23, 0.3)).toBe(3);
    expect(await toast(page)).toContain('Zhuzhuna has seen a wolf off');
    expect(await raid(23, 0.7)).toBe(2);
    expect(await raid(12, 0.3)).toBe(1);
  });
});

test.describe('What somebody is waiting for', () => {
  test('is on the map and in the note, and can be left for another day', async ({ page }) => {
    await inTheStreet(page, { neighbours: met('merab', 'nestan'), tales: { merab: tale(2, { want: { milk: 2, egg: 3 } }) }, inventory: { milk: 1 } });
    await frames(page, 4);
    const note = page.locator('#errandNote');
    await expect(note).toContainText('🥛 1/2 🥚 0/3 → Nestan');
    await expect(note).toContainText('Over the road');
    await note.locator('.errand-drop').click();
    await expect(note).toBeHidden();
    expect((await state(page)).tales.merab).toMatchObject({ part: 2, want: null });
    // And she asks again, another day.
    await itIs(page, { hour: 18, day: 10 });
    expect((await talk(page, 'nestan')).text).toContain('Nothing, we need nothing!');
    await answer(page, 'not');
    expect((await talk(page, 'nestan')).text).not.toContain('Nothing, we need nothing!');
  });

  test('begins with having met them, also in a save from before there was any of it', async ({ page }) => {
    await load(page, { day: 9, neighbours: met('merab', 'tsiala'), tales: { zhuzhuna: tale(1), merab: 'nonsense' } });
    const { tales } = await state(page);
    expect(tales).toEqual({ merab: { part: 0, on: 8, at: {}, want: null, away: null } }); // not the one she has not met
    // Meeting the grandmother is not it, and meeting Zhuzhuna is.
    const after = await page.evaluate(() => { const { neighbours, getState } = window.Farm3DBridge; neighbours.told('nestan', 'first', 'thanks', 'merab'); neighbours.told('zhuzhuna', 'first', 'sorry', 'zhuzhuna'); return getState().tales; });
    expect(after.zhuzhuna).toEqual({ part: 0, on: 9, at: { fault: 9 }, want: null, away: null });
    expect(after.merab.on).toBe(8);
  });

  test('is kept, and nothing is that a story could not have written', async ({ page }) => {
    const good = { part: 2, on: 8, at: { wolf: 8, away: 8 }, want: { milk: 2 }, away: { from: 9, to: 11 }, fence: 15 };
    await load(page, { neighbours: met('merab', 'zhuzhuna'), tales: {
      merab: good,
      zhuzhuna: { part: -4, on: 'x', at: { 'a b': 3, fault: 7, hm: null }, want: { gold: 4, carrot: 900, egg: 1.5 }, away: { from: 9, to: 2 }, gossip: 'yes' },
      __proto__: { part: 3 },
    } });
    await page.evaluate(() => window.saveState());
    const kept = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).tales, SAVE_KEY);
    expect(kept.merab).toEqual(good);
    expect(kept.zhuzhuna).toEqual({ part: 0, on: 8, at: { fault: 7 }, want: null, away: null });
  });

  test('has an answer to everything, and every answer has something said to it', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(async () => {
      const { TALES, TURNS, faultWith } = await import('./tales.js');
      const { NEIGHBOURS, reply, speak } = await import('./neighbours.js');
      const wrong = [];
      const deeds = new Set();
      let n = 0;
      const farms = [
        { hens: 0, cows: 0, sheep: 0, pigs: 0, dogs: 0, cats: 0, ripe: 0, rotten: 0, coins: 0, eggs: 0, can: ['tomato', 'carrot'], home: false },
        { hens: 3, cows: 1, sheep: 1, pigs: 1, dogs: 1, cats: 1, ripe: 6, rotten: 2, coins: 900, eggs: 4, can: ['milk', 'egg', 'tomato', 'carrot'], home: true },
      ];
      const say = (id, now, ask) => {
        const w = speak(id, now, { met: 1, last: now.day, told: {} });
        const at = `${id} ${ask}`;
        if (w.ask !== ask) { wrong.push(`${at}: asks ${w.ask}`); return; }
        if (!w.en || /undefined|null|NaN|\[object/.test(w.en)) wrong.push(`${at}: ${w.en}`);
        if (!(w.answers.length >= 2 && w.answers.length <= 3)) wrong.push(`${at}: ${w.answers.length} answers`);
        for (const { key, label } of w.answers) {
          const said = reply(id, ask, key, now);
          n += 1;
          if (!said?.en || !label || label.length > 34) wrong.push(`${at} ${key}: ${label}`);
          for (const k of Object.keys(said.deed)) deeds.add(k);
        }
      };
      for (const farm of farms) {
        const now = { hour: 15, weekday: 2, rain: 0, season: 'summer', day: 20, farm, has: {} };
        for (const [home, parts] of Object.entries(TALES)) parts.forEach((p, part) => say(p.by, { ...now, tales: { [home]: { part, on: 10, at: { fault: 20 } } } }, p.ask));
        for (const [id, turns] of Object.entries(TURNS)) for (const q of turns) say(id, { ...now, farm: { ...farm, ripe: 6 }, tales: { [NEIGHBOURS[id].home]: { part: 99, on: 10, at: {} } } }, q.ask);
      }
      const faults = [{ rotten: 1, pigs: 1 }, { pigs: 1, hens: 2 }, { hens: 2, dogs: 1 }, { dogs: 1 }, {}].map((farm) => faultWith({ farm }));
      return { wrong, n, deeds: [...deeds].sort(), faults };
    });
    expect(r.wrong).toEqual([]);
    expect(r.n).toBeGreaterThan(30);
    expect(r.faults).toEqual(['rot', 'pig', 'hens', 'dog', 'light']);
    // Everything an answer can do is something script.js knows how to.
    for (const deed of r.deeds) expect(['part', 'want', 'give', 'take', 'guard', 'away', 'gossip', 'pick', 'quiet']).toContain(deed);
  });
});
