/* What makes a walk a person's and not a machine's: nothing in it jerks, no two parts
   of them do the same thing in the same instant, and they come to a stand over their
   own two feet. The farmer is moved here by legs.js as the game does it, on an empty
   page, and what is asked is where the joints have got to from one picture to the next. */
const { test, expect } = require('@playwright/test');

test.use({ serviceWorkers: 'block' });

async function bare(page) {
  await page.route('**/bare.html', async (r) => {
    const index = await (await page.request.get('/index.html')).text();
    r.fulfill({ contentType: 'text/html', body: `<!doctype html>${/<script type="importmap">[\s\S]*?<\/script>/.exec(index)[0]}` });
  });
  await page.goto('/bare.html');
  await page.evaluate(async () => {
    const { asTheyAre, buildFigure, fetchBodies } = await import('/bodies.js'); const { buildLegs, stoops } = await import('/legs.js');
    const stock = await fetchBodies({ size: 256 });
    window.JOINTS = ['hips', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
    /* `plan` is what is asked of them, a piece at a time: until when, how fast and which
       way (null: nothing); `stoop` is from when to when they are down to something, `shove` when
       and how far they are put aside. What comes back is a row to each picture, after `after` seconds. */
    window.film = ({ who = 'female', fps = 60, after = 0, plan, stoop = [9e9, 9e9], shove = [9e9, 0] }) => {
      const down = { x: 0, v: 0 };
      const f = buildFigure(stock, asTheyAre(who, {}), { beat: 1 }); const legs = buildLegs(); const at = { x: 0, z: 0 }; let facing = 0; const dt = 1 / fps; const rows = []; const end = plan.at(-1)[0];
      for (let i = 0, t = 0; t < end - 1e-6; i += 1, t = i / fps) {
        const [, want, to] = plan.find(([until]) => t < until - 1e-6); if (t >= shove[0]) { at.x += shove[1]; shove = [9e9, 0]; } const from = { ...at };
        if (want > 0) { const on = legs.steer(facing, to, want, dt); facing = on.facing; at.x += on.x; at.z += on.z; } else {
          const far = legs.ease(dt); at.x += Math.sin(facing) * far; at.z += Math.cos(facing) * far;
          if (to !== null && legs.speed() < 0.05) facing = legs.face(facing, to, dt);
        }
        const gone = Math.hypot(at.x - from.x, at.z - from.z); legs.seen(dt); const crouch = stoops(down, t >= stoop[0] && t < stoop[1], dt);
        f.play(dt, { does: crouch > 0.25 ? 'pick-up' : 'idle', crouch, speed: gone / dt, gone, at: { x: at.x, z: at.z, yaw: facing }, ahead: legs.ahead(), goal: legs.goal(), bank: legs.lean(), push: legs.push(), arms: legs.arms(), far: 3 });
        const [c, s] = [Math.cos(facing), Math.sin(facing)];
        if (t >= after) rows.push({ t, x: at.x, z: at.z, facing, v: legs.speed(), phase: f.b.phase, down: crouch, looks: f.b.p[9], stride: f.b.stride, soles: f.b.feet.state(), feet: f.b.feet.state().map((q) => q.is),
          at: window.JOINTS.map((n) => { const p = f.joint(n); return [at.x + c * p[0] + s * p[2], p[1], at.z - s * p[0] + c * p[2]]; }), own: window.JOINTS.map((n) => [...f.joint(n)]) });
      }
      return rows;
    };
    window.of = (n) => window.JOINTS.indexOf(n);
    /** The greatest change of pace of a joint from one picture to the next, in metres a second. */
    window.jerk = (rows, n) => { const j = window.of(n); let most = 0; for (let i = 2; i < rows.length; i += 1) { const dt = rows[i].t - rows[i - 1].t; const v = (k) => rows[k].at[j].map((q, a) => (q - rows[k - 1].at[j][a]) / dt); const [a, b] = [v(i - 1), v(i)]; most = Math.max(most, Math.hypot(...a.map((q, k) => q - b[k]))); } return most; };
    /** How far a foot that is down is dragged along the ground, in centimetres, and how far round on it, in degrees: the most without being picked up. */
    window.drags = (rows) => { const most = [0, 0];
      for (const s of [0, 1]) { const now = [0, 0]; for (let i = 1; i < rows.length; i += 1) { const [a, b] = [rows[i - 1], rows[i]]; const [p, q] = [a.soles[s], b.soles[s]];
        if (p.is === 'down' && q.is === 'down') { now[0] += Math.hypot(q.x - p.x, q.z - p.z) * 100; now[1] += (Math.abs(b.facing + q.turn - a.facing - p.turn) * 180) / Math.PI; } else now[0] = now[1] = 0; most[0] = Math.max(most[0], now[0]); most[1] = Math.max(most[1], now[1]); } }
      return most; };
    /** And how far back from where it had got to, going along z. */
    window.goesBack = (rows) => Math.max(...['footL', 'footR'].map((n) => { const j = window.of(n); let [far, most] = [-9e9, 0]; for (const r of rows) { far = Math.max(far, r.at[j][2]); most = Math.max(most, far - r.at[j][2]); } return most * 100; }));
    /** How often a foot is picked up. */
    window.lifts = (rows, s) => rows.filter((r, i) => i && r.feet[s] !== 'down' && rows[i - 1].feet[s] === 'down').length;
  });
}
const ROUND = Math.PI;
const PLANS = {
  'setting off': [[1.5, 0, null], [3.5, 1, 0]], stopping: [[3, 1, 0], [5, 0, null]],
  'a right angle': [[3, 1, 0], [5, 1, ROUND / 2]], 'right about': [[3, 1, 0], [5, 1, ROUND]], 'turning on the spot': [[1.5, 0, null], [4, 0, 2.4]],
};
const FROM = { 'setting off': 1.4, stopping: 2.9, 'a right angle': 2.9, 'right about': 2.9, 'turning on the spot': 1.4 };


test('nothing of them jerks as they set off, turn and come to a stand', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(([plans, from]) => ['female', 'male'].flatMap((who) => [1.8, 4.2].flatMap((speed) => Object.entries(plans).map(([does, plan]) => {
    const rows = window.film({ who, after: from[does], plan: plan.map(([t, v, to]) => [t, v * speed, to]) }); const most = (...names) => Math.max(...names.map((n) => window.jerk(rows, n)));
    return { who: `${who}, ${does} at ${speed}`, whole: rows.every((r) => r.at.flat().every(Number.isFinite)), pictures: rows.length, body: most('hips', 'chest'), head: most('head'), hands: most('handL', 'handR'), knees: most('shinL', 'shinR'), feet: most('footL', 'footR'), drags: window.drags(rows) };
  }))), [PLANS, FROM]);
  expect(got).toHaveLength(20);
  for (const g of got) {
    expect(g.whole, g.who).toBe(true); expect(g.pictures, g.who).toBeGreaterThan(100);
    /* Metres a second, from one sixtieth of a second to the next. Going on evenly it is
       0.2 for their hips; it was 2.2 as they turned, and 4.1 for their head. */
    expect(g.body, g.who).toBeLessThan(0.95); expect(g.head, g.who).toBeLessThan(1.15);
    expect(g.hands, g.who).toBeLessThan(2.4); expect(g.feet, g.who).toBeLessThan(6); expect(g.knees, g.who).toBeLessThan(6); // a knee that snaps straight was 14
    /* A foot that is down stays where it is. Right about at a walk they go round on one of
       them, and it gives a little; nor does any go round with them on the ground but there. */
    expect(g.drags[0], g.who).toBeLessThan(/right about/.test(g.who) ? 20 : 7);
    if (!/right about/.test(g.who)) expect(g.drags[1], g.who).toBeLessThan(/spot/.test(g.who) ? 75 : 60);
  }
});

