const { test, expect, devices } = require('@playwright/test');

const SAVE_KEY = 'farmLife3dSave_v1';
const PLOT_COUNT = 16;
const FARMER_MEAL_MS = 24 * 60_000;

/** Android-ish profiles: a small phone, a common phone, and landscape. */
const PHONE = { viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true };
const SMALL = { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const LANDSCAPE = { viewport: { width: 851, height: 393 }, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true };

function makeSave(overrides = {}) {
  return {
    coins: 900,
    day: 3,
    hour: 12,
    clock: 'quick',
    clockAsked: true, story: { at: 'told' },
    selectedSeed: null,
    unlockedPlots: 9,
    plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: null, plantedAt: null })),
    // Stated rather than left to the migration to infer from the cow: a
    // fixture should say what farm it is, not depend on a rule about old
    // saves that has its own test elsewhere.
    pasture: true,
    cows: [{ id: 1, state: 'hungry', feedAt: null }],
    chickens: [],
    sheep: [],
    nextAnimalId: 2,
    inventory: { wheat: 9, corn: 2, carrot: 1, pumpkin: 0, milk: 2, egg: 3, wool: 0 },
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

let seedCounter = 0;
async function load(page, save = makeSave()) {
  // Seed before page scripts run; see the note in game.spec.js.
  const nonce = `__seeded_${(seedCounter += 1)}`;
  await page.addInitScript(([k, v, n]) => {
    if (sessionStorage.getItem(n)) return;
    localStorage.clear();
    localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('farmLife3dWhole', 'no'); // the page is what is looked at here; what a telephone opens with is in hand.spec.js
    sessionStorage.setItem(n, '1');
  }, [SAVE_KEY, save, nonce]);
  await page.goto('/');
  await page.waitForSelector('#plotsGrid .plot');
}

const readSave = (page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SAVE_KEY);

const TABS = ['farm', 'animals', 'market', 'achievements', 'dream'];

/** Every visible, enabled control smaller than the 44px accessibility floor. */
async function undersizedControls(page) {
  const found = [];
  for (const tab of TABS) {
    await page.locator(`button[data-tab="${tab}"]`).tap();
    await page.waitForTimeout(200);
    /* A panel grows into place over four tenths of a second, and a button
       measured on the way is a pixel short of what it will be. */
    await page.waitForFunction(() => document.getAnimations()
      .every((k) => k.animationName !== 'popIn' || k.playState !== 'running'));
    const small = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('button:not([disabled]), input[type="range"], a').forEach((el) => {
        if (el.offsetParent === null) return;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        if (r.height < 44 || r.width < 44) {
          out.push({
            label: (el.textContent || el.id || el.className).toString().trim().slice(0, 30),
            w: Math.round(r.width),
            h: Math.round(r.height),
          });
        }
      });
      return out;
    });
    small.forEach((s) => found.push({ tab, ...s }));
  }
  return found;
}

const horizontalOverflow = (page) =>
  page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

/* ------------------------------------------------------------------ */

