/* How the farmer gets under way, comes round and comes to a stand, and feet that
   stay where they were put (legs.js). The sums are asked for on an empty page;
   what the game makes of them, in the game. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  day: 3, hour: 11, coins: 500, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 16, selectedSeed: null,
  plots: Array.from({ length: 16 }, () => ({ crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })), cows: [], chickens: [], sheep: [],
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 }, upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function load(page, address = '/?graphics=simple') {
  await page.setViewportSize({ width: 320, height: 400 });
  await page.addInitScript(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  await page.goto(address);
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 150_000 });
  await page.evaluate(() => { window.Farm3DScene.giveWay(5); return window.Farm3DScene.solidsReady(); });
}
async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
  await page.evaluate(async () => { window.L = await import('/legs.js'); window.G = await import('/gait.js'); });
}

test('she gathers speed and comes to a stand, on a slow machine as on a quick one', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => [60, 30, 12].map((fps) => {
    const legs = window.L.buildLegs(); const dt = 1 / fps; const v = []; let z = 0; let full = null;
    for (let t = 0; t < 1.5 - 1e-6; t += dt) { z += legs.steer(0, 0, 4.2, dt).z; v.push(legs.speed()); if (full === null && legs.speed() > 4.15) full = t + dt; }
    const going = z; let stood = null;
    for (let t = 0; t < 1; t += dt) { z += legs.ease(dt); if (stood === null && legs.speed() === 0) stood = t + dt; }
    // And from a walk, which is over in a step.
    for (let t = 0; t < 1; t += dt) legs.steer(0, 0, window.L.WALK, dt); let strolled = 0; let sooner = null; for (let t = 0; t < 1; t += dt) { strolled += legs.ease(dt); if (sooner === null && legs.speed() === 0) sooner = t + dt; }
    return { fps, first: v[0] / dt, full, going, on: z - going, stood, strolled, sooner };
  }));
  for (const g of got) {
    expect(g.first, `${g.fps}`).toBeLessThan(9); // metres a second, each second: it was two hundred
    expect(g.full, `${g.fps}`).toBeGreaterThan(0.4); expect(g.full, `${g.fps}`).toBeLessThan(0.75); // and yet she is at it before anybody has to wait for her
    expect(g.stood, `${g.fps}`).toBeLessThan(0.7);
    expect(g.on, `${g.fps}`).toBeGreaterThan(0.7); expect(g.on, `${g.fps}`).toBeLessThan(1.2);
    expect(g.strolled, `${g.fps}`).toBeGreaterThan(0.15); expect(g.strolled, `${g.fps}`).toBeLessThan(0.45); expect(g.sooner, `${g.fps}`).toBeLessThan(0.45);
    expect(Math.abs(g.going - got[0].going), `${g.fps}`).toBeLessThan(0.05);
  }
});

test('whichever way she is asked to turn she comes round to it, goes where she faces, and is soon at her pace again', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const out = []; const D = Math.PI / 180;
    // From every side, and asked for as an angle that has gone round a few times.
    for (const fps of [60, 12]) for (let turn = -180; turn <= 180; turn += 15) for (const more of [0, 1, -2]) {
      const legs = window.L.buildLegs(); const dt = 1 / fps; let facing = 0.3; let slid = 0; let most = 0; const to = 0.3 + turn * D + more * Math.PI * 2;
      for (let t = 0; t < 1; t += dt) facing = legs.steer(facing, 0.3, 4.2, dt).facing;
      let [x, z] = [0, 0];
      for (let t = 0; t < 1.3; t += dt) {
        const was = facing; const on = legs.steer(facing, to, 4.2, dt); facing = on.facing;
        most = Math.max(most, Math.abs(facing - was) / dt); x += on.x; z += on.z;
        const way = Math.hypot(on.x, on.z) > 1e-3 ? Math.atan2(on.x, on.z) : facing;
        slid = Math.max(slid, Math.abs(window.L.wrapped(way - facing)) - Math.abs(facing - was));
      }
      out.push({ who: `${turn} at ${fps}, ${more} times round`, left: Math.abs(window.L.wrapped(to - facing)), v: legs.speed(), slid, most, far: Math.hypot(x, z) });
    }
    return out;
  });
  expect(got).toHaveLength(150);
  for (const g of got) {
    expect(g.left, g.who).toBeLessThan(0.02);
    expect(g.v, g.who).toBeGreaterThan(4.1); // she used to creep, for one angle in two
    expect(g.slid, g.who).toBeLessThan(0.02);
    expect(g.most, g.who).toBeLessThan(6.51); // right about takes her two thirds of a second
    expect(g.far, g.who).toBeGreaterThan(2.4);
  }
});

test('a little push is a walk and all of it a run, and by herself she walks what is not far', async ({ page }) => {
  await page.goto('/icons/icon-192.png');
  const got = await page.evaluate(async () => {
    const { forTheWay, gear, indoors, WALK } = await import('/legs.js'); const { runOf } = await import('/gait.js'); const at = Array.from({ length: 101 }, (_, i) => gear(i / 100, 4.2));
    return { WALK, at, none: gear(0, 4.2), back: at.some((v, i) => i && v < at[i - 1] - 1e-9), jump: Math.max(...at.map((v, i) => (i ? v - at[i - 1] : 0))), between: at.filter((v) => { const r = runOf(v); return r > 0.02 && r < 0.98; }).length,
      near: forTheWay(3, 4.2), far: forTheWay(9, 4.2), walks: runOf(forTheWay(3, 4.2)), runs: runOf(forTheWay(9, 4.2)), tired: gear(0.6, 2), tractor: [0.4, 0.66].map((m) => gear(m, 6.3)), rooms: [0, 0.4, 0.85, 1].map((m) => indoors(m, false, 4.2)), hurry: indoors(1, true, 4.2), hungry: indoors(1, false, 2.1) };
  });
  expect(got.none).toBe(0); expect(got.back).toBe(false); expect(got.jump).toBeLessThan(0.2);
  expect(got.at[33]).toBeCloseTo(got.WALK / 2, 1); expect(got.at[66]).toBeCloseTo(got.WALK, 1); expect(got.at[100]).toBeCloseTo(4.2, 5);
  expect(got.between).toBeLessThan(9); // neither one nor the other: nobody goes on like that
  expect([got.walks, got.runs]).toEqual([0, 1]); expect(got.near).toBeLessThan(2.2); expect(got.far).toBeCloseTo(4.2, 5); expect(got.tired).toBeLessThan(1);
  // Half a push is a walk with the tractor as well; and between four walls all of it is, unless she hurries.
  expect(got.tractor[0]).toBeLessThan(1.6); expect(got.tractor[1]).toBeLessThan(2.4);
  expect(got.rooms[0]).toBe(0); expect(got.rooms[1]).toBeGreaterThan(0.8); expect(got.rooms[1]).toBeLessThan(1.1); expect(got.rooms.slice(2)).toEqual([2, 2]); expect(got.hurry).toBe(3); expect(got.hungry).toBeCloseTo(1, 5);
});

test('by herself she sees a corner coming, and stops where she was sent', async ({ page }) => {
  await bare(page);
  // Four metres, a corner, and three more; and then one with hardly a corner in it, and that so near to the end that she has to be slow before she is at it.
  const got = await page.evaluate(() => [[60, 1], [12, 1], [4, 1], [60, 0], [12, 0], [4, 0]].map(([fps, sharp]) => {
    const legs = window.L.buildLegs(); const way = sharp ? [{ to: 0, far: 4 }, { to: Math.PI / 2, far: 3 }] : [{ to: 0, far: 6.8 }, { to: 0.2, far: 0.2 }]; let facing = 0; let i = 0; let done = 0; let t = 0; let bend = null; let looked = null; let over = 0; let top = 0;
    while (i < way.length && t < 20) {
      let left = 1 / fps; t += left;
      while (left > 1e-6 && i < way.length) {
        const on = legs.along(facing, way[i].to, 4.2, left, { left: way[i].far - done, next: way[i + 1]?.to ?? null, after: way[i + 1]?.far, stops: !way[i + 1] });
        facing = on.facing; done += on.far; left -= on.took; over = Math.max(over, done - way[i].far); top = Math.max(top, legs.speed());
        if (done >= way[i].far - 1e-6) { if (!i) { bend = legs.speed(); looked = facing; } done = 0; i += 1; }
      }
    }
    return { fps, t, bend, looked, over, top, end: legs.speed() };
  }));
  for (const g of got) {
    expect(g.top, `${g.fps}`).toBeGreaterThan(3.9);
    expect(g.over, `${g.fps}`).toBeLessThan(1e-6);
    expect(g.t, `${g.fps}`).toBeLessThan(3.2);
    expect(g.bend, `${g.fps}`).toBeLessThan(2.4); // round it at a walk
    expect(g.end, `${g.fps}`).toBeLessThan(1.2);
  }
  for (const g of got.slice(3)) expect(g.bend, `${g.fps}`).toBeLessThan(1.8); // and it is no more than a step from there
  expect(got[0].looked).toBeGreaterThan(0.2); // she had turned to it before she was there
});

test('up against something she goes no faster than she gets on, and in at a door she stands', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => {
    const dt = 1 / 60; const at = { x: 0, z: 0 };
    // At a run, and told after each picture where she has come to.
    const run = (legs, gets) => { for (let i = 0; i < 40; i += 1) { const on = legs.steer(0, 0, 4.2, dt); at.z += on.z * gets; legs.came(at, dt, Math.hypot(on.x, on.z)); } return legs.speed(); };
    const legs = window.L.buildLegs(); const free = run(legs, 1); const against = run(legs, 0.1); const again = run(legs, 1);
    at.x += 40; legs.came(at, dt, 0.07); // the other side of a door, which is forty metres off
    return { free, against, again, inside: legs.speed() };
  });
  expect(got.free).toBeCloseTo(4.2, 5);
  expect(got.against).toBeLessThan(1.3);
  expect(got.again).toBeCloseTo(4.2, 5);
  expect(got.inside).toBe(0);
});

test('a foot that has come down stays there: setting off, going round, stopping, and turning where she stands', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(async () => {
    const { buildFeet, buildLegs, stepOut } = window.L; const { bear, jointAt, POSE } = window.G;
    const stock = await (await import('/bodies.js')).fetchBodies({ size: 256 }); const f = stock.figures.get('her'); const tall = 1.63; const high = f.ankle * tall / f.tall + 0.006;
    const plans = { 'setting off': (t) => (t > 0.2 ? [0, 4.2] : null), 'at a stroll': (t) => (t > 0.2 && t < 2 ? [0, 1.4] : null), round: (t) => [t * 1.5, 4.2], stopping: (t) => (t < 1.5 ? [0, 4.2] : null), turning: null };
    return Object.entries(plans).map(([who, plan]) => {
      const legs = buildLegs(); const feet = buildFeet(); const at = { x: 0, z: 0 }; let facing = 0; const rows = new Float32Array(240); const dt = 1 / 30;
      const b = { x: 0, y: 0, z: 0, yaw: 0, tall, girth: 1, p: new Float32Array(POSE), phase: 0, stride: 0, speed: 0, sat: 0, seat: 0.45, crouch: 0, beat: 1, t: 0, apart: 1.2, feet };
      let was = null; let slid = 0; let worst = 0; let steps = 0; let gone = 0; let apart = 0;
      for (let t = 0; t < 3; t += dt) {
        const from = { ...at }; const w = plan?.(t);
        if (!plan) facing = legs.face(facing, t < 0.3 ? 0 : 2.6, dt);
        else if (w) { const on = legs.steer(facing, w[0], w[1], dt); facing = on.facing; at.x += on.x; at.z += on.z; } else { const far = legs.ease(dt); at.x += Math.sin(facing) * far; at.z += Math.cos(facing) * far; }
        const d = Math.hypot(at.x - from.x, at.z - from.z); gone += d;
        stepOut(b, dt, d / dt, d, false, legs.goal()); feet.at(at.x, at.z, facing, dt, false, (b.last ?? null) !== null); b.t += dt; bear(f, b, rows, 0);
        const [c, s] = [Math.cos(facing), Math.sin(facing)];
        const now = ['footL', 'footR'].map((n, i) => { const p = jointAt(f, rows, 0, n); return { x: at.x + c * p[0] + s * p[2], y: p[1], z: at.z - s * p[0] + c * p[2], is: feet.state()[i].is }; });
        if (was) now.forEach((p, i) => { const o = was[i]; if (p.is === 'down' && o.is === 'down' && p.y < high && o.y < high) { const m = Math.hypot(p.x - o.x, p.z - o.z); slid += m; worst = Math.max(worst, m); } if (o.is === 'down' && p.is !== 'down') steps += 1; });
        was = now; apart = Math.max(...feet.state().map((q) => q.off));
      }
      return { who, gone, slid, worst, steps, apart, whole: rows.every(Number.isFinite) };
    });
  });
  for (const g of got) {
    expect(g.whole, g.who).toBe(true);
    expect(g.worst, g.who).toBeLessThan(0.012); // it was twenty centimetres, in the first picture of a walk
    expect(g.slid, g.who).toBeLessThan(0.05);
  }
  const by = Object.fromEntries(got.map((g) => [g.who, g]));
  expect(by.turning.steps).toBeGreaterThanOrEqual(2); // round on her feet, and not on a spindle
  expect(by.stopping.apart).toBeLessThan(0.12); // and both of them under her in the end, or as good as
  expect(by.turning.apart).toBeLessThan(0.06);
  // Longer steps rather than only quicker ones: under three a second at eleven kilometres an hour and more.
  expect(await page.evaluate(() => 2 * 4.2 / window.G.strideOf(4.2, 1.7))).toBeLessThan(3);
});

test('in the game she sets off, turns and stops like that, and her legs go as fast as she does', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const D = 1 / 60; s.khoniTrafficOut(true); s.khoniFolkOut(true);
    const [a, b] = [s.nino7At(-9, 17), s.nino7At(9, 17)]; const street = Math.atan2(a[0] - b[0], a[1] - b[1]);
    s.putHerAt(...s.nino7At(4, 17), street); s.khoniStandBehind(...s.nino7At(4, 17), street);
    // Pushed a piece at a time, and nothing else happens in between.
    const push = (x, z, seconds, each) => { for (let t = 0; t < seconds; t += D) { const p = s.farmerAt(); const was = s.facing(); const q = s.pushOn(x, z, D, D); each?.({ d: Math.hypot(q.x - p.x, q.z - p.z), way: Math.atan2(q.x - p.x, q.z - p.z), facing: s.facing(), was, v: s.onFoot().speed }); } };
    const wrap = (r) => Math.abs(r - Math.PI * 2 * Math.round(r / (Math.PI * 2)));
    const v = []; push(0, -1, 0.7, (o) => v.push(o.v));
    let slid = 0; push(-1, 0, 0.4, (o) => { if (o.d > 1e-3) slid = Math.max(slid, wrap(o.way - o.facing)); });
    // Let go of.
    const from = s.farmerAt(); for (let i = 0; i < 200 && s.onFoot().speed > 0; i += 1) await new Promise((r) => requestAnimationFrame(r));
    const on = Math.hypot(s.farmerAt().x - from.x, s.farmerAt().z - from.z);
    // Her legs, at half a push and at all of one.
    const legs = async (much) => { s.putHerAt(...s.nino7At(4, 17), street); s.khoniStandBehind(...s.nino7At(4, 17), street); s.drive(0, -much); let was = 0; let same = 0; const since = performance.now();
      // Three pictures running, since two of them may be a hair's breadth apart; and time for it.
      for (let i = 0; i < 90; i += 1) { await new Promise((r) => requestAnimationFrame(r)); const now = s.walkClipRate(); same = Math.abs(now - was) < 0.004 ? same + 1 : 0; if (i > 6 && same > 2 && performance.now() - since > 700) break; was = now; }
      const rate = s.walkClipRate(); s.drive(0, 0); return rate; };
    return { first: v[0], full: v[v.length - 1], slid, on, half: await legs(0.5), all: await legs(1) };
  });
  expect(got.first).toBeLessThan(0.3); expect(got.full).toBeGreaterThan(4.1);
  expect(got.slid).toBeLessThan(0.12);
  expect(got.on).toBeGreaterThan(0.3); expect(got.on).toBeLessThan(1.3);
  // Half a push is a walk, and all of one a jog (legs.js, `gear`): less than half as fast.
  expect(got.half / got.all).toBeGreaterThan(0.28); expect(got.half / got.all).toBeLessThan(0.45);
});

test('sent somewhere she stops on the spot, and she faces what she stoops to', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const wrap = (r) => Math.abs(r - Math.PI * 2 * Math.round(r / (Math.PI * 2))); const out = { off: [], end: [] };
    s.khoniTrafficOut(true); s.khoniFolkOut(true); // nobody to go round, or to wait for
    for (const [u, v] of [[-2, 17], [3, 17.5], [0, 18]]) { const [x, z] = s.nino7At(u, v); s.goTo(x, z); const { end } = s.going(); s.walkOn(20, 1 / 30); const p = s.farmerAt(); out.off.push(Math.hypot(p.x - end.x, p.z - end.z)); out.end.push(s.onFoot().speed); }
    // Past a bed's end and back to it, and down to it. Eight pictures of that, or on a slow machine some of her getting up.
    s.putHerAt(...s.nino7At(0, 6), 0); document.querySelectorAll('#plotsGrid > *')[5].click(); let stooped = null;
    for (let i = 0; i < 600 && !stooped; i += 1) {
      s.walkOn(1 / 60, 1 / 60); await new Promise((r) => (i % 6 ? r() : requestAnimationFrame(r)));
      if (s.farmerClip() === 'pick-up') { const her = s.yardAt(); const bed = s.plotAt(5); const lot = s.nino7().lot.yaw; stooped = wrap(s.facing() - lot - Math.atan2(bed.x - her.x, bed.z - her.z)); for (let k = 0; k < 90 && (k < 8 || s.farmerClip() === 'pick-up'); k += 1) { stooped = Math.min(stooped, wrap(s.facing() - lot - Math.atan2(bed.x - her.x, bed.z - her.z))); await new Promise((r) => requestAnimationFrame(r)); } }
    }
    return { ...out, stooped };
  });
  for (const off of got.off) expect(off).toBeLessThan(0.03);
  for (const end of got.end) expect(end).toBeLessThan(1.2);
  expect(got.stooped).not.toBe(null); expect(got.stooped).toBeLessThan(0.3);
});

test('however near to a bed the last corner is, she comes to it slowly', async ({ page }) => {
  await load(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); s.khoniFolkOut(true); await s.solidsReady(); const pause = (ms) => new Promise((r) => { setTimeout(r, ms); }); const out = [];
    window.requestAnimationFrame = () => 0; await pause(300); // she is walked by hand, and nothing is drawn: there is as much of it on any machine
    for (const [u, v, bed] of [[0, 6, 5], [-3, -9, 9], [2, -6, 14], [0, 6, 2], [1, -8, 0]]) {
      s.putHerAt(...s.nino7At(u, v), 0); document.querySelectorAll('#plotsGrid > *')[bed].click(); let last = 0; let top = 0;
      for (let i = 0; i < 600; i += 1) { s.walkOn(1 / 30 - 1e-6, 1 / 30); const { speed } = s.onFoot(); if (top > 1 && speed < 0.02) break; last = speed; top = Math.max(top, speed); }
      out.push({ bed, top, last }); await pause(1200); s.walkOn(2, 0.05); // and what there is to do there
    }
    return out;
  });
  for (const { bed, top, last } of got) { expect(top, `${bed}`).toBeGreaterThan(3); expect(last, `${bed}`).toBeLessThan(1); } // to one of them it was two metres a second, and then none
});

test('the figure of her has feet of its own, and it leans as she sets off', async ({ page }) => {
  test.setTimeout(240_000); // this one is of the better graphics
  await load(page, '/?graphics=medium');
  await page.waitForFunction(() => window.Farm3DScene.onFoot().feet !== null, null, { timeout: 90_000 });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); s.khoniFolkOut(true); const [a, b] = [s.nino7At(-9, 17), s.nino7At(9, 17)]; const street = Math.atan2(a[0] - b[0], a[1] - b[1]);
    s.putHerAt(...s.nino7At(6, 17), street); s.khoniStandBehind(...s.nino7At(6, 17), street); await new Promise((r) => setTimeout(r, 300));
    const seen = new Set(); let push = 0; s.drive(0, -1);
    for (let i = 0; i < 40; i += 1) { await new Promise((r) => requestAnimationFrame(r)); const o = s.onFoot(); push = Math.max(push, o.push); for (const f of o.feet) seen.add(f.is); if (seen.size > 1 && o.speed > 4) break; }
    s.drive(0, 0); for (let i = 0; i < 60; i += 1) { await new Promise((r) => requestAnimationFrame(r)); const o = s.onFoot(); if (o.speed === 0 && o.feet.every((f) => f.is === 'down' && f.off < 0.12)) break; }
    return { seen: [...seen], push, feet: s.onFoot().feet, speed: s.onFoot().speed };
  });
  expect(got.seen).toContain('up'); expect(got.seen).toContain('down');
  expect(got.push).toBeGreaterThan(0.01);
  expect(got.speed).toBe(0);
  for (const f of got.feet) { expect(f.is).toBe('down'); expect(f.off).toBeLessThan(0.12); }
});