test('they come to a stand over their own two feet, whenever they are let go of', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => ['female', 'male'].flatMap((who) => [1.4, 1.8, 4.2].flatMap((speed) => Array.from({ length: 9 }, (_, k) => {
    // A little later each time: with this foot in the air, and with that, and with neither.
    const stop = 2 + k * 0.07; const rows = window.film({ who, after: stop, plan: [[stop, speed, 0], [stop + 2.4, 0, null]] }); const end = rows.at(-1); const p = (n) => end.own[window.of(n)];
    const [l, r, hips] = [p('footL'), p('footR'), p('hips')]; const still = rows.findIndex((_, i) => i && rows.slice(i).every((q, j) => ['hips', 'footL', 'footR'].every((n) => { const [a, b] = [q.at[window.of(n)], rows[i + j - 1].at[window.of(n)]]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.0015; })));
    return { who: `${who} at ${speed}, let go of after ${stop.toFixed(2)} s`, ahead: Math.abs(l[2] - r[2]), apart: l[0] - r[0], over: hips[2] - (l[2] + r[2]) / 2, off: Math.hypot(hips[0], hips[2]), down: end.feet.every((f) => f === 'down'), steps: window.lifts(rows, 0) + window.lifts(rows, 1), back: window.goesBack(rows), drags: window.drags(rows)[0], still: still < 0 ? null : still / 60 };
  }))));
  expect(got).toHaveLength(54);
  for (const g of got) {
    expect(g.down, g.who).toBe(true);
    expect(g.apart, g.who).toBeGreaterThan(0.12); expect(g.apart, g.who).toBeLessThan(0.35); // side by side
    expect(g.ahead, g.who).toBeLessThan(0.26); // and one no further ahead than people stand
    expect(Math.abs(g.over), g.who).toBeLessThan(0.09); expect(g.off, g.who).toBeLessThan(0.17); // they over both, and where the game has them
    /* The step they are in, and the other foot brought up to it: neither goes back again
       (every third time one did), and none is dragged behind on its toes, as one was for
       half a metre whenever they had been running. */
    expect(g.steps, g.who).toBeLessThan(3); expect(g.back, g.who).toBeLessThan(9); expect(g.drags, g.who).toBeLessThan(4);
    expect(g.still, g.who).not.toBe(null); expect(g.still, g.who).toBeLessThan(1.5);
  }
});

