/* Dots of the picture that are no number at all. One of them, spread by the glow, is a square
   eighty dots across, and on the telephone it was seen on, six times too bright: wherever a car
   was coming, after dark.

   This machine draws no such thing by itself. It never asks what there is beyond the edge of a
   shape, and a real card does: a dot on the edge is asked for at its middle, which may be half a
   dot outside, and what goes from 0 to 1 across a beam of light is a little more than 1 there. So
   here every shader is made to look half a dot past, and to say so when a sum has no answer. */
import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 360, height: 600 }, hasTouch: true, isMobile: true });
const SAVE_KEY = 'farmLife3dSave_v1';
const save = {
  coins: 100, day: 11, hour: 20, clock: 'quick', clockAsked: true, story: { at: 'told' }, selectedSeed: null, unlockedPlots: 6, plots: Array(16).fill(null).map(() => ({ crop: null, plantedAt: null, spoilsAt: null, rotten: false })),
  pasture: false, cows: [], chickens: [], sheep: [], nextAnimalId: 1, inventory: { wheat: 9, corn: 0, carrot: 0, pumpkin: 0, milk: 0, egg: 0, wool: 0 },
  stats: { totalHarvested: 0, totalCoinsEarned: 0 }, unlockedAchievements: ['first_harvest'], upgrades: { sprinkler: 0, feed: 0, fertiliser: 0, contacts: 0 },
  muted: true, musicOn: false, volume: 0.7, onboarded: true, farmer: 'male',
};

async function inTheDark(page) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [SAVE_KEY, { ...save, farmerFedUntil: Date.now() + 9e8, lastSeenAt: Date.now() }]);
  await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 }));
  const broke = []; page.on('console', (m) => { if (m.type() === 'error') broke.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => broke.push(e.message));
  await page.goto('/?graphics=medium');
  await page.waitForFunction(() => !!window.Farm3DScene, null, { timeout: 90_000 });
  await page.evaluate(() => window.Farm3DScene.solidsReady());
  await page.evaluate(async () => {
    const st = window.Farm3DBridge.getState(); Object.defineProperty(st, 'hour', { get: () => 22.3, set() {}, enumerable: true, configurable: true });
    const s = window.Farm3DScene; document.getElementById('wholeBtn').click(); s.board(); s.travel('khoni'); s.alight(); s.putHerAt(...s.nino7At(20, 17), 0); await new Promise((r) => setTimeout(r, 1500));
  });
  return broke;
}

