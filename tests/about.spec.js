import { test, expect } from '@playwright/test';

/* Getting about, in a town that is as far apart as this one is: how long the ways are on
   foot, how long one waits for the minibus, and that it goes to where one says. Nobody
   waits for any of it here: she is walked on, and the traffic is run, as fast as it goes. */

test.use({ serviceWorkers: 'block' });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 500, day: 10, hour: 11, clock: 'quick', clockAsked: true, story: { at: 'told' }, unlockedPlots: 8,
  plots: Array.from({ length: 16 }, () => ({ crop: null, plantedAt: null })), onboarded: true, farmer: 'female', muted: true,
  farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now(),
};
async function inKhoni(page, more = {}) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, ...more }]);
  // Nothing here is looked at.
  await page.addInitScript(() => { for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[k] = () => {}; });
  await page.goto('/?graphics=simple');
  await page.waitForFunction(() => !!window.Farm3DScene);
  await page.evaluate(async () => {
    const s = window.Farm3DScene; await s.solidsReady(); s.board(); s.travel('khoni'); s.alight();
    window.pictures = async (n) => { for (let k = 0; k < n; k += 1) await new Promise((r) => requestAnimationFrame(r)); };
    window.stops = () => { const { stop, corner, station } = s.khoniCentre(); return { bazaar: stop, corner, station }; };
    window.stand = (at) => [[0, 0], [1.5, 0], [0, 1.5], [-1.5, 0], [0, -1.5], [2, 2], [-2, -2], [2, -2], [-2, 2]].some(([a, b]) => s.putHerAt(at.x + a, at.z + b));
    window.said = () => [...document.querySelectorAll('#answers:not([hidden]) button')].map((b) => b.dataset.key);
    /* Waved for, if it is not there and nobody can say that it is nearly: how long until one can get on. */
    // What stands before it in the road, a cow or a dog or somebody, is not the traffic's doing: how long that was, by itself.
    window.wait = async () => {
      let t = 0; let waved = false; let held = 0; // or when
      for (; t < 240; t += 0.5) {
        const what = s.khoniLife().target?.what;
        if (what === 'answer') return { t, waved, held };
        if (what === 'wave' && waved === false) { s.townAct(s.reachable()); waved = t; }
        s.khoniPeopleRun(0.49, 0.05); if (t % 2 === 0) await window.pictures(1);
        const her = s.farmerAt(); const off = (c) => Math.hypot(c.x - her.x, c.z - her.z);
        const next = s.khoniTraffic().cars.filter((c) => c.bus).sort((a, b) => off(a) - off(b))[0];
        if (next?.v < 0.1 && ['cow', 'dog', 'person'].includes(next.why)) held += 0.5;
      }
      return { t, waved, held };
    };
  });
}

test('from her gate to the bazaar is a minute and a half at a run, to the petrol station not half of one, and the minibus stops round the corner', async ({ page }) => {
  await inKhoni(page);
  const far = await page.evaluate(() => {
    const s = window.Farm3DScene; s.khoniTrafficOut(true); s.khoniFolkOut(true); const door = (id) => s.shopDoors().find((d) => d.id === id).outside; const { bazaar, corner, station } = window.stops();
    return Object.fromEntries(Object.entries({ bazaar, corner, station, petrol: door('k-petrol') }).map(([k, to]) => {
      const [x, z] = s.nino7At(-6, 20.5); s.putHerAt(x, z); s.goTo(to.x, to.z); let t = 0; const left = () => { const a = s.farmerAt(); return Math.hypot(a.x - to.x, a.z - to.z); };
      while (left() > 1.5 && t < 300) { s.walkOn(1); t += 1; } return [k, t];
    }));
  });
  expect(far.bazaar).toBeGreaterThan(70); expect(far.bazaar).toBeLessThan(110); expect(far.station).toBeGreaterThan(110); expect(far.station).toBeLessThan(170);
  expect(far.petrol).toBeLessThan(30); expect(far.corner).toBeLessThan(25);
  // And what one waits under there stands in nobody's garden.
  const { met, homes } = await page.evaluate(() => {
    const s = window.Farm3DScene; const { x, z, yaw } = s.khoniCentre().corner; const out = new Set();
    for (let u = -3; u <= 3; u += 0.25) for (let v = -3.5; v <= 1; v += 0.25) out.add(s.khoniHit(x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v, 0.1)?.id);
    return { met: [...out].filter(Boolean), homes: s.khoniHomes().length };
  });
  expect(met).toEqual(['shelter']); expect(homes).toBeGreaterThan(230);
});

for (const place of ['bazaar', 'corner', 'station']) test(`nobody waits for the minibus for longer than it takes to look round, wherever the last one is: ${place}`, async ({ page }) => {
  await inKhoni(page);
  const waits = await page.evaluate(async (at) => {
    const s = window.Farm3DScene; const out = [];
    for (let n = 0; n < 8; n += 1) {
      window.stand({ x: 122, z: 300 }); s.khoniTrafficOut(false); s.khoniPeopleRun(2 + n * 9, 0.05); // one is on its way by itself, somewhere
      window.stand(window.stops()[at]); await window.pictures(2); out.push(await window.wait());
    }
    return out;
  }, place);
  for (const w of waits) expect(w.t - w.held, JSON.stringify(waits)).toBeLessThan(75);
  expect(waits.map((w) => w.t).sort((a, b) => a - b)[4], JSON.stringify(waits)).toBeLessThan(45);
});