test('where few pictures are drawn a second nobody leaves a leg behind', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => ['female', 'male'].flatMap((who) => [1.3, 4.2].flatMap((speed) => [1.7, 2.5, 4, 6, 10, 15, 60].map((fps) => {
    const rows = window.film({ who, fps, plan: [[4, speed, 0], [6, 0, null], [9, speed, 0], [11, 0, null]] }); const p = (r, n) => r.own[window.of(n)];
    return { who: `${who} at ${speed}, ${fps} a second`, pictures: rows.length, behind: Math.max(...rows.flatMap((r) => ['footL', 'footR'].map((n) => Math.abs(p(r, n)[2] - p(r, 'hips')[2])))), low: Math.min(...rows.map((r) => p(r, 'hips')[1])) / (who === 'male' ? 0.93 : 0.84) };
  }))));
  expect(got).toHaveLength(28);
  // Nor do they do the splits, put aside by as much as somebody is to let her by.
  const aside = await page.evaluate(() => [2.5, 10, 60].map((fps) => { const rows = window.film({ fps, shove: [1, 0.7], plan: [[3, 0, null]] }); return { fps, off: Math.max(...rows.flatMap((r) => ['footL', 'footR'].map((n) => Math.abs(r.own[window.of(n)][0] - r.own[window.of('hips')][0])))), end: Math.max(...['footL', 'footR'].map((n) => Math.abs(rows.at(-1).own[window.of(n)][0] - rows.at(-1).own[window.of('hips')][0]))) }; }));
  for (const a of aside) { expect(a.off, `${a.fps} a second`).toBeLessThan(0.62); expect(a.end, `${a.fps} a second`).toBeLessThan(0.2); }
  /* A foot can come down, or be up and down again, between one picture and the next. Taken for the one
     that was there before, it had them walk about with a leg stretched out behind, 75 cm of it. */
  for (const g of got) { expect(g.pictures, g.who).toBeGreaterThan(15); expect(g.behind, g.who).toBeLessThan(/at 1.3/.test(g.who) ? 0.53 : 0.61); expect(g.behind, g.who).toBeGreaterThan(0.25); expect(g.low, g.who).toBeGreaterThan(0.9); }
});

