import { test, expect } from '@playwright/test';

/* Gegia Street as it is in life, looked at in December 2026 (docs/PARK_PLAN.md, "Gegia
   Street"): houses one next to another along both sides, behind stone walls and iron; and
   where it begins, big trees and the ground where the boys play. That each house stands
   clear of the next and of the road, and that every gate can be walked in at, is in
   khoni.spec.js, for all of the town. */

test.describe.configure({ timeout: 180_000 });
test.use({ serviceWorkers: 'block', viewport: { width: 640, height: 420 } });
async function there(page, hour = 12) {
  page.broke = []; page.on('pageerror', (e) => page.broke.push(e.message));
  await page.addInitScript((h) => {
    localStorage.setItem('farmLife3dSave_v1', JSON.stringify({ coins: 900, day: 8, hour: h, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 8, hurricanesSeen: 9, muted: true, onboarded: true, farmer: 'female', lastSeenAt: Date.now() }));
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.5 });
  }, hour);
  await page.goto('/?graphics=simple');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 90_000 });
  await page.evaluate(async () => {
    const s = window.Farm3DScene; await s.solidsReady(); if (s.place() === 'country') { s.board(); s.travel('khoni'); s.alight(); }
    window.gegia = s.khoniStreets().edges.find((e) => e.name === 'gegia' && !e.beyond);
    /* How far along the street, how far from the middle of it, and on which side: 1 is the right, going out of town. */
    window.along = (x, z) => { const { pts } = window.gegia; let best = null; let s0 = 0; for (let i = 1; i < pts.length; i += 1) { const [a, b] = [pts[i - 1], pts[i]]; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(dx, dz); const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l))); const off = Math.hypot(x - a[0] - dx * f, z - a[1] - dz * f); if (!best || off < best.off) best = { off, s: s0 + f * l, side: Math.sign(dx * (z - a[1]) - dz * (x - a[0])) }; s0 += l; } return best; };
  });
}