test('it stays while she is asked, and not for ever; and whoever then walks to another stop can wave there, and waits no longer', async ({ page }) => {
  await inKhoni(page);
  const rounds = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = [];
    // One that comes by itself, and nobody has waved.
    s.khoniTrafficOut(false); window.stand(window.stops().bazaar); s.khoniBus('bazaar'); await window.pictures(2); let t = 0; for (; t < 240 && s.khoniLife().target?.what !== 'answer'; t += 0.5) { s.khoniPeopleRun(0.49, 0.05); await window.pictures(1); }
    let stays = 0; for (; stays < 90 && s.khoniLife().target?.what === 'answer'; stays += 0.5) { s.khoniPeopleRun(0.49, 0.05); await window.pictures(1); }
    const itself = { t, stays };
    for (const at of ['bazaar', 'corner', 'station', 'corner', 'bazaar']) {
      s.khoniTrafficOut(false); window.stand(window.stops()[at]); await window.pictures(2); const { t, waved } = await window.wait();
      let stays = 0; for (; stays < 90 && s.khoniLife().target?.what === 'answer'; stays += 0.5) { s.khoniPeopleRun(0.49, 0.05); await window.pictures(1); }
      out.push({ at, t, waved, stays });
    }
    // And two at once that are only just coming into town.
    s.khoniTrafficOut(false); window.stand({ x: 122, z: 300 }); s.khoniBus('bazaar'); s.khoniPeopleRun(6, 0.05); s.khoniBus('bazaar'); s.khoniPeopleRun(1, 0.05); const far = s.khoniTraffic().cars.filter((c) => c.bus).length; window.stand(window.stops().corner); await window.pictures(2); const two = { far, ...await window.wait() };
    return { out, itself, two };
  });
  const say = JSON.stringify(rounds);
  for (const r of rounds.out) { expect(r.waved, say).toBe(0); expect(r.t, say).toBeLessThan(75); expect(r.stays, say).toBeGreaterThan(15); expect(r.stays, say).toBeLessThan(60); }
  expect(rounds.itself.stays, say).toBeGreaterThan(13); expect(rounds.itself.stays, say).toBeLessThan(40);
  expect(rounds.two.far, say).toBe(2); expect(rounds.two.t, say).toBeLessThan(60);
});

test('one says where to, and is there, with what one has in one’s arms; the car stays where it was left, unless one goes home', async ({ page }) => {
  await inKhoni(page);
  const rides = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = []; const b = window.Farm3DBridge.getState(); s.khoniFolkOut(true);
    const { stop } = s.khoniCentre(); s.board(); s.putCarAt(stop.x + 40, stop.z + 20, 0); s.alight(); const car = s.car();
    for (const [from, to] of [['corner', 'bazaar'], ['bazaar', 'station'], ['station', 'bazaar'], ['corner', 'station'], ['station', 'home'], ['bazaar', 'home']]) {
      if (to !== 'home') s.khoniTrafficOut(false); window.stand(window.stops()[from]); await window.pictures(2); await window.wait(); await window.pictures(2);
      const keys = window.said(); const prompt = document.getElementById('actionPrompt').textContent; document.querySelector(`#answers button[data-key="${to}"]`)?.click(); await window.pictures(2);
      const at = s.farmerAt(); const there = window.stops()[to]; const now = s.car();
      out.push({ from, to, keys, prompt, off: there ? Math.hypot(at.x - there.x, at.z - there.z) : null, home: s.atHome(), left: window.said(), car: Math.hypot(now.x - car.x, now.z - car.z) });
    }
    return { out, day: b.day };
  });
  for (const r of rides.out) {
    expect(r.keys, JSON.stringify(r)).toEqual({ corner: ['bazaar', 'station'], bazaar: ['home', 'station'], station: ['home', 'bazaar'] }[r.from]);
    expect(r.left, JSON.stringify(r)).toEqual([]);
    if (r.to === 'home') { expect(r.home).toBe(true); } else { expect(r.off, JSON.stringify(r)).toBeLessThan(26); expect(r.car).toBeLessThan(0.1); }
  }
});

test('whoever has not got the key yet is taken to St. Nino Street and is not asked; and from the corner they go on by themselves', async ({ page }) => {
  await inKhoni(page, { story: { at: 'way', first: true } });
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; s.khoniFolkOut(true); const out = {};
    window.stand(window.stops().corner); s.khoniTrafficOut(false); await window.pictures(2); out.wave = s.khoniLife().target?.what ?? null;
    s.khoniBus('corner'); let there = false; for (let t = 0; t < 120 && !there; t += 0.5) { s.khoniPeopleRun(0.49, 0.05); const c = s.khoniTraffic().cars.find((q) => q.bus && q.stopped > 0.2); there = !!c && Math.hypot(c.x - s.farmerAt().x, c.z - s.farmerAt().z) < 10; } await window.pictures(2);
    out.there = there; out.what = s.khoniLife().target?.what ?? null; out.keys = window.said(); return out;
  });
  expect(got.wave).not.toBe('wave'); expect(got.there).toBe(true); expect(got.what).not.toBe('ride'); expect(got.keys).toEqual([]);
});