test('nothing in the street after dark is drawn with a sum that has no answer, half a dot past its edge', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    /* What a shader is told by its corners, a little further on than it was asked for. */
    const past = (text, fragment) => {
      const names = [];
      const t = text.replace(/(flat[ \t]+)?\bvarying\s+(?:highp |mediump )?(float|vec2|vec3|vec4)\s+([\w, \t]+);/g, (all, flat, type, list) => {
        if (flat) return all;
        const some = list.split(',').map((n) => n.trim()); names.push(...some);
        return some.map((n) => (fragment ? `varying ${type} raw_${n};\n#ifndef HAS_${n}\n#define HAS_${n}\n#define ${n} ( raw_${n} + dFdx( raw_${n} ) * JOG_.x + dFdy( raw_${n} ) * JOG_.y )\n#endif\n` : `varying ${type} ${n};\n`)).join('');
      });
      return fragment ? t : [...new Set(names)].reduce((s, n) => s.replace(new RegExp(`\\b${n}\\b`, 'g'), `raw_${n}`), t);
    };
    /* Powers and roots of less than nothing, and the direction of no length at all. */
    const AXES = { float: [''], vec2: ['.x', '.y'], vec3: ['.x', '.y', '.z'], vec4: ['.x', '.y', '.z', '.w'] };
    const asked = Object.entries(AXES).map(([t, on]) => `
${t} noPow( ${t} a, ${t} b ) { if ( ${on.map((c) => `a${c} < 0.0`).join(' || ')} ) none_ = 1.0; return pow( max( a, ${t}( 0.0 ) ), b ); }
${t} noSqrt( ${t} a ) { if ( ${on.map((c) => `a${c} < 0.0`).join(' || ')} ) none_ = 2.0; return sqrt( max( a, ${t}( 0.0 ) ) ); }
${t} noAcos( ${t} a ) { if ( ${on.map((c) => `abs( a${c} ) > 1.0`).join(' || ')} ) none_ = 3.0; return acos( clamp( a, ${t}( - 1.0 ), ${t}( 1.0 ) ) ); }
${t} noWay( ${t} a ) { if ( dot( a, a ) <= 0.0 ) { none_ = 4.0; return a; } return normalize( a ); }`).join('');
    const head = `\nfloat none_ = 0.0;
#define JOG_ ( step( 0.5, fract( floor( gl_FragCoord.xy * 0.5 ) * vec2( 0.31, 0.77 ) + floor( gl_FragCoord.yx * 0.5 ) * vec2( 0.53, 0.17 ) ) ) - 0.5 )${asked}
#define pow( a, b ) noPow( a, b )
#define sqrt( a ) noSqrt( a )
#define acos( a ) noAcos( a )
#define normalize( a ) noWay( a )\n`;
    const C = WebGL2RenderingContext.prototype; const { shaderSource, getInternalformatParameter } = C; const mark = 'precision highp int;'; window.shadersMade = 0;
    // One look at each dot, so that what is written there is what is read.
    C.getInternalformatParameter = function (...a) { return a[2] === this.SAMPLES ? new Int32Array([]) : getInternalformatParameter.apply(this, a); };
    C.shaderSource = function (shader, text) {
      const fragment = this.getShaderParameter(shader, this.SHADER_TYPE) === this.FRAGMENT_SHADER; let t = past(text, fragment);
      if (fragment && t.includes(mark)) {
        window.shadersMade += 1; const at = t.indexOf(mark) + mark.length; const end = t.lastIndexOf('}'); const whose = (t.match(/#define SHADER_NAME (\S+)/) ?? [])[1] ?? '';
        const tell = t.includes('out highp vec4 pc_fragColor') && !/^(corners|glow|develop)/.test(whose) ? '\n if ( none_ > 0.0 ) pc_fragColor = vec4( 1000.0 + none_, 0.0, 0.0, 1.0 );\n' : '';
        t = `${t.slice(0, at)}${head}${t.slice(at, end)}${tell}${t.slice(end)}`;
      }
      return shaderSource.call(this, shader, t);
    };
  });
  const broke = await inTheDark(page);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const out = { pics: 0, beams: 0, wrong: [] };
    for (let k = 0; out.pics < 24 && k < 400; k += 1) {
      const cars = s.khoniTraffic().cars.filter((c) => c.lights > 0.3 && !c.stopped);
      if (!cars.length) { await new Promise((r) => setTimeout(r, 200)); continue; }
      // Down the beam of one that is coming, from past the end of it, and from either side.
      const c = cars[k % cars.length]; const a = c.yaw + ((k % 5) - 2) * 0.35; const d = 11 + (k % 3) * 3;
      s.khoniPicture([c.x + Math.sin(a) * d, 0.9 + (k % 4) * 0.5, c.z + Math.cos(a) * d], [c.x + Math.sin(c.yaw) * 6, 0.2, c.z + Math.cos(c.yaw) * 6], 50);
      const { brightest, of } = s.flaws(); out.pics += 1; out.of = of; if (brightest > 900) out.wrong.push([c.kind, brightest]);
      if (k % 4 === 0) await new Promise(requestAnimationFrame);
    }
    return { ...out, made: window.shadersMade, cars: s.khoniTraffic().cars.map((c) => [c.lights, c.stopped, c.v]).slice(0, 4) };
  });
  expect(broke).toEqual([]);
  expect(got.made).toBeGreaterThan(30); // and it was them that were drawn
  expect(got.pics, JSON.stringify(got.cars)).toBe(24); expect(got.of).toBeGreaterThan(100_000);
  expect(got.wrong).toEqual([]);
});

test('a dot that is no number is one dot, and not a square of them', async ({ page }) => {
  test.setTimeout(180_000);
  // Put there on purpose, as the last thing drawn before the picture is finished.
  await page.route('**/picture.js', async (route) => {
    const response = await route.fetch(); const text = await response.text(); const at = '    renderer.render(scene, camera);\n    haze.value.w = 0;'; expect(text.split(at)).toHaveLength(2);
    await route.fulfill({ response, body: text.replace(at, `    renderer.render(scene, camera);
    if (window.badDot) {
      const bad = render.bad ??= new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: { zero: { value: 0 } }, vertexShader: 'void main() { gl_Position = vec4( position.xy * 0.004 + vec2( 0.4, - 0.3 ), 0.0, 1.0 ); }', fragmentShader: 'uniform float zero; void main() { gl_FragColor = vec4( vec3( zero / zero ), 1.0 ); }', depthTest: false, depthWrite: false, toneMapped: false }));
      bad.frustumCulled = false; const was = renderer.autoClear; renderer.autoClear = false; renderer.render(bad, flat); renderer.autoClear = was;
    }
    haze.value.w = 0;`) });
  });
  expect(await inTheDark(page)).toEqual([]);
  const got = await page.evaluate(async () => {
    const s = window.Farm3DScene; const h = s.farmerAt(); const view = [[h.x - 9, 3, h.z - 9], [h.x, 1.2, h.z], 50];
    // One straight after the other, so that nobody has moved in between.
    const take = (bad) => { window.badDot = bad; const url = s.khoniPicture(...view); return { url, none: s.flaws().none.length }; };
    take(false); const [plain, bad] = [take(false), take(true)]; window.badDot = false; let changed = 0;
    for (const p of [plain, bad]) { const i = new Image(); i.src = p.url; await i.decode(); const c = document.createElement('canvas'); [c.width, c.height] = [i.width, i.height]; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); p.dots = g.getImageData(0, 0, c.width, c.height).data; }
    for (let i = 0; i < plain.dots.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(plain.dots[i + k] - bad.dots[i + k]))) > 24) changed += 1;
    return { before: plain.none, none: bad.none, changed };
  });
  expect(got.before).toBe(0); expect(got.none).toBeGreaterThan(0); // it is there
  expect(got.changed).toBeLessThan(40); // and the square of it was twenty-seven thousand
});
