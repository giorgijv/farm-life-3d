import { test, expect } from '@playwright/test';

/* A day in town: what is open when, who is about, what there is to hear, and
   going to bed (OPENING and sleepUntilMorning in script.js, ambience.js,
   people.js). The clock and the sky have tests of their own in game.spec.js. */

const SAVE_KEY = 'farmLife3dSave_v1';
const seconds = () => Date.now() / 1000;

const makeSave = (overrides = {}) => ({
  coins: 100,
  day: 1,
  hour: 12,
  clock: 'quick',
  clockAsked: true, story: { at: 'told' },
  selectedSeed: null,
  unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })),
  pasture: true,
  cows: [],
  chickens: [],
  sheep: [],
  nextAnimalId: 1,
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 },
  unlockedAchievements: [],
  upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true,
  musicOn: false,
  volume: 0.7,
  onboarded: true,
  farmer: 'female',
  farmerFedUntil: Date.now() + 9e8,
  lastSeenAt: Date.now(),
  ...overrides,
});

const readSave = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);

/** The farm, loaded, with every message it announces kept. */
async function load(page, save = makeSave()) {
  await page.addInitScript(([k, v]) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem(k, JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, [SAVE_KEY, save]);
  await page.goto('/');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.evaluate(() => {
    window.said = [];
    const b = window.Farm3DBridge;
    const say = b.announce;
    b.announce = (t) => { window.said.push(t); say(t); };
  });
}

/** Stops the day at an hour, or moves it on to another and stops it there. */
const at = (page, hour) => page.evaluate((h) => {
  if (window.stoppedAt === undefined) {
    Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => window.stoppedAt, set() {}, enumerable: true, configurable: true });
  }
  window.stoppedAt = h;
}, hour);

const frames = (page, n = 3) => page.evaluate((k) => new Promise((done) => {
  let i = 0;
  const tick = () => { i += 1; if (i >= k) done(); else requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}), n);

/** Out in the country, where Farm City and the market are: the game begins at
    home, in Khoni. */
const outOfTown = (page) => page.evaluate(() => window.Farm3DScene.toOldFarm());

/** Stops the day at an hour: one goes by here in a minute. */
const stopClock = (page, hour) => page.evaluate((h) => {
  Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => h, set() {}, enumerable: true, configurable: true });
}, hour);