test('along both sides of Gegia Street there is one house next to another, and nobody has only a field there', async ({ page }) => {
  await there(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const [{ buildStreets }, { layPlots }] = await Promise.all([import('/khonimap.js'), import('/khonihomes.js')]);
    const plots = layPlots(buildStreets()); // of the gardens it is only asked whose street they are on
    const homes = s.khoniHomes().filter((h) => h.street === window.gegia.id).map((h) => ({ kind: h.kind, fence: h.fence, w: h.w, ...window.along(h.house.x, h.house.z) }));
    return { homes, fields: plots.gardens.filter((p) => p.street === window.gegia.id).length, long: window.gegia.length, guests: window.along(...(({ x, z }) => [x, z])(s.khoniCentre().places.find((p) => p.id === 'guesthouse'))) };
  });
  const [right, left] = [1, -1].map((side) => [...got.homes, ...(got.guests.side === side ? [{ ...got.guests, w: 12 }] : [])].filter((h) => h.side === side).sort((a, b) => a.s - b.s));
  expect(right.length, JSON.stringify(got)).toBeGreaterThanOrEqual(9); expect(left.length).toBeGreaterThanOrEqual(6); expect(got.fields).toBe(0);
  // From one house to the next is no further than a garden's width; and to the left they begin past the ground where the boys play.
  for (const row of [right, left]) for (let i = 1; i < row.length; i += 1) expect(row[i].s - row[i - 1].s, `${i}`).toBeLessThan(22);
  expect(right[0].s).toBeLessThan(35); expect(left[0].s).toBeGreaterThan(50); expect(left[0].s).toBeLessThan(80); for (const row of [right, left]) expect(got.long - row.at(-1).s).toBeLessThan(18);
  // They stand back from it, behind a garden.
  for (const h of got.homes) { expect(h.off, h.kind).toBeGreaterThan(8); expect(h.off, h.kind).toBeLessThan(20); }
  // Brick most of them, and a wall of river stones the commonest thing in front.
  const most = (list) => Object.entries(list.reduce((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0][0];
  expect(right.map((h) => h.kind ?? 'guests')).toEqual(['brick', 'twoStorey', 'brick', 'brick', 'cottage', 'brick', 'guests', 'twoStorey', 'oda']); expect(left.map((h) => h.kind)).toEqual(['oda', 'cottage', 'brick', 'brick', 'twoStorey', 'brick']);
  expect(most(got.homes.map((h) => h.fence))).toBe('stone');
  expect(page.broke).toEqual([]);
});

test('where it begins the boys have their ground: in at its gate, up to the goal, and two of them at it by day', async ({ page }) => {
  await there(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const [{ buildStreets }, { gegiaOpen }] = await Promise.all([import('/khonimap.js'), import('/khonihomes.js')]);
    const [ground, corner, , over] = gegiaOpen(buildStreets()); const [c, k] = [Math.cos(ground.yaw), Math.sin(ground.yaw)]; const at = (u, v) => [ground.x + u * c + v * k, ground.z - u * k + v * c];
    const D = 0.25; const key = (i, j) => `${i},${j}`;
    /* All one gets to from the street, a step at a time, and no further than round about. */
    const [x0, z0] = at(5.55, ground.d / 2 + 3); const seen = new Set([key(0, 0)]); const next = [[0, 0]];
    while (next.length) { const [i, j] = next.pop(); for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { const [x, z] = [x0 + a * D, z0 + b * D]; if (seen.has(key(a, b)) || Math.hypot(x - ground.x, z - ground.z) > 14 || s.khoniHit(x, z, 0.25)) continue; seen.add(key(a, b)); next.push([a, b]); } }
    const got = (u, v) => { const [x, z] = at(u, v); return seen.has(key(Math.round((x - x0) / D), Math.round((z - z0) / D))); };
    const posts = s.khoniSolids().filter((q) => q.id === 'goal').map((q) => [q.x, q.z]).filter(([x, z]) => Math.hypot(x - ground.x, z - ground.z) < 9);
    // Nothing is planted on it but the grass, and there are trees on the corner.
    const trees = s.khoniSolids().filter((q) => ['tree', 'trunk'].includes(q.id)); const on = (g, more = 0) => trees.filter(({ x, z }) => { const [a, b] = [x - g.x, z - g.z]; return Math.abs(a * Math.cos(g.yaw) - b * Math.sin(g.yaw)) < g.w / 2 + more && Math.abs(a * Math.sin(g.yaw) + b * Math.cos(g.yaw)) < g.d / 2 + more; }).length;
    return { inside: got(0, 0), before: got(-4.5, 0), posts: posts.length, wall: s.khoniHit(...at(0, ground.d / 2), 0.05), trees: [on(ground), on(corner, 1.5)], ids: [...new Set(s.khoniSolids().map((q) => q.id))], over: window.along(over.x, over.z), signs: s.khoniSolids().filter((q) => q.id === 'sign' && Math.hypot(q.x - over.x, q.z - over.z) < 9).length };
  });
  expect(got.inside, JSON.stringify(got)).toBe(true); expect(got.before).toBe(true); expect(got.posts).toBe(2); expect(got.wall).toBeTruthy();
  expect(got.trees[0], JSON.stringify(got)).toBe(0); expect(got.trees[1], JSON.stringify(got)).toBeGreaterThanOrEqual(2);
  // Boys come and go like everybody else in the town: before long two are there.
  const boys = await page.evaluate(async () => {
    const s = window.Farm3DScene; const [pitch] = (await import('/khonihomes.js')).gegiaOpen((await import('/khonimap.js')).buildStreets()); s.putHerAt(...window.gegia.pts[Math.floor(window.gegia.pts.length * 0.24)]); let most = 0;
    for (let k = 0; k < 60 && most < 2; k += 1) most = Math.max(most, s.khoniPeopleRun(3).filter((p) => p.do === 'play' && Math.hypot(p.x - pitch.x, p.z - pitch.z) < 4).length);
    return most;
  });
  expect(boys).toBe(2);
  expect(got.signs).toBe(2); expect(got.over.s).toBeGreaterThan(44); expect(got.over.s).toBeLessThan(52);
  expect(page.broke).toEqual([]);
});