test('no two parts of them move in the same instant: hips, shoulders, elbows, hands', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => ['female', 'male'].flatMap((who) => [1.4, 4.2].map((speed) => {
    const rows = window.film({ who, after: 3, plan: [[9, speed, 0]] }); const p = (r, n) => r.own[window.of(n)];
    // When in the round of two steps (0 is as the left heel comes down) it is at its most, and how much it goes either way.
    const wave = (of, times = 1) => { let [c, s] = [0, 0]; const mean = rows.reduce((q, r) => q + of(r), 0) / rows.length; for (const r of rows) { const a = 2 * Math.PI * times * r.phase; c += (of(r) - mean) * Math.cos(a); s += (of(r) - mean) * Math.sin(a); } return { at: ((Math.atan2(s, c) / (2 * Math.PI) + 1) % 1) / times, much: (2 * Math.hypot(c, s)) / rows.length }; };
    const turn = (l, r) => (q) => (Math.atan2(p(q, l)[2] - p(q, r)[2], p(q, l)[0] - p(q, r)[0]) * 180) / Math.PI; // degrees, the left one ahead
    const tilt = (l, r) => (q) => (Math.atan2(p(q, l)[1] - p(q, r)[1], Math.hypot(p(q, l)[0] - p(q, r)[0], p(q, l)[2] - p(q, r)[2])) * 180) / Math.PI; // the left one up
    const limb = (a, b) => (q) => Math.atan2(p(q, a)[2] - p(q, b)[2], p(q, a)[1] - p(q, b)[1]); // how far back it is
    return { who: `${who} at ${speed}`, hips: wave(turn('thighL', 'thighR')), shoulders: wave(turn('armL', 'armR')), drop: wave(tilt('thighL', 'thighR')), slope: wave(tilt('armL', 'armR')), side: wave((q) => p(q, 'hips')[0]), up: wave((q) => p(q, 'hips')[1], 2),
      upper: wave(limb('armL', 'foreL')), fore: wave(limb('foreL', 'handL')), head: wave((q) => p(q, 'head')[0]) };
  })));
  const later = (a, b) => (((a.at - b.at) % 1) + 1) % 1; // by how much of the round
  const about = (v, to, off, why) => { const d = Math.abs(((v - to + 1.5) % 1) - 0.5); expect(d, `${why}: ${v}`).toBeLessThan(off); };
  for (const g of got) {
    const walks = /1.4/.test(g.who);
    // The hip goes with its leg, and the shoulders against the hips, but not at once.
    about(g.hips.at, 0, 0.07, g.who); expect(g.hips.much, g.who).toBeGreaterThan(3); expect(g.hips.much, g.who).toBeLessThan(10);
    expect(later(g.shoulders, g.hips), g.who).toBeGreaterThan(0.53); expect(later(g.shoulders, g.hips), g.who).toBeLessThan(0.64); expect(g.shoulders.much, g.who).toBeGreaterThan(4);
    // Whoever stands on their left leg has that hip up, and the shoulder over it down.
    about(g.drop.at, 0.15, 0.08, g.who); expect(g.drop.much, g.who).toBeGreaterThan(3.5); expect(g.drop.much, g.who).toBeLessThan(8);
    about(g.slope.at, 0.65, 0.08, g.who); expect(g.slope.much, g.who).toBeGreaterThan(1.5);
    // They go over that foot, and up over it at a walk, and are down on it at a run.
    about(g.side.at, 0.27, 0.09, g.who); expect(g.side.much, g.who).toBeGreaterThan(0.008); expect(g.side.much, g.who).toBeLessThan(0.035);
    about(g.up.at * 2, walks ? 0.57 : 0.70, 0.08, g.who); expect(g.up.much, g.who).toBeGreaterThan(walks ? 0.01 : 0.025);
    // An arm goes with the other leg, and hangs: the forearm comes after what it hangs from.
    about(g.upper.at, 0.03, 0.05, g.who); expect(g.upper.much, g.who).toBeGreaterThan(walks ? 0.25 : 0.5);
    expect(later(g.fore, g.upper), g.who).toBeGreaterThan(0.008); expect(later(g.fore, g.upper), g.who).toBeLessThan(0.12);
  }
});

