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
  // There is one place for what has just happened, and the next thing takes it.
  await page.evaluate(() => { const show = window.showToast; window.toldSoFar = []; window.showToast = (m) => { window.toldSoFar.push(m); show(m); }; });
}
/** In the street in front of number 7, on a dry day: 9 to 12 are a Tuesday to a Friday. */
async function inTheStreet(page, { hour = 18, ...save } = {}) {
  await load(page, { hour, ...save });
  await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(-4, 17)); });
  await itIs(page, { hour });
}
/** Somewhere else about number 7, and whoever sees it with her: what is not looked at goes otherwise. */
const standAt = (page, u, v) => page.evaluate(async (to) => { const s = window.Farm3DScene; s.putHerAt(...s.nino7At(...to)); const at = s.farmerAt(); for (let i = 0; i < 300; i += 1) { await new Promise((r) => requestAnimationFrame(r)); const now = s.khoniView().to; if (i > 5 && Math.hypot(now.x - at.x, now.z - at.z) < 0.5) break; } }, [u, v]);
/** Another day, or another hour of it, and time for everybody to have got to where they are then. */
const itIs = (page, { hour, day = null }) => page.evaluate(([h, d]) => {
  const st = window.Farm3DBridge.getState();
  if (d) st.day = d;
  st.subsidiesPaid = 1e6; // what every morning brings comes at the next tick, and that may be between two looks at the purse
  Object.defineProperty(st, 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
  window.Farm3DScene.khoniPeopleRun(40, 0.1);
}, [hour, day]);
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
/** Goes up to somebody: what the button says, and what they say. */
const talk = async (page, id) => {
  const said = await upTo(page, id, true);
  expect(said, `up to ${id}`).toBeTruthy();
  return said;
};
/** An armful out of the storehouse, with nothing of it left in the car. */
const armful = (page) => page.evaluate(() => { const { load: l } = window.Farm3DBridge; l.unloadCar(); return l.take(); });
const answer = (page, key) => page.evaluate((k) => { window.Farm3DScene.answer(k); return window.Farm3DScene.khoniLife().said.text; }, key);
const state = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.Farm3DBridge.getState())));
/** What has been said since it was last asked: there is room for one at a time, and another may have come after it. */
const toast = (page) => page.evaluate(() => { const from = window.toldUpTo ?? 0; window.toldUpTo = window.toldSoFar.length; return window.toldSoFar.slice(from).join(' | '); });
/** How often something has been said, since the page was opened. */
const toldOf = (page, what) => page.evaluate((w) => window.toldSoFar.filter((m) => m.includes(w)).length, what);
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
    expect((await talk(page, 'merab')).text).toContain('the goat'); await answer(page, 'not'); // he has time for that one, then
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
      const { speak } = await import('./sayings.js');
      const n = { hour: 18, weekday: 2, rain: 0, season: 'summer', day: 9, farm: { can: [] }, tales: { merab: { part: 0, on: 8, at: {} } } };
      return [true, false].map((home) => speak('merab', { ...n, farm: { ...n.farm, home } }, { met: 8, last: 8, told: {} }).answers.map((a) => a.key));
    });
    expect(offers).toEqual([['fence', 'dog', 'wait'], ['fence', 'wait']]);
  });

  test('comes in at the gate, picks what is ripe bed after bed, and goes home', async ({ page }) => {
    const plots = ['wheat', 'corn', 'tomato', 'carrot', null, null, 'pumpkin', null].map(bed);
    await inTheStreet(page, { neighbours: met('merab'), tales: { merab: tale(4) }, plots: [...plots, ...Array.from({ length: 8 }, () => bed(null))] });
    expect((await talk(page, 'merab')).button).toBe('💬 Talk to Merab');
    // Said yes to and watched in the same breath: he is at the gate in four seconds, and a slow machine may take that long to ask.
    const went = await page.evaluate(() => {
      const s = window.Farm3DScene; s.answer('yes'); const { text } = s.khoniLife().said;
      const { lot } = s.nino7();
      const on = (p) => { const [a, b] = [p.x - lot.x, p.z - lot.z]; return [a * Math.cos(lot.yaw) - b * Math.sin(lot.yaw), a * Math.sin(lot.yaw) + b * Math.cos(lot.yaw)]; };
      const out = { text, through: 0, solid: 0, picked: [], rows: [], home: null };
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
    expect(went.text).toContain('I know where you keep the crates'); expect(went.through, 'in at the narrow gate').toBeGreaterThan(-7.45);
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

/** Waits until an evening at a table is over. The clock goes on after it. */
const over = (page, hour) => expect.poll(() => page.evaluate((h) => { const now = window.Farm3DBridge.getState().hour - h; return now >= 0 && now < 1; }, hour), { timeout: 20000 }).toBe(true);
/** The hour as it is, and not held still by `itIs`. */
const letGo = (page, hour) => page.evaluate((h) => { const st = window.Farm3DBridge.getState(); delete st.hour; Object.defineProperty(st, 'hour', { value: h, writable: true, enumerable: true, configurable: true }); }, hour);

test.describe('Gela, next door', () => {
  test('has the bonnet open, and the car is quicker for it', async ({ page }) => {
    await inTheStreet(page, { hour: 18, neighbours: met('gela'), tales: { gela: tale(0, { on: 7 }) } }); // he waits two days with it
    const fastest = () => page.evaluate(() => window.Farm3DScene.carPulls());
    const before = await fastest();
    expect((await talk(page, 'gela')).text).toContain('Your grandmother’s car');
    expect(await answer(page, 'yes')).toContain('two bolts over');
    expect((await state(page)).tales.gela).toMatchObject({ part: 1, tuned: 9 });
    expect(await fastest() / before).toBeCloseTo(1.15, 5);
  });

  test('wants three things, from three places, and then it starts, on a Sunday at six', async ({ page }) => {
    await inTheStreet(page, { hour: 18, day: 10, neighbours: met('gela', 'merab', 'shalva'), tales: { gela: tale(1), merab: tale(4, { on: 10 }), shalva: tale(0, { on: 10 }) } });
    await talk(page, 'gela');
    await answer(page, 'look');
    await frames(page, 4);
    const note = page.locator('#errandNote');
    await expect(note).toContainText('0/3');
    await expect(note).toContainText('Gela');
    expect((await talk(page, 'gela')).text).toBe('No hurry! It’s only been eleven years. The belt’s at Merab’s, the hinge is on Zurab’s gate, and the plug’s in Farm City, at the hardware.');
    expect((await talk(page, 'merab')).text).toContain('A belt? On my shelf');
    await answer(page, 'take');
    expect(await toast(page)).toContain('2 to go');
    expect((await talk(page, 'shalva')).text).toContain('But if I give it to you, the gate shuts!');
    await answer(page, 'open');
    await frames(page, 4);
    await expect(note).toContainText('2/3');
    await expect(note).toContainText('Farm City, the hardware');
    // The third is over a counter, and costs something.
    const at = await page.evaluate(() => {
      const st = window.Farm3DBridge.getState();
      const press = () => { window.showPrompt({ type: 'counter', distance: 0 }); const label = document.getElementById('actionPrompt').textContent; window.runPrompt(); return label; };
      st.coins = 5; const poor = press(); const after = [st.coins, st.tales.gela.seek.plug];
      st.coins = 50; const rich = press();
      return { poor, after, rich, coins: st.coins, plug: st.tales.gela.seek.plug };
    });
    expect(at).toMatchObject({ poor: expect.stringContaining('Buy the plug for Gela'), after: [5, 0], coins: 38, plug: 1 });
    const gives = await talk(page, 'gela');
    expect(gives).toMatchObject({ button: '🔧 Give Gela all three', text: expect.stringContaining('would you put it down for me'.replace('would', 'Would')) });
    expect((await state(page)).tales.gela).toMatchObject({ part: 2, on: 10 });
    expect((await state(page)).coins).toBe(38);
    await frames(page, 4);
    await expect(note).toBeHidden();
    // The next Sunday is the fourteenth. It is heard by whoever is awake at six.
    await itIs(page, { hour: 6.2, day: 13 });
    await page.evaluate(() => window.updateNeighbours());
    expect((await state(page)).tales.gela.started).toBeUndefined();
    await itIs(page, { hour: 6.2, day: 14 });
    await page.evaluate(() => window.updateNeighbours());
    await page.evaluate(() => window.updateNeighbours());
    expect(await toldOf(page, 'Six in the morning, on a Sunday')).toBe(1);
    await itIs(page, { hour: 18, day: 14 });
    expect((await talk(page, 'gela')).text).toContain('Then I let her run for an hour');
    expect(await answer(page, 'drive')).toContain('I’d drive her if there were somebody to fetch');
    expect((await state(page)).tales.gela.part).toBe(3);
  });

  test('is at it on some nights, and it costs an hour and a half of the morning, unless he is asked', async ({ page }) => {
    await inTheStreet(page, { hour: 21, day: 12, neighbours: met('gela'), tales: { gela: tale(3) } }); // a Friday
    const night = (day, hour) => page.evaluate(([d, h]) => {
      const st = window.Farm3DBridge.getState();
      delete st.hour; Object.assign(st, { day: d, hour: h });
      const loud = window.Farm3DBridge.neighbours.about().loud;
      const sun = wakeHour();
      window.passTheNight();
      return { loud, late: Math.round(Math.abs(st.hour - sun) * 10) / 10, day: st.day };
    }, [day, hour]);
    // Sunday, Tuesday and Friday; also when it is past midnight already.
    const nights = [];
    for (let d = 14; d <= 20; d += 1) nights.push((await night(d, 23)).late);
    expect(nights).toEqual([1.5, 0, 1.5, 0, 0, 1.5, 0]);
    expect(await night(15, 1)).toEqual({ loud: true, late: 1.5, day: 15 });
    expect(await night(16, 1)).toEqual({ loud: false, late: 0, day: 16 });
    // And if he is asked, not.
    await itIs(page, { hour: 21, day: 19 });
    await page.evaluate(() => window.updateNeighbours());
    expect(await toldOf(page, 'He would stop for tonight, if he were asked')).toBeGreaterThan(0);
    expect((await talk(page, 'gela')).text).toContain('You’ve come about the noise');
    await answer(page, 'stop');
    expect(await page.evaluate(() => window.Farm3DBridge.neighbours.about().loud)).toBe(false);
    expect((await night(19, 23)).late).toBe(0);
    expect((await night(26, 23)).late).toBe(1.5); // for that night
  });

  test('is not heard before he has been met', async ({ page }) => {
    await load(page, { day: 14, hour: 22 });
    expect(await page.evaluate(() => { window.updateNeighbours(); return window.Farm3DBridge.neighbours.about().loud; })).toBe(false);
    expect(await toldOf(page, 'Gela')).toBe(0);
  });
});

test.describe('Zurab, and his table', () => {
  test('always asks; and a lemonade costs an evening, and a glass the morning as well', async ({ page }) => {
    await inTheStreet(page, { hour: 19.5, day: 9, neighbours: met('shalva'), tales: { shalva: tale(0) } });
    expect((await talk(page, 'shalva')).text).toContain('What’ll you have with it?');
    await expect(page.locator('#answers button')).toHaveText(['1🍋 A lemonade', '2🍷 A glass of the red', '3👋 Not tonight']);
    // Not tonight, and nothing comes of it but that he asks again.
    expect(await answer(page, 'not')).toContain('tonight we’ll drink to you');
    expect((await state(page))).toMatchObject({ hour: 19.5, sober: 0, tales: { shalva: { part: 0 } } });

    await itIs(page, { hour: 19.5, day: 10 });
    await talk(page, 'shalva');
    await letGo(page, 19.5);
    await answer(page, 'lemonade');
    await over(page, 22.5);
    const { sober, tales } = await state(page);
    expect([sober, tales.shalva.part, tales.shalva.table]).toEqual([0, 1, 10]);
    const wakes = () => page.evaluate(() => { const st = window.Farm3DBridge.getState(); const sun = wakeHour(); window.passTheNight(); return Math.round(Math.abs(st.hour - sun) * 10) / 10; });
    expect(await wakes()).toBe(0);

    // Four evenings later there is a chair again; and this time it is the red.
    await itIs(page, { hour: 19.5, day: 13 });
    expect((await talk(page, 'shalva')).text).not.toMatch(/What’ll you have|What can I give you/);
    await itIs(page, { hour: 19.5, day: 15 });
    expect((await talk(page, 'shalva')).text).toMatch(/What’ll you have|What can I give you/);
    await letGo(page, 19.5);
    await answer(page, 'glass');
    await over(page, 22.5);
    // Nobody drives after it.
    const car = () => page.evaluate(() => { window.showPrompt({ type: 'car', distance: 1, load: 0 }); return window.runPrompt(); });
    expect(await car()).toBe(false);
    expect(await toast(page)).toContain('Not after a glass. The car stays where it is until 0');
    expect(await wakes()).toBe(3);
    expect(await page.evaluate(() => window.Farm3DBridge.getState().day)).toBe(16);
    expect(await page.evaluate(() => notDriving())).toBe(false);
  });

  test('stands at the gate with a bottle, one morning in two, until somebody has said something to it', async ({ page }) => {
    await inTheStreet(page, { hour: 10, day: 9, neighbours: met('shalva'), tales: { shalva: tale(1) } });
    const where = (day, hour) => page.evaluate(([d, h]) => {
      const st = window.Farm3DBridge.getState(); st.day = d;
      Object.defineProperty(st, 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
      const s = window.Farm3DScene;
      for (let k = 0; k < 90; k += 1) s.khoniPeopleRun(1, 0.1);
      const p = s.khoniPeopleRun(0.05).find((q) => q.own === 'shalva');
      if (!p) return null;
      const { lot } = s.nino7(); const [a, b] = [p.x - lot.x, p.z - lot.z];
      return [a * Math.cos(lot.yaw) - b * Math.sin(lot.yaw), a * Math.sin(lot.yaw) + b * Math.cos(lot.yaw)].map((v) => Math.round(v * 10) / 10);
    }, [day, hour]);
    await standAt(page, -2, -9); expect(await where(9, 10)).toBeNull(); // the day after, he is still thinking about it
    expect(await where(10, 10)).toEqual([-8.1, 15.3]);
    await expect.poll(async () => (await state(page)).tales.shalva.called).toBe(10); // and it is said, once
    expect(await toldOf(page, 'It is Zurab, and he has something behind his back')).toBe(1);
    expect(await where(11, 10)).toBeNull();
    // Nobody comes out of a house while somebody is watching its door.
    await standAt(page, -4, 17); expect(await where(12, 10)).toBeNull();
    expect((await state(page)).tales.shalva.called).toBe(10); // so there is nobody to be told of either
    await standAt(page, -2, -9); expect(await where(12, 10)).toEqual([-8.1, 15.3]);
    const says = await talk(page, 'shalva');
    expect(says.text).toContain('Have you got two glasses?');
    await answer(page, 'busy');
    expect((await state(page)).tales.shalva).toMatchObject({ part: 2, on: 12 });
    expect(await where(14, 10)).toBeNull();
  });

  test('presses the grapes in the autumn, and only then', async ({ page }) => {
    await inTheStreet(page, { hour: 14, day: 12, neighbours: met('shalva'), tales: { shalva: tale(2) } });
    const { speaks, coins } = await page.evaluate(async () => {
      const { speak } = await import('./sayings.js');
      const n = { hour: 14, weekday: 5, rain: 0, day: 12, farm: { can: [] }, tales: { shalva: { part: 2, on: 8, at: {} } } };
      return { speaks: ['spring', 'summer', 'autumn', 'winter'].map((season) => speak('shalva', { ...n, season }, { met: 8, last: 8, told: {} }).ask ?? null), coins: window.Farm3DBridge.getState().coins };
    });
    expect(speaks).toEqual(['drink', 'drink', 'grapes', 'drink']); // what there is to do comes before what there is to drink
    await letGo(page, 14);
    await page.evaluate(async () => { const { reply } = await import('./sayings.js'); const { deed } = reply('shalva', 'grapes', 'yes', { tales: {} }); window.Farm3DBridge.neighbours.told('shalva', 'grapes', 'yes', 'shalva', deed); });
    await over(page, 18);
    const now = await state(page);
    expect([now.coins - coins, now.tales.shalva.part, now.tales.shalva.jar]).toEqual([90, 3, 12]);
  });
});

test.describe('What Merab tells of the army, and what Zurab drinks to', () => {
  test('goes on for as long as somebody says something to it, and nobody hears one twice before they have heard them all', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(async () => {
      const { ARMY, CALLS, TOASTS, onCard, turnOf } = await import('./yarns.js'); const { reply, speak } = await import('./sayings.js');
      const wrong = []; const heard = { army: 0, toast: 0 }; const n = () => ({ hour: 14, weekday: 0, rain: 0, season: 'summer', day: 20, bag: {}, farm: { ripe: 0, can: [] }, has: {}, heard: { ...heard }, tales: { merab: { part: 99, on: 9, at: {} }, shalva: { part: 99, on: 9, at: {} } } });
      const look = (w, where) => { if (!w?.en || w.en.length > 215 || /undefined|null|NaN/.test(w.en)) wrong.push(`${where}: ${w?.en?.length} ${w?.en}`); if (w?.answers && !(w.answers.length >= 2 && w.answers.length <= 3)) wrong.push(`${where}: ${w.answers.length} answers`); for (const a of w?.answers ?? []) if (a.label.length > 30) wrong.push(`${where}: ${a.label}`); };
      const say = (who, ask, key, where) => { const w = reply(who, ask, key, n()); look(w, where); if (w?.deed.heard) heard[w.deed.heard] += 1; return w; };
      // All of his, one after another, without going away in between: and the eleventh is the first.
      const told = []; let w = speak('merab', n(), { met: 1, last: 20, told: {} }); look(w, 'he begins'); const asks = w.ask; let key = 'go';
      for (let k = 0; k <= ARMY.length; k += 1) {
        const all = [w.en]; w = say('merab', w.ask, key, `tale ${k}`); all.push(w.en); const off = reply('merab', w.ask, 'off', n()); if (!off || off.answers || off.deed.heard) wrong.push(`tale ${k} does not let one go`);
        while (Object.hasOwn(Object.fromEntries(w.answers.map((a) => [a.key, 1])), 'then')) { w = say('merab', w.ask, 'then', `tale ${k}`); all.push(w.en); }
        told.push(all); w = say('merab', w.ask, 'more', `after tale ${k}`);
      }
      // And his toasts, with either of the two in the glass.
      const toasts = []; for (let k = 0; k <= TOASTS.length; k += 1) { const what = k % 2 ? 'glass' : 'lemonade'; let t = speak('shalva', n(), { met: 1, last: 20, told: {} }); if (t.answers.map((a) => a.key).join() !== 'glass,lemonade,not') wrong.push('he does not ask'); t = say('shalva', t.ask, what, what); const all = []; let deed = {}; while (t.answers) { t = say('shalva', t.ask, 'then', what); all.push(t.en); deed = t.deed; } toasts.push([all, deed.wine ?? 0, deed.spend]); }
      return { wrong, asks, told, all: ARMY.map(([, a, more]) => [a, ...more]), toasts, drinks: TOASTS.map(([, , more]) => more), heard, when: [[10.9, 0], [11, 0], [17.9, 0], [18, 0], [21, 0], [14, 0.8]].map(([hour, rain]) => CALLS.shalva.ask.when({ ...n(), hour, rain }, { at: {} })), junk: ['x', -3, 1.5, null].map((v) => turnOf('merab', { army: v })[0]), card: onCard('merab', { army: 1 }), text: JSON.stringify([ARMY, TOASTS]) };
    });
    expect(r.wrong).toEqual([]); expect(r.asks).toBe('yarn');
    expect(r.told).toEqual([...r.all, r.all[0]]); expect(r.all.length).toBe(10); expect(r.toasts.map(([t]) => t)).toEqual([...r.drinks, r.drinks[0]]); for (const [i, [all, wine, spend]] of r.toasts.entries()) { expect(all.at(-1)).toMatch(/Gaumarjos[!.]$/); expect([wine, spend]).toEqual([i % 2 ? 3 : 0, 1]); }
    expect(r.heard).toEqual({ army: 11, toast: 9 }); expect(r.when).toEqual([false, true, true, false, false, false]); // from eleven to six, when it is dry
    expect(new Set(r.junk).size).toBe(1); expect(r.card.length).toBe(5); expect(r.card[1]).toBe(`“${r.all[1][0]}”`);
    expect(r.text).not.toMatch(/\b(gun|rifle|shoot|shot|kill|enem|weapon|bomb|war)\b/i); // it is about the rain, and about a goat
  });

  test('is told in his yard, bit by bit, and is counted when it has been told to the end', async ({ page }) => {
    await inTheStreet(page, { hour: 12, day: 13, neighbours: met('merab'), tales: { merab: tale(5) } });
    const { ask, first } = await page.evaluate(async () => { const { ARMY } = await import('./yarns.js'); return { ask: ARMY.map(([, a]) => a), first: ARMY[0][2] }; });
    expect((await talk(page, 'merab')).text).toBe(ask[0]); await expect(page.locator('#answers button')).toHaveText(['1🎖️ Tell me!', '2🙂 Another time']);
    expect(await answer(page, 'go')).toBe(first[0]); await expect(page.locator('#answers button')).toHaveCount(2); expect(await answer(page, 'then')).toBe(first[1]); expect((await state(page)).kept.army ?? 0).toBe(0);
    await expect(page.locator('#answers button')).toHaveCount(2); expect(await answer(page, 'then')).toBe(first[2]); expect((await state(page)).kept.army).toBe(1);
    await expect(page.locator('#answers button')).toHaveText(['1😄 Have you got another?', '2👏 That was a good one']); expect(await answer(page, 'more')).toBe(ask[1]); expect(await answer(page, 'not')).toContain('It’ll keep'); await expect(page.locator('#answers button')).toHaveCount(0);
    // He does not begin again the same day; and the next day it is with the next one. What he was told in between is not in the save as an answer.
    expect((await talk(page, 'merab')).text).not.toBe(ask[1]); await itIs(page, { hour: 12, day: 14 }); expect((await talk(page, 'merab')).text).toBe(ask[1]);
    const { neighbours, tales } = await state(page); expect(neighbours.merab.told).toEqual({ first: 'thanks', yarn: 'go' }); expect(Object.keys(tales.merab.at).sort()).toEqual(['fault', 'yarn']);
  });

  test('goes with a glass, or with a lemonade, or not now; and by day it is an hour, and no evening', async ({ page }) => {
    await inTheStreet(page, { hour: 14, day: 9, neighbours: met('shalva'), tales: { shalva: tale(3) } });
    expect((await talk(page, 'shalva')).text).toMatch(/What|What’ll/); await expect(page.locator('#answers button')).toHaveText(['1🍷 A small glass, then', '2🍋 A lemonade, please', '3👋 Not now, thank you']);
    expect(await answer(page, 'not')).toContain('Not now!'); expect(await state(page)).toMatchObject({ hour: 14, sober: 0 }); await expect(page.locator('#answers button')).toHaveCount(0);
    // Once a day; and a lemonade costs the hour, and nothing else.
    expect((await talk(page, 'shalva')).text).not.toMatch(/What’ll you have|pour you|put in it/); await itIs(page, { hour: 14, day: 10 }); await talk(page, 'shalva'); await letGo(page, 14);
    await answer(page, 'lemonade'); await answer(page, 'then'); await answer(page, 'then'); expect((await state(page)).hour).toBeLessThan(14.4); expect(await answer(page, 'then')).toMatch(/Gaumarjos!$/); await over(page, 15);
    let now = await state(page); expect([now.kept.toast, now.sober, now.tales.shalva.table ?? null, now.tales.shalva.late ?? null]).toEqual([1, 0, null, null]);
    // And with a glass nobody drives for three hours; but there is a chair in the evening all the same.
    await itIs(page, { hour: 14, day: 11 }); await talk(page, 'shalva'); await letGo(page, 14); await answer(page, 'glass'); expect(await answer(page, 'cheers')).toContain('Gela’s'); await over(page, 15);
    now = await state(page); expect(now.kept.toast).toBe(1); expect(now.sober).toBeGreaterThan(11 * 24 + 16.9); expect(now.sober).toBeLessThan(11 * 24 + 17.6); expect(await page.evaluate(() => notDriving())).toBe(true);
    await itIs(page, { hour: 19, day: 11 }); expect((await talk(page, 'shalva')).text).toMatch(/What’ll you have|What can I give you/); expect(await page.evaluate(() => notDriving())).toBe(false);
  });

  test('he calls from his table to the street as well, and not to the back of somebody who cannot see him', async ({ page }) => {
    test.setTimeout(180_000); await inTheStreet(page, { hour: 9, day: 13, neighbours: met('shalva'), tales: { shalva: tale(3) } });
    const turned = (away) => page.evaluate(async (back) => {
      const s = window.Farm3DScene; s.khoniTrafficOut(true); window.calls ??= []; const [x, z] = s.nino7At(-18, 19); const { x: a, z: b } = window.his ?? s.khoniHomes().find((h) => h.who === 'shalva').house;
      const yaw = Math.atan2(a - x, b - z) + (back ? Math.PI : 0); s.putHerAt(x, z, yaw); s.khoniStandBehind(x, z, yaw); const { clientWidth: w, clientHeight: h } = document.getElementById('farmCanvas'); const seen = () => { const q = s.onScreen(a, 1.4, b); return q.ahead && q.x > 20 && q.x < w - 20 && q.y > 20 && q.y < h - 20; };
      const from = performance.now(); let n = 0; while ((seen() === back || n < 10) && performance.now() - from < 30_000) { await new Promise((d) => requestAnimationFrame(d)); n += 1; } return seen();
    }, away);
    const called = (soon) => page.evaluate(async (will) => { const is = () => [...document.querySelectorAll('.speech-passing')].filter((b) => !b.hidden && (!will || b.style.visibility !== 'hidden') && b.textContent.includes('Come in, a small one!')).length; const until = performance.now() + (will ? 30_000 : 2500); while (performance.now() < until && !(will && is())) await new Promise((d) => requestAnimationFrame(d)); return is(); }, soon);
    // Before eleven he does not. Then her back is to him; and the call is not gone for the day.
    expect(await turned(true)).toBe(false); await itIs(page, { hour: 14, day: 13 });
    const far = await page.evaluate(() => { const s = window.Farm3DScene; const p = s.khoniPeople().who.find((q) => q.own === 'shalva'); const her = s.farmerAt(); window.his = { x: p.x, z: p.z }; return Math.hypot(p.x - her.x, p.z - her.z); });
    expect(far).toBeGreaterThan(9); expect(far).toBeLessThan(20); expect(await called(false)).toBe(0);
    expect(await turned(false)).toBe(true); expect(await called(true)).toBe(1);
  });

  test('and both call out to whoever goes past on foot, once a day', async ({ page }) => {
    test.setTimeout(180_000);
    await load(page, { hour: 12, day: 13, neighbours: met('merab', 'shalva'), tales: { merab: tale(5), shalva: tale(3) } });
    // Everything that is called to her in passing, from the first on: she may be near enough to one of them before she has gone anywhere.
    await page.evaluate(() => { const s = window.Farm3DScene; window.calls = []; s.board(); s.travel('khoni'); s.alight(); new MutationObserver((all) => { for (const m of all) if (m.target.classList?.contains('speech-passing') && m.addedNodes.length) window.calls.push(m.target.lastElementChild.textContent); }).observe(document.body, { childList: true, subtree: true }); s.putHerAt(...s.nino7At(-4, 17)); });
    await itIs(page, { hour: 12, day: 13 });
    /* Stands for two seconds somewhere five to eight metres off with him in the picture, or until he has called if he is going to: how often he has by then. */
    const past = (id, will = false) => page.evaluate(async ([k, soon]) => {
      const s = window.Farm3DScene; const p = s.khoniPeopleRun(0.05).find((q) => q.own === k); if (!p) return 'nobody'; let there = false;
      for (let r = 4.5; r < 8 && !there; r += 0.7) for (let i = 0; i < 16 && !there; i += 1) { const [x, z] = [p.x + Math.sin(i * 0.39) * r, p.z + Math.cos(i * 0.39) * r]; const eye = { x: x + ((x - p.x) / r) * 6, y: 3.2, z: z + ((z - p.z) / r) * 6 }; there = !s.khoniHit(x, z, 0.3) && s.khoniClear({ x: p.x, y: 1.5, z: p.z }, eye) > 0.95 && s.putHerAt(x, z, Math.atan2(p.x - x, p.z - z)); }
      const { clientWidth: w, clientHeight: h } = document.getElementById('farmCanvas'); const seen = () => { const q = s.onScreen(p.x, 1.5, p.z); return q.ahead && q.x > 20 && q.x < w - 20 && q.y > 20 && q.y < h - 20; };
      const from = performance.now(); while (!seen() && performance.now() - from < 30_000) await new Promise((d) => requestAnimationFrame(d)); if (!seen()) return 'not in the picture';
      const times = () => window.calls.filter((c) => c === { shalva: 'Neighbour! Come in, a small one!', merab: 'Have I told you the one about …?' }[k]).length;
      const until = performance.now() + (soon ? 30_000 : 2500); while (performance.now() < until && !(soon && times())) await new Promise((d) => requestAnimationFrame(d)); return there ? times() : 'nowhere to stand';
    }, [id, will]);
    expect([await past('shalva', true), await past('merab', true), await past('shalva'), await past('merab')]).toEqual([1, 1, 1, 1]);
    // The next day again; but not to somebody who has been asked in already.
    await standAt(page, -2, -9); await page.evaluate(() => { window.calls.length = 0; }); await itIs(page, { hour: 12, day: 14 }); await talk(page, 'shalva'); await answer(page, 'not'); expect([await past('shalva'), await past('merab', true)]).toEqual([0, 1]);
  });
});

test.describe('Something out of the bag, for one of them', () => {
  const four = { neighbours: met('merab', 'nestan', 'gela', 'shalva', 'zhuzhuna'), tales: { merab: tale(99, { at: { fault: 8, fence: 9 } }), gela: tale(99), shalva: tale(99), zhuzhuna: tale(99) } };
  const bag = (page) => page.evaluate(() => ({ ...window.Farm3DBridge.getState().bag }));
  /** Whoever it is, wherever they are just now: what they ask, and what they say to an answer. */
  const give = (page, id, key) => page.evaluate(async ([who, k]) => {
    const { NEIGHBOURS } = await import('./neighbours.js'); const { speak, reply } = await import('./sayings.js'); const { neighbours, daySkyState } = window.Farm3DBridge; const now = { hour: daySkyState().hour, season: 'summer', rain: 0, ...neighbours.now() }; const w = speak(who, now, { met: 8, last: 8, told: {} });
    if (!w.answers || !w.ask?.startsWith('gift')) return { ask: w.ask ?? null };
    const said = reply(who, w.ask, k, now); neighbours.told(who, w.ask, k, NEIGHBOURS[who].home, said.deed); return { ask: w.ask, said: said.en };
  }, [id, key]);

  test('what she has cooked: each of them has a word about each dish, and thanks her in their own way, once a day', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { soup: 4, pie: 2, mchadi: 1 } });
    const said = await page.evaluate(async () => {
      const { RECIPES } = await import('./recipes.js'); const { speak, reply } = await import('./sayings.js'); const { neighbours } = window.Farm3DBridge; const out = [];
      for (const who of ['merab', 'nestan', 'gela', 'shalva', 'zhuzhuna']) for (const r of RECIPES) { const now = { hour: 12, season: 'summer', rain: 0, ...neighbours.now(), bag: { loaf: 1, [r.id]: 1 } }; const w = speak(who, now, { met: 8, last: 8, told: {} }); const a = reply(who, w.ask, 'give', now); out.push([who, r.id, w.ask, w.en, a?.en, a?.deed.gift, Object.keys(a?.deed ?? {}).length]); }
      return out;
    });
    expect(said.length).toBeGreaterThanOrEqual(35); for (const [who, id, ask, en, thanks, gift, more] of said) expect([ask, en.length > 20, thanks.length > 20, gift, more > 1], `${who} ${id}`).toEqual(['giftcooked', true, true, id, true]); expect(new Set(said.map((s) => s[3])).size).toBe(said.length);
    for (const who of ['merab', 'gela', 'shalva', 'zhuzhuna']) expect((await give(page, who, 'give')).ask, who).toBe('giftcooked'); expect((await give(page, 'nestan', 'give')).ask).not.toBe('giftcooked'); // once to each house
    // In the order of the cookery book; and what they did for it.
    expect(await bag(page)).toEqual({ soup: 1, pie: 2, churchkhela: 2 }); const { tales } = await state(page); expect(tales.merab.fence).toBe(9 + 4); expect(tales.zhuzhuna.at.fault).toBe(9 + 5);
    expect((await give(page, 'merab', 'give')).ask).not.toBe('giftcooked'); await itIs(page, { hour: 12, day: 10 }); expect((await give(page, 'nestan', 'give')).said).toContain('the onions'); expect(await bag(page)).toEqual({ pie: 2, churchkhela: 3 });
    await itIs(page, { hour: 12, day: 11 }); expect((await give(page, 'merab', 'keep')).said).toContain('at the window'); expect((await bag(page)).pie).toBe(2);
  });

  test('is asked about, and given, and each of them does something for it', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { cakes: 2, wine: 1, loaf: 1 }, tales: { ...four.tales, zhuzhuna: tale(99, { at: { fault: 3 }, gossip: 9 }) } });
    const price = () => page.evaluate(() => bazaarPrice('tomato'));
    const low = await price();
    // To her face, and by the buttons: what she has seen today she has not seen.
    const her = await talk(page, 'zhuzhuna'); expect(her.text).toContain('I can see that it’s a box'); await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('#answers button')].map((b) => b.textContent))).toEqual(['1🎁 They’re for you', '2🙂 It’s for somebody else']);
    expect(await answer(page, 'give')).toContain('They’re not stale'); expect(await bag(page)).toEqual({ cakes: 1, wine: 1, loaf: 1 });
    expect(await price()).toBeGreaterThan(low); const { tales } = await state(page); expect(tales.zhuzhuna.at.fault).toBe(9 + 8); expect(tales.zhuzhuna.gossip).toBeUndefined();
    // A jug to him, and nobody goes away from there with empty hands.
    expect(await give(page, 'shalva', 'give')).toMatchObject({ ask: 'giftwine' }); expect(await bag(page)).toEqual({ cakes: 1, loaf: 1, churchkhela: 3 });
    expect(await give(page, 'merab', 'give')).toMatchObject({ ask: 'giftcakes' }); expect((await state(page)).tales.merab.fence).toBe(9 + 6); expect(await bag(page)).toEqual({ loaf: 1, churchkhela: 3 });
    // And nobody asks about somebody's loaf.
    for (const id of ['merab', 'nestan', 'gela', 'shalva', 'zhuzhuna']) expect((await give(page, id, 'give')).ask?.startsWith('gift') ?? false, id).toBe(false);
  });

  test('flowers are for any of them, and the book about the goat is for the house with the children', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { flowers: 3 } });
    expect(await give(page, 'gela', 'give')).toMatchObject({ ask: 'giftflowers', said: expect.stringContaining('look at them') }); expect((await bag(page)).flowers).toBe(2);
    expect(await give(page, 'shalva', 'give')).toMatchObject({ ask: 'giftflowers' }); expect(await give(page, 'zhuzhuna', 'give')).toMatchObject({ ask: 'giftflowers', said: expect.stringContaining('a decent thing') });
    // Two of them have the children, and each is asked about both, the one thing and then the other.
    for (const id of ['merab', 'nestan']) { const all = []; await page.evaluate(() => Object.assign(window.Farm3DBridge.getState().bag, { flowers: 1, book: 1 })); for (const day of [10, 11]) { await itIs(page, { hour: 18, day }); all.push((await give(page, id, 'give')).ask); } expect(all.sort(), id).toEqual(['giftbook', 'giftflowers']); }
    const { flowers, book, ...back } = await bag(page); expect([flowers, book]).toEqual([undefined, undefined]); expect(back.churchkhela).toBeGreaterThan(0);
  });

  test('Tsiala’s socks, and a ball that has come back over the fence', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { socks: 3, ball: 2 }, tales: { ...four.tales, zhuzhuna: tale(99, { at: { fault: 3 }, gossip: 9 }) } });
    expect(await give(page, 'gela', 'give')).toMatchObject({ ask: 'giftsocks', said: expect.stringContaining('Four evenings') }); expect((await state(page)).tales.gela.hush).toBe(9 + 3);
    expect(await give(page, 'shalva', 'give')).toMatchObject({ ask: 'giftsocks' }); expect(await give(page, 'zhuzhuna', 'give')).toMatchObject({ ask: 'giftsocks', said: expect.stringContaining('They’re not wrong') });
    const { tales } = await state(page); expect(tales.zhuzhuna.at.fault).toBe(9 + 9); expect(tales.zhuzhuna.gossip).toBeUndefined(); expect(await bag(page)).toEqual({ ball: 2, churchkhela: 3 });
    // The ball is for the house that it came from, to either of them; and nobody else asks what it is.
    expect(await give(page, 'merab', 'give')).toMatchObject({ ask: 'giftball' }); expect((await state(page)).tales.merab.fence).toBe(9 + 6);
    for (const id of ['gela', 'shalva', 'zhuzhuna']) expect((await give(page, id, 'give')).ask, id).not.toBe('giftball');
    // One house asks about the same thing once in a day, whichever of them it is.
    expect((await give(page, 'nestan', 'give')).ask).not.toBe('giftball'); await itIs(page, { hour: 18, day: 10 });
    expect(await give(page, 'nestan', 'give')).toMatchObject({ ask: 'giftball', said: expect.stringContaining('From memory') }); expect(await bag(page)).toEqual({ churchkhela: 5 });
  });

  test('is for somebody else, and stays in the bag, and is asked about again tomorrow', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { cakes: 1 } });
    expect((await give(page, 'nestan', 'keep')).said).toContain('before the children see it'); expect(await bag(page)).toEqual({ cakes: 1 });
    expect((await give(page, 'nestan', 'give')).ask).not.toBe('giftcakes');
    await itIs(page, { hour: 18, day: 10 }); expect((await give(page, 'nestan', 'give')).said).toContain('take these with you'); expect(await bag(page)).toEqual({ churchkhela: 2 });
  });

  test('puts Gela’s hammer down for four nights', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { cakes: 1 } });
    // Which nights he would be at it: a fortnight of them, looked at from the evening of each.
    const nights = () => page.evaluate(() => { const st = window.Farm3DBridge.getState(); const was = st.day; const out = []; for (let d = 9; d < 23; d += 1) { st.day = d; if (window.Farm3DBridge.neighbours.about().loud) out.push(d); } st.day = was; return out; });
    await itIs(page, { hour: 23.5, day: 9 }); const before = await nights(); expect(before.some((d) => d < 13)).toBe(true); expect(before.some((d) => d >= 13)).toBe(true);
    expect((await give(page, 'gela', 'give')).said).toContain('I’ll leave it there a few days'); expect(await nights()).toEqual(before.filter((d) => d >= 13));
  });

  test('has the whole bazaar pay a tenth more for three days, and there was a seventh', async ({ page }) => {
    await inTheStreet(page, { ...four, bag: { oldwine: 2 } });
    const price = (day) => page.evaluate((d) => { const st = window.Farm3DBridge.getState(); const was = st.day; st.day = d; const p = ['tomato', 'milk', 'egg', 'pumpkin'].map((k) => bazaarPrice(k)); st.day = was; return p; }, day);
    const were = await Promise.all([9, 10, 11, 12].map(price)); expect((await give(page, 'shalva', 'give')).said).toContain('The sixth!');
    const are = await Promise.all([9, 10, 11, 12].map(price)); expect(are[3]).toEqual(were[3]);
    for (const i of [0, 1, 2]) are[i].forEach((p, k) => { expect(Math.abs(p - were[i][k] * 1.1)).toBeLessThan(1.06); expect(p).toBeGreaterThan(were[i][k]); }); // in whole coins
    expect(await page.evaluate(() => window.toldSoFar.filter((m) => m.includes('a tenth more there, for 3 days')).length)).toBe(1);
    await itIs(page, { hour: 18, day: 14 }); expect((await give(page, 'shalva', 'give')).said).toContain('A seventh!'); expect((await state(page)).tales.shalva.praise).toBe(16); expect(await bag(page)).toEqual({});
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

  /* The words come later than the map does (howfar.js): what is known without them has to be so. */
  test('is waiting for the same in both places: where it is told, and where only the map is made', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(async () => {
      const { TALES } = await import('./tales.js'); const { PIECES, SHORT, WAITS, sought, wanted } = await import('./howfar.js');
      const waits = {}; for (const [home, parts] of Object.entries(TALES)) parts.forEach((p, i) => { if (p.thanks && p.ask !== 'pieces') (waits[home] ??= {})[i] = p.by; });
      const gela = (part, seek) => sought({ gela: { part, seek } });
      return { waits, WAITS, short: TALES.gela.findIndex((p) => p.ask === 'pieces'), SHORT, all: gela(SHORT, { belt: 0, hinge: 0, plug: 0 }), two: gela(SHORT, { belt: 1, hinge: 0, plug: 1 }), done: gela(SHORT, Object.fromEntries(Object.keys(PIECES).map((k) => [k, 1]))), over: gela(SHORT + 1, { belt: 1, hinge: 1, plug: 1 }),
        want: wanted({ merab: { part: 2, want: { milk: 2 } }, zhuzhuna: { part: 0, want: null }, gela: { part: 1, want: { egg: 1 } } }) };
    });
    expect(r.WAITS).toEqual(r.waits); expect(r.SHORT).toBe(r.short);
    expect(r.all).toEqual({ have: 0, at: ['merab', 'shalva', null] }); expect(r.two).toEqual({ have: 2, at: ['shalva'] }); expect(r.done).toEqual({ have: 3, at: ['gela'] }); expect(r.over).toBeNull();
    expect(r.want).toEqual([{ home: 'merab', by: 'nestan', want: { milk: 2 } }]);
  });

  test('has an answer to everything, and every answer has something said to it', async ({ page }) => {
    await load(page);
    const r = await page.evaluate(async () => {
      const { TALES, TURNS, faultWith } = await import('./tales.js');
      const { NEIGHBOURS } = await import('./neighbours.js'); const { reply, speak } = await import('./sayings.js');
      const wrong = [];
      const deeds = new Set();
      let n = 0;
      const farms = [
        { hens: 0, cows: 0, sheep: 0, pigs: 0, dogs: 0, cats: 0, ripe: 0, rotten: 0, coins: 0, eggs: 0, can: ['tomato', 'carrot'], home: false },
        { hens: 3, cows: 1, sheep: 1, pigs: 1, dogs: 1, cats: 1, ripe: 6, rotten: 2, coins: 900, eggs: 4, can: ['milk', 'egg', 'tomato', 'carrot'], home: true },
      ];
      // What there has to be for each of them to come up at all.
      const pieces = { tales: { gela: { part: 1, on: 10, at: {}, seek: { belt: 0, hinge: 0, plug: 0 } } } };
      const so = { starts: { weekday: 0 }, giftcooked: { bag: { soup: 1 } }, giftcakes: { bag: { cakes: 1 } }, giftflowers: { bag: { flowers: 1 } }, giftbook: { bag: { book: 1 } }, gifthoney: { bag: { honey: 1 } }, giftsocks: { bag: { socks: 1 } }, giftball: { bag: { ball: 1 } }, giftwine: { bag: { wine: 1 } }, giftoldwine: { bag: { oldwine: 1 } }, giftseventh: { bag: { oldwine: 1 }, tales: { shalva: { part: 0, on: 1000, at: {}, praise: 13 } } }, evening: { hour: 19 }, bottle: { hour: 10 }, grapes: { season: 'autumn' }, yarn: { tales: { merab: { part: 99, on: 10, at: { help: 20 } } } }, table: { hour: 19 }, noise: { loud: true }, belt: pieces, hinge: pieces };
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
        for (const [home, parts] of Object.entries(TALES)) parts.forEach((p, part) => say(p.by, { ...now, ...so[p.ask], tales: { [home]: { part, on: 10, at: { fault: 20 } } } }, p.ask));
        for (const [id, turns] of Object.entries(TURNS)) for (const [i, q] of turns.entries()) say(id, { ...now, ...so[q.ask], farm: { ...farm, ripe: 6 }, tales: { [NEIGHBOURS[id].home]: { part: 99, on: 10, at: {}, ...(turns[i - 1]?.ask === q.ask && { praise: 5 }), ...(id === 'nestan' && { away: { from: 19, to: 21 } }) }, ...so[q.ask]?.tales } }, q.ask);
      }
      const faults = [{ rotten: 1, pigs: 1 }, { pigs: 1, hens: 2 }, { hens: 2, dogs: 1 }, { dogs: 1 }, {}].map((farm) => faultWith({ farm }));
      // And each of them has something of their own to say to every dish there is.
      const { RECIPES } = await import('./recipes.js'); const cooked = []; const heard = new Set();
      for (const id of Object.keys(TURNS).filter((who) => TURNS[who].some((q) => q.ask === 'giftcooked'))) for (const { id: dish } of RECIPES) {
        const w = speak(id, { hour: 15, weekday: 2, rain: 0, season: 'summer', day: 20, farm: farms[1], has: {}, bag: { [dish]: 1 }, tales: { [NEIGHBOURS[id].home]: { part: 99, on: 10, at: {} } } }, { met: 1, last: 20, told: {} });
        if (w.ask !== 'giftcooked' || !(w.en?.length > 12) || heard.has(w.en)) cooked.push(`${id} ${dish}: ${w.ask} ${w.en}`); heard.add(w.en);
      }
      return { wrong, n, deeds: [...deeds].sort(), faults, cooked };
    });
    expect(r.wrong).toEqual([]);
    expect(r.n).toBeGreaterThan(30); expect(r.cooked).toEqual([]);
    expect(r.faults).toEqual(['rot', 'pig', 'hens', 'dog', 'light']);
    // Everything an answer can do is something script.js knows how to.
    for (const deed of r.deeds) expect(['part', 'want', 'give', 'take', 'guard', 'away', 'gossip', 'pick', 'quiet', 'tune', 'seek', 'found', 'hush', 'spend', 'until', 'wine', 'jar', 'gift', 'unsaid', 'praise', 'heard', 'after']).toContain(deed);
  });
});