test.describe('A day in town: what is open', () => {
  test('a shop is locked until it opens and once it has shut, and says when that is', async ({ page }) => {
    // Into all seven, building each room: 25 seconds here, over a minute on CI.
    test.slow();
    await load(page);
    await outOfTown(page);
    const opening = await page.evaluate(() => window.Farm3DBridge.opening);
    await page.evaluate(() => window.Farm3DScene.officesReady());
    const doors = await page.evaluate(() => window.Farm3DScene.shopDoors());
    // The six shops, and the City Hall. The police never shut.
    expect(doors.map((d) => d.id).filter((id) => !opening[id])).toEqual(['police']);
    expect(doors.length).toBe(8);
    for (const { id, outside } of doors.filter((d) => opening[d.id])) {
      const { from, to } = opening[id];
      const goIn = async (hour) => {
        await at(page, hour);
        return page.evaluate((k) => { const s = window.Farm3DScene; s.leave(); const went = s.enter(k); s.leave(); return went; }, id);
      };
      expect(await goIn(from - 0.02), `${id}, a minute early`).toBe(false);
      expect(await goIn(from), `${id}, on the hour`).toBe(true);
      expect(await goIn(to - 0.02), `${id}, a minute before it shuts`).toBe(true);
      expect(await goIn(to % 24), `${id}, shut`).toBe(false);
      // And so does the button, from the pavement.
      await page.evaluate(([x, z]) => window.Farm3DScene.putFarmerAt(x, z), [outside.x, outside.z]);
      await frames(page);
      await expect(page.locator('#actionPrompt')).toHaveText(new RegExp(`^🔒 The .+ opens at 0?${from}:00$`));
      await at(page, 12);
      await frames(page);
      await expect(page.locator('#actionPrompt')).toHaveText(/^🚪 Go into the /);
    }
    expect(await page.evaluate(() => window.said.some((t) => /^🔒 Shut\. The .+ opens at \d\d:00\.$/.test(t)))).toBe(true);
  });

  test('whoever is in the shop when it shuts is served, and let out', async ({ page }) => {
    await load(page);
    await outOfTown(page);
    await at(page, 19.9);
    expect(await page.evaluate(() => window.Farm3DScene.enter('hardware'))).toBe(true);
    await at(page, 20.2);
    await frames(page, 5);
    expect(await page.evaluate(() => window.Farm3DScene.interior()?.id)).toBe('hardware');
    expect(await page.evaluate(() => window.Farm3DScene.leave())).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.enter('hardware'))).toBe(false);
  });

  test('a shop turns its lamps off when it shuts, and one still open does not', async ({ page }) => {
    // Two shops' windows to be photographed first: 53 seconds on CI.
    test.slow();
    await load(page);
    await outOfTown(page);
    const doors = await page.evaluate(() => window.Farm3DScene.shopDoors());
    const { outside, out } = doors.find((d) => d.id === 'bakery');
    await page.evaluate(([x, z]) => window.Farm3DScene.putFarmerAt(x, z), [outside.x + out.x * 5, outside.z + out.z * 5]);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.shopWindows().filter((w) => ['grocer', 'cafe'].includes(w.id) && w.ready).length), { timeout: 40_000 }).toBe(2);
    // Whoever walked by in front of a window was a good part of the light in it.
    await page.evaluate(() => window.Farm3DScene.citizensOut(true));
    const bright = async (id, hour) => {
      await at(page, hour);
      await frames(page, 4);
      const d = doors.find((k) => k.id === id);
      return page.evaluate(async ([from, to]) => {
        window.Farm3DScene.drawCostFrom(from, to);
        const img = new Image();
        img.src = document.getElementById('farmCanvas').toDataURL();
        await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 160, 90);
        const { data } = ctx.getImageData(30, 20, 100, 50);
        let sum = 0;
        for (let k = 0; k < data.length; k += 4) sum += data[k] + data[k + 1] + data[k + 2];
        return sum / (data.length * 0.75);
      }, [[d.outside.x + d.out.x * 4, 1.7, d.outside.z + d.out.z * 4], [d.outside.x - d.out.x, 1.3, d.outside.z - d.out.z]]);
    };
    // Nine minutes apart, in the dark: nothing has changed but the lamps.
    const grocer = [await bright('grocer', 20.9), await bright('grocer', 21.05)];
    const cafe = [await bright('cafe', 20.9), await bright('cafe', 21.05)];
    expect(grocer[1]).toBeLessThan(grocer[0] * 0.7);
    expect(cafe[1] / cafe[0]).toBeGreaterThan(0.95);
  });

  test('a load driven to the market at night waits until there is somebody to buy it', async ({ page }) => {
    await load(page, makeSave({ inventory: { wheat: 9, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    await at(page, 22);
    await page.evaluate(() => {
      const s = window.Farm3DScene;
      const m = s.market();
      s.board(); // at home, where the load is
      s.travel('country');
      s.putCarAt(m.x, m.z, 0);
    });
    await expect.poll(() => page.evaluate(() => window.said.filter((t) => t.startsWith('🔒 The market is shut')).length)).toBe(1);
    await frames(page, 10);
    expect(await page.evaluate(() => window.said.filter((t) => t.startsWith('🔒')).length)).toBe(1); // said once
    expect((await page.evaluate(() => window.Farm3DBridge.getState().inventory)).wheat).toBe(9);

    // Nor does it sell anything, and the buttons say so.
    await page.locator('.tab-btn[data-tab="market"]').click();
    await expect(page.locator('#barnList .barn-btn').first()).toHaveText(/^🔒 Opens 07:00 · /);
    await expect(page.locator('#barnList .barn-btn').first()).toBeDisabled();

    await page.locator('.tab-btn[data-tab="farm"]').click();
    await at(page, 7);
    await expect.poll(() => page.evaluate(() => window.Farm3DBridge.getState().inventory.wheat)).toBe(0);
    expect(await page.evaluate(() => window.said.at(-1))).toContain('Sold the load');
  });

  test('the bazaar is set up in the morning and packed away at six', async ({ page }) => {
    await load(page, makeSave({ inventory: { wheat: 9, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    await at(page, 6.8);
    await page.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); window.Farm3DScene.alight(); });
    const stall = await page.evaluate(() => window.Farm3DScene.khoniCentre().stalls[0].buyer);
    const sellers = async (hour, run = 20) => {
      await at(page, hour);
      await page.evaluate(([x, z]) => window.Farm3DScene.putHerAt(x, z), [stall.x, stall.z]);
      await frames(page, 2);
      return page.evaluate((s) => window.Farm3DScene.khoniPeopleRun(s).filter((p) => p.do === 'sell').length, run);
    };
    expect(await sellers(6.8)).toBe(0);
    await expect(page.locator('#actionPrompt')).toHaveText('🔒 The bazaar opens at 07:00');
    expect(await sellers(7.1, 40)).toBeGreaterThan(3);
    expect(await sellers(17.8)).toBeGreaterThan(3);
    expect(await sellers(18.1)).toBe(0);
  });

  test('whoever is still on the way to a stall when it shuts turns round, and sets nothing up', async ({ page }) => {
    await load(page, makeSave({})); await at(page, 6.8);
    await page.evaluate(() => { const s = window.Farm3DScene; s.board(); s.travel('khoni'); s.alight(); const { x, z } = s.khoniCentre().stalls[0].buyer; s.putHerAt(x, z); }); await frames(page, 2);
    // Three of whoever is about, sent to one that is shut already, which is the same thing.
    const got = await page.evaluate(() => {
      const s = window.Farm3DScene; s.khoniPeopleRun(5); let sent = 0; for (const q of s.khoniSpots().filter((k) => k.kind === 'sell')) if (sent < 3 && s.khoniSendTo(q.id)) sent += 1;
      const coming = s.khoniSpots().filter((q) => q.kind === 'sell' && q.coming).length; let most = 0; for (let k = 0; k < 60; k += 1) most = Math.max(most, s.khoniPeopleRun(1).filter((p) => p.do === 'sell').length);
      return { sent, coming, most, left: s.khoniSpots().filter((q) => q.kind === 'sell' && (q.by || q.coming)).length };
    });
    expect(got).toEqual({ sent: 3, coming: 3, most: 0, left: 0 });
  });

  test('fewer people are about once it is dark, whatever the time is', async ({ page, browser, baseURL }) => {
    /* Half past six: dark for an hour in midwinter, and three hours of light
       still to go in midsummer. They are counted as she comes into the town:
       a minute later the count has people in it who have just got up from a
       bench or shut a stall, and how many of those there are is chance. */
    const about = async (tab, day) => {
      await load(tab, makeSave({ day, hurricanesSeen: 9 }));
      await at(tab, 18.5);
      await tab.evaluate(() => { window.Farm3DScene.board(); window.Farm3DScene.travel('khoni'); window.Farm3DScene.alight(); window.Farm3DScene.putHerAt(-149.5, -85.1); });
      return tab.evaluate(() => window.Farm3DScene.khoniPeopleRun(0.05).filter((p) => p.do === 'walk').length);
    };
    const summer = await about(page, 9);
    /* In a browser of its own. A game saves itself once more as it is shut, and in
       the same one that has come late enough to be laid over the winter's: then it
       is the summer's people that are counted twice. */
    const other = await browser.newContext({ baseURL, viewport: page.viewportSize(), serviceWorkers: 'block' });
    await page.close();
    const winter = await about(await other.newPage(), 24);
    await other.close();
    expect(summer).toBeGreaterThan(16);
    expect(winter).toBeLessThan(summer * 0.75);
    expect(winter).toBeGreaterThan(4);
  });
});

test.describe('A day in town: the night on the farm', () => {
  const herd = () => ({
    cows: [{ id: 1, state: 'producing', feedAt: seconds(), starvesAt: null }, { id: 2, state: 'hungry', feedAt: null, starvesAt: null }],
    chickens: [{ id: 3, state: 'producing', feedAt: seconds(), starvesAt: null }],
    sheep: [{ id: 4, state: 'producing', feedAt: seconds(), starvesAt: null }],
    nextAnimalId: 5,
  });

  test('the animals lie down in the dark, except for the ones waiting to be fed', async ({ page }) => {
    await load(page, makeSave(herd()));
    const lying = () => page.evaluate(() => { const p = window.Farm3DScene.penAnimals(); return [p.cow[0], p.cow[1], p.chicken[0], p.sheep[0]].map((a) => a?.lie); });
    await expect.poll(async () => (await lying()).length).toBe(4);
    await at(page, 14);
    await frames(page, 10);
    expect(await lying()).toEqual([0, 0, 0, 0]);
    await at(page, 23);
    await expect.poll(lying, { timeout: 20_000 }).toEqual([1, 0, 1, 1]);
    // Up again in the morning, and about.
    await at(page, 9);
    await expect.poll(lying, { timeout: 20_000 }).toEqual([0, 0, 0, 0]);
  });

  test('she can sleep from eight in the evening, at home, by the quick clock', async ({ page }) => {
    await load(page);
    const bed = page.locator('#sleepBtn');
    for (const [hour, there] of [[12, false], [19.9, false], [20, true], [23.5, true], [2, true], [4.9, true], [5, false]]) {
      await at(page, hour);
      await page.evaluate(() => render());
      await expect(bed, `at ${hour}`).toBeVisible({ visible: there });
    }
    // Not at the wheel, at the other end of the town.
    await at(page, 21);
    await page.evaluate(() => { const s = window.Farm3DScene; const { stop } = s.khoniCentre(); render(); s.board(); s.putCarAt(stop.x, stop.z, 0); });
    await frames(page);
    await bed.click();
    await expect(page.locator('#toast')).toHaveText(/sleeps at home/);
    // And nobody can put Khoni's own clock on.
    await page.evaluate(() => { state.clock = 'khoni'; render(); });
    await expect(bed).toBeHidden();
    // But on foot there is a way home from there, in at the door and up to the bed.
    await page.evaluate(() => { state.clock = 'quick'; render(); window.Farm3DScene.alight(); });
    await bed.click();
    expect(await page.evaluate(() => { const s = window.Farm3DScene; const far = s.going().on; s.walkOn(100, 1 / 30); return far; })).toBe(true);
    await expect(page.locator('#toast')).toHaveText(/Good morning! It is \d\d:\d\d, day 2/);
  });

  test('she gets up in the morning, and the farm is as much older as she slept', async ({ page }) => {
    await load(page, makeSave({
      day: 3,
      hour: 22,
      ...herd(),
      plots: Array.from({ length: 16 }, (_, i) => ({ crop: i < 2 ? 'pumpkin' : null, plantedAt: i < 2 ? seconds() : null })),
    }));
    await page.locator('#sleepBtn').click();
    await expect(page.locator('#toast')).toHaveText(/Good morning! It is 06:\d\d, day 4 — 2 crops ripened and 3 animals finished producing\./);
    await expect(page.locator('#sleepBtn')).toBeHidden();
    const save = await readSave(page);
    expect(save.day).toBe(4);
    expect(save.hour).toBeGreaterThan(5.9);
    expect(save.hour).toBeLessThan(7.2);
    // Eight hours and a bit, at a minute an hour.
    const slept = Date.now() / 1000 - save.plots[0].plantedAt;
    expect(slept).toBeGreaterThan(7.9 * 60);
    expect(slept).toBeLessThan(9.5 * 60);
  });

  test('nothing dies of a night’s sleep', async ({ page }) => {
    const soon = Date.now() + 40_000;
    await load(page, makeSave({
      hour: 20.5,
      cows: [{ id: 1, state: 'hungry', feedAt: null, starvesAt: soon }],
      nextAnimalId: 2,
      plots: Array.from({ length: 16 }, (_, i) => ({ crop: i === 0 ? 'wheat' : null, plantedAt: i === 0 ? seconds() - 900 : null, spoilsAt: i === 0 ? soon : null, rotten: false })),
    }));
    // Exhausted, too, and within a minute of dropping.
    await page.evaluate(() => { state.farmerFedUntil = Date.now() + 60_000 - farmerCollapseMs(); });
    await page.locator('#sleepBtn').click();
    await expect(page.locator('#toast')).toHaveText(/Good morning/);
    const save = await readSave(page);
    expect(save.gameOver).toBe(false);
    expect(save.cows.length).toBe(1);
    expect(save.plots[0].rotten).toBe(false);
    // Time enough to see to them, and no more than that.
    const left = await page.evaluate(() => [(state.cows[0].starvesAt - Date.now()) / animalStarveMs(), (state.plots[0].spoilsAt - Date.now()) / cropSpoilMs(), farmerStamina()]);
    for (const share of left) { expect(share).toBeGreaterThan(0.15); expect(share).toBeLessThanOrEqual(0.26); }
  });
});

test.describe('A day in town: what there is to hear', () => {
  /** What can be heard at an hour of a day of the quick clock's year. */
  const heard = (page, day, hour, more = {}) => page.evaluate(([d, h, m]) => {
    state.day = d;
    state.hour = h;
    state.hurricanesSeen = hurricanesDue();
    return Object.fromEntries(Object.entries(Ambience.voices({ ...outOfDoors(), ...m })).map(([k, v]) => [k, 60 / ((v.every[0] + v.every[1]) / 2)]));
  }, [day, hour, more]);

  test('the cock at dawn, birds by day, crickets and frogs in their seasons', async ({ page }) => {
    await load(page);
    // Midsummer: up before six, and warm enough at night for crickets.
    const dawn = await heard(page, 10, 5.6);
    expect(dawn.cock).toBeGreaterThan(5);
    expect(dawn.bird).toBeGreaterThan(5);
    const afternoon = await heard(page, 10, 15);
    expect(afternoon.cock).toBeUndefined();
    expect(afternoon.cricket).toBeUndefined();
    expect(afternoon.bird).toBeGreaterThan(1);
    expect(afternoon.bird).toBeLessThan(dawn.bird / 2);
    const night = await heard(page, 10, 23.5);
    expect(Object.keys(night).sort()).toEqual(['cricket', 'dog', 'owl']);
    expect(Object.keys(await heard(page, 3, 23.5)).sort()).toEqual(['dog', 'frog', 'owl']); // spring
    expect(Object.keys(await heard(page, 24, 23.5)).sort()).toEqual(['dog', 'owl']); // winter
    // The cock goes by the sun and not by the clock.
    expect((await heard(page, 24, 5.6)).cock).toBeUndefined();
    expect((await heard(page, 24, 8)).cock).toBeGreaterThan(5);
    // Nobody sings in the rain.
    expect(Object.keys(await heard(page, 10, 23.5, { rain: 1 })).sort()).toEqual(['dog', 'owl']);
  });

  test('the bell goes at nine and at five, once', async ({ page }) => {
    await load(page);
    const rung = await page.evaluate(() => {
      const is = { ...outOfDoors(), sunAlt: 30 };
      let ms = 0;
      const day = [];
      let before = Ambience.heard().bell ?? 0;
      for (let h = 8; h < 32; h += 0.01) {
        Ambience.tick({ ...is, hour: h % 24 }, { ms: (ms += 600), volume: 0, ctx: null });
        const now = Ambience.heard().bell ?? 0;
        if (now > before) day.push(Math.round((h % 24) * 10) / 10);
        before = now;
      }
      return day;
    });
    expect(rung).toEqual([9, 17]);
  });

  test('nothing is heard with the sound off, or the outdoors off', async ({ page }) => {
    await page.addInitScript(() => {
      window.notes = 0;
      const make = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function counted() { window.notes += 1; return make.call(this); };
    });
    await load(page, makeSave({ hour: 23.5, day: 10, muted: false, hurricanesSeen: 9 }));
    // Half an hour is thirty seconds, and at midnight there is a note for the new day.
    await stopClock(page, 23.5);
    const notes = async () => { await page.evaluate(() => { window.notes = 0; }); await page.waitForTimeout(3600); return page.evaluate(() => window.notes); };
    // Not before the page has been touched: a browser would not have it.
    expect(await notes()).toBe(0);
    await page.locator('.tab-btn[data-tab="market"]').click();
    expect(await notes()).toBeGreaterThan(10); // crickets
    await page.locator('#natureToggleBtn').click();
    await expect(page.locator('#natureToggleBtn')).toHaveText('🐓 Outdoors: Off');
    await page.waitForTimeout(300);
    expect(await notes()).toBe(0);
    expect((await readSave(page)).natureOn).toBe(false);
    await page.locator('#natureToggleBtn').click();
    await page.locator('#muteBtn').click();
    await page.waitForTimeout(300);
    expect(await notes()).toBe(0);
  });
});
