const { test, expect } = require('@playwright/test');

const SAVE_KEY = 'farmLife3dSave_v1';
const LEGACY_KEY = 'farmLife3dSave_v0';
/** Pre-unlocking every award keeps reward payouts out of coin arithmetic. */
const ACHIEVEMENT_IDS = [
  'first_harvest', 'green_thumb', 'master_farmer', 'rancher', 'poultry_farmer',
  'shepherd', 'full_barn', 'full_house', 'wealthy_farmer', 'week_one', 'big_business',
  'good_neighbour', 'whole_street', 'local_knowledge', 'a_regular',
];
// On the quick clock, which every fixture is on: an hour a minute.
const HOUR_MS = 60_000;
const DAY_LENGTH_MS = 24 * HOUR_MS;
const FARMER_MEAL_MS = DAY_LENGTH_MS;
const FARMER_COLLAPSE_MS = 2 * DAY_LENGTH_MS;
const PLOT_COUNT = 16;

/** A complete, current-shape save. Muted so tests never open an AudioContext. */
function makeSave(overrides = {}) {
  return {
    coins: 100,
    day: 1,
    hour: 12,
    clock: 'quick',
    clockAsked: true, story: { at: 'told' },
    selectedSeed: null,
    unlockedPlots: 8,
    plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: null, plantedAt: null })),
    /* The pasture is bought now, and a fixture is a farm mid-play rather
       than a farm on its first morning — so it comes with one. The gate
       itself has its own describe, which sets this false on purpose. */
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
    // A farmer must be chosen before anything else is reachable, so every
    // fixture starts with one picked and fed.
    farmer: 'female',
    farmerFedUntil: Date.now() + FARMER_MEAL_MS,
    lastSeenAt: Date.now(),
    ...overrides,
  };
}

/**
 * Puts a save in place *before* any page script runs, then loads the game.
 *
 * Seeding after load and reloading does not work: the outgoing page commits
 * its own state on pagehide, overwriting whatever the test just wrote. The
 * nonce makes seeding happen once per load() call, so a later reload in the
 * same test keeps whatever the game itself saved.
 *
 * Timestamps written by secondsAgo() are resolved here rather than in Node,
 * because "twelve seconds ago" has to mean twelve seconds before the *game*
 * boots. Resolving them when the fixture is authored instead charges the
 * clock for however long the page then took to start — measured at 1.6s to
 * 5.0s on a loaded four-worker run — which silently ages every animal and
 * crop the test seeded. See secondsAgo() below.
 */
let seedCounter = 0;
/* Out of Khoni, where every game begins now, to where the farm used to be: by
   the pond and the orchard, where the road to the market starts. The car is
   there, and she is in it if she had got in. It is where everything about the
   country, the market and Farm City is asked from. */
async function toOldFarm(page) {
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async () => {
    await window.Farm3DScene.solidsReady();
    window.Farm3DScene.toOldFarm();
  });
}

async function load(page, save, key = SAVE_KEY) {
  if (save !== undefined) {
    const nonce = `__seeded_${(seedCounter += 1)}`;
    await page.addInitScript(([k, v, n]) => {
      if (sessionStorage.getItem(n)) return;
      const now = Date.now() / 1000;
      const resolve = (node) => {
        if (Array.isArray(node)) return node.map(resolve);
        if (node && typeof node === 'object') {
          if (typeof node.__agoSeconds === 'number') return now - node.__agoSeconds;
          return Object.fromEntries(
            Object.entries(node).map(([field, val]) => [field, resolve(val)]),
          );
        }
        return node;
      };
      localStorage.clear();
      // A save passed as a string is raw fixture text — usually deliberate
      // garbage — so it is stored exactly as written.
      localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(resolve(v)));
      sessionStorage.setItem(n, '1');
    }, [key, save, nonce]);
  }
  await page.goto('/');
  await page.waitForSelector('#plotsGrid .plot');
}

/** Reads the persisted save, yielding null rather than throwing on garbage. */
const readSave = (page) =>
  page.evaluate((k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  }, SAVE_KEY);

const coins = async (page) => (await readSave(page)).coins;
const inventory = async (page) => (await readSave(page)).inventory;

/**
 * A fixture timestamp, as a marker rather than a number: load() turns it into
 * `now - s` in the browser, at the instant the game boots.
 *
 * It reads as a plain value at every call site and survives JSON.stringify as
 * one, so nothing downstream knows the difference. Use it only inside a save
 * handed to load(); anywhere else — setting a field through page.evaluate on
 * an already-loaded page, say — the page's own clock is right there, so write
 * the arithmetic out instead.
 */
const secondsAgo = (s) => ({ __agoSeconds: s });

/**
 * Activates a plot button.
 *
 * Since step 6 the field is driven and acted on through the proximity prompt,
 * so these sixteen buttons no longer take pointer input at all — a press on
 * the canvas belongs to the stick or to an orbit drag. What they still are is
 * the keyboard's way of sending her to a tile, so this exercises them the way
 * a keyboard does: the element's own click handler, rather than a synthesised
 * mouse press that would now land on the scene behind them.
 */
const tapPlot = (locator) => locator.dispatchEvent('click');

/**
 * Waits until the farmer has finished everything she has been asked to do.
 *
 * Tapping a plot no longer works it: it sends her walking, and the rules run
 * when she arrives. Assertions that used to read the save on the line after a
 * click need this in between. It waits on the queue rather than a stopwatch,
 * so it is as fast as the walk and never flaky, and it is a no-op when there
 * is no scene (or the player asked for reduced motion, which skips the walk).
 */
const worked = (page) => page.waitForFunction(
  () => !window.Farm3DScene || window.Farm3DScene.pendingActions() === 0,
);

/* ------------------------------------------------------------------ */
/* Core loop                                                           */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* How to play, and readable messages                                  */
/* ------------------------------------------------------------------ */

test.describe('explanations', () => {
  const helpPanel = (page) => page.locator('#helpPanel');

  test('a help panel explains every system in the game', async ({ page }) => {
    await load(page, makeSave());
    await expect(helpPanel(page)).toBeHidden();

    await page.locator('#helpBtn').click();
    await expect(helpPanel(page)).toBeVisible();

    const text = await page.locator('#helpBody').textContent();
    // Every system the player can run into should be covered somewhere.
    for (const topic of [
      'dream home', 'exhausted', 'seed', 'rots', 'produce',
      'starves', 'Wolves', 'upgrades', 'achievements', 'day passes', 'Khoni\u2019s own time', 'saves',
    ]) {
      expect(text, `help should mention "${topic}"`).toContain(topic);
    }
  });

  test('the help text quotes the same numbers the game enforces', async ({ page }) => {
    await load(page, makeSave());
    await page.locator('#helpBtn').click();
    const text = await page.locator('#helpBody').textContent();

    // Pulled from the live constants, so the two cannot drift apart.
    const facts = await page.evaluate(() => ({
      spoil: `ripe you have ${CROP_SPOIL_DAYS} day `,
      starve: `${ANIMAL_STARVE_DAYS} days`,
      capacity: `covers ${GUARD_CAPACITY}`,
      house: DREAM_HOMES.house.cost.toLocaleString('en-GB'),
      villa: DREAM_HOMES.villa.cost.toLocaleString('en-GB'),
      cowShift: hoursText(DOG_PREY.cow.shiftHours),
    }));
    Object.entries(facts).forEach(([name, value]) => {
      expect(text, `help should quote ${name}`).toContain(value);
    });
  });

  test('the help panel closes again', async ({ page }) => {
    await load(page, makeSave());
    await page.locator('#helpBtn').click();
    await expect(helpPanel(page)).toBeVisible();

    await page.locator('#helpCloseBtn').click();
    await expect(helpPanel(page)).toBeHidden();

    // Escape works too, for anyone on a keyboard.
    await page.locator('#helpBtn').click();
    await expect(helpPanel(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(helpPanel(page)).toBeHidden();
  });

  test('messages stay up long enough to read, and longer ones stay longer', async ({ page }) => {
    await load(page, makeSave());

    const [short, long] = await page.evaluate(() => [
      toastDuration('Sold.'),
      toastDuration('x'.repeat(90)),
    ]);
    // The old fixed 1600ms was too brief for anything but a glance.
    expect(short).toBeGreaterThanOrEqual(2000);
    expect(long).toBeGreaterThan(short);
  });

  test('a toast never swallows a tap meant for the field beneath it', async ({ page }) => {
    await load(page, makeSave({ selectedSeed: null }));

    // Messages linger now, so they must stay click-through or they would block
    // the plots they sit over.
    await tapPlot(page.locator('#plotsGrid .plot.empty').first());
    await expect(page.locator('#toast')).toBeVisible();
    expect(await page.evaluate(() =>
      getComputedStyle(document.getElementById('toast')).pointerEvents)).toBe('none');
  });

  test('a lost crop says what would have prevented it', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(3) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await page.evaluate(() => { state.nextPestRaidAt = Date.now(); updateRaids(); });
    await expect(page.locator('#toast')).toContainText('A fed cat would have kept them off');
  });

  test('a lost animal says what would have prevented it', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));

    await page.evaluate(() => { state.nextWolfRaidAt = Date.now(); updateRaids(); });
    await expect(page.locator('#toast')).toContainText('A fed dog would have chased it off');
  });

  test('a halved harvest says why it was halved', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(60) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
      farmerFedUntil: Date.now() - 1,
      unlockedAchievements: [...ACHIEVEMENT_IDS], // else an award toast lands on top
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());
    await expect(page.locator('#toast')).toContainText('the farmer is exhausted');
  });

  test('clearing a rotten plot explains the shelf life that was missed', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(60), spoilsAt: Date.now() - 1, rotten: true },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());
    await expect(page.locator('#toast')).toContainText('ripe crops keep for');
  });
});

/* ------------------------------------------------------------------ */
/* Hurricanes and barns                                                */
/* ------------------------------------------------------------------ */

test.describe('hurricanes', () => {
  const HURRICANE_DAYS = 14;
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });

  const fullFarm = (o = {}) => banked({
    plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: 'wheat', plantedAt: secondsAgo(3) })),
    cows: [1, 2, 3].map((id) => ({ id, state: 'hungry', feedAt: null })),
    chickens: [4, 5].map((id) => ({ id, state: 'hungry', feedAt: null })),
    sheep: [6].map((id) => ({ id, state: 'hungry', feedAt: null })),
    nextAnimalId: 10,
    ...o,
  });

  /** Runs the storm the way a tick would, without waiting five hours for it. */
  const storm = (page) => page.evaluate((d) => {
    state.day = d + 1;
    /* Jumping the calendar leaves two weeks of subsidy formally unpaid, so
       the next tick pays them and its toast pushes the storm's own report off
       the screen — which cannot happen in a real run, where a tick settles the
       subsidy before it resolves the storm. Settle the books here rather than
       pay them, so the coin arithmetic these tests do is untouched. */
    state.subsidiesPaid = daysSurvived();
    updateHurricane();
    render();
  }, HURRICANE_DAYS);

  const counts = async (page) => {
    const s = await readSave(page);
    return {
      planted: s.plots.filter((p) => p.crop).length,
      animals: s.cows.length + s.chickens.length + s.sheep.length + s.dogs.length + s.cats.length,
      coins: s.coins,
      inventory: s.inventory,
      seen: s.hurricanesSeen,
    };
  };

  test('the first storm lands after two weeks, not before', async ({ page }) => {
    await load(page, fullFarm({ day: HURRICANE_DAYS }));  // day 14: still clear
    await page.waitForTimeout(1200);
    expect((await counts(page)).planted).toBe(PLOT_COUNT);

    await storm(page);
    expect((await counts(page)).planted).toBe(0);
    expect((await counts(page)).seen).toBe(1);
  });

  test('every crop is lost and nothing protects a field', async ({ page }) => {
    await load(page, fullFarm({ barn: 'large' }));   // the biggest barn there is
    await storm(page);

    const c = await counts(page);
    expect(c.planted, 'a barn must not save crops').toBe(0);
    expect(c.animals, 'the large barn should shelter this herd').toBe(6);
  });

  test('without a barn the whole herd is lost', async ({ page }) => {
    await load(page, fullFarm());
    await storm(page);

    const c = await counts(page);
    expect(c.animals).toBe(0);
    await expect(page.locator('#toast')).toContainText('hurricane hit the farm');
  });

  test('a small barn shelters ten, and the rest are lost', async ({ page }) => {
    await load(page, banked({
      barn: 'small',
      cows: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, state: 'hungry', feedAt: null })),
      chickens: Array.from({ length: 6 }, (_, i) => ({ id: i + 20, state: 'hungry', feedAt: null })),
      nextAnimalId: 40,
    }));

    await storm(page);

    const s = await readSave(page);
    expect(s.cows.length + s.chickens.length).toBe(10);
    // Dearest first: all eight cows shelter before any chicken does.
    expect(s.cows).toHaveLength(8);
    expect(s.chickens).toHaveLength(2);
  });

  test('coins are never touched', async ({ page }) => {
    await load(page, fullFarm({ coins: 7500 }));
    await storm(page);
    expect((await counts(page)).coins).toBe(7500);
  });

  test('harvested goods blow away without the large barn', async ({ page }) => {
    const inventory = { wheat: 12, corn: 5, carrot: 3, pumpkin: 7, milk: 4, egg: 9, wool: 2 };

    // No barn at all.
    await load(page, fullFarm({ inventory: { ...inventory } }));
    await storm(page);
    expect(Object.values((await counts(page)).inventory).reduce((a, b) => a + b, 0)).toBe(0);

    // The small barn is stalls, not storage — the herd lives, the stores do not.
    await load(page, fullFarm({ barn: 'small', inventory: { ...inventory } }));
    await storm(page);
    const small = await counts(page);
    expect(Object.values(small.inventory).reduce((a, b) => a + b, 0)).toBe(0);
    expect(small.animals, 'the small barn should still save the herd').toBe(6);
  });

  test('the large barn keeps the stores as well as the herd', async ({ page }) => {
    const inventory = { wheat: 12, greens: 8, corn: 5, cucumber: 1, carrot: 3, tomato: 6, pumpkin: 7, aubergine: 2, milk: 4, egg: 9, wool: 2 };
    await load(page, fullFarm({ barn: 'large', inventory: { ...inventory } }));

    await storm(page);

    const c = await counts(page);
    expect(c.inventory).toEqual(inventory);
    expect(c.animals).toBe(6);
    expect(c.planted, 'not even the large barn saves a field').toBe(0);
  });

  test('an empty farm weathers it with nothing to lose', async ({ page }) => {
    await load(page, banked({ coins: 300 }));
    await storm(page);

    const c = await counts(page);
    expect(c.coins).toBe(300);
    expect(c.seen).toBe(1);
  });

  test('one storm per cycle, however many ticks pass', async ({ page }) => {
    await load(page, fullFarm());
    await storm(page);
    await page.waitForTimeout(1500);   // several more ticks at the same day

    expect((await counts(page)).seen).toBe(1);
  });

  test('a save from before hurricanes is not hit by every storm it missed', async ({ page }) => {
    const old = fullFarm({ day: 200 });
    delete old.hurricanesSeen;
    await load(page, old);
    await page.waitForTimeout(1200);

    const c = await counts(page);
    expect(c.planted, 'no retroactive storms').toBe(PLOT_COUNT);
    expect(c.seen).toBe(14);   // (200 - 1) / 14
  });

  test('the forecast counts down and warns when the herd is exposed', async ({ page }) => {
    await load(page, fullFarm({ day: HURRICANE_DAYS - 1 }));
    await page.getByRole('button', { name: /Market/ }).click();

    const forecast = page.locator('#barnForecast');
    await expect(forecast).toContainText(`day ${HURRICANE_DAYS + 1}`);
    await expect(forecast).toContainText('No barn');
    await expect(forecast).toContainText('blow away');
    await expect(forecast).toHaveClass(/warning/);
    await expect(page.locator('#toast')).toContainText('Storm warning');
  });
});

test.describe('barns', () => {
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });
  const barnBtn = (page, i) => page.locator('#barnList .barn-card').nth(i).locator('.barn-btn');
  const openMarket = async (page) => {
    await page.getByRole('button', { name: /Market/ }).click();
    await openShop(page);
  };

  test('both barns are offered at their prices', async ({ page }) => {
    await load(page, banked({ coins: 0 }));
    await openMarket(page);

    await expect(page.locator('#barnList .barn-card')).toHaveCount(2);
    await expect(page.locator('#barnList .barn-card').nth(0)).toContainText('Shelters 10 animals');
    await expect(barnBtn(page, 0)).toContainText('10,000');
    await expect(page.locator('#barnList .barn-card').nth(0)).toContainText('Stalls only');
    await expect(page.locator('#barnList .barn-card').nth(1)).toContainText('Shelters 30 animals');
    await expect(page.locator('#barnList .barn-card').nth(1)).toContainText('harvested');
    await expect(barnBtn(page, 1)).toContainText('30,000');
  });

  test('a barn cannot be built without the coins', async ({ page }) => {
    await load(page, banked({ coins: 9999 }));
    await openMarket(page);

    await expect(barnBtn(page, 0)).toBeDisabled();
    await expect(barnBtn(page, 1)).toBeDisabled();
    expect((await readSave(page)).barn).toBeNull();
  });

  test('building the small barn costs 10,000', async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await load(page, banked({ coins: 10500 }));
    await openMarket(page);

    await barnBtn(page, 0).click();

    const s = await readSave(page);
    expect(s.barn).toBe('small');
    expect(s.coins).toBe(500);
    await expect(barnBtn(page, 0)).toContainText('Built');
  });

  test('upgrading to the large barn only costs the difference', async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await load(page, banked({ coins: 20000, barn: 'small' }));
    await openMarket(page);

    // 30,000 less the 10,000 already sunk into the small barn.
    await expect(barnBtn(page, 1)).toContainText('20,000');
    await barnBtn(page, 1).click();

    const s = await readSave(page);
    expect(s.barn).toBe('large');
    expect(s.coins).toBe(0);
  });

  test('the small barn cannot be bought back over the large one', async ({ page }) => {
    await load(page, banked({ coins: 99999, barn: 'large' }));
    await openMarket(page);

    await expect(barnBtn(page, 0)).toBeDisabled();
    await expect(barnBtn(page, 0)).toContainText('out-built');
    await page.evaluate(() => buyBarn('small'));
    expect((await readSave(page)).barn).toBe('large');
  });

  test('declining the confirmation builds nothing', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, banked({ coins: 15000 }));
    await openMarket(page);

    await barnBtn(page, 0).click();
    await page.waitForTimeout(300);

    const s = await readSave(page);
    expect(s.barn).toBeNull();
    expect(s.coins).toBe(15000);
  });

  test('barns cost the same on every tier', async ({ page }) => {
    for (const tier of ['relaxed', 'farmer', 'hard']) {
      await load(page, banked({ difficulty: tier }));
      const costs = await page.evaluate(() => BARN_ORDER.map((k) => BARNS[k].cost));
      expect(costs, `${tier} moved the barn prices`).toEqual([10000, 30000]);
    }
  });

  test('the rules explain the storm and its economics', async ({ page }) => {
    await load(page, banked());
    await page.locator('#helpBtn').click();

    const text = await page.locator('#helpBody').textContent();
    expect(text).toContain('Hurricanes');
    expect(text).toContain('Every 2 weeks');
    expect(text).toContain('day 15');
    expect(text).toContain('Nothing protects a field');
    expect(text).toContain('stalls, not storage');   // what the small barn is not
    expect(text).toContain('keeps your stores');     // what the large barn adds
    expect(text).toContain('10,000');
    expect(text).toContain('30,000');
    // The honest economics: what it costs against what it saves.
    expect(text).toContain('pay for itself');
    expect(text).toContain('9,000');
  });
});

/* ------------------------------------------------------------------ */
/* Difficulty tiers                                                    */
/* ------------------------------------------------------------------ */

test.describe('difficulty', () => {
  const tierBtn = (page, i) => page.locator('#difficultyChoice .difficulty-btn').nth(i);
  const openMarket = (page) => page.getByRole('button', { name: /Market/ }).click();

  test('three tiers are offered, with the middle one the default', async ({ page }) => {
    await load(page, makeSave());
    await openMarket(page);

    await expect(page.locator('#difficultyChoice .difficulty-btn')).toHaveCount(3);
    await expect(tierBtn(page, 0)).toContainText('Relaxed');
    await expect(tierBtn(page, 1)).toContainText('Farmer');
    await expect(tierBtn(page, 2)).toContainText('Hard');

    // A save with no tier recorded is the middle one, so nothing rebalances
    // under an existing player.
    const save = makeSave();
    delete save.difficulty;
    await load(page, save);
    expect((await readSave(page)).difficulty).toBe('farmer');
  });

  test('a tier can be picked and it sticks', async ({ page }) => {
    await load(page, makeSave());
    await openMarket(page);

    await tierBtn(page, 2).click();

    expect((await readSave(page)).difficulty).toBe('hard');
    await expect(tierBtn(page, 2)).toHaveAttribute('aria-pressed', 'true');
    await expect(tierBtn(page, 1)).toHaveAttribute('aria-pressed', 'false');
  });

  test('a new game is asked the question before the first seed', async ({ page }) => {
    await load(page, makeSave({ farmer: null, farmerFedUntil: null }));

    await expect(page.locator('#farmerPicker')).toBeVisible();
    await expect(page.locator('#pickerDifficulty .difficulty-btn')).toHaveCount(3);

    // They are out of the way until they are wanted.
    await expect(page.locator('#pickerDifficulty')).toBeHidden();
    await page.locator('#pickerMore summary').click();
    // Choosing a tier does not dismiss the picker — only a farmer does.
    await page.locator('#pickerDifficulty .difficulty-btn').first().click();
    await expect(page.locator('#farmerPicker')).toBeVisible();
    expect((await readSave(page)).difficulty).toBe('relaxed');

    await page.locator('.farmer-option').first().click();
    await expect(page.locator('#farmerPicker')).toBeHidden();
  });

  test('the tier moves prices', async ({ page }) => {
    const stock = { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 10, egg: 0, wool: 0 };

    await load(page, makeSave({ difficulty: 'farmer', inventory: { ...stock } }));
    expect(await page.evaluate(() => goodPrice('milk'))).toBe(9);

    await load(page, makeSave({ difficulty: 'relaxed', inventory: { ...stock } }));
    expect(await page.evaluate(() => goodPrice('milk'))).toBe(11); // 9 x 1.25

    await load(page, makeSave({ difficulty: 'hard', inventory: { ...stock } }));
    expect(await page.evaluate(() => goodPrice('milk'))).toBe(7);  // 9 x 0.8
  });

  test('the tier stretches every clock the farm punishes you with', async ({ page }) => {
    const windows = () => page.evaluate(() => ({
      spoil: cropSpoilMs(),
      starve: animalStarveMs(),
      meal: farmerMealMs(),
      collapse: farmerCollapseMs(),
    }));

    await load(page, makeSave({ difficulty: 'farmer' }));
    const mid = await windows();

    await load(page, makeSave({ difficulty: 'relaxed' }));
    const easy = await windows();
    await load(page, makeSave({ difficulty: 'hard' }));
    const hard = await windows();

    for (const k of ['spoil', 'starve', 'meal', 'collapse']) {
      expect(easy[k], `${k} should be roomier on relaxed`).toBe(mid[k] * 2);
      expect(hard[k], `${k} should be tighter on hard`).toBe(mid[k] * 0.5);
    }
  });

  test('the tier changes the subsidy and raid frequency', async ({ page }) => {
    await load(page, makeSave({ difficulty: 'relaxed' }));
    expect(await page.evaluate(() => subsidyAmount())).toBe(150);
    expect(await page.evaluate(() => raidGap(100))).toBeGreaterThan(100);

    await load(page, makeSave({ difficulty: 'hard' }));
    expect(await page.evaluate(() => subsidyAmount())).toBe(50);
    expect(await page.evaluate(() => raidGap(100))).toBeLessThan(100);
  });

  test('the dream homes cost the same on every tier', async ({ page }) => {
    for (const tier of ['relaxed', 'farmer', 'hard']) {
      await load(page, makeSave({ difficulty: tier }));
      const costs = await page.evaluate(() =>
        DREAM_ORDER.map((k) => DREAM_HOMES[k].cost));
      expect(costs, `${tier} should not move the finish line`).toEqual([20000, 40000]);
    }
  });

  test('the help panel reports the tier actually in force', async ({ page }) => {
    await load(page, makeSave({ difficulty: 'hard' }));
    await page.locator('#helpBtn').click();

    const text = await page.locator('#helpBody').textContent();
    expect(text).toContain('Difficulty: Hard');
    expect(text).toContain('you have 12 hours to harvest it');   // a day halved
    expect(text).toContain('for 1 day starves');    // 2 days halved
    expect(text).toContain('of 50');                 // subsidy halved
  });

  test('switching tier keeps every bar reading the same fraction', async ({ page }) => {
    // Found by the play-tester: deadlines are absolute, so without rescaling a
    // half-full crop jumps to a quarter the moment the window changes under it.
    await load(page, makeSave({
      difficulty: 'hard',
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(600) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));

    const before = await page.evaluate(() => {
      updateSpoilage(); updateStarvation();
      return { crop: freshness(state.plots[0]), cow: fedness(state.cows[0]), farmer: farmerEnergy() };
    });
    const after = await page.evaluate(() => {
      setDifficulty('relaxed');
      return { crop: freshness(state.plots[0]), cow: fedness(state.cows[0]), farmer: farmerEnergy() };
    });

    for (const k of ['crop', 'cow', 'farmer']) {
      expect(Math.abs(after[k] - before[k]), `${k} bar jumped on a tier change`).toBeLessThan(0.05);
    }
  });

  test('starting a new farm keeps the tier you were playing', async ({ page }) => {
    // Losing a farm on Hard is a request for another farm, not an easier game.
    page.on('dialog', (d) => d.accept());
    await load(page, makeSave({ difficulty: 'hard', gameOver: true, coins: 900 }));

    await page.locator('#restartBtn').click();

    const s = await readSave(page);
    expect(s.difficulty).toBe('hard');
    expect(s.coins).toBe(50);   // Hard's opening purse, not the default 100
    expect(s.gameOver).toBe(false);
  });

  test('a farm can be given up and started again from the market', async ({ page }) => {
    const messages = [];
    page.on('dialog', (d) => { messages.push(d.message()); d.accept(); });
    await load(page, makeSave({
      difficulty: 'hard',
      coins: 5400,
      day: 31,
      unlockedPlots: 14,
      // All banked, so a wealth award does not pay out and move the total.
      unlockedAchievements: [...ACHIEVEMENT_IDS],
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
      inventory: { wheat: 9, corn: 9, carrot: 9, pumpkin: 9, milk: 9, egg: 9, wool: 9 },
      upgrades: { sprinkler: 3, feed: 2, fertiliser: 1, contacts: 3 },
    }));
    await page.getByRole('button', { name: /Market/ }).click();

    await page.locator('#newFarmBtn').click();

    // The prompt names what is about to be thrown away, not just "are you sure".
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toContain('Day 31');
    expect(messages[0]).toContain('5,400 coins');
    expect(messages[0]).toContain('14 plots');
    expect(messages[0]).toContain(`${ACHIEVEMENT_IDS.length} of ${ACHIEVEMENT_IDS.length} awards`);
    expect(messages[0]).toContain('cannot be undone');

    const s = await readSave(page);
    expect(s.coins).toBe(50);          // Hard's opening purse
    expect(s.day).toBe(1);
    expect(s.unlockedPlots).toBe(8);
    expect(s.cows).toEqual([]);
    expect(s.unlockedAchievements).toEqual([]);
    /* Every upgrade the build offers, at zero — listed rather than spot
       checked, so adding a seventh makes this fail until someone confirms
       a new farm really should start without it. The tractor and the
       pesticide arrived with the city and did exactly that. */
    expect(s.upgrades).toEqual({
      sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0, tractor: 0, pesticide: 0,
    });
    expect(s.inventory.wheat).toBe(0);
    expect(s.difficulty).toBe('hard'); // the tier survives, as after a collapse
    expect(s.farmer).toBeNull();
    await expect(page.locator('#farmerPicker')).toBeVisible();
  });

  test('declining the restart leaves the farm exactly as it was', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, makeSave({
      coins: 4321,
      day: 12,
      unlockedPlots: 11,
      unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));
    await page.getByRole('button', { name: /Market/ }).click();

    await page.locator('#newFarmBtn').click();
    await page.waitForTimeout(300);

    const s = await readSave(page);
    expect(s.coins).toBe(4321);
    expect(s.day).toBe(12);
    expect(s.unlockedPlots).toBe(11);
  });

  test('the prompt mentions a dream home if one was bought', async ({ page }) => {
    const messages = [];
    page.on('dialog', (d) => { messages.push(d.message()); d.dismiss(); });
    await load(page, makeSave({ dreamHome: 'villa', coins: 10 }));
    await page.getByRole('button', { name: /Market/ }).click();

    await page.locator('#newFarmBtn').click();
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toContain('Grand Villa');
  });

  test('an unknown tier in a save falls back rather than breaking the rules', async ({ page }) => {
    await load(page, makeSave({ difficulty: 'impossible' }));

    expect((await readSave(page)).difficulty).toBe('farmer');
    expect(await page.evaluate(() => goodPrice('milk'))).toBe(9);
  });
});

/* ------------------------------------------------------------------ */
/* The farmer                                                          */
/* ------------------------------------------------------------------ */

test.describe('the farmer', () => {
  const ripeWheat = () => [
    { crop: 'wheat', plantedAt: secondsAgo(60) },
    ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
  ];

  test('a new game asks who is running the farm', async ({ page }) => {
    await load(page, makeSave({ farmer: null, farmerFedUntil: null }));

    const picker = page.locator('#farmerPicker');
    await expect(picker).toBeVisible();
    await expect(page.locator('.farmer-option')).toHaveCount(2);
    await expect(page.locator('.farmer-option').nth(0)).toHaveAttribute('aria-label', 'Female farmer');
    await expect(page.locator('.farmer-option').nth(1)).toHaveAttribute('aria-label', 'Male farmer');
  });

  test('picking a farmer starts the game with them fed', async ({ page }) => {
    await load(page, makeSave({ farmer: null, farmerFedUntil: null }));

    await page.locator('.farmer-option').nth(1).click(); // male

    await expect(page.locator('#farmerPicker')).toBeHidden();
    const s = await readSave(page);
    expect(s.farmer).toBe('male');
    expect(s.farmerFedUntil).toBeGreaterThan(Date.now());
    await expect(page.locator('#farmerAvatar')).toHaveText('👨‍🌾');
  });

  test('the choice is remembered and shown in the top bar', async ({ page }) => {
    await load(page, makeSave({ farmer: 'male' }));

    await expect(page.locator('#farmerPicker')).toBeHidden();
    await expect(page.locator('#dayLabel')).toContainText('👨‍🌾');
    await expect(page.locator('#farmerAvatar')).toHaveText('👨‍🌾');
  });

  test('a save from before the farmer asks on the next load', async ({ page }) => {
    // The field is intact — only the farmer is missing.
    await load(page, makeSave({ farmer: undefined, farmerFedUntil: undefined, coins: 777 }));

    await expect(page.locator('#farmerPicker')).toBeVisible();
    await page.locator('.farmer-option').first().click();
    expect((await readSave(page)).coins).toBe(777);
  });

  test('the farmer can be swapped later from the market', async ({ page }) => {
    await load(page, makeSave({ farmer: 'female' }));
    await page.getByRole('button', { name: /Market/ }).click();

    await expect(page.locator('.farmer-swap').first()).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.farmer-swap').nth(1).click();

    expect((await readSave(page)).farmer).toBe('male');
    await expect(page.locator('.farmer-swap').nth(1)).toHaveAttribute('aria-pressed', 'true');
  });

  test('the farmer eats pumpkins', async ({ page }) => {
    await load(page, makeSave({
      // Nearly out of energy, so the meal is worth taking.
      farmerFedUntil: Date.now() + 1000,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 3, milk: 0, egg: 0, wool: 0 },
    }));

    await expect(page.locator('#farmerFeedBtn')).toHaveText('Eat (2 🎃)');
    await page.locator('#farmerFeedBtn').click();

    const s = await readSave(page);
    expect(s.inventory.pumpkin).toBe(1); // 3 - 2
    expect(s.farmerFedUntil).toBeGreaterThan(Date.now() + FARMER_MEAL_MS - 5000);
    await expect(page.locator('#farmerState')).toContainText('Well fed');
  });

  test('with no pumpkins the farmer cannot eat', async ({ page }) => {
    await load(page, makeSave({
      farmerFedUntil: Date.now() + 1000,
      inventory: { wheat: 9, corn: 9, carrot: 9, pumpkin: 1, milk: 9, egg: 9, wool: 9 },
    }));

    // One pumpkin is not a meal.
    await expect(page.locator('#farmerFeedBtn')).toBeDisabled();
  });

  test('a well-fed farmer has nothing to gain from another meal', async ({ page }) => {
    await load(page, makeSave({
      farmerFedUntil: Date.now() + FARMER_MEAL_MS,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 9, milk: 0, egg: 0, wool: 0 },
    }));

    await expect(page.locator('#farmerFeedBtn')).toHaveText('Well fed');
    await expect(page.locator('#farmerFeedBtn')).toBeDisabled();
  });

  test('an exhausted farmer harvests half as much', async ({ page }) => {
    await load(page, makeSave({
      plots: ripeWheat(),
      farmerFedUntil: Date.now() - 1, // out of energy
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
      unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));

    await expect(page.locator('#farmerStrip')).toHaveClass(/tired/);
    await expect(page.locator('#farmerState')).toContainText('Exhausted');

    // Wheat yields 3; exhausted, that halves to 1.
    await tapPlot(page.locator('#plotsGrid > *').first());
    await worked(page);
    expect((await readSave(page)).inventory.wheat).toBe(1);
  });

  test('a rested farmer gets the full harvest', async ({ page }) => {
    await load(page, makeSave({
      plots: ripeWheat(),
      farmerFedUntil: Date.now() + FARMER_MEAL_MS,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
      unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());
    await worked(page);
    expect((await readSave(page)).inventory.wheat).toBe(3);
  });

  test('a tired farmer never harvests nothing, so recovery is always possible', async ({ page }) => {
    await load(page, makeSave({
      // A single pumpkin plot, ripe, with an exhausted farmer and no stock.
      plots: [
        { crop: 'pumpkin', plantedAt: secondsAgo(600) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
      farmerFedUntil: Date.now() - 1,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
      unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());
    await worked(page);
    expect((await readSave(page)).inventory.pumpkin).toBeGreaterThanOrEqual(1);
  });

  test('the meal clock does not run down while the game is closed', async ({ page }) => {
    const away = 30 * 60 * 1000;
    await load(page, makeSave({
      farmerFedUntil: Date.now() - away + 0.5 * FARMER_MEAL_MS,
      lastSeenAt: Date.now() - away,
    }));

    await expect(page.locator('#farmerStrip')).not.toHaveClass(/tired/);
    const { farmerFedUntil } = await readSave(page);
    expect(farmerFedUntil - Date.now()).toBeGreaterThan(0.4 * FARMER_MEAL_MS);
  });

  /* ---------------------------------------------------------------- */
  /* Pronouns follow the farmer that was picked                        */
  /* ---------------------------------------------------------------- */

  test('a female farmer is she/her', async ({ page }) => {
    await load(page, makeSave({ farmer: 'female', farmerFedUntil: Date.now() - 1 }));

    await expect(page.locator('#toast')).toContainText('she will collapse');
    expect(await page.evaluate(() => farmerPronouns()))
      .toMatchObject({ they: 'she', them: 'her', their: 'her' });
  });

  test('a male farmer is he/him', async ({ page }) => {
    await load(page, makeSave({ farmer: 'male', farmerFedUntil: Date.now() - 1 }));

    await expect(page.locator('#toast')).toContainText('he will collapse');
    expect(await page.evaluate(() => farmerPronouns()))
      .toMatchObject({ they: 'he', them: 'him', their: 'his' });
  });

  test('the game-over text uses the right pronoun', async ({ page }) => {
    await load(page, makeSave({ farmer: 'male', gameOver: true }));
    await expect(page.locator('#gameOverText')).toContainText('Nobody fed him');

    await load(page, makeSave({ farmer: 'female', gameOver: true }));
    await expect(page.locator('#gameOverText')).toContainText('Nobody fed her');
  });

  test('feeding messages address the chosen farmer', async ({ page }) => {
    await load(page, makeSave({
      farmer: 'female',
      farmerFedUntil: Date.now() + 1000,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));

    await page.evaluate(() => feedFarmer()); // no pumpkins to hand
    await expect(page.locator('#toast')).toContainText('to keep her going');
  });

  test('before anyone is picked the game says they/them', async ({ page }) => {
    await load(page, makeSave({ farmer: null, farmerFedUntil: null }));

    expect(await page.evaluate(() => farmerPronouns()))
      .toMatchObject({ they: 'they', them: 'them', their: 'their' });
  });

  /* ---------------------------------------------------------------- */
  /* Exhaustion first, then collapse                                   */
  /* ---------------------------------------------------------------- */

  /** Puts the farmer's meal a chosen distance in the past and runs the pass. */
  const setFedUntil = (page, at) => page.evaluate((t) => {
    state.farmerFedUntil = t;
    updateFarmerHealth();
    render();
  }, at);

  test('exhaustion is the first step, not the end', async ({ page }) => {
    await load(page, makeSave({ farmerFedUntil: Date.now() - 1 }));

    await expect(page.locator('#farmerStrip')).toHaveClass(/tired/);
    await expect(page.locator('#farmerState')).toContainText('Exhausted');
    await expect(page.locator('#toast')).toContainText('will collapse');
    // Still playable — that is the whole point of the first step.
    expect((await readSave(page)).gameOver).toBe(false);
    await expect(page.locator('#gameOverOverlay')).toBeHidden();
  });

  test('the bar switches to counting down to collapse', async ({ page }) => {
    await load(page, makeSave({ farmerFedUntil: Date.now() - 0.5 * FARMER_COLLAPSE_MS }));

    // Halfway through the grace period, so roughly half the bar is left.
    const bar = page.locator('#farmerEnergy');
    await expect(bar).toHaveAttribute('aria-label', 'Time before the farmer collapses');
    const value = Number(await bar.getAttribute('aria-valuenow'));
    expect(value).toBeGreaterThan(35);
    expect(value).toBeLessThan(65);
  });

  test('the last stretch before collapse is flagged', async ({ page }) => {
    await load(page, makeSave({ farmerFedUntil: Date.now() - 1 }));
    await setFedUntil(page, Date.now() - 0.9 * FARMER_COLLAPSE_MS);

    await expect(page.locator('#farmerStrip')).toHaveClass(/critical/);
    await expect(page.locator('#farmerState')).toContainText('About to collapse');
    await expect(page.locator('#toast')).toContainText('about to collapse');
  });

  test('a farmer who never eats collapses, and that is game over', async ({ page }) => {
    await load(page, makeSave({ farmerFedUntil: Date.now() - 1 }));
    await setFedUntil(page, Date.now() - FARMER_COLLAPSE_MS - 1);

    await expect(page.locator('#gameOverOverlay')).toBeVisible();
    await expect(page.locator('#gameOverTitle')).toContainText('collapsed');
    expect((await readSave(page)).gameOver).toBe(true);
  });

  test('eating in time clears the warnings and the danger', async ({ page }) => {
    await load(page, makeSave({
      farmerFedUntil: Date.now() - 0.9 * FARMER_COLLAPSE_MS,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 4, milk: 0, egg: 0, wool: 0 },
    }));
    await expect(page.locator('#farmerStrip')).toHaveClass(/critical/);

    await page.locator('#farmerFeedBtn').click();

    const s = await readSave(page);
    expect(s.gameOver).toBe(false);
    expect(s.farmerWarned).toBe(false);
    expect(s.farmerCritical).toBe(false);
    await expect(page.locator('#farmerStrip')).not.toHaveClass(/tired/);
  });

  test('game over survives a reload rather than resuming a dead farm', async ({ page }) => {
    await load(page, makeSave({ gameOver: true, farmerFedUntil: Date.now() - FARMER_COLLAPSE_MS }));

    await expect(page.locator('#gameOverOverlay')).toBeVisible();
    // The farmer picker must not fight it for the screen.
    await expect(page.locator('#farmerPicker')).toBeHidden();
  });

  test('starting a new farm clears the loss', async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await load(page, makeSave({ gameOver: true, coins: 4321, day: 40 }));

    await page.locator('#restartBtn').click();

    await expect(page.locator('#gameOverOverlay')).toBeHidden();
    const s = await readSave(page);
    expect(s.gameOver).toBe(false);
    expect(s.day).toBe(1);
    expect(s.coins).toBeLessThan(4321);
    expect(s.farmer).toBeNull(); // a new farm asks who is running it
  });

  test('declining the restart keeps the game-over screen up', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, makeSave({
      gameOver: true,
      coins: 4321,
      unlockedAchievements: [...ACHIEVEMENT_IDS], // else wealth awards pay out
    }));

    await page.locator('#restartBtn').click();
    await page.waitForTimeout(300);

    await expect(page.locator('#gameOverOverlay')).toBeVisible();
    expect((await readSave(page)).coins).toBe(4321);
  });

  test('the collapse clock is paused while the game is closed', async ({ page }) => {
    const away = 40 * 60 * 1000;
    await load(page, makeSave({
      // Exhausted with half the grace period left when the tab was closed.
      farmerFedUntil: Date.now() - away - 0.5 * FARMER_COLLAPSE_MS,
      lastSeenAt: Date.now() - away,
    }));

    // Long enough away to have died several times over on a wall clock.
    await expect(page.locator('#gameOverOverlay')).toBeHidden();
    expect((await readSave(page)).gameOver).toBe(false);
  });
});

/* ------------------------------------------------------------------ */
/* Core loop                                                           */
/* ------------------------------------------------------------------ */

test.describe('core loop', () => {
  test('planting a seed costs coins and fills the plot', async ({ page }) => {
    await load(page, makeSave({ coins: 300 }));

    await page.locator('.seed-btn').first().click(); // wheat, 5 coins
    await tapPlot(page.locator('#plotsGrid .plot.empty').first());

    await expect.poll(() => coins(page)).toBe(295);
    await expect(page.locator('#plotsGrid > *').first().locator('.crop-sprite')).toHaveCount(1);
  });

  test('a ripe crop can be harvested and yields produce', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(40) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    const plot = page.locator('#plotsGrid > *').first();
    await expect(plot).toHaveClass(/ready/);
    await tapPlot(plot);

    await expect.poll(async () => (await inventory(page)).wheat).toBe(3);
  });

  test('harvesting spawns floating feedback', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(40) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());
    await expect(page.locator('#fxLayer .float-text')).toHaveText(/^\+3/);
  });

  test('unlocking the next plot charges the escalating price', async ({ page }) => {
    await load(page, makeSave({ coins: 300, unlockedPlots: 8 }));

    await tapPlot(page.locator('#plotsGrid .plot.unlockable'));

    await expect.poll(() => coins(page)).toBe(270); // base cost 30
    await expect.poll(async () => (await readSave(page)).unlockedPlots).toBe(9);
  });

  test('a plot cannot be unlocked without enough coins', async ({ page }) => {
    await load(page, makeSave({ coins: 5, unlockedPlots: 8 }));

    await tapPlot(page.locator('#plotsGrid .plot.unlockable'));

    await expect(page.locator('#toast')).toHaveText(/not enough coins/i);
    await expect.poll(async () => (await readSave(page)).unlockedPlots).toBe(8);
  });
});

/* ------------------------------------------------------------------ */
/* The farmer walks to work                                            */
/* ------------------------------------------------------------------ */

/* The one property worth pinning here is the order of events: queue, walk,
   then fire. Everything else in this block is a consequence of it. */
test.describe('walking to work', () => {
  const ripeAt = (...indices) => Array.from({ length: PLOT_COUNT }, (_, i) => (
    indices.includes(i)
      ? { crop: 'wheat', plantedAt: secondsAgo(60) }
      : { crop: null, plantedAt: null }
  ));

  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });

  /** scene.js is a deferred module, so it starts a beat after the grid exists. */
  const sceneReady = (page) => page.waitForFunction(() => !!window.Farm3DScene);
  const pending = (page) => page.evaluate(() => window.Farm3DScene.pendingActions());
  const livePlot = (page, i) => page.evaluate((n) => {
    const s = window.Farm3DBridge.getState();
    return { crop: s.plots[n].crop, rotten: !!s.plots[n].rotten, wheat: s.inventory.wheat };
  }, i);

  test('the crop is picked when she arrives, not when the plot is tapped', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(0) }));
    await sceneReady(page);

    /* The tap and the three questions about it, in a single page turn.
       Not fussiness: this test's whole claim is that *nothing has happened
       yet*, and the window in which that is true is the length of her walk
       to plot 0 — measured at about 1.1 seconds, and the same 1.1 seconds
       before the farm was enlarged as after. Asked as three separate round
       trips from Node, as this was written, the answers can arrive after
       she has already got there and picked the crop. On a loaded CI runner
       they did, twice in one run: once reporting the harvested inventory,
       once the emptied plot. Dispatching the click from inside the page and
       reading in the same synchronous turn closes the window altogether,
       because the walk cannot advance until the next animation frame. The
       event is the same MouseEvent tapPlot sends; this test just has to
       send it from somewhere it can read the answer without yielding. */
    const justTapped = await page.evaluate((key) => {
      document.querySelector('#plotsGrid > *')
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const live = window.Farm3DBridge.getState();
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
      return {
        pending: window.Farm3DScene.pendingActions(),
        wheat: live.inventory.wheat,
        saved: saved?.plots?.[0]?.crop ?? null,
      };
    }, SAVE_KEY);

    // The tap has been taken on — and nothing whatever has happened yet.
    expect(justTapped.pending).toBe(1);
    expect(justTapped.wheat).toBe(0);
    expect(justTapped.saved).toBe('wheat');

    await worked(page);
    expect((await inventory(page)).wheat).toBe(3);
  });

  test('a reload mid-walk drops the tap and the crop is still standing', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(3) }));
    await sceneReady(page);

    await tapPlot(page.locator('#plotsGrid > *').nth(3));
    expect(await pending(page)).toBe(1);

    await page.reload();
    await page.waitForSelector('#plotsGrid .plot');

    /* This is why the queue is not in the save: there is no half-finished
       tap to recover, because the farm never knew about it. */
    expect((await readSave(page)).plots[3].crop).toBe('wheat');
    expect((await inventory(page)).wheat).toBe(0);
    await sceneReady(page);
    expect(await pending(page)).toBe(0);
  });

  test('a round of taps is worked through one plot at a time', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(0, 1, 2, 3) }));
    await sceneReady(page);

    for (const i of [0, 1, 2, 3]) await tapPlot(page.locator('#plotsGrid > *').nth(i));

    /* One plot at a time is the point: four taps cannot all have been
       carried out by the time the fourth one is made, however fast they
       arrive. (Asserting the queue is exactly four deep would instead be
       asserting how quickly the test can click, which is not a property of
       the game — and duly failed on a loaded machine.) */
    expect((await inventory(page)).wheat).toBeLessThan(12);

    await worked(page);
    expect((await inventory(page)).wheat).toBe(12);
  });

  test('tapping the same plot twice does not queue it twice', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(3) }));
    await sceneReady(page);

    /* Both taps and the read in one synchronous turn, the way the test
       above reads its answer. Sent as three round trips, a long task
       landing between them — the town being built while the page loads —
       gave the walk a frame long enough to finish in, and the queue read
       nought, which is the walk being quick rather than the queue being
       wrong. */
    const queued = await page.evaluate(() => {
      const plot = document.querySelectorAll('#plotsGrid > *')[3];
      plot.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      plot.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return window.Farm3DScene.pendingActions();
    });
    expect(queued).toBe(1);
  });

  test('a job the world has changed under is dropped, not swapped for another', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(3) }));
    await sceneReady(page);

    await tapPlot(page.locator('#plotsGrid > *').nth(3));
    // While she is still crossing the yard, the crop she set out to harvest
    // rots. Clearing it is a different job, and not one anybody asked for.
    await page.evaluate(() => {
      const plot = window.Farm3DBridge.getState().plots[3];
      plot.rotten = true;
      plot.spoilsAt = Date.now() - 1;
    });

    await worked(page);
    expect(await livePlot(page, 3)).toEqual({ crop: 'wheat', rotten: true, wheat: 0 });
  });

  test('a farm replaced under her drops the round she was on', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(3) }));
    await sceneReady(page);

    await tapPlot(page.locator('#plotsGrid > *').nth(3));
    expect(await pending(page)).toBe(1);

    /* What Start Over does, and what picking up a newer save from another tab
       does: replace the farm wholesale. The new one is set up to look exactly
       like the old one at plot 3, so re-checking the intent would happily
       harvest it — only noticing that the world itself changed can tell that
       this is somebody else's plot 3 now. */
    await page.evaluate(() => {
      const fresh = freshState();
      fresh.farmer = 'female';
      fresh.plots[3] = { crop: 'wheat', plantedAt: Date.now() / 1000 - 60, spoilsAt: null, rotten: false };
      state = fresh;
      render();
    });

    await worked(page);
    expect(await livePlot(page, 3)).toEqual({ crop: 'wheat', rotten: false, wheat: 0 });
  });

  test('a job taken on the farm tab still finishes from another tab', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(0) }));
    await sceneReady(page);

    await tapPlot(page.locator('#plotsGrid > *').first());
    await page.getByRole('button', { name: /Market/ }).click();

    // Walking is not drawn while the field is off screen, but it still
    // happens: a tap must not be swallowed by changing tabs.
    await worked(page);
    expect((await inventory(page)).wheat).toBe(3);
  });

  test('a refusal comes back straight away, without a walk', async ({ page }) => {
    await load(page, makeSave({ coins: 0, selectedSeed: 'wheat' }));
    await sceneReady(page);

    await tapPlot(page.locator('#plotsGrid .plot.empty').first());

    await expect(page.locator('#toast')).toHaveText(/not enough coins/i);
    expect(await pending(page)).toBe(0);
  });

  test('reduced motion works the plot on the spot', async ({ page, browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const quiet = await context.newPage();
    await load(quiet, banked({ plots: ripeAt(0) }));
    await sceneReady(quiet);

    await tapPlot(quiet.locator('#plotsGrid > *').first());

    // Nothing to wait for: a player who turned motion off gets the old game.
    expect((await readSave(quiet)).inventory.wheat).toBe(3);
    expect(await pending(quiet)).toBe(0);
    await context.close();
  });

  /* ---------------------------------------------------------------- */
  /* The pen shares the walk queue                                     */
  /* ---------------------------------------------------------------- */

  const readyCow = () => [{ id: 1, state: 'producing', feedAt: secondsAgo(60) }]; // ripe in 45
  const hungryCowFixture = () => [{ id: 1, state: 'hungry', feedAt: null }];
  const hungryDogFixture = () => [{ id: 90, state: 'hungry', feedAt: null }];

  test('milk is only ever collected by a farmer standing next to a cow', async ({ page }) => {
    await load(page, banked({ cows: readyCow() }));
    await sceneReady(page);
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#cowList .animal-btn').click();

    // The tap was taken — nothing about the cow or the stores has moved yet.
    expect(await pending(page)).toBe(1);
    expect((await inventory(page)).milk).toBe(0);
    expect((await readSave(page)).cows[0].state).toBe('producing');

    await worked(page);
    expect((await inventory(page)).milk).toBe(2);
    expect((await readSave(page)).cows[0].state).toBe('hungry');
  });

  test('feeding a hungry animal also sends her to the stable', async ({ page }) => {
    await load(page, banked({
      cows: hungryCowFixture(),
      inventory: { wheat: 0, corn: 4, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await sceneReady(page);
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#cowList .animal-btn').click();
    expect(await pending(page)).toBe(1);
    expect((await readSave(page)).cows[0].state).toBe('hungry');

    await worked(page);
    expect((await readSave(page)).cows[0].state).toBe('producing');
    expect((await inventory(page)).corn).toBe(2);
  });

  test('feeding a dog a chicken walks there too, after the confirmation', async ({ page }) => {
    await load(page, banked({
      dogs: hungryDogFixture(),
      chickens: [{ id: 2, state: 'hungry', feedAt: null }],
    }));
    await sceneReady(page);
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#dogList .prey-btn').first().click(); // chicken, no confirmation needed
    expect(await pending(page)).toBe(1);
    expect((await readSave(page)).chickens).toHaveLength(1); // not slaughtered yet — she has not arrived

    await worked(page);
    expect((await readSave(page)).chickens).toHaveLength(0);
    expect((await readSave(page)).dogs[0].state).toBe('producing');
  });

  test('declining to slaughter a cow never sends her anywhere', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, banked({ dogs: hungryDogFixture(), cows: hungryCowFixture() }));
    await sceneReady(page);
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#dogList .prey-btn').nth(2).click(); // cow — asks first
    await page.waitForTimeout(300);

    // The confirmation runs before any job is queued, so declining it never
    // sends her walking in the first place.
    expect(await pending(page)).toBe(0);
    expect((await readSave(page)).cows).toHaveLength(1);
  });

  test('an animal refusal comes back straight away, without a walk', async ({ page }) => {
    // The Feed button is disabled whenever this would fail, so a real click
    // can never reach the refusal — the same defence plotIntentBlocker gives
    // plants exists here too, just behind a UI door that never opens on it.
    // Calling the handler directly is the only way to exercise it.
    await load(page, banked({
      cows: hungryCowFixture(),
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await sceneReady(page);
    await page.getByRole('button', { name: /Animals/ }).click();
    await expect(page.locator('#cowList .animal-btn')).toBeDisabled();

    await page.evaluate(() => window.Farm3DBridge.handleAnimalTap('cow', 1, 'feed'));

    await expect(page.locator('#toast')).toContainText('needs 2 Corn');
    expect(await pending(page)).toBe(0);
  });

  test('an animal sold while she is on the way is not there when she arrives', async ({ page }) => {
    await load(page, banked({ cows: readyCow() }));
    await sceneReady(page);
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#cowList .animal-btn').click();
    expect(await pending(page)).toBe(1);

    // Sold out from under the job, the way a starving death or another tab
    // acting on the same save could also remove it mid-walk.
    await page.evaluate(() => {
      state.cows = [];
      saveState();
    });

    await worked(page);
    expect((await inventory(page)).milk).toBe(0);
  });

  test('reduced motion works the pen on the spot too', async ({ page, browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const quiet = await context.newPage();
    await load(quiet, banked({ cows: readyCow() }));
    await sceneReady(quiet);
    await quiet.getByRole('button', { name: /Animals/ }).click();

    await quiet.locator('#cowList .animal-btn').click();

    // Collected immediately: producing -> hungry is what a tap does now.
    expect((await readSave(quiet)).cows[0].state).toBe('hungry');
    expect(await pending(quiet)).toBe(0);
    await context.close();
  });
});

/* ------------------------------------------------------------------ */
/* Animals                                                             */
/* ------------------------------------------------------------------ */

test.describe('animals', () => {
  test('buy, feed, collect and sell a cow', async ({ page }) => {
    await load(page, makeSave({
      coins: 500,
      inventory: { wheat: 0, corn: 20, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#buyCowBtn').click();
    await expect.poll(() => coins(page)).toBe(400); // cow base cost 100
    await expect(page.locator('#cowList .animal-card')).toHaveCount(1);

    await page.locator('#cowList .animal-btn').click(); // feed: 2 corn
    await worked(page);
    await expect.poll(async () => (await inventory(page)).corn).toBe(18);
    await expect(page.locator('#cowList .animal-state.producing')).toHaveCount(1);

    // Fast-forward past the production timer. Mutating the live state avoids
    // a reload, during which the outgoing page would save over the edit.
    await page.evaluate(() => { state.cows[0].feedAt = Date.now() / 1000 - 60; });

    await expect(page.locator('#cowList .animal-state.ready')).toHaveCount(1);
    await page.locator('#cowList .animal-btn').click(); // collect
    await worked(page);
    await expect.poll(async () => (await inventory(page)).milk).toBe(2);

    const before = await coins(page);
    page.on('dialog', (d) => d.accept()); // selling asks for confirmation
    await page.locator('#cowList .animal-btn-sell').click();
    await expect.poll(() => coins(page)).toBe(before + 50); // half of base cost
    await expect(page.locator('#cowList p')).toHaveCount(1); // empty-state text
  });

  test('selling an animal asks first, and declining keeps it', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, makeSave({
      coins: 0,
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#cowList .animal-btn-sell').click();
    await page.waitForTimeout(300);

    const s = await readSave(page);
    expect(s.cows).toHaveLength(1);
    expect(s.coins).toBe(0);
    await expect(page.locator('#cowList .animal-card')).toHaveCount(1);
  });

  test('the sell prompt names the refund and the cost of buying back', async ({ page }) => {
    const messages = [];
    page.on('dialog', (d) => { messages.push(d.message()); d.dismiss(); });
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#cowList .animal-btn-sell').click();
    await expect.poll(() => messages.length).toBe(1);
    expect(messages[0]).toContain('50 coins');   // half the 100-coin base
    expect(messages[0]).toContain('170 coins');  // buying another, one already owned
  });

  test('accepting the prompt sells the animal', async ({ page }) => {
    page.on('dialog', (d) => d.accept());
    await load(page, makeSave({
      coins: 0,
      sheep: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
      unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.locator('#sheepList .animal-btn-sell').click();

    await expect.poll(() => coins(page)).toBe(75); // half the 150-coin base
    expect((await readSave(page)).sheep).toEqual([]);
  });

  test('feeding is blocked without enough crops', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#cowList .animal-btn')).toBeDisabled();
  });

  test('the feed button names the food that animal eats', async ({ page }) => {
    await load(page, makeSave({
      chickens: [{ id: 1, state: 'hungry', feedAt: null }],
      cows: [{ id: 2, state: 'hungry', feedAt: null }],
      sheep: [{ id: 3, state: 'hungry', feedAt: null }],
      nextAnimalId: 4,
      inventory: { wheat: 5, corn: 5, carrot: 5, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#chickenList .animal-btn')).toHaveText('Feed (1 🌾)');
    await expect(page.locator('#cowList .animal-btn')).toHaveText('Feed (2 🌽)');
    await expect(page.locator('#sheepList .animal-btn')).toHaveText('Feed (2 🥕)');
  });

  test('a pig eats greens, and what it gives goes into the next beds and not to market', async ({ page }) => {
    const empty = () => ({ crop: null, plantedAt: null });
    await load(page, makeSave({
      coins: 500, selectedSeed: 'pumpkin', pasture: true,
      pigs: [{ id: 1, state: 'hungry', feedAt: null }], nextAnimalId: 2,
      plots: Array.from({ length: 16 }, empty),
      inventory: { wheat: 0, greens: 3, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await page.getByRole('button', { name: /Animals/ }).click();
    const feed = page.locator('#pigList .animal-btn').first();
    await expect(feed).toHaveText('Feed (2 🥬)');
    await feed.click();
    await expect.poll(async () => (await readSave(page)).inventory.greens, { timeout: 25_000 }).toBe(1); // she walks there
    // It is done, and is collected: two buckets, and nothing in the storehouse for it.
    await page.evaluate(() => { state.pigs[0].feedAt -= 9e4; });
    await expect(feed).toHaveText('Collect 🪣');
    await feed.click();
    await expect.poll(async () => (await readSave(page)).compost, { timeout: 25_000 }).toBe(2);
    expect(Object.keys((await readSave(page)).inventory)).not.toContain('compost');
    await expect(page.locator('#sellList')).not.toContainText(/compost/i);

    // Three beds are sown: the first two have it and are ready in three quarters of the time.
    const sown = await page.evaluate(() => {
      [0, 1, 2].forEach((i) => plantSeed(i));
      const whole = cropGrowTime(CROPS.pumpkin);
      const at = (i, share) => { state.plots[i].plantedAt = nowSec() - whole * share; return plotProgress(state.plots[i]); };
      return {
        dug: state.plots.slice(0, 3).map((p) => p.dug), left: state.compost,
        soon: at(0, 0.76), notYet: at(1, 0.74), without: at(2, 0.76),
      };
    });
    expect(sown.dug).toEqual([true, true, false]);
    expect(sown.left).toBe(0);
    expect(sown.soon).toBe(1);
    expect(sown.notYet).toBeLessThan(1);
    expect(sown.without).toBeCloseTo(0.76, 2);
    // What is picked leaves plain earth behind it.
    expect(await page.evaluate(() => { harvestPlot(0); state.compost = 0; plantSeed(0); return state.plots[0].dug; })).toBe(false);
  });

  test('compost and the beds it is in are still there after a reload, and an old save has none', async ({ page }) => {
    await load(page, makeSave({
      compost: 3, pigs: [{ id: 4, state: 'hungry', feedAt: null }], nextAnimalId: 5,
      plots: Array.from({ length: 16 }, (_, i) => (i === 0 ? { crop: 'pumpkin', plantedAt: Date.now() / 1000, dug: true } : { crop: null, plantedAt: null, dug: true })),
    }));
    expect(await page.evaluate(() => [state.compost, state.pigs.length, state.plots[0].dug, state.plots[1].dug])).toEqual([3, 1, true, false]);
    expect(await page.evaluate(() => { const s = migrateSave({ day: 4, plots: [], sheep: [] }); return [s.pigs, s.compost, migrateSave({ compost: -2 }).compost, migrateSave({ compost: 'lots' }).compost]; })).toEqual([[], 0, 0, 0]);
  });

  test('a dog is never offered a pig, and the badge for one of each asks for no pig', async ({ page }) => {
    await load(page, makeSave({
      pigs: [{ id: 1, state: 'hungry', feedAt: null }], dogs: [{ id: 2, state: 'hungry', feedAt: null }], nextAnimalId: 3,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();
    await expect(page.locator('#dogList')).not.toContainText(/pig/i);
    expect(await page.evaluate(() => ACHIEVEMENTS.find((a) => a.id === 'full_barn').check({ cows: [1], chickens: [1], sheep: [1], pigs: [] }))).toBe(true);
  });

  test('an animal will not eat the wrong food', async ({ page }) => {
    // Plenty of wheat, but a cow eats corn.
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
      inventory: { wheat: 99, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#cowList .animal-btn')).toBeDisabled();
    await expect(page.locator('#cowList .animal-state.hungry')).toHaveCount(1);
  });
});

/* ------------------------------------------------------------------ */
/* Feed economics                                                      */
/* ------------------------------------------------------------------ */

test.describe('feed economics', () => {
  test('feeding costs more the more valuable the produce', async ({ page }) => {
    await load(page, makeSave());

    const economics = await page.evaluate(() =>
      ['chicken', 'cow', 'sheep'].map((kind) => {
        const def = ANIMALS[kind];
        return {
          kind,
          feedCost: def.feed.amount * GOODS[def.feed.good].sellPrice,
          produceValue: def.produceYield * GOODS[def.produceKey].sellPrice,
        };
      }));

    // Ordered by produce value, feed cost must rise in step...
    const byValue = [...economics].sort((a, b) => a.produceValue - b.produceValue);
    expect(byValue.map((e) => e.kind)).toEqual(['chicken', 'cow', 'sheep']);
    for (let i = 1; i < byValue.length; i += 1) {
      expect(byValue[i].feedCost,
        `${byValue[i].kind} should cost more to feed than ${byValue[i - 1].kind}`)
        .toBeGreaterThan(byValue[i - 1].feedCost);
    }
    // ...while every animal still turns a profit.
    economics.forEach((e) => {
      expect(e.produceValue, `${e.kind} should be worth keeping`).toBeGreaterThan(e.feedCost);
    });
  });

  test('every animal that eats produce has its own food', async ({ page }) => {
    await load(page, makeSave());

    const foods = await page.evaluate(() => ANIMAL_ORDER
      .filter((kind) => !ANIMALS[kind].eatsLivestock)
      .map((kind) => ANIMALS[kind].feed.good));

    expect(new Set(foods).size, 'each animal should have its own food').toBe(foods.length);
    // The dog is the exception: it is fed livestock, not produce.
    expect(await page.evaluate(() => ANIMALS.dog.feed)).toBeNull();
    expect(await page.evaluate(() => ANIMALS.dog.eatsLivestock)).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Guardians: dogs and cats                                            */
/* ------------------------------------------------------------------ */

test.describe('guardians', () => {
  const onDutyDog = (t = 0) => [{ id: 90, state: 'producing', feedAt: secondsAgo(t) }];
  const hungryDog = () => [{ id: 90, state: 'hungry', feedAt: null }];

  const wolfNow = (page) => page.evaluate(() => {
    state.nextWolfRaidAt = Date.now();
    updateRaids();
  });
  const pestNow = (page) => page.evaluate(() => {
    state.nextPestRaidAt = Date.now();
    updateRaids();
  });

  const herdSize = async (page) => {
    const s = await readSave(page);
    return s.cows.length + s.chickens.length + s.sheep.length;
  };

  test('a dog on duty turns a wolf away', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      sheep: [{ id: 2, state: 'hungry', feedAt: null }],
      dogs: onDutyDog(),
      nextAnimalId: 91,
    }));

    await wolfNow(page);

    await expect(page.locator('#toast')).toContainText('chased off a wolf');
    expect(await herdSize(page)).toBe(2);
  });

  test('without a dog a wolf takes an animal', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      sheep: [{ id: 2, state: 'hungry', feedAt: null }],
      nextAnimalId: 3,
    }));

    await wolfNow(page);

    await expect(page.locator('#toast')).toContainText('A wolf took');
    expect(await herdSize(page)).toBe(1);
  });

  test('a hungry dog is not guarding anything', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      dogs: hungryDog(),
      nextAnimalId: 91,
    }));

    await wolfNow(page);

    expect(await herdSize(page)).toBe(0);
  });

  test('a cat on duty keeps the crows off', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(3) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
      cats: [{ id: 92, state: 'producing', feedAt: secondsAgo(0) }],
      nextAnimalId: 93,
    }));

    await pestNow(page);

    await expect(page.locator('#toast')).toContainText('saw off the crows');
    expect((await readSave(page)).plots[0].crop).toBe('wheat');
  });

  test('without a cat the crows eat a crop', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(3) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await pestNow(page);

    await expect(page.locator('#toast')).toContainText('Crows ate');
    expect((await readSave(page)).plots[0].crop).toBeNull();
  });

  test('a wolf finds nothing to take on an empty farm', async ({ page }) => {
    await load(page, makeSave());
    await wolfNow(page);
    expect(await herdSize(page)).toBe(0); // no crash, nothing lost
  });

  test('a guardian goes off duty when its meal runs out', async ({ page }) => {
    await load(page, makeSave({
      dogs: [{ id: 90, state: 'producing', feedAt: secondsAgo(1000) }],
      nextAnimalId: 91,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#dogList .animal-state.hungry')).toHaveCount(1);
    expect((await readSave(page)).dogs[0].state).toBe('hungry');
  });

  test('a guardian has nothing to collect, only a shift to run down', async ({ page }) => {
    await load(page, makeSave({
      dogs: onDutyDog(),
      nextAnimalId: 91,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#dogList .animal-state.onduty')).toHaveCount(1);
    await expect(page.locator('#dogList .animal-btn')).toBeDisabled();
    await expect(page.locator('#dogList .animal-btn')).toHaveText('On duty');
  });

  test('a cat is fed on produce, a dog on livestock', async ({ page }) => {
    await load(page, makeSave({
      dogs: hungryDog(),
      cats: [{ id: 91, state: 'hungry', feedAt: null }],
      chickens: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 92,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 2, egg: 2, wool: 0 },
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#catList .animal-btn')).toHaveText('Feed (1 🥛)');
    // The dog gets one button per animal it could be given, not a food cost.
    await expect(page.locator('#dogList .prey-btn')).toHaveCount(3);
    await expect(page.locator('#dogList .prey-btn').first()).toHaveText('🐔 1½ h');

    await page.locator('#catList .animal-btn').click();
    await worked(page);
    await expect.poll(async () => (await inventory(page)).milk).toBe(1);
    await expect(page.locator('#catList .animal-state.onduty')).toHaveCount(1);

    // Eggs are no longer dog food; the chicken itself is.
    await page.locator('#dogList .prey-btn').first().click();
    await worked(page);
    await expect(page.locator('#dogList .animal-state.onduty')).toHaveCount(1);
    const s = await readSave(page);
    expect(s.chickens).toEqual([]);
    expect(s.inventory.egg).toBe(2);
  });

  test('a raid that fell due while away is skipped, not resolved', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));

    // Overdue by far more than the staleness window: the player was gone.
    await page.evaluate(() => {
      state.nextWolfRaidAt = Date.now() - 10 * 60 * 1000;
      updateRaids();
    });

    expect(await herdSize(page)).toBe(1);
    // ...and the clock is pushed out rather than firing again immediately.
    expect((await readSave(page)).nextWolfRaidAt).toBeGreaterThan(Date.now());
  });

  /* ---------------------------------------------------------------- */
  /* Guard coverage: one guardian only covers so much                  */
  /* ---------------------------------------------------------------- */

  const GUARD_CAPACITY = 4;

  /** Pins the raid roll so partial coverage becomes a deterministic outcome. */
  const pinRandom = (page, value) =>
    page.evaluate((v) => { Math.random = () => v; }, value);

  const onDutyDogs = (n) =>
    Array.from({ length: n }, (_, i) => ({ id: 90 + i, state: 'producing', feedAt: secondsAgo(0) }));
  const onDutyCats = (n) =>
    Array.from({ length: n }, (_, i) => ({ id: 70 + i, state: 'producing', feedAt: secondsAgo(0) }));
  /** A herd of `n` chickens, which are livestock and so wolf bait. */
  const flock = (n) =>
    Array.from({ length: n }, (_, i) => ({ id: i + 1, state: 'hungry', feedAt: null }));
  const plantedPlots = (n) => [
    ...Array.from({ length: n }, () => ({ crop: 'wheat', plantedAt: secondsAgo(3) })),
    ...Array.from({ length: PLOT_COUNT - n }, () => ({ crop: null, plantedAt: null })),
  ];
  const plantedCount = async (page) =>
    (await readSave(page)).plots.filter((p) => p.crop).length;

  test('one dog cannot cover a herd of twelve', async ({ page }) => {
    await load(page, makeSave({ chickens: flock(12), dogs: onDutyDogs(1), nextAnimalId: 100 }));
    // Coverage is 4/12, so a roll above that gets through.
    await pinRandom(page, 0.99);
    await wolfNow(page);

    await expect(page.locator('#toast')).toContainText('spread too thin');
    expect(await herdSize(page)).toBe(11);
  });

  test('three dogs do cover a herd of twelve', async ({ page }) => {
    await load(page, makeSave({ chickens: flock(12), dogs: onDutyDogs(3), nextAnimalId: 100 }));
    // 3 x 4 = 12: full cover, so even the worst roll is turned away.
    await pinRandom(page, 0.99);
    await wolfNow(page);

    await expect(page.locator('#toast')).toContainText('chased off a wolf');
    expect(await herdSize(page)).toBe(12);
  });

  test('a herd that outgrows its dog starts losing animals again', async ({ page }) => {
    // Exactly at capacity: covered.
    await load(page, makeSave({
      chickens: flock(GUARD_CAPACITY),
      dogs: onDutyDogs(1),
      nextAnimalId: 100,
    }));
    await pinRandom(page, 0.99);
    await wolfNow(page);
    expect(await herdSize(page)).toBe(GUARD_CAPACITY);

    // Buy one more than the dog can watch and the cover is no longer total.
    await page.evaluate(() => {
      state.chickens.push({ id: 500, state: 'hungry', feedAt: null, starvesAt: null });
    });
    await wolfNow(page);
    expect(await herdSize(page)).toBe(GUARD_CAPACITY); // 5 - 1 lost
  });

  test('one cat cannot cover a full field', async ({ page }) => {
    await load(page, makeSave({ plots: plantedPlots(12), cats: onDutyCats(1), nextAnimalId: 100 }));
    await pinRandom(page, 0.99);
    await pestNow(page);

    await expect(page.locator('#toast')).toContainText('spread too thin');
    expect(await plantedCount(page)).toBe(11);
  });

  test('three cats do cover twelve planted plots', async ({ page }) => {
    await load(page, makeSave({ plots: plantedPlots(12), cats: onDutyCats(3), nextAnimalId: 100 }));
    await pinRandom(page, 0.99);
    await pestNow(page);

    await expect(page.locator('#toast')).toContainText('saw off the crows');
    expect(await plantedCount(page)).toBe(12);
  });

  test('a hungry guardian contributes no cover', async ({ page }) => {
    await load(page, makeSave({
      chickens: flock(4),
      // Two dogs, but only one has been fed.
      dogs: [
        { id: 90, state: 'producing', feedAt: secondsAgo(0) },
        { id: 91, state: 'hungry', feedAt: null },
      ],
      nextAnimalId: 100,
    }));

    expect(await page.evaluate(() => guardCapacity('dog'))).toBe(GUARD_CAPACITY);
  });

  test('the animals tab reports how much of the farm is covered', async ({ page }) => {
    await load(page, makeSave({ chickens: flock(9), dogs: onDutyDogs(1), nextAnimalId: 100 }));
    await page.getByRole('button', { name: /Animals/ }).click();

    const status = page.locator('#dogGuardStatus');
    await expect(status).toContainText('covering 4 of 9 animals');
    await expect(status).toContainText('buy 2 more');
    await expect(status).toHaveClass(/short/);

    // Feed enough dogs to close the gap and the warning clears.
    await page.evaluate(() => {
      state.dogs.push(
        { id: 91, state: 'producing', feedAt: Date.now() / 1000 },
        { id: 92, state: 'producing', feedAt: Date.now() / 1000 },
      );
      render();
    });
    await expect(status).toContainText('all 9 animals covered');
    await expect(status).not.toHaveClass(/short/);
  });

  test('an unguarded farm says so plainly', async ({ page }) => {
    await load(page, makeSave({ chickens: flock(3), nextAnimalId: 100 }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await expect(page.locator('#dogGuardStatus')).toContainText('all 3 animals unguarded');
    await expect(page.locator('#catGuardStatus')).toContainText('Nothing planted');
  });

  /* ---------------------------------------------------------------- */
  /* You can see the raid happen                                       */
  /* ---------------------------------------------------------------- */

  const actors = (page, sel = '') => page.locator(`#fxLayer .raid-actor${sel}`);
  // By data-tab: since the City tab became "Farm City", /Farm/ names two tabs.
  const openFarm = (page) => page.locator('.tab-btn[data-tab="farm"]').click();
  const openAnimals = (page) => page.getByRole('button', { name: /Animals/ }).click();

  const oneWheat = () => [
    { crop: 'wheat', plantedAt: secondsAgo(3) },
    ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
  ];

  /* With the garden in front of her it is crows, in the garden: raiders.spec.js.
     What is here is for whoever is at another tab when they come. */
  test('crows are shown arriving when they eat a crop', async ({ page }) => {
    await load(page, makeSave({ plots: oneWheat() }));
    await openAnimals(page);

    await pestNow(page);

    await expect(actors(page, '.crow')).toHaveCount(3);
    // Undefended, so no cat turns up and the crows leave with it.
    await expect(actors(page, '.guard')).toHaveCount(0);
    await expect(actors(page, '.crow.steals')).toHaveCount(3);
  });

  test('the plot that was raided is flagged where it stands', async ({ page }) => {
    await load(page, makeSave({ plots: oneWheat() }));
    await openFarm(page);

    /* The flag takes itself off again after 900ms, which is shorter than a
       round trip from Node reliably is, so polling for it afterwards caught
       the pulse only about half the time. Watching for it instead records the
       flag as it goes on and races nothing — and it can say which plot was
       marked, which is the half of this test the name promises and a bare
       count never checked.

       Plots are collected rather than counted because redrawing one rewrites
       its class attribute, so a single pulse can be seen more than once. */
    await page.evaluate(() => {
      const grid = document.querySelector('#plotsGrid');
      const hits = new Set();
      window.__raidHits = () => [...hits].sort();
      new MutationObserver((records) => {
        for (const { target } of records) {
          if (target.classList.contains('raid-hit')) {
            hits.add([...grid.children].indexOf(target));
          }
        }
      }).observe(grid, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });

    await pestNow(page);

    // The wheat sits in the first plot, and is the only crop there is to lose.
    await expect.poll(() => page.evaluate(() => window.__raidHits())).toEqual([0]);
  });

  test('a cat is shown seeing the crows off', async ({ page }) => {
    await load(page, makeSave({
      plots: oneWheat(),
      cats: [{ id: 92, state: 'producing', feedAt: secondsAgo(0) }],
      nextAnimalId: 93,
    }));
    await openAnimals(page);

    await pestNow(page);

    await expect(actors(page, '.crow')).toHaveCount(3);
    await expect(actors(page, '.guard.cat')).toHaveCount(1);
    // Driven off rather than carrying anything away.
    await expect(actors(page, '.crow.flees')).toHaveCount(3);
    expect((await readSave(page)).plots[0].crop).toBe('wheat');
  });

  test('a wolf is shown arriving when it takes an animal', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));
    await openAnimals(page);

    await wolfNow(page);

    await expect(actors(page, '.wolf.steals')).toHaveCount(1);
    await expect(actors(page, '.guard')).toHaveCount(0);
  });

  test('a dog is shown chasing the wolf off', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      dogs: onDutyDog(),
      nextAnimalId: 91,
    }));
    await openAnimals(page);

    await wolfNow(page);

    await expect(actors(page, '.wolf.flees')).toHaveCount(1);
    await expect(actors(page, '.guard.dog')).toHaveCount(1);
    expect(await herdSize(page)).toBe(1);
  });

  test('a raid is still visible from another tab', async ({ page }) => {
    await load(page, makeSave({ plots: oneWheat() }));
    await page.getByRole('button', { name: /Market/ }).click();

    await pestNow(page);

    // No plot to aim at from here, but the crows still cross the screen.
    await expect(actors(page, '.crow')).toHaveCount(3);
  });

  test('the actors are cleaned up once the raid is over', async ({ page }) => {
    await load(page, makeSave({ plots: oneWheat() }));
    await openAnimals(page);

    await pestNow(page);
    await expect(actors(page)).toHaveCount(3);

    await expect(actors(page)).toHaveCount(0, { timeout: 6000 });
  });

  test('two raids at once do not pile up on screen', async ({ page }) => {
    await load(page, makeSave({
      plots: oneWheat(),
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 2,
    }));
    await openAnimals(page);

    await pestNow(page);
    await wolfNow(page); // lands while the crows are still in flight

    await expect(actors(page, '.crow')).toHaveCount(3);
    await expect(actors(page, '.wolf')).toHaveCount(0);
  });

  test('nothing is animated when the player asked for less motion', async ({ page, browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const quiet = await context.newPage();
    await load(quiet, makeSave({ plots: oneWheat() }));
    await openAnimals(quiet);

    await pestNow(quiet);

    await expect(quiet.locator('#fxLayer .raid-actor')).toHaveCount(0);
    // The raid still happened, and is still reported.
    await expect(quiet.locator('#toast')).toContainText('Crows ate');
    expect((await readSave(quiet)).plots[0].crop).toBeNull();
    await context.close();
  });

  /* ---------------------------------------------------------------- */
  /* Dogs eat livestock                                                */
  /* ---------------------------------------------------------------- */

  const preyBtn = (page, i) => page.locator('#dogList .prey-btn').nth(i);
  const acceptConfirms = (page) => page.on('dialog', (d) => d.accept());

  test('a bigger animal buys a longer watch', async ({ page }) => {
    await load(page, makeSave({ dogs: hungryDog(), nextAnimalId: 91 }));

    const shifts = await page.evaluate(() =>
      DOG_PREY_ORDER.map((k) => DOG_PREY[k].shiftHours));

    // chicken < sheep < cow, strictly increasing with the size of the animal.
    expect(shifts).toEqual([...shifts].sort((a, b) => a - b));
    expect(new Set(shifts).size).toBe(shifts.length);
  });

  test('feeding a dog a chicken costs the chicken', async ({ page }) => {
    await load(page, makeSave({
      dogs: hungryDog(),
      chickens: [{ id: 1, state: 'hungry', feedAt: null }, { id: 2, state: 'hungry', feedAt: null }],
      nextAnimalId: 91,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await preyBtn(page, 0).click(); // chicken, no confirmation
    await worked(page);

    await expect(page.locator('#toast')).toContainText('Slaughtered a Chicken');
    const s = await readSave(page);
    expect(s.chickens).toHaveLength(1);
    expect(s.dogs[0].state).toBe('producing');
    expect(s.dogs[0].shiftHours).toBe(1.5);
  });

  test('a cow keeps the dog on duty far longer than a chicken', async ({ page }) => {
    acceptConfirms(page);
    await load(page, makeSave({
      dogs: hungryDog(),
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 91,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await preyBtn(page, 2).click(); // cow
    await worked(page);

    const s = await readSave(page);
    expect(s.cows).toEqual([]);
    expect(s.dogs[0].shiftHours).toBe(5.5);
    // The shift really is longer: a dog 200s in is still working.
    await page.evaluate(() => { state.dogs[0].feedAt = Date.now() / 1000 - 200; });
    await expect(page.locator('#dogList .animal-state.onduty')).toHaveCount(1);
  });

  test('giving up a cow asks first', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, makeSave({
      dogs: hungryDog(),
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      nextAnimalId: 91,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await preyBtn(page, 2).click();
    await page.waitForTimeout(300);

    const s = await readSave(page);
    expect(s.cows).toHaveLength(1); // declined, so nothing was lost
    expect(s.dogs[0].state).toBe('hungry');
  });

  test('with empty pens there is nothing to feed the dog', async ({ page }) => {
    await load(page, makeSave({ dogs: hungryDog(), nextAnimalId: 91 }));
    await page.getByRole('button', { name: /Animals/ }).click();

    for (let i = 0; i < 3; i += 1) await expect(preyBtn(page, i)).toBeDisabled();
    // Buying an animal is what puts a meal back on the table.
    await page.evaluate(() => {
      state.chickens.push({ id: 5, state: 'hungry', feedAt: null, starvesAt: null });
      render();
    });
    await expect(preyBtn(page, 0)).toBeEnabled();
  });

  test('a producing animal is spared while an idle one is available', async ({ page }) => {
    await load(page, makeSave({
      dogs: hungryDog(),
      chickens: [
        { id: 1, state: 'producing', feedAt: secondsAgo(2) },
        { id: 2, state: 'hungry', feedAt: null },
      ],
      nextAnimalId: 91,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await preyBtn(page, 0).click();
    await worked(page);

    // The one mid-cycle is left alone; the idle one goes.
    const s = await readSave(page);
    expect(s.chickens).toHaveLength(1);
    expect(s.chickens[0].state).toBe('producing');
  });

  test('eggs no longer feed a dog', async ({ page }) => {
    await load(page, makeSave({
      dogs: hungryDog(),
      nextAnimalId: 91,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 9, wool: 0 },
    }));

    // A barn full of eggs and no livestock leaves the dog hungry.
    await page.evaluate(() => feedAnimal('dog', 90));
    const s = await readSave(page);
    expect(s.dogs[0].state).toBe('hungry');
    expect(s.inventory.egg).toBe(9);
  });
});

/* ------------------------------------------------------------------ */
/* Spoilage                                                            */
/* ------------------------------------------------------------------ */

test.describe('spoilage', () => {
  const CROP_SPOIL_MS = DAY_LENGTH_MS;

  /** One ripe wheat plot, the rest empty. */
  const ripeField = (plot = {}) => ([
    { crop: 'wheat', plantedAt: secondsAgo(60), ...plot },
    ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
  ]);

  const firstPlot = (page) => page.locator('#plotsGrid > *').first();

  /** Moves plot 0's deadline to a chosen point and runs the spoilage pass. */
  const setDeadline = (page, at) => page.evaluate((t) => {
    state.plots[0].spoilsAt = t;
    updateSpoilage();
    render();
  }, at);

  test('a ripe crop starts a shelf-life countdown', async ({ page }) => {
    await load(page, makeSave({ plots: ripeField() }));

    // The growth bar becomes a freshness gauge once the crop is ripe.
    await expect(firstPlot(page).locator('.plot-progress-fill.freshness')).toHaveCount(1);

    await expect.poll(async () => (await readSave(page)).plots[0].spoilsAt)
      .toBeGreaterThan(Date.now());
    const { spoilsAt } = (await readSave(page)).plots[0];
    expect(spoilsAt).toBeLessThanOrEqual(Date.now() + CROP_SPOIL_MS);
  });

  test('the last stretch of shelf life is flagged as wilting', async ({ page }) => {
    await load(page, makeSave({ plots: ripeField() }));
    await expect(firstPlot(page)).toHaveClass(/ready/);

    // Comfortably inside the final 30% of the window, but not past it.
    await setDeadline(page, Date.now() + 0.15 * CROP_SPOIL_MS);

    await expect(firstPlot(page)).toHaveClass(/wilting/);
    await expect(firstPlot(page)).toHaveAttribute('aria-label', /going off soon/);
  });

  test('a crop left past its window rots and yields nothing', async ({ page }) => {
    await load(page, makeSave({ inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 }, plots: ripeField() }));
    await expect(firstPlot(page)).toHaveClass(/ready/);

    await setDeadline(page, Date.now() - 1);

    await expect(firstPlot(page)).toHaveClass(/rotten/);
    expect((await readSave(page)).plots[0].rotten).toBe(true);

    // Tapping it clears the plot rather than paying out a harvest.
    await tapPlot(firstPlot(page));
    await worked(page);
    const s = await readSave(page);
    expect(s.inventory.wheat).toBe(0);
    expect(s.stats.totalHarvested).toBe(0);
    expect(s.plots[0]).toEqual({ crop: null, plantedAt: null, spoilsAt: null, rotten: false, dug: false });
    await expect(firstPlot(page)).toHaveClass(/empty/);
  });

  test('harvesting is refused once a crop has rotted', async ({ page }) => {
    await load(page, makeSave({ plots: ripeField() }));
    await setDeadline(page, Date.now() - 1);

    // Bypass the click handler: even called directly, harvest must not pay out.
    await page.evaluate(() => harvestPlot(0));
    const s = await readSave(page);
    expect(s.inventory.wheat).toBe(0);
    expect(s.plots[0].crop).toBe('wheat');
  });

  test('shelf life does not burn down while the game is closed', async ({ page }) => {
    const away = 20 * 60 * 1000;
    await load(page, makeSave({
      // Left the game with about half the window left; long gone since.
      plots: ripeField({ spoilsAt: Date.now() - away + 0.5 * CROP_SPOIL_MS }),
      lastSeenAt: Date.now() - away,
    }));

    await expect(firstPlot(page)).toHaveClass(/ready/);
    await expect(firstPlot(page)).not.toHaveClass(/rotten/);
    const { spoilsAt } = (await readSave(page)).plots[0];
    // The absence was handed back, so roughly half the window remains.
    expect(spoilsAt - Date.now()).toBeGreaterThan(0.4 * CROP_SPOIL_MS);
  });

  test('a save from before spoilage keeps its ripe crops', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'pumpkin', plantedAt: secondsAgo(600) }, // no spoilsAt field at all
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await expect(firstPlot(page)).toHaveClass(/ready/);
    await expect(firstPlot(page)).not.toHaveClass(/rotten/);
    // A fresh countdown starts from arrival rather than from planting.
    await expect.poll(async () => (await readSave(page)).plots[0].spoilsAt)
      .toBeGreaterThan(Date.now());
  });

  test('crows leave a rotten plot alone', async ({ page }) => {
    await load(page, makeSave({ plots: ripeField() }));
    await setDeadline(page, Date.now() - 1);

    await page.evaluate(() => {
      state.nextPestRaidAt = Date.now();
      updateRaids();
    });

    // Nothing left for them to take, so the plot survives untouched.
    expect((await readSave(page)).plots[0]).toMatchObject({ crop: 'wheat', rotten: true });
  });
});

/* ------------------------------------------------------------------ */
/* Starvation                                                          */
/* ------------------------------------------------------------------ */

test.describe('starvation', () => {
  const ANIMAL_STARVE_MS = 2 * DAY_LENGTH_MS;

  const hungryCow = (extra = {}) => [{ id: 1, state: 'hungry', feedAt: null, ...extra }];

  /** Moves the cow's deadline to a chosen point and runs the starvation pass. */
  const setDeadline = (page, at) => page.evaluate((t) => {
    state.cows[0].starvesAt = t;
    updateStarvation();
    render();
  }, at);

  const openAnimals = (page) => page.getByRole('button', { name: /Animals/ }).click();

  test('a hungry animal starts a starvation countdown', async ({ page }) => {
    await load(page, makeSave({ cows: hungryCow(), nextAnimalId: 2 }));
    await openAnimals(page);

    // The production bar doubles as the hunger gauge while the animal waits.
    await expect(page.locator('#cowList .animal-progress-fill.hunger')).toHaveCount(1);

    await expect.poll(async () => (await readSave(page)).cows[0].starvesAt)
      .toBeGreaterThan(Date.now());
    const { starvesAt } = (await readSave(page)).cows[0];
    expect(starvesAt).toBeLessThanOrEqual(Date.now() + ANIMAL_STARVE_MS);
  });

  test('the last stretch before death is flagged as starving', async ({ page }) => {
    await load(page, makeSave({ cows: hungryCow(), nextAnimalId: 2 }));
    await openAnimals(page);
    await expect(page.locator('#cowList .animal-state.hungry')).toHaveCount(1);

    // Well inside the final quarter of the window, but not past it.
    await setDeadline(page, Date.now() + 0.1 * ANIMAL_STARVE_MS);

    await expect(page.locator('#cowList .animal-state.starving')).toHaveCount(1);
    await expect(page.locator('#toast')).toContainText('is starving');
    expect((await readSave(page)).cows[0].starvingWarned).toBe(true);
  });

  test('an animal left hungry too long dies', async ({ page }) => {
    await load(page, makeSave({ cows: hungryCow(), nextAnimalId: 2 }));
    await openAnimals(page);
    await expect(page.locator('#cowList .animal-card')).toHaveCount(1);

    await setDeadline(page, Date.now() - 1);

    await expect(page.locator('#toast')).toContainText('starved to death');
    expect((await readSave(page)).cows).toEqual([]);
    await expect(page.locator('#cowList p')).toHaveCount(1); // empty-state text
  });

  test('feeding resets the clock', async ({ page }) => {
    await load(page, makeSave({
      cows: hungryCow(),
      nextAnimalId: 2,
      inventory: { wheat: 0, corn: 4, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
    }));
    await openAnimals(page);

    // On the brink, then fed with a moment to spare.
    await setDeadline(page, Date.now() + 0.05 * ANIMAL_STARVE_MS);
    await expect(page.locator('#cowList .animal-state.starving')).toHaveCount(1);
    await page.locator('#cowList .animal-btn').click();
    await worked(page);

    const s = await readSave(page);
    expect(s.cows[0].state).toBe('producing');
    expect(s.cows[0].starvesAt).toBeNull();
    expect(s.cows[0].starvingWarned).toBe(false);

    // ...and once the milk is collected it gets a full window again.
    await page.evaluate(() => { state.cows[0].feedAt = Date.now() / 1000 - 60; });
    await page.locator('#cowList .animal-btn').click(); // collect
    await worked(page);
    await expect.poll(async () => (await readSave(page)).cows[0].starvesAt)
      .toBeGreaterThan(Date.now() + 0.9 * ANIMAL_STARVE_MS);
  });

  test('hunger does not burn down while the game is closed', async ({ page }) => {
    const away = 30 * 60 * 1000;
    await load(page, makeSave({
      // Walked away with about half the window left; long gone since.
      cows: hungryCow({ starvesAt: Date.now() - away + 0.5 * ANIMAL_STARVE_MS }),
      nextAnimalId: 2,
      lastSeenAt: Date.now() - away,
    }));
    await openAnimals(page);

    await expect(page.locator('#cowList .animal-card')).toHaveCount(1);
    await expect(page.locator('#cowList .animal-state.starving')).toHaveCount(0);
    const { starvesAt } = (await readSave(page)).cows[0];
    expect(starvesAt - Date.now()).toBeGreaterThan(0.4 * ANIMAL_STARVE_MS);
  });

  test('a save from before starvation keeps its animals', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'hungry', feedAt: null }], // no starvesAt field at all
      nextAnimalId: 2,
    }));
    await openAnimals(page);

    await expect(page.locator('#cowList .animal-card')).toHaveCount(1);
    // A fresh window starts from arrival rather than from whenever it was fed.
    await expect.poll(async () => (await readSave(page)).cows[0].starvesAt)
      .toBeGreaterThan(Date.now());
  });

  test('guardians starve too', async ({ page }) => {
    await load(page, makeSave({
      dogs: [{ id: 90, state: 'hungry', feedAt: null }],
      nextAnimalId: 91,
    }));
    await openAnimals(page);

    await expect(page.locator('#dogList .animal-progress-fill.hunger')).toHaveCount(1);
    await page.evaluate(() => {
      state.dogs[0].starvesAt = Date.now() - 1;
      updateStarvation();
      render();
    });

    await expect(page.locator('#toast')).toContainText('starved to death');
    expect((await readSave(page)).dogs).toEqual([]);
  });

  test('a starving animal can still be sold rather than lost', async ({ page }) => {
    await load(page, makeSave({ coins: 0, cows: hungryCow(), nextAnimalId: 2 }));
    await openAnimals(page);

    await setDeadline(page, Date.now() + 0.05 * ANIMAL_STARVE_MS);
    await expect(page.locator('#cowList .animal-state.starving')).toHaveCount(1);

    page.on('dialog', (d) => d.accept());
    await page.locator('#cowList .animal-btn-sell').click();
    await expect.poll(() => coins(page)).toBe(50); // half the 100-coin base cost
  });
});

/* ------------------------------------------------------------------ */
/* Market + achievements                                               */
/* ------------------------------------------------------------------ */

test.describe('market', () => {
  test('selling goods pays out and zeroes the stock', async ({ page }) => {
    await load(page, makeSave({
      coins: 0,
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 2, egg: 0, wool: 0 },
    }));
    await page.getByRole('button', { name: /Market/ }).click();

    const milk = page.locator('#sellList .market-item').filter({ hasText: 'Milk' });
    await milk.getByRole('button').click();

    await expect.poll(() => coins(page)).toBe(18); // 2 x 9
    await expect(milk.locator('.market-have')).toHaveText('Have: 0');
    await expect(milk.getByRole('button')).toBeDisabled();
  });
});

test.describe('achievements', () => {
  test('a met condition unlocks and pays its reward once', async ({ page }) => {
    await load(page, makeSave({ coins: 0, stats: { totalHarvested: 1, totalCoinsEarned: 0 } }));
    await page.getByRole('button', { name: /Awards/ }).click();

    // "First Harvest" pays 10.
    await expect.poll(() => coins(page)).toBe(10);
    await expect(page.locator('.achievement-card.unlocked')).toHaveCount(1);
    await expect(page.locator('#achievementsProgress')).toHaveText(`1 / ${ACHIEVEMENT_IDS.length} unlocked`);

    // It must not pay again on subsequent ticks.
    await page.waitForTimeout(2200);
    expect(await coins(page)).toBe(10);
  });
});

/* ------------------------------------------------------------------ */
/* Rendering: elements persist so CSS animations are not restarted     */
/* ------------------------------------------------------------------ */

test.describe('incremental rendering', () => {
  test('a growing plot keeps its element while its progress advances', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'carrot', plantedAt: secondsAgo(1) }, // 90s grow time
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await page.evaluate(() => { window.__el = document.querySelector('#plotsGrid').children[0]; });
    const widthBefore = await page.locator('#plotsGrid > *').first()
      .locator('.plot-progress-fill').evaluate((el) => el.style.width);

    await page.waitForTimeout(2500);

    expect(await page.evaluate(
      () => window.__el === document.querySelector('#plotsGrid').children[0],
    )).toBe(true);

    const widthAfter = await page.locator('#plotsGrid > *').first()
      .locator('.plot-progress-fill').evaluate((el) => el.style.width);
    expect(parseFloat(widthAfter)).toBeGreaterThan(parseFloat(widthBefore));
  });

  test('a producing animal card keeps its element across ticks', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'producing', feedAt: secondsAgo(1) }],
      nextAnimalId: 2,
    }));
    await page.getByRole('button', { name: /Animals/ }).click();
    await page.waitForSelector('#cowList .animal-card');

    await page.evaluate(() => { window.__c = document.querySelector('#cowList .animal-card'); });
    await page.waitForTimeout(2500);

    expect(await page.evaluate(
      () => window.__c === document.querySelector('#cowList .animal-card'),
    )).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Day cycle                                                           */
/* ------------------------------------------------------------------ */

test.describe('day cycle', () => {
  test('the calendar does not move while the game is closed', async ({ page }) => {
    // An old save whose wall-clock anchor is an hour in the past: under the
    // previous rules that was forty free days.
    const stale = makeSave({ day: 3 });
    stale.dayStartedAt = Date.now() - 40 * DAY_LENGTH_MS;
    await load(page, stale);
    await page.waitForTimeout(1500);

    const s = await readSave(page);
    expect(s.day).toBe(3);
    expect(s.dayStartedAt).toBeUndefined(); // the wall-clock anchor is gone
  });

  test('a long absence is not banked as play time', async ({ page }) => {
    await load(page, makeSave({ day: 5, hour: 12 }));
    await page.waitForTimeout(1200);

    // Even a huge gap since the last tick only ever credits one step.
    await page.evaluate(() => {
      lastDayTickAt = Date.now() - 60 * 60 * 1000; // an hour of throttled tab
      updateDay();
    });

    const s = await readSave(page);
    expect(s.day).toBe(5);
    expect(s.hour).toBeLessThan(12.2); // minutes, not hours
  });

  test('a day turns over at midnight, and the clock says so', async ({ page }) => {
    await load(page, makeSave({ day: 4, hour: 23.8 }));
    await expect(page.locator('#dayLabel')).toContainText(/23:5\d · Day 4/);
    await expect(page.locator('#dayLabel')).toContainText(/00:\d\d · Day 5/, { timeout: 25_000 });
    expect((await readSave(page)).day).toBe(5);
  });

  test('an hour goes by in a minute', async ({ page }) => {
    await load(page, makeSave({ hour: 9 }));
    /* A second and a half handed to it, rather than waited for: a machine that stands
       still for more than two is not given that time, and one that runs these does. */
    const went = await page.evaluate(() => { updateDay(); const from = state.hour; lastDayTickAt -= 1500; updateDay(); return state.hour - from; });
    expect(went * HOUR_MS).toBeGreaterThanOrEqual(1500 - 1e-6);
    expect(went * HOUR_MS).toBeLessThan(1700);
    // And nobody has to hand it any.
    const now = await page.evaluate(() => state.hour);
    await expect.poll(() => page.evaluate(() => state.hour)).toBeGreaterThan(now);
  });

  test('rollover carries on past midnight instead of snapping back to it', async ({ page }) => {
    await load(page, makeSave({ day: 1 }));

    // Overshoot the boundary on the live clock — a save is clamped to one day,
    // so this is the only way to land mid-rollover.
    const after = await page.evaluate(() => {
      state.hour = 24.5;
      updateDay();
      return { day: state.day, hour: state.hour };
    });

    expect(after.day).toBe(2);
    expect(after.hour).toBeGreaterThanOrEqual(0.5);
    expect(after.hour).toBeLessThan(0.6);
  });

  test('a saved part-day is never more than one day', async ({ page }) => {
    await load(page, makeSave({ day: 1, hour: 5 * 24 }));

    // A save cannot smuggle in banked days it never played.
    expect((await readSave(page)).day).toBeLessThanOrEqual(2);
  });

  test('the sun and moon stay on screen across the whole cycle', async ({ page }) => {
    /* Eight positions, each with a settle and a layout read: sixteen
       seconds alone and past the default thirty once the rest of the suite
       is competing for the machine. Nothing here was relaxed — the budget
       was, the same as for the three scene-loading tests that got there
       first. */
    test.slow();
    await load(page, makeSave());

    for (const fraction of [0, 0.15, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) {
      await page.evaluate((hour) => {
        state.hour = hour;
        updateDayNightVisuals();
      }, fraction * 24);
      await page.waitForTimeout(150);

      const viewport = page.viewportSize();
      const seen = [];
      for (const id of ['celestialBody', 'moonBody']) {
        const box = await page.locator(`#${id}`).boundingBox();
        expect(box.x + box.width).toBeGreaterThan(0);
        expect(box.x).toBeLessThan(viewport.width);
        expect(box.y).toBeGreaterThan(-box.height);
        seen.push(await page.locator(`#${id}`).evaluate((el) => Number(el.style.opacity)));
      }
      // The one is up when it is day, and either way it says so.
      const { sun, moon } = await page.evaluate(() => window.Farm3DBridge.daySkyState().heaven);
      expect(seen[0] > 0.5).toBe(sun.alt > -0.75);
      expect(seen[1] > 0.5).toBe(moon.alt > -0.75);
    }
  });
});

/* ------------------------------------------------------------------ */
/* The sky over Khoni                                                  */
/* ------------------------------------------------------------------ */

test.describe('the sky over Khoni', () => {
  const ready = (page) => page.waitForFunction(() => !!window.Farm3DScene);
  /** The bearing and height of a direction on the farm, where east is +x and north is -z. */
  const bearing = ([x, y, z]) => ({ alt: (Math.asin(y) * 180) / Math.PI, az: ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360 });
  /** How far apart two directions are, in degrees. */
  const apart = (a, b) => {
    const r = Math.PI / 180;
    const c = Math.sin(a.alt * r) * Math.sin(b.alt * r) + Math.cos(a.alt * r) * Math.cos(b.alt * r) * Math.cos((a.az - b.az) * r);
    return Math.acos(Math.min(1, c)) / r;
  };
  /** The sky, once the scene has drawn a frame at this day and hour. */
  const skyAt = (page, day, hour) => page.evaluate(async ([d, h]) => {
    state.day = d;
    state.hour = h;
    // Or the storms of the days left out are all due now, and it is overcast.
    state.hurricanesSeen = hurricanesDue();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { ...window.Farm3DScene.sky(), night: window.Farm3DBridge.daySkyState().nightFactor, heaven: window.Farm3DBridge.daySkyState().heaven };
  }, [day, hour]);

  test('the sun and the moon are where the almanac has them', async ({ page }) => {
    /* Worked out apart from the game, with PyEphem, for 42.323 north and
       42.42 east. The third is the hour of the eclipse of August 2026, when
       the one is all but in front of the other. */
    const known = [
      ['2027-01-15T18:00Z', { alt: -43.3, az: 281 }, { alt: 39.8, az: 249 }, 0.49],
      ['2027-06-21T09:20Z', { alt: 71, az: 185.6 }, { alt: -60.9, az: 304.1 }, 0.95],
      ['2026-08-12T13:30Z', { alt: 29.3, az: 263.5 }, { alt: 28.2, az: 266.4 }, 0.001],
      ['2028-10-03T02:45Z', { alt: -5.4, az: 90.7 }, { alt: 0.6, az: 277.2 }, 0.995],
      ['2027-03-22T20:00Z', { alt: -43.5, az: 332.9 }, { alt: 36.6, az: 151.5 }, 0.997],
    ];
    await load(page, makeSave());
    const ours = await page.evaluate((all) => all.map(([at]) => Almanac.now(Date.parse(at))), known);
    known.forEach(([at, sun, moon, lit], i) => {
      expect(apart(ours[i].sun, sun), `the sun, ${at}`).toBeLessThan(0.3);
      expect(apart(ours[i].moon, moon), `the moon, ${at}`).toBeLessThan(0.8);
      expect(ours[i].moon.lit, `how much of it is lit, ${at}`).toBeCloseTo(lit, 2);
    });
  });

  test('it comes up and goes down when it does in Khoni', async ({ page }) => {
    await load(page, makeSave());
    const times = await page.evaluate(() => ['2026-12-23', '2027-03-21', '2027-06-21', '2027-09-23']
      .map((d) => Almanac.sunTimes(Almanac.daysAt(Date.parse(`${d}T09:00Z`)))));
    // Half past eight at the New Year, and still light at a quarter to nine in June.
    const known = [[8 + 35 / 60, 17 + 43 / 60], [7 + 11 / 60, 19 + 24 / 60], [5 + 31 / 60, 20 + 52 / 60], [6 + 56 / 60, 19 + 8 / 60]];
    known.forEach((k, i) => k.forEach((t, j) => expect(Math.abs(times[i][j] - t) * 60).toBeLessThan(4)));
  });

  test('on the quick clock the year is four weeks and the moon keeps its month', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    const days = await page.evaluate(() => Array.from({ length: 60 }, (_, i) => {
      state.day = i + 1;
      state.hour = 13;
      const { sun, moon } = window.Farm3DBridge.daySkyState().heaven;
      return { sun: sun.alt, lit: moon.lit, season: window.Farm3DBridge.currentSeason() };
    }));
    const highest = days.slice(0, 28).reduce((b, d, i, all) => (d.sun > all[b].sun ? i : b), 0) + 1;
    const lowest = days.slice(0, 28).reduce((b, d, i, all) => (d.sun < all[b].sun ? i : b), 0) + 1;
    // Midsummer in the second week and midwinter in the fourth, as the seasons go.
    expect(highest).toBeGreaterThanOrEqual(8);
    expect(highest).toBeLessThanOrEqual(10);
    expect(lowest).toBeGreaterThanOrEqual(22);
    expect(lowest).toBeLessThanOrEqual(24);
    expect(days[highest - 1].season).toBe('summer');
    expect(days[lowest - 1].season).toBe('winter');
    expect(days[highest - 1].sun).toBeGreaterThan(70);
    expect(days[lowest - 1].sun).toBeLessThan(25);
    expect(days[28].sun).toBeCloseTo(days[0].sun, 0);
    // A new farm has a full moon, and gets the next one a month of nights later.
    expect(days[1].lit).toBeGreaterThan(0.98);
    const dark = days.slice(0, 29).reduce((b, d, i, all) => (d.lit < all[b].lit ? i : b), 0) + 1;
    expect(dark).toBeGreaterThanOrEqual(15);
    expect(dark).toBeLessThanOrEqual(18);
    const again = days.slice(20, 45).reduce((b, d, i, all) => (d.lit > all[b].lit ? i : b), 0) + 21;
    expect(again).toBeGreaterThanOrEqual(30);
    expect(again).toBeLessThanOrEqual(33);
  });

  test('the light comes from the sun by day and from the moon by night', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await ready(page);
    await toOldFarm(page); // where north is up the map: in Khoni it is to the right
    const morning = await skyAt(page, 1, 10);
    const noon = await skyAt(page, 1, 13.4);
    const evening = await skyAt(page, 1, 17);
    // Up in the east, across the south, and down in the west.
    expect(bearing(morning.lamp).az).toBeGreaterThan(100);
    expect(bearing(morning.lamp).az).toBeLessThan(150);
    expect(Math.abs(bearing(noon.lamp).az - 180)).toBeLessThan(4);
    expect(bearing(evening.lamp).az).toBeGreaterThan(225);
    for (const s of [morning, noon, evening]) {
      expect(apart(bearing(s.lamp), s.heaven.sun)).toBeLessThan(0.5);
      expect(apart(bearing(s.sun), s.heaven.sun)).toBeLessThan(0.5);
    }
    expect(noon.strength).toBeGreaterThan(0.95);
    expect(evening.strength).toBeLessThan(noon.strength);

    // The two change places with no light on either.
    const [first, gone] = [await skyAt(page, 1, 19.2), await skyAt(page, 1, 19.3)];
    expect(first.heaven.sun.alt).toBeLessThan(0);
    expect(first.strength).toBeLessThan(0.07);
    expect(gone.strength).toBeLessThan(0.02);

    const moonlit = await skyAt(page, 1, 23);
    expect(apart(bearing(moonlit.lamp), moonlit.heaven.moon)).toBeLessThan(0.5);
    expect(moonlit.strength).toBeGreaterThan(0.15);
    expect(moonlit.strength).toBeLessThan(0.4);
    // And a fortnight on there is none, nor any light from one.
    const moonless = await skyAt(page, 16, 23);
    expect(moonless.strength).toBe(0);
    expect(moonless.moonlight).toBe(0);
  });

  test('evening comes on by the height of the sun, and the lamps after it', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await ready(page);
    // Half past seven of a June evening is broad day, and of a December one is night.
    expect((await skyAt(page, 9, 19.5)).night).toBeLessThan(0.05);
    expect((await skyAt(page, 23, 19.5)).night).toBe(1);

    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await page.waitForFunction(() => window.Farm3DScene.khoniLook()?.uLamp !== undefined);
    const lamps = async (day, hour) => {
      const { heaven } = await skyAt(page, day, hour);
      return { sun: heaven.sun.alt, ...await page.evaluate(() => window.Farm3DScene.khoniLook()) };
    };
    const up = await lamps(1, 19);
    expect(up.sun).toBeGreaterThan(1);
    expect(up.uLamp).toBe(0);
    const down = await lamps(1, 19.4);
    expect(down.sun).toBeLessThan(-2);
    expect(down.uLamp).toBe(1);
    expect(down.uLit).toBeGreaterThan(0.4);
    // The same time by the clock, the day too long for anybody to want one.
    expect((await lamps(9, 19.4)).uLit).toBe(0);
    // And in December they get up in the dark.
    expect((await lamps(23, 7.5)).uLit).toBeGreaterThan(0.3);
  });

  test('the stars are the real ones, and come out brightest first', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await ready(page);
    await toOldFarm(page); // where north is up the map: in Khoni it is to the right
    const stars = [];
    for (const hour of [12, 19, 19.5, 20, 20.6, 22]) stars.push((await skyAt(page, 16, hour)).stars);
    // Day 16 is in September: the sun is down a little after seven.
    expect(stars.slice(0, 1)).toEqual([null]);
    const out = stars.filter((s) => s !== null);
    expect(out.length).toBeGreaterThanOrEqual(3);
    expect([...out].sort((a, b) => a - b)).toEqual(out);
    expect(out.at(-1)).toBeGreaterThan(5);
    // A full moon drowns the faint ones.
    expect((await skyAt(page, 1, 23)).stars).toBeLessThan(out.at(-1) - 1);

    /* Where four of them were over Khoni on a January evening, by PyEphem:
       Sirius, Capella, the pole star and Aldebaran. */
    await page.evaluate(() => {
      state.clock = 'khoni';
      Date.now = () => Date.parse('2027-01-15T18:00Z');
      state.hour = 22;
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    for (const [name, ra, dec, alt, az] of [
      ['Sirius', 101.3, -16.7, 23, 144.2], ['Capella', 79.2, 46, 80.4, 63],
      ['Polaris', 38, 89.3, 42.9, 359.7], ['Aldebaran', 69, 16.5, 64.2, 175.6],
    ]) {
      const at = bearing(await page.evaluate((p) => window.Farm3DScene.starAt(...p), [ra, dec]));
      expect(apart(at, { alt, az }), name).toBeLessThan(0.6);
    }
  });

  test('the moon has the face it should, on the page and in the sky', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    // Waxing it is lit on the right, as it is from anywhere north of the tropics.
    const lit = await page.evaluate(() => {
      const path = document.getElementById('moonLit');
      const at = (x) => { const p = path.ownerSVGElement.createSVGPoint(); p.x = x; p.y = 0; return path.isPointInFill(p); };
      return [45, 135, 225, 315].map((e) => { path.setAttribute('d', moonPath(e)); return [at(-46), at(0), at(46)]; });
    });
    expect(lit).toEqual([[false, false, true], [false, true, true], [true, true, false], [true, false, false]]);

    /* In the sky nobody tells it which side: it is a ball, and the sun is
       where it is. A picture of a half moon in the evening, with the day
       taken off it so there is nothing but moon to measure. */
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.travel('khoni'));
    await page.waitForFunction(() => window.Farm3DScene.khoniPicture([0, 60, 0], [1, 60, 0]));
    const half = await skyAt(page, 24, 20.5);
    expect(half.heaven.moon.elongation).toBeGreaterThan(70);
    expect(half.heaven.moon.elongation).toBeLessThan(110);
    const sides = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const m = s.sky().moon;
      const img = new Image();
      img.src = s.khoniPicture([123.7, 60, 319.6], [123.7 + m[0], 60 + m[1], 319.6 + m[2]], 3);
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [img.width, img.height];
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      // 0.95 of a degree across half of it, three degrees up the picture.
      const r = (img.height / 3) * 0.95 * 0.6;
      const at = (x) => { const d = ctx.getImageData(Math.round(img.width / 2 + x - 4), Math.round(img.height / 2 - 4), 8, 8).data; let t = 0; for (let i = 0; i < d.length; i += 4) t += d[i] + d[i + 1] + d[i + 2]; return t / 192; };
      return { left: at(-r), right: at(r) };
    });
    // In the south-west of an evening, the sun is down to the right of it.
    expect(sides.right).toBeGreaterThan(sides.left + 40);
  });

  test('the market says when the sun goes down and what moon it is', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await page.locator('.tab-btn[data-tab="market"]').click();
    await expect(page.locator('#skyToday')).toHaveText(/Sun up at 07:3\d, down at 19:0\d · 🌙 full moon/);
    // It is the day's, and does not change with the hour.
    const said = async (hour) => { await page.evaluate((h) => { state.hour = h; renderClockChoice('clockChoice'); }, hour); return (await page.locator('#skyToday').textContent()).split(' · ')[0]; };
    expect(await said(2)).toBe(await said(21));
  });

  test('two draws, and none by day', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await ready(page);
    const calls = async (day, hour) => {
      await skyAt(page, day, hour);
      return page.evaluate(() => window.Farm3DScene.drawCostFrom([0, 8, 10], [0, 9, -10]).calls);
    };
    // The moon is new on day 16: neither at noon, and the stars alone at night.
    const noon = await skyAt(page, 16, 12);
    expect([noon.stars, noon.moonShown]).toEqual([null, false]);
    const [day, night] = [await calls(16, 12), await calls(16, 23)];
    expect(night - day).toBeLessThanOrEqual(2);
  });
});

/* ------------------------------------------------------------------ */
/* The two clocks                                                      */
/* ------------------------------------------------------------------ */

test.describe('the clock', () => {
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });
  const HOUR = 3_600_000;
  // What the clock on the wall says in Khoni, worked out apart from the game.
  const inKhoni = (at) => (((at / HOUR + 4) % 24) + 24) % 24;
  const field = (...plots) => [...plots, ...Array.from({ length: PLOT_COUNT - plots.length }, () => ({ crop: null, plantedAt: null }))];

  /** Sets the browser's own clock before the game starts, and lets it run. */
  const clockAt = (page, iso) => page.addInitScript((t) => {
    const from = performance.timeOrigin + performance.now();
    const real = Date.now;
    window.__clock = { at: Date.parse(t) };
    Date.now = () => window.__clock.at + (performance.timeOrigin + performance.now() - from);
    void real;
  }, iso);

  /** A save as the ninety-second day left it. */
  const oldSave = (o = {}) => {
    const s = banked(o);
    delete s.hour; delete s.clock; delete s.clockAsked;
    return s;
  };

  test('a farm from the ninety-second day keeps its hour and everything on it', async ({ page }) => {
    await load(page, makeSave());
    // All in one breath: a cow's milk is forty-five seconds, and a slow page would be ten of them.
    const old = oldSave({
      day: 9,
      dayElapsedMs: 67_500, // three quarters round from noon: six in the morning
      subsidiesPaid: 1,
      hurricanesSeen: 0,
      plots: field(
        { crop: 'pumpkin', plantedAt: -35 }, // half of its seventy seconds
        { crop: 'wheat', plantedAt: -60, spoilsAt: 90 }, // half of its two days
      ),
      cows: [{ id: 1, state: 'producing', feedAt: -12.5 }],
      chickens: [{ id: 2, state: 'hungry', feedAt: null, starvesAt: 90 }], // a quarter of four days
      dogs: [{ id: 3, state: 'producing', feedAt: -1, shiftTime: 200 }],
      nextAnimalId: 4,
      farmerFedUntil: 135, // half of three days
      coins: 77,
    });
    const r = await page.evaluate((save) => {
      // Every time above is in seconds from now, and now is now.
      const now = Date.now();
      const from = (o, key, ms) => { if (Number.isFinite(o[key])) o[key] = ms ? now + o[key] * 1000 : now / 1000 + o[key]; };
      save.plots.forEach((q) => { from(q, 'plantedAt'); from(q, 'spoilsAt', true); });
      [...save.cows, ...save.chickens, ...save.dogs].forEach((a) => { from(a, 'feedAt'); from(a, 'starvesAt', true); });
      from(save, 'farmerFedUntil', true);
      save.lastSeenAt = now;
      state = migrateSave(save);
      return {
      hour: state.hour, day: state.day, clock: state.clock, asked: state.clockAsked,
      pumpkin: plotProgress(state.plots[0]), wheat: freshness(state.plots[1]),
      cow: animalProgress(state.cows[0], ANIMALS.cow), hen: fedness(state.chickens[0]),
      dog: state.dogs[0].shiftHours, farmer: farmerEnergy(), coins: state.coins,
      left: Object.keys(state).filter((k) => ['dayElapsedMs', 'dayStartedAt'].includes(k)),
      };
    }, old);
    expect(r.hour).toBeCloseTo(6, 5);
    expect(r.day).toBe(10); // the old day turned over at noon, so this was the next one's morning
    expect(r.clock).toBe('quick');
    expect(r.asked).toBe(false);
    for (const [what, want] of [['pumpkin', 0.5], ['wheat', 0.5], ['cow', 0.5], ['hen', 0.25], ['farmer', 0.5]]) {
      expect(Math.abs(r[what] - want), what).toBeLessThan(0.005);
    }
    expect(r.dog).toBeCloseTo(200 / 60, 5);
    expect(r.left).toEqual([]);
    // Not a coin for the days it already had, and no storm for them either. Read from what is kept, and until this farm is, that is the one from before it.
    await page.waitForTimeout(1500); await expect.poll(async () => (await readSave(page)).day, { timeout: 30_000 }).toBe(10);
    expect(await coins(page)).toBe(77);
  });

  test('it is asked once how long a day should last, and the answer kept', async ({ page }) => {
    await load(page, oldSave());
    const card = page.locator('#clockCard');
    await expect(card).toBeVisible();
    await expect(card.locator('.active')).toHaveCount(0); // nothing is chosen for it
    await card.locator('[data-clock="khoni"]').click();
    await expect(card).toBeHidden();
    expect((await readSave(page)).clock).toBe('khoni');
    await page.reload();
    await page.waitForSelector('#plotsGrid .plot');
    await expect(card).toBeHidden();
    expect((await readSave(page)).clock).toBe('khoni');

    // And it can be changed back where the other settings are.
    await page.locator('.tab-btn[data-tab="market"]').click();
    await expect(page.locator('#clockChoice [data-clock="khoni"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#clockChoice [data-clock="quick"]').click();
    await expect(page.locator('#clockChoice [data-clock="quick"]')).toHaveAttribute('aria-pressed', 'true');
    expect((await readSave(page)).clock).toBe('quick');
  });

  test('a new farm is asked on its first screen instead', async ({ page }) => {
    await load(page, undefined);
    await page.locator('#pickerMore summary').click();
    await page.locator('#pickerClock [data-clock="khoni"]').click();
    await expect(page.locator('#farmerPicker')).toBeVisible(); // still choosing
    await page.locator('.farmer-option').first().click();
    await expect(page.locator('#clockCard')).toBeHidden();
    const s = await readSave(page);
    expect(s.clock).toBe('khoni');
    expect(s.day).toBe(1);
  });

  test.describe('from somewhere else in the world', () => {
    test.use({ timezoneId: 'America/Los_Angeles' });
    test("Khoni's own time is the time in Khoni", async ({ page }) => {
      await load(page, banked({ clock: 'khoni' }));
      const r = await page.evaluate(() => { updateDay(); return { hour: state.hour, at: Date.now(), says: clockText() }; });
      const off = Math.abs(r.hour - inKhoni(r.at));
      expect(Math.min(off, 24 - off)).toBeLessThan(0.01);
      const want = Math.floor(inKhoni(r.at) * 60);
      expect(r.says).toBe(`${String(Math.floor(want / 60)).padStart(2, '0')}:${String(want % 60).padStart(2, '0')}`);
      await expect(page.locator('#dayLabel')).toContainText(/\d\d:\d\d · Day 1/);
    });
  });

  test('its seasons are the real ones, and so is its date', async ({ page }) => {
    await load(page, banked({ clock: 'khoni' }));
    const r = await page.evaluate(() => {
      const real = Date.now;
      const at = (iso) => {
        Date.now = () => Date.parse(iso);
        const said = [currentSeason(), khoniNow().text];
        Date.now = real;
        return said;
      };
      // Half past nine at night in Greenwich on the last of a month is the first of the next there.
      return [at('2026-12-23T08:00:00Z'), at('2027-02-28T21:30:00Z'), at('2027-06-15T08:00:00Z'), at('2027-11-30T19:00:00Z')];
    });
    expect(r).toEqual([
      ['winter', 'Wednesday 23 December'],
      ['spring', 'Monday 1 March'],
      ['summer', 'Tuesday 15 June'],
      ['autumn', 'Tuesday 30 November'],
    ]);
  });

  test('changing clocks leaves every crop and every animal as far along as it was', async ({ page }) => {
    const now = Date.now();
    await load(page, banked({
      plots: field({ crop: 'pumpkin', plantedAt: secondsAgo(48) }, { crop: 'wheat', plantedAt: secondsAgo(90), spoilsAt: now + 0.6 * DAY_LENGTH_MS }),
      cows: [{ id: 1, state: 'producing', feedAt: secondsAgo(18) }],
      chickens: [{ id: 2, state: 'hungry', feedAt: null, starvesAt: now + 0.5 * DAY_LENGTH_MS }],
      nextAnimalId: 3,
      farmerFedUntil: now + 0.7 * FARMER_MEAL_MS,
    }));
    // And no time goes by while that is looked at: on a slow machine it was two seconds, and a cow is done in forty.
    const { before, there, back } = await page.evaluate(([day, meal]) => {
      const read = () => [
        plotProgress(state.plots[0]), freshness(state.plots[1]), animalProgress(state.cows[0], ANIMALS.cow),
        fedness(state.chickens[0]), farmerEnergy(),
      ];
      const real = Date.now; const at = real();
      Date.now = () => at;
      try {
        // However long it has taken to load.
        state.plots[0].plantedAt = at / 1000 - 48; state.plots[1].spoilsAt = at + 0.6 * day;
        Object.assign(state.cows[0], { state: 'producing', feedAt: at / 1000 - 18 }); state.chickens[0].starvesAt = at + 0.5 * day; state.farmerFedUntil = at + 0.7 * meal;
        const got = { before: read() };
        setClock('khoni'); got.there = read();
        setClock('quick'); got.back = read();
        return got;
      } finally { Date.now = real; }
    }, [DAY_LENGTH_MS, FARMER_MEAL_MS]);
    before.forEach((v, i) => {
      expect(v, `${i} before`).toBeGreaterThan(0.1); expect(v, `${i} before`).toBeLessThan(0.99);
      expect(Math.abs(there[i] - v), `${i} on Khoni's`).toBeLessThan(0.002);
      expect(Math.abs(back[i] - v), `${i} and back`).toBeLessThan(0.002);
    });
    // And on Khoni's it is hours that they have left, not minutes.
    const left = await page.evaluate(() => { setClock('khoni'); return cropGrowTime(CROPS.pumpkin); });
    expect(left).toBe(2 * 3600);
  });

  test("three days away on Khoni's time kill nothing, and pay for one", async ({ page }) => {
    await clockAt(page, '2026-12-23T08:00:00Z');
    const now = Date.parse('2026-12-23T08:00:00Z');
    const away = 75 * HOUR;
    await load(page, banked({
      clock: 'khoni', day: 4, subsidiesPaid: 3, coins: 0,
      khoniDate: Math.floor((now - away + 4 * HOUR) / (24 * HOUR)),
      lastSeenAt: now - away,
      plots: field({ crop: 'wheat', plantedAt: (now - away - 2 * HOUR) / 1000, spoilsAt: now - away + 20 * HOUR }),
      cows: [{ id: 1, state: 'hungry', feedAt: null, starvesAt: now - away + 30 * HOUR }],
      chickens: [{ id: 2, state: 'hungry', feedAt: null, starvesAt: now + 10 * HOUR }],
      nextAnimalId: 3,
      farmerFedUntil: now - away + 10 * HOUR, // and two days' grace after that
    }));
    await expect.poll(() => coins(page)).toBe(100);
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => ({
      over: state.gameOver, rotten: state.plots[0].rotten, fresh: freshness(state.plots[0]), cows: state.cows.length,
      cow: fedness(state.cows[0]), hen: (state.chickens[0].starvesAt - Date.now()) / 3_600_000,
      tired: isFarmerTired(), stamina: farmerStamina(), day: state.day, paid: state.subsidiesPaid, coins: state.coins,
    }));
    expect(r.over).toBe(false);
    expect(r.rotten).toBe(false);
    expect(r.cows).toBe(1);
    expect(r.tired).toBe(true);
    for (const what of ['fresh', 'cow', 'stamina']) expect(Math.abs(r[what] - 0.25), what).toBeLessThan(0.01);
    expect(r.hen).toBeGreaterThan(9.9); // still had time: nobody had to look in on it
    expect(r.hen).toBeLessThan(10.1);
    expect(r.day).toBe(7);
    expect(r.paid).toBe(6);
    expect(r.coins).toBe(100);
  });

  test('a storm that came while nobody was playing takes nothing', async ({ page }) => {
    await clockAt(page, '2026-12-23T08:00:00Z');
    const now = Date.parse('2026-12-23T08:00:00Z');
    const herd = { cows: [{ id: 1, state: 'hungry', feedAt: null }], nextAnimalId: 2, hurricanesSeen: 0 };
    const today = Math.floor((now + 4 * HOUR) / (24 * HOUR));
    // Warned on the thirteenth day; back on the sixteenth. The storm was the fifteenth.
    await load(page, banked({ clock: 'khoni', day: 13, hurricaneWarned: true, khoniDate: today - 3, lastSeenAt: now - 72 * HOUR, subsidiesPaid: 15, farmerFedUntil: now + 9 * HOUR, ...herd }));
    await expect(page.locator('#toast')).toContainText('while you were away');
    let s = await readSave(page);
    expect([s.day, s.cows.length, s.hurricanesSeen]).toEqual([16, 1, 1]);
    // But one that comes on a farm that knew of it, with somebody there, does.
    await page.evaluate(() => { state.day = 27; state.subsidiesPaid = 28; tick(); state.day = 29; tick(); });
    s = await readSave(page);
    expect([s.cows.length, s.hurricanesSeen]).toEqual([0, 2]);
  });
});

/* ------------------------------------------------------------------ */
/* Government subsidy                                                  */
/* ------------------------------------------------------------------ */

test.describe('government subsidy', () => {
  const SUBSIDY = 100;
  /** Awards pre-unlocked so their rewards stay out of the arithmetic. */
  const subSave = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });

  test('a new farm starts with 100 coins', async ({ page }) => {
    await load(page, undefined); // no save at all: a genuinely fresh game
    await page.locator('.farmer-option').first().click();

    expect(await coins(page)).toBe(100);
    expect((await readSave(page)).subsidiesPaid).toBe(0);
  });

  test('nothing is paid on the first day', async ({ page }) => {
    await load(page, subSave({ coins: 0, day: 1, subsidiesPaid: 0 }));
    await page.waitForTimeout(1200);

    expect(await coins(page)).toBe(0);
    expect((await readSave(page)).subsidiesPaid).toBe(0);
  });

  test('a day farmed pays a subsidy', async ({ page }) => {
    await load(page, subSave({ coins: 0, day: 2, subsidiesPaid: 0 }));

    await expect.poll(() => coins(page)).toBe(SUBSIDY);
    await expect(page.locator('#toast')).toContainText('Government subsidy');
    await expect(page.locator('#toast')).toContainText('day 1 of farming');
    const s = await readSave(page);
    expect(s.subsidiesPaid).toBe(1);
    expect(s.stats.totalCoinsEarned).toBe(SUBSIDY);
  });

  test('it is paid once a day, not once per tick', async ({ page }) => {
    await load(page, subSave({ coins: 0, day: 2, subsidiesPaid: 0 }));
    await expect.poll(() => coins(page)).toBe(SUBSIDY);

    await page.waitForTimeout(2500); // several more ticks
    expect(await coins(page)).toBe(SUBSIDY);
  });

  test('a second day pays again', async ({ page }) => {
    await load(page, subSave({ coins: 0, day: 3, subsidiesPaid: 1 }));

    await expect.poll(() => coins(page)).toBe(SUBSIDY);
    await expect(page.locator('#toast')).toContainText('day 2 of farming');
    expect((await readSave(page)).subsidiesPaid).toBe(2);
  });

  test('no subsidy accrues for time spent away from the game', async ({ page }) => {
    // The old wall-clock anchor says three weeks; none of it was played.
    const stale = subSave({ coins: 0, day: 1, subsidiesPaid: 0 });
    stale.dayStartedAt = Date.now() - 22 * DAY_LENGTH_MS;
    await load(page, stale);
    await page.waitForTimeout(1500);

    expect(await coins(page)).toBe(0);
    expect((await readSave(page)).subsidiesPaid).toBe(0);
  });

  test('several days owed are still settled in one payment', async ({ page }) => {
    // Days genuinely played through, e.g. after a burst of catching up.
    await load(page, subSave({ coins: 0, day: 4, subsidiesPaid: 0 }));

    await expect.poll(() => coins(page)).toBe(3 * SUBSIDY);
    await expect(page.locator('#toast')).toContainText('3 days of farming');
    expect((await readSave(page)).subsidiesPaid).toBe(3);
  });

  test('an existing farm does not collect backdated days on load', async ({ page }) => {
    // A day-40 save from before subsidies existed: no windfall.
    const save = subSave({ coins: 500, day: 40 });
    delete save.subsidiesPaid;
    await load(page, save);
    await page.waitForTimeout(1200);

    expect(await coins(page)).toBe(500);
    expect((await readSave(page)).subsidiesPaid).toBe(39);
  });

  test('a collapsed farm collects nothing', async ({ page }) => {
    await load(page, subSave({ coins: 0, day: 30, subsidiesPaid: 0, gameOver: true }));
    await page.waitForTimeout(1200);

    expect(await coins(page)).toBe(0);
    expect((await readSave(page)).subsidiesPaid).toBe(0);
  });

  test('the help panel explains the subsidy', async ({ page }) => {
    await load(page, subSave());
    await page.locator('#helpBtn').click();

    const text = await page.locator('#helpBody').textContent();
    expect(text).toContain('government subsidy');
    expect(text).toContain('Every day the farm keeps going');
  });
});

/* ------------------------------------------------------------------ */
/* Save loading and migration                                          */
/* ------------------------------------------------------------------ */

test.describe('save migration', () => {
  test('a pre-expansion v1 save is upgraded rather than discarded', async ({ page }) => {
    // v1: 12 plots, no unlockedPlots, no sheep, no pumpkin/wool, no stats.
    const legacy = {
      coins: 275,
      day: 5,
      plots: Array.from({ length: 12 }, () => ({ crop: null, plantedAt: null })),
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      chickens: [],
      nextAnimalId: 2,
      inventory: { wheat: 4, corn: 2, carrot: 1, milk: 3, egg: 6 },
    };
    await load(page, legacy, LEGACY_KEY);

    const s = await readSave(page);
    expect(s.coins).toBe(275);
    expect(s.inventory.wheat).toBe(4);
    // Goods added after v1 must default to 0, never undefined.
    expect(s.inventory.pumpkin).toBe(0);
    expect(s.inventory.wool).toBe(0);
    expect(s.plots).toHaveLength(PLOT_COUNT);
    expect(s.unlockedPlots).toBe(8);
    expect(s.sheep).toEqual([]);
    expect(s.stats).toEqual({ totalHarvested: 0, totalCoinsEarned: 0, errandsRun: 0 });
  });

  test('a migrated save keeps arithmetic numeric', async ({ page }) => {
    await load(page, {
      coins: 50,
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(30) },
        ...Array.from({ length: 11 }, () => ({ crop: null, plantedAt: null })),
      ],
      inventory: { wheat: 1 }, // every other good missing
    }, LEGACY_KEY);

    // A save this old predates the farmer, so the picker is in the way.
    await page.locator('.farmer-option').first().click();
    await tapPlot(page.locator('#plotsGrid > *').first()); // harvest
    await worked(page);

    const inv = await inventory(page);
    for (const [good, count] of Object.entries(inv)) {
      expect(Number.isFinite(count), `${good} should be a number, got ${count}`).toBe(true);
    }
    expect(inv.wheat).toBe(4); // 1 carried over + 3 harvested
  });

  test('content that no longer exists is dropped from the save', async ({ page }) => {
    await load(page, makeSave({
      selectedSeed: 'dragonfruit',
      plots: [
        { crop: 'dragonfruit', plantedAt: secondsAgo(5) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
      unlockedAchievements: ['first_harvest', 'no_such_achievement'],
    }));

    const s = await readSave(page);
    expect(s.plots[0]).toEqual({ crop: null, plantedAt: null, spoilsAt: null, rotten: false, dug: false });
    expect(s.selectedSeed).toBeNull();
    expect(s.unlockedAchievements).toEqual(['first_harvest']);
  });

  test('duplicate animal ids are re-issued uniquely', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 5, state: 'hungry', feedAt: null }, { id: 5, state: 'hungry', feedAt: null }],
      chickens: [{ id: 5, state: 'hungry', feedAt: null }],
      nextAnimalId: 6,
    }));

    const s = await readSave(page);
    const ids = [...s.cows, ...s.chickens, ...s.sheep].map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(s.nextAnimalId).toBeGreaterThan(Math.max(...ids));
  });

  test('an animal stuck mid-production without a timer is reset to hungry', async ({ page }) => {
    await load(page, makeSave({
      cows: [{ id: 1, state: 'producing', feedAt: null }],
      nextAnimalId: 2,
    }));

    expect((await readSave(page)).cows[0].state).toBe('hungry');
  });

  test('a corrupt save falls back to a new farm instead of crashing', async ({ page }) => {
    await load(page, 'this is not json {{{');

    await expect(page.locator('#plotsGrid .plot')).toHaveCount(PLOT_COUNT);
    await expect.poll(() => coins(page)).toBe(100); // starting purse
  });

  test('a save from before guardians gains empty pens and a fresh raid clock', async ({ page }) => {
    // Exactly what an existing player's save looks like: no dogs, cats or
    // raid timers, and livestock that predate per-animal feed.
    const preGuardians = makeSave({
      coins: 640,
      cows: [{ id: 1, state: 'hungry', feedAt: null }],
      chickens: [{ id: 2, state: 'hungry', feedAt: null }],
    });
    delete preGuardians.dogs;
    delete preGuardians.cats;
    delete preGuardians.nextWolfRaidAt;
    delete preGuardians.nextPestRaidAt;

    await load(page, preGuardians);

    const s = await readSave(page);
    expect(s.coins).toBe(640);
    expect(s.cows).toHaveLength(1);
    expect(s.dogs).toEqual([]);
    expect(s.cats).toEqual([]);
    // No ambush the moment they open the game.
    expect(s.nextWolfRaidAt).toBeGreaterThan(Date.now());
    expect(s.nextPestRaidAt).toBeGreaterThan(Date.now());
  });

  test('out-of-range plot counts are clamped', async ({ page }) => {
    await load(page, makeSave({ unlockedPlots: 999 }));
    expect((await readSave(page)).unlockedPlots).toBe(PLOT_COUNT);
  });
});

/* ------------------------------------------------------------------ */
/* Persistence of preferences                                          */
/* ------------------------------------------------------------------ */

test.describe('preferences', () => {
  test('mute survives a reload', async ({ page }) => {
    await load(page, makeSave({ muted: false }));

    await page.locator('#muteBtn').click();
    await expect.poll(async () => (await readSave(page)).muted).toBe(true);

    await page.reload();
    await page.waitForSelector('#plotsGrid .plot');
    await expect(page.locator('#muteBtn')).toHaveText('🔇');
  });

  test('dismissing the intro banner sticks', async ({ page }) => {
    await load(page, makeSave({ onboarded: false }));

    await expect(page.locator('#onboardingBanner')).toBeVisible();
    await page.locator('#onboardingDismissBtn').click();
    await expect(page.locator('#onboardingBanner')).toBeHidden();

    await page.reload();
    await page.waitForSelector('#plotsGrid .plot');
    await expect(page.locator('#onboardingBanner')).toBeHidden();
  });
});

/* Opens the shop where a test is about what a purchase *costs* rather than
   about where it can be made.

   Buying is gated on standing in the market square, which she can only reach
   by car — that rule has its own describe, with the drive in it. Every other
   test that buys something is asking a pricing question, and making each of
   them drive sixty metres first would be slower, flakier, and would test the
   road over and over instead of the thing it came to check.

   The wait is the part that matters. The scene pushes "shut" on its first
   frame and then only on a change, so an override set *before* that first
   frame is quietly overwritten by it — which is exactly what happened, and
   read as a Build button that stayed greyed out for no reason. atMarket()
   answers null until the scene has reported once, so waiting on it is
   waiting for that frame specifically rather than for a guessed delay. */
const openShop = async (page) => {
  await page.waitForFunction(
    () => window.Farm3DScene && window.Farm3DScene.atMarket() !== null,
    null,
    { timeout: 15_000 },
  );
  await page.evaluate(() => window.Farm3DBridge.setMarketOpen(true));
};

/* The same for the city, whose shop is a different place with a different
   gate. The tool merchants moved out of the market village when the city
   was built, so anything testing what an upgrade costs — as opposed to
   where it may be bought — opens this one instead. */
const openCity = async (page) => {
  await page.waitForFunction(
    () => window.Farm3DScene && window.Farm3DScene.atCity() !== null,
    null,
    { timeout: 15_000 },
  );
  await page.evaluate(() => window.Farm3DBridge.setCityOpen(true));
};

/* ------------------------------------------------------------------ */
/* Upgrades                                                            */
/* ------------------------------------------------------------------ */

test.describe('upgrades', () => {
  const upgradeCard = (page, name) =>
    page.locator('#upgradeList .upgrade-item').filter({ hasText: name });

  test('buying a level charges the cost and records it', async ({ page }) => {
    await load(page, makeSave({ coins: 500 }));
    await page.locator('.tab-btn[data-tab="city"]').click();
    await openCity(page);

    const sprinkler = upgradeCard(page, 'Sprinkler');
    await expect(sprinkler.locator('.upgrade-level')).toHaveText('Level 0 / 3');
    await sprinkler.getByRole('button').click();

    await expect.poll(() => coins(page)).toBe(380); // base cost 120
    await expect(sprinkler.locator('.upgrade-level')).toHaveText('Level 1 / 3');
    await expect.poll(async () => (await readSave(page)).upgrades.sprinkler).toBe(1);
  });

  test('each level costs more than the last', async ({ page }) => {
    await load(page, makeSave({ coins: 10_000 }));
    await page.locator('.tab-btn[data-tab="city"]').click();
    await openCity(page);

    const sprinkler = upgradeCard(page, 'Sprinkler');
    const costs = [];
    for (let i = 0; i < 3; i += 1) {
      const label = await sprinkler.getByRole('button').textContent();
      costs.push(Number(label.match(/(\d+)/)[1]));
      await sprinkler.getByRole('button').click();
      await expect(sprinkler.locator('.upgrade-level')).toHaveText(`Level ${i + 1} / 3`);
    }

    expect(costs).toEqual([120, 240, 480]);
    await expect(sprinkler.getByRole('button')).toBeDisabled();
    await expect(sprinkler.getByRole('button')).toHaveText('Maxed out');
  });

  test('a level cannot be bought without the coins', async ({ page }) => {
    await load(page, makeSave({ coins: 10 }));
    await page.locator('.tab-btn[data-tab="city"]').click();
    await openCity(page);

    await expect(upgradeCard(page, 'Sprinkler').getByRole('button')).toBeDisabled();
    await expect.poll(async () => (await readSave(page)).upgrades.sprinkler).toBe(0);
  });

  test('the sprinkler actually shortens growing time', async ({ page }) => {
    /* Pumpkins take 120s; at level 3 that drops to 77s. One planted 82s ago
       is therefore still growing at level 0 but ripe at level 3.

       A pumpkin rather than the obvious wheat for the same reason the sheep
       is a sheep over in "rich feed shortens animal production": the clock is
       read off a live page, so the wait between booting the game and asserting
       on it is charged to the crop, and only the "not ready yet" half is
       exposed to it, since drift can only ever age things. Wheat's 30s/19s
       pair spans 11s in total, which is less than a loaded page load; the
       pumpkin's spans 43s, and 82s leaves 38s of room. */
    const plots = () => [
      { crop: 'pumpkin', plantedAt: secondsAgo(82) },
      ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
    ];

    await load(page, makeSave({ plots: plots() }));
    await expect(page.locator('#plotsGrid > *').first()).not.toHaveClass(/ready/);

    await load(page, makeSave({
      plots: plots(),
      upgrades: { sprinkler: 3, feed: 0, fertiliser: 0, contacts: 0 },
    }));
    await expect(page.locator('#plotsGrid > *').first()).toHaveClass(/ready/);
  });

  test('fertiliser adds to every harvest', async ({ page }) => {
    await load(page, makeSave({
      upgrades: { sprinkler: 0, feed: 0, fertiliser: 2, contacts: 0 },
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(40) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());
    await expect.poll(async () => (await inventory(page)).wheat).toBe(5); // 3 base + 2
  });

  test('market contacts raise both the quoted and the paid price', async ({ page }) => {
    await load(page, makeSave({
      coins: 0,
      upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 3 },
      inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 2, egg: 0, wool: 0 },
    }));
    /* The Market tab, not the City one: this test buys nothing — the
       fixture already owns three levels of contacts — and what it reads is
       the sell list, which is the market's. The blanket retarget of this
       describe to the city caught it by accident. */
    await page.getByRole('button', { name: /Market/ }).click();
    await openShop(page);

    // Milk is 9 base; +30% rounds to 12.
    const milk = page.locator('#sellList .market-item').filter({ hasText: 'Milk' });
    await expect(milk.locator('.market-price')).toHaveText('12💰 each');

    await milk.getByRole('button').click();
    await expect.poll(() => coins(page)).toBe(24);
  });

  test('rich feed shortens animal production', async ({ page }) => {
    /* Sheep take 60s; at level 3 that drops to 38.4s. One fed 41s ago is
       therefore still producing at level 0 but finished at level 3 — a 21.6s
       window, the widest any animal offers, and still not wide enough to be
       reached through a page load.

       So the sheep is put in place *after* the page is up, and the upgrade
       switched under it without a second load. Everything before this point
       is what makes a fixture-seeded version of this test flake: booting the
       game takes 9 to 12 seconds when four workers are contending, all of it
       charged to an animal that only has 19 seconds to spare, and the "still
       producing" half is the one exposed, since drift can only ever age the
       sheep. Done this way the only elapsed time that counts is the gap
       between the two assertions below, which is a render tick. */
    await load(page, makeSave({ nextAnimalId: 2 }));
    await page.getByRole('button', { name: /Animals/ }).click();

    await page.evaluate(() => {
      state.upgrades.feed = 0;
      state.sheep = [{ id: 1, state: 'producing', feedAt: Date.now() / 1000 - 41 }];
    });
    await expect(page.locator('#sheepList .animal-state.producing')).toHaveCount(1);

    await page.evaluate(() => { state.upgrades.feed = 3; });
    await expect(page.locator('#sheepList .animal-state.ready')).toHaveCount(1);
  });

  test('upgrade levels survive migration and are clamped', async ({ page }) => {
    await load(page, makeSave({
      upgrades: { sprinkler: 2, feed: 99, fertiliser: -4, nonsense: 7 },
    }));

    const saved = (await readSave(page)).upgrades;
    expect(saved.sprinkler).toBe(2);
    expect(saved.feed).toBe(3);       // clamped to maxLevel
    expect(saved.fertiliser).toBe(0); // clamped up from negative
    expect(saved.contacts).toBe(0);   // defaulted
    expect(saved.nonsense).toBeUndefined();
  });
});

/* ------------------------------------------------------------------ */
/* Dream homes — the two grand goals                                   */
/* ------------------------------------------------------------------ */

test.describe('dream homes', () => {
  const HOUSE_COST = 20000;
  const VILLA_COST = 40000;

  /** Awards pre-unlocked so their coin rewards stay out of the arithmetic. */
  /* A farm at the end of its run: every achievement earned and both
     properties already driven out to and looked at. The viewing is stated
     here because this describe is about the purchase and the ending it
     triggers, not about the rule that you have to go and see one first —
     that rule has its own describe, which sets these false on purpose. */
  const dreamSave = (o = {}) => makeSave({
    unlockedAchievements: [...ACHIEVEMENT_IDS],
    seenHomes: { house: true, villa: true },
    ...o,
  });

  const openDream = (page) => page.getByRole('button', { name: /Dream/ }).click();
  const card = (page, i) => page.locator('#dreamList > *').nth(i);
  const houseBtn = (page) => card(page, 0).locator('.dream-btn');
  const villaBtn = (page) => card(page, 1).locator('.dream-btn');

  /** window.confirm defaults to dismissed under Playwright. */
  const acceptConfirms = (page) => page.on('dialog', (d) => d.accept());

  test('both goals are listed with their prices', async ({ page }) => {
    await load(page, dreamSave({ coins: 0 }));
    await openDream(page);

    await expect(page.locator('#dreamList > *')).toHaveCount(2);
    await expect(card(page, 0)).toContainText('Country House');
    await expect(card(page, 0)).toContainText('20,000💰');
    await expect(card(page, 1)).toContainText('Grand Villa');
    await expect(card(page, 1)).toContainText('40,000💰');
  });

  test('neither can be bought without the coins', async ({ page }) => {
    await load(page, dreamSave({ coins: HOUSE_COST - 1 }));
    await openDream(page);

    await expect(houseBtn(page)).toBeDisabled();
    await expect(villaBtn(page)).toBeDisabled();
    expect((await readSave(page)).dreamHome).toBeNull();
  });

  test('savings progress is shown against each goal', async ({ page }) => {
    await load(page, dreamSave({ coins: 10000 }));
    await openDream(page);

    // Halfway to the house, a quarter of the way to the villa.
    await expect(card(page, 0).locator('.dream-progress')).toHaveAttribute('aria-valuenow', '50');
    await expect(card(page, 1).locator('.dream-progress')).toHaveAttribute('aria-valuenow', '25');
  });

  test('buying the house ends the run and takes the villa off the market', async ({ page }) => {
    acceptConfirms(page);
    await load(page, dreamSave({ coins: HOUSE_COST + 500 }));
    await openDream(page);

    await expect(houseBtn(page)).toBeEnabled();
    await houseBtn(page).click();

    await expect(page.locator('#toast')).toContainText('You bought the Country House');
    const s = await readSave(page);
    expect(s.dreamHome).toBe('house');
    expect(s.coins).toBe(500);

    await expect(card(page, 0)).toHaveClass(/owned/);
    await expect(houseBtn(page)).toHaveText('🎉 Yours — see it again');
    await expect(card(page, 1)).toHaveClass(/forfeited/);
    await expect(villaBtn(page)).toBeDisabled();
    await expect(villaBtn(page)).toHaveText('No longer available');
  });

  test('the villa is the other way to finish', async ({ page }) => {
    acceptConfirms(page);
    await load(page, dreamSave({ coins: VILLA_COST }));
    await openDream(page);

    // With villa money in hand, both are affordable — it is a real choice.
    await expect(houseBtn(page)).toBeEnabled();
    await villaBtn(page).click();

    const s = await readSave(page);
    expect(s.dreamHome).toBe('villa');
    expect(s.coins).toBe(0);
    await expect(card(page, 1)).toHaveClass(/owned/);
    await expect(card(page, 0)).toHaveClass(/forfeited/);
  });

  test('declining the confirmation leaves the coins alone', async ({ page }) => {
    page.on('dialog', (d) => d.dismiss());
    await load(page, dreamSave({ coins: HOUSE_COST }));
    await openDream(page);

    await houseBtn(page).click();
    await page.waitForTimeout(300);

    const s = await readSave(page);
    expect(s.dreamHome).toBeNull();
    expect(s.coins).toBe(HOUSE_COST);
  });

  test('a second home cannot be bought after the first', async ({ page }) => {
    acceptConfirms(page);
    await load(page, dreamSave({ coins: VILLA_COST + HOUSE_COST, dreamHome: 'house' }));
    await openDream(page);

    // Even called directly, with the coins in hand, the goal stays settled.
    await page.evaluate(() => buyDreamHome('villa'));
    const s = await readSave(page);
    expect(s.dreamHome).toBe('house');
    expect(s.coins).toBe(VILLA_COST + HOUSE_COST);
  });

  test('buying a home celebrates it from the inside, with fireworks', async ({ page }) => {
    acceptConfirms(page);
    await load(page, dreamSave({ coins: HOUSE_COST, day: 12, stats: { totalHarvested: 84, totalCoinsEarned: 30000 } }));
    await openDream(page);
    await expect(page.locator('#endingOverlay')).toBeHidden();

    await houseBtn(page).click();

    const ending = page.locator('#endingOverlay');
    await expect(ending).toBeVisible();
    await expect(page.locator('#endingTitle')).toContainText('Home at last');
    // The room is dressed as the cottage that was actually bought.
    await expect(page.locator('#endingScene')).toHaveClass(/house/);
    await expect(page.locator('#endingFarmer')).toHaveText('👩‍🌾');
    // Fireworks are really there, not just a caption.
    await expect(page.locator('#endingFireworks .firework')).toHaveCount(7);
    expect(await page.locator('#endingFireworks .spark').count()).toBeGreaterThan(50);
    // ...and the run is summed up.
    await expect(page.locator('#endingStats')).toContainText('Days farmed');
    await expect(page.locator('#endingStats')).toContainText('84');
  });

  test('the villa gets its own room', async ({ page }) => {
    acceptConfirms(page);
    await load(page, dreamSave({ coins: VILLA_COST, farmer: 'male' }));
    await openDream(page);

    await villaBtn(page).click();

    await expect(page.locator('#endingScene')).toHaveClass(/villa/);
    await expect(page.locator('#endingScene')).not.toHaveClass(/house/);
    await expect(page.locator('#endingFarmer')).toHaveText('👨‍🌾');
  });

  test('the celebration closes and the farm carries on', async ({ page }) => {
    acceptConfirms(page);
    await load(page, dreamSave({ coins: HOUSE_COST }));
    await openDream(page);
    await houseBtn(page).click();
    await expect(page.locator('#endingOverlay')).toBeVisible();

    await page.locator('#endingCloseBtn').click();

    await expect(page.locator('#endingOverlay')).toBeHidden();
    // The sparks are torn down rather than left animating out of sight.
    await expect(page.locator('#endingFireworks .firework')).toHaveCount(0);
    // The game is still playable — a home is an ending, not a lockout.
    await expect(page.locator('#gameOverOverlay')).toBeHidden();
    expect((await readSave(page)).dreamHome).toBe('house');
  });

  test('the celebration can be replayed from the owned card', async ({ page }) => {
    await load(page, dreamSave({ coins: 10, dreamHome: 'villa' }));
    await openDream(page);
    await expect(page.locator('#endingOverlay')).toBeHidden();

    await villaBtn(page).click();

    await expect(page.locator('#endingOverlay')).toBeVisible();
    await expect(page.locator('#endingScene')).toHaveClass(/villa/);
  });

  test('the choice survives a reload, and a bogus one is discarded', async ({ page }) => {
    await load(page, dreamSave({ coins: 10, dreamHome: 'villa' }));
    await openDream(page);
    await expect(card(page, 1)).toHaveClass(/owned/);
    expect((await readSave(page)).dreamHome).toBe('villa');

    await load(page, dreamSave({ coins: 10, dreamHome: 'mansion' }));
    expect((await readSave(page)).dreamHome).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Sound settings                                                      */
/* ------------------------------------------------------------------ */

test.describe('sound settings', () => {
  test('music can be toggled and the choice persists', async ({ page }) => {
    await load(page, makeSave({ musicOn: true }));
    await page.getByRole('button', { name: /Market/ }).click();

    const music = page.locator('#musicToggleBtn');
    await expect(music).toHaveAttribute('aria-pressed', 'true');

    await music.click();
    await expect(music).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await readSave(page)).musicOn).toBe(false);

    await page.reload();
    await page.getByRole('button', { name: /Market/ }).click();
    await expect(page.locator('#musicToggleBtn')).toHaveAttribute('aria-pressed', 'false');
  });

  test('the volume slider stores its value and unmutes', async ({ page }) => {
    await load(page, makeSave({ muted: true, volume: 0.7 }));
    await page.getByRole('button', { name: /Market/ }).click();

    // Muted reads as 0% regardless of the stored level.
    await expect(page.locator('#volumeReadout')).toHaveText('0%');

    await page.locator('#volumeSlider').fill('40');
    await expect(page.locator('#volumeReadout')).toHaveText('40%');

    const saved = await readSave(page);
    expect(saved.volume).toBeCloseTo(0.4, 5);
    expect(saved.muted).toBe(false);
  });

  test('the topbar mute button and the volume readout agree', async ({ page }) => {
    await load(page, makeSave({ muted: false, volume: 1 }));
    await page.getByRole('button', { name: /Market/ }).click();
    await expect(page.locator('#volumeReadout')).toHaveText('100%');

    await page.locator('#muteBtn').click();
    await expect(page.locator('#volumeReadout')).toHaveText('0%');
  });
});

/* ------------------------------------------------------------------ */
/* Welcome back                                                        */
/* ------------------------------------------------------------------ */

test.describe('welcome back', () => {
  const minutesAgo = (m) => Date.now() - m * 60_000;

  test('summarises what finished while the tab was closed', async ({ page }) => {
    await load(page, makeSave({
      lastSeenAt: minutesAgo(10),
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(300) }, // ripened during the gap
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
      cows: [{ id: 1, state: 'producing', feedAt: secondsAgo(300) }],
      nextAnimalId: 2,
    }));

    const banner = page.locator('#welcomeBack');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('1 crop ripened');
    await expect(banner).toContainText('1 animal finished producing');

    await page.locator('#welcomeDismissBtn').click();
    await expect(banner).toBeHidden();
  });

  test('stays quiet after a short absence', async ({ page }) => {
    await load(page, makeSave({
      lastSeenAt: Date.now() - 30_000,
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(40) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await expect(page.locator('#welcomeBack')).toBeHidden();
  });

  test('stays quiet when nothing actually finished', async ({ page }) => {
    await load(page, makeSave({ lastSeenAt: minutesAgo(30) }));
    await expect(page.locator('#welcomeBack')).toBeHidden();
  });

  test('a crop that was already ripe before leaving is not counted again', async ({ page }) => {
    await load(page, makeSave({
      lastSeenAt: minutesAgo(10),
      plots: [
        // Ripened an hour ago, well before the player left.
        { crop: 'wheat', plantedAt: secondsAgo(3600) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await expect(page.locator('#welcomeBack')).toBeHidden();
  });
});

/* ------------------------------------------------------------------ */
/* Accessibility                                                       */
/* ------------------------------------------------------------------ */

test.describe('accessibility', () => {
  test('plots are real buttons with descriptive labels', async ({ page }) => {
    await load(page, makeSave({
      unlockedPlots: 8,
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(40) }, // ready
        { crop: 'carrot', plantedAt: secondsAgo(2) }, // growing
        ...Array.from({ length: PLOT_COUNT - 2 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    const cells = page.locator('#plotsGrid > *');
    expect(await cells.first().evaluate((el) => el.tagName)).toBe('BUTTON');

    await expect(cells.nth(0)).toHaveAttribute('aria-label', /Wheat ready to harvest/);
    await expect(cells.nth(1)).toHaveAttribute('aria-label', /Carrot growing/);
    await expect(cells.nth(2)).toHaveAttribute('aria-label', /empty/i);
    await expect(cells.nth(8)).toHaveAttribute('aria-label', /locked. Unlock for 30 coins/);
  });

  test('an unreachable locked plot is disabled rather than a dead button', async ({ page }) => {
    await load(page, makeSave({ unlockedPlots: 8 }));

    await expect(page.locator('#plotsGrid > *').nth(8)).toBeEnabled();  // next to unlock
    await expect(page.locator('#plotsGrid > *').nth(9)).toBeDisabled(); // not yet reachable
  });

  test('a crop can be planted using only the keyboard', async ({ page }) => {
    await load(page, makeSave({ coins: 300 }));

    // Focus the last seed, choose it with Enter, tab into the grid, plant.
    await page.locator('.seed-btn').last().focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.seed-btn').last()).toHaveClass(/selected/);

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.className)).toContain('plot');

    await page.keyboard.press('Enter');
    await expect.poll(() => coins(page)).toBe(256); // an aubergine's costs 44
    await expect(page.locator('#plotsGrid > *').first().locator('.crop-sprite')).toHaveCount(1);
  });

  test('growth is exposed as a progress bar', async ({ page }) => {
    await load(page, makeSave({
      plots: [
        { crop: 'carrot', plantedAt: secondsAgo(45) }, // 90s grow time, ~50%
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    const bar = page.locator('#plotsGrid > *').first().locator('[role="progressbar"]');
    await expect(bar).toHaveAttribute('aria-valuemax', '100');
    const now = Number(await bar.getAttribute('aria-valuenow'));
    expect(now).toBeGreaterThan(30);
    expect(now).toBeLessThan(70);
  });

  test('the toast is an announced live region', async ({ page }) => {
    await load(page, makeSave({ coins: 0 }));

    await expect(page.locator('#toast')).toHaveAttribute('role', 'status');
    await expect(page.locator('#toast')).toHaveAttribute('aria-live', 'polite');
  });

  test('the mute control reports its state', async ({ page }) => {
    await load(page, makeSave({ muted: false }));

    const mute = page.locator('#muteBtn');
    await expect(mute).toHaveAttribute('aria-pressed', 'false');
    await expect(mute).toHaveAttribute('aria-label', 'Mute sound');

    await mute.click();
    await expect(mute).toHaveAttribute('aria-pressed', 'true');
    await expect(mute).toHaveAttribute('aria-label', 'Unmute sound');
  });
});

/* ------------------------------------------------------------------ */
/* Installability and offline play                                     */
/* ------------------------------------------------------------------ */

test.describe('progressive web app', () => {
  test('serves a valid manifest with reachable icons', async ({ page, request }) => {
    await load(page, makeSave());

    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('manifest.webmanifest');

    const res = await request.get(`/${href}`);
    expect(res.status()).toBe(200);

    const manifest = await res.json();
    expect(manifest.name).toBe('Farm Life 3D');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThan(0);

    for (const icon of manifest.icons) {
      const iconRes = await request.get(`/${icon.src}`);
      expect(iconRes.status(), `${icon.src} should be reachable`).toBe(200);
      expect(iconRes.headers()['content-type']).toContain('image/png');
    }
  });

  test('registers a service worker and still plays with the network down', async ({ page, context }) => {
    await load(page, makeSave({ coins: 300 }));

    // The very first page load is never controlled — the worker is still
    // installing while that navigation is in flight. Wait for it to become
    // active, then reload so this page is served through it.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controlled = await page.evaluate(() => navigator.serviceWorker.controller !== null);
      if (controlled) break;
      await page.reload();
      await page.waitForSelector('#plotsGrid .plot');
    }
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

    await context.setOffline(true);
    await page.reload();

    // The shell came from the cache, and the game is still interactive.
    await expect(page.locator('#plotsGrid .plot')).toHaveCount(PLOT_COUNT);
    await page.locator('.seed-btn').first().click();
    await tapPlot(page.locator('#plotsGrid .plot.empty').first());
    await expect.poll(() => coins(page)).toBe(295);

    await context.setOffline(false);
  });
});

/* ------------------------------------------------------------------ */
/* The vendored asset pipeline                                         */
/* ------------------------------------------------------------------ */

/* The models are third-party files fetched by tools/vendor.mjs and committed.
   What these pin down is that they are reachable, that they parse through the
   game's own import map with no build step in the way, that the loader gives
   them a sane world scale, and — the one that matters most — that they are
   precached, because an offline game that renders an empty field is a broken
   promise rather than a degraded one. */
test.describe('asset pipeline', () => {
  /* Runs inside the page so the import map, the vendored GLTFLoader and its
     transitive imports are all exercised exactly as the game will use them. */
  const loadInPage = (page, id) => page.evaluate(async (modelId) => {
    const [{ loadModel }, THREE] = await Promise.all([
      import('./assets.js'),
      import('three'),
    ]);
    const { object, animations } = await loadModel(modelId);
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    let meshes = 0;
    object.traverse((child) => { if (child.isMesh) meshes += 1; });
    return { meshes, height: size.y, clips: animations.map((clip) => clip.name) };
  }, id);

  test('a model parses through the import map, with no build step', async ({ page }) => {
    await load(page, makeSave());

    const tree = await loadInPage(page, 'nature/tree_default');
    expect(tree.meshes).toBeGreaterThan(0);
    // The Nature Kit is the scale reference, so it is placed as authored.
    expect(tree.height).toBeGreaterThan(1.5);
    expect(tree.height).toBeLessThan(2);
  });

  test('models are normalised to a target height, not their authored one', async ({ page }) => {
    await load(page, makeSave());

    /* Authored, these two are nonsense next to each other: the chicken's model
       is larger than the cow's. Normalising is what makes a herd read. */
    const cow = await loadInPage(page, 'cube-pets/animal-cow');
    const chicken = await loadInPage(page, 'cube-pets/animal-chick');

    expect(cow.height).toBeCloseTo(0.9, 2);
    expect(chicken.height).toBeCloseTo(0.4, 2);
    expect(cow.height).toBeGreaterThan(chicken.height);
  });

  test('the farmer arrives with the clips she needs to be animated', async ({ page }) => {
    await load(page, makeSave());

    /* 1.45, not the 1.7 a person stands: these characters are chibi enough
       that a realistic height reads as a giant beside a 1-unit plot. The
       reasoning is with the number, in assets.js. */
    const farmer = await loadInPage(page, 'blocky-characters/character-a');
    expect(farmer.height).toBeCloseTo(1.45, 2);
    // Step 5 drives her from these; step 1 rejected a kit that lacked them.
    expect(farmer.clips).toEqual(expect.arrayContaining(['idle', 'walk', 'pick-up']));
  });

  test('every model in the manifest is served', async ({ request }) => {
    const res = await request.get('/assets/manifest.json');
    expect(res.status()).toBe(200);

    const manifest = await res.json();
    expect(manifest.files.length).toBeGreaterThan(15);

    const missing = [];
    for (const file of manifest.files) {
      const fileRes = await request.get(`/${file.replace(/^\.\//, '')}`);
      if (fileRes.status() !== 200) missing.push(file);
    }
    expect(missing).toEqual([]);
  });

  test('the vendored three.js modules are listed and served too', async ({ request }) => {
    /* They are in the manifest rather than hand-copied into sw.js because
       what one of them imports can change with the release, and a module
       missing from the precache is an offline farm that loads to a blank
       canvas. */
    const manifest = await (await request.get('/assets/manifest.json')).json();
    expect(manifest.vendor).toContain('./vendor/jsm/loaders/GLTFLoader.js');
    // Which nobody asks for by name: GLTFLoader imports it.
    expect(manifest.vendor).toContain('./vendor/jsm/utils/BufferGeometryUtils.js');

    const missing = [];
    for (const file of manifest.vendor) {
      const res = await request.get(`/${file.replace(/^\.\//, '')}`);
      if (res.status() !== 200) missing.push(file);
    }
    expect(missing).toEqual([]);
  });

  test('the models are precached, so an offline farm is not an empty one', async ({ page, context }) => {
    await load(page, makeSave());

    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (await page.evaluate(() => navigator.serviceWorker.controller !== null)) break;
      await page.reload();
      await page.waitForSelector('#plotsGrid .plot');
    }

    /* The worker precaches from assets/manifest.json, which it fetches during
       install — so this also covers the case where that fetch silently fails
       and the shell installs without any models. Checked across every named
       cache rather than one hardcoded CACHE_VERSION string, so a version
       bump in sw.js does not also require finding and updating this test. */
    await expect.poll(async () => page.evaluate(async () => {
      const names = await caches.keys();
      let total = 0;
      for (const name of names) {
        const keys = await (await caches.open(name)).keys();
        total += keys.filter((req) => req.url.includes('/assets/models/')).length;
      }
      return total;
    }), { timeout: 15_000 }).toBeGreaterThan(20);

    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('#plotsGrid .plot');

    const tree = await loadInPage(page, 'nature/tree_default');
    expect(tree.meshes, 'a model should still load with the network down').toBeGreaterThan(0);

    await context.setOffline(false);
  });
});

/* ------------------------------------------------------------------ */
/* Sustained-play performance                                          */
/* ------------------------------------------------------------------ */

test.describe('what a picture costs', () => {
  test('the scene measures how far apart its pictures land, and goes on drawing', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);

    /* What is done about it is tests/graphics.spec.js's: this machine has no
       graphics card, and is drawn for as plainly as there is already. */
    await expect.poll(
      () => page.evaluate(() => window.Farm3DScene.frameIntervalMs()),
      { timeout: 15_000 },
    ).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.Farm3DScene.graphics().level)).toBe('simple');
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.Farm3DScene.frameIntervalMs())).toBeGreaterThan(0);
    await expect(page.locator('#plotsGrid .plot')).toHaveCount(PLOT_COUNT);
  });
});

test.describe('foliage, instanced', () => {
  /* Placement is checked by screenshot during development, the way the
     terrain's slope colouring and the props' camera-blocking were — a canvas
     has no DOM to assert a coordinate against, and re-deriving the farm's
     layout constants here would just be a second copy of scene.js's own
     geometry, free to drift out of sync with it. What a test can honestly
     check is that the scatter actually ran, for every species, and that the
     counts it produced are shaped the way the request was: more grass than
     grass_large, and both far outnumbering the sparse hillside fringe — the
     same 220:70:14:12 ratio scene.js asks for, whatever fraction of it a
     software renderer's budget kept. */
  test('every species is scattered before the scene calls itself ready', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);

    await page.evaluate(() => window.Farm3DScene.foliageReady());
    const counts = await page.evaluate(() => window.Farm3DScene.foliageCounts());

    /* Bushes joined this list when the road to market did: the
       countryside the drive crosses is scattered from the same instancer the
       farm is, so a species that fails to land out there fails here too. */
    expect(Object.keys(counts).sort()).toEqual([
      'nature/grass', 'nature/grass_large', 'nature/plant_bush',
      'nature/tree_default', 'nature/tree_pineDefaultA',
    ].sort());
    for (const n of Object.values(counts)) expect(n).toBeGreaterThan(0);

    /* Ordered by how much of each there should be, which is the part that
       catches a scatter quietly placing three trees instead of thirty. Grass
       outnumbers everything. */
    expect(counts['nature/grass']).toBeGreaterThan(counts['nature/grass_large']);
    expect(counts['nature/grass_large']).toBeGreaterThan(counts['nature/tree_default']);
    expect(counts['nature/grass_large']).toBeGreaterThan(counts['nature/tree_pineDefaultA']);
  });
});

test.describe('the pond', () => {
  /* Whether it looks wet is a screenshot's question and was answered by one
     — the shader was tuned against renders at midday, dusk and midnight, and
     three of its four settled values are there because a render showed the
     first guess was wrong (see the art bible). What a test can hold onto is
     the part that would break silently: that the surface is animating at all,
     and that she cannot walk out onto it. */

  test('the water is moving, not a painted disc', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    await toOldFarm(page);

    const first = await page.evaluate(() => window.Farm3DScene.waterPhase());
    await page.waitForFunction(
      (t) => window.Farm3DScene.waterPhase() > t,
      first,
      { timeout: 5_000 },
    );
  });

  test('she walks round the water rather than across it', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    await toOldFarm(page);
    const start = await page.evaluate(() => window.Farm3DScene.farmerAt());
    const pond = await page.evaluate(() => window.Farm3DScene.pond());

    /* Sampled every frame from inside the page rather than polled over the
       wire. She only spends about a second beside the water on the way past,
       and a dozen round trips can land either side of that second — an
       earlier version of this test read her position from Playwright and
       failed whenever the walk got ahead of the polling. Every frame is also
       every step keepOutOfPond is applied on, so this is the whole of what
       happened rather than a sample of it. */
    await page.evaluate(() => {
      window.__pondTrack = [];
      const tick = () => {
        if (window.__pondTrack.length >= 3000) return;
        window.__pondTrack.push(window.Farm3DScene.farmerAt());
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      // Straight at it from the north, the side she starts on. The pond is
      // walk-blocked in steer() only, so this is the path a player with a
      // hand on the stick actually takes.
      window.Farm3DScene.drive(0, 1);
    });

    await page.waitForFunction(
      (z) => window.Farm3DScene.farmerAt().z > z,
      pond.z + pond.rz + 0.4,
      { timeout: 20_000 },
    );
    await page.evaluate(() => window.Farm3DScene.drive(0, 0));

    const track = await page.evaluate(() => window.__pondTrack);
    const wet = await page.evaluate(
      (pts) => pts.filter((p) => window.Farm3DScene.inPond(p.x, p.z)),
      track,
    );
    expect(wet).toEqual([]);

    /* Not a vacuous pass: driving due south holds x fixed, so her
       undeflected course is the line x = start.x, and this asserts that line
       runs through the water at the pond's own latitude. Pure geometry, so it
       says the same thing however the frames happened to fall — an earlier
       version asked instead whether she had visibly been pushed sideways,
       which is true only if some frame actually landed her on the bank, and
       under two workers a slow frame can carry her clean over the pond in one
       step. That step is not a bug — the endpoint is dry and she is never
       drawn in the water — but it does leave the push untested, which is why
       the claim being made here is about her course rather than her path. */
    expect(await page.evaluate(
      (x) => window.Farm3DScene.inPond(x, window.Farm3DScene.pond().z),
      start.x,
    )).toBe(true);
  });
});

test.describe('animals that roam', () => {
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });
  const sceneReady = (page) => page.waitForFunction(() => !!window.Farm3DScene);
  const at = (page, kind, index = 0) => page.evaluate(
    ([k, i]) => window.Farm3DScene.animalAt(k, i),
    [kind, index],
  );
  const moved = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

  test('a producing cow wanders the pen; a hungry one is left exactly where it stands', async ({ page }) => {
    await load(page, banked({
      cows: [
        { id: 1, state: 'producing', feedAt: secondsAgo(0) },
        { id: 2, state: 'hungry', feedAt: null },
      ],
    }));
    await sceneReady(page);

    const before = { fed: await at(page, 'cow', 0), hungry: await at(page, 'cow', 1) };
    /* Polled rather than a single fixed wait: the look-then-eat pause the
       roam FSM opens on (see stepLivestock in scene.js) is itself randomised
       up to 900ms before the walk leg that actually covers ground even
       starts, and under worker contention a real-time wait can land before
       that walk leg is done — a threshold of 0.05 came back 0.0497 once at
       a fixed 3.5s. Waiting for a clearly-moved distance, with room to keep
       trying, is what a person watching the pen would actually do rather
       than glance at one instant and call it. */
    await expect.poll(async () => moved(before.fed, await at(page, 'cow', 0)), {
      timeout: 10_000,
    }).toBeGreaterThan(0.2);

    /* Not "moved less" — moved not at all. A hungry animal has nothing to
       graze, so stepLivestock freezes it exactly where the pen's grid put
       it rather than letting it wander off looking for grass that is not
       there, which is also the only place a player can see who needs
       feeding without opening the Animals tab. */
    expect(await at(page, 'cow', 1)).toEqual(before.hungry);
  });

  test('a guardian on duty patrols the lane; hungry, it rests', async ({ page }) => {
    await load(page, banked({
      dogs: [{ id: 90, state: 'producing', feedAt: secondsAgo(0) }],
      cats: [{ id: 91, state: 'hungry', feedAt: null }],
    }));
    await sceneReady(page);

    const before = { dog: await at(page, 'dog', 0), cat: await at(page, 'cat', 0) };
    // Polled, not a fixed wait — see the equivalent cow test above for why.
    await expect.poll(async () => moved(before.dog, await at(page, 'dog', 0)), {
      timeout: 10_000,
    }).toBeGreaterThan(0.2);

    expect(await at(page, 'cat', 0)).toEqual(before.cat);

    /* The dog as high as a dog and the cat down on its haunches. Both were
       set to a height of one, whatever they had been made to be, and a dog on
       duty was a thing the size of a person standing on its tail. */
    const stretch = (kind) => page.evaluate((k) => window.Farm3DScene.animalStretch(k, 0), kind);
    await expect.poll(() => stretch('dog')).toBeCloseTo(1, 3);
    await expect.poll(() => stretch('cat')).toBeCloseTo(0.55, 3);
  });

  test('walking up to a roaming, ready cow offers to collect it', async ({ page }) => {
    /* Regression test for a real bug this step's own screenshots did not
       catch and its own test-writing did: animalIntent (script.js) checked
       animal.state === 'ready', a value nothing ever assigns — animal.state
       is only ever 'producing' or 'hungry', and "ready" is always the
       derived animalProgress(...) >= 1 check the Animals tab already used.
       The 3D prompt could not offer "Collect" to a ready animal from the day
       step 6 shipped it; only "Feed", once the animal later went hungry, and
       only null for as long as it sat there full. Fixed alongside this
       step because it is the walk-up-to-a-live-animal path this step is
       what finally exercises. */
    await load(page, makeSave({ cows: [{ id: 1, state: 'producing', feedAt: secondsAgo(60) }] }));
    // produceTime is 25s; 60 is comfortably past ready with room for the
    // page's own boot time (see secondsAgo's own doc comment above).
    await page.waitForFunction(() => !!window.Farm3DScene);

    /* From the yard in front of the cows. Between there and where she stands of
       a morning are the farm's fence and the garage: steered straight at the
       cow from the beds she got there by sliding along both of them, and on a
       busy machine not within the minute this test has. */
    expect(await page.evaluate(() => {
      const s = window.Farm3DScene;
      const from = s.planAt(4.6, -0.5);
      return s.putHerAt(...s.yardPoint(from.x, from.z));
    })).toBe(true);

    /* Steered at the cow's own live position rather than in a fixed direction, and
       re-aimed every step: the cow is, by design, not staying still while she walks up.
       A player working the stick would correct the same way, and push it less when she is
       close.

       In steps of her own, a twentieth of a second each, and not in pictures. By the
       picture, on a machine that has one of them a second, she went four metres at a time
       and past the cow, and past it again coming back: a minute and a half of that, and
       once two, which is all the time there is. What the button says is there with the
       next picture; and if the cow has gone somewhere else by then, so does she. */
    const landedOn = await page.evaluate(async () => {
      const scene = window.Farm3DScene;
      const picture = () => new Promise((done) => {
        const n = scene.drawn();
        const look = () => (scene.drawn() === n ? requestAnimationFrame(look) : done());
        requestAnimationFrame(look);
      });
      const near = () => { const r = scene.reachable(); return r?.type === 'animal' && r.distance < 0.5 ? r : null; };
      const { lot } = scene.nino7();
      for (let tick = 0; tick < 1200; tick += 1) {
        if (near()) {
          await picture();
          const reach = near();
          if (reach) return { reach, promptText: document.getElementById('actionPrompt')?.textContent ?? '' };
        }
        const cow = scene.animalAt('cow', 0);
        const here = scene.yardAt();
        const [dx, dz] = [cow.x - here.x, cow.z - here.z];
        const dist = Math.hypot(dx, dz) || 1;
        const mag = (dist < 0.6 ? 0.15 : 1) / dist;
        const turn = lot.yaw - scene.cameraYaw();
        scene.pushOn((dx * Math.cos(turn) + dz * Math.sin(turn)) * mag, (dz * Math.cos(turn) - dx * Math.sin(turn)) * mag, 0.05);
        if (tick % 40 === 39) await picture();
      }
      return null;
    });

    expect(landedOn).not.toBeNull();
    expect(landedOn.reach.kind).toBe('cow');
    expect(landedOn.reach.intent).toBe('collect');
    expect(landedOn.promptText).toMatch(/Collect/);

    await expect(page.locator('#actionPrompt')).toBeVisible();

    await page.keyboard.press('Space');
    await expect.poll(async () => (await readSave(page)).inventory.milk).toBeGreaterThan(0);
  });
});

test.describe('the keyboard plays the same game', () => {
  const sceneReady = (page) => page.waitForFunction(() => !!window.Farm3DScene);
  const at = (page) => page.evaluate(() => window.Farm3DScene.farmerAt());
  const focused = (page) => page.evaluate(() => document.activeElement.getAttribute('aria-label'));

  test('the sixteen plots are one tab stop, not sixteen', async ({ page }) => {
    /* Every tile used to be its own stop: sixteen of the Farm tab's
       twenty-one, all sitting between the seed bar and anything past it. */
    await load(page, makeSave({ unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);

    await page.locator('.seed-btn').last().focus();
    await page.keyboard.press('Tab');
    expect(await focused(page)).toMatch(/^Plot 1,/);

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.id)).toBe('actionPrompt');
  });

  test('arrows move between tiles while the grid has them, and drive her when it does not', async ({ page }) => {
    await load(page, makeSave({ unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);

    await page.locator('#plotsGrid > *').first().focus();
    const parked = await at(page);

    await page.keyboard.press('ArrowRight');
    expect(await focused(page)).toMatch(/^Plot 2,/);
    await page.keyboard.press('ArrowDown');
    expect(await focused(page)).toMatch(/^Plot 6,/);
    // Four columns, so Down is four along — and Up comes back to the same tile.
    await page.keyboard.press('ArrowUp');
    expect(await focused(page)).toMatch(/^Plot 2,/);

    /* And she has not taken a step for any of it. Before step 12 the drive
       keys were bound at the window with only text fields excluded, so the
       same press both moved between tiles and walked her — measured at 2.87
       units of walking during a single held arrow. */
    const after = await at(page);
    expect(Math.hypot(after.x - parked.x, after.z - parked.z)).toBeLessThan(0.01);

    /* Out of the grid, the arrows are hers again. This is the half that has
       to keep working: it is the whole keyboard path through free movement. */
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(
      (from) => Math.hypot(window.Farm3DScene.farmerAt().x - from.x, window.Farm3DScene.farmerAt().z - from.z) > 0.4,
      parked,
      { timeout: 10_000 },
    );
    await page.keyboard.up('ArrowUp');
  });

  test('the tile the keyboard is on is published to the scene, and let go of', async ({ page }) => {
    /* The scene draws the marker over that tile where it really stands. The
       DOM used to draw it instead, at the CSS grid's own position — which
       since step 6 lines up with nothing, and was putting plot 1's face in
       the sky above the farmhouse roof. */
    await load(page, makeSave({ unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);
    expect(await page.evaluate(() => window.Farm3DBridge.selectedPlot())).toBeNull();

    await page.locator('#plotsGrid > *').nth(6).focus();
    expect(await page.evaluate(() => window.Farm3DBridge.selectedPlot())).toBe(6);

    await page.evaluate(() => document.activeElement.blur());
    expect(await page.evaluate(() => window.Farm3DBridge.selectedPlot())).toBeNull();
  });

  test('what comes into reach is announced, not only drawn', async ({ page }) => {
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);

    const live = page.locator('#reachStatus');
    await expect(live).toHaveAttribute('aria-live', 'polite');

    /* She spawns at the gate already within reach of a tile, so this starts
       with something in it rather than empty — which is itself the point:
       the region says what is in reach, not what has changed. What this test
       is after is that it keeps saying so as she moves. */
    await expect.poll(async () => (await live.textContent()).trim(), { timeout: 10_000 })
      .toMatch(/plot \d+$/);

    /* Walk her in among the beds the way a keyboard player would, and it follows.
       From the corner that has all of them in front of it: from where she wakes up
       that key takes her past the last one and away, in half a second, and one long
       frame in that half second was enough to have nothing to say. */
    await page.evaluate(() => window.Farm3DScene.putHerAt(...window.Farm3DScene.yardPoint(-2.1, 2.8)));
    await expect.poll(async () => (await live.textContent()).trim(), { timeout: 10_000 }).toMatch(/plot 13$/);
    const first = (await live.textContent()).trim();
    await page.keyboard.down('ArrowDown');
    await expect.poll(async () => (await live.textContent()).trim(), { timeout: 15_000 })
      .not.toBe(first);
    await page.keyboard.up('ArrowDown');
    expect((await live.textContent()).trim()).toMatch(/plot \d+$/);
  });

  test('a keyboard-only player can plant and harvest without touching the plot grid', async ({ page }) => {
    /* This step's whole point, and the plan's own acceptance test for it:
       the same loop a player with a mouse gets — walk up, act on what is in
       reach — done entirely from the keyboard, with the grid untouched.
       Planting through the grid was already possible before step 12; playing
       the actual game from the keyboard was not.

       Marked slow because it legitimately is: a plant, a growth, and a
       harvest, each waiting on the farmer rather than on a stopwatch. About
       five seconds at the worker count CI uses, and rather more on a loaded
       box — given that room explicitly rather than being guillotined at the
       default thirty seconds mid-harvest, which is one of the two ways this
       test was failing. */
    test.slow();

    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);

    /* Walks her up the field in short pushes, and only ever asks what is in
       reach while she is standing still.

       The first version held the key down, waited in-page for a tile to come
       into reach, then released the key and asked Node-side what that tile
       was. She kept walking for the width of that round trip — frequently
       straight past the tile the wait had just seen — so `reachable()` came
       back null and the line below read `.intent` off nothing. It failed
       about one run in three under contention, and took a CI run down with
       both its attempt and its retry. Same race, and the same fix, as the
       roaming-cow test in §18: never read a position that is still moving
       underneath you. Here that means stopping first and then looking,
       rather than looking and then stopping.

       It looks before it walks at all, which matters more than it reads:
       she spawns at the gate already within reach of a tile (the live-region
       test above turns on exactly that), so the usual answer is the first
       one and she never moves. That is not laziness — under contention rAF
       starves to a few ticks a second while `advanceFarmer` still credits
       real elapsed time unconditionally, by design and for good reason (see
       the note by the visibility handler in scene.js), so one starved frame
       can carry her most of the way across the farm. A version that always
       walked first overshot the whole field and never saw a plot at any
       moment it happened to sample. Walking itself is covered by its
       neighbour above; what this test is for is the plant and the harvest. */
    const walkToAPlot = async () => {
      for (let push = 0; push <= 40; push += 1) {
        const target = await page.evaluate(() => {
          const t = window.Farm3DScene.reachable();
          return t && t.type === 'plot' ? t : null;
        });
        if (target) return target;
        await page.keyboard.down('ArrowDown');
        await page.waitForTimeout(120);
        await page.keyboard.up('ArrowDown');
      }
      throw new Error('walked the length of the field without a plot coming into reach');
    };

    const target = await walkToAPlot();
    expect(target.intent).toBe('plant');

    /* Space sends her to the job and the rules run when she arrives, so what
       is waited on is the outcome — and, if it does not come, the key is
       pressed again, which is what a person sitting there would do.

       Both halves of that are load-bearing. `worked()` looks like the right
       tool and is not: it waits for the action queue to empty, and straight
       after a keypress the queue is still empty because the press has not
       been handled yet, so it returns at once having proved nothing. A
       single press and a five-second poll was the other end of the same
       mistake — right about what to wait for, too impatient under
       contention, where rAF starves to a few ticks a second while the walk
       still credits real elapsed time (see the visibility note in scene.js).
       Under that starvation a press can also land while she is mid-stride
       between one job and the next and simply find nothing to act on. One
       more press costs nothing when the first worked, because the check
       comes before the press, not after it. */
    const pressUntil = async (done, what) => {
      for (let press = 0; press < 12; press += 1) {
        if (await done()) return;
        await page.keyboard.press('Space');
        await page.waitForTimeout(600);
      }
      if (!(await done())) throw new Error(`space never ${what}`);
    };

    await pressUntil(
      async () => (await readSave(page)).plots[target.plot].crop === 'wheat',
      'planted the seed',
    );

    // And back again once it is ripe — the same tile, the same key, no grid
    // and no mouse anywhere in it.
    await page.evaluate((idx) => {
      state.plots[idx].plantedAt = Date.now() / 1000 - 60; // wheat grows in 15s
    }, target.plot);
    await expect.poll(
      () => page.evaluate(() => window.Farm3DScene.reachable()?.intent),
      { timeout: 10_000 },
    ).toBe('harvest');

    await pressUntil(
      async () => (await readSave(page)).inventory.wheat > 0,
      'harvested the crop',
    );
  });
});

test.describe('crops, modelled', () => {
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });
  const sceneReady = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.cropModelsReady());
  };
  const stageAt = (page, i) => page.evaluate((idx) => window.Farm3DScene.cropStageAt(idx), i);

  test('every crop shows the stage it has grown to', async ({ page }) => {
    /* Two sprouts, then a seedling, which are the same whatever it will be;
       then itself, green, and itself, ripe. Set live, in the page's own clock,
       just before each look: wheat is a seedling for ten and a half seconds,
       and starting the page can take longer than that. */
    await load(page, makeSave({ unlockedPlots: 16 }));
    await sceneReady(page);
    const GROW = Object.fromEntries(await page.evaluate(() => Object.entries(CROPS).map(([k, c]) => [k, c.growHours * 60])));
    expect(Object.keys(GROW)).toHaveLength(8);
    const cases = Object.keys(GROW).flatMap((crop) => [
      [crop, 0.1, 'sprout'], [crop, 0.5, 'seedling'], [crop, 0.85, `${crop}-young`], [crop, 1.3, `${crop}-ripe`],
    ]);
    for (const [n, [crop, frac, expected]] of cases.entries()) {
      const i = n % PLOT_COUNT;
      await page.evaluate(([idx, c, ago]) => {
        state.plots[idx] = { crop: c, plantedAt: Date.now() / 1000 - ago, spoilsAt: null, rotten: false };
      }, [i, crop, frac * GROW[crop]]);
      await page.waitForTimeout(120); // one drawn frame's worth of margin, and then some
      expect(await stageAt(page, i), `plot ${i}: ${crop} at ${frac} of its grow time`).toBe(expected);
    }
  });

  test('a rotten plot shows what has gone off, and not what it was', async ({ page }) => {
    await load(page, banked({
      plots: Array.from({ length: PLOT_COUNT }, (_, i) => (
        i === 0
          ? { crop: 'wheat', plantedAt: secondsAgo(60), spoilsAt: Date.now() - 1, rotten: true }
          : { crop: null, plantedAt: null }
      )),
    }));
    await sceneReady(page);

    await expect.poll(() => stageAt(page, 0)).toBe('rotten');
  });

  test('harvesting and replanting never leaves the old crop\'s model standing', async ({ page }) => {
    /* The regression this step's own bookkeeping could actually cause:
       hideCropStage clears every stage's instance at a plot before
       showCropStage turns exactly one back on, but only syncPlots' own
       per-frame call is what enforces that — nothing stops a stale instance
       from a crop that used to grow here from simply never being told to
       hide if that call were ever skipped for a plot. Harvest a ripe wheat,
       plant a corn in the same plot, and check the wheat is gone rather
       than merely trusting that it must be. */
    await load(page, banked({
      coins: 500, selectedSeed: 'corn',
      plots: Array.from({ length: PLOT_COUNT }, (_, i) => (
        i === 0
          ? { crop: 'wheat', plantedAt: secondsAgo(60), spoilsAt: Date.now() + 999999 }
          : { crop: null, plantedAt: null }
      )),
    }));
    await sceneReady(page);

    /* Every stageAt check below is polled, not read once. The save updates
       synchronously inside runPlotIntent, but the 3D instances it describes
       only catch up on syncPlots' next drawn frame — throttled to 30fps and
       skipped outright while the tab is backgrounded — so a bare expect()
       right after a mutation (or even right after load, for the first one)
       can read the previous frame's matrices. Proven flaky, not assumed:
       23 repeats each on this tree (3 failed) and on the step-12 tree from
       before this whole overhaul's weather/performance/test-repair steps
       (2 failed) — comparable rates on both, which is what pins the race to
       this test rather than to anything shipped since. */
    await expect.poll(() => stageAt(page, 0)).toBe('wheat-ripe');

    /* Straight to runPlotIntent, bypassing the walk-to-work queue entirely
       — this is a rendering-bookkeeping question, not a walking one, and
       that path is already covered in "walking to work" above. */
    await page.evaluate(() => window.Farm3DBridge.runPlotIntent(0, 'harvest'));
    await expect.poll(async () => (await readSave(page)).plots[0].crop).toBeNull();
    await expect.poll(() => stageAt(page, 0)).toBeNull();

    await page.evaluate(() => window.Farm3DBridge.runPlotIntent(0, 'plant'));
    await expect.poll(async () => (await readSave(page)).plots[0].crop).toBe('corn');
    await expect.poll(() => stageAt(page, 0)).toBe('sprout');
  });
});

test.describe('driving her yourself', () => {
  const ripeAt = (...indices) => Array.from({ length: PLOT_COUNT }, (_, i) => (
    indices.includes(i) ? { crop: 'wheat', plantedAt: secondsAgo(40) } : { crop: null, plantedAt: null }
  ));
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });
  const sceneReady = (page) => page.waitForFunction(() => !!window.Farm3DScene);
  const pending = (page) => page.evaluate(() => window.Farm3DScene.pendingActions());
  const at = (page) => page.evaluate(() => window.Farm3DScene.farmerAt());
  const reach = (page) => page.evaluate(() => window.Farm3DScene.reachable());
  const drive = (page, x, z) => page.evaluate(([a, b]) => window.Farm3DScene.drive(a, b), [x, z]);

  /* Drives in a direction until something comes into reach, then lets go —
     the checking and the letting go done in the same breath, inside one
     page.evaluate driven by the page's own requestAnimationFrame, rather
     than a Node-side waitForFunction followed by a separate drive(0, 0)
     round trip.

     That two-step version was proven flaky under real contention (25
     repeats, 4 of them failing) by instrumenting the actual failure: every
     one showed reach: null, quality: 0 (the budget already stepped down to
     PLAIN) and an EMA in the 300-380ms range against the 55ms budget — an
     extreme stall, and exactly the gap a Node round trip has to survive.
     advanceFarmer credits real elapsed time to a starved frame by design
     (see the visibility-handler note in scene.js), so she kept walking
     during that gap and drifted past whatever had just come into reach —
     the same race §18's roaming-cow chase and step 15's keyboard test were
     both rewritten to close, here reached through the stick instead. */
  /* The check and the stop, atomically, inside one page.evaluate driven by
     the page's own requestAnimationFrame — see driveUntilReachable below for
     why a Node-side waitForFunction followed by a separate drive(0, 0) is
     not safe here. `want` is 'into' or 'out-of'; both directions of this
     wait share the same race, so they share the same fix. */
  /* A third fix, on top of the two above, and the one that finally makes
     this deterministic rather than merely likelier.

     Both earlier versions started by pushing the stick, then watched for
     the answer. That is a sampling problem the game will always win: she
     walks at wall-clock speed and `reachable()` can only be read once a
     frame, so the distance between two consecutive samples is whatever the
     frame took. Instrumented under four contending pages, the EMA sits
     around 328ms, which is 1.38 units a step against plot rows 1.16 apart
     — she can cross the whole field between two looks. Every failure
     captured showed her stopped at z = -14.7, which is ROAM.minZ: the far
     wall of the farm, having walked past all sixteen plots without a single
     sample landing near one.

     The stick is therefore only touched when it is actually needed. She
     spawns 0.76 units from plot 12 and REACH is 0.95, so for every test
     that walks her onto the field from her starting mark the honest answer
     to "drive until something is in reach" is that something already is —
     and the old helper would push off, overshoot, and fail on a machine
     slow enough. Checking before driving costs one frame and removes the
     race from those cases entirely.

     Where she really does have to move, the deadline now carries the
     diagnosis with it rather than just the disappointment. */
  async function driveUntilReach(page, x, z, want) {
    const already = await page.evaluate(
      (wantInto) => (window.Farm3DScene.reachable() !== null) === wantInto,
      want === 'into',
    );
    if (already) return;
    await drive(page, x, z);
    await page.evaluate((wantInto) => new Promise((resolve, reject) => {
      const deadline = performance.now() + 15_000;
      const tick = () => {
        const inReach = window.Farm3DScene.reachable() !== null;
        if (inReach === wantInto) {
          window.Farm3DScene.drive(0, 0);
          return resolve();
        }
        if (performance.now() > deadline) {
          window.Farm3DScene.drive(0, 0);
          const here = window.Farm3DScene.farmerAt();
          return reject(new Error(
            `${wantInto ? 'nothing came into reach' : 'never left reach'} — `
            + `stopped at (${here.x.toFixed(2)}, ${here.z.toFixed(2)}), `
            + `frame interval ${window.Farm3DScene.frameIntervalMs().toFixed(0)}ms`,
          ));
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), want === 'into');
  }

  const driveUntilReachable = (page, x, z) => driveUntilReach(page, x, z, 'into');
  const driveUntilOutOfReach = (page, x, z) => driveUntilReach(page, x, z, 'out-of');

  test('the stick moves her, and she stops where she is let go of', async ({ page }) => {
    await load(page, makeSave());
    await sceneReady(page);
    const start = await at(page);

    await drive(page, 0, -1);
    await page.waitForFunction(
      (from) => Math.hypot(window.Farm3DScene.farmerAt().x - from.x, window.Farm3DScene.farmerAt().z - from.z) > 0.5,
      start,
      { timeout: 10_000 },
    );
    await drive(page, 0, 0);

    /* Stopped means stopped: a step to come to a stand in, and then no coasting,
       and no trudging back to the gate, which is what she used to do the moment
       the queue ran dry. */
    const letGo = await at(page);
    await page.waitForFunction(() => window.Farm3DScene.onFoot().speed === 0, null, { timeout: 10_000 });
    const stopped = await at(page);
    expect(Math.hypot(stopped.x - letGo.x, stopped.z - letGo.z)).toBeLessThan(0.8);
    await page.waitForTimeout(700);
    const later = await at(page);
    expect(Math.hypot(later.x - stopped.x, later.z - stopped.z)).toBeLessThan(0.05);
  });

  test('she stays inside the yard however long you hold it', async ({ page }) => {
    await load(page, makeSave());
    await sceneReady(page);
    await toOldFarm(page);

    /* North first, then north-west, where this used to be one diagonal
       hold. The stable is why it cannot be any more, and the reason is
       worth keeping: she spawns level with the building's open east face,
       so holding north-west walks her straight in through it and wedges her
       in the interior corner at z -2.35 — her body radius off the inside of
       the north wall. That is correct behaviour and a poor way to ask this
       question. The farmhouse that stood on this spot was a closed box, so
       the same hold slid her around its north face and on to the corner;
       an open-fronted building is a room she can walk into, which is the
       whole point of it.

       So the first leg runs north until she is clear of the building, and
       only then does the second turn west. Waited on rather than slept
       through: at the three frames a second the software rasteriser
       manages, a fixed hold is a guess about how far she got.

       The claim is unchanged. Hold the stick and she stops at the edge of
       the flat ground rather than walking off into the hills. */
    await drive(page, 0, -1);
    await page.waitForFunction(() => window.Farm3DScene.farmerAt().z < -3.5,
      null, { timeout: 20_000 });
    await drive(page, -1, -1);
    await page.waitForTimeout(6000);
    await drive(page, 0, 0);

    /* The flat ground the farm sits on, which step 7 widened to take in the
       orchard and the dooryard and the scale pass widened again. Past it are
       hills with nothing on them, and she has no business up there.

       Read off ROAM rather than written out as -11.6 and -14.7: this test
       is about the wall existing, not about where this week's farm puts it,
       and the two numbers it used to carry went stale the moment the ground
       changed size. The hold is longer than it was for the same reason —
       the far corner is half as far again as it used to be. */
    const corner = await at(page);
    const roam = await page.evaluate(() => window.Farm3DScene.roam());
    expect(corner.x).toBeGreaterThanOrEqual(roam.minX - 0.01);
    expect(corner.z).toBeGreaterThanOrEqual(roam.minZ - 0.01);
    // And she really did go looking for the corner, rather than stopping early.
    expect(corner.x).toBeLessThan(-4);
    expect(corner.z).toBeLessThan(-4);
  });

  test('the farm she can walk is bigger than the field she works', async ({ page }) => {
    /* Three walks with 20 seconds' grace each is the whole default budget
       before the page has even loaded, and on a loaded machine it was used. */
    test.slow();
    await load(page, makeSave());
    await sceneReady(page);
    await toOldFarm(page);

    /* Step 7 put an orchard north and a dooryard south, and they are only
       rooms if she can get to them: before it the roam bounds stopped at the
       field's own fence, about 2.5 units either way.

       This waits for her to pass each mark rather than for her to settle
       against the far wall. Waiting for her to stop is the same assertion but
       it costs the walk back from the edge every time — as written that way
       first, it was the slowest test in the suite at 25s, and 21 tests behind
       it did not get to run before CI's ten-minute budget ran out. */
    const drivePast = async (x, z, mark, what) => {
      await drive(page, x, z);
      await page.waitForFunction(mark, null, { timeout: 20_000 }).catch(() => {
        throw new Error(`she never reached ${what}`);
      });
      await drive(page, 0, 0);
    };

    /* The marks moved out with the ground. They were -6, 5 and -5, which
       the enlarged farm clears in the first second or two — a test that
       still passes but has stopped asking anything. These are set past
       where the old bounds could have reached at all, so the farm shrinking
       back fails here rather than only in a screenshot. The last leg runs
       west along the dooryard, south of the stable, which is the one line
       west that no wall stands on — and still is, the stable having
       inherited the farmhouse's footprint along with its site. */
    await drivePast(0, -1, () => window.Farm3DScene.farmerAt().z < -9, 'the orchard');
    await drivePast(0, 1, () => window.Farm3DScene.farmerAt().z > 7, 'the dooryard');
    /* Set down on that line rather than walked onto it from wherever the
       last leg let go of her. That spot is never the same twice: she meets
       the pond on the way south and slides round it one side or the other,
       and on a slow machine she runs on past z 7 before the stick is
       released, as far as 9.8 measured, against or round a crate. West from
       there is the crate's neighbour, and steering her back onto the line
       first only traded that for the pond. The point straight north of her
       is inside its rim for most of where she stops, so she pressed on the
       bank short of a waypoint she could not reach. Under a full suite's
       load the page also draws a frame a second, and at full stick that is
       four units a step, so she wandered round the waypoint as well. The
       last flake this test carried was the route, never the farm.

       So she starts at (-3, 7.4), on a line measured clear from there west
       to x -10, and walks it. That is half a unit outside the
       old bounds, which stopped at about -2.5, and the line to -9 is still
       hers to walk. */
    // And once she stands: let go of, she runs on for half a metre, and did so from there as well, off that line and up to a crate.
    await page.waitForFunction(() => { const { x, z } = window.Farm3DScene.farmerAt(); const was = window.stoodAt; window.stoodAt = [x, z]; return !!was && Math.hypot(x - was[0], z - was[1]) < 1e-4; }, null, { polling: 250 });
    await page.evaluate(() => window.Farm3DScene.putFarmerAt(-3, 7.4));
    await drivePast(-1, 0, () => window.Farm3DScene.farmerAt().x < -9, 'the farmhouse');
  });

  test('taking the stick drops the round she was walking', async ({ page }) => {
    await load(page, banked({ plots: ripeAt(0) }));
    await sceneReady(page);

    await tapPlot(page.locator('#plotsGrid > *').first());
    expect(await pending(page)).toBe(1);

    /* A player who grabs the stick has changed their mind. Picking the old
       errand back up the moment they let go would feel haunted. */
    await drive(page, 1, 0);
    await expect.poll(() => pending(page)).toBe(0);
    await drive(page, 0, 0);
  });

  test('standing next to a plot offers what it needs, and space does it', async ({ page }) => {
    /* Every plot unlocked, so the first tile she reaches offers to be sown
       rather than bought — makeSave stops at eight, and plot 9 is the one
       straight ahead of where she starts. */
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);
    await driveUntilReachable(page, 0, -1);

    const target = await reach(page);
    expect(target.type).toBe('plot');
    expect(target.intent).toBe('plant');

    const prompt = page.locator('#actionPrompt');
    await expect(prompt).toBeVisible();
    await expect(prompt).toHaveText(/Plant .*Wheat/);
    // Named for a screen reader, since "Plant" alone never says which tile.
    await expect(prompt).toHaveAttribute('aria-label', new RegExp(`plot ${target.plot + 1}$`));

    await page.keyboard.press('Space');
    await expect.poll(async () => (await readSave(page)).plots[target.plot].crop).toBe('wheat');
  });

  test('the offer follows her, and goes away when nothing is in reach', async ({ page }) => {
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);
    await driveUntilReachable(page, 0, -1);
    await expect(page.locator('#actionPrompt')).toBeVisible();

    /* East, out of the field and across to the empty pen — not south, which
       is where she already starts: the yard ends a few centimetres behind
       her, so backing up does not put any distance between her and row 4. */
    await driveUntilOutOfReach(page, 1, 0);
    await expect(page.locator('#actionPrompt')).toBeHidden();
  });

  test('the offer keeps up with a change of seed', async ({ page }) => {
    await load(page, makeSave({ coins: 500, unlockedPlots: PLOT_COUNT }));
    await sceneReady(page);
    await driveUntilReachable(page, 0, -1);

    /* The intent is "plant" either way, so anything watching only the intent
       would leave this button offering a seed nobody had picked. */
    await expect(page.locator('#actionPrompt')).toHaveText(/Pick a seed/);
    await page.locator('.seed-btn').first().click();
    await expect(page.locator('#actionPrompt')).toHaveText(/Plant .*Wheat/);
  });

  test('the arrow keys drive her too, and releasing one stops her', async ({ page }) => {
    await load(page, makeSave());
    await sceneReady(page);
    const start = await at(page);

    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(
      (from) => Math.hypot(window.Farm3DScene.farmerAt().x - from.x, window.Farm3DScene.farmerAt().z - from.z) > 0.4,
      start,
      { timeout: 10_000 },
    );
    await page.keyboard.up('ArrowUp');

    // A key left stuck down would walk her into the fence and hold her there.
    // She takes a step or two to stop, as anybody does: and then she stands.
    const released = await at(page);
    await expect.poll(async () => { const a = await at(page); await page.waitForTimeout(200); const b = await at(page); return Math.hypot(b.x - a.x, b.z - a.z); }, { timeout: 10_000 }).toBeLessThan(0.005);
    const later = await at(page);
    expect(Math.hypot(later.x - released.x, later.z - released.z)).toBeLessThan(1.4);
  });
});

test.describe('the farmer is a real model', () => {
  const clip = (page) => page.evaluate(() => window.Farm3DScene.farmerClip());

  test('she arrives as a rigged model, idling on an authored clip', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);

    /* Her body is fetched rather than built, so this waits for it. Null here
       for good would mean the model never arrived and the farm is being
       worked by an invisible farmer — which stays playable on purpose, but is
       not what should happen when the models are being served. */
    await expect.poll(() => clip(page), { timeout: 15_000 }).toBe('idle');
  });

  test('walking to work plays the walk cycle, and she settles back to idle', async ({ page }) => {
    await load(page, makeSave({ selectedSeed: 'wheat' }));
    await page.waitForFunction(() => !!window.Farm3DScene);
    await expect.poll(() => clip(page), { timeout: 15_000 }).toBe('idle');

    /* It is a second's walk, and on a slow machine that is two pictures: written
       down in the page as each is drawn, and not looked in on now and then. */
    await page.evaluate(() => {
      window.clips = [];
      const tick = () => { const now = window.Farm3DScene.farmerClip(); if (now !== window.clips.at(-1)) window.clips.push(now); requestAnimationFrame(tick); };
      tick();
    });
    await tapPlot(page.locator('#plotsGrid > *').nth(7));

    // There, at it, and back to idle once there is no more to be done.
    await worked(page);
    await expect.poll(() => clip(page), { timeout: 15_000 }).toBe('idle');
    expect(await page.evaluate(() => window.clips)).toEqual(['idle', 'walk', 'pick-up', 'idle']);
  });
});

test.describe('animation cost', () => {
  test('nothing that loops forever animates a property that repaints', async ({ page }) => {
    await load(page, makeSave());

    // A full field of ripe crops means a dozen-plus of these run at once, so
    // an expensive property here is what turns a long session into a stutter.
    const offenders = await page.evaluate(async () => {
      const css = await fetch('styles.css').then((r) => r.text());
      const composited = new Set(['transform', 'opacity']);
      const found = [];
      const blocks = css.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g);
      const declarations = css.match(/animation:[^;]*;/g) || [];
      for (const [, name, body] of blocks) {
        const loopsForever = declarations.some(
          (d) => new RegExp(`\\b${name}\\b`).test(d) && d.includes('infinite'),
        );
        if (!loopsForever) continue;
        const props = [...new Set([...body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]))];
        const expensive = props.filter((p) => !composited.has(p));
        if (expensive.length) found.push(`${name} animates ${expensive.join(', ')}`);
      }
      return found;
    });

    expect(offenders).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Progress durability                                                 */
/* ------------------------------------------------------------------ */

test.describe('progress is never lost', () => {
  test('coins and stock survive a reload', async ({ page }) => {
    await load(page, makeSave({
      coins: 500,
      unlockedAchievements: ACHIEVEMENT_IDS,
      plots: [
        { crop: 'wheat', plantedAt: secondsAgo(40) },
        ...Array.from({ length: PLOT_COUNT - 1 }, () => ({ crop: null, plantedAt: null })),
      ],
    }));

    await tapPlot(page.locator('#plotsGrid > *').first());          // +3 wheat
    await worked(page); // the plot is only free to plant once she has picked it
    await page.locator('.seed-btn').first().click();
    await tapPlot(page.locator('#plotsGrid .plot.empty').first());  // -5 coins
    await expect.poll(() => coins(page)).toBe(495);

    await page.reload();
    await page.waitForSelector('#plotsGrid .plot');

    expect(await coins(page)).toBe(495);
    expect((await inventory(page)).wheat).toBe(3);
    // The planted crop is still growing after the reload, not reset.
    await expect(page.locator('#plotsGrid > *').first().locator('.crop-sprite')).toHaveCount(1);
  });

  test('progress is committed as soon as the page is backgrounded', async ({ page }) => {
    await load(page, makeSave({ coins: 500, unlockedAchievements: ACHIEVEMENT_IDS }));

    await page.evaluate(() => {
      // Bank coins without going through an action that saves, then background
      // the page — the handler must flush it.
      state.coins = 4242;
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(await coins(page)).toBe(4242);
  });

  test('a backgrounded page stops writing over a newer save', async ({ page }) => {
    await load(page, makeSave({ coins: 500, unlockedAchievements: ACHIEVEMENT_IDS }));

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // Stand in for a second tab, or the installed app, saving newer progress.
    await page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k));
      s.coins = 9999;
      s.lastSeenAt = Date.now() + 5000;
      localStorage.setItem(k, JSON.stringify(s));
    }, SAVE_KEY);

    // Several ticks pass while hidden; none of them may clobber that.
    await page.waitForTimeout(2500);
    expect(await coins(page)).toBe(9999);
  });

  test('returning to the page picks up the newer save', async ({ page }) => {
    await load(page, makeSave({ coins: 500, unlockedAchievements: ACHIEVEMENT_IDS }));

    await page.evaluate((k) => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      const s = JSON.parse(localStorage.getItem(k));
      s.coins = 8888;
      s.lastSeenAt = Date.now() + 5000;
      localStorage.setItem(k, JSON.stringify(s));
    }, SAVE_KEY);

    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await expect(page.locator('#coinsLabel')).toContainText('8888');
    await expect.poll(() => coins(page)).toBe(8888);
  });

  test('an unreadable save is kept as a backup rather than thrown away', async ({ page }) => {
    await load(page, 'not valid json at all {{{');

    const backup = await page.evaluate(
      (k) => localStorage.getItem(`${k}_backup`), SAVE_KEY,
    );
    expect(backup).toBe('not valid json at all {{{');
    // The player still gets a working farm.
    await expect(page.locator('#plotsGrid .plot')).toHaveCount(PLOT_COUNT);
  });
});

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

test.describe('footer', () => {
  test('credits the author and points at the other playable games', async ({ page }) => {
    await load(page, makeSave());

    const footer = page.locator('.site-footer');
    await expect(footer).toContainText('made by Giorgi Jvarsheishvili');
    await expect(footer).toContainText('Other games by Giorgi Jvarsheishvili');

    const links = footer.getByRole('link');
    await expect(links).toHaveCount(3);

    // Each must be the hosted game, not the source repository: a github.com
    // link drops the player on a code page rather than into the game. The 2D
    // original leads, since this fork is the reason a player is here at all.
    const hrefs = await links.evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs).toEqual([
      'https://giorgijv.github.io/farm-game/',
      'https://giorgijv.github.io/juice-sort/',
      'https://giorgijv.github.io/soviet-racer-giorgi/',
    ]);
    hrefs.forEach((href) => expect(href).not.toContain('github.com'));
  });
});

test.describe('seasons and weather', () => {
  const banked = (o = {}) => makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS], ...o });
  const sceneReady = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.foliageReady());
  };
  /* Jumps the calendar without going through updateHurricane — plain state,
     read back by season() and rainActive() alike. Every day used here stays
     below 57, the day a hurricane against a fresh save first comes due (see
     the 'hurricanes' describe block above): past that, the game's own tick
     resolves the storm on its next real interval and proximity drops back
     to zero out from under the assertion, which is a fact about hurricanes
     rather than a bug in either system. */
  const setDay = (page, day) => page.evaluate((d) => { state.day = d; }, day);

  test('the calendar turns the season, and the season turns the orchard', async ({ page }) => {
    /* Five seasons checked in one test, each waiting on a frame of its own,
       behind a scene that now dresses sixty-odd props and scatters the
       foliage only once they have landed — so the fixed setup cost before
       the first assertion went up. It fits in 30s on a quiet machine and
       overran it on four contending workers; the work is legitimate, so the
       budget is what gives rather than the test. */
    test.slow();
    await load(page, banked());
    await sceneReady(page);
    await page.waitForFunction(() => window.Farm3DScene.orchardReady());

    // One day into each of the four weeks a fresh save's day 1 already
    // sits in the first of — spring, summer, autumn, winter — plus day 29,
    // the first day of the cycle's second lap, to check it wraps rather
    // than counting stormward forever.
    const cases = [
      [1, 'spring'], [8, 'summer'], [15, 'autumn'], [22, 'winter'], [29, 'spring'],
    ];
    for (const [day, season] of cases) {
      await setDay(page, day);
      // The calendar itself turns the instant state.day does — no polling
      // needed for a plain read of script.js's own state.
      expect(await page.evaluate(() => window.Farm3DBridge.currentSeason())).toBe(season);
      /* The orchard only catches up once syncSeason has run a frame since —
         polled, not read once, so a slow tick under load is a wait rather
         than a flake. This is also the honest reason season() above is
         read on the far side of it: were it read first, it would report
         the same live, un-lagged calendar currentSeason() already checked,
         proving nothing about whether the 3D yard had caught up yet. */
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.orchardAutumn())).toBe(season === 'autumn');
      expect(await page.evaluate(() => window.Farm3DScene.season())).toBe(season);
    }
  });

  test('winter undresses the grass, not the trees', async ({ page }) => {
    await load(page, banked());
    await sceneReady(page);

    await setDay(page, 1); // spring
    expect(await page.evaluate(() => window.Farm3DBridge.currentSeason())).toBe('spring');
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.grassShowing())).toBe(true);

    await setDay(page, 22); // winter
    expect(await page.evaluate(() => window.Farm3DBridge.currentSeason())).toBe('winter');
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.grassShowing())).toBe(false);
    // The hillside fringe scattered in step 8 has no snow variant either
    // (checked against the Kenney mirror, not assumed — see
    // docs/ART_BIBLE.md) and is deliberately out of scope for this step,
    // so foliageCounts — unaffected by the visibility toggle above — should
    // still report the trees it always did.
    const counts = await page.evaluate(() => window.Farm3DScene.foliageCounts());
    expect(counts['nature/tree_default']).toBeGreaterThan(0);
    expect(counts['nature/tree_pineDefaultA']).toBeGreaterThan(0);

    await setDay(page, 29); // back to spring
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.grassShowing())).toBe(true);
  });

  test('rain builds in across the hurricane forecast, and only then', async ({ page }) => {
    await load(page, banked());
    await sceneReady(page);

    await setDay(page, 8); // well outside the 3-day warning window
    expect(await page.evaluate(() => window.Farm3DBridge.stormProximity())).toBe(0);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.rainVisible())).toBe(false);

    await setDay(page, 13); // two days out
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.rainVisible())).toBe(true);
    const early = await page.evaluate(() => window.Farm3DScene.rainActive());
    expect(early).toBeGreaterThan(0);

    await setDay(page, 14); // one day out — closer, so more of it falling
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.rainActive())).toBeGreaterThan(early);

    /* And it is actually falling, not a field of frozen streaks: the same
       "moving, not painted" question the pond's own test asks of its water.
       Drop 0 is guaranteed to be among the active ones whenever any are —
       syncWeather always fills the active count from the front of the
       seeded array — so its y is a fair sample of the whole field. */
    const before = await page.evaluate(() => window.Farm3DScene.rainDropY(0));
    await page.waitForFunction(
      (y) => window.Farm3DScene.rainDropY(0) !== y,
      before,
      { timeout: 5_000 },
    );
  });

  test('the day label carries the season, and a storm warning when one is due', async ({ page }) => {
    await load(page, banked());
    await page.waitForFunction(() => !!window.Farm3DScene);

    await setDay(page, 15); // autumn, no storm due
    await expect.poll(() => page.locator('#dayLabel').textContent()).toContain('🍂');
    expect(await page.locator('#dayLabel').textContent()).not.toContain('🌪️');

    await setDay(page, 28); // the day before the second storm
    await expect.poll(() => page.locator('#dayLabel').textContent()).toContain('🌪️');
  });
});

test.describe('what the scene costs to draw', () => {
  /* Step 14's instrument, and the part of it a test can hold to. Frame
     *times* are a property of the machine as much as of the scene — this
     box has no GPU at all, so every run here is the software rasteriser —
     but what the scene asks the driver for is its own doing and means the
     same thing everywhere. That is what these assert.

     The ceilings are set from measurement, not taste. Re-measured after the
     scale pass grew the ground, the terrain mesh and the foliage counts,
     three states of the worst case the game can reach:

       software path, which is the one CI runs     174 calls,  48,426 tris
       full density (PEN_CAP 6, FOLIAGE_SCALE 1,
         RAIN_COUNT 500), post-processing off      223 calls,  57,530 tris
       the same, with bloom and SSAO on            479 calls, 121,381 tris

     The first two were 168/44,992 and 216/79,116 before the enlargement; the
     ceilings cleared them both with room to spare, so they were left where
     they were.

     Re-measured again when the stable went up, because a second built
     building is exactly the kind of change these numbers exist to notice,
     and this time the ceiling had to move. The worst case on the software
     path is 258 calls now against the 240-odd it was, and the story of that
     is worth keeping:

       the stable as first built, one mesh per slab       285 calls  (failed)
       the same building, merged to one mesh per
         material per hideable group                      258 calls

     The first figure is what this ceiling caught, and catching it was the
     whole point — forty-seven draw calls for one building is not a budget
     problem, it is a building problem, and raising the number to fit it
     would have been arguing with the instrument. Merged, the stable costs
     fourteen: two per wall, three for the roof, three for the fabric, two
     for the bedding. See batch() in stable.js.

     What is left is honest growth: the farm has two buildings that the game
     draws itself where it used to have one, and 258 is what that costs. The
     ceiling goes to 300, which is the same proportional headroom over the
     measurement that 260 had over 223 — not a round number chosen to make
     today pass. If it ever needs to come down again the barn is the place
     to look: it is still a mesh per slab, about thirty-two of them, and the
     same merge would take most of that back. What they do not cover, and never did, is the third
     row: SSAO gets its occlusion by rendering the scene a second time, so
     any tier with it switched on costs about twice the scene by
     construction. The earlier note here read as though 260/100,000 covered
     "real hardware" generally, and it does not — it covers the density
     dimension, which is the one a regression would come from. The
     post-processing dimension has its own governor in the frame budget,
     which steps the tier down when frames get slow, and there is no way to
     reach the FULL tier from CI anyway: this box has no GPU, so the tier is
     chosen as PLAIN before a frame is drawn. (The FULL figure above was
     taken by forcing both switches locally, not from a run that ships.)

     What the ceilings do still catch is the kind of regression worth
     catching — un-instancing the foliage or the sixty-odd hand-placed props
     would blow through the call ceiling immediately, and putting back the
     always-drawn crop instances step 14 removed would put ~30,000 triangles
     back. */
  const CALL_CEILING = 300;
  const TRIANGLE_CEILING = 100_000;

  const ago = (s) => secondsAgo(s);
  const fullPlots = () => Array.from({ length: PLOT_COUNT }, (_, i) => ({
    crop: ['wheat', 'corn', 'carrot', 'pumpkin'][i % 4], plantedAt: ago(4),
  }));
  const fullPen = {
    cows: [1, 2, 3, 4, 5, 6].map((id) => ({ id, state: 'producing', feedAt: ago(2) })),
    chickens: [7, 8, 9, 10, 11, 12].map((id) => ({ id, state: 'producing', feedAt: ago(2) })),
    sheep: [13, 14, 15, 16, 17, 18].map((id) => ({ id, state: 'producing', feedAt: ago(2) })),
  };
  const drawn = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.foliageReady());
    await page.evaluate(() => window.Farm3DScene.cropModelsReady());
    // A frame has to have been drawn since the models landed for the count
    // to describe the scene as it now stands rather than as it loaded.
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls))
      .toBeGreaterThan(0);
    return page.evaluate(() => window.Farm3DScene.drawCost());
  };

  test('the worst case the game can reach stays inside its draw budget', async ({ page }) => {
    // Everything at once: every plot grown, every pen row full, and a
    // hurricane one day out so the rain is at its densest.
    await load(page, makeSave({
      unlockedPlots: PLOT_COUNT, plots: fullPlots(), ...fullPen,
      nextAnimalId: 40, day: 14, hurricaneWarned: true, subsidiesPaid: 13,
      unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));
    const cost = await drawn(page);
    expect(cost.calls).toBeLessThanOrEqual(CALL_CEILING);
    expect(cost.triangles).toBeLessThanOrEqual(TRIANGLE_CEILING);
  });

  /* A test to a season, because forty views of the farm is as many as one
     can draw on a slow machine in the time it is given. */
  for (const [season, day] of [['spring', 2], ['summer', 10], ['autumn', 17]]) {
    test(`nor does it cost more in ${season}, wherever she looks`, async ({ page }) => {
      /* The test above is about day 56, because that is when the rain is at its
         densest. It is also winter, when the grass is under the snow: and for as
         long as this suite had asked, nobody had noticed that for the other
         three quarters of the year the same farm drew 126,000 triangles, 44,000
         of them grass, nearly all of it behind the camera or a dozen pixels
         high. */
      await load(page, makeSave({ unlockedPlots: PLOT_COUNT, plots: fullPlots(), ...fullPen, nextAnimalId: 40, day, unlockedAchievements: [...ACHIEVEMENT_IDS] }));
      await drawn(page);
      await toOldFarm(page); // the country: number 7 has a test of its own
      const worst = await page.evaluate(() => {
        const s = window.Farm3DScene;
        const most = { calls: 0, triangles: 0 };
        for (const [x, z] of [[0, 6], [5, 0], [-6, 3], [-12, 8], [12, -6]]) {
          for (let k = 0; k < 8; k += 1) {
            const [u, v] = [Math.sin((k * Math.PI) / 4), Math.cos((k * Math.PI) / 4)];
            const g = s.groundAt(x, z);
            const c = s.drawCostFrom([x - u * 8.5, g + 3.8, z - v * 8.5], [x + u * 3, g + 1.1, z + v * 3]);
            most.calls = Math.max(most.calls, c.calls);
            most.triangles = Math.max(most.triangles, c.triangles);
          }
        }
        return most;
      });
      /* Measured at 158 and 86,600, and that is one view of the forty, with
         somebody in it who happens to walk by: 1,045 of them are theirs. */
      expect(worst.calls, season).toBeLessThanOrEqual(CALL_CEILING + 15);
      expect(worst.triangles, season).toBeLessThanOrEqual(90_000);
      // And the grass is there, near and far.
      const g = await page.evaluate(() => window.Farm3DScene.grass());
      expect(g.near).toBeGreaterThan(5);
      expect(g.far).toBeGreaterThan(g.near);
      expect(g.near + g.far).toBeLessThanOrEqual(g.all);
    });
  }

  test('an empty field does not pay for crops it is not growing', async ({ page }) => {
    /* The bug step 14 went looking for and found. Crop stages hide by
       scaling an instance to nothing, which leaves it in the draw — so all
       eight stage models were submitting all sixteen instances every frame
       whether or not a seed was in the ground, and planting the entire
       field cost measurably nothing on top. A cost that does not move when
       the thing being drawn changes is a cost being paid for nothing.

       Both halves are measured in the same run, on whatever path this
       machine gives them, so the comparison holds without either number
       having to be pinned. Same day, so the same season is drawing the
       same grass in both. */
    await load(page, makeSave({ unlockedPlots: PLOT_COUNT, day: 10 }));
    const empty = await drawn(page);

    await load(page, makeSave({ unlockedPlots: PLOT_COUNT, day: 10, plots: fullPlots() }));
    const planted = await drawn(page);

    expect(planted.triangles).toBeGreaterThan(empty.triangles);
  });

  test('one pumpkin costs one pumpkin, whichever plot it is on', async ({ page }) => {
    /* Each plot's crop used to keep the plot's own number in the mesh it was
       drawn from, and the mesh was drawn up to the highest number in use: a
       pumpkin on the last plot was sixteen pumpkins, fifteen of them scaled
       to nothing. In a mixed field that was nearly every crop, several times
       over while they were changing from one stage to the next, and it was the
       one thing that took this farm over its ceiling. */
    const cost = async (i) => {
      const plots = Array.from({ length: PLOT_COUNT }, () => ({ crop: null, plantedAt: null }));
      plots[i] = { crop: 'pumpkin', plantedAt: ago(130) }; // it takes 120
      await load(page, makeSave({ unlockedPlots: PLOT_COUNT, day: 10, plots }));
      await drawn(page);
      await expect.poll(() => page.evaluate((k) => window.Farm3DScene.cropStageAt(k), i)).toBe('pumpkin-ripe');
      // From the one place, whatever her own camera is up to.
      return page.evaluate(() => {
        const s = window.Farm3DScene;
        const [[a, b], [c, d]] = [s.yardPoint(0, -10), s.yardPoint(0, 0)];
        return s.cropCostFrom([a, 8, b], [c, 0, d]);
      });
    };
    const [first, last] = [await cost(0), await cost(PLOT_COUNT - 1)];
    expect(first).toBeGreaterThan(100);
    expect(last).toBe(first);
  });

  test('a crop is drawn, wherever the middle of the field is', async ({ page }) => {
    /* three.js decides whether a crop is in the picture by where the crops
       were in the first picture it drew. That was nowhere, usually, in the
       middle of the field; and one she stood right over, with the middle
       behind her, was not drawn. */
    await load(page, makeSave({ unlockedPlots: PLOT_COUNT }));
    await drawn(page);
    for (const i of [0, 3, 12, 15]) {
      const [none, one] = await page.evaluate(async (k) => {
        const [s, plots] = [window.Farm3DScene, window.Farm3DBridge.getState().plots];
        const p = s.plotAt(k);
        const l = Math.hypot(p.x, p.z);
        const [u, v] = [p.x / l, p.z / l];
        const at = (k2, y) => { const [x, z] = s.yardPoint(p.x + u * k2, p.z + v * k2); return [x, y, z]; };
        const cost = async (crop) => {
          for (const q of plots) Object.assign(q, { crop: null, plantedAt: null });
          if (crop) Object.assign(plots[k], { crop, plantedAt: Date.now() / 1000 - 110 });
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          return s.cropCostFrom(at(-0.3, 1.9), at(0.25, 0));
        };
        return [await cost(null), await cost('pumpkin')];
      }, i);
      expect(none, `plot ${i} with nothing in it`).toBe(0);
      expect(one, `plot ${i}`).toBeGreaterThan(30);
    }
  });

  test('a farm nobody is looking at is not drawn at all', async ({ page }) => {
    /* Not a micro-optimisation — it is the difference between a phone
       spending its battery on a 3D scene behind the Market tab and not.
       frame() already skipped the draw; what step 14 added is the ability
       to ask whether it really does. */
    await load(page, makeSave({ unlockedPlots: PLOT_COUNT, plots: fullPlots() }));
    expect((await drawn(page)).calls).toBeGreaterThan(0);

    // By data-tab rather than by name: on the Market tab "Farm" also matches
    // the farmer difficulty button and "Start a New Farm".
    await page.locator('button[data-tab="market"]').click();
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls)).toBe(0);

    // And picks it straight back up, rather than needing a nudge.
    await page.locator('button[data-tab="farm"]').click();
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls))
      .toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */
/* How big everything is, and what she cannot walk through              */
/* ------------------------------------------------------------------ */

/* The farm was rebuilt to a believable scale — the ground about two and a
   half times the area it was, the buildings roughly two and a half times
   the height — and the same pass gave the props that deserve it a footprint
   she collides with. Both halves are the kind of thing that reads fine in a
   screenshot on the day and silently rots afterwards, when somebody nudges
   a number, so they are held here as numbers rather than left to the eye.

   Everything below waits on solidsReady() rather than a delay: the
   footprints are measured off the models as they land, so before the props
   have arrived "is anything in the way" answers no for the wrong reason. */
test.describe('the size of the place', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
  };
  const solids = (page) => page.evaluate(() => window.Farm3DScene.solids());

  test('the buildings are buildings, not models of buildings', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    // She loads separately from the props, so her own height is its own wait.
    const her = await page.waitForFunction(() => window.Farm3DScene.farmerHeight())
      .then((h) => h.jsonValue());
    expect(her).toBeGreaterThan(1.2);

    const boxes = [...(await solids(page)).boxes, ...await page.evaluate(() => window.Farm3DScene.yardWalls())];
    const named = (part) => boxes.find((b) => b.id.includes(part));

    /* The complaint this pass answers, as a number: at 2.3 units the
       farmhouse that used to stand on the west side was 1.6 times the
       farmer, so she read as a giant beside her own front door. A person
       against a building is nearer a third of its height, and the barn is
       taller than whatever it shares the farm with.

       Both buildings are measured by id rather than by `named`, and that is
       not fussiness: a search for part of a name once found a building of
       that kind forty metres away, measured it, and passed. */
    const height = (b) => b.maxY - b.minY;
    const tallest = (id) => boxes.filter((b) => b.id === id)
      .reduce((a, b) => (a && height(a) >= height(b) ? a : b), null);
    const long = tallest('longhouse');
    const garage = tallest('garage');
    expect(long, 'the long house is placed').toBeTruthy();
    expect(garage, 'the garage is placed').toBeTruthy();

    /* A byre is lower than that: she can touch the eaves of it, and could
       not touch the ridge. */
    expect(height(long) / her).toBeGreaterThan(1.4);
    expect(await page.evaluate(() => window.Farm3DScene.longHouse().height) / her).toBeGreaterThan(2.1);
    expect(height(garage)).toBeGreaterThan(height(long));

    /* And the stall, which had the opposite problem: at its authored 1.24
       it was shorter than she is, so the awning she stands under sat below
       her head. */
    expect(height(named('stall'))).toBeGreaterThan(her * 1.4);
  });

  test('her car is in the way where it stands, and not where it stood', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await toOldFarm(page);
    await page.evaluate(() => window.Farm3DScene.putFarmerAt(0, 6.5));
    const home = await page.evaluate(() => window.Farm3DScene.car());
    const blocked = (x, z) => page.evaluate(([a, b]) => window.Farm3DScene.blocked(a, b), [x, z]);
    expect(await blocked(home.x, home.z)).toBe(true);

    // Out in the yard, at an angle, with nothing else near it.
    const car = await page.evaluate(() => (window.Farm3DScene.putCarAt(-5, 1, 0.7) ? window.Farm3DScene.car() : null));
    expect(car).not.toBeNull();
    expect(await blocked(home.x, home.z), 'nothing where it was').toBe(false);
    expect(await blocked(car.x, car.z)).toBe(true);

    /* Walked at from all round, she stops at its sides: not short of them, and
       never inside. */
    const r = await page.evaluate((c) => {
      const s = window.Farm3DScene;
      const out = [];
      for (let k = 0; k < 8; k += 1) {
        const a = (k * Math.PI) / 4;
        const [ux, uz] = [Math.sin(a), Math.cos(a)];
        let at = { x: c.x + ux * 2.6, z: c.z + uz * 2.6 };
        if (s.blocked(at.x, at.z)) continue;
        let least = Infinity;
        for (let t = 0; t < 40; t += 1) {
          const far = Math.hypot(c.x - at.x, c.z - at.z) || 1;
          at = s.stepOnFoot(at.x, at.z, at.x + ((c.x - at.x) / far) * 0.1, at.z + ((c.z - at.z) / far) * 0.1);
          const [dx, dz] = [at.x - c.x, at.z - c.z];
          const across = Math.abs(dx * Math.cos(c.heading) - dz * Math.sin(c.heading)) - 0.75;
          const along = Math.abs(dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) - 1.28;
          least = Math.min(least, across > 0 && along > 0 ? Math.hypot(across, along) : Math.max(across, along));
        }
        out.push(least);
      }
      return out;
    }, car);
    expect(r.length).toBe(8);
    for (const least of r) {
      expect(least).toBeGreaterThan(0.2);
      expect(least).toBeLessThan(0.4);
    }
  });

  test('sent to a plot with the car in between, she goes round it', async ({ page }) => {
    await load(page, makeSave({ selectedSeed: 'wheat', coins: 500 }));
    await ready(page);
    // Broadside on, in the middle of the open ground between her and the beds.
    const set = await page.evaluate(() => {
      const s = window.Farm3DScene;
      return s.putCarAt(...s.nino7At(-4.3, -11.2), s.nino7().lot.yaw) && s.putHerAt(...s.nino7At(1.2, -9.4));
    });
    expect(set).toBe(true);
    await tapPlot(page.locator('#plotsGrid > *').nth(3));
    await expect.poll(async () => (await readSave(page)).plots[3].crop, { timeout: 20_000 }).toBe('wheat');
    /* On her own feet: whoever is stuck for long enough has the job done for
       them from where they stand. */
    expect(await page.evaluate(() => {
      const [at, plot] = [window.Farm3DScene.yardAt(), window.Farm3DScene.plotAt(3)];
      return Math.hypot(at.x - plot.x, at.z - plot.z);
    })).toBeLessThan(1);
  });

  test('the orchard is grown trees, and she can stand under them', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    const her = await page.waitForFunction(() => window.Farm3DScene.farmerHeight())
      .then((h) => h.jsonValue());
    /* The orchard, which since the scatter's trees became solid is no longer
       the same thing as "every post". The hillside and roadside belts are
       posts too now, they are 3.4 units and up rather than the orchard's
       4.2, and they are middle distance — a tree seen across two fields has
       no business being held to the scale of one she walks under.

       Told apart by where they stand rather than by a flag: `onHillside`
       requires ground that has begun to rise and ROAM stops her inside the
       flat, so the trees on the farm are exactly the orchard. */
    const roam = await page.evaluate(() => window.Farm3DScene.roam());
    const all = (await solids(page)).posts;
    const posts = all.filter((t) => t.x > roam.minX && t.x < roam.maxX
      && t.z > roam.minZ && t.z < roam.maxZ);
    expect(posts.length, 'the orchard is planted').toBeGreaterThanOrEqual(8);
    expect(all.length, 'and it is not the only wood on the map')
      .toBeGreaterThan(posts.length);

    for (const t of posts) {
      /* Asked as a height and as a ratio, because on their own each one can
         be satisfied by the wrong thing: a tall ratio by shrinking the
         farmer, a tall tree by a scale nobody sized against a person.

         The ratio used to be 2.7 and it was calibrated against a farmer who
         was 1.45 units tall — a short one, chosen back when a third of her
         height was head and anything realistic loomed over the plots. She is
         1.6 now and properly proportioned, so the same 4.2-unit orchard tree
         comes out at 2.6 times her rather than 2.9. Nothing about the
         orchard changed; the yardstick did, and it moved toward the truth —
         a four-metre tree over a person really is about two and a half
         times their height. So the ratio is restated against the figure that
         is actually standing there, and the absolute height is asserted
         alongside it so the pair cannot both be met by a mistake. */
      expect(t.height, `${t.id} at (${t.x}, ${t.z})`).toBeGreaterThan(3.5);
      expect(t.height / her, `${t.id} at (${t.x}, ${t.z})`).toBeGreaterThan(2.4);
      /* The trunk stops her and the canopy does not — the whole reason a
         tree is a post here and not a box. A collider anywhere near the
         canopy's own width would turn the orchard into a maze. */
      expect(t.r, `${t.id} trunk`).toBeLessThan(0.7);
      expect(t.r, `${t.id} trunk`).toBeGreaterThan(0.2);
    }
  });

  test('the ground she can walk on is the whole farm', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    const roam = await page.evaluate(() => window.Farm3DScene.roam());
    /* It was 14.6 by 15.6 before the enlargement. This is the floor the
       rescaled buildings need to fit in at all, not a target — the point of
       asserting it is that nobody shrinks the ground back without noticing
       that the farmhouse no longer has room to be farmhouse-sized. */
    expect(roam.maxX - roam.minX).toBeGreaterThan(22);
    expect(roam.maxZ - roam.minZ).toBeGreaterThan(22);
  });

  test('nothing is standing in the pond, or off the edge of the farm', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    const bad = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const roam = s.roam();
      const market = s.market();
      const drowned = [];
      const adrift = [];
      for (const p of s.props()) {
        if (s.inPond(p.x, p.z)) drowned.push(`${p.id} at (${p.x}, ${p.z})`);
        /* A margin either way, because a building is placed by its middle
           and is meant to sit with its back against the farm's edge — it is
           the ones out in the hills that this is looking for. */
        const onFarm = p.x >= roam.minX - 4 && p.x <= roam.maxX + 4
          && p.z >= roam.minZ - 4 && p.z <= roam.maxZ + 4;
        /* ...or at one of the places out in the hills, which are deliberately
           out there — they are what the roads go to. Each is checked against
           its own radius rather than waved through by a bigger farm margin,
           so this still catches a farm prop that has wandered off; "adrift"
           means "in none of the places", not "far from the middle".

           Three of them now rather than one. The list grew when the two
           properties got lanes of their own, and growing the list is the
           right repair here — the invariant is "everything is somewhere",
           and the fix for a new somewhere is to name it, not to widen the
           margin until the hills count as the farm. */
        const sites = s.dreamSites();
        const places = [
          { x: market.x, z: market.z, radius: market.radius },
          s.city(),
          sites.house,
          sites.villa,
        ];
        /* And Farm City, which outgrew the circle round its square: it is
           the levelled rectangle now, and a house on High Street is in
           town however far it stands from the square. */
        const town = s.town();
        const inTown = p.x >= town.minX && p.x <= town.maxX
          && p.z >= town.minZ && p.z <= town.maxZ;
        const somewhere = inTown || places.some(
          (q) => Math.hypot(p.x - q.x, p.z - q.z) <= q.radius,
        );
        if (!onFarm && !somewhere) adrift.push(`${p.id} at (${p.x}, ${p.z})`);
      }
      return { drowned, adrift };
    });

    // The pond grew from 2.7 units across to 4.3 and swallowed six props
    // where they stood; they were moved to the new bank, and this is what
    // says so rather than a screenshot taken on the day.
    expect(bad.drowned).toEqual([]);
    expect(bad.adrift).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Scenery you cannot walk or drive through                             */
/* ------------------------------------------------------------------ */

/* The farm draws a hundred and fifteen trees and used to stop you at ten.

   The ten were the orchard, hand-placed with `blocks: 'trunk'` on each. The
   rest — the hillside fringe, both roadside belts, the market's and the
   city's, the villa avenue — were drawn and never registered, so you walked
   and drove straight through them. Standing props were in the same state: a
   signpost a head taller than the farmer, every barrel and crate in the
   dooryard.

   What these hold is the rule rather than the instances, because the
   instances move: anything the game draws at knee height or above is
   something the world stops you at, and anything it draws below that is
   not. A test that listed positions would have to be rewritten every time
   a prop shifts a unit; these ask the scene what it drew and what it made
   solid, and compare the two. */
test.describe('the scenery is solid', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await page.evaluate(() => window.Farm3DScene.foliageReady());
    await toOldFarm(page);
  };

  test('every tree the scatter plants carries a collider', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    const { drawn, solid } = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const counts = s.foliageCounts();
      const posts = s.solids().posts;
      const isTree = (id) => id.includes('tree_');
      /* foliageCounts is keyed by model id, and two scatters share each
         tree model — the hillside's and the roadside's — so the later one
         overwrites the earlier. It is a floor on what was drawn, not a
         total, which is all this needs: the colliders must at least cover
         it, and the hand-placed trees are on the same list besides. */
      const drawn = Object.entries(counts)
        .filter(([id]) => isTree(id))
        .reduce((n, [, c]) => n + c, 0);
      return { drawn, solid: posts.filter((p) => isTree(p.id)).length };
    });

    expect(drawn, 'the scatter planted trees at all').toBeGreaterThan(0);
    /* Strictly greater, not equal: the hand-placed trees are posts too, and
       foliageCounts under-reports for the reason above. The failure this
       catches is the one that was real — a whole scatter contributing no
       colliders at all, which put `solid` at ten against a drawn count in
       the dozens. */
    expect(solid).toBeGreaterThan(drawn);
  });

  test('no tree stands close enough to a road to end a drive', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* The setback that makes solid trees survivable. A trunk the car cannot
       pass is fine in open country and fatal on a lane, and the margin has
       to hold for the scattered trees and the hand-placed ones alike — it
       was the hand-placed ones that failed it, one villa pine standing 1.27
       from the middle of its own carriageway. */
    const tooClose = await page.evaluate(() => {
      const s = window.Farm3DScene;
      // Half the carriageway, the car's radius, and the trunk's own.
      const need = 2.2 + 1.1;
      return s.solids().posts
        .map((p) => ({ p, d: s.onAnyRoad(p.x, p.z).distance }))
        .filter((o) => o.d < need + o.p.r)
        .map((o) => `${o.p.id} at (${o.p.x.toFixed(1)}, ${o.p.z.toFixed(1)}) is ${o.d.toFixed(2)} from a road`);
    });
    expect(tooClose).toEqual([]);
  });

  test('a knee-high prop stops her and ankle-high clutter does not',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      /* The line, asserted as a line rather than as a list. Every solid the
         scene reports must be something worth stopping at, and the things
         deliberately left passable must still be passable — walking through
         a barrel is a bug, and an invisible kerb at every tuft of grass is
         a worse one. */
      const { solidIds, passableIds } = await page.evaluate(() => {
        const s = window.Farm3DScene;
        const { boxes, posts } = s.solids();
        const solid = new Set([...boxes.map((b) => b.id), ...posts.map((p) => p.id)]);
        const all = new Set(s.props().map((p) => p.id));
        return {
          solidIds: [...solid].sort(),
          passableIds: [...all].filter((id) => !solid.has(id)).sort(),
        };
      });

      // Measured heights against a 1.6-unit farmer; see the note in scene.js.
      for (const id of ['signpost', 'barrel', 'crate', 'chest', 'stall', 'house', 'nature/tree_default', 'nature/tree_pineDefaultA',
        'nature/tree_detailed']) {
        expect(solidIds, `${id} should stop her`).toContain(id);
      }
      for (const id of ['nature/grass_large', 'nature/plant_bush', 'nature/flower_redA',
        'stump', 'log']) {
        expect(passableIds, `${id} should not be an invisible kerb`).toContain(id);
      }
      // A stone is one or the other, by the size of it.
      const { rocks, stones } = await page.evaluate(() => ({ rocks: window.Farm3DScene.solids().boxes.filter((b) => b.id === 'rock').map((b) => b.maxY - b.minY), stones: window.Farm3DScene.props().filter((p) => p.id === 'rock').length }));
      expect(rocks.length).toBeGreaterThan(2);
      expect(Math.min(...rocks)).toBeGreaterThan(0.4);
      expect(stones).toBeGreaterThan(rocks.length + 3);
    });

  test('walking into a dooryard prop stops her outside it', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);

    /* On foot she never meets the scatter at all, and that is worth saying
       rather than leaving for someone to rediscover: the scattered trees
       stand where the ground has started to rise, `onHillside` requires it,
       and ROAM stops her inside the flat. The trees the car hits are
       scenery she can only ever drive to.

       So what the walk can actually be held to is the other half of the
       fix — the dooryard, where a barrel is the height of her hip and used
       to be something she strolled through. Driven rather than asked of
       `blocked`, because the resolver and the walk are different code and
       it is the walk the player uses. */
    const end = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const from = s.farmerAt();
      const near = s.solids().boxes
        .filter((b) => ['signpost', 'barrel', 'crate', 'chest'].includes(b.id))
        .map((b) => {
          const x = (b.minX + b.maxX) / 2;
          const z = (b.minZ + b.maxZ) / 2;
          return { b, x, z, d: Math.hypot(x - from.x, z - from.z) };
        })
        .sort((a, c) => a.d - c.d)[0];
      const dx = near.x - from.x;
      const dz = near.z - from.z;
      const len = Math.hypot(dx, dz);
      s.drive(dx / len, dz / len);
      await new Promise((r) => setTimeout(r, 6000));
      s.drive(0, 0);
      await new Promise((r) => requestAnimationFrame(r));
      const at = s.farmerAt();
      return { at, box: near.b, id: near.b.id, inside: s.blocked(at.x, at.z) };
    });

    expect(end.id, 'there is a crate or barrel to walk into').toBeTruthy();
    // Outside its footprint, and not resolved to somewhere it still overlaps.
    const { at, box } = end;
    const inFootprint = at.x > box.minX && at.x < box.maxX
      && at.z > box.minZ && at.z < box.maxZ;
    expect(inFootprint, `she ended up inside ${end.id}`).toBe(false);
    expect(end.inside).toBe(false);
  });

  test('a tree is something the car cannot pass', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await toOldFarm(page);

    /* Asked of carBlocked rather than by driving, because driving at a tree
       takes a route and this is about the tree. The car's test is its own —
       a wider radius than hers, and a stop rather than a slide. */
    const verdict = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const trees = s.solids().posts.filter((p) => p.id.includes('tree_'));
      const atTrunk = trees.filter((p) => s.carBlockedAt(p.x, p.z)).length;
      // And the open country between them is still drivable, nearly all of it.
      const patch = [];
      for (let x = -9; x <= 9; x += 1) for (let z = 14; z <= 26; z += 1) patch.push(s.carBlockedAt(x, z));
      return { trees: trees.length, atTrunk, shut: patch.filter(Boolean).length / patch.length };
    });

    expect(verdict.trees).toBeGreaterThan(20);
    expect(verdict.atTrunk).toBe(verdict.trees);
    expect(verdict.shut, 'open country is still drivable').toBeLessThan(0.4);
  });
});

test.describe('walls she cannot walk through', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
  };

  /* Drives for a fixed spell and stops, all inside the page. Not a
     waitForFunction on "has she stopped moving": she is *supposed* to slide
     along a wall rather than stop against it, so there is no moment of
     stillness to wait for. Long enough to cross the farm twice at
     WALK_SPEED, so wherever she ends up is where the world would not let
     her go any further. */
  /* For so long, and then for as long as she still gets anywhere: a machine
     that draws four pictures a second has her half as far by then. */
  const shove = (page, x, z, ms = 9000) => page.evaluate(async ([dx, dz, t]) => {
    const s = window.Farm3DScene; const t0 = performance.now(); let was = s.farmerAt(); let still = 0;
    s.drive(dx, dz);
    while (still < 12 || performance.now() - t0 < t) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = s.farmerAt(); still = Math.hypot(now.x - was.x, now.z - was.z) > 0.004 ? 0 : still + 1; was = now;
    }
    s.drive(0, 0);
    await new Promise((r) => requestAnimationFrame(r));
    const at = s.farmerAt();
    return { at, inside: s.blocked(at.x, at.z) };
  }, [x, z, ms]);

  /* The same in her yard in Khoni, and by its own ground plan. The camera
     there swings round after her, so the stick is held over again each frame. */
  const shoveInYard = (page, x, z, ms = 5000) => page.evaluate(async ([dx, dz, t]) => {
    const s = window.Farm3DScene;
    const t0 = performance.now(); let was = s.farmerAt(); let still = 0;
    while (still < 12 || performance.now() - t0 < t) {
      s.driveInYard(dx, dz);
      await new Promise((r) => requestAnimationFrame(r));
      const now = s.farmerAt(); still = Math.hypot(now.x - was.x, now.z - was.z) > 0.004 ? 0 : still + 1; was = now;
    }
    s.drive(0, 0);
    await new Promise((r) => requestAnimationFrame(r));
    const here = s.farmerAt();
    return { at: s.yardAt(), inside: s.blocked(here.x, here.z) };
  }, [x, z, ms]);

  /** To stand at (x, z) on the yard's plan. */
  const standInYard = (page, x, z) => page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(...window.Farm3DScene.yardPoint(a, b)), [x, z]);

  test('walking into the cow\'s part of the long house stops her at its back wall', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);

    const [boxes, way] = await page.evaluate(() => [window.Farm3DScene.yardWalls().filter((b) => b.id === 'longhouse'), window.Farm3DScene.waysIn().cow]);
    // The longest of them, whichever that is in longhouse.js.
    const back = boxes.reduce((a, b) => (a.maxZ - a.minZ >= b.maxZ - b.minZ ? a : b));
    expect(await standInYard(page, way.x - 2, way.z)).toBe(true);

    const end = await shoveInYard(page, 1, 0, 3500);
    expect(end.inside).toBe(false);
    /* That side of it is open, so a walk straight at it goes in, and as far as
       there is floor: to within the half-width of a body of the back wall. */
    expect(await page.evaluate(() => window.Farm3DScene.longHouse().indoors), 'she walked in through the open side').toBe(true);
    expect(end.at.x).toBeLessThan(back.minX);
    expect(back.minX - end.at.x).toBeLessThan(1.2); // there is a manger along it
  });

  test('walking into the side of the garage stops her outside it', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);

    const walls = (await page.evaluate(() => window.Farm3DScene.yardWalls())).filter((b) => b.id === 'garage');
    expect(walls.length).toBe(5);
    const face = Math.max(...walls.map((b) => b.maxX));

    // From between it and the long house, which is where the way to the back is.
    const z = (Math.min(...walls.map((b) => b.minZ)) + Math.max(...walls.map((b) => b.maxZ))) / 2;
    expect(await standInYard(page, face + 1.6, z)).toBe(true);
    const end = await shoveInYard(page, -1, 0, 2500);
    expect(end.inside).toBe(false);
    expect(end.at.x).toBeGreaterThan(face);
    expect(end.at.x - face).toBeLessThan(0.4);
  });

  test('she comes out of the orchard rather than sticking to a trunk', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toOldFarm(page);

    /* Driven straight at the nearest trunk on purpose. A collider that
       merely refused the step would leave her pinned against it for the
       whole nine seconds; the push is radial, so she rounds it and carries
       on, and the proof is that she reaches the far end of the orchard. */
    const end = await shove(page, -0.28, -1);
    expect(end.inside).toBe(false);
    const roam = await page.evaluate(() => window.Farm3DScene.roam());
    expect(end.at.z).toBeLessThan(roam.minZ + 0.5);
  });

  /* The bug behind "the game gets stuck every now and then", and the
     invariant that keeps it fixed.

     Each exclusion in this scene is individually correct and convex — the
     pond pushes her out to its bank, a solid pushes her out to its nearest
     face — and neither knows the other exists. Where two of them overlap,
     one resolver's answer is inside the other's, and the point that comes
     out the end satisfies neither: she stops responding to the stick in one
     particular spot, with nothing on screen to say why.

     It was not hypothetical. The market stall's collision box and the
     enlarged pond shared a seam, and a sweep at 4cm found 249 points inside
     both, in a band at x 1.00-1.32, z 5.46-6.82. The stall has moved; this
     is what stops it coming back the next time either one does. */
  test('no exclusion zone overlaps another', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await toOldFarm(page);

    const clashes = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const roam = s.roam();
      const inBoth = [];
      for (let x = roam.minX; x <= roam.maxX; x += 0.05) {
        for (let z = roam.minZ; z <= roam.maxZ; z += 0.05) {
          if (s.inPond(x, z) && s.blocked(x, z)) inBoth.push([+x.toFixed(2), +z.toFixed(2)]);
        }
      }
      /* Solids against each other as well. Two overlapping walls are a
         milder problem than a wall overlapping the water — she is never
         pushed *into* one, so she cannot end up inside the pocket — but
         they are still a concave seam, and there is no reason to have one
         between two separate things.

         Between two walls of the *same* thing there is every reason: a
         building with an inside is made of walls that meet at corners, and
         four walls enclosing a room are within half a unit of each other by
         construction. No geometry satisfies this check for such a building,
         so the check is not asked of it. What protects the player at those
         corners is not this test but the escape test below, which walks the
         whole farm and requires every point she can stand on to be a point
         she can get out of — and that one is asked of the barn's corners
         like everywhere else. */
      /* Dressing against a structure is exempt too, and for a reason the
         same shape as the one above. A crate stands against a barn wall
         because that is where crates go; a barrel stands beside a stall for
         the same reason. Once those props became solid — they are knee
         height and up, and walking through them was the bug — every one of
         them formed a seam with whatever it was leaning on. Moving them all
         a clear unit off every wall would make the farm look like its own
         props were afraid of it.

         What makes this safe is not an argument, it is the escape test
         below: it walks the whole farm and requires every point she can
         stand on to be a point she can get out of, and it passes with all
         of this dressing in place. That is the property that matters, and
         it is checked directly rather than approximated here.

         A thing counts as dressing by its footprint. Nothing the game calls
         a building, a stall or a vehicle is under a unit across; nothing in
         the survival kit is over one. */
      const boxes = s.solids().boxes;
      const dressing = (b) => (b.maxX - b.minX) < 1 && (b.maxZ - b.minZ) < 1;
      const pairs = [];
      const m = 0.25; // the farmer's own half-width, as the collider uses it
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          if (a.id === b.id) continue;
          // The steps up to a door are in the way of a car and not in hers: she goes up them.
          if (a.id === 'stair' || b.id === 'stair') continue;
          if (dressing(a) || dressing(b)) continue;
          if (a.minX - m < b.maxX + m && a.maxX + m > b.minX - m
            && a.minZ - m < b.maxZ + m && a.maxZ + m > b.minZ - m) pairs.push(`${a.id} and ${b.id}`);
        }
      }
      return { inBoth: inBoth.slice(0, 8), inBothCount: inBoth.length, pairs };
    });

    expect(clashes.inBothCount, `points inside both the pond and a solid: ${JSON.stringify(clashes.inBoth)}`).toBe(0);
    expect(clashes.pairs).toEqual([]);
  });

  test('there is nowhere she can stand and not get out of', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* The question a stuck player is really asking, swept over every square
       metre of the farm rather than checked at the two or three places a
       bug report happens to mention. For each point she could legitimately
       stand on, at least one of sixteen directions has to lead somewhere
       she could also stand. A pocket that fails this is a place the game
       stops. */
    const trapped = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const roam = s.roam();
      const invalid = (x, z) => s.blocked(x, z) || s.inPond(x, z);
      const dirs = [];
      for (let a = 0; a < 16; a += 1) dirs.push([Math.cos((a * Math.PI) / 8), Math.sin((a * Math.PI) / 8)]);

      const bad = [];
      for (let x = roam.minX; x <= roam.maxX; x += 0.25) {
        for (let z = roam.minZ; z <= roam.maxZ; z += 0.25) {
          if (invalid(x, z)) continue;
          const wayOut = dirs.some(([dx, dz]) => {
            const nx = Math.max(roam.minX, Math.min(roam.maxX, x + dx * 0.25));
            const nz = Math.max(roam.minZ, Math.min(roam.maxZ, z + dz * 0.25));
            return !invalid(nx, nz) && Math.hypot(nx - x, nz - z) > 0.05;
          });
          if (!wayOut) bad.push([+x.toFixed(2), +z.toFixed(2)]);
        }
      }
      return bad.slice(0, 10);
    });

    expect(trapped).toEqual([]);
  });

  test('there is a way to every job from every part of the plot, and nothing solid on it', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* What the walk-to-work queue rests on: that the way it is given is one she
       can walk. Not that one can be found, which is easily true of a way through
       a wall, but that every step of it is somewhere she could stand. */
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const mid = (b) => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 });
      const at = (x, z) => s.planAt(x, z);
      const from = { gate: at(-4.4, 11.6), lawn: at(3, 7.5), back: at(2, -9.6), corner: at(-12.4, -7.6), 'behind the long house': at(5.2, -9) };
      const to = Object.fromEntries(Object.entries(s.bays()).map(([k, b]) => [k, mid(b)]));
      for (const i of [0, 3, 6, 12, 15]) { const p = s.plotAt(i); to[`plot ${i}`] = { x: p.x, z: p.z + 0.66 }; }
      const g = s.garage().inside; to.garage = mid(g);
      const bad = []; let ways = 0; let longest = 0;
      for (const [a, p] of Object.entries(from)) for (const [b, q] of Object.entries(to)) {
        const way = s.wayThere(p, q);
        if (!way) { bad.push(`${a} to ${b}: none`); continue; }
        const end = way.at(-1);
        if (Math.hypot(end.x - q.x, end.z - q.z) > 0.6) bad.push(`${a} to ${b}: ends ${Math.hypot(end.x - q.x, end.z - q.z).toFixed(1)} off`);
        let [u, long] = [p, 0]; ways += 1;
        for (const v of way) {
          const d = Math.hypot(v.x - u.x, v.z - u.z); long += d;
          for (let k = 0.1; k < d; k += 0.1) {
            const [x, z] = s.yardPoint(u.x + ((v.x - u.x) * k) / d, u.z + ((v.z - u.z) * k) / d);
            const hit = s.khoniHit(x, z, 0.27); // she is a quarter of a metre round, and is kept three centimetres off things
            if (hit && hit.id !== 'gate') bad.push(`${a} to ${b}: into ${hit.id}`);
          }
          u = v;
        }
        longest = Math.max(longest, long);
      }
      return { ways, bad: [...new Set(bad)], longest };
    });
    expect(r.ways).toBeGreaterThan(50);
    expect(r.bad).toEqual([]);
    // The furthest, from the end of the farm to the hens, is half a minute at a stroll and not a tour of the plot.
    expect(r.longest).toBeLessThan(42);
  });

  test('an errand asked for from anywhere in the garden still finishes', async ({ page }) => {
    test.slow();
    await load(page, makeSave({ coins: 500, selectedSeed: 'wheat', unlockedPlots: PLOT_COUNT }));
    await ready(page);

    /* The beds are at the back, and she may be asked from anywhere: from the
       gate, the far corners, under the fruit trees, behind the garage, from in
       the garage. She has to find the way, past whatever is there, and arrive.
       In number 7's own numbers: x along the street, z towards it. */
    const from = [[-4.4, 11], [11, 12.2], [2.2, 12.4], [-11.6, 7.9], [-9.6, -1.4], [4.8, 0.4], [2, -9.6], [-0.1, -4]];
    for (const [k, [x, z]] of from.entries()) {
      const put = await page.evaluate(([a, b]) => window.Farm3DScene.putHerAt(...window.Farm3DScene.nino7At(a, b)), [x, z]);
      expect(put, `${x}, ${z} is somewhere to stand`).toBeTruthy();
      await tapPlot(page.locator('#plotsGrid > *').nth(k));
      await expect.poll(
        async () => (await readSave(page)).plots[k].crop,
        { timeout: 20_000, message: `from ${x}, ${z}` },
      ).toBe('wheat');
      const [to, plot] = await page.evaluate((n) => [window.Farm3DScene.yardAt(), window.Farm3DScene.plotAt(n)], k);
      expect(Math.hypot(to.x - plot.x, to.z - plot.z)).toBeLessThan(1.2);
    }
  });
});

/* ------------------------------------------------------------------ */
/* How the farm is lit and what it is made of                           */
/* ------------------------------------------------------------------ */

/* The graphics pass corrected three defects in the kits' own material
   data and added a shadow map, a self-tone-mapping sky and wind. Most of
   that is judged by eye, and the screenshots that judged it are recorded
   in docs/ART_BIBLE.md. What is held here is the part that is a fact
   rather than a preference — because every one of these regressed silently
   once already, which is how they came to be worth finding.

   Note what this suite *cannot* see: CI has no GPU, so rendererIsSoftware()
   is true here and the shadow map is deliberately never enabled. That is
   itself worth asserting — the whole point of the gate is that the machine
   which cannot afford shadows does not get billed for them. */
test.describe('how the farm is lit', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await page.evaluate(() => window.Farm3DScene.foliageReady());
  };

  test('shadows are gated on the machine that has to draw them', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    const lighting = await page.evaluate(() => window.Farm3DScene.lighting());
    /* False here, and that is the assertion. Two earlier attempts at
       shadows were abandoned on measurements taken on this very path; the
       third works by never asking it to pay. If this ever reads true in
       CI, the gate has come off and those measurements are live again. */
    expect(lighting.shadows).toBe(false);
    expect(lighting.shadowExtent).toBe(0);
  });

  test('the sky tone-maps itself rather than trusting the renderer', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* three.js compiles tone mapping out when rendering into a render
       target, so a sky that relied on renderer.toneMapping was correct on
       the direct path and blown to flat white on both composer tiers —
       measured at (208, 220, 226) against (255, 255, 255) on the same
       pixel. Doing it in the sky's own shader is what makes the two agree,
       and toneMapped staying false is what stops it happening twice. */
    const lighting = await page.evaluate(() => window.Farm3DScene.lighting());
    expect(lighting.skySelfToneMapped).toBe(true);
  });

  test('nothing in the yard is accidentally made of metal', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* The Nature Kit ships metallicFactor: 1 on every material, with no
       metalness map and a plain colour — a default nobody overrode. A
       fully metallic surface has no diffuse response, so every tree, bush
       and tuft of grass was lit by one broad specular lobe and nothing
       else, which is why the orchard read as a row of near-black blobs.
       assets.js corrects it at parse; this is what says it stayed
       corrected. */
    const facts = await page.evaluate(() => window.Farm3DScene.materialFacts());
    expect(facts.metallic).toEqual([]);
  });

  test('the farmer is lit by the same sun as her own cows', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    // Her body arrives separately from the scene, so it gets its own wait.
    await page.waitForFunction(() => window.Farm3DScene.materialFacts().farmerLit);

    /* The characters declare KHR_materials_unlit, which GLTFLoader honours
       by giving them a MeshBasicMaterial. Correct to the letter of the
       file, and wrong for a game with a day/night cycle: she stayed
       noon-bright through midnight, ignored the sun everything else
       answers to, and could neither cast a shadow nor receive one. */
    const facts = await page.evaluate(() => window.Farm3DScene.materialFacts());
    expect(facts.farmerLit).toBe(true);
    expect(facts.unlit).toEqual([]);
  });

  test('the ground cover is the farm\'s green, not the kit\'s mint', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* One material — `grass` — is shared by the scattered tufts, the
       bushes, the reeds, both flower stems and the pumpkin's leaves. Left
       at the colour its file asks for it is a light mint, which is a fine
       colour for a plant and a strange one for the ground of a farm. The
       override is registered before anything is parsed, so every one of
       those placements agrees; this checks it reached them. */
    const facts = await page.evaluate(() => window.Farm3DScene.materialFacts());
    expect(facts.grass).toBe('#87b356');
  });
});

test.describe('wind', () => {
  const ready = (page) => page.waitForFunction(() => !!window.Farm3DScene);

  test('the air keeps moving', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* Polled rather than read twice with a sleep between: the phase only
       advances on a drawn frame, and the draw is paced to 30fps and
       skipped entirely when the farm is not on screen. */
    const phase = () => page.evaluate(() => window.Farm3DScene.wind().phase);
    const first = await phase();
    await expect.poll(phase, { timeout: 10_000 }).toBeGreaterThan(first);
  });

  test('the air gets restless before a hurricane', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await ready(page);

    const strength = () => page.evaluate(() => window.Farm3DScene.wind().strength);
    // Day 1 is as far from a storm as this calendar gets.
    await expect.poll(strength, { timeout: 10_000 }).toBeGreaterThan(0);
    const calm = await strength();

    /* Day 56 is the day a hurricane first comes due against a fresh save —
       the same forecast syncWeather reads to thicken the rain. Nothing had
       to tell the wind about hurricanes; it reads the one number they both
       already depend on. */
    await page.evaluate(() => { state.day = 56; });
    await expect.poll(strength, { timeout: 10_000 }).toBeGreaterThan(calm * 1.5);
  });
});

test.describe('the sky has weather in it', () => {
  const ready = (page) => page.waitForFunction(() => !!window.Farm3DScene);
  const sky = (page) => page.evaluate(() => window.Farm3DScene.sky());

  test('the clouds are a function of the save, not of the wall clock', async ({ page }) => {
    /* The bug this is nailed against: the drift ran on performance.now(), so
       the same farm on the same morning drew a different sky depending on how
       long the tab had been open.

       Asked as a difference between two calendar dates rather than as two
       loads of the same save. Loading the same save twice and expecting the
       same number looks like the more direct test and is the weaker one: it
       has to carry a tolerance for the seconds the game ticks through while
       the page boots, and a wall-clock implementation loaded twice in quick
       succession would slip straight through that tolerance. Four days apart
       is a gap only a save-driven clock can produce — no wall clock moves by
       six minutes because `state.day` was assigned.

       Both readings come from one page, which is the other reason to ask it
       this way: a second load is the most expensive thing a test in this file
       can do, and the whole suite runs on a software rasteriser in CI. */
    await load(page, makeSave({ day: 1, hour: 20 }));
    await ready(page);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.sky().time), { timeout: 10_000 })
      .toBeGreaterThan(0);
    const early = (await sky(page)).time;

    const later = await page.evaluate(async () => {
      state.day = 5;
      // Two frames: the uniform is only rewritten on a drawn one.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return window.Farm3DScene.sky().time;
    });

    // Four days on, give or take the clock ticking between the two readings.
    expect(later - early).toBeGreaterThan((4 * DAY_LENGTH_MS) / 1000 - 10);
    expect(later - early).toBeLessThan((4 * DAY_LENGTH_MS) / 1000 + 10);
  });

  test('no sun falls on the clouds at midnight', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const light = () => page.evaluate(() => window.Farm3DScene.sky().light);
    await expect.poll(light, { timeout: 10_000 }).toBeGreaterThan(0.8);

    /* Half a day in is midnight — nightFactor is (1 - cos(2*pi*phase))/2,
       which peaks at phase 0.5. A cloud still catching sunlight over a farm
       lit by nothing was this feature's first real bug, and it is the kind
       that only shows up in a screenshot nobody takes. */
    await page.evaluate(() => { state.hour = 0; });
    await expect.poll(light, { timeout: 10_000 }).toBeLessThan(0.02);
  });

  test('the sky fills in before a hurricane', async ({ page }) => {
    await load(page, makeSave({ unlockedAchievements: [...ACHIEVEMENT_IDS] }));
    await ready(page);
    const cover = () => page.evaluate(() => window.Farm3DScene.sky().cover);
    await expect.poll(cover, { timeout: 10_000 }).toBeGreaterThan(0);
    const fair = await cover();

    // The same day-56 forecast the wind and the rain both already read.
    await page.evaluate(() => { state.day = 56; });
    await expect.poll(cover, { timeout: 10_000 }).toBeGreaterThan(fair);
  });
});

test.describe('the pond has a shallow end', () => {
  test('the water shallows out instead of stopping at a cliff', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    const profile = await page.evaluate(() => window.Farm3DScene.pondProfile());

    // A dish, not a tank: full depth in the middle, nothing at the rim.
    expect(profile.max).toBeGreaterThan(0.95);
    expect(profile.min).toBeCloseTo(0, 2);

    /* The number that actually matters, and the one the first version
       failed. With a flat floor and a steep inner face, 96% of the surface
       stood in full-depth water and the whole shoreline — every bit of
       paling, every bit of the opacity fade — had to happen in the last 4%
       of the radius, which is about seven centimetres. Nothing that narrow
       survives being drawn: it came out as a hard cut line. A quarter of the
       surface in the shallow end is what gives the shoreline room to be
       one. */
    expect(profile.shallowFraction).toBeGreaterThan(0.2);
  });
});

test.describe('surfaces catch the light', () => {
  test('nothing is left perfectly matte', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    await toOldFarm(page);
    await page.evaluate(() => window.Farm3DScene.foliageReady());
    const { roughness } = await page.evaluate(() => window.Farm3DScene.materialFacts());

    /* Every kit in the game ships roughness 1 — stated on the Nature Kit's
       materials, and omitted (which glTF defines as 1) on the textured ones.
       At metalness 0 that is a Lambertian surface: no specular response at
       all, which is why the farm read as felt however well it was lit. The
       finish table in scene.js is what walks them back off the stop, and
       this is the test that notices when a newly added prop's material is
       not in it. `dirt` is exempt, because dirt genuinely is matte. */
    const matte = Object.entries(roughness)
      .filter(([name, r]) => r >= 1 && !name.startsWith('dirt'))
      .map(([name]) => name);
    expect(matte).toEqual([]);

    /* And the farmer, who is no longer reached by that table at all — she is
       built in farmer.js now rather than loaded from a kit, with materials of
       her own. The claim is the same one and it still needs holding: the
       thing the player looks at most must not be the one surface in the farm
       that cannot catch the light. Asked of every material she is made of,
       since there is no single texture standing in for her any more. */
    const hers = Object.entries(roughness).filter(([name]) => name.startsWith('farmer-'));
    expect(hers.length).toBeGreaterThanOrEqual(5);
    expect(hers.filter(([, r]) => r >= 1)).toEqual([]);
  });
});

test.describe('when the browser takes the canvas away', () => {
  /* A phone short of memory can drop the page's WebGL context, and some
     browsers never give it back. What the player saw was the scene box going
     blank — .farm-scene's own CSS gradient showing through a canvas with no
     drawing buffer left — with the drive stick and the Harvest button still
     sitting on top of it looking operable, and no way out but a reload nobody
     had been told to perform.

     WEBGL_lose_context is the real thing rather than a stand-in for it: the
     same webglcontextlost event, the same dead renderer. */
  const lose = (page) => page.evaluate(() => {
    const c = document.querySelector('#farmCanvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    window.__lose = gl.getExtension('WEBGL_lose_context');
    window.__lose.loseContext();
  });
  const panel = (page) => page.evaluate(() => ({
    shown: !document.getElementById('sceneLost').hidden,
    reload: !document.getElementById('sceneLostBtn').hidden,
  }));
  const calls = (page) => page.evaluate(() => window.Farm3DScene.drawCost().calls);

  /* Everything the scene loads asynchronously, awaited rather than guessed
     at by watching a number go quiet. Two earlier versions of this helper
     polled the draw-call count and returned as soon as it repeated — first
     twice, then five times — and both returned early, because between one
     model arriving and the next the count sits still for longer than any
     run of samples you care to require. They reported 119 and then 121 for
     a scene that settles at 123. */
  async function loaded(page) {
    await page.evaluate(() => window.Farm3DScene.foliageReady());
    await page.evaluate(() => window.Farm3DScene.cropModelsReady?.());
    await page.evaluate(() => window.Farm3DScene.solidsReady?.());
    await expect.poll(() => calls(page), { timeout: 15_000 }).toBeGreaterThan(0);
    return page.evaluate(() => window.Farm3DScene.drawCost());
  }

  test('a lost context is explained rather than left blank', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls), { timeout: 10_000 })
      .toBeGreaterThan(0);
    expect(await panel(page)).toEqual({ shown: false, reload: false });

    await lose(page);

    // Drawing stops — this is what the player was seeing as a blank box.
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls), { timeout: 10_000 })
      .toBe(0);
    // ...and now something says so, without yet offering the reload: the
    // browser is usually about to hand the context straight back.
    await expect.poll(() => panel(page), { timeout: 10_000 })
      .toEqual({ shown: true, reload: false });
  });

  test('the farm comes back on its own when the browser restores it', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    const healthy = await loaded(page);

    await lose(page);
    await expect.poll(() => calls(page), { timeout: 10_000 }).toBe(0);

    await page.evaluate(() => window.__lose.restoreContext());
    await expect.poll(() => calls(page), { timeout: 20_000 }).toBeGreaterThan(0);
    const after = await loaded(page);

    /* Compared within a band, not "exactly equal" and no longer "no less
       than" either. three.js rebuilds every buffer and texture on restore
       and the scene really does come back identical, but the *count* of
       what gets drawn does not only depend on that.

       The equality version flaked first, at 121 against 123, because a
       model still arriving while the baseline was taken pushes the later
       number up. "No less than" fixed that and held while the world was
       small. It stopped holding once there was a city, two properties and
       sixty more props out in the hills: the count is of what survives
       frustum culling, the camera eases between the two samples, and a
       shot a degree different draws a couple of things fewer. It failed at
       205 against 207, which is 1%.

       So the band. What this test exists to catch is a scene that comes
       back with half its props missing — a 50% drop — and 5% is generous
       against culling jitter while nowhere near letting that through. */
    expect(after.calls).toBeGreaterThan(healthy.calls * 0.95);
    expect(after.triangles).toBeGreaterThan(healthy.triangles * 0.95);
    await expect.poll(() => panel(page), { timeout: 10_000 })
      .toEqual({ shown: false, reload: false });
  });

  test('the panel really disappears, not just in the DOM', async ({ page }) => {
    /* Written because the first build of this failed it. An author rule of
       `display: flex` beats the user agent's `[hidden] { display: none }`, so
       the panel ignored its own hidden attribute and stayed up over the farm
       it had just announced the return of — while `el.hidden` read `true` the
       whole time. Asking the layout, not the property, is the only version of
       this test that would have caught it. */
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    await expect(page.locator('#sceneLost')).toBeHidden();

    await lose(page);
    await expect(page.locator('#sceneLost')).toBeVisible();

    await page.evaluate(() => window.__lose.restoreContext());
    await expect(page.locator('#sceneLost')).toBeHidden();
  });

  test('a context that never comes back offers a way out', async ({ page }) => {
    await load(page, makeSave());
    await page.waitForFunction(() => !!window.Farm3DScene);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls), { timeout: 10_000 })
      .toBeGreaterThan(0);

    await lose(page);
    // Nothing restores it. After the grace period the message changes and the
    // one control that can help appears.
    await expect(page.locator('#sceneLostBtn')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#sceneLostText')).toContainText('your farm is saved');
  });

  test('the way out does not cost the player their farm', async ({ page }) => {
    await load(page, makeSave({ coins: 4242 }));
    await page.waitForFunction(() => !!window.Farm3DScene);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls), { timeout: 10_000 })
      .toBeGreaterThan(0);

    /* Spend something after load, so what is being checked is that the reload
       carries the *current* state rather than the fixture it started from. */
    await page.evaluate(() => { state.coins = 777; });

    await lose(page);
    await expect(page.locator('#sceneLostBtn')).toBeVisible({ timeout: 20_000 });
    await page.locator('#sceneLostBtn').click();

    await page.waitForFunction(() => !!window.Farm3DScene);
    expect(await page.evaluate(() => state.coins)).toBe(777);
    // And the farm it reloaded into is drawing again.
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.drawCost().calls), { timeout: 15_000 })
      .toBeGreaterThan(0);
  });
});

test.describe('the farmer is a person', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.waitForFunction(() => !!window.Farm3DScene.farmerBuild());
  };

  test('she is built to human proportions, not to a minifigure\'s', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const her = await page.evaluate(() => window.Farm3DScene.farmerBuild());

    /* The number the rebuild turns on. The kit character this replaces was
       about a third head — which is what "like Lego" means, measured — and an
       adult is nearer a sixth. Asserted as a band rather than a point: the
       exact figure is a styling decision that may be tuned again, but
       anything above a quarter is a toy and anything under a tenth is not a
       person either. */
    expect(her.headFraction).toBeLessThan(0.24);
    expect(her.headFraction).toBeGreaterThan(0.10);

    // A neck, two arms with elbows and wrists, two legs with knees and
    // ankles. The joints are what a bend needs; a slab has none of them.
    expect(her.joints).toHaveLength(16);
    expect(her.clips).toEqual(['bring', 'carry', 'heft', 'hold', 'idle', 'lug', 'pick-up', 'sit', 'walk']);
  });

  test('both farmers are built, and neither is the other', async ({ page }) => {
    await load(page, makeSave({ farmer: 'female' }));
    await ready(page);
    const she = await page.evaluate(() => window.Farm3DScene.farmerBuild());

    await page.evaluate(() => { state.farmer = 'male'; });
    await expect.poll(
      () => page.evaluate(() => window.Farm3DScene.farmerBuild()?.height),
      { timeout: 10_000 },
    ).toBeGreaterThan(0);
    const he = await page.evaluate(() => window.Farm3DScene.farmerBuild());

    // Same skeleton, same clips — the difference between them is build and
    // colouring, which is all it was when they were two authored models.
    expect(he.joints).toEqual(she.joints);
    expect(he.clips).toEqual(she.clips);
    expect(Math.abs(he.height - she.height)).toBeLessThan(0.25);
  });
});

test.describe('the road to market', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };

  test('the road runs from the farm gate to the market', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const { road, market, roam } = await page.evaluate(() => ({
      road: window.Farm3DScene.road(),
      market: window.Farm3DScene.market(),
      roam: window.Farm3DScene.roam(),
    }));

    // It starts inside the farm she can walk to...
    expect(road.start.x).toBeGreaterThan(roam.minX);
    expect(road.start.x).toBeLessThan(roam.maxX);
    expect(road.start.z).toBeLessThan(roam.maxZ + 2);
    // ...and finishes at the market, not merely somewhere out of sight.
    expect(Math.hypot(road.end.x - market.x, road.end.z - market.z)).toBeLessThan(1);
    /* Long enough to be a drive. A road this game could cross in a second
       would not have been worth building — the ask was a country road, and
       the distance is most of what makes it one. */
    expect(road.length).toBeGreaterThan(40);
  });

  test('nothing is growing in the carriageway', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.foliageReady());

    /* Sampled along the road itself rather than over the map: the question
       is whether anything solid stands where the car will be, and the car
       will be on the road. A trunk in the lane is a drive that ends in a
       tree at twelve units a second. */
    const blocked = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { posts, boxes } = s.solids();
      const hits = [];
      for (let i = 0; i <= 200; i += 1) {
        const p = s.roadPointAt(i / 200);
        for (const t of posts) {
          if (Math.hypot(t.x - p.x, t.z - p.z) < t.r + 1.4) hits.push(`${t.id} at ${i / 200}`);
        }
        for (const b of boxes) {
          if (b.id === 'car/sedan') continue;
          if (p.x > b.minX - 1.4 && p.x < b.maxX + 1.4
            && p.z > b.minZ - 1.4 && p.z < b.maxZ + 1.4) hits.push(`${b.id} at ${i / 200}`);
        }
      }
      return [...new Set(hits)];
    });
    expect(blocked).toEqual([]);
  });
});

test.describe('driving the harvest to market', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
  };
  const loaded = { wheat: 10, corn: 4, carrot: 3, pumpkin: 1, milk: 0, egg: 0, wool: 0 };

  /* Drives the route the way a player would: steering at a point further
     along the road, and lifting off for the bends. Full lock is a turn
     radius of eight units and the tightest corner is nearer six, so a bot
     that holds the throttle down simply leaves the road — which is correct
     of the car, and the reason this brakes. */
  const driveToMarket = (page) => page.evaluate(async () => {
    const s = window.Farm3DScene;
    const started = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const c = s.car();
        const m = s.market();
        if (Math.hypot(c.x - m.x, c.z - m.z) < m.radius * 0.5
          || performance.now() - started > 40_000) {
          s.drive(0, 0); resolve(); return;
        }
        const here = s.onRoad(c.x, c.z);
        const near = s.roadPointAt(Math.min(1, here.along + 0.03));
        const far = s.roadPointAt(Math.min(1, here.along + 0.09));
        const wrap = (a) => {
          let v = a;
          while (v > Math.PI) v -= Math.PI * 2;
          while (v < -Math.PI) v += Math.PI * 2;
          return v;
        };
        const err = wrap(Math.atan2(near.x - c.x, near.z - c.z) - c.heading);
        const bend = Math.abs(wrap(Math.atan2(far.x - c.x, far.z - c.z) - c.heading));
        const pace = bend > 0.45 ? 0.25 : (bend > 0.22 ? 0.6 : 1);
        s.drive(Math.max(-1, Math.min(1, -err * 2.4)), c.speed > pace * 12 ? 0.35 : -1);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  });

  test('loading up and driving there sells the load', async ({ page }) => {
    await load(page, makeSave({ inventory: { ...loaded } }));
    await ready(page);
    const before = await page.evaluate(() => state.coins);

    expect(await page.evaluate(() => window.Farm3DScene.board())).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.car().cargo)).toBe(4);

    await toOldFarm(page);
    await driveToMarket(page);

    // Arrived, sold, and the barn is empty.
    await expect.poll(() => page.evaluate(() => state.inventory.wheat), { timeout: 10_000 }).toBe(0);
    const after = await page.evaluate(() => state.coins);
    expect(after).toBeGreaterThan(before);
    expect(await page.evaluate(() => window.Farm3DScene.car().cargo)).toBe(0);
  });

  test('a drive that never arrives costs nothing', async ({ page }) => {
    await load(page, makeSave({ inventory: { ...loaded } }));
    await ready(page);
    const before = await page.evaluate(() => ({ coins: state.coins, wheat: state.inventory.wheat }));

    await page.evaluate(() => window.Farm3DScene.board());
    // A short run down the road and back out of the car, nowhere near the
    // market. The crates are a picture of the errand, not a second copy of
    // the barn, so turning back has to leave the barn exactly as it was.
    await page.evaluate(async () => {
      window.Farm3DScene.drive(0, -1);
      await new Promise((r) => setTimeout(r, 1200));
      window.Farm3DScene.drive(0, 0);
    });
    expect(await page.evaluate(() => window.Farm3DScene.alight())).toBe(true);

    const after = await page.evaluate(() => ({ coins: state.coins, wheat: state.inventory.wheat }));
    expect(after).toEqual(before);
  });

  test('the Market tab still sells exactly as it did', async ({ page }) => {
    /* The promise this feature was built on: the drive is a second road to
       the same prices, not a replacement for the counter. A player who never
       gets in the car must not notice that it exists. */
    await load(page, makeSave({ inventory: { ...loaded } }));
    await page.waitForFunction(() => !!window.Farm3DScene);
    const before = await page.evaluate(() => state.coins);

    await page.getByRole('button', { name: /Market/ }).click();
    /* The wheat row's own Sell All, found by the good's emoji rather than by
       position in the list — GOODS happens to start with wheat today and
       this test is not about that. */
    await page.locator('.market-item').filter({ hasText: '🌾' })
      .getByRole('button').click();

    expect(await page.evaluate(() => state.inventory.wheat)).toBe(0);
    expect(await page.evaluate(() => state.coins)).toBeGreaterThan(before);
  });

  test('the car is stopped by a building rather than driven through it',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);
      await toOldFarm(page);
      await page.evaluate(() => window.Farm3DScene.board());

      /* Aimed at a building and held there. A car that passes through it ends up well past it; one
         that is stopped by it ends up against it. */
      const barn = await page.evaluate(() => { // well, a house
        const { x, z } = window.Farm3DScene.car();
        const off = (b) => Math.hypot((b.minX + b.maxX) / 2 - x, (b.minZ + b.maxZ) / 2 - z);
        return window.Farm3DScene.solids().boxes.filter((b) => b.id === 'house').sort((a, b) => off(a) - off(b))[0];
      });
      await page.evaluate(async (target) => {
        const s = window.Farm3DScene;
        const started = performance.now();
        await new Promise((resolve) => {
          const tick = () => {
            const c = s.car();
            if (performance.now() - started > 6000) { s.drive(0, 0); resolve(); return; }
            let err = Math.atan2(target.x - c.x, target.z - c.z) - c.heading;
            while (err > Math.PI) err -= Math.PI * 2;
            while (err < -Math.PI) err += Math.PI * 2;
            s.drive(Math.max(-1, Math.min(1, -err * 2)), -1);
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      }, { x: (barn.minX + barn.maxX) / 2, z: (barn.minZ + barn.maxZ) / 2 });

      const c = await page.evaluate(() => window.Farm3DScene.car());
      const inside = c.x > barn.minX && c.x < barn.maxX && c.z > barn.minZ && c.z < barn.maxZ;
      expect(inside, `car at (${c.x.toFixed(1)}, ${c.z.toFixed(1)}) is inside the house`).toBe(false);
      // And it did get there: a car that never arrives is not stopped by anything.
      const off = Math.hypot(Math.max(barn.minX - c.x, 0, c.x - barn.maxX), Math.max(barn.minZ - c.z, 0, c.z - barn.maxZ));
      expect(off).toBeLessThan(3);
    });
});

test.describe('the shop is at the market', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    // The scene owns the shop's state and reports it on its first frame.
    await page.waitForFunction(
      () => window.Farm3DScene.atMarket() !== null, null, { timeout: 15_000 },
    );
    await toOldFarm(page);
  };
  const rich = { coins: 9000, inventory: { wheat: 12, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } };
  const market = (page) => page.getByRole('button', { name: /Market/ }).click();
  const upgradeBtn = (page) => page.locator('#upgradeList .upgrade-item')
    .filter({ hasText: 'Sprinkler' }).getByRole('button');

  /* The same drive the market run uses, and for the same reason it brakes for
     bends: full lock is a turn radius of eight units and the tightest corner
     on the route is nearer six. */
  const driveToMarket = (page) => page.evaluate(async () => {
    const s = window.Farm3DScene;
    const started = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const c = s.car();
        const m = s.market();
        if (Math.hypot(c.x - m.x, c.z - m.z) < m.radius * 0.5
          || performance.now() - started > 40_000) {
          s.drive(0, 0); resolve(); return;
        }
        const here = s.onRoad(c.x, c.z);
        const near = s.roadPointAt(Math.min(1, here.along + 0.03));
        const far = s.roadPointAt(Math.min(1, here.along + 0.09));
        const wrap = (a) => {
          let v = a;
          while (v > Math.PI) v -= Math.PI * 2;
          while (v < -Math.PI) v += Math.PI * 2;
          return v;
        };
        const err = wrap(Math.atan2(near.x - c.x, near.z - c.z) - c.heading);
        const bend = Math.abs(wrap(Math.atan2(far.x - c.x, far.z - c.z) - c.heading));
        const pace = bend > 0.45 ? 0.25 : (bend > 0.22 ? 0.6 : 1);
        s.drive(Math.max(-1, Math.min(1, -err * 2.4)), c.speed > pace * 12 ? 0.35 : -1);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  });

  test("the market's own goods cannot be bought from the farm", async ({ page }) => {
    /* This used to be about the upgrades, which is what the market sold
       when it was the only shop. They are the city's now, and this describe
       is about the market, so the subject is the barn — the thing the
       market village still sells. The upgrades' version of the same rule
       lives in the city's describe. */
    await load(page, makeSave({ ...rich, coins: 20_000 }));
    await ready(page);
    await market(page);

    expect(await page.evaluate(() => window.Farm3DScene.atMarket())).toBe(false);
    const barnBtn = page.locator('#barnList .barn-card').nth(0).locator('.barn-btn');
    await expect(barnBtn).toBeDisabled();

    /* And the rule holds below the button, which is the half that matters:
       a disabled attribute is a hint to a mouse, not a guarantee.

       Compared before and after rather than against the fixture: the save's
       achievements pay out on load, so the number by the time this runs is
       its own business. What is being asserted is that the attempt changed
       nothing, which is the actual claim. */
    const before = await page.evaluate(() => state.coins);
    await page.evaluate(() => buyBarn('small'));
    expect((await readSave(page)).barn).toBeNull();
    expect(await page.evaluate(() => state.coins)).toBe(before);
  });

  test('selling still works from the farm', async ({ page }) => {
    /* The promise the drive was built on, now that buying has moved: goods
       leave the farm as they always did. Only buying costs a journey. */
    await load(page, makeSave(rich));
    await ready(page);
    await market(page);

    const before = await page.evaluate(() => state.coins);
    await page.locator('.market-item').filter({ hasText: '🌾' }).getByRole('button').click();
    expect(await page.evaluate(() => state.inventory.wheat)).toBe(0);
    expect(await page.evaluate(() => state.coins)).toBeGreaterThan(before);
  });

  test('driving there opens the shop, and leaving shuts it again', async ({ page }) => {
    /* The longest errand in the suite: load the scene, drive sixty metres,
       buy something, and reverse back out of the square. It takes nineteen
       seconds of the default thirty on a software rasteriser with nothing
       else running, and crossed the line when the rest of the suite was
       running beside it. The assertions are not the slow part and none of
       them have been relaxed — the budget has. */
    test.slow();
    /* Barn money, which the describe's usual 9,000 is not: the small barn
       is 10,000. When this test bought a sprinkler it did not need it, and
       a button disabled for the price reads exactly like a button disabled
       for the distance — which is the thing being tested.

       And a hand on the confirmation, which an upgrade did not have either:
       buying a barn asks first, and an unhandled dialog is dismissed, so
       the click went through and nothing happened. */
    page.on('dialog', (d) => d.accept());
    await load(page, makeSave({ ...rich, coins: 20_000 }));
    await ready(page);

    await page.evaluate(() => window.Farm3DScene.board());
    await driveToMarket(page);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.atMarket()), { timeout: 10_000 })
      .toBe(true);

    await market(page);
    /* A barn rather than an upgrade: what this test is for is that arriving
       opens the market's counter, and the market's counter sells barns now
       that the tools have moved to the city. */
    const barnBtn = page.locator('#barnList .barn-card').nth(0).locator('.barn-btn');
    await expect(barnBtn).toBeEnabled();

    await barnBtn.click();
    await expect.poll(async () => (await readSave(page)).barn, { timeout: 5000 }).toBe('small');

    /* Away again. It is a market, not a licence — leaving the square has to
       take the shop with it, or "arrive once" becomes "arrive ever".

       Driven until she is actually out rather than for a guessed four
       seconds: reverse tops out at 4.5 units a second and the square is ten
       across, so how long the trip takes depends on what she has to back
       around. The fixed version failed one run in three.

       And backed up the road it came in on, steering as it goes, rather
       than in a straight line. The road arrives round a bend from the
       south-east, so straight back from where the car stopped points at
       the south edge of the world, which stops a car dead. From the middle
       of the square that line is clear for 12.2 units against the 12 this
       needs. From a stop half a unit further along it is 11.2, so whether
       the car got out depended on exactly where it had braked. CI found the
       short one twice in a row. */
    await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const started = performance.now();
      const wrap = (a) => {
        let v = a;
        while (v > Math.PI) v -= Math.PI * 2;
        while (v < -Math.PI) v += Math.PI * 2;
        return v;
      };
      await new Promise((resolve) => {
        const tick = () => {
          const c = s.car();
          const m = s.market();
          if (Math.hypot(c.x - m.x, c.z - m.z) > m.radius + 2
            || performance.now() - started > 20_000) {
            s.drive(0, 0); resolve(); return;
          }
          /* Aim the tail at a point a little way back up the road. In
             reverse the wheel turns the car the other way, so the stick
             goes the way the error does. */
          const here = s.onRoute('market', c.x, c.z);
          const back = s.routePointAt('market', Math.max(0, here.along - 0.04));
          const err = wrap(Math.atan2(back.x - c.x, back.z - c.z) - (c.heading + Math.PI));
          s.drive(Math.max(-1, Math.min(1, err * 2.4)), 1);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    });
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.atMarket()), { timeout: 10_000 })
      .toBe(false);
  });

  test('she can park at the market and shop on foot', async ({ page }) => {
    await load(page, makeSave(rich));
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.board());
    await driveToMarket(page);
    expect(await page.evaluate(() => window.Farm3DScene.alight())).toBe(true);

    /* Getting out used to throw her home. Her walk is clamped to the farm,
       and the clamp was one box applied to every step, so her first step out
       of the car at the market snapped her twenty-seven units back to the
       southern fence. The square is a second place she is allowed to stand. */
    const parked = await page.evaluate(() => window.Farm3DScene.farmerAt());
    await page.evaluate(async () => {
      window.Farm3DScene.drive(0.7, 0.7);
      await new Promise((r) => setTimeout(r, 1200));
      window.Farm3DScene.drive(0, 0);
    });
    const walked = await page.evaluate(() => window.Farm3DScene.farmerAt());
    const m = await page.evaluate(() => window.Farm3DScene.market());

    expect(Math.hypot(parked.x - m.x, parked.z - m.z)).toBeLessThanOrEqual(m.radius);
    expect(Math.hypot(walked.x - m.x, walked.z - m.z)).toBeLessThanOrEqual(m.radius);
    expect(await page.evaluate(() => window.Farm3DScene.atMarket())).toBe(true);
  });

  test('a barn cannot be built from the farm either', async ({ page }) => {
    await load(page, makeSave({
      coins: 20000, unlockedAchievements: [...ACHIEVEMENT_IDS],
    }));
    await ready(page);
    await market(page);

    await expect(page.locator('#barnList .barn-card').nth(0).locator('.barn-btn')).toBeDisabled();
    await page.evaluate(() => buyBarn('small'));
    expect((await readSave(page)).barn).toBeNull();
  });
});

test.describe('the edges of the world, and the car left in it', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };

  /* Steers the car at a point in a straight line, ignoring the roads. Used
     to push at the edges rather than to get anywhere. */
  const driveAt = (page, tx, tz, ms) => page.evaluate(async ([x, z, cap]) => {
    const s = window.Farm3DScene;
    if (!s.atWheel()) s.board();
    const t0 = performance.now();
    await new Promise((done) => {
      const tick = () => {
        const c = s.car();
        if (Math.hypot(c.x - x, c.z - z) < 3 || performance.now() - t0 > cap) {
          s.drive(0, 0); done(); return;
        }
        const wrap = (a) => {
          let v = a;
          while (v > Math.PI) v -= Math.PI * 2;
          while (v < -Math.PI) v += Math.PI * 2;
          return v;
        };
        const err = wrap(Math.atan2(x - c.x, z - c.z) - c.heading);
        s.drive(Math.max(-1, Math.min(1, -err * 2.4)), -1);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return s.car();
  }, [tx, tz, ms]);

  test('the car cannot be driven off the edge of the world', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);

    /* There was nothing stopping it. Driving due east off every road ran
       to x 172 against a terrain that stops at 46, and what the player saw
       was a car hanging in an empty blue sky with no ground under it and
       no clue which way home was.

       Due east used to be the way to ask, and it was the obvious heading
       because there was nothing in that direction — nothing was in *any*
       direction, which was the bug being fixed. The trees are solid now,
       and a ray cast over 72 headings out of the pull-in says **no straight
       line from here reaches the east or west edge at all**: a trunk stops
       every one of them. Two headings still reach the southern edge.

       That is a real change to the map and not a thing to paper over, so
       the test asks the question in two pieces instead of one. The rule is
       checked where the rule lives — just outside the modelled ground is
       somewhere the car may not be, on all four sides — and the drive is
       kept, aimed down a line that still runs out to an edge, to prove the
       rule holds against a car actually arriving at it.

       The second piece is what the old single assertion was really worth:
       the car stops *against* the edge rather than creeping through it. */
    const edge = await page.evaluate(() => window.Farm3DScene.worldEdge());

    const verdict = await page.evaluate((e) => {
      const s = window.Farm3DScene;
      return {
        outside: [[e + 0.6, 0], [-e - 0.6, 0], [0, e + 0.6], [0, -e - 0.6]]
          .map(([x, z]) => s.carBlockedAt(x, z)),
        /* And the ground just inside is not blocked by the edge itself —
           otherwise "blocked past the edge" would pass on a map where
           everything is blocked. Three of the four, because the fourth has
           the city standing on it; and south of the market, not of its stall. */
        inside: [[e - 0.6, 0], [-e + 0.6, 0], [20, e - 0.6]]
          .map(([x, z]) => s.carBlockedAt(x, z)),
      };
    }, edge);
    expect(verdict.outside, 'past the edge is off limits on every side')
      .toEqual([true, true, true, true]);
    expect(verdict.inside, 'but the ground just inside it is not')
      .toEqual([false, false, false]);

    /* Where to drive at it from is found, not remembered. The first
       version aimed south-east out of the pull-in down the one heading a
       ray cast had found clear; the Farm City signs put a fingerpost on that
       line. The second drove to the end of the town road and cast rays from
       there; the City Hall and its square then closed every line from it,
       as §41 of the art bible said they would. No road end in the game faces
       open ground to the edge any more — the map is full, which is the town
       working — so the car is put at the end of High Street facing east,
       which is the line §43 left open past the City Hall's steps, and the
       rays are cast from there. The widest clear fan within a right angle of
       that heading is the one it takes. It still has to drive there and stop
       against the edge, which is the rule this is about. */
    await page.evaluate(() => window.Farm3DScene.board());
    const street = await page.evaluate(() => window.Farm3DScene.roadNetwork()
      .find((r) => r.id === 'high-street').pts);
    const [ex, ez] = street[street.length - 1];
    expect(await page.evaluate(([x, z]) => window.Farm3DScene.putCarAt(x, z, Math.PI / 2), [ex, ez]))
      .toBe(true);
    const parked = await page.evaluate(() => window.Farm3DScene.car());
    const fan = await page.evaluate(([c, e]) => {
      const s = window.Farm3DScene;
      const reaches = (deg) => {
        const th = deg * Math.PI / 180;
        for (let t = 0; t < 120; t += 0.25) {
          const x = c.x + Math.sin(th) * t;
          const z = c.z + Math.cos(th) * t;
          if (Math.abs(x) > e - 0.5 || Math.abs(z) > e - 0.5) return true;
          if (s.carBlockedAt(x, z)) return false;
        }
        return false;
      };
      const h = c.heading * 180 / Math.PI;
      let best = { from: 0, width: 0 };
      let run = null;
      for (let d = -90; d <= 91; d += 1) {
        if (d <= 90 && reaches(h + d)) { run ??= d; continue; }
        if (run !== null && d - run > best.width) best = { from: run, width: d - run };
        run = null;
      }
      return { width: best.width, heading: h + best.from + best.width / 2 };
    }, [parked, edge]);
    expect(fan.width, 'some line from the end of High Street still reaches the edge')
      .toBeGreaterThanOrEqual(10);

    const th = fan.heading * Math.PI / 180;
    const car = await driveAt(page, parked.x + Math.sin(th) * 300, parked.z + Math.cos(th) * 300, 25_000);
    expect(Math.abs(car.x)).toBeLessThanOrEqual(edge + 0.01);
    expect(Math.abs(car.z)).toBeLessThanOrEqual(edge + 0.01);
    // Stopped against it rather than creeping through.
    expect(Math.max(Math.abs(car.x), Math.abs(car.z))).toBeGreaterThan(edge - 2);
  });

  test('she cannot walk off it either', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);

    /* The walk circles are hand placed and two of them overhang the
       ground: the market square's reaches z 47.3 and the villa's x 49.3.
       Driving to the market and walking north used to put her feet past
       the last triangle of terrain. */
    const edge = await page.evaluate(() => window.Farm3DScene.worldEdge());
    const market = await page.evaluate(() => window.Farm3DScene.market());
    await driveAt(page, market.x, market.z, 45_000);
    await page.evaluate(() => window.Farm3DScene.alight());

    const at = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      // Hard at the far side of the square, for longer than it takes.
      s.drive(0, -1);
      await new Promise((r) => setTimeout(r, 4000));
      s.drive(0, 0);
      return s.farmerAt();
    });
    expect(Math.abs(at.z)).toBeLessThanOrEqual(edge + 0.01);
  });

  test('parking out in the country does not strand the car', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* The trap this closes. She could get out anywhere, but the only
       ground her feet were allowed on was the farm and the places at the
       ends of the roads — so one step from a car parked halfway down the
       market road teleported her ten and a half units back to the field,
       leaving the car eleven units outside anywhere she could walk. On
       foot it was gone for good.

       The car is put down there rather than driven. Driven, at the frame
       rate a loaded CI runner manages, the steering looped it round the
       yard and left it stalled at (6.4, 4.6), measured, still on the farm:
       parked there, the farm is her ground, she walked 6.7 from the car,
       and the test failed on a car that had never left home. This spot on
       the road is 13.7 off the farm and 9.5 off the market's ground, so the
       circle round the car is the only ground she has. */
    const put = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const road = s.roadNetwork().find((n) => n.id === 'market').pts;
      const off = (p) => Math.hypot(p[0] - 16, p[1] - 23.6);
      const i = road.reduce((best, p, j) => (off(p) < off(road[best]) ? j : best), 0);
      const [x, z] = road[i];
      const [nx, nz] = road[i + 1];
      return s.putCarAt(x, z, Math.atan2(nx - x, nz - z)) && s.board();
    });
    expect(put).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.alight())).toBe(true);
    const parked = await page.evaluate(() => window.Farm3DScene.car());

    const walked = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const from = s.farmerAt();
      const t0 = performance.now();
      s.drive(0.7, 0.7);
      await new Promise((r) => setTimeout(r, 1500));
      s.drive(0, 0);
      const to = s.farmerAt();
      return {
        jumped: Math.hypot(to.x - from.x, to.z - from.z),
        // What a walk could actually cover in the time it took.
        couldWalk: s.walkSpeed() * ((performance.now() - t0) / 1000),
        to,
      };
    });

    /* No teleport, stated as the thing that makes it one: she never
       covered more ground than her own legs could. The bug moved her 10.6
       units in half a second, which is four times a walk. */
    expect(walked.jumped).toBeLessThanOrEqual(walked.couldWalk * 1.1);
    // And she is still beside the car, so she can drive it home.
    const radius = await page.evaluate(() => window.Farm3DScene.parkedRadius());
    expect(Math.hypot(walked.to.x - parked.x, walked.to.z - parked.z))
      .toBeLessThanOrEqual(radius);
    expect(await page.evaluate(() => window.Farm3DScene.board())).toBe(true);
  });

  test('a car parked just short of the town, or of the farm, can be walked back to', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    /* Where the ground round a parked car meets the town's or the farm's,
       she can walk from one to the other and back. The regions used to be
       taken one at a time: with the car on the city road three units short
       of town she could walk up into it and then not back — held 3.2 from
       the car against a reach of 2.35 — and with the car just past the
       farm's fence she was penned in the circle round it, the field a step
       away. Each step is clamped from the last, the way her feet are. */
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const city = s.roadNetwork().find((n) => n.id === 'city').pts;
      const near = (z) => city.reduce((a, p) => (Math.abs(p[1] - z) < Math.abs(a[1] - z) ? p : a));
      const walk = (from, [tx, tz]) => {
        let at = { ...from };
        for (let i = 0; i < 800; i += 1) {
          const dx = tx - at.x;
          const dz = tz - at.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.05) break;
          const k = Math.min(0.1, d) / d;
          at = s.walkClamp(at.x, at.z, at.x + dx * k, at.z + dz * k);
        }
        return at;
      };
      const out = {};
      const town = near(s.town().maxZ + 2.5);
      out.parkedTown = s.putCarAt(town[0], town[1], 0);
      const besideTown = { x: town[0] + 1.7, z: town[1] };
      const inTown = walk(besideTown, [besideTown.x, -24]);
      const backTown = walk(inTown, [town[0] + 1, town[1]]);
      out.town = { inTown, back: Math.hypot(backTown.x - town[0], backTown.z - town[1]) };

      const fence = near(s.roam().minZ - 2);
      out.parkedFence = s.putCarAt(fence[0], fence[1], 0);
      const field = [5, -10];
      const there = walk({ x: fence[0] + 1.7, z: fence[1] }, field);
      out.field = Math.hypot(there.x - field[0], there.z - field[1]);
      return out;
    });
    expect(r.parkedTown).toBe(true);
    expect(r.parkedFence).toBe(true);
    // Into town...
    expect(r.town.inTown.z).toBeLessThan(-23.5);
    // ...and back within reach of the door handle: REACH plus the car's 1.4.
    expect(r.town.back).toBeLessThan(2.3);
    // And from beside a car left past the fence, into the field.
    expect(r.field).toBeLessThan(0.1);
  });

  test('the tractor quickens her legs without turning them into a windmill',
    async ({ page }) => {
      await load(page, makeSave({ coins: 9000 }));
      await ready(page);
      await page.evaluate(() => window.Farm3DBridge.setCityOpen(true));

      /* Run up, and looked at when her legs have come to it: they go by how fast she is going, and
         not by how fast she could, and they take a third of a second over it. Pictures of her own,
         and not those that the machine has time for: as many as sixty in a second, and as few as
         that each of them takes longer than half of one. (With so few her legs stood still.)
         Seventeen metres on there is a wall, and so she is put back each time. */
      const PICTURES = [1 / 60, 1 / 20, 0.3, 0.6];
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.walkClipRate())).not.toBeNull();
      const read = () => page.evaluate((all) => {
        const s = window.Farm3DScene;
        window.runsFrom ??= s.farmerAt();
        return {
          speed: s.walkSpeed(),
          runs: all.map((dt) => {
            s.putFarmerAt(window.runsFrom.x, window.runsFrom.z, Math.PI);
            s.pushOn(0, -1, 1.5, dt, true);
            return { rate: s.walkClipRate(), went: s.onFoot().speed };
          }),
        };
      }, PICTURES);

      const before = await read();
      await page.evaluate(() => {
        for (let i = 0; i < 3; i += 1) buyUpgrade('tractor');
      });
      expect(await page.evaluate(() => state.upgrades.tractor)).toBe(3);
      const after = await read();

      for (const r of [before, after]) for (const one of r.runs) expect(one.went).toBeGreaterThan(r.speed * 0.95);
      // She is genuinely faster...
      expect(after.speed).toBeGreaterThan(before.speed * 1.4);
      /* ...and her legs go faster too, but not in proportion. The clip is
         one second of two steps, so the playback rate is steps per second
         halved: matching the ground exactly at this speed is 2.34, which
         is 4.7 steps a second, and §34 measured 5.5 and called it a
         cartoon. Past her own pace the rate follows the square root, which
         trades a little foot slide for legs that still read as running. */
      PICTURES.forEach((dt, i) => {
        const [was, is] = [before.runs[i].rate, after.runs[i].rate];
        expect(was, `${dt} s to a picture`).toBeCloseTo(before.speed / 2.6, 1);
        expect(is, `${dt} s to a picture`).toBeGreaterThan(was * 1.12);
        expect(is, `${dt} s to a picture`).toBeLessThan(2);
      });
    });
});

test.describe('the tool merchants are in the city', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await page.waitForFunction(
      () => window.Farm3DScene.atCity() !== null, null, { timeout: 15_000 },
    );
    await toOldFarm(page);
  };
  const rich = { coins: 9000 };
  const cityTab = (page) => page.locator('.tab-btn[data-tab="city"]').click();
  /* By data-tab rather than by name: the City tab's own list contains a
     "Market Contacts" upgrade, so a /Market/ role query matches two things
     the moment this tab has been rendered once. */
  const marketTab = (page) => page.locator('.tab-btn[data-tab="market"]').click();
  const toolBtn = (page, name) => page.locator('#upgradeList .upgrade-item')
    .filter({ hasText: name }).getByRole('button');

  /* To Hardware & Feed, where the tools are sold — by the town road, which
     forks off the city road beside the farm and climbs to High Street's
     east end five units from the shop. Not up the city road and along High
     Street: the city road comes into the square heading west and High
     Street runs east out of it, so that way is a hairpin for a car that
     turns on an eight-unit circle, and at the frame rate CI renders at the
     steering lost it — one run circling in the square, one round the back
     of the terrace. A driver would take the town road, so the test does. */
  const driveToCity = (page) => page.evaluate(async () => {
    const s = window.Farm3DScene;
    // Outside Hardware & Feed's door, which is where she gets out.
    const door = s.shopDoors().find((d) => d.id === 'hardware').outside;
    const shop = { x: door.x, z: door.z, radius: 6.5 };
    s.board();
    const started = performance.now();
    // Latched — see the properties' version of this helper for the frame
    // rate that makes a per-frame decision miss the junction entirely.
    const chain = ['market', 'city', 'town-road'];
    /* Starting from whichever road it is already on, so a drive that
       stopped in the square carries on along High Street rather than going
       back to the farm to begin again. */
    let leg = 0;
    const c0 = s.car();
    chain.forEach((id, i) => { if (s.onRoute(id, c0.x, c0.z).distance < 3) leg = i; });
    await new Promise((resolve) => {
      const tick = () => {
        const c = s.car();
        /* Within four units of the shop's door, or at the end of the town
           road, 6.5 from it — near enough to walk. The counter used
           to be a circle 6.5 across on the pavement, and the car had to stop
           well inside it; it is inside the shop now, so all this has to do
           is park. */
        const there = Math.hypot(c.x - shop.x, c.z - shop.z) < shop.radius * 0.6
          || (chain[leg] === 'town-road' && s.onRoute('town-road', c.x, c.z).along > 0.97);
        /* Braked to a stop once there, rather than let go: at the frame
           rate CI renders at, a car let go at speed in front of the shop
           rolled on past it, and on one run carried on to the end of the
           street. */
        if (there || performance.now() - started > 110_000) {
          /* Brake while it is rolling forward at any pace, then let it coast
             the last of the way to a standstill. Not the brake all the way:
             the same pull on the stick is reverse once the car is nearly
             stopped, and at two frames a second one frame of braking takes
             it from walking pace to backing out of the shop's radius. */
          if (Math.abs(c.speed) > 0.05 && performance.now() - started < 118_000) {
            s.drive(0, c.speed > 1 ? 1 : 0);
            requestAnimationFrame(tick);
            return;
          }
          s.drive(0, 0); resolve(); return;
        }
        const next = chain[leg + 1];
        if (next && s.onRoute(next, c.x, c.z).distance < 8) leg += 1;
        const id = chain[leg];
        const here = s.onRoute(id, c.x, c.z);
        const near = s.routePointAt(id, Math.min(1, here.along + 0.03));
        const far = s.routePointAt(id, Math.min(1, here.along + 0.09));
        const wrap = (a) => {
          let v = a;
          while (v > Math.PI) v -= Math.PI * 2;
          while (v < -Math.PI) v += Math.PI * 2;
          return v;
        };
        const err = wrap(Math.atan2(near.x - c.x, near.z - c.z) - c.heading);
        const bend = Math.abs(wrap(Math.atan2(far.x - c.x, far.z - c.z) - c.heading));
        /* Never more than six-tenths of full speed on this drive, the
           longest in the suite. At the frame rate CI renders at, a car at
           full speed moves three or four units between frames — further
           than the point a little ahead it is steering for — and on one run
           it left the city road on a bend at eleven units a second and spent
           the rest of the test against the barn. */
        const pace = Math.min(0.6, bend > 0.45 ? 0.25 : (bend > 0.22 ? 0.6 : 1));
        s.drive(Math.max(-1, Math.min(1, -err * 2.4)), c.speed > pace * 12 ? 0.35 : -1);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return s.car();
  });

  test('the city road runs there, and High Street runs east out of the square',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      const { roads, city, market } = await page.evaluate(() => ({
        roads: window.Farm3DScene.roads(),
        city: window.Farm3DScene.city(),
        market: window.Farm3DScene.market(),
      }));

      const lane = roads.find((r) => r.id === 'city');
      const marketRoad = roads.find((r) => r.id === 'market');
      // It branches off the market road rather than starting in a field...
      expect(Math.min(...marketRoad.points.map(
        ([x, z]) => Math.hypot(x - lane.start.x, z - lane.start.z),
      ))).toBeLessThan(1);
      // ...and it finishes in the square.
      expect(Math.hypot(lane.end.x - city.x, lane.end.z - city.z))
        .toBeLessThan(city.radius);
      /* The longest drive in the game — measured as the journey, not as the
         branch. The lane alone is 59 units against the market road's 64, so
         comparing those two says the opposite of the truth: the lane starts
         a third of the way down the market road, and what the player drives
         is the sum. */
      const junction = await page.evaluate(
        ([x, z]) => window.Farm3DScene.onRoute('market', x, z).along,
        [lane.start.x, lane.start.z],
      );
      const toCity = marketRoad.length * junction + lane.length;
      expect(toCity).toBeGreaterThan(marketRoad.length);

      /* High Street replaced the square's old cross street, which went
         nowhere by design. This one goes somewhere: it starts in the square
         and runs east the length of the town, and all of it is on the
         levelled ground rather than riding over the hills. */
      const street = roads.find((r) => r.id === 'high-street');
      expect(Math.hypot(street.start.x - city.x, street.start.z - city.z))
        .toBeLessThan(city.radius);
      expect(street.end.x - city.x).toBeGreaterThan(30);
      const heights = await page.evaluate(
        (pts) => pts.map(([x, z]) => window.Farm3DScene.groundAt(x, z)),
        street.points,
      );
      for (const h of heights) expect(Math.abs(h)).toBeLessThan(1e-6);
      // And the city is somewhere else entirely from the market.
      expect(Math.hypot(city.x - market.x, city.z - market.z))
        .toBeGreaterThan(city.radius + market.radius);
    });

  test('the tools are on the City tab and shut from the farm', async ({ page }) => {
    await load(page, makeSave(rich));
    await ready(page);
    await cityTab(page);

    expect(await page.evaluate(() => window.Farm3DScene.atCity())).toBe(false);

    const btn = toolBtn(page, 'Sprinkler');
    await expect(btn).toBeDisabled();
    // The price is still shown. A shut shop should say "not here", not "not
    // for you" — the drive is a decision and it needs a number.
    await expect(btn).toContainText('120');
    await expect(page.locator('#cityNote')).toBeVisible();

    // And the rule holds below the button, which is the half that matters.
    const before = await page.evaluate(() => state.coins);
    await page.evaluate(() => buyUpgrade('sprinkler'));
    expect(await page.evaluate(() => state.upgrades.sprinkler)).toBe(0);
    expect(await page.evaluate(() => state.coins)).toBe(before);
  });

  test('the two shops are separate places', async ({ page }) => {
    /* The whole point of the split. Standing in one square must not open the
       other's counter — otherwise there are two tabs and one shop, and the
       drive to either is decoration. */
    test.slow();
    await load(page, makeSave(rich));
    await ready(page);

    await driveToCity(page);
    /* Parked outside is not shopping — the tools are sold over the
       counter, inside. Out of the car, into the shop, up to the counter. */
    expect(await page.evaluate(() => window.Farm3DScene.atCity())).toBe(false);
    await page.evaluate(() => {
      const s = window.Farm3DScene;
      s.alight();
      s.enter('hardware');
      const counter = s.interior().counter;
      s.putFarmerAt(counter.x, counter.z);
    });
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.atCity()),
      { timeout: 10_000 }).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.atMarket())).toBe(false);

    // The tools are for sale here...
    await cityTab(page);
    await expect(toolBtn(page, 'Sprinkler')).toBeEnabled();
    await expect(page.locator('#cityNote')).toBeHidden();
    await toolBtn(page, 'Sprinkler').click();
    expect(await page.evaluate(() => state.upgrades.sprinkler)).toBe(1);

    // ...and the barns, which are the market's, are not.
    await marketTab(page);
    await expect(page.locator('#barnList .barn-card').nth(0).locator('.barn-btn'))
      .toBeDisabled();
  });

  test('the tractor makes her faster and the pesticide keeps crops longer',
    async ({ page }) => {
      await load(page, makeSave(rich));
      await ready(page);

      /* Both of these are cards that claim a number, and a card claiming a
         number the game does not apply is the easiest bug in a shop to
         ship. Each is measured against the thing it says it changes. */
      const before = await page.evaluate(() => ({
        walk: window.Farm3DScene.walkSpeed(),
        spoil: cropSpoilMs(),
      }));

      await page.evaluate(() => window.Farm3DBridge.setCityOpen(true));
      await page.evaluate(() => { buyUpgrade('tractor'); buyUpgrade('pesticide'); });

      const after = await page.evaluate(() => ({
        walk: window.Farm3DScene.walkSpeed(),
        spoil: cropSpoilMs(),
        tractor: state.upgrades.tractor,
        pesticide: state.upgrades.pesticide,
      }));

      expect(after.tractor).toBe(1);
      expect(after.pesticide).toBe(1);
      // 15% per level on the walk, 25% on the keeping.
      expect(after.walk).toBeCloseTo(before.walk * 1.15, 3);
      expect(after.spoil).toBeCloseTo(before.spoil * 1.25, 3);
    });

  test('a save from before the city has the new tools at zero', async ({ page }) => {
    /* No migration needed and none written — the sanitiser walks
       UPGRADE_ORDER, so a key the save has never heard of defaults to zero
       on its own. This is here to hold that true rather than to fix
       anything. */
    const old = makeSave({ coins: 500 });
    old.upgrades = { sprinkler: 2, feed: 1, fertiliser: 0, contacts: 0 };
    await load(page, old);

    const saved = (await readSave(page)).upgrades;
    expect(saved.tractor).toBe(0);
    expect(saved.pesticide).toBe(0);
    // ...and the levels that were there are untouched.
    expect(saved.sprinkler).toBe(2);
    expect(saved.feed).toBe(1);
  });
});

test.describe('the two properties at the ends of the lanes', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };
  const rich = { coins: 60_000, seenHomes: {} };
  const dreamTab = (page) => page.getByRole('button', { name: /Dream/ }).click();
  const card = (page, i) => page.locator('.dream-card').nth(i);

  /* Drives the whole way out, following the market road to the junction and
     then the branch. The same steering the market errand's helper uses —
     look a little way ahead, turn towards it, lift off for the bends — with
     one addition: which route to read is chosen by which one the car is
     actually near, because a branch is only the right thing to follow once
     you are on it. */
  const driveTo = (page, key) => page.evaluate(async (k) => {
    const s = window.Farm3DScene;
    const site = s.dreamSites()[k];
    s.board();
    const started = performance.now();
    /* Latched, and the latch is the difference between this steering
       working and it driving to the market by mistake.

       Which route to follow was decided fresh each frame by "am I within
       six units of the branch". On a software rasteriser managing three
       frames a second the car covers four to six units *between samples*,
       so it can be nine units before the junction on one frame and three
       past it on the next and never once see the branch — then carry
       serenely on to the market and fail sixty-eight units from where it
       was sent. Once it has seen the branch it commits. */
    let onBranch = false;
    await new Promise((resolve) => {
      const tick = () => {
        const c = s.car();
        if (Math.hypot(c.x - site.x, c.z - site.z) < site.radius * 0.5
          || performance.now() - started > 60_000) { s.drive(0, 0); resolve(); return; }
        if (!onBranch && s.onRoute(k, c.x, c.z).distance < 8) onBranch = true;
        const id = onBranch ? k : 'market';
        const here = s.onRoute(id, c.x, c.z);
        const near = s.routePointAt(id, Math.min(1, here.along + 0.03));
        const far = s.routePointAt(id, Math.min(1, here.along + 0.09));
        const wrap = (a) => {
          let v = a;
          while (v > Math.PI) v -= Math.PI * 2;
          while (v < -Math.PI) v += Math.PI * 2;
          return v;
        };
        const err = wrap(Math.atan2(near.x - c.x, near.z - c.z) - c.heading);
        const bend = Math.abs(wrap(Math.atan2(far.x - c.x, far.z - c.z) - c.heading));
        const pace = bend > 0.45 ? 0.25 : (bend > 0.22 ? 0.6 : 1);
        s.drive(Math.max(-1, Math.min(1, -err * 2.4)), c.speed > pace * 12 ? 0.35 : -1);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return s.car();
  }, key);

  /* Walks her at a spot on foot. The stick is read in the camera's frame,
     not the world's, so a world direction has to be rotated into it — which
     matters here and nowhere else in this file, because this is the only
     walk that happens after a drive has swung the camera round behind the
     car. Fed the raw direction, she sets off at whatever angle the shot
     happens to be at. */
  const walkAt = (page, tx, tz, ms = 8000) => page.evaluate(async ([x, z, cap]) => {
    const s = window.Farm3DScene;
    const t0 = performance.now();
    await new Promise((done) => {
      const tick = () => {
        const a = s.farmerAt();
        const dx = x - a.x;
        const dz = z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4 || performance.now() - t0 > cap) { s.drive(0, 0); done(); return; }
        const yaw = s.cameraYaw();
        const wx = dx / d;
        const wz = dz / d;
        s.drive(wx * Math.cos(yaw) - wz * Math.sin(yaw), wx * Math.sin(yaw) + wz * Math.cos(yaw));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return s.farmerAt();
  }, [tx, tz, ms]);

  test('there are seven roads, and every lane branches off the road it leaves',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      const roads = await page.evaluate(() => window.Farm3DScene.roads());
      /* Seven ribbons: the market road, four lanes branching off it, and
         Farm City's two — High Street, and the town road that forks off the
         city road and arrives at High Street's east end. The two in town are
         tested with the signs, below, and what is at the end of the one to
         Khoni is in khoni.spec.js. */
      expect(roads.map((r) => r.id).sort())
        .toEqual(['city', 'high-street', 'house', 'khoni', 'market', 'town-road', 'villa']);

      const market = roads.find((r) => r.id === 'market');
      const sites = await page.evaluate(() => window.Farm3DScene.dreamSites());

      for (const key of ['house', 'villa']) {
        const lane = roads.find((r) => r.id === key);
        /* A branch, not a ribbon lying in a field: it starts on the road it
           leaves, so the network is one thing you can drive around rather
           than three you have to be teleported between. */
        const startsOnMarketRoad = Math.min(...market.points.map(
          ([x, z]) => Math.hypot(x - lane.start.x, z - lane.start.z),
        ));
        expect(startsOnMarketRoad).toBeLessThan(1);

        // ...and it finishes at the place it is named after.
        const site = sites[key];
        expect(Math.hypot(lane.end.x - site.x, lane.end.z - site.z))
          .toBeLessThan(site.radius);
      }
      const khoni = roads.find((r) => r.id === 'khoni');
      expect(Math.min(...market.points.map(([x, z]) => Math.hypot(x - khoni.start.x, z - khoni.start.z))))
        .toBeLessThan(1);
    });

  test('nothing solid stands in any lane', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* A tree or a wall in the carriageway is a drive that ends against an
       invisible obstacle halfway out. The cottage lane was first laid with
       its last few metres inside the cottage's own collision box, which is
       exactly this failure at the one point the player is most invested. */
    const worst = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const { boxes, posts } = s.solids();
      const out = {};
      /* Every ribbon but the market road, whose own clearance is zero by
         design — the car is parked on it at the pull-in. */
      for (const lane of s.roads().filter((r) => r.id !== 'market')) {
        let nearest = Infinity;
        for (const [x, z] of lane.points) {
          for (const b of boxes) {
            const dx = Math.max(b.minX - x, 0, x - b.maxX);
            const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
            nearest = Math.min(nearest, Math.hypot(dx, dz));
          }
          for (const p of posts) nearest = Math.min(nearest, Math.hypot(x - p.x, z - p.z) - p.r);
        }
        out[lane.id] = nearest;
      }
      return out;
    });

    // Half the road's width plus the car's own radius, and a little over.
    for (const [lane, d] of Object.entries(worst)) {
      expect(d, `${lane} lane passes ${d.toFixed(2)} from a solid`).toBeGreaterThan(2.5);
    }
  });

  for (const key of ['house', 'villa']) {
    test(`she can drive out to the ${key}, look at it, and not get in`,
      async ({ page }) => {
        test.slow();
        await load(page, makeSave(rich));
        await ready(page);

        expect((await readSave(page)).seenHomes[key]).toBeUndefined();

        const car = await driveTo(page, key);
        const sites = await page.evaluate(() => window.Farm3DScene.dreamSites());
        const site = sites[key];
        expect(Math.hypot(car.x - site.x, car.z - site.z)).toBeLessThan(site.radius);

        // Arriving is what records the viewing; nothing else does.
        await expect.poll(async () => (await readSave(page)).seenHomes[key],
          { timeout: 10_000 }).toBe(true);

        /* Out of the car and round the grounds. Two things are being held
           here at once: she may walk about — getting out at a place the
           farm's own walk box does not cover used to snap her home — and
           she may not get inside, because the whole promise is that you go
           and look at what you cannot afford yet. */
        await page.evaluate(() => window.Farm3DScene.alight());
        const house = await page.evaluate((k) => {
          const s = window.Farm3DScene;
          const dream = s.dreamSites()[k];
          return s.solids().boxes
            .filter((b) => b.id === 'house')
            .map((b) => ({ ...b, d: Math.hypot((b.minX + b.maxX) / 2 - dream.x, (b.minZ + b.maxZ) / 2 - dream.z) }))
            .sort((a, b) => a.d - b.d)[0];
        }, key);

        const middle = { x: (house.minX + house.maxX) / 2, z: (house.minZ + house.maxZ) / 2 };
        const at = await walkAt(page, middle.x, middle.z, 9000);
        expect(Math.hypot(at.x - site.x, at.z - site.z)).toBeLessThan(site.radius + 0.5);
        const inside = at.x > house.minX && at.x < house.maxX
          && at.z > house.minZ && at.z < house.maxZ;
        expect(inside, `she walked into the ${key}`).toBe(false);
      });
  }

  test('the card asks her to go and look before it will sell', async ({ page }) => {
    await load(page, makeSave(rich));
    await dreamTab(page);

    for (const i of [0, 1]) {
      await expect(card(page, i).locator('.dream-visit')).toHaveClass(/unseen/);
      await expect(card(page, i).locator('.dream-btn')).toBeDisabled();
      await expect(card(page, i).locator('.dream-btn')).toHaveText(/see it first/i);
    }
    // The directions are on the card, so "go and look" is an instruction
    // rather than a riddle.
    await expect(card(page, 0).locator('.dream-visit')).toContainText(/lane|road/i);
  });

  test('having seen it, the card sells it and says what she saw', async ({ page }) => {
    await load(page, makeSave({ ...rich, seenHomes: { house: true } }));
    await dreamTab(page);

    await expect(card(page, 0).locator('.dream-visit')).toHaveClass(/seen/);
    await expect(card(page, 0).locator('.dream-btn')).toBeEnabled();
    await expect(card(page, 0).locator('.dream-btn')).toHaveText(/Buy the Country House/);

    // The other one is untouched: they are separate journeys.
    await expect(card(page, 1).locator('.dream-visit')).toHaveClass(/unseen/);
    await expect(card(page, 1).locator('.dream-btn')).toBeDisabled();
  });

  test('the rule holds when the button is gone round', async ({ page }) => {
    await load(page, makeSave(rich));

    /* The disabled button is a courtesy; the refusal inside buyDreamHome is
       the rule. This one matters more than most — it is the purchase that
       ends the run, and it is irreversible. */
    const before = await coins(page);
    await page.evaluate(() => buyDreamHome('villa'));
    const save = await readSave(page);
    expect(save.dreamHome).toBeNull();
    expect(save.coins).toBe(before);
  });

  test('a save from before the lanes existed has seen neither', async ({ page }) => {
    /* No amnesty here, unlike the pasture, and the difference is what is at
       stake: the pasture migration exists because shipping it naively would
       have taken a herd's home away. This takes nothing away — both
       properties are still for sale at the same price — and adds a drive to
       a place that did not exist before. Being asked to go and look is the
       feature. */
    const old = makeSave({ coins: 60_000 });
    delete old.seenHomes;
    await load(page, old);
    expect((await readSave(page)).seenHomes).toEqual({});
  });
});

test.describe('the garage is a place, not a prop', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await page.evaluate(() => window.Farm3DScene.stockReady());
  };
  const garage = (page) => page.evaluate(() => window.Farm3DScene.garage());

  /* Walks her to a point and stops when she gets there, rather than driving
     for a guessed number of seconds — the same shape the market errand uses,
     and for the same reason: how long the walk takes depends on what she has
     to go round.

     The stick is pushed no further than the last step says will do. Pushed all
     the way, a machine that takes a second and more over a picture had her
     past the place and back past it until the time was up. */
  const walkTo = (page, tx, tz, ms = 12_000) => page.evaluate(async ([x, z, cap]) => {
    const s = window.Farm3DScene;
    const t0 = performance.now();
    let [was, pushed] = [s.yardAt(), 0];
    await new Promise((done) => {
      const tick = () => {
        const a = s.yardAt();
        const dx = x - a.x;
        const dz = z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35 || performance.now() - t0 > cap) { s.drive(0, 0); done(); return; }
        const step = pushed ? Math.hypot(a.x - was.x, a.z - was.z) / pushed : 0;
        pushed = Math.max(0.2, Math.min(1, d / Math.max(step, 0.01)));
        was = a;
        s.driveInYard((dx / d) * pushed, (dz / d) * pushed);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return s.yardAt();
  }, [tx, tz, ms]);

  /** In front of its door, which is a walk through half the plot from the beds. */
  const atTheDoor = async (page) => {
    const { door } = await garage(page);
    expect(await page.evaluate(([x, z]) => window.Farm3DScene.putHerAt(...window.Farm3DScene.yardPoint(x, z)), [door.x, door.z + 1.2])).toBe(true);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  };

  test('she can walk in through the door, and not through the walls',
    async ({ page }) => {
      test.slow();
      await load(page, makeSave());
      await ready(page);
      await atTheDoor(page);

      const b = await garage(page);
      // Five walls, not one bounding box — which is the difference between a
      // building and a building you can go into.
      expect(b.walls).toBe(5);
      expect(b.indoors).toBe(false);

      // In through the doorway, which is the one gap in the front of it.
      const inside = await walkTo(page, b.door.x, (b.inside.minZ + b.inside.maxZ) / 2);
      expect(inside.x).toBeGreaterThan(b.inside.minX);
      expect(inside.x).toBeLessThan(b.inside.maxX);
      expect(inside.z).toBeGreaterThan(b.inside.minZ);
      expect(inside.z).toBeLessThan(b.inside.maxZ);
      expect((await garage(page)).indoors).toBe(true);

      /* And now the half of the claim that is easy to lose: the walls still
         stop her. Hiding a wall so the camera can see in, and then finding
         she can stroll out through the hidden one, would be a worse bug than
         not being able to see in at all — so she is driven hard at the back
         wall and has to still be indoors afterwards. */
      await walkTo(page, b.door.x, b.inside.minZ - 4, 4000);
      const after = await page.evaluate(() => window.Farm3DScene.yardAt());
      expect(after.z).toBeGreaterThan(b.inside.minZ - 0.6);
      expect((await garage(page)).indoors).toBe(true);
    });

  /** Her on foot, or the car with her in it, somewhere on the plot's own plan. */
  const put = (page, what, x, z, turned = 0) => page.evaluate(([w, a, b, t]) => {
    const s = window.Farm3DScene;
    const p = s.planAt(a, b);
    const to = s.yardPoint(p.x, p.z);
    const yaw = s.nino7().lot.yaw + t;
    return w === 'car' ? s.putCarAt(...to, yaw) : s.putHerAt(...to, yaw);
  }, [what, x, z, turned]);

  /* They swing a little with every picture, seventeen from shut to open: more
     than five seconds, on a machine that makes three in one. */
  const SWING = { timeout: 25_000 };

  test('its doors stand open by day, are shut at night, and open for whoever comes', async ({ page }) => {
    test.slow(); // it is opened twice
    await load(page, makeSave({ hour: 11 }));
    await ready(page);
    await expect.poll(async () => (await garage(page)).open, SWING).toBe(1);

    await load(page, makeSave({ hour: 23 }));
    await ready(page);
    // Shut before anybody has looked, and not in front of them.
    expect((await garage(page)).open).toBe(0);
    expect(await put(page, 'her', 0.1, 0)).toBe(true);
    await expect.poll(async () => (await garage(page)).open, SWING).toBe(1);
    const { door, inside } = await garage(page);
    await walkTo(page, door.x, (inside.minZ + inside.maxZ) / 2);
    expect(await garage(page)).toMatchObject({ indoors: true, open: 1 });
    // And shut behind her again.
    expect(await put(page, 'her', 3.6, 8)).toBe(true);
    await expect.poll(async () => (await garage(page)).open, SWING).toBe(0);
  });

  test('the car is driven in, stops short of the crates, and is there in the morning', async ({ page }) => {
    test.slow();
    await load(page, makeSave({ hour: 22, inventory: { wheat: 12, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 } }));
    await ready(page);
    expect(await put(page, 'car', 0.1, 4.6, Math.PI)).toBe(true);
    expect(await put(page, 'her', 1.6, 3.8)).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.board())).toBe(true);
    await expect.poll(async () => (await garage(page)).open, SWING).toBe(1);
    // Straight on, until something stops it.
    await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const t0 = performance.now();
      let [was, still] = [s.car(), 0];
      while (still < 12 && performance.now() - t0 < 30_000) {
        s.drive(0, -0.5);
        await new Promise((r) => requestAnimationFrame(r));
        const now = s.car();
        still = Math.hypot(now.x - was.x, now.z - was.z) < 1e-4 && performance.now() - t0 > 1500 ? still + 1 : 0;
        was = now;
      }
      s.drive(0, 0);
    });
    const { inside } = await garage(page);
    const nose = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const c = s.car();
      const [a, b] = [s.yardPoint(0, 0), s.yardPoint(0, 1)];
      return (c.x - a[0]) * (b[0] - a[0]) + (c.z - a[1]) * (b[1] - a[1]);
    });
    expect((await garage(page)).car).toBe(true);
    // In with all of it: the crates in front, and its tail inside the doors.
    expect(nose - inside.minZ).toBeGreaterThan(1.9);
    expect(inside.maxZ - nose).toBeGreaterThan(1.28);

    // She gets out beside it, and walks out past it.
    await page.evaluate(() => window.Farm3DScene.alight());
    expect((await readSave(page)).garaged).toBe('nose');
    expect((await garage(page)).indoors).toBe(true);
    const { door } = await garage(page);
    const out = await walkTo(page, door.x + 1.2, door.z - 0.1);
    await walkTo(page, door.x + 1.2, door.z + 2);
    expect((await garage(page)).indoors).toBe(false);
    expect(out.z).toBeGreaterThan(nose);

    // The next day it is where it was left, until somebody drives off in it.
    await page.reload();
    await ready(page);
    expect((await garage(page)).car).toBe(true);
    expect(await put(page, 'her', 1.7, -4.6)).toBe(true);
    expect(await page.evaluate(() => window.Farm3DScene.board())).toBe(true);
    expect((await readSave(page)).garaged).toBeNull();
    await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const t0 = performance.now();
      while (s.garage().car && performance.now() - t0 < 20_000) { s.drive(0, 0.6); await new Promise((r) => requestAnimationFrame(r)); }
      s.drive(0, 0);
    });
    expect((await garage(page)).car).toBe(false);
  });

  test('the roof and the near walls get out of the way once she is inside',
    async ({ page }) => {
      test.slow();
      await load(page, makeSave());
      await ready(page);
      await atTheDoor(page);

      const outside = await garage(page);
      expect(outside.roofVisible).toBe(true);
      expect(outside.wallsDrawn).toBe(4);

      const b = outside;
      await walkTo(page, b.door.x, (b.inside.minZ + b.inside.maxZ) / 2);

      const indoors = await garage(page);
      expect(indoors.indoors).toBe(true);
      expect(indoors.roofVisible).toBe(false);
      /* Some walls hidden, but not all of them: hiding the lot leaves a roof
         floating over a floor, and the far walls are what make the inside
         read as a room. */
      expect(indoors.wallsDrawn).toBeGreaterThan(0);
      expect(indoors.wallsDrawn).toBeLessThan(4);
    });

  test('the stores are standing in it, and follow what is actually in the save',
    async ({ page }) => {
      await load(page, makeSave({
        inventory: { wheat: 18, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
      }));
      await ready(page);

      /* Eighteen wheat at three to a crate is six crates, which is also the
         cap — so this is the full bay, and nothing else is in store. */
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.inStore()),
        { timeout: 10_000 }).toBe(6);

      // Sell the lot and the bay empties. This is the half that makes it a
      // store rather than a decorated wall: it answers to the save.
      await page.evaluate(() => { state.inventory.wheat = 0; saveState(); });
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.inStore()),
        { timeout: 10_000 }).toBe(0);

      await page.evaluate(() => { state.inventory.milk = 4; saveState(); });
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.inStore()),
        { timeout: 10_000 }).toBe(2);
    });
});

/* ------------------------------------------------------------------ */
/* The long house is a building the livestock lives in                  */
/* ------------------------------------------------------------------ */

/* The garage answered "where is my harvest?" with a room. This answers the
   same question about the herd, and has to answer it harder: you can be
   asked to walk into a building to see your wheat, but the whole reason to buy
   a cow is watching it be there, so she has to be visible without going
   anywhere. That is what the open side is for, and it is why the claims below
   are about *where things are* rather than about how they look: four parts in a
   row, the toilet, the pig, the cow and the hens, from the farm to the yard; and
   every animal the save holds on its own floor, the sheep in their fold, the dog
   inside the gate and the cat under the grapes. */
test.describe('the livestock has a place each', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
  };
  const longHouse = (page) => page.evaluate(() => window.Farm3DScene.longHouse());

  /* A save with something of every kind. The dog and the cat are in here
     deliberately: they are guardians, they patrol rather than graze, and a
     patrol that walks off its own ground would be the obvious way for this
     to break. */
  const fed = (id) => ({ id, state: 'producing', feedAt: secondsAgo(10) });
  const herdSave = (extra = {}) => makeSave({
    coins: 400,
    cows: [fed(1), fed(2)],
    chickens: [fed(3), fed(4)],
    sheep: [fed(5)],
    dogs: [fed(6)],
    cats: [fed(7)],
    nextAnimalId: 8,
    ...extra,
  });

  test('it is four parts in a row down the right of the yard, as it was drawn', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    const r = await page.evaluate(() => {
      const s = window.Farm3DScene; const [lot, bays, l, g] = [s.nino7().lot, s.bays(), s.longHouse(), s.garage()];
      const plan = (b) => { const o = s.planAt(0, 0); return { minX: b.minX - o.x, maxX: b.maxX - o.x, minZ: b.minZ - o.z, maxZ: b.maxZ - o.z }; };
      const beds = Array.from({ length: 16 }, (_, i) => s.plotAt(i)); const span = (k) => [Math.min(...beds.map((p) => p[k])), Math.max(...beds.map((p) => p[k]))];
      return { w: lot.w, d: lot.d, parts: l.parts, long: plan(l.inside), garage: plan(g.inside), beds: plan({ minX: span('x')[0], maxX: span('x')[1], minZ: span('z')[0], maxZ: span('z')[1] }), bays: Object.fromEntries(Object.entries(bays).map(([k, b]) => [k, plan(b)])), house: s.nino7().house, door: s.garage().door };
    });
    // From the farm to the street.
    expect(r.parts).toEqual(['toilet', 'pig', 'cow', 'chicken']);
    expect(r.bays.pig.maxZ).toBeLessThan(r.bays.cow.minZ);
    expect(r.bays.cow.maxZ).toBeLessThan(r.bays.chicken.minZ);
    for (const kind of ['pig', 'cow', 'chicken']) {
      const b = r.bays[kind];
      expect(b.minX, kind).toBeGreaterThan(r.long.minX);
      // Each with room to turn round in, and the cows with the most.
      expect(Math.min(b.maxX - b.minX, b.maxZ - b.minZ), kind).toBeGreaterThan(kind === 'cow' ? 2 : 1.4);
    }
    // To the right as it is seen from the street, which is where the sheet has it.
    expect(r.long.minX).toBeGreaterThan(5);
    expect(r.long.maxX).toBeLessThan(r.w / 2);
    // The farm is behind everything, and the garage between it and the yard.
    for (const b of [r.beds, r.bays.sheep]) expect(b.maxZ).toBeLessThan(r.garage.minZ + 0.6);
    expect(r.beds.maxX).toBeLessThan(r.garage.minX);
    expect(r.garage.maxX).toBeLessThan(r.long.minX);
  });

  test('every animal the save holds is on its own floor', async ({ page }) => {
    await load(page, herdSave());
    await ready(page);

    /* Polled rather than read once: the models load asynchronously and the
       roaming moves them every frame, so "they are in there" has to be true
       of a live scene rather than of its first drawn frame. */
    await expect.poll(async () => {
      const pen = await page.evaluate(() => window.Farm3DScene.penAnimals());
      return Object.values(pen).flat().length;
    }, { timeout: 20_000 }).toBeGreaterThanOrEqual(7);

    const pen = await page.evaluate(() => window.Farm3DScene.penAnimals());
    const outside = Object.entries(pen).flatMap(([kind, list]) => list
      .filter((a) => !a.home)
      .map((a) => `${kind} at (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`));
    expect(outside).toEqual([]);
  });

  test('they stay on it while they roam', async ({ page }) => {
    test.slow();
    await load(page, herdSave());
    await ready(page);
    await expect.poll(async () => {
      const pen = await page.evaluate(() => window.Farm3DScene.penAnimals());
      return Object.values(pen).flat().length;
    }, { timeout: 20_000 }).toBeGreaterThanOrEqual(7);

    /* Sampled over several seconds rather than at one instant. Roaming
       picks a fresh target every few seconds and the guardians walk the
       building's length; a lane that leaked would leak on one of those
       turns, not on the frame the test happened to catch. */
    const escapes = [];
    for (let i = 0; i < 8; i += 1) {
      await page.waitForTimeout(700);
      const pen = await page.evaluate(() => window.Farm3DScene.penAnimals());
      for (const [kind, list] of Object.entries(pen)) {
        for (const a of list) {
          if (!a.home) escapes.push(`${kind} at (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`);
        }
      }
    }
    expect(escapes).toEqual([]);
  });

  test('the roof comes off when she is under it, and the far walls stay up',
    async ({ page }) => {
      test.slow();
      await load(page, makeSave());
      await ready(page);

      const before = await longHouse(page);
      expect(before.indoors).toBe(false);
      expect(before.roofVisible).toBe(true);
      expect(before.wallsDrawn).toBe(3);

      // Straight in through the open side.
      await page.evaluate(async () => {
        const s = window.Farm3DScene;
        const w = s.waysIn().cow;
        s.putHerAt(...s.yardPoint(w.x - 1, w.z));
        const t0 = performance.now();
        while (!s.longHouse().indoors && performance.now() - t0 < 20_000) {
          s.driveInYard(1, 0);
          await new Promise((r) => requestAnimationFrame(r));
        }
        s.drive(0, 0);
      });
      await expect.poll(async () => (await longHouse(page)).indoors).toBe(true);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const inside = await longHouse(page);
      expect(inside.roofVisible).toBe(false);
      /* Not all of them. A building with every wall hidden is a floating
         roof; what comes down is whichever walls are between the camera and
         the room, which from any one angle is never the whole shell. */
      expect(inside.wallsDrawn).toBeGreaterThan(0);
      expect(inside.wallsDrawn).toBeLessThan(3);
    });

  test('a gate opens for her, and shuts behind her', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    const open = (id) => page.evaluate((k) => window.Farm3DScene.yardGates().find((g) => g.id.startsWith(k)).open, id);
    for (const [id, way] of [['farm', 'farm'], ['sheep', 'sheep'], ['pig', 'pig'], ['chicken', 'chicken']]) {
      expect(await open(id), `${id}, with nobody near`).toBeLessThan(0.02);
      const at = await page.evaluate((k) => window.Farm3DScene.waysIn()[k], way);
      expect(await page.evaluate(([x, z]) => window.Farm3DScene.putHerAt(...window.Farm3DScene.yardPoint(x, z)), [at.x, at.z]), `she can stand in the ${id} gate`).toBe(true);
      // It swings by the picture, and a slow machine is a second and more over each of them.
      await expect.poll(() => open(id), { message: `${id}, with her in it`, timeout: 30_000 }).toBeGreaterThan(0.9);
      await page.evaluate(() => { const s = window.Farm3DScene; const p = s.planAt(4.4, 0.5); s.putHerAt(...s.yardPoint(p.x, p.z)); });
      await expect.poll(() => open(id), { message: `${id}, with her gone`, timeout: 30_000 }).toBeLessThan(0.02);
    }
  });
});

test.describe('the long house is stocked, the crop field is not', () => {
  const animalsTab = async (page) => {
    await page.getByRole('button', { name: /Animals/ }).click();
  };

  test('a new farm has a field and an empty stable', async ({ page }) => {
    await load(page, makeSave({ pasture: false }));
    await animalsTab(page);

    // The field is there from the first morning: plots can be planted.
    expect((await readSave(page)).unlockedPlots).toBeGreaterThan(0);

    /* Somewhere to keep an animal is not, and the button says so rather
       than showing a price the player can afford beside a control that will
       not work. */
    await expect(page.locator('#buyCowBtn')).toBeDisabled();
    await expect(page.locator('#buyCowBtn')).toHaveText(/needs the long house/i);
    await expect(page.locator('#buyPastureBtn')).toBeVisible();
  });

  test('buying it costs coins, beds the stable down and opens the herd',
    async ({ page }) => {
      await load(page, makeSave({ pasture: false, coins: 400 }));
      await animalsTab(page);

      await page.locator('#buyPastureBtn').click();

      const save = await readSave(page);
      expect(save.pasture).toBe(true);
      expect(save.coins).toBe(280);
      await expect(page.locator('#buyCowBtn')).toHaveText(/Buy Cow/);
      await expect(page.locator('#buyPastureBtn')).toBeHidden();
    });

  test('the rule holds even when the button is gone round', async ({ page }) => {
    await load(page, makeSave({ pasture: false, coins: 9000 }));

    /* The disabled button is a courtesy; the check inside the action is the
       rule. A keyboard, a stale render or a console can all reach buyAnimal
       without passing the button that was drawn a moment ago. */
    // Read after loading rather than taken from the fixture: the save is
    // reconciled on open (offline time, the day roll) and the figure that
    // comes out is not always the one that went in. What is being asserted
    // is that the refused purchase changed nothing, not what the balance is.
    const before = await coins(page);
    await page.evaluate(() => buyAnimal('cow'));
    const save = await readSave(page);
    expect(save.cows).toEqual([]);
    expect(save.coins).toBe(before);
  });

  test('the bedding is only down in the world once it has been paid for',
    async ({ page }) => {
      await load(page, makeSave({ pasture: false, coins: 400 }));
      await page.waitForFunction(() => !!window.Farm3DScene);
      await page.evaluate(() => window.Farm3DScene.solidsReady());

      /* The building itself is always standing, or there would be either a hole
         in the picture or an invisible wall. What the purchase puts in the world is the straw
         and the troughs, so that is what this asks about. */
      expect(await page.evaluate(() => window.Farm3DScene.longHouse().walls)).toBeGreaterThan(8);
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.beddedDown()),
        { timeout: 10_000 }).toBe(false);

      await page.getByRole('button', { name: /Animals/ }).click();
      await page.locator('#buyPastureBtn').click();
      /* Back to the farm before asking what the world looks like. The scene
         deliberately skips every drawing-side sync while the player is on
         another tab — the walk keeps running, the visuals do not — so asking
         from the Animals tab is asking about a frame that was never drawn.
         This is also the order a player does it in. */
      await page.locator('.tab-btn[data-tab="farm"]').click();

      await expect.poll(() => page.evaluate(() => window.Farm3DScene.beddedDown()),
        { timeout: 10_000 }).toBe(true);
    });

  test('a save from before the purchase existed keeps the herd it already had',
    async ({ page }) => {
      /* The migration that matters. This field is new, so every save in the
         wild is missing it, and a missing boolean reads as false — which
         would take the pen away from somebody mid-game and leave their cows
         standing in a field they no longer own. */
      const withHerd = makeSave({ cows: [{ id: 1, state: 'hungry', feedAt: null }] });
      delete withHerd.pasture;
      await load(page, withHerd);
      expect((await readSave(page)).pasture).toBe(true);
    });

  test('a save from before it existed with no animals starts without one',
    async ({ page }) => {
      // The other side of the same rule: nothing to strand, so nothing given.
      const empty = makeSave();
      delete empty.pasture;
      await load(page, empty);
      expect((await readSave(page)).pasture).toBe(false);
    });
});

test.describe('the car is a car', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await page.waitForFunction(() => !!window.Farm3DScene.carParts(), null, { timeout: 15_000 });
    await toOldFarm(page);
  };
  const parts = (page) => page.evaluate(() => window.Farm3DScene.carParts());
  const hold = (page, x, z, ms) => page.evaluate(async ([dx, dz, t]) => {
    window.Farm3DScene.drive(dx, dz);
    await new Promise((r) => setTimeout(r, t));
  }, [x, z, ms]);

  test('the wheels turn with the ground, and the front pair steer', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.board());

    const still = await parts(page);
    /* Waited on the speedometer, not the clock. Both numbers checked below
       are proportional to how fast the car is actually going — the wheels
       spin at road speed over their radius, and the roll is lateral
       acceleration, which is speed times yaw rate — so a fixed hold on a
       contended machine measures a car that has barely moved and reads as
       a welded wheel and a rigid shell. It flaked exactly that way. */
    const upToSpeed = (page2, x, z, target) => page2.evaluate(async ([dx, dz, want]) => {
      const s = window.Farm3DScene;
      s.drive(dx, dz);
      const t0 = performance.now();
      await new Promise((done) => {
        const tick = () => {
          if (s.car().speed >= want || performance.now() - t0 > 8000) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return { speed: s.car().speed, ...s.carParts() };
    }, [x, z, target]);

    const moving = await upToSpeed(page, 0, -1, 5);
    expect(moving.speed, 'the car never got moving').toBeGreaterThanOrEqual(5);
    /* Turning at all is the whole claim — a welded wheel is the thing the
       eye catches at twelve units a second even though each one is a dozen
       pixels across. */
    expect(moving.spin).not.toBe(still.spin);

    /* Now hold the lock on, still at speed, and let the springs load up. The
       most of each that was seen, not whatever there was at the end: on a slow
       machine the bend has taken it into the hedge by then, and a car against
       a hedge does not lean. */
    const turning = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const most = { steer: 0, rearSteer: 0, roll: 0 };
      s.drive(-1, -1);
      const t0 = performance.now();
      while (performance.now() - t0 < 8000 && (Math.abs(most.steer) < 0.15 || Math.abs(most.roll) < 0.01)) {
        await new Promise((r) => requestAnimationFrame(r));
        const now = s.carParts();
        for (const k of Object.keys(most)) if (Math.abs(now[k]) > Math.abs(most[k])) most[k] = now[k];
      }
      return most;
    });
    // The front wheels point where the car is being asked to go; the back
    // pair do not, because that is not how a car works.
    expect(Math.abs(turning.steer)).toBeGreaterThan(0.1);
    expect(turning.rearSteer).toBe(0);

    // And the shell leans on its springs into the corner it is taking.
    expect(Math.abs(turning.roll)).toBeGreaterThan(0.005);
    await page.evaluate(() => window.Farm3DScene.drive(0, 0));
  });

  test('the camera keeps up with it rather than trailing off', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);

    /* The chase camera lerps toward a spot behind the car every frame, which
       is the arrangement that trails visibly behind at speed if the lerp is
       the only thing moving the shot. It is not — OrbitControls rebuilds the
       position from its target each frame, so moving the target carries the
       camera with it and the lerp only has the offset to correct. That is an
       argument, and this is the measurement: a full-throttle run never put
       the camera more than 10.8 units from a car it is meant to sit 8.5
       behind. The bound below is generous against that, because what would
       break it is the follow coming undone, not a unit of overshoot. */
    const worst = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      s.board();
      s.drive(0, -1);
      let far = 0;
      const t0 = performance.now();
      await new Promise((done) => {
        const tick = () => {
          const c = s.car();
          const cam = s.cameraAt();
          far = Math.max(far, Math.hypot(cam.x - c.x, cam.z - c.z));
          if (performance.now() - t0 > 3000) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      s.drive(0, 0);
      return far;
    });

    expect(worst).toBeLessThan(18);
  });

  test('it lights its brake lamps and, after dark, its headlamps', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.board());

    const parked = await parts(page);
    expect(parked.headLamp).toBe(0);

    /* Driven until the car is *actually rolling* rather than for a fixed
       700ms, and then braked while it still is. The fixed hold was a flake
       waiting to happen and duly happened on a contended runner: a car that
       has not got up to speed yet is, a quarter of a second after the stick
       reverses, already crawling backwards — and the brake lamp lights for
       braking (stick back, still going forward) or for reverse (well under
       zero), with a dead band between the two where it sits at its resting
       0.15 and the assertion compares 0.15 against 0.15.

       Waiting on the speed instead removes the guess. Same lesson the walk
       tests learned: a fixed sleep is a bet on how fast the machine is. */
    const rolling = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      s.drive(0, -1);
      const t0 = performance.now();
      await new Promise((done) => {
        const tick = () => {
          if (s.car().speed > 4 || performance.now() - t0 > 8000) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return { speed: s.car().speed, ...s.carParts() };
    });
    expect(rolling.speed, 'the car never got moving').toBeGreaterThan(4);

    const braking = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      s.drive(0, 1);
      // Sampled while it is still going forwards, which is what braking is.
      await new Promise((done) => {
        const tick = () => {
          if (s.car().speed < 1.5 || s.car().speed <= 0) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return { speed: s.car().speed, ...s.carParts() };
    });
    expect(braking.brakeLamp).toBeGreaterThan(rolling.brakeLamp);

    await page.evaluate(() => { window.Farm3DScene.drive(0, 0); state.hour = 0; });
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.carParts().headLamp),
      { timeout: 10_000 }).toBeGreaterThan(0);
  });
});

test.describe('moving her is comfortable', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };
  /* Pushes the stick and reports which way she actually went, as an angle in
     the same convention the scene uses: atan2(dx, dz). */
  /* From where she has come round to it: she turns with a step or two, as people do,
     and in the first eight tenths of a second half of the way was that. */
  const pushed = (page, x, z, ms = 800) => page.evaluate(async ([dx, dz, t]) => {
    const s = window.Farm3DScene;
    s.drive(dx, dz);
    const wait = (n) => new Promise((r) => setTimeout(r, n)); const till = performance.now() + 5000;
    for (let last = s.farmerAt(); performance.now() < till;) {
      await wait(80); const now = s.farmerAt(); const turn = now.facing - last.facing;
      if (Math.hypot(now.x - last.x, now.z - last.z) > 0.1 && Math.abs(Math.sin(turn / 2)) < 0.01) break;
      last = now;
    }
    const from = s.farmerAt();
    await wait(t); for (let n = 0; n < 2; n += 1) await new Promise((r) => requestAnimationFrame(r)); // there may have been no picture in all that time
    s.drive(0, 0);
    const to = s.farmerAt();
    return {
      went: Math.atan2(to.x - from.x, to.z - from.z),
      moved: Math.hypot(to.x - from.x, to.z - from.z),
      yaw: s.cameraYaw(),
    };
  }, [x, z, ms]);

  const wrap = (a) => {
    let v = a;
    while (v > Math.PI) v -= Math.PI * 2;
    while (v < -Math.PI) v += Math.PI * 2;
    return Math.abs(v);
  };

  test('forward on the stick is away from the camera, whatever the camera is doing',
    async ({ page }) => {
      // Two walks and a drag on top of a scene load, which is most of the
      // default budget before anything is asserted. See the note on the
      // market errand above.
      test.slow();
      await load(page, makeSave());
      await ready(page);
      await toOldFarm(page); // where there is room to walk any way
      // The first picture of the country is the best part of a second in coming.
      await page.evaluate(() => new Promise((r) => { let n = 0; const t = () => ((n += 1) > 4 ? r() : requestAnimationFrame(t)); t(); }));

      /* The bug this is nailed against: the stick used to move her in world
         directions, so once the player orbited the shot — which they may do
         freely — pushing up walked her sideways, or toward themselves. The
         only model anyone brings to a third-person view is "that way on the
         stick is that way on the screen". */
      const straight = await pushed(page, 0, -1);
      expect(straight.moved).toBeGreaterThan(1);
      // Away from the camera is the camera's yaw turned around.
      expect(wrap(straight.went - (straight.yaw + Math.PI))).toBeLessThan(0.15);

      // Now swing the shot right round and ask again. The world direction she
      // should walk in is completely different; the screen direction is not.
      const canvas = page.locator('#farmCanvas');
      const box = await canvas.boundingBox();
      const vp = page.viewportSize();
      /* Dragged somewhere actually on screen: the scene box is taller than
         the window on this profile, so its own centre is below the fold and
         a drag there lands on nothing. Cost an hour of believing the orbit
         was broken. */
      const y = (Math.max(box.y, 0) + Math.min(box.y + box.height, vp.height)) / 2;
      await page.mouse.move(box.x + box.width / 2, y);
      await page.mouse.down();
      for (let i = 1; i <= 12; i += 1) {
        await page.mouse.move(box.x + box.width / 2 + i * 25, y, { steps: 2 });
        await page.waitForTimeout(20);
      }
      await page.mouse.up();
      await page.waitForTimeout(400);

      const orbited = await pushed(page, 0, -1);
      expect(Math.abs(orbited.yaw - straight.yaw)).toBeGreaterThan(0.6);
      expect(orbited.moved).toBeGreaterThan(1);
      expect(wrap(orbited.went - (orbited.yaw + Math.PI))).toBeLessThan(0.15);
    });

  test('she turns rather than snapping round', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);

    /* Walk her one way, ask for the opposite, and watch the heading come
       round frame by frame.

       Read in the scene's own units rather than off the wall clock, which
       two earlier versions of this test tried and neither could do honestly.
       Counting animation frames fails because this scene draws at a handful
       of frames a second on a software rasteriser, and a half turn really
       does fit inside two of them. Timing it from outside fails because the
       frame that runs after the stick moves was already part-way through
       when it moved, so the turn appears to take a couple of milliseconds.
       Both are the same mistake: a rate is radians *per second*, and the
       seconds have to be the ones the movement code was handed.

       So the claim checked here is the one the code makes — no frame turns
       her faster than the cap — which holds at six frames a second and at
       six hundred, and which the ease this replaced failed at anything
       below fourteen. */
    await pushed(page, 0, -1, 500);
    const swung = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const wrapTo = (a) => {
        let v = a;
        while (v > Math.PI) v -= Math.PI * 2;
        while (v < -Math.PI) v += Math.PI * 2;
        return v;
      };
      const from = s.facing();
      const target = wrapTo(from + Math.PI);
      const frames = [];
      let prev = from;
      s.drive(0, 1);
      await new Promise((done) => {
        const t0 = performance.now();
        const tick = () => {
          const now = s.facing();
          if (now !== prev) frames.push({ turn: wrapTo(now - prev), dt: s.frameDt() });
          prev = now;
          /* Stopped when she arrives, not after a fixed count of frames. The
             count was the first version and it was quietly the slowest thing
             in the file: she finishes the turn in two or three frames and
             then stops moving, so no further samples are taken and the loop
             spun out the remaining thirty-odd for nothing — seven seconds of
             it at the frame rate a software rasteriser manages, which is what
             pushed this test over its budget on CI. */
          const settled = Math.abs(wrapTo(now - target)) < 0.02;
          if (settled || performance.now() - t0 > 9000) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      s.drive(0, 0);
      return { from, to: s.facing(), frames, rate: s.turnRate() };
    });

    // She did come round — a cap that never lets go is not a turn either.
    expect(wrap(swung.to - (swung.from + Math.PI))).toBeLessThan(0.05);
    /* And no single frame took her further than its own share of the turn.
       The slack is for the frame the stick moved in, which the scene timed
       from its previous step rather than from the stick. */
    for (const f of swung.frames) {
      expect(Math.abs(f.turn)).toBeLessThan(swung.rate * f.dt * 1.05 + 0.01);
    }
    // Sampling that caught nothing would pass the loop above vacuously.
    expect(swung.frames.length).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */
/* Farm City: the ground, the roads and the signs                      */
/* ------------------------------------------------------------------ */

test.describe('Farm City: the ground, the roads and the signs', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.foliageReady());
    await page.evaluate(() => window.Farm3DScene.signs());
    await toOldFarm(page);
  };
  // The levelled rectangle scene.js holds the town on, as TOWN_LEVEL.
  const TOWN = { minX: -14, maxX: 40, minZ: -46, maxZ: -21 };

  test('the town stands on level ground, and its roads join up into a loop',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      const { bumps, roads } = await page.evaluate((T) => {
        const s = window.Farm3DScene;
        const bumps = [];
        for (let x = T.minX; x <= T.maxX; x += 1) {
          for (let z = T.minZ; z <= T.maxZ; z += 1) {
            const h = s.groundAt(x, z);
            if (Math.abs(h) > 1e-6) bumps.push([x, z, h]);
          }
        }
        return { bumps, roads: s.roadNetwork() };
      }, TOWN);
      /* A town on the hills has its shopfronts standing on air at one end
         and buried at the other. Every point of the plateau, not a sample
         of it, because a hollow is small. */
      expect(bumps).toEqual([]);

      const byId = Object.fromEntries(roads.map((r) => [r.id, r.pts]));
      const near = (pts, [x, z]) => Math.min(...pts.map(([px, pz]) => Math.hypot(px - x, pz - z)));
      const first = (id) => byId[id][0];
      const last = (id) => byId[id][byId[id].length - 1];
      /* The loop: up the city road to the square, along High Street, and
         back down the town road to where it left the city road. Each of the
         three joins is a road ending on another one, not near it. */
      expect(near(byId['high-street'], last('city'))).toBeLessThan(1);
      expect(near(byId.city, first('town-road'))).toBeLessThan(1);
      expect(near(byId['high-street'], last('town-road'))).toBeLessThan(1);
      // And the town road is its own road, not the city road drawn twice.
      expect(near(byId.city, last('town-road'))).toBeGreaterThan(10);
    });

  test('every arm on every fingerpost points the way the road actually goes',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      /* Not "points roughly at the place": a fingerpost points down the
         road you take, and the road you take is a question for the road
         network, not for a ruler. So this searches it. Every sample of every
         road is a node, joined to its neighbours along the road and to any
         sample on another road within a unit, which is what a junction is.
         The shortest way from the junction to the place named leaves in
         some direction; the arm has to point within 20 degrees of it. */
      const result = await page.evaluate(async () => {
        const s = window.Farm3DScene;
        const report = await s.signs();
        const places = s.signPlaces();
        const nodes = [];
        const adj = [];
        for (const r of s.roadNetwork()) {
          r.pts.forEach(([x, z], i) => {
            const id = nodes.length;
            nodes.push([x, z]);
            adj.push([]);
            if (i > 0) {
              const d = Math.hypot(x - nodes[id - 1][0], z - nodes[id - 1][1]);
              adj[id].push([id - 1, d]);
              adj[id - 1].push([id, d]);
            }
          });
        }
        for (let a = 0; a < nodes.length; a += 1) {
          for (let b = a + 1; b < nodes.length; b += 1) {
            const d = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
            if (d < 1) { adj[a].push([b, d]); adj[b].push([a, d]); }
          }
        }
        const nearest = ([x, z]) => {
          let best = 0;
          let bd = Infinity;
          nodes.forEach(([nx, nz], i) => {
            const d = Math.hypot(nx - x, nz - z);
            if (d < bd) { bd = d; best = i; }
          });
          return best;
        };
        // Dijkstra outward from a place, so `prev` walks any node home to it.
        const towards = (goal) => {
          const dist = new Array(nodes.length).fill(Infinity);
          const prev = new Array(nodes.length).fill(-1);
          const done = new Array(nodes.length).fill(false);
          dist[goal] = 0;
          for (;;) {
            let u = -1;
            for (let i = 0; i < nodes.length; i += 1) {
              if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
            }
            if (u < 0) break;
            done[u] = true;
            for (const [v, w] of adj[u]) {
              if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
            }
          }
          return { dist, prev };
        };
        const trees = {};
        const out = [];
        let unreachable = 0;
        for (const f of report.fingerposts) {
          for (const arm of f.arms) {
            const goal = nearest(places[arm.to].at);
            trees[goal] ??= towards(goal);
            const { dist, prev } = trees[goal];
            const from = nearest(f.junction);
            if (dist[from] === Infinity) { unreachable += 1; continue; }
            // Walk the path two and a half units out from the junction.
            let at = from;
            let gone = 0;
            while (prev[at] >= 0 && gone < 2.5) {
              const nx = prev[at];
              gone += Math.hypot(nodes[nx][0] - nodes[at][0], nodes[nx][1] - nodes[at][1]);
              at = nx;
            }
            const wx = nodes[at][0] - nodes[from][0];
            const wz = nodes[at][1] - nodes[from][1];
            const wl = Math.hypot(wx, wz) || 1;
            const cos = (wx * arm.dx + wz * arm.dz) / wl;
            out.push({
              sign: f.id, label: arm.label,
              off: Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI,
            });
          }
        }
        return { arms: out, unreachable, posts: report.fingerposts.length };
      });

      // Seven junctions, and none of them was given up on for want of a corner.
      expect(result.posts).toBe(7);
      expect(result.unreachable).toBe(0);
      expect(result.arms.length).toBeGreaterThanOrEqual(18);
      for (const a of result.arms) {
        expect(a.off, `${a.sign}: "${a.label}" is ${a.off.toFixed(1)} degrees off its road`)
          .toBeLessThan(20);
      }
    });

  test('the signs stand clear of the roads and the trees, and can be read',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      const r = await page.evaluate(async () => {
        const s = window.Farm3DScene;
        const report = await s.signs();
        const network = s.roadNetwork();
        const { posts } = s.solids();
        const roadGap = (x, z) => Math.min(...network.flatMap((n) => n.pts.map(
          ([px, pz]) => Math.hypot(px - x, pz - z))));
        const treeGap = (x, z) => Math.min(...posts.map((p) => Math.hypot(p.x - x, p.z - z)));
        // And the car's own answer, on every sample of every road.
        let carStopped = 0;
        for (const n of network) for (const [x, z] of n.pts) if (s.carBlockedAt(x, z)) carStopped += 1;
        const routeAt = (id, x, z) => {
          const pts = network.find((n) => n.id === id).pts;
          let i = 0;
          let bd = Infinity;
          pts.forEach(([px, pz], k) => {
            const d = Math.hypot(px - x, pz - z);
            if (d < bd) { bd = d; i = k; }
          });
          const a = pts[Math.max(0, i - 2)];
          const b = pts[Math.min(pts.length - 1, i + 2)];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        };
        const BOARD_ROUTE = { 'welcome-city-road': 'city', 'welcome-town-road': 'town-road' };
        return {
          carStopped,
          fingerposts: report.fingerposts.map((f) => ({
            id: f.id, road: roadGap(f.x, f.z), tree: treeGap(f.x, f.z),
            caps: f.arms.map((a) => a.capHeight),
          })),
          boards: report.boards.map((b) => {
            const [tx, tz] = routeAt(BOARD_ROUTE[b.id], b.x, b.z);
            return {
              id: b.id, title: b.title, road: roadGap(b.x, b.z), tree: treeGap(b.x, b.z),
              // The face against the direction of travel: -1 is head on.
              facing: b.faceX * tx + b.faceZ * tz,
            };
          }),
        };
      });

      /* A sign is solid, and the first one placed by eye stood in the
         carriageway. Half the road, the car, and the post's own box. */
      expect(r.carStopped).toBe(0);
      for (const f of r.fingerposts) {
        expect(f.road, `${f.id} stands ${f.road.toFixed(2)} from a road`).toBeGreaterThan(2.2 + 1.1 + 0.4);
        // A canopy is about 1.4 across from its trunk and the arms reach 2.9.
        expect(f.tree, `${f.id} has a tree ${f.tree.toFixed(2)} away`).toBeGreaterThan(4.0);
      }
      /* One size of lettering on every arm on the map — a sign whose words
         shrink to fit reads as a mistake — and big enough to read from the
         driving seat: a fifth of a unit of cap height. */
      const caps = r.fingerposts.flatMap((f) => f.caps);
      expect(Math.max(...caps) - Math.min(...caps)).toBeLessThan(1e-9);
      expect(caps[0]).toBeGreaterThanOrEqual(0.2);

      expect(r.boards.map((b) => b.id).sort()).toEqual(['welcome-city-road', 'welcome-town-road']);
      for (const b of r.boards) {
        expect(b.title).toBe('Farm City');
        // Facing whoever is driving in, within about 26 degrees of head on.
        expect(b.facing, `${b.id} faces ${b.facing.toFixed(2)} along the road`).toBeLessThan(-0.9);
        expect(b.road).toBeGreaterThan(2.2 + 1.1);
        expect(b.tree).toBeGreaterThan(3.6);
      }
    });

  test('she can walk the length of High Street once she is in town',
    async ({ page }) => {
      await load(page, makeSave());
      await ready(page);

      /* The town used to be a circle round the square, which stopped
         thirteen units out — halfway down a street that is now forty long.
         Stepping along High Street from end to end, every step has to land
         where it was aimed. */
      const stuck = await page.evaluate(() => {
        const s = window.Farm3DScene;
        const street = s.roadNetwork().find((r) => r.id === 'high-street').pts;
        const out = [];
        for (let i = 1; i < street.length; i += 1) {
          const [fx, fz] = street[i - 1];
          const [x, z] = street[i];
          const to = s.walkClamp(fx, fz, x, z);
          if (Math.hypot(to.x - x, to.z - z) > 1e-6) out.push([x, z, to.x, to.z]);
        }
        return { out, length: street.length };
      });
      expect(stuck.length).toBeGreaterThan(20);
      expect(stuck.out).toEqual([]);

      // And the town still has an edge: a step off its north side is held.
      const held = await page.evaluate(() => window.Farm3DScene.walkClamp(20, -45, 20, -47));
      expect(held.z).toBeGreaterThan(-46);
    });
});

/* ------------------------------------------------------------------ */
/* Farm City: the High Street                                          */
/* ------------------------------------------------------------------ */

test.describe('Farm City: the High Street', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };
  const street = (page) => page.evaluate(() => window.Farm3DScene.highStreet());

  test('the street has its shops, each with its name over the door', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const hs = await street(page);

    expect(hs.units.map((u) => u.name).sort()).toEqual(
      ['Bakery', 'Café', 'Greengrocer', 'Hardware & Feed', 'Pharmacy', 'Restaurant'],
    );
    /* Readable from the road: the fascia lettering a fifth of a unit tall
       or more, which is what the fingerposts are held to. */
    for (const u of hs.units) {
      expect(u.fasciaCap, `${u.name}'s lettering`).toBeGreaterThanOrEqual(0.2);
    }
    // Two cafés and a restaurant, with tables out: the café, the bakery's
    // tea room, and the restaurant.
    const tables = Object.fromEntries(hs.units.map((u) => [u.id, u.tables]));
    expect(tables.cafe).toBeGreaterThan(0);
    expect(tables.bakery).toBeGreaterThan(0);
    expect(tables.restaurant).toBeGreaterThan(0);
    // And the whole street is one mesh's worth of geometry, not a mesh per chair.
    expect(hs.atlas.width * hs.atlas.height).toBeLessThanOrEqual(2048 * 1024);
  });

  test('every shopfront faces the street it is on', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const { hs, road } = await page.evaluate(async () => ({
      hs: await window.Farm3DScene.highStreet(),
      road: window.Farm3DScene.roadNetwork().find((r) => r.id === 'high-street').pts,
    }));
    for (const u of hs.units) {
      let best = null;
      for (const [x, z] of road) {
        const d = Math.hypot(x - u.x, z - u.z);
        if (!best || d < best.d) best = { d, x, z };
      }
      // Turned to look at the road, not along it or away from it...
      const dot = ((best.x - u.x) * u.faceX + (best.z - u.z) * u.faceZ) / best.d;
      expect(dot, `${u.name} faces ${dot.toFixed(2)} towards High Street`).toBeGreaterThan(0.9);
      // ...and across a pavement from it, not standing in it or off up a lane.
      expect(best.d, `${u.name} is ${best.d.toFixed(2)} from the road`).toBeGreaterThan(3);
      expect(best.d).toBeLessThan(6);
    }
  });

  test('the shops stand on level ground, and none of them can be walked through', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const hs = await s.highStreet();
      const boxes = s.solids().boxes.filter((b) => b.id === 'terrace' || b.id === 'pharmacy');
      const uneven = [];
      for (const b of boxes) {
        for (let x = b.minX; x <= b.maxX + 1e-6; x += (b.maxX - b.minX) / 6) {
          for (let z = b.minZ; z <= b.maxZ + 1e-6; z += (b.maxZ - b.minZ) / 6) {
            const h = s.groundAt(x, z);
            if (Math.abs(h) > 1e-6) uneven.push(`${b.model} at (${x.toFixed(1)}, ${z.toFixed(1)}): ${h.toFixed(2)}`);
          }
        }
      }
      /* At every painted door: half a unit out on the pavement is somewhere
         she can stand, and half a unit in — behind the door — is not. Going
         in is through the door into the shop's own room, which is a place of
         its own (see "Farm City: inside the shops"); on the street the block
         stays solid, so she cannot walk through a shopfront. */
      const doors = hs.units.map((u) => ({
        name: u.name,
        outside: s.blocked(u.door.x + u.faceX * 0.7, u.door.z + u.faceZ * 0.7),
        inside: s.blocked(u.door.x - u.faceX * 0.5, u.door.z - u.faceZ * 0.5),
      }));
      return { uneven, doors, blocks: boxes.length, heights: boxes.map((b) => b.maxY - b.minY) };
    });
    expect(r.blocks).toBe(5);
    expect(r.uneven).toEqual([]);
    for (const d of r.doors) {
      expect(d.outside, `the pavement outside the ${d.name}`).toBe(false);
      expect(d.inside, `inside the ${d.name}`).toBe(true);
    }
    /* A town, not a city: nothing over four storeys. The tallest is 10.1 to
       its cornice, and its chimneys take it to 12.7; a fifth storey would be
       15 with them. */
    for (const h of r.heights) expect(h).toBeLessThan(13);
  });

  test('she can walk the pavement past every terrace, and under every awning', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const her = await page.waitForFunction(() => window.Farm3DScene.farmerHeight())
      .then((h) => h.jsonValue());
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const hs = await s.highStreet();
      /* A flood fill over the north pavement — the strip between the shop
         walls and the kerb — from its west end, in steps smaller than she is
         wide. The tables, chairs, boards and sacks are solid; what matters is
         that they leave a way through rather than closing the pavement. */
      const face = hs.blocks.find((b) => b.key === 'grocer').faceZ;
      const STEP = 0.2;
      const x0 = -0.6;
      const x1 = 27.0;
      const z0 = face + 0.15;
      const z1 = -30.9;
      const nx = Math.round((x1 - x0) / STEP);
      const nz = Math.round((z1 - z0) / STEP);
      const free = (i, k) => !s.blocked(x0 + i * STEP, z0 + k * STEP);
      const seen = new Set();
      const queue = [];
      for (let k = 0; k <= nz; k += 1) if (free(0, k)) { queue.push([0, k]); seen.add(`0,${k}`); }
      let east = false;
      while (queue.length) {
        const [i, k] = queue.shift();
        if (i === nx) { east = true; break; }
        for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di;
          const nk = k + dk;
          if (ni < 0 || ni > nx || nk < 0 || nk > nz || seen.has(`${ni},${nk}`)) continue;
          seen.add(`${ni},${nk}`);
          if (free(ni, nk)) queue.push([ni, nk]);
        }
      }
      return {
        east,
        start: queue.length + seen.size > 0,
        overhead: hs.units.flatMap((u) => [u.lowestOverhead, u.parasolRim]).filter((v) => v !== null),
      };
    });
    expect(r.east, 'the north pavement runs through from the square to Hardware & Feed').toBe(true);
    /* The lowest edge of anything she walks under — an awning's scalloped
       valance, a parasol's skirt — clears her head. */
    expect(r.overhead.length).toBeGreaterThan(6);
    for (const h of r.overhead) expect(h).toBeGreaterThan(her + 0.05);
  });

  test("she can walk up to every shop's door from the street", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    /* A flood fill in front of each shop, from the middle of High Street
       to the pavement just outside the door, through the tables, boards,
       stands and planters. The café's A-board once stood in the one aisle
       its two tables left, 0.21 off each, and nobody could reach the door
       — the door test above asks only whether that spot is solid, and it
       was not: it was free and fenced in. */
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const hs = await s.highStreet();
      const street = s.roadNetwork().find((n) => n.id === 'high-street').pts;
      const STEP = 0.2;
      return hs.units.map((u) => {
        const goal = [u.door.x + u.faceX * 0.7, u.door.z + u.faceZ * 0.7];
        let road = street[0];
        for (const p of street) {
          if (Math.hypot(p[0] - goal[0], p[1] - goal[1]) < Math.hypot(road[0] - goal[0], road[1] - goal[1])) road = p;
        }
        const x0 = Math.min(goal[0], road[0]) - 3.5;
        const z0 = Math.min(goal[1], road[1]) - 1;
        const nx = Math.round((Math.max(goal[0], road[0]) + 3.5 - x0) / STEP);
        const nz = Math.round((Math.max(goal[1], road[1]) + 1 - z0) / STEP);
        const cell = ([x, z]) => [Math.round((x - x0) / STEP), Math.round((z - z0) / STEP)];
        const [gi, gk] = cell(goal);
        const start = cell(road);
        const seen = new Set([start.join()]);
        const queue = [start];
        let reached = false;
        while (queue.length) {
          const [i, k] = queue.shift();
          if (Math.abs(i - gi) <= 1 && Math.abs(k - gk) <= 1) { reached = true; break; }
          for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ni = i + di;
            const nk = k + dk;
            if (ni < 0 || ni > nx || nk < 0 || nk > nz || seen.has(`${ni},${nk}`)) continue;
            seen.add(`${ni},${nk}`);
            if (!s.blocked(x0 + ni * STEP, z0 + nk * STEP)) queue.push([ni, nk]);
          }
        }
        return { name: u.name, reached };
      });
    });
    expect(r).toHaveLength(6);
    for (const d of r) expect(d.reached, `the way to the ${d.name}'s door`).toBe(true);
  });

  test('the tools are sold at Hardware & Feed', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      return {
        shop: s.toolShop(),
        block: s.solids().boxes.find((b) => b.model === 'hardware'),
        city: s.city(),
      };
    });
    /* The counter is inside the shop: the strip in front of it lies within
       the walls of the Hardware & Feed block, not out on the pavement... */
    expect(r.shop.shop).toBe('hardware');
    expect(r.shop.minX).toBeGreaterThan(r.block.minX);
    expect(r.shop.maxX).toBeLessThan(r.block.maxX);
    expect(r.shop.minZ).toBeGreaterThan(r.block.minZ);
    expect(r.shop.maxZ).toBeLessThan(r.block.maxZ);
    /* ...and nowhere near the square, where the stalls used to be: a
       counter that still opened in the square would be the old shop with a
       new sign on it. */
    const cx = (r.shop.minX + r.shop.maxX) / 2;
    const cz = (r.shop.minZ + r.shop.maxZ) / 2;
    expect(Math.hypot(cx - r.city.x, cz - r.city.z)).toBeGreaterThan(15);
  });
});

/* ------------------------------------------------------------------ */
/* Farm City: the City Hall, the Police Station and the civic square   */
/* ------------------------------------------------------------------ */

test.describe('Farm City: the City Hall and the Police Station', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };
  const civic = (page) => page.evaluate(() => window.Farm3DScene.civic());

  test('both stand on level ground, and neither can be walked through', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const c = await s.civic();
      const boxes = s.solids().boxes.filter((b) => b.id === 'city-hall' || b.id === 'police-station');
      const uneven = [];
      for (const b of boxes) {
        for (let x = b.minX; x <= b.maxX + 1e-6; x += (b.maxX - b.minX) / 6) {
          for (let z = b.minZ; z <= b.maxZ + 1e-6; z += (b.maxZ - b.minZ) / 6) {
            const h = s.groundAt(x, z);
            if (Math.abs(h) > 1e-6) uneven.push(`${b.id} at (${x.toFixed(1)}, ${z.toFixed(1)}): ${h.toFixed(2)}`);
          }
        }
      }
      const hall = c.hall;
      const pol = c.police;
      return {
        ids: [...new Set(boxes.map((b) => b.id))].sort(),
        uneven,
        // Behind each front door is solid...
        hallInside: s.blocked(hall.door.x - hall.faceX * 0.6, hall.door.z - hall.faceZ * 0.6),
        policeInside: s.blocked(pol.door.x - pol.faceX * 0.6, pol.door.z - pol.faceZ * 0.6),
        // ...and in front of the City Hall's steps, and of the station's, is not.
        hallOutside: s.blocked(hall.x, hall.steps.maxZ + 0.7),
        policeOutside: s.blocked(pol.door.x + pol.faceX * 2.0, pol.door.z + pol.faceZ * 2.0),
      };
    });
    expect(r.ids).toEqual(['city-hall', 'police-station']);
    expect(r.uneven).toEqual([]);
    expect(r.hallInside).toBe(true);
    expect(r.policeInside).toBe(true);
    expect(r.hallOutside).toBe(false);
    expect(r.policeOutside).toBe(false);
  });

  test("the City Hall's clock keeps the farm's own time", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    /* Set the farm's clock, let a frame draw, and read the hands off the
       meshes. */
    for (const want of [18, 3]) {
      const { shown, now } = await page.evaluate(async (h) => {
        state.hour = h;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return { shown: window.Farm3DScene.civicClock(), now: window.Farm3DBridge.daySkyState().hour };
      }, want);
      expect(shown.dials).toBe(2);
      /* The farm's day keeps going while the frames draw, so the hands are
         held to the farm's clock as it reads now, and to the hour that was
         set only to within a few minutes of it. */
      expect(Math.abs(shown.hours - now)).toBeLessThan(0.2);
      expect(Math.abs(shown.hours - want)).toBeLessThan(1);
      const hourHand = ((shown.hours % 12) / 12) * 360;
      const minuteHand = (shown.hours % 1) * 360;
      const off = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
      expect(off(shown.hourAngle, hourHand)).toBeLessThan(1);
      expect(off(shown.minuteAngle, minuteHand)).toBeLessThan(1);
    }
  });

  test('the City Hall closes the east end of High Street and faces its square', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const { c, end } = await page.evaluate(async () => {
      const street = window.Farm3DScene.roadNetwork().find((r) => r.id === 'high-street').pts;
      return { c: await window.Farm3DScene.civic(), end: street[street.length - 1] };
    });
    const { hall, plaza } = c;
    // The street runs up to the foot of its steps...
    expect(Math.abs(end[0] - hall.x)).toBeLessThan(3);
    expect(hall.steps.maxZ).toBeLessThan(end[1]);
    // ...and the square is in front of it, across the street.
    const px = (plaza.minX + plaza.maxX) / 2 - hall.x;
    const pz = (plaza.minZ + plaza.maxZ) / 2 - hall.z;
    expect((px * hall.faceX + pz * hall.faceZ) / Math.hypot(px, pz)).toBeGreaterThan(0.9);
    expect(plaza.minZ).toBeGreaterThan(end[1]);
    /* A landmark: its weathervane is the highest point in town, by a clear
       margin over the tallest shop — and a clock tower, not a tower block,
       at under twenty. */
    const tallest = await page.evaluate(() => Math.max(...window.Farm3DScene.solids().boxes
      .filter((b) => b.id !== 'city-hall' && b.maxZ < -18 && b.minX > -14)
      .map((b) => b.maxY - b.minY)));
    expect(hall.top).toBeGreaterThan(tallest + 4);
    expect(hall.top).toBeLessThan(20);
    expect(hall.columns).toBe(6);
  });

  test('the Police Station faces the square, with its blue lamp and two cars outside', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const c = await s.civic();
      return { c, city: s.city(), cars: s.solids().boxes.filter((b) => b.id === 'police-car') };
    });
    const pol = r.c.police;
    const dx = r.city.x - pol.x;
    const dz = r.city.z - pol.z;
    expect((dx * pol.faceX + dz * pol.faceZ) / Math.hypot(dx, dz)).toBeGreaterThan(0.5);
    // The lamp hangs over the door, above head height.
    expect(Math.hypot(pol.lamp.x - pol.door.x, pol.lamp.z - pol.door.z)).toBeLessThan(1);
    expect(pol.lamp.y).toBeGreaterThan(3);
    // Two police cars, each wholly on the station's forecourt.
    expect(r.cars).toHaveLength(2);
    const f = pol.forecourt;
    for (const car of r.cars) {
      expect(car.minX).toBeGreaterThanOrEqual(f.minX);
      expect(car.maxX).toBeLessThanOrEqual(f.maxX);
      expect(car.minZ).toBeGreaterThanOrEqual(f.minZ);
      expect(car.maxZ).toBeLessThanOrEqual(f.maxZ);
    }
  });

  test('the civic square is level, its fountain solid, and she can walk round it', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const { plaza } = await s.civic();
      const uneven = [];
      for (let x = plaza.minX; x <= plaza.maxX + 1e-6; x += 0.5) {
        for (let z = plaza.minZ; z <= plaza.maxZ + 1e-6; z += 0.5) {
          if (Math.abs(s.groundAt(x, z)) > 1e-6) uneven.push([x, z]);
        }
      }
      /* Round the fountain on a ring between its basin and the benches:
         every step of the circle free, or the benches have fenced it in. */
      const f = plaza.fountain;
      const ring = [];
      for (let k = 0; k < 48; k += 1) {
        const a = (k / 48) * Math.PI * 2;
        ring.push(s.blocked(f.x + Math.sin(a) * 2.75, f.z + Math.cos(a) * 2.75));
      }
      return { uneven, centre: s.blocked(f.x, f.z), ring, benches: plaza.benches, beds: plaza.beds };
    });
    expect(r.uneven).toEqual([]);
    expect(r.centre).toBe(true);
    expect(r.ring.filter(Boolean)).toEqual([]);
    expect(r.benches).toBe(4);
    expect(r.beds).toBe(3);
  });

  test('she can walk to every part of the civic square from High Street', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    /* Walked, not just tested for solids: each step from the last through
       the same clamp her feet go through. The square's level ground reaches
       three and a half units south of the town's, and the walk was the
       town's rectangle alone — it stopped her a step past the fountain, with
       55 of the square's sampled points out of reach. */
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const { plaza } = await s.civic();
      const STEP = 0.25;
      const x0 = plaza.minX - 0.5;
      const z0 = -29;
      const nx = Math.round((plaza.maxX + 0.5 - x0) / STEP);
      const nz = Math.round((plaza.maxZ - z0) / STEP);
      const P = (i, k) => [x0 + i * STEP, z0 + k * STEP];
      const seen = new Uint8Array((nx + 1) * (nz + 1));
      const id = (i, k) => k * (nx + 1) + i;
      // From the middle of High Street, in front of the City Hall.
      const start = [Math.round((36 - x0) / STEP), Math.round((-28.6 - z0) / STEP)];
      seen[id(...start)] = 1;
      const queue = [start];
      while (queue.length) {
        const [i, k] = queue.pop();
        const [fx, fz] = P(i, k);
        for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + di;
          const nk = k + dk;
          if (ni < 0 || ni > nx || nk < 0 || nk > nz || seen[id(ni, nk)]) continue;
          const [x, z] = P(ni, nk);
          const to = s.walkClamp(fx, fz, x, z);
          if (Math.hypot(to.x - x, to.z - z) > 1e-6 || s.blocked(x, z)) continue;
          seen[id(ni, nk)] = 1;
          queue.push([ni, nk]);
        }
      }
      /* Every free point of the square but its last tenth of a unit, which
         is the half-unit the walk is held in from the edge of level ground. */
      const missed = [];
      let free = 0;
      for (let i = 0; i <= nx; i += 1) {
        for (let k = 0; k <= nz; k += 1) {
          const [x, z] = P(i, k);
          if (x < plaza.minX || x > plaza.maxX || z < plaza.minZ || z > plaza.maxZ - 0.15) continue;
          if (s.blocked(x, z)) continue;
          free += 1;
          if (!seen[id(i, k)]) missed.push([x, z]);
        }
      }
      return { free, missed: missed.slice(0, 10), count: missed.length };
    });
    expect(r.free).toBeGreaterThan(600);
    expect(r.missed).toEqual([]);
  });
});

/* ------------------------------------------------------------------ */
/* Farm City: the streets, after dark, and what the town costs          */
/* ------------------------------------------------------------------ */

test.describe('Farm City: the streets, after dark, and what the town costs', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };

  test('High Street has pavements, lamps and crossings, none of them in the road', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const st = await s.streetscape();
      const net = s.roadNetwork();
      const gap = (b) => Math.min(...net.flatMap((n) => n.pts.map(([x, z]) => Math.hypot(
        Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ),
      ))));
      const boxes = s.solids().boxes.filter((b) => b.id === 'street-lamp' || b.id === 'beacon');
      return {
        st,
        lamps: boxes.filter((b) => b.id === 'street-lamp').length,
        beacons: boxes.filter((b) => b.id === 'beacon').length,
        nearest: Math.min(...boxes.map(gap)),
        carStopped: net.flatMap((n) => n.pts).filter(([x, z]) => s.carBlockedAt(x, z)).length,
      };
    });
    // Pavement on both sides of the street, broken where the other roads come in.
    expect(r.st.strips.filter((p) => p.side > 0).length).toBeGreaterThanOrEqual(1);
    expect(r.st.strips.filter((p) => p.side < 0).length).toBeGreaterThanOrEqual(2);
    expect(r.lamps).toBeGreaterThanOrEqual(10);
    expect(r.st.crossings).toHaveLength(2);
    // A beacon either side of each crossing.
    expect(r.beacons).toBe(4);
    // Solid, and standing on the pavement rather than in the carriageway.
    expect(r.nearest).toBeGreaterThan(2.5);
    expect(r.carStopped).toBe(0);
    // The pavement sits below the stone step at every shop door, 0.08.
    expect(r.st.kerb.pavement).toBeLessThan(0.08);
  });

  test('the north pavement runs unbroken from the old square to the City Hall', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    /* Neither road that comes into High Street carries on past its centre
       line, so nothing crosses the north side. The first layout asked only
       how near each point was to the other roads' samples, and their last
       samples sit on the centre line, 2.5 from the far pavement: it left
       the Greengrocer's front, and the alley by Hardware & Feed, as grass. */
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const st = await s.streetscape();
      const street = s.roadNetwork().find((n) => n.id === 'high-street').pts;
      return { north: st.strips.filter((p) => p.side > 0), first: street[0], last: street[street.length - 1] };
    });
    expect(r.north).toHaveLength(1);
    expect(r.north[0].from[0]).toBeCloseTo(r.first[0], 1);
    expect(r.north[0].to[0]).toBeCloseTo(r.last[0], 1);
  });

  test('the lamps come on at dusk, and the windows brighten with them', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const at = (phase) => page.evaluate(async (p) => {
      state.hour = (12 + p * 24) % 24;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return window.Farm3DScene.townLights();
    }, phase);
    // Noon, and midnight: phase 0 and a half.
    const noon = await at(0);
    const night = await at(0.5);
    expect(noon.lit).toBeLessThan(0.05);
    expect(noon.pools).toBeLessThan(0.05);
    expect(night.lit).toBeGreaterThan(0.9);
    expect(night.glass).toBeGreaterThan(noon.glass * 5);
    expect(night.pools).toBeGreaterThan(0.5);
    expect(night.shops).toBeGreaterThan(noon.shops);
    expect(night.civic).toBeGreaterThan(noon.civic);
  });

  test('the beacons at the crossings blink, day and night', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      return [[0, 10.2], [0, 11.2], [1, 10.2], [1, 11.2]].map(([n, t]) => s.townLightsAt(n, t).beacon);
    });
    // Lit one second, dim the next, whatever the hour.
    expect(Math.abs(r[0] - r[1])).toBeGreaterThan(1);
    expect(Math.abs(r[2] - r[3])).toBeGreaterThan(1);
  });

  test('the town holds to the same draw budget as the farm, from inside it', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.foliageReady());
    /* Down High Street, at the City Hall from its square, at the Police
       Station from the old square, and over the whole town from above the
       farm's north fence. The ceilings are the farm's: 300 calls, 100,000
       triangles. */
    const views = [
      [[12, 5.5, -21.5], [12, 4.2, -36]],
      [[36, 3.5, -21.5], [36, 6.5, -36]],
      [[-3, 3.2, -30], [-8, 2.8, -37.5]],
      [[10, 22, 0], [18, 2, -33]],
    ];
    for (const [pos, target] of views) {
      const cost = await page.evaluate(([p, t]) => window.Farm3DScene.drawCostFrom(p, t), [pos, target]);
      expect(cost.calls, `calls from ${pos}`).toBeLessThanOrEqual(300);
      expect(cost.triangles, `triangles from ${pos}`).toBeLessThanOrEqual(100_000);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Smoke                                                               */
/* ------------------------------------------------------------------ */

test('the page loads with no console errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await load(page, makeSave());
  // Every tab, Farm City's included, by data-tab rather than by a name
  // pattern: /Farm/ matches two of them since the rename.
  for (const tab of ['animals', 'market', 'city', 'achievements', 'dream', 'farm']) {
    await page.locator(`.tab-btn[data-tab="${tab}"]`).click();
  }
  await page.waitForTimeout(1200);

  expect(errors).toEqual([]);
});

/* ------------------------------------------------------------------ */
/* Inside the shops                                                    */
/* ------------------------------------------------------------------ */

test.describe('Farm City: inside the shops', () => {
  const SHOPS = ['grocer', 'bakery', 'cafe', 'restaurant', 'pharmacy', 'hardware'];
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
  };
  const doorOf = (page, id) => page.evaluate((k) => window.Farm3DScene.shopDoors().find((d) => d.id === k), id);
  const standOutside = async (page, id) => {
    const d = await doorOf(page, id);
    await page.evaluate((p) => window.Farm3DScene.putFarmerAt(p.x, p.z), d.outside);
    // The camera comes round to the south side's shops on the next frame, and
    // which way "up" is comes round with it.
    await twoFrames(page);
    return d;
  };
  const twoFrames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  /* Holds the stick so that she walks a direction on the ground, whichever
     way the camera is looking — the inverse of how the scene reads the
     stick against the camera's yaw. Pressing "up" walks into a shop on the
     north side of the street from the farm's default camera, and straight
     away from the Pharmacy on the south side. */
  const walkTowards = (page, [wx, wz]) => page.evaluate(([x, z]) => {
    const yaw = window.Farm3DScene.cameraYaw();
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    window.Farm3DScene.drive(x * c - z * s, x * s + z * c);
  }, [wx, wz]);

  test('every shop that opens is offered from the pavement, and the prompt takes her in', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    // And the two that are not shops, which have a file of their own (offices.spec.js).
    expect(await page.evaluate(() => window.Farm3DScene.shopDoors().map((d) => d.id))).toEqual([...SHOPS, 'hall', 'police']);
    const prompt = page.locator('#actionPrompt');
    for (const id of SHOPS) {
      const d = await standOutside(page, id);
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.reachable()?.id)).toBe(id);
      await expect(prompt).toHaveText(`🚪 Go into the ${d.name}`);
      await prompt.click();
      const r = await page.evaluate(() => ({ room: window.Farm3DScene.interior(), at: window.Farm3DScene.farmerAt() }));
      expect(r.room.id).toBe(id);
      // On the mat inside the door, where the way back out is offered.
      expect(Math.hypot(r.at.x - r.room.door.inside.x, r.at.z - r.room.door.inside.z)).toBeLessThan(1e-6);
      await expect(prompt).toHaveText('🚪 Back out to High Street');
      await page.evaluate(() => window.Farm3DScene.leave());
    }

    // And that is every shop on High Street: none is a painted door now.
    const units = await page.evaluate(async () => (await window.Farm3DScene.highStreet()).units.map((u) => u.id));
    expect([...units].sort()).toEqual([...SHOPS].sort());
  });

  test('in every shop, all of the floor can be reached from the door, and nothing solid walked through', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    const FURNITURE = {
      grocer: ['window-display', 'side-stand', 'table', 'counter', 'sacks', 'preserves'],
      hardware: ['window-left', 'window-right', 'lines-left', 'lines-right', 'counter', 'tool-wall', 'feed-stack'],
      bakery: ['window-display', 'bread-stand', 'counter', 'tea-table-1', 'tea-table-2', 'dresser'],
      cafe: ['window-table-left', 'window-table-right', 'banquette', 'banquette-table', 'counter', 'papers', 'fig'],
      restaurant: ['table-1', 'table-2', 'table-3', 'table-4', 'booking-stand', 'bar', 'wine-rack'],
      pharmacy: ['window-display', 'shelves-left', 'shelves-right', 'plaster-spinner', 'gondola', 'weighing-machine', 'counter'],
    };
    for (const id of SHOPS) {
      const r = await page.evaluate(async (k) => {
        const s = window.Farm3DScene;
        const frontage = (await s.highStreet()).units.find((u) => u.id === k).width;
        s.leave();
        s.enter(k);
        const room = s.interior();
        const w = room.walk;
        /* A flood fill over the room from the mat, each step through the
           same clamp and the same solids her feet go through in here. Every
           free point has to be reached — a free point that cannot be is a
           corner fenced off by the furniture — and the counter's front,
           where a customer stands, has to be one of them. */
        const STEP = 0.1;
        // Rounded down, so the last row and column are on the floor.
        const nx = Math.floor((w.maxX - w.minX) / STEP + 1e-9);
        const nz = Math.floor((w.maxZ - w.minZ) / STEP + 1e-9);
        const P = (i, j) => [w.minX + i * STEP, w.minZ + j * STEP];
        const seen = new Uint8Array((nx + 1) * (nz + 1));
        const idx = (i, j) => j * (nx + 1) + i;
        const start = [Math.round((room.door.inside.x - w.minX) / STEP), Math.round((room.door.inside.z - w.minZ) / STEP)];
        seen[idx(...start)] = 1;
        const queue = [start];
        while (queue.length) {
          const [i, j] = queue.pop();
          const [fx, fz] = P(i, j);
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const ni = i + di;
            const nj = j + dj;
            if (ni < 0 || ni > nx || nj < 0 || nj > nz || seen[idx(ni, nj)]) continue;
            const [x, z] = P(ni, nj);
            const to = s.walkClamp(fx, fz, x, z);
            if (Math.hypot(to.x - x, to.z - z) > 1e-6 || s.blocked(x, z)) continue;
            seen[idx(ni, nj)] = 1;
            queue.push([ni, nj]);
          }
        }
        let free = 0;
        const fenced = [];
        let counter = false;
        for (let i = 0; i <= nx; i += 1) {
          for (let j = 0; j <= nz; j += 1) {
            const [x, z] = P(i, j);
            if (s.blocked(x, z)) continue;
            free += 1;
            if (!seen[idx(i, j)]) fenced.push([+x.toFixed(2), +z.toFixed(2)]);
            else if (Math.hypot(x - room.counter.x, z - room.counter.z) < 0.15) counter = true;
          }
        }
        // Whichever way she pushes at a wall, she is held inside the room.
        const d = room.door.inside;
        const held = [[w.minX - 3, d.z], [w.maxX + 3, d.z], [d.x, w.minZ - 3]]
          .map(([x, z]) => s.walkClamp(d.x, d.z, x, z))
          .every((p) => p.x >= w.minX - 1e-9 && p.x <= w.maxX + 1e-9 && p.z >= w.minZ - 1e-9);
        return { free, fenced: fenced.slice(0, 10), counter, held, room, frontage };
      }, id);
      expect(r.free, id).toBeGreaterThan(400);
      expect(r.fenced, `${id}: free floor nobody can get to`).toEqual([]);
      expect(r.counter, `${id}: the front of the counter`).toBe(true);
      expect(r.held, id).toBe(true);
      expect(r.room.furniture).toEqual(expect.arrayContaining(FURNITURE[id]));
      /* Each room is its shop's block less the block's walls — or its side
         of the block's party wall — and so at least as wide as its own
         shopfront. */
      expect(r.room.floor.width, id).toBeGreaterThanOrEqual(r.frontage);
      // And as deep as its block less its walls: the shallowest, the
      // Pharmacy's, is 5.4 from the shopfront back.
      expect(r.room.floor.depth, id).toBeGreaterThan(4.5);
    }
  });

  test('the camera sees the whole of every shop and her in it, on a desktop and on a phone', async ({ page }) => {
    test.slow();
    for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await load(page, makeSave());
      await ready(page);
      for (const id of SHOPS) {
        await page.evaluate((k) => { window.Farm3DScene.leave(); window.Farm3DScene.enter(k); }, id);
        await twoFrames(page);
        const f = await page.evaluate(() => window.Farm3DScene.interiorFraming());
        const inside = (p) => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
        for (const c of f.corners) expect(inside(c), `a corner of the ${id} at ${viewport.width}px`).toBe(true);
        expect(inside(f.farmer)).toBe(true);
        // Clear of the stick and the prompt along the bottom of the picture.
        expect(Math.min(...f.corners.map((c) => c.y))).toBeGreaterThan(-0.8);
      }
    }
  });

  test('walking on out through the door comes back out onto High Street', async ({ page }) => {
    /* Into all six shops, building each room, like the other tests here
       that visit all six: 25 seconds alone on this machine, before the
       windows as after them, and over the minute with three workers
       beside it. */
    test.slow();
    await load(page, makeSave());
    await ready(page);
    for (const id of SHOPS) {
      const d = await doorOf(page, id);
      await page.evaluate((k) => window.Farm3DScene.enter(k), id);
      await walkTowards(page, [d.out.x, d.out.z]);
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.interior()), { timeout: 15_000 }).toBeNull();
      /* And on: still holding the stick the same way, she walks away from
         the door rather than back in through it. Out of the Pharmacy — the
         one shop facing north — she did walk straight back in, because the
         street's camera came back looking the other way. */
      await page.waitForTimeout(1000);
      expect(await page.evaluate(() => window.Farm3DScene.interior()), `${id}: back in`).toBeNull();
      await page.evaluate(() => window.Farm3DScene.drive(0, 0));
      const r = await page.evaluate(() => {
        const s = window.Farm3DScene;
        const at = s.farmerAt();
        return { at, blocked: s.blocked(at.x, at.z) };
      });
      // Out on the pavement in front of the door, or on past it, and free.
      expect(Math.abs((r.at.x - d.x) * d.out.z - (r.at.z - d.z) * d.out.x), id).toBeLessThan(0.6);
      expect((r.at.z - d.z) * d.out.z + (r.at.x - d.x) * d.out.x, id).toBeGreaterThan(0.5);
      expect(r.blocked).toBe(false);
    }
  });

  test('pressing on into the door from the pavement takes her in', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    for (const id of SHOPS) {
      const d = await standOutside(page, id);
      await walkTowards(page, [-d.out.x, -d.out.z]);
      await expect.poll(() => page.evaluate(() => window.Farm3DScene.interior()?.id), { timeout: 15_000 }).toBe(id);
      await page.evaluate(() => { window.Farm3DScene.drive(0, 0); window.Farm3DScene.leave(); });
    }
  });

  /* A picture in three seconds is what a poor telephone may have to do with. She turned
     round in one go, came out of it a centimetre beside the door and stood against the wall. */
  test('whichever way she was facing, and however few pictures there are; and held on to, the stick does not take her out again', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    for (const id of SHOPS) {
      const d = await standOutside(page, id);
      const got = await page.evaluate(async ({ d: door, k }) => {
        const s = window.Farm3DScene; const out = []; const [x, z] = [-door.out.x, -door.out.z];
        // The first time with the camera as the last shop left it: that is towards it, at the Pharmacy.
        for (const [turn, dt] of [[0, 0.05], [Math.PI, 3], [-2.6, 3]]) {
          const yaw = s.cameraYaw(); const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
          s.putFarmerAt(door.outside.x, door.outside.z, Math.atan2(x, z) + turn);
          const { inside } = s.pushOn(x * c - z * n, x * n + z * c, 9, dt); if (inside !== k) out.push({ turn, dt, inside });
          if (inside) { s.leave(); await new Promise((r) => setTimeout(r, 620)); } // not straight in again
        }
        return out;
      }, { d, k: id });
      expect(got, id).toEqual([]);
    }
  });

  test('a little beside the door and pressed on towards it, she goes the last bit by herself, and out again', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const got = await page.evaluate(async (ids) => {
      const s = window.Farm3DScene; const out = { wrong: [], ins: 0, outs: 0 }; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const push = (x, z, seconds) => { const yaw = s.cameraYaw(); const [c, n] = [Math.cos(yaw), Math.sin(yaw)]; s.pushOn(x * c - z * n, x * n + z * c, seconds); };
      for (const id of ids) for (const [by, want] of [[0.9, false], [-0.9, false], [0.35, true], [-0.35, true]]) {
        if (id === 'pharmacy' && by === 0.35) continue; // there she has the light of the crossing before her, and it is round that she has to go
        const d = s.shopDoors().find((q) => q.id === id); const a = Math.sign(by) * (d.half + Math.abs(by));
        s.putFarmerAt(d.x + d.out.x * 1.1 + d.out.z * a, d.z + d.out.z * 1.1 - d.out.x * a, Math.atan2(-d.out.x, -d.out.z)); push(-d.out.x, -d.out.z, 3);
        if ((s.interior()?.id === id) !== want) out.wrong.push(['in', id, by, s.interior()?.id ?? null]); if (!s.interior()) continue;
        if (!want) { s.leave(); await wait(650); continue; } // in at the next shop's, which that is beside
        out.ins += 1; for (let k = 0; k < 2; k += 1) await new Promise((r) => requestAnimationFrame(r)); // the stick let go of
        const { door } = s.interior(); const b = Math.sign(by) * ((door.x1 - door.x0) / 2 + 0.15);
        s.putFarmerAt(door.inside.x - door.out.x * 0.5 + door.out.z * b, door.inside.z - door.out.z * 0.5 - door.out.x * b, Math.atan2(door.out.x, door.out.z));
        const p = s.farmerAt(); push(door.out.x, door.out.z, 0.1); const q = s.farmerAt();
        if (Math.abs((q.x - p.x) * door.out.z - (q.z - p.z) * door.out.x) < 0.03) { push(door.out.x, door.out.z, 2.5); if (s.interior()) out.wrong.push(['out', id, by]); else out.outs += 1; }
        if (s.interior()) s.leave(); await wait(650);
      }
      return out;
    }, SHOPS);
    expect(got.wrong).toEqual([]); expect(got.ins).toBe(SHOPS.length * 2 - 1); expect(got.outs).toBeGreaterThan(6);
  });

  test('inside, only the room is drawn, and it costs less than the street', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    for (const id of SHOPS) {
      await page.evaluate((k) => { window.Farm3DScene.leave(); window.Farm3DScene.enter(k); }, id);
      await twoFrames(page);
      await twoFrames(page);
      const cost = await page.evaluate(() => window.Farm3DScene.drawCost());
      /* Measured at 80 calls and 15,100 triangles in the Greengrocer, 83
         and 12,000 in Hardware & Feed, 82 and 15,900 in the Bakery, 82 and
         6,600 in the Café, 83 and 12,100 in the Restaurant, 82 and 9,500 in
         the Pharmacy: each room's materials, her, and its shopkeeper. The street from the pavement outside is 38,000
         triangles; the farm's ceilings are 300 and 100,000. */
      expect(cost.calls, id).toBeGreaterThan(0);
      expect(cost.calls, id).toBeLessThanOrEqual(120);
      expect(cost.triangles, id).toBeLessThanOrEqual(30_000);
    }
  });

  test("the farm's errands wait while she is in a shop", async ({ page }) => {
    await load(page, makeSave({
      unlockedAchievements: [...ACHIEVEMENT_IDS],
      plots: Array.from({ length: PLOT_COUNT }, (_, i) => (i === 0
        ? { crop: 'wheat', plantedAt: secondsAgo(60) } : { crop: null, plantedAt: null })),
    }));
    await ready(page);
    await page.evaluate(() => window.Farm3DScene.enter('grocer'));
    const before = await page.evaluate(() => window.Farm3DScene.farmerAt());
    await tapPlot(page.locator('#plotsGrid > *').first());
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => ({
      at: window.Farm3DScene.farmerAt(), pending: window.Farm3DScene.pendingActions(), room: window.Farm3DScene.interior()?.id,
    }));
    // Still in the shop, still on the mat, and the job still waiting.
    expect(r.room).toBe('grocer');
    expect(Math.hypot(r.at.x - before.x, r.at.z - before.z)).toBeLessThan(1e-6);
    expect(r.pending).toBe(1);
    // Out on the street it waits still; and at home she goes and does it.
    await page.evaluate(() => window.Farm3DScene.leave());
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.Farm3DScene.pendingActions())).toBe(1);
    await page.evaluate(() => {
      const s = window.Farm3DScene;
      s.board();
      s.travel('khoni');
      s.alight();
      s.putHerAt(...s.yardPoint(3.2, 3.4));
    });
    await expect.poll(async () => (await readSave(page)).inventory.wheat, { timeout: 20_000 }).toBeGreaterThan(0);
  });

  test('the lamps light every shop after dark, and the shopkeepers know the time of day', async ({ page }) => {
    /* Into all six shops, building each room, like the other tests here
       that visit all six: 25 seconds alone on this machine, before the
       windows as after them, and over the minute with three workers
       beside it. */
    test.slow();
    // In midwinter, when it is dark well before any of them shuts.
    await load(page, makeSave({ day: 24, hurricanesSeen: 9 }));
    await ready(page);
    const opens = await page.evaluate(() => window.Farm3DBridge.opening);
    for (const id of SHOPS) {
      const at = async (hour) => {
        await page.evaluate(async ([h, k]) => {
          state.hour = h;
          window.Farm3DScene.leave();
          window.Farm3DScene.enter(k);
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        }, [hour, id]);
        return {
          lights: await page.evaluate(() => window.Farm3DScene.interiorLights()),
          said: await page.locator('#toast').textContent(),
        };
      };
      const noon = await at(12.2);
      const night = await at(19.5);
      const morning = await at(opens[id].from + 0.2);
      expect(night.lights.lamps[0], id).toBeGreaterThan(noon.lights.lamps[0] * 2);
      expect(night.lights.sun).toBeLessThan(noon.lights.sun);
      expect(night.lights.glow).toBeGreaterThan(noon.lights.glow);
      expect(noon.said, id).toContain('Afternoon');
      expect(night.said, id).toContain('Evening');
      expect(morning.said, id).toContain('Morning');
    }
  });

  test("the tools are sold over Hardware & Feed's counter, and nowhere else", async ({ page }) => {
    await load(page, makeSave({ coins: 9000 }));
    await ready(page);
    const atCity = () => page.evaluate(() => window.Farm3DScene.atCity());
    // On the pavement outside, the shop is shut...
    await standOutside(page, 'hardware');
    await expect.poll(atCity).toBe(false);
    // ...and inside, until she goes up to the counter.
    await page.evaluate(() => window.Farm3DScene.enter('hardware'));
    await expect.poll(atCity).toBe(false);
    await page.evaluate(() => {
      const c = window.Farm3DScene.interior().counter;
      window.Farm3DScene.putFarmerAt(c.x, c.z);
    });
    await expect.poll(atCity).toBe(true);

    // The prompt there opens the Farm City tab, and the tools are for sale.
    const prompt = page.locator('#actionPrompt');
    await expect(prompt).toHaveText('🔧 See the tools for sale');
    await prompt.click();
    await expect(page.locator('#cityTab')).toBeVisible();
    const sprinkler = page.locator('#upgradeList .upgrade-item').filter({ hasText: 'Sprinkler' }).getByRole('button');
    await expect(sprinkler).toBeEnabled();
    await expect(page.locator('#cityNote')).toBeHidden();
    await sprinkler.click();
    expect(await page.evaluate(() => state.upgrades.sprinkler)).toBe(1);

    // A step back from the counter and the shop is shut again.
    await page.evaluate(() => {
      const d = window.Farm3DScene.interior().door.inside;
      window.Farm3DScene.putFarmerAt(d.x, d.z);
    });
    await expect.poll(atCity).toBe(false);
    await expect(sprinkler).toBeDisabled();
    await expect(page.locator('#cityNote')).toContainText('counter');
  });

  test("Hardware & Feed's six lines show what the farm has bought", async ({ page }) => {
    await load(page, makeSave({ coins: 1_000_000 }));
    await ready(page);
    await page.evaluate(() => {
      window.Farm3DBridge.setCityOpen(true);
      for (const [k, n] of [['sprinkler', 1], ['feed', 2], ['tractor', 3]]) {
        for (let i = 0; i < n; i += 1) buyUpgrade(k);
      }
      window.Farm3DScene.enter('hardware');
    });
    await twoFrames(page);
    const r = await page.evaluate(() => ({
      lines: window.Farm3DScene.interior().lines,
      order: window.Farm3DBridge.UPGRADE_ORDER,
      stock: window.Farm3DScene.interiorStock(),
    }));
    // One card for every line the Farm City tab sells, in its order...
    expect(r.lines).toEqual(r.order);
    // ...a gold pip for every level bought, and SOLD OUT on the full one.
    expect(r.stock.sprinkler).toEqual({ pips: 1, soldOut: false });
    expect(r.stock.feed).toEqual({ pips: 2, soldOut: false });
    expect(r.stock.tractor).toEqual({ pips: 3, soldOut: true });
    expect(r.stock.pesticide).toEqual({ pips: 0, soldOut: false });

    // Buying another level shows on the next frame drawn.
    await page.evaluate(() => buyUpgrade('pesticide'));
    await twoFrames(page);
    expect((await page.evaluate(() => window.Farm3DScene.interiorStock())).pesticide).toEqual({ pips: 1, soldOut: false });
  });

  test("the Bakery's tea room is on the side of the door its table outside is on", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const outside = s.solids().boxes.find((b) => b.id === 'terrace:bakery');
      s.enter('bakery');
      const room = s.interior();
      return { outside, door: room.door, pieces: room.pieces };
    });
    /* Across the frontage, measured from the door: the table on the
       pavement and both tables inside it are on the same side, so the tea
       room is behind the window it is served at. */
    const across = (b) => ((b.minX + b.maxX) / 2 - r.door.inside.x) * r.door.out.z
      - ((b.minZ + b.maxZ) / 2 - r.door.inside.z) * r.door.out.x;
    const side = Math.sign(across(r.outside));
    expect(side).not.toBe(0);
    for (const id of ['tea-table-1', 'tea-table-2']) expect(Math.sign(across(r.pieces[id])), id).toBe(side);
    // And the cake counter is nearer the door's own side than either.
    for (const id of ['tea-table-1', 'tea-table-2']) {
      expect(across(r.pieces.counter) * side).toBeLessThan(across(r.pieces[id]) * side);
    }
  });

  test("the Café's room stops at its party wall with the Restaurant", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const hs = await s.highStreet();
      s.enter('cafe');
      return {
        floor: s.interior().floor,
        cafe: hs.units.find((u) => u.id === 'cafe'),
        restaurant: hs.units.find((u) => u.id === 'restaurant'),
        block: s.solids().boxes.find((b) => b.model === 'dining'),
      };
    });
    /* The two share one block. The Café's floor runs from the block's own
       end wall to a party wall that stands in the gap between the two
       frontages — past the Café's, short of the Restaurant's — so none of
       the Restaurant's side of the building is in it. */
    const cafeEdge = r.cafe.x + r.cafe.width / 2;
    const restaurantEdge = r.restaurant.x - r.restaurant.width / 2;
    expect(r.floor.maxX).toBeGreaterThan(cafeEdge - 0.2);
    expect(r.floor.maxX).toBeLessThan(restaurantEdge);
    expect(r.floor.minX).toBeGreaterThan(r.block.minX);
    expect(r.floor.minX - r.block.minX).toBeLessThan(0.3);
  });

  test("the Café's window tables are either side of its door, as its tables outside are", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const outside = s.solids().boxes.filter((b) => b.id === 'terrace:cafe');
      s.enter('cafe');
      const room = s.interior();
      return { outside, door: room.door, pieces: room.pieces };
    });
    const across = (b) => ((b.minX + b.maxX) / 2 - r.door.inside.x) * r.door.out.z
      - ((b.minZ + b.maxZ) / 2 - r.door.inside.z) * r.door.out.x;
    const outsideSides = r.outside.map((b) => Math.sign(across(b))).sort();
    const insideSides = ['window-table-left', 'window-table-right'].map((id) => Math.sign(across(r.pieces[id]))).sort();
    expect(outsideSides).toEqual([-1, 1]);
    expect(insideSides).toEqual(outsideSides);
  });

  test("the Restaurant takes the other side of the Café's party wall", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      s.enter('cafe');
      const cafe = s.interior().floor;
      s.leave();
      s.enter('restaurant');
      const restaurant = s.interior().floor;
      const block = s.solids().boxes.find((b) => b.model === 'dining');
      return { cafe, restaurant, block };
    });
    // One wall between them, a little over a tenth of a unit thick...
    const wall = r.restaurant.minX - r.cafe.maxX;
    expect(wall).toBeGreaterThan(0.05);
    expect(wall).toBeLessThan(0.2);
    // ...and between them the two rooms fill the block, end wall to end wall.
    expect(r.cafe.minX - r.block.minX).toBeLessThan(0.3);
    expect(r.block.maxX - r.restaurant.maxX).toBeLessThan(0.3);
  });

  test("the Restaurant's candles are lit at dusk, and flicker", async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const at = (hour) => page.evaluate(async (h) => {
      state.hour = h;
      window.Farm3DScene.leave();
      window.Farm3DScene.enter('restaurant');
      const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await frames();
      const first = window.Farm3DScene.interiorLights();
      await new Promise((r) => setTimeout(r, 400));
      await frames();
      return { first, then: window.Farm3DScene.interiorLights() };
    }, hour);
    const noon = await at(12.2);
    // Out at noon: no flame, no candlelight.
    expect(noon.first.flame).toBe(0);
    expect(Math.max(...noon.first.candles)).toBe(0);
    // Lit in the evening, all four...
    const night = await at(23);
    expect(night.first.candles).toHaveLength(4);
    expect(Math.min(...night.first.candles)).toBeGreaterThan(0.3);
    expect(night.first.flame).toBeGreaterThan(0.5);
    // ...and never quite steady.
    expect(night.then.candles[0]).not.toBeCloseTo(night.first.candles[0], 3);
    expect(night.first.steam).toBe(true);
  });

  test('the Pharmacy, the one shop across the street, is built facing north and seen from the north', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(() => {
      const s = window.Farm3DScene;
      const door = s.shopDoors().find((d) => d.id === 'pharmacy');
      s.enter('pharmacy');
      const room = s.interior();
      return { door, floor: room.floor, yaw: s.cameraYaw() };
    });
    // Its door looks north, across High Street...
    expect(r.door.out.z).toBeLessThan(-0.99);
    // ...so its room is the other way, behind the door to the south...
    expect(r.floor.minZ).toBeGreaterThan(r.door.z - 0.2);
    // ...and the camera inside stands out over the pavement to the north
    // and looks south into it: half a turn from the other shops' camera.
    expect(Math.abs(Math.abs(r.yaw) - Math.PI)).toBeLessThan(0.01);
  });
});

/* ------------------------------------------------------------------ */
/* Farm City: the rooms seen through the shop windows                  */
/* ------------------------------------------------------------------ */

test.describe('Farm City: through the shop windows', () => {
  const ready = async (page) => {
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    await toOldFarm(page);
    /* It is the glass that is looked at here, and not whoever is walking by in
       front of it: 64% of it was the street from along it, with nobody there, and
       from 42 to 98 with. */
    await page.evaluate(() => window.Farm3DScene.citizensOut(true));
  };
  const grocer = (page) => page.evaluate(() => window.Farm3DScene.shopWindows().find((w) => w.id === 'grocer'));
  const frames = (page, n) => page.evaluate((k) => new Promise((r) => {
    let i = 0;
    const f = () => (++i >= k ? r() : requestAnimationFrame(f));
    requestAnimationFrame(f);
  }), n);
  // Her at the Greengrocer's door, and the window photographed.
  const toTown = async (page) => {
    const d = await page.evaluate(() => window.Farm3DScene.shopDoors().find((x) => x.id === 'grocer'));
    await page.evaluate((p) => window.Farm3DScene.putFarmerAt(p.x, p.z), d.outside);
    await expect.poll(async () => (await grocer(page)).ready, { timeout: 30_000 }).toBe(true);
  };
  /* The street's own camera with her at the Greengrocer's door, which is
     where the photograph is taken from, narrowed onto the shopfront so its
     glass is thousands of pixels rather than hundreds. */
  const atDoor = (page) => page.evaluate(async () => {
    const u = (await window.Farm3DScene.highStreet()).units.find((x) => x.id === 'grocer');
    return { position: [u.x, 5.8, u.z + 14.7], target: [u.x, 1.1, u.z + 0.7], fov: 12 };
  });

  test('the Greengrocer\'s window shows its own room, by day, at dusk and after dark', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const view = await atDoor(page);
    const r = await page.evaluate((v) => {
      const s = window.Farm3DScene;
      const at = (night, painted = false) => s.windowAgreement('grocer', { ...v, night, painted });
      return { day: at(0), dusk: at(0.45), night: at(1), paintedDay: at(0, true), paintedNight: at(1, true) };
    }, view);
    // Most of the window is in view: its glass, under the awning.
    expect(r.day.pixels).toBeGreaterThan(4000);
    /* What it shows is the room, as near as a photograph of 512 texels can
       be to the room itself drawn at this camera: measured 5.1 by day and
       8.0 at midnight, out of 255. */
    expect(r.day.mean).toBeLessThan(8);
    expect(r.night.mean).toBeLessThan(12);
    // The goods painted in the window before were four and five times as far off.
    expect(r.paintedDay.mean).toBeGreaterThan(r.day.mean * 3);
    expect(r.paintedNight.mean).toBeGreaterThan(r.night.mean * 3);
    /* And at dusk, with the lamps halfway up, the two photographs mixed are
       still the room — no further from it than either is at its own end of
       the day. Measured 5.7. */
    expect(r.dusk.mean).toBeLessThan(Math.max(r.day.mean, r.night.mean) + 1);
  });

  test('nothing is photographed from the farm, and the glass covers the painted panes once it is', async ({ page }) => {
    /* Thirty frames on the farm on purpose, then the town: beside one of
       the tests that render the street from a dozen cameras, those frames
       come a second apart, and the minute ran out. */
    test.slow();
    await load(page, makeSave());
    await ready(page);
    /* From the farm the High Street is fifty units off, past the town's
       detail range: no room built for the window, no photograph taken, the
       painted window drawn — over a good few frames, not just the first. */
    await frames(page, 30);
    const farm = await grocer(page);
    expect(farm.roomBuilt).toBe(false);
    expect(farm.taken).toEqual({ dark: false, lamps: false });
    expect(farm.shown).toBe(false);

    await toTown(page);
    const town = await grocer(page);
    expect(town.shown).toBe(true);
    expect(town.roomBuilt).toBe(true);
    // Over the window and the door's pane, and exactly over them.
    const unit = await page.evaluate(async () => (await window.Farm3DScene.highStreet()).units.find((u) => u.id === 'grocer'));
    expect(town.panes).toBe(unit.glass.length);
    expect(unit.glass.map((g) => g.kind).sort()).toEqual(['door', 'window']);
    const xs = unit.glass.flatMap((g) => [g.x0, g.x1]);
    const ys = unit.glass.flatMap((g) => [g.y0, g.y1]);
    expect(town.bounds.min[0]).toBeCloseTo(unit.x + Math.min(...xs), 3);
    expect(town.bounds.max[0]).toBeCloseTo(unit.x + Math.max(...xs), 3);
    expect(town.bounds.min[1]).toBeCloseTo(Math.min(...ys), 3);
    expect(town.bounds.max[1]).toBeCloseTo(Math.max(...ys), 3);
    // A hair in front of the painted faces, never behind them.
    expect(town.bounds.min[2] - unit.z).toBeGreaterThan(Math.min(...unit.glass.map((g) => g.z)));
    expect(town.bounds.max[2] - unit.z).toBeLessThan(Math.max(...unit.glass.map((g) => g.z)) + 0.01);
  });

  test('the window costs the street one draw call', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const view = await atDoor(page);
    /* The shopfront from the street's camera, with its glass and without
       it, in the same frame — so the only difference is the one window. */
    const r = await page.evaluate((v) => {
      const s = window.Farm3DScene;
      const withGlass = s.drawCostFrom(v.position, v.target);
      s.shopWindowGlass(false, 'grocer');
      const without = s.drawCostFrom(v.position, v.target);
      s.shopWindowGlass(true, 'grocer');
      return { withGlass, without };
    }, view);
    expect(r.withGlass.calls - r.without.calls).toBe(1);
    // Two triangles a pane.
    expect(r.withGlass.triangles - r.without.triangles).toBe(2 * (await grocer(page)).panes);
  });

  test('a lost context takes the photographs with it, and they are taken again when it comes back', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    await page.evaluate(() => {
      const c = document.querySelector('#farmCanvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      window.__lose = gl.getExtension('WEBGL_lose_context');
      window.__lose.loseContext();
    });
    // The painted window, not a black one, while the photographs are gone.
    await expect.poll(async () => (await grocer(page)).shown).toBe(false);
    expect(Object.values((await grocer(page)).taken).some(Boolean)).toBe(false);
    await page.evaluate(() => window.__lose.restoreContext());
    await expect.poll(async () => (await grocer(page)).ready, { timeout: 30_000 }).toBe(true);
    // And what it shows is the room again, not whatever the lost target held.
    const view = await atDoor(page);
    const r = await page.evaluate((v) => window.Farm3DScene.windowAgreement('grocer', { ...v, night: 0 }), view);
    expect(r.mean).toBeLessThan(8);
  });

  test('the two photographs are the room at every hour, the Restaurant\'s candles and all', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const d = await page.evaluate(() => window.Farm3DScene.shopDoors().find((x) => x.id === 'restaurant'));
    await page.evaluate((p) => window.Farm3DScene.putFarmerAt(p.x, p.z), d.outside);
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.shopWindows().find((w) => w.id === 'restaurant').ready),
      { timeout: 30_000 }).toBe(true);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const units = (await s.highStreet()).units;
      /* The Greengrocer from the street's camera at its door; the
         Restaurant from the 7.5 the camera comes out of a shop to, since 14
         out from it is behind the Pharmacy across the road. */
      const views = {
        grocer: (u) => ({ position: [u.x, 5.8, u.z + 14.7], target: [u.x, 1.1, u.z + 0.7], fov: 12 }),
        restaurant: (u) => ({ position: [u.x, 3.5, u.z + 7.8], target: [u.x, 1.1, u.z + 0.7], fov: 24 }),
      };
      const out = {};
      for (const [id, view] of Object.entries(views)) {
        const v = view(units.find((u) => u.id === id));
        out[id] = [0, 0.3, 0.4, 0.45, 0.5, 0.6, 1].map((night) => s.windowAgreement(id, { ...v, night }).mean);
      }
      return out;
    });
    /* Every light in a room is a straight line in one number, so the two
       photographs mixed by it are the room at dawn and dusk as much as at
       noon and midnight: no hour between is further from the room than the
       two ends are. Measured: the Greengrocer 5.1 to 8.0, rising with the
       lamps; the Restaurant, photographed from its doorstep, 5.65 to 5.83
       all day. Its candles had a curve of their own until step 4, and from
       there cost 1.2 at dusk: they are lit with the lamps now. */
    for (const [id, means] of Object.entries(r)) {
      const ends = Math.max(means[0], means[means.length - 1]);
      for (const m of means) expect(m, `${id} at some hour`).toBeLessThan(ends + 1);
    }
    expect(r.grocer[0]).toBeLessThan(8);
    expect(r.grocer[6]).toBeLessThan(12);
  });

  test('the glass reflects the street, and more of it towards a glancing angle', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const lum = (b, i) => (b[i] + b[i + 1] + b[i + 2]) / 3;
      const isGlass = (m, i) => m[i] === 255 && m[i + 1] === 0 && m[i + 2] === 255;
      const u = (await s.highStreet()).units.find((x) => x.id === 'grocer');
      const mid = [u.x + 0.8, 1.2, u.z];
      /* As seen, against the room alone (mode 1) and against what the
         glass reflects (mode 4): which of the two is each pixel nearer?
         Only pixels where the two differ enough to tell. */
      const nearer = (position) => {
        const at = (glassMode) => s.windowRender('grocer', { position, target: mid, fov: 30, glassMode });
        const seen = at(0);
        const room = at(1);
        const env = at(4);
        let n = 0;
        let towards = 0;
        for (let i = 0; i < seen.mask.length; i += 4) {
          if (!isGlass(seen.mask, i) || Math.abs(lum(env.glass, i) - lum(room.glass, i)) < 20) continue;
          n += 1;
          if (Math.abs(lum(seen.glass, i) - lum(env.glass, i)) < Math.abs(lum(seen.glass, i) - lum(room.glass, i))) towards += 1;
        }
        return { n, towards: towards / Math.max(1, n) };
      };
      return {
        headOn: nearer([u.x + 0.8, 3.0, u.z + 8]),
        glancing: nearer([u.x + 9.8, 1.6, u.z + 1.6]), // 80 degrees off the glass
      };
    });
    // Looking into it, the room: measured 0 of 4,516 pixels nearer the reflection.
    expect(r.headOn.n).toBeGreaterThan(1000);
    expect(r.headOn.towards).toBeLessThan(0.05);
    // Along it, the street: 66% of them.
    expect(r.glancing.n).toBeGreaterThan(100);
    expect(r.glancing.towards).toBeGreaterThan(0.5);
  });

  test('seen from below, the top of the window reflects the awning rather than the sky', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const rows = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const u = (await s.highStreet()).units.find((x) => x.id === 'grocer');
      // Below the head of the window and close in, looking up into it.
      const v = s.windowRender('grocer', { position: [u.x + 1.5, 0.9, u.z + 5], target: [u.x, 1.4, u.z], fov: 40, glassMode: 4 });
      const out = [];
      for (let y = 0; y < v.height; y += 1) {
        let n = 0;
        let l = 0;
        for (let x = 0; x < v.width; x += 1) {
          const i = (y * v.width + x) * 4;
          if (v.mask[i] !== 255 || v.mask[i + 1] !== 0 || v.mask[i + 2] !== 255) continue;
          n += 1;
          l += (v.glass[i] + v.glass[i + 1] + v.glass[i + 2]) / 3;
        }
        if (n > 20) out.push(l / n);
      }
      return out; // bottom row of the picture first
    });
    /* Bottom to top: the pavement below her eye, the sky above it, and at
       the top the awning's shaded underside. Measured 115, 189 and 127. */
    const sky = Math.max(...rows);
    const top = rows.slice(-Math.ceil(rows.length * 0.1));
    expect(Math.max(...top)).toBeLessThan(sky - 30);
  });

  test('at a slant the sides of the opening show, on the side away from the camera', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const u = (await s.highStreet()).units.find((x) => x.id === 'grocer');
      const target = [u.x, 1.1, u.z + 0.2];
      // Mode 3 paints the left side of the opening red, the right green.
      const sides = (position, fov) => {
        const v = s.windowRender('grocer', { position, target, fov, glassMode: 3 });
        let n = 0;
        let left = 0;
        let right = 0;
        for (let i = 0; i < v.mask.length; i += 4) {
          if (v.mask[i] !== 255 || v.mask[i + 1] !== 0 || v.mask[i + 2] !== 255) continue;
          n += 1;
          if (v.glass[i] > 128) left += 1;
          if (v.glass[i + 1] > 128) right += 1;
        }
        return { left: left / n, right: right / n };
      };
      const round = (az) => [target[0] + 10 * Math.sin(1.257) * Math.sin(az), 1.1 + 10 * Math.cos(1.257), target[2] + 10 * Math.sin(1.257) * Math.cos(az)];
      return {
        headOn: sides([u.x, 5.8, u.z + 14.7], 12),
        fromRight: sides(round(0.7), 28),
        fromLeft: sides(round(-0.7), 28),
      };
    });
    // Straight on, hardly any: measured 0.8% and 1.1%.
    expect(r.headOn.left).toBeLessThan(0.03);
    expect(r.headOn.right).toBeLessThan(0.03);
    // Forty degrees to the right, the left side of each pane, and only that.
    expect(r.fromRight.left).toBeGreaterThan(0.03);
    expect(r.fromRight.right).toBe(0);
    // And the other way about.
    expect(r.fromLeft.right).toBeGreaterThan(0.03);
    expect(r.fromLeft.left).toBe(0);
  });

  test('buying a tool takes Hardware & Feed\'s window again, and no other, without going back to paint', async ({ page }) => {
    test.slow();
    await load(page, makeSave({ coins: 9000 }));
    await ready(page);
    const d = await page.evaluate(() => window.Farm3DScene.shopDoors().find((x) => x.id === 'hardware'));
    await page.evaluate((p) => window.Farm3DScene.putFarmerAt(p.x, p.z), d.outside);
    const windows = () => page.evaluate(() => Object.fromEntries(window.Farm3DScene.shopWindows().map((w) => [w.id, w])));
    await expect.poll(async () => (await windows()).hardware.ready, { timeout: 30_000 }).toBe(true);
    // Settled: every window the camera can see from here photographed.
    await expect.poll(async () => Object.values(await windows()).filter((w) => w.shown).length, { timeout: 30_000 }).toBeGreaterThan(1);
    await page.waitForTimeout(3000);
    const before = await windows();
    const showing = Object.keys(before).filter((id) => before[id].shown);
    expect(showing).toContain('hardware');
    expect(showing.length).toBeGreaterThan(1);
    /* The cards at its counter show the levels the farm has bought. A tool
       bought, and the next frames watched one by one: is every window that
       was showing a room still showing one the whole time? */
    const shown = await page.evaluate((ids) => new Promise((resolve) => {
      window.Farm3DBridge.setCityOpen(true);
      buyUpgrade('sprinkler');
      const seen = [];
      const tick = () => {
        const now = Object.fromEntries(window.Farm3DScene.shopWindows().map((w) => [w.id, w.shown]));
        seen.push(ids.every((id) => now[id]));
        if (seen.length >= 8) resolve(seen); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }), showing);
    expect(shown.every(Boolean)).toBe(true);
    await expect.poll(async () => (await windows()).hardware.ready).toBe(true);
    const after = await windows();
    // Its photographs taken again; the others', whose shelves did not change, not.
    expect(after.hardware.shots - before.hardware.shots).toBe(2);
    for (const id of showing.filter((k) => k !== 'hardware')) expect(after[id].shots, id).toBe(before[id].shots);
  });
  test('the window display is a layer of its own, photographed apart, and still part of the room inside', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    const win = await grocer(page);
    /* Its own photographs, as wide as the display and no wider: a texel
       covers the same ground as one of the room's. Measured 336 by 144. */
    expect(win.display).not.toBeNull();
    expect(win.display.size[0]).toBeGreaterThan(200);
    expect(win.display.size[0]).toBeLessThan(win.size[0]);
    // On a plane that leans back from the street and up, as the crates step up.
    expect(win.display.plane[1]).toBeGreaterThan(0.3);
    expect(win.display.plane[2]).toBeGreaterThan(0.3);
    // Inside the room, between its street wall and its back wall.
    expect(win.display.extent.max[2]).toBeLessThan(0);
    expect(win.display.extent.min[2]).toBeGreaterThan(win.box.back);
    /* And inside the shop it is still there: every triangle of the room is
       drawn, the display's 3,358 among them, as well as the two figures. */
    const inside = await page.evaluate(() => new Promise((resolve) => {
      const s = window.Farm3DScene;
      s.enter('grocer');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const room = s.interior();
        resolve({ drawn: s.drawCost().triangles, room: room.triangles, display: room.display.triangles });
      }));
    }));
    expect(inside.display).toBeGreaterThan(1000);
    expect(inside.drawn).toBeGreaterThanOrEqual(inside.room);
  });

  test('from the side and from below, the window display stands where it does in the room', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    /* The Pharmacy faces north, away from the street's camera; it comes
       round to the street side of the door when she comes out, and only a
       window seen from its street side is photographed. */
    await page.evaluate(() => { window.Farm3DScene.enter('pharmacy'); window.Farm3DScene.leave(); });
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.shopWindows().find((w) => w.id === 'pharmacy').ready),
      { timeout: 30_000 }).toBe(true);
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const units = (await s.highStreet()).units;
      // A point in a shop's own frame — x along it, z out to the street — in the world.
      const at = (id, view) => {
        const u = units.find((x) => x.id === id);
        const W = ([lx, ly, lz]) => [u.x + lx * u.faceZ + lz * u.faceX, ly, u.z - lx * u.faceX + lz * u.faceZ];
        return s.windowAgreement(id, { position: W(view.from), target: W(view.to), fov: view.fov, night: 0 }).mean;
      };
      return {
        grocerSide: at('grocer', { from: [6.4, 4.2, 7.7], to: [0, 1.1, 0.7], fov: 28 }),
        grocerLow: at('grocer', { from: [1.5, 0.9, 5], to: [0, 1.4, 0], fov: 40 }),
        pharmacyClose: at('pharmacy', { from: [0, 3.1, 6.3], to: [0, 1.1, 0.7], fov: 40 }),
      };
    });
    /* With the display printed on the floor behind it, as it was, these
       were 20.9, 21.4 and 33.2 out of 255: the Greengrocer's crates smeared
       into streaks from the side and gone from below, the Pharmacy's
       carboys gone from close in. On a layer of their own, measured 14.6,
       14.5 and 20.0. */
    expect(r.grocerSide).toBeLessThan(18);
    expect(r.grocerLow).toBeLessThan(18);
    expect(r.pharmacyClose).toBeLessThan(26);
  });
  /* Her at a shop's door with its window photographed. The Pharmacy faces
     north, away from the street's camera: it comes round to the street side
     when she comes out of the shop, so for the Pharmacy she does. */
  const atShop = async (page, id) => {
    const d = await page.evaluate((k) => window.Farm3DScene.shopDoors().find((x) => x.id === k), id);
    await page.evaluate((p) => window.Farm3DScene.putFarmerAt(p.x, p.z), d.outside);
    if (id === 'pharmacy') await page.evaluate(() => { window.Farm3DScene.enter('pharmacy'); window.Farm3DScene.leave(); });
    await expect.poll(() => page.evaluate((k) => window.Farm3DScene.shopWindows().find((w) => w.id === k).ready, id),
      { timeout: 30_000 }).toBe(true);
  };

  test('every shop on High Street shows its own room through its window, by day and after dark', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    const r = {};
    for (const id of ['grocer', 'bakery', 'cafe', 'restaurant', 'hardware', 'pharmacy']) {
      await atShop(page, id);
      r[id] = await page.evaluate(async (k) => {
        const s = window.Farm3DScene;
        const u = (await s.highStreet()).units.find((x) => x.id === k);
        const w = s.shopWindows().find((x) => x.id === k);
        // In the shop's own frame — x along it, z out to the street — in the world.
        const W = (lx, ly, lz) => [u.x + lx * u.faceZ + lz * u.faceX, ly, u.z - lx * u.faceX + lz * u.faceZ];
        // From where its photographs are taken: across the road, or the doorstep.
        const near = w.vantage.z < 10;
        const v = near
          ? { position: W(0, 3.5, 7.8), target: W(0, 1.1, 0.7), fov: 24 }
          : { position: W(0, 5.8, 14.7), target: W(0, 1.1, 0.7), fov: 12 };
        const at = (night, painted = false) => s.windowAgreement(k, { ...v, night, painted }).mean;
        const pixels = s.windowAgreement(k, { ...v, night: 0 }).pixels;
        return { near, pixels, display: !!w.display, day: at(0), night: at(1), painted: at(0, true) };
      }, id);
    }
    /* Measured, out of 255, by day and at midnight: the Greengrocer 5.2 and
       8.4, the Bakery 6.1 and 6.8, the Café 4.4 and 5.3, the Restaurant 5.7
       and 5.8, Hardware & Feed 2.7 and 2.8, the Pharmacy 7.4 and 9.2. The
       goods painted in their windows were 23 to 109. */
    for (const [id, m] of Object.entries(r)) {
      // Each with what stands behind its glass on a layer of its own...
      expect(m.display, `${id}'s window display`).toBe(true);
      // ...and its glass in full view of the camera it is measured from.
      expect(m.pixels, `${id}'s glass in view`).toBeGreaterThan(3000);
      expect(m.day, `${id} by day`).toBeLessThan(9);
      expect(m.night, `${id} at midnight`).toBeLessThan(12);
      expect(m.painted, `${id}'s painted window`).toBeGreaterThan(m.day * 3);
    }
    // The two the street's camera cannot see from across the road are photographed from the doorstep.
    expect(Object.keys(r).filter((id) => r[id].near).sort()).toEqual(['pharmacy', 'restaurant']);
  });

  test('the Café and the Restaurant each show their own side of the wall between them', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await atShop(page, 'cafe');
    const r = await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const units = (await s.highStreet()).units;
      const cafe = units.find((x) => x.id === 'cafe');
      const restaurant = units.find((x) => x.id === 'restaurant');
      const box = (id) => s.shopWindows().find((x) => x.id === id).box;
      // From the left, across the Café's glass towards the wall it shares.
      const slant = s.windowAgreement('cafe', {
        position: [cafe.x - 5, 3.2, cafe.z + 6], target: [cafe.x + 1.6, 1.1, cafe.z], fov: 30, night: 0,
      });
      return {
        cafeRight: cafe.x + box('cafe').maxX,
        restaurantLeft: restaurant.x + box('restaurant').minX,
        slant: slant.mean,
        pixels: slant.pixels,
      };
    });
    // Each room behind its glass stops at its own face of the party wall: 0.12 apart.
    expect(r.restaurantLeft - r.cafeRight).toBeCloseTo(0.12, 3);
    /* And looking along the Café's glass towards it, what the window shows
       is the Café's own wall, where the Café's room has it. Measured 17.3. */
    expect(r.pixels).toBeGreaterThan(1000);
    expect(r.slant).toBeLessThan(22);
  });

  test('a window is photographed only when the camera can see it from the street', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    await atShop(page, 'hardware');
    // Every window the camera can see from here photographed.
    await page.waitForTimeout(3000);
    const shots = () => page.evaluate(() => Object.fromEntries(window.Farm3DScene.shopWindows().map((w) => [w.id, w.shots])));
    const there = await shots();
    /* From Hardware & Feed's door the camera looks north up the street: the
       Greengrocer is off the edge of the picture, at its far end, and the
       Pharmacy, across the road behind her, shows the camera its back. No
       room built for either, no photograph taken. */
    expect(there.hardware).toBeGreaterThan(0);
    expect(there.grocer).toBe(0);
    expect(there.pharmacy).toBe(0);
    // Out of the Pharmacy, the camera on its street side, and its turn comes.
    await atShop(page, 'pharmacy');
    expect((await shots()).pharmacy).toBeGreaterThan(0);
  });

  test('the north side of the street pays a draw call a window, and two triangles a pane', async ({ page }) => {
    test.slow();
    await load(page, makeSave());
    await ready(page);
    const north = ['grocer', 'bakery', 'cafe', 'restaurant', 'hardware'];
    for (const id of north) await atShop(page, id);
    const r = await page.evaluate(async (ids) => {
      const s = window.Farm3DScene;
      const units = (await s.highStreet()).units.filter((u) => ids.includes(u.id));
      const mid = units.reduce((a, u) => a + u.x, 0) / units.length;
      // From across the road and high, all five shopfronts in the picture.
      const from = [mid, 14, units[0].z + 22];
      const to = [mid, 1.2, units[0].z];
      const withGlass = s.drawCostFrom(from, to);
      s.shopWindowGlass(false);
      const without = s.drawCostFrom(from, to);
      s.shopWindowGlass(true);
      const panes = s.shopWindows().filter((w) => ids.includes(w.id)).reduce((a, w) => a + w.panes, 0);
      return { calls: withGlass.calls - without.calls, triangles: withGlass.triangles - without.triangles, panes };
    }, north);
    expect(r.calls).toBe(north.length);
    expect(r.triangles).toBe(2 * r.panes);
  });

  /* The GPU's own account of the buffers the windows make, taken from the
     calls that make them: every renderbuffer given storage with windows.js
     on the stack — what a photograph smoothed at its edges is drawn into —
     in bytes, while it lives and at the most there were at once. */
  const tallyBuffers = (page) => page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype;
    const live = new Map();
    let bound = null;
    const t = (window.__windowBuffers = { live: 0, peak: 0 });
    const ours = () => new Error().stack.includes('windows.js');
    // DEPTH_COMPONENT16 is two bytes a sample; colour and the deeper depths four.
    const bytes = (fmt) => (fmt === 0x81a5 ? 2 : 4);
    const keep = (rb, n) => {
      t.live += n - (live.get(rb) || 0);
      live.set(rb, n);
      t.peak = Math.max(t.peak, t.live);
    };
    const bind = P.bindRenderbuffer;
    P.bindRenderbuffer = function (target, rb) { bound = rb; return bind.call(this, target, rb); };
    const one = P.renderbufferStorage;
    P.renderbufferStorage = function (target, fmt, w, h) {
      if (ours()) keep(bound, w * h * bytes(fmt));
      return one.call(this, target, fmt, w, h);
    };
    const many = P.renderbufferStorageMultisample;
    P.renderbufferStorageMultisample = function (target, n, fmt, w, h) {
      if (ours()) keep(bound, n * w * h * bytes(fmt));
      return many.call(this, target, n, fmt, w, h);
    };
    const del = P.deleteRenderbuffer;
    P.deleteRenderbuffer = function (rb) {
      if (live.has(rb)) {
        t.live -= live.get(rb);
        live.delete(rb);
      }
      return del.call(this, rb);
    };
  });

  test('the windows keep their photographs and nothing else: one darkroom, given back between photographs', async ({ page }) => {
    await tallyBuffers(page);
    await load(page, makeSave());
    await ready(page);
    await toTown(page);
    // The first frame with nothing in view left to photograph gives the darkroom's buffers back.
    await expect.poll(() => page.evaluate(() => window.Farm3DScene.windowDarkroom().held), { timeout: 30_000 }).toBe(false);
    const r = await page.evaluate(() => ({
      ...window.__windowBuffers,
      darkroom: window.Farm3DScene.windowDarkroom(),
      w: window.Farm3DScene.shopWindows().find((x) => x.id === 'grocer'),
    }));
    /* Each photograph had its own, as it was: four samples of colour and
       four of depth, and a depth for the picture they resolve to, kept for
       as long as the window — 92 of the 106 MB the six windows held on a
       desktop. Now one set, the size of the largest photograph, and only
       while there is a photograph to take. */
    const [dw, dh] = r.darkroom.size;
    expect(r.peak).toBeGreaterThan(0);
    expect(r.peak).toBeLessThanOrEqual(dw * dh * (4 * 4 + 4 * 4 + 4));
    expect(r.live).toBe(0);
    expect(r.darkroom.bytes).toBe(0);
    // What a window holds is its photographs and their mipmaps.
    const [w, h] = r.w.size;
    const [sw, sh] = r.w.display.size;
    expect(r.w.bytes).toBe(Math.round((w * h + sw * sh) * 4 * 2 * (4 / 3)));
  });

  test('a photograph has a texel for each pixel of its window seen at its largest, on a phone as on a desktop', async ({ page }) => {
    // A phone held upright, at one pixel to the point: its picture is the shortest a phone's is.
    await page.setViewportSize({ width: 390, height: 844 });
    await load(page, makeSave());
    await ready(page);
    const r = await page.evaluate(async () => {
      const { photoSizeFor } = await import('./windows.js');
      return {
        // Rows of picture: the desktop measured, the phone measured, very small, very large.
        rule: [647, 393, 100, 2000].map(photoSizeFor),
        rows: document.getElementById('farmCanvas').height,
        size: window.Farm3DScene.windowDarkroom().photoSize,
        fits: photoSizeFor(document.getElementById('farmCanvas').height),
      };
    });
    /* 0.9 pixels to the texel of a 512 photograph, for the window seen
       largest — the Pharmacy from its doorstep — in a picture 647 rows
       tall, so 0.71 texels a row, in steps of 64, from 128 to 512. */
    expect(r.rule).toEqual([512, 320, 128, 512]);
    expect(r.size).toBe(r.fits);
    /* This phone's picture is about four hundred rows: 320 texels a
       photograph, which seen there measured as close to the room as 512
       (7.2 out of 255 by day against 7.4) at two-fifths of the memory. */
    expect(r.size).toBe(320);
    await toTown(page);
    const w = await grocer(page);
    expect(Math.max(...w.size)).toBe(320);
  });

  test('a room is warmed a shader a frame before it is photographed, and its photographs compile nothing', async ({ page }) => {
    await load(page, makeSave());
    await ready(page);
    // How far the warming went in any one frame.
    await page.evaluate(() => {
      const t = (window.__warmed = { step: 0 });
      let last = 0;
      const f = () => {
        const w = window.Farm3DScene.shopWindows().find((x) => x.id === 'grocer');
        const n = w.warmed ? w.warmed[0] : 0;
        t.step = Math.max(t.step, n - last);
        last = n;
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await toTown(page);
    const r = await page.evaluate(() => ({ ...window.__warmed, w: window.Farm3DScene.shopWindows().find((x) => x.id === 'grocer') }));
    /* The first room on the street: its fourteen materials drawn with four
       shaders the street has not got, a frame each — on the software
       renderer the longest of all the frames that warm or photograph the
       six rooms was 317 ms, where the first photograph of a room, drawing
       them all at once, was up to 800. */
    expect(r.w.warmed[0]).toBe(r.w.warmed[1]);
    expect(r.w.warmed[1]).toBeGreaterThanOrEqual(3);
    expect(r.step).toBe(1);
    /* The first room on the street brings shaders the street has not got,
       and warming compiles them — for the darkroom's kind of target, which
       is what the photographs draw into — so that the photographs, which
       compiled them all when they were the first to draw the room, compile
       none, and the frames they are taken in are frames like any other. */
    expect(r.w.compiled.warming).toBeGreaterThan(0);
    expect(r.w.compiled.photographs).toBe(0);
  });
});