test.describe('phone portrait', () => {
  test.use(PHONE);

  test('the page never scrolls sideways', async ({ page }) => {
    await load(page);
    for (const tab of TABS) {
      await page.locator(`button[data-tab="${tab}"]`).tap();
      await page.waitForTimeout(200);
      const { scrollWidth, clientWidth } = await horizontalOverflow(page);
      expect(scrollWidth, `${tab} tab overflows horizontally`).toBeLessThanOrEqual(clientWidth + 1);
    }
  });

  test('every control meets the 44px touch target floor', async ({ page }) => {
    await load(page);
    expect(await undersizedControls(page)).toEqual([]);
  });

  /* The yard is the game; on a phone it was getting a quarter of the screen.
     Measured at 393x852 before this: the 3D scene came out 325x244, which is
     28.6% of the viewport, and it began 571px down — on a shorter phone,
     below the fold, so you had to scroll to see the farm you were playing.
     Three rows of tab buttons, two rows of top bar and a scene locked to a
     4:3 box did that between them.

     Asserted as a fraction rather than a pixel count so it keeps meaning the
     same thing on a screen this profile does not describe, and set well
     under what the layout now achieves (48.6%) so that ordinary retuning
     does not trip it and a real regression does. */
  test('the farm gets most of the phone screen, without scrolling to it', async ({ page }) => {
    await load(page);
    await page.waitForFunction(() => !!window.Farm3DScene);

    const m = await page.evaluate(() => {
      const scene = document.getElementById('farmScene').getBoundingClientRect();
      return { top: scene.top, height: scene.height, vh: window.innerHeight };
    });

    expect(m.height / m.vh, 'the 3D yard is a fraction of the phone screen').toBeGreaterThan(0.4);
    // And it starts above the fold: the farm is the first thing you see, not
    // something you have to go looking for.
    expect(m.top).toBeLessThan(m.vh * 0.55);
  });

  /* In the third row of the beds, so that she has to be walked to it. */
  const RIPE_PLOT = 8;

  test('the whole loop is playable by tapping', async ({ page }) => {
    /* The longest test in the suite by some way: it plays the entire loop
       through the touch interface — walk onto a tile, harvest it, open the
       Animals tab, buy a cow, feed it, wait for it to produce — on a phone
       viewport, on a software rasteriser, at whatever frame rate four
       contending workers leave it. It overran the default 30s budget on CI
       both before and after the walk helper below was rewritten, which is
       the sign that the budget is the wrong number rather than the test.

       And again when Farm City went up. The town costs this view about a
       seventh of its frame rate on the software rasteriser — 5.3 frames a
       second before, 4.6 after, measured on this phone viewport — and a
       test that is one long walk scales with that: runs went from about a
       minute and a half to two, and one in six reached three. Five minutes
       is a budget for the test as it is, not a cover for it; winning the
       frames back is the town's own job (Farm City step 4). */
    test.setTimeout(300_000);
    await load(page, makeSave({
      coins: 900,
      plots: Array.from({ length: PLOT_COUNT }, (_, i) => (
        i === RIPE_PLOT
          ? { crop: 'wheat', plantedAt: Date.now() / 1000 - 40 } // ripe
          : { crop: null, plantedAt: null })),
      inventory: { wheat: 5, corn: 4, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
      unlockedAchievements: ['first_harvest'], // keep the coin maths clean
    }));

    /* Since step 6 a phone plays the field by walking her onto a tile and
       pressing the one prompt, not by tapping sixteen invisible buttons over
       the canvas. So this holds the stick the way a thumb would — the stick
       listens for pointer events precisely so it can be driven without
       synthesising a touch stream — and waits for the tile to come into
       reach rather than for a stopwatch. */
    await page.waitForFunction(() => !!window.Farm3DScene);
    const box = await page.locator('#driveStick').boundingBox();
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    /* Walks her onto one particular tile with the stick, in pushes that
       are bounded by *distance* and released from inside the page.

       Two earlier versions failed, and the second failure is the
       instructive one. The original pushed once and waited up to fifteen
       seconds for the tile to come into reach — a sampling problem the
       game always wins, since she walks at wall-clock speed and
       `reachable()` can only be read once a frame. Instrumented under four
       contending pages the frame interval sits near 328ms, which is 1.38
       units a step against a window onto plot 8 that is 1.49 units wide;
       every captured failure had her against the far wall at z = -14.7,
       having walked past all sixteen plots without one sample landing near
       the one it wanted.

       The obvious fix — push for a measured number of milliseconds — does
       not work either, and it is worth recording why, because it looks
       like it should. advanceFarmer credits a starved frame with the real
       time that elapsed, and it reads the stick at frame time: so if a
       1.5-second stall happens to straddle a held stick, she covers six
       units no matter how brief the push was meant to be. That version
       oscillated and left her *south* of where she started, which is what
       a bounded-time push looks like when time is not what bounds it.

       What does bound it is distance, checked in the page where it can be
       acted on without a round trip: each push releases the drive the
       moment she has covered its allowance, or the moment the tile comes
       into reach. Corrections also push the stick gently rather than
       hard — the knob's offset sets her speed (RADIUS is 44px in
       scene.js), so a 9px nudge walks her at a fifth of full pace and a
       stall during one moves her a fifth as far.

       It is still a thumb on the stick, which is what this test is for:
       every push here is a real pointer press on the real control. */
    async function pushStick(dx, dy, allowance, plot) {
      await page.mouse.move(centre.x, centre.y);
      await page.mouse.down();
      await page.mouse.move(centre.x + dx, centre.y + dy);
      await page.evaluate(([travel, p]) => new Promise((resolve) => {
        const s = window.Farm3DScene;
        const from = s.farmerAt();
        const deadline = performance.now() + 8000;
        const tick = () => {
          const her = s.farmerAt();
          const gone = Math.hypot(her.x - from.x, her.z - from.z);
          const there = s.reachable()?.plot === p;
          if (there || gone >= travel || performance.now() > deadline) {
            // Released here rather than by lifting the mouse, because
            // lifting it is a round trip from Node and she keeps walking
            // across it. The pointer is still down; with no further
            // pointermove the stick will not set it again.
            s.drive(0, 0);
            return resolve();
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), [allowance, plot]);
      await page.mouse.up();
    }

    /* Steers on both axes, which it did not used to.
    
       It corrected only z, on the reasoning that the tiles she is sent to
       are north or south of her. That is true of where she is *aimed* and
       not of where she ends up: the pond sits in the dooryard between the
       spawn and the south of the field, and walking into it slides her
       sideways along its rim. She would then arrive at the right latitude
       about a unit west of the tile, with the helper nudging her north and
       south forever because that is the only axis it knew about. Measured
       at (-2.72, 4.34) against a tile at (-1.74, 0.58), and reproduced two
       runs in four on the commit before this feature existed — it is an
       old flake that a slower suite simply exposes more often.

       The yard has its own ground plan and the camera looks at it from the
       bottom of the garden, so where the tile is comes as a point of the
       town, and which way that is on the stick from where the camera is. */
    async function driveOnto(plot) {
      let previous = Infinity;
      let sidestepped = false;
      // As many as it takes. At two pictures a second a push is a step, and twenty were not enough.
      for (let attempt = 0; attempt < 45; attempt += 1) {
        const state = await page.evaluate(async (p) => {
          const s = window.Farm3DScene;
          /* On it is where she stands and not where she goes by: she rolls to a stop, and at two
             pictures a second half a step of that was the bed beside it, which costs 55. */
          if (s.reachable()?.plot === p) for (let was = null, k = 0; k < 40; k += 1) {
            const now = s.farmerAt(); if (was && Math.hypot(now.x - was.x, now.z - was.z) < 0.002) break;
            was = now; await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
          }
          const [her, cam, tile] = [s.farmerAt(), s.cameraAt(), s.plotAt(p)];
          const [x, z] = s.yardPoint(tile.x, tile.z);
          const [ax, az] = [her.x - cam.x, her.z - cam.z]; // away from the camera: up on the stick
          const l = Math.hypot(ax, az);
          const [dx, dz] = [x - her.x, z - her.z];
          return { onIt: s.reachable()?.plot === p, right: (dz * ax - dx * az) / l, down: -(dx * ax + dz * az) / l };
        }, plot);
        if (state.onIt) return;

        const wx = state.right;
        const wz = state.down;
        const gap = Math.hypot(wx, wz);
        if (gap < 0.001) return;

        let dirX = wx / gap;
        let dirZ = wz / gap;

        /* If a long push got nowhere there is something in the way, so turn a
           quarter turn and go round it, then aim straight again next time.

           Only when far, and never twice running. Close to the tile the
           pushes are deliberately tiny and often fail to improve the gap
           by the threshold, so a sidestep that triggers on those walks her
           away from a tile she had almost reached — which is exactly what
           the first version of this did, ending eleven units west. */
        const stalled = gap > previous - 0.15;
        previous = gap;
        const far = gap > 0.8;
        if (stalled && far && !sidestepped) {
          const turned = dirX;
          dirX = -dirZ;
          dirZ = turned;
          sidestepped = true;
        } else {
          sidestepped = false;
        }

        /* Near the tile, a push in proportion to the gap. At four or five
           frames a second — which is where this suite renders once the
           town is in view — a fixed nudge carried her past the tile in a
           single frame and back again on the next, until the attempts ran
           out. */
        const push = far ? 40 : Math.max(4, Math.min(9, gap * 14));
        await pushStick(dirX * push, dirZ * push, far ? gap - 0.3 : 0.35, plot);
      }
      const where = await page.evaluate(() => window.Farm3DScene.farmerAt());
      throw new Error(
        `driveOnto: never settled on plot ${plot} — `
        + `left at (${where.x.toFixed(2)}, ${where.z.toFixed(2)})`,
      );
    }

    await driveOnto(RIPE_PLOT); // up the field, however many nudges it takes

    // Harvest by tap: 5 + 3 = 8 wheat.
    await page.locator('#actionPrompt').tap();
    await expect.poll(async () => (await readSave(page)).inventory.wheat).toBe(8);

    // Pick a seed and plant by tap, without moving: wheat seed costs 5. The
    // tile she is standing on is empty now, so the prompt offers to sow it.
    await page.locator('.seed-btn').first().tap();
    await expect(page.locator('#actionPrompt')).toHaveText(/Plant/);
    await page.locator('#actionPrompt').tap();
    await expect.poll(async () => (await readSave(page)).coins).toBe(895);

    // Feed the cow by tap: eats 2 corn, leaving 2.
    await page.locator('button[data-tab="animals"]').tap();
    await page.locator('#cowList .animal-btn').tap();
    // Seen to when she gets there: out of the beds, under the grapes and across the yard, which is some 25 m.
    await expect(page.locator('#cowList .animal-state.producing')).toHaveCount(1, { timeout: 40_000 });
    await expect.poll(async () => (await readSave(page)).inventory.corn).toBe(2);

    // Sell the wheat by tap: 8 x 3 coins.
    await page.locator('button[data-tab="market"]').tap();
    const wheat = page.locator('#sellList .market-item').filter({ hasText: 'Wheat' });
    await wheat.getByRole('button').tap();
    await expect(wheat.locator('.market-have')).toHaveText('Have: 0');
    await expect.poll(async () => (await readSave(page)).coins).toBe(919);
  });

  test('all eight seeds fit in even rows, with their names inside them', async ({ page }) => {
    await load(page);
    // Upright, on their sides, and on a tablet; in whatever letters the machine
    // has, and in wide ones, which some phones have.
    const sizes = [[393, 851, 2], [360, 740, 2], [320, 568, 2], [600, 960, 2], [768, 1024, 1], [1024, 768, 1], [851, 393, 4], [667, 375, 4], [568, 320, 4]];
    for (const [width, height, rows, font] of [...sizes, ...sizes.map((s) => [...s, "'DejaVu Sans', Verdana"])]) {
      await page.setViewportSize({ width, height });
      if (font) await page.evaluate((f) => { document.body.style.fontFamily = f; }, font);
      const r = await page.locator('.seed-btn').evaluateAll((els) => ({
        tops: els.map((el) => Math.round(el.getBoundingClientRect().top)),
        high: Math.min(...els.map((el) => el.getBoundingClientRect().height)),
        spill: els.flatMap((el) => [...el.children].filter((c) => {
          if (!c.checkVisibility()) return false; // what is drawn there where it is held in a hand
          const text = document.createRange();
          text.selectNodeContents(c);
          const [a, b] = [text.getBoundingClientRect(), el.getBoundingClientRect()];
          return a.left < b.left + 1 || a.right > b.right - 1 || a.top < b.top || a.bottom > b.bottom;
        }).map((c) => c.textContent)),
      }));
      expect(r.tops, `${width}`).toHaveLength(8);
      expect(new Set(r.tops).size, `${width}`).toBe(rows);
      expect(r.high, `${width}`).toBeGreaterThanOrEqual(44);
      expect(r.spill, `${width}`).toEqual([]);
    }
  });

  test('hover lift is not applied on a touch screen', async ({ page }) => {
    await load(page);
    // (hover: hover) must not match, so the lift rule is inert here.
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(false);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
  });
});

test.describe('small phone', () => {
  test.use(SMALL);

  test('no sideways scroll at 360px', async ({ page }) => {
    await load(page);
    for (const tab of TABS) {
      await page.locator(`button[data-tab="${tab}"]`).tap();
      await page.waitForTimeout(200);
      const { scrollWidth, clientWidth } = await horizontalOverflow(page);
      expect(scrollWidth, `${tab} tab overflows at 360px`).toBeLessThanOrEqual(clientWidth + 1);
    }
  });

  test('touch targets hold up at 360px', async ({ page }) => {
    await load(page);
    expect(await undersizedControls(page)).toEqual([]);
  });
});

test.describe('landscape', () => {
  test.use(LANDSCAPE);

  test('no sideways scroll when the phone is rotated', async ({ page }) => {
    await load(page);
    for (const tab of TABS) {
      await page.locator(`button[data-tab="${tab}"]`).tap();
      await page.waitForTimeout(200);
      const { scrollWidth, clientWidth } = await horizontalOverflow(page);
      expect(scrollWidth, `${tab} tab overflows in landscape`).toBeLessThanOrEqual(clientWidth + 1);
    }
  });

  /* The farm used to be kept under half the height here, below a strip and two
     rows of seeds, and all of it was below the bottom of the screen. */
  test('the game opens with the whole farm on the screen, and all there is to do beside it', async ({ page }) => {
    await load(page);
    for (const [width, height, font] of [[851, 393], [932, 430], [740, 360], [667, 375], [851, 393, "'DejaVu Sans', Verdana"], [667, 375, "'DejaVu Sans', Verdana"]]) {
      await page.setViewportSize({ width, height });
      if (font) await page.evaluate((f) => { document.body.style.fontFamily = f; }, font);
      const at = await page.evaluate(() => Object.fromEntries(['#farmScene', '#farmerFeedBtn', '.tabbar', '.seed-btn:first-child', '.seed-btn:last-child'].map((q) => {
        const b = document.querySelector(q).getBoundingClientRect();
        return [q, { top: b.top, bottom: b.bottom, wide: b.width, high: b.height }];
      })));
      for (const [what, b] of Object.entries(at)) {
        expect(b.top, `${what} at ${width}`).toBeGreaterThanOrEqual(0);
        expect(b.bottom, `${what} at ${width}`).toBeLessThanOrEqual(height);
      }
      expect(at['#farmScene'].high, `${width}`).toBeGreaterThan(height * 0.52);
      expect(at['#farmScene'].wide, `${width}`).toBeGreaterThan(width * 0.5);
      const { scrollWidth, clientWidth } = await horizontalOverflow(page);
      expect(scrollWidth, `${width}`).toBeLessThanOrEqual(clientWidth + 1);
    }
  });

  /* This used to check that all sixteen plot buttons kept a 44px footprint in
     landscape. Since step 6 they take no pointer input at all, so their size
     is no longer what a thumb depends on — the two controls below are, and
     they are what has to survive the short viewport instead. */
  test('the stick and the prompt stay reachable in landscape', async ({ page }) => {
    await load(page, makeSave({ selectedSeed: 'wheat' }));
    await page.waitForFunction(() => !!window.Farm3DScene);

    const stick = await page.locator('#driveStick').boundingBox();
    expect(stick.width).toBeGreaterThanOrEqual(44);
    expect(stick.height).toBeGreaterThanOrEqual(44);

    // Both must sit inside the scene rather than off the bottom of a 393px
    // viewport, which is the failure this short profile exists to catch.
    const scene = await page.locator('#farmScene').boundingBox();
    expect(stick.y + stick.height).toBeLessThanOrEqual(scene.y + scene.height + 1);

    /* Driven and stopped inside one evaluate, on the page's own frames,
       because the two-step version of this walked her straight past the plot.

       advanceFarmer credits a starved frame the real wall-clock time it
       lasted — deliberately, and for good reasons written up at its own
       definition — so a step taken under load is not a small step, it is a
       long one. Waiting for reachable() from the test and then sending a
       separate drive(0, 0) puts a whole round-trip between noticing she has
       arrived and telling her to stop, and at --workers=4 she covers the
       tile and comes out the far side within it. What the run then saw was a
       button carrying a stale aria-label from the moment she was briefly in
       reach, still hidden, staying hidden: 8 failures in 12, and the same
       8 in 12 on the build before this change, which is how it was ruled out
       as anything the WebGL work had done.

       Stopping her in the same frame the target comes into reach closes the
       window entirely. This is the shape driveOnto in this file already uses,
       for the same reason. */
    await page.evaluate(async () => {
      const s = window.Farm3DScene;
      const deadline = performance.now() + 14_000;
      // To the first of the beds, whichever way that is on the stick from where the camera stands.
      const bed = s.plotAt(0);
      const [x, z] = s.yardPoint(bed.x, bed.z);
      await new Promise((resolve) => {
        const tick = () => {
          if (s.reachable() !== null || performance.now() > deadline) {
            s.drive(0, 0);
            resolve();
            return;
          }
          const [her, cam] = [s.farmerAt(), s.cameraAt()];
          const [ax, az, dx, dz] = [her.x - cam.x, her.z - cam.z, x - her.x, z - her.z];
          const l = Math.hypot(ax, az) * Math.hypot(dx, dz);
          s.drive((dz * ax - dx * az) / l, -(dx * ax + dz * az) / l);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    });

    /* And then wait for the button rather than assuming it followed.
       reachable() answers live; the button is shown by syncPrompt(), which
       runs only on a drawn frame, and drawing is paced to 30fps and skipped
       when the frame budget is starved. boundingBox() on a hidden element is
       null rather than a failed assertion, which is why the original
       surfaced as "Cannot read properties of null" rather than as anything
       about prompts. */
    await expect(page.locator('#actionPrompt')).toBeVisible({ timeout: 15_000 });

    const prompt = await page.locator('#actionPrompt').boundingBox();
    expect(prompt.height).toBeGreaterThanOrEqual(44);
    expect(prompt.width).toBeGreaterThanOrEqual(44);
    expect(prompt.y + prompt.height).toBeLessThanOrEqual(scene.y + scene.height + 1);
  });
});

/* What lies over the picture of the farm, on whatever it is played on: the
   stick, the button, the map, and either the name of the street or what she has
   been asked to do. Each has to be clear of the others, and all of it in the
   picture. On a phone held sideways the map used to cover the button. */
test.describe('every size of screen', () => {
  test.use(PHONE);

  test('nothing that lies over the farm lies over anything else that does', async ({ page }) => {
    test.slow();
    /* Where things lie is what is measured, 56 times, and not the farm, so
       that is not drawn meanwhile: a machine with no graphics card took a
       second over every picture. */
    await page.addInitScript(() => {
      const real = window.requestAnimationFrame.bind(window);
      const waiting = [];
      let held = false;
      window.requestAnimationFrame = (f) => (held ? waiting.push(f) : real(f));
      window.holdStill = (yes) => { held = yes; if (!yes) waiting.splice(0).forEach((f) => real(f)); };
    });
    await load(page, makeSave({ inventory: { ...makeSave().inventory, pumpkin: 9 } }));
    await page.waitForFunction(() => !!window.Farm3DScene);
    await page.evaluate(() => window.Farm3DScene.solidsReady());
    // With a load to sell, and the longest thing the button ever says about it.
    const there = await page.evaluate(() => {
      const s = window.Farm3DScene;
      Object.defineProperty(window.Farm3DBridge.getState(), 'hour', { get: () => 11, set() {}, configurable: true });
      window.Farm3DBridge.load.take();
      const stalls = s.khoniCentre().stalls;
      s.putHerAt(stalls[6].buyer.x, stalls[6].buyer.z);
      s.khoniPeopleRun(30);
      return stalls.some(({ buyer }) => s.putHerAt(buyer.x, buyer.z, buyer.yaw) && s.khoniLife().target?.what === 'sell');
    });
    expect(there).toBe(true);
    const look = (width) => page.evaluate(async (w) => {
      const page = document.documentElement;
      while (page.clientWidth !== w) await new Promise((r) => { setTimeout(r, 5); });
      const scene = document.getElementById('farmScene');
      const box = (e) => e.getBoundingClientRect();
      const s = box(scene);
      const on = ['.drive-stick', '.action-prompt', '.town-map', '.whole-btn', '.street-name', '.errand-note']
        .map((q) => [q, scene.querySelector(`${q}:not([hidden])`)]).filter(([, e]) => e && box(e).width);
      const bad = page.scrollWidth > w ? [`the page is ${page.scrollWidth} across`] : [];
      on.forEach(([q, e], i) => {
        const a = box(e);
        if (a.left < s.left || a.right > s.right || a.top < s.top || a.bottom > s.bottom) bad.push(`${q} is not all in the picture`);
        for (const [p, f] of on.slice(i + 1)) {
          const b = box(f);
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push(`${q} and ${p}`);
        }
      });
      return { on: on.map(([q]) => q), bad };
    }, width);
    const sizes = [[320, 568], [360, 740], [375, 667], [393, 851], [600, 960], [768, 1024], [1024, 768], [1280, 800], [568, 320], [640, 360], [667, 375], [740, 360], [851, 393], [932, 430]];
    for (const errand of [false, true]) {
      if (errand) {
        await page.evaluate(() => {
          const s = window.Farm3DScene;
          // To whichever gate takes the most words to say.
          const place = s.khoniPlaces().filter((p) => p.home).sort((a, b) => b.where.length - a.where.length)[0];
          window.Farm3DBridge.khoni.take({ kind: 'fetch', good: 'pumpkin', qty: 5, who: 'Ketevan', ka: 'ქეთევანი', sort: 'bebia', pay: 30, place: place.id, where: place.where });
        });
      } else {
        // The street's name is on the picture only while she is in one.
        await page.evaluate(() => { const e = document.querySelector('.street-name'); e.innerHTML = '<span>თავისუფლების მოედანი</span><span>Tavisupleba Square</span>'; e.hidden = false; Object.defineProperty(e, 'hidden', { get: () => false, set() {} }); });
      }
      await expect(page.locator('#actionPrompt')).toHaveText(/Sell it all for/);
      if (errand) await expect(page.locator('#errandNote')).toBeVisible();
      await page.evaluate(() => window.holdStill(true));
      // In the letters this machine has, and in wide ones, which some phones have.
      for (const font of ['', "'DejaVu Sans', Verdana"]) {
        await page.evaluate((f) => { document.body.style.fontFamily = f; }, font);
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height });
          const { on, bad } = await look(width);
          expect(bad, `${width} by ${height}${errand ? ', on an errand' : ''}${font && ', in wide letters'}`).toEqual([]);
          expect(on, `${width} by ${height}`).toEqual(expect.arrayContaining(['.drive-stick', '.action-prompt', '.town-map', errand ? '.errand-note' : '.street-name']));
        }
      }
      await page.evaluate(() => window.holdStill(false));
    }
  });
});

test.describe('installed app framing', () => {
  test.use(PHONE);

  test('the viewport opts into the display cutout', async ({ page }) => {
    await load(page);
    const content = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(content).toContain('viewport-fit=cover');
  });

  test('layout padding reserves room for system insets', async ({ page }) => {
    await load(page);
    // env() resolves to 0 in the emulator, but the declaration must be present
    // so a notched device actually gets the inset.
    const usesInsets = await page.evaluate(async () => {
      const css = await fetch('styles.css').then((r) => r.text());
      return {
        app: /#app\s*{[^}]*env\(safe-area-inset-bottom\)/s.test(css),
        toast: /\.toast\s*{[^}]*env\(safe-area-inset-bottom\)/s.test(css),
      };
    });
    expect(usesInsets.app).toBe(true);
    expect(usesInsets.toast).toBe(true);
  });
});