test('whoever stands is not a statue, and after a while they put their hands somewhere', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => ['female', 'male'].map((who) => {
    const rows = window.film({ who, fps: 30, plan: [[46, 0, null], [48, 1.8, 0]] }); const p = (r, n) => r.own[window.of(n)]; const far = (r, a, b) => Math.hypot(...p(r, a).map((q, k) => q - p(r, b)[k]));
    const at = (t) => rows[Math.round(t * 30)]; const span = (from, till, n, k) => { const v = rows.filter((r) => r.t >= from && r.t < till).map((r) => p(r, n)[k]); return Math.max(...v) - Math.min(...v); };
    const quick = (from, till) => { let most = 0; for (let i = 1; i < rows.length; i += 1) if (rows[i].t >= from && rows[i].t < till) for (const n of ['handL', 'handR']) most = Math.max(most, Math.hypot(...p(rows[i], n).map((q, k) => q - p(rows[i - 1], n)[k])) * 30); return most; };
    return {
      who, breathes: Math.min(...Array.from({ length: 40 }, (_, i) => span(i, i + 5, 'head', 2))), goesOver: span(1, 17, 'hips', 0), slips: Math.max(span(1, 45, 'footL', 0), span(1, 45, 'footR', 0), span(1, 45, 'footL', 2), span(1, 45, 'footR', 2)),
      hips: [far(at(16), 'handL', 'thighL'), far(at(16), 'handR', 'thighR')], elbows: p(at(16), 'foreL')[0] - p(at(16), 'foreR')[0], elbowsWere: p(at(5), 'foreL')[0] - p(at(5), 'foreR')[0],
      folded: ['handL', 'handR'].map((n) => { const [h, c] = [p(at(39), n), p(at(39), 'chest')]; return [h[0] * (n === 'handL' ? 1 : -1), h[1] - c[1], h[2] - c[2]]; }), quick: quick(9, 45), off: Math.max(...['handL', 'handR'].map((n) => window.jerk(rows.filter((r) => r.t > 45.8), n))),
    };
  }));
  for (const g of got) {
    expect(g.breathes, g.who).toBeGreaterThan(0.0015);
    // From one leg to the other, with both feet where they were.
    expect(g.goesOver, g.who).toBeGreaterThan(0.05); expect(g.goesOver, g.who).toBeLessThan(0.14); expect(g.slips, g.who).toBeLessThan(0.02);
    // Hands on their hips, elbows out; and later folded, each hand past the middle and in front of the chest.
    for (const far of g.hips) expect(far, g.who).toBeLessThan(0.14); expect(g.elbows - g.elbowsWere, g.who).toBeGreaterThan(0.15);
    for (const [x, y, z] of g.folded) { expect(x, g.who).toBeLessThan(0); expect(Math.abs(y), g.who).toBeLessThan(0.15); expect(z, g.who).toBeGreaterThan(0.12); }
    // In no hurry about it; and off from there as from anywhere.
    expect(g.quick, g.who).toBeLessThan(1.6); expect(g.off, g.who).toBeLessThan(1.2);
  }
});

test('they stoop as somebody with knees does, and are up again on their way from there', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => ['female', 'male'].map((who) => {
    // Half a second at a bed, and on to the next.
    const rows = window.film({ who, after: 1.4, plan: [[1.95, 0, null], [3.6, 4.2, 0]], stoop: [1.5, 1.95] }); const y = (r, n) => r.own[window.of(n)][1];
    const stood = y(rows[0], 'hips'); const low = rows.reduce((a, r) => (y(r, 'hips') < y(a, 'hips') ? r : a)); const up = rows.find((r) => r.t > low.t && y(r, 'hips') > stood * 0.9);
    return { who, low: y(low, 'hips') / stood, when: low.t - 1.5, reach: Math.min(...['handL', 'handR'].map((n) => low.own[window.of(n)][2])), hands: Math.max(y(low, 'handL'), y(low, 'handR')), took: up.t - low.t, going: up.v, body: window.jerk(rows, 'hips'), head: window.jerk(rows, 'head'), hand: Math.max(window.jerk(rows, 'handL'), window.jerk(rows, 'handR')) };
  }));
  for (const g of got) {
    expect(g.low, g.who).toBeLessThan(0.72); expect(g.when, g.who).toBeGreaterThan(0.35); expect(g.when, g.who).toBeLessThan(0.65);
    expect(g.hands, g.who).toBeLessThan(0.65); expect(g.reach, g.who).toBeGreaterThan(0.3); // to what is in front of them, and low
    expect(g.took, g.who).toBeGreaterThan(0.15); expect(g.took, g.who).toBeLessThan(0.45); expect(g.going, g.who).toBeGreaterThan(0.6); // and off before they are quite up
    expect(g.body, g.who).toBeLessThan(1.1); expect(g.head, g.who).toBeLessThan(1.4); expect(g.hand, g.who).toBeLessThan(2.6);
  }
});

test('they look round a corner before they have turned into it', async ({ page }) => {
  await bare(page);
  const got = await page.evaluate(() => [1, -1].map((side) => {
    const rows = window.film({ after: 3, plan: [[3, 1.8, 0], [4.6, 1.8, (side * Math.PI) / 2]] }); const first = rows.find((r) => Math.abs(r.facing) > 0.35);
    return { side, looks: first.looks * side, most: Math.max(...rows.map((r) => r.looks * side)), end: Math.abs(rows.at(-1).looks), jump: Math.max(...rows.map((r, i) => (i ? Math.abs(r.looks - rows[i - 1].looks) : 0))) };
  }));
  for (const g of got) { expect(g.looks, `${g.side}`).toBeGreaterThan(0.2); expect(g.most, `${g.side}`).toBeLessThan(1); expect(g.end, `${g.side}`).toBeLessThan(0.05); expect(g.jump, `${g.side}`).toBeLessThan(0.12); }
});

const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  day: 3, hour: 11, coins: 500, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 16, selectedSeed: null,
  plots: Array.from({ length: 16 }, () => ({ crop: 'wheat', plantedAt: Date.now() / 1000 - 3e5, spoilsAt: null, rotten: false })), cows: [], chickens: [], sheep: [],
  inventory: { wheat: 0, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 }, upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'female', farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
test('in the game: she is up from a bed as she goes, never tilted like a post, looks at who is there, and walks in a room', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 320, height: 400 });
  await page.addInitScript(([k, v]) => { localStorage.setItem(k, JSON.stringify(v)); Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.5 }); Element.prototype.requestFullscreen = () => Promise.resolve(); }, [SAVE_KEY, { ...save, lastSeenAt: Date.now() }]);
  await page.goto('/?graphics=medium');
  await page.waitForFunction(() => !!window.Farm3DScene && window.Farm3DScene.onFoot().feet !== null, null, { timeout: 120_000 });
  /* From here on a picture is a twentieth of a second, whatever the machine makes of it: there
     are some at GitHub that take a third of one, and what is looked at here is over in that.
     Nor is any of them painted: there are six hundred, and it is numbers that are asked for. */
  await page.evaluate(() => {
    for (const k of ['drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[k] = () => {};
    let waiting = []; let at = performance.now(); window.requestAnimationFrame = (f) => waiting.push(f);
    window.picture = async () => { await new Promise((r) => { setTimeout(r); }); const all = waiting; waiting = []; at += 50; all.forEach((f) => f(at)); };
  });
  await page.waitForFunction(async () => { await window.picture(); return true; });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const { picture } = window; s.giveWay(5); s.khoniTrafficOut(true); s.khoniFolkOut(true); await s.solidsReady();
    const out = { down: 0, going: 0, upright: true, clips: new Set(), does: new Set() };
    // Two beds, one after the other.
    s.putHerAt(...s.nino7At(0, 6), 0); await picture(); for (const i of [5, 6]) document.querySelectorAll('#plotsGrid > *')[i].click();
    for (let i = 0; i < 400; i += 1) { await picture(); const o = s.onFoot(); out.down = Math.max(out.down, o.down); if (o.speed > 0.5) out.going = Math.max(out.going, o.down); out.upright &&= o.upright; out.does.add(o.does); out.clips.add(s.farmerClip()); if (i > 12 && o.down < 0.01 && o.speed === 0) break; }
    // Into a shop, and up and down in it.
    if (!document.body.classList.contains('whole')) document.getElementById('wholeBtn').click();
    s.board(); s.travel('khoni'); s.alight(); await s.roomsReady(); out.in = s.enter('k-bread'); await picture(); await picture();
    const k = s.whoIsIn().keeper; const { x, z } = s.farmerAt(); const to = Math.atan2(k.x - x, k.z - z);
    out.looks = []; for (const side of [1, -1]) { s.putFarmerAt(x, z, to + side * 0.8); let l = 0; for (let i = 0; i < 90; i += 1) { await picture(); l = s.onFoot().looks; if (l * side < -0.4) break; } out.looks.push(l * side); }
    const { counterZone: c } = s.interior(); out.pace = [1, -1].map((a) => { s.putFarmerAt((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2, to); s.pushOn(a, 0, 0.45, 1 / 30); return s.interior() ? s.onFoot().speed : null; });
    return { ...out, clips: [...out.clips], does: [...out.does] };
  });
  expect(got.down).toBeGreaterThan(0.1); expect(got.going).toBeGreaterThan(0.01); expect(got.upright).toBe(true);
  expect([...got.clips].sort()).toEqual(['idle', 'pick-up', 'walk']); expect(got.does.sort()).toEqual(['idle', 'pick-up']);
  expect(got.in).toBe(true); for (const l of got.looks) { expect(l).toBeLessThan(-0.3); expect(l).toBeGreaterThan(-0.9); } // back to him, whichever side he is on
  for (const v of got.pace) { expect(v).toBeGreaterThan(1); expect(v).toBeLessThan(2.05); } // out of doors it would be over three by then
});
