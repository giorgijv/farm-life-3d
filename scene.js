/* scene.js — the 3D farm scene.
 *
 * A module, not a classic script, purely so the import map in index.html can
 * resolve the bare "three" specifier without a bundler. That has one
 * consequence worth knowing before reading the rest of this file: a module's
 * top level cannot see script.js's top-level `const`s and `let`s — those
 * live in the classic-script global lexical scope, which is a different
 * thing from `window` and which modules don't share. So everything this
 * file needs from the rules and the save comes through one deliberate
 * handle, `window.Farm3DBridge`, set up at the bottom of script.js. Read
 * that comment for what it does and — just as importantly — doesn't expose.
 *
 * What this file owns, for now (the weekend plan's steps 4-9, plus the
 * two-week overhaul's step 3):
 *   - the render loop: rolling terrain, a fence, sixteen soil tiles;
 *   - crop meshes on those tiles, grown from state the same way the 2D
 *     sprite swap was — a generic sprout/seedling early, a crop-coloured
 *     head once it is close to ripe, a bob once it's ripe, a grey slump
 *     once it rots;
 *   - the farmer, and the queue that walks her to a plot before the rules
 *     for that plot run at all. That is the one part of this file the rest
 *     of the game can feel, and it has a long comment of its own below;
 *   - the long house, the fold and the garage, and what lives and is kept in
 *     them, on the same walk queue;
 *   - the sun and a real atmospheric sky, on the same clock the 2D sky
 *     reads, and a camera the player can orbit and pan by hand.
 *
 * This file does not touch #plotsGrid at all — it is still a plain CSS
 * grid, invisible, sitting over the canvas exactly as before this scene
 * existed. See the long comment on `.plots-grid` in styles.css for why an
 * earlier version of this file that positioned each button from a camera
 * projection was wrong, not just more complicated.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { choose, tooMuch } from './graphics.js';
import { buildDaylight } from './daylight.js';
import { buildPicture } from './picture.js';
import { loadModel, loadMeshes, preload, overrideKitColor, overrideKitFinish } from './assets.js';
import { buildFarmer, FARMER_HEIGHT, SEAT_HIGH } from './farmer.js';
import { asTheyAre, atEase, buildCrowd, buildFigure, dress as clothe, FARMERS, fetchBodies } from './bodies.js';
import { AT_HOME, SHOULDER, focused, held as handsOf, lookAt as aimFor, lowest, nearness, settle, wide as takenIn } from './shoulder.js';
import { atGrass, buildHerd, coat, fetchBeasts } from './beasts.js';
import { strideOf } from './gait.js';
import { CAR_STOPS, buildGarage } from './garage.js';
import { buildCrops, PLOT_LONG, PLOT_WIDE } from './crops.js';
import { buildSprigs } from './sprigs.js';
import { HER, buildGrove, sprigPaint } from './trees.js';
import { BED_HIGH, HUT, STACKS, WORKS, bedBoards, bedCover, haystacks, maizeCobs, plotGround, roofRack, stores, yardGates, yardWorks } from './farmyard.js';
import { bouncedLight, buildLook, streetLamps } from './townlook.js';
import { lampOf } from './lamps.js';
import { CLOUD_HIDES } from './clouds.js';
import { weather } from './weather.js';
import { buildRain } from './rain.js';
import { buildSurfaces } from './surfaces.js';
import { buildHeavens, CLOUD_SHAPE, DISC } from './heavens.js';
import { buildKhoni, pushOut } from './khoni.js';
import { GROUND } from './people.js';
import { meadow } from './meadow.js';
import { inSquares } from './squares.js';
import { mapLabels, MAP } from './khonimap.js';
import { SITES } from './khonisites.js';
import { BAYS, HOUSE as NO7, LONG, LOT, PLAN, WAYS_IN, houseToTown, inYard, lotToTown, townToHouse, townToLot } from './plot.js';
import { buildWays } from './ways.js';
import { across, buildGoing, lengthOf, wayTo } from './going.js';
import { TURN_RATE, buildLegs, forTheWay, gear, indoors, stoops } from './legs.js';
import { buildPedals, buildThumbs, touched } from './thumbs.js';
import { buildWheel } from './wheel.js';
import { buildTownMap } from './townmap.js';
import { buildMarks } from './marks.js';
import { buildTalk, brief } from './talk.js';
import { buildSpeech } from './speech.js';
import { AT_THE_STATION, buildBag, setDown, withTheKey } from './arrival.js';
import { NEIGHBOURS, hasAll } from './neighbours.js';
import { callsRound, partOf, sought, wanted } from './tales.js';
import { buildFields, hedgerows } from './land.js';
import { HOW_OFTEN, NOBODY, buildPace, isDue } from './pace.js';
import { buildTurf } from './turf.js';
import { buildVehicles } from './vehicles.js';
import { LONG_INSIDE, buildLongHouse } from './longhouse.js';
import { PRIVY_FRONT, buildPrivy } from './privy.js';

const bridge = window.Farm3DBridge;

if (!bridge) {
  // script.js failed to load, or somehow ran after this module — either way
  // there is nothing to read state from, so fail quietly rather than throw
  // into what would otherwise be a blank canvas.
  console.error('Farm3D: window.Farm3DBridge is missing — the 3D scene cannot start.');
} else {
  startScene(bridge);
}

function startScene(bridge) {
  const container = document.getElementById('farmScene');
  const canvas = document.getElementById('farmCanvas');
  const grid = document.getElementById('plotsGrid');
  if (!container || !canvas || !grid) return;
  const level = choose(); // how much picture this machine is asked for

  const PLOT_COUNT = bridge.PLOT_COUNT;

  // Read in three places that all run before the farmer section below is
  // reached at load time (the plot/animal tap handlers, and the OrbitControls
  // setup in the camera section), so it is declared up here rather than
  // alongside the rest of the farmer's own setup.
  const reducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* The beds, in the plot array's own order: plots 0-3 are the back one, plot 0
     the far left. The field then reads top-left to bottom-right on screen
     exactly as the flat grid did, so tabbing through the DOM buttons still
     walks it the way it looks. The camera sits to the south (+z), so later beds
     are the nearer ones.

     They are four long beds and not sixteen squares: a bed's four plots are
     end to end with nothing between them, and between one bed and the next is a
     path as wide as she needs. */
  const GRID = 4;
  const STEP_X = PLOT_LONG;
  const STEP_Z = 1.5;
  const BEDS = { x: (GRID * STEP_X) / 2, z: ((GRID - 1) * STEP_Z + PLOT_WIDE) / 2 }; // half of what they cover

  function tileWorldPos(idx) {
    const col = idx % GRID;
    const row = Math.floor(idx / GRID);
    return {
      x: (col - (GRID - 1) / 2) * STEP_X,
      z: (row - (GRID - 1) / 2) * STEP_Z,
    };
  }

  /* The yard: the beds, the long house and the animals in it, the garage and
     what is in that. It is the plot at number 7, St. Nino Street (nino7.js),
     laid out as plot.js has it and square to itself, with the beds in the
     middle at nought and the street to the south of them, which is +z. So
     everything about it is in the yard's own numbers, here and below, and the
     group it all hangs from is what puts it in its place in the town.

     She is in the town's numbers, like everybody else there. me() is where
     that is in the yard's; out in the country it is nowhere near. */
  const yard = new THREE.Group();
  yard.name = 'yard';
  {
    const [x, z] = lotToTown(PLAN.yard.x, PLAN.yard.z);
    yard.position.set(x, 0, z);
    yard.rotation.y = LOT.yaw;
    yard.updateMatrixWorld(true);
  }
  const yardToTown = (x, z) => lotToTown(x + PLAN.yard.x, z + PLAN.yard.z);
  const townToYard = (x, z) => {
    const [u, v] = townToLot(x, z);
    return { x: u - PLAN.yard.x, z: v - PLAN.yard.z };
  };
  const NOWHERE = { x: 1e6, z: 1e6 };
  const me = () => (town ? townToYard(at.x, at.z) : NOWHERE);
  /** Is she at home: inside the wall of number 7, and on foot or not? */
  const atHome = (who = at) => !!town && town.nino7.inside(who.x, who.z);

  /* -------------------------------------------------------------- */
  /* Renderer, scene, camera, lights                                   */
  /* -------------------------------------------------------------- */

  /* How much picture this machine is asked for (graphics.js), which has to be
     known before there is anything to draw it with. `rich` is what that is
     made of, and null on a machine with no graphics card: there it is all as
     it was, drawn straight on to the canvas. */
  const rich = level.spec;
  document.documentElement.dataset.picture = level.level; // for the Market tab to say
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !rich, powerPreference: 'high-performance' });
  // Capped rather than left at the device's real ratio: a 3x phone screen
  // would otherwise ask for nine times the pixels for no visible gain.
  const pixelRatio = Math.min(window.devicePixelRatio || 1, rich ? rich.ratio : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /* Step 14's instrument. Left to itself, renderer.info resets at the start
     of every renderer.render() call — which is once per *pass*, so where the
     picture is made in several (picture.js) the counts would describe only
     the last of them and would quietly read as "1 draw call" for a scene
     drawing hundreds. Reset once per frame in frame(), by hand, instead:
     then the numbers mean the same thing at every level, which is the whole
     point of having them. */
  renderer.info.autoReset = false;
  /* This is here because the plain sky below does not work without it.
     Sky.js's atmospheric model outputs unclamped HDR radiance by design;
     with the default NoToneMapping every pixel above 1.0 just clips to flat
     white — hills in silhouette against a blown-out sheet, not a sky.
     three.js's own Sky.js example pairs it with this same tone mapping and
     exposure for that reason, not as a style choice. Nothing else in the
     scene asks for it, and picture.js has a curve of its own. */
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.5;

  /* What the town is painted with, made here because the yard is painted with
     it too: the same snow lies on its roofs, and the same evening on its walls.
     Khoni is handed it when it is built, and keeps it up to date. */
  const surfaces = rich ? buildSurfaces(renderer, rich.sheets) : null;
  const paints = buildLook({ rich: !!rich, surfaces });
  const yardPaint = paints.materials.solid;

  /* Shadows, on the third attempt, and this time by conceding the argument
     the first two lost rather than trying to win it again.

     Both earlier attempts asked the same question — can this scene afford a
     shadow map? — and answered it for the machine that could least afford
     one. Pared down to a single 512px caster with nothing set to receive it,
     a stress run against three other Chromium instances still cost an
     unrelated test its timing window, and throttling the map's redraws did
     not rescue it. All true, and all measured on the software rasteriser,
     which is what CI runs and what nobody plays on.

     The scene already knows how to answer that question separately for the
     two kinds of machine. rendererIsSoftware() gates the picture chain, the
     foliage density, the stalls' head count and the rain; a shadow map is the
     same sort of cost and belongs behind the same gate. On hardware it is the
     single biggest thing this scene was missing — without it every building,
     tree and animal floats a little, because nothing in the frame says where
     the ground is relative to anything standing on it. On the software path
     nothing changes at all: the map is never enabled, never rendered, never
     sampled, and the two earlier measurements stand untouched.

     How it is drawn and softened out of doors is daylight.js's. The shops
     have lamps of their own and three.js's soft edges, which is what this
     type is. */
  const shadowsAfforded = !rendererIsSoftware();
  renderer.shadowMap.enabled = shadowsAfforded;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  /* Asked for once a frame from frame() instead, rather than left to
     rebuild itself at the top of every render call: a frame has several. */
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  // Mutated in place each frame by syncSky() rather than reassigned, so
  // this is the day colour only until the first frame runs.
  scene.background = new THREE.Color(0xbfe4f5);
  // Reaches a little further than steps 4-9 needed: fog's only job used to be
  // hiding a flat plane's featureless edge, and hiding it early cost nothing.
  // Now there is real relief out there worth letting fade into haze instead
  // of vanishing outright — see the terrain section, below.
  //
  // Pushed out again when the farm grew: at 16/34 the near plane started
  // inside the farm itself, and the barn — which now stands twenty-odd units
  // from the camera rather than nine — came out of the box already half
  // dissolved. Fog must begin past the last thing the player owns, not on
  // top of it.
  scene.fog = new THREE.Fog(0xbfe4f5, 30, 64);

  // Aimed once the farm's own bounds are known, below: the opening shot is
  // centred on the middle of the farm rather than on this constructor's
  // origin, and those four numbers are declared a long way down.
  /* Far plane at 200 rather than the 100 that served while the world was
     small: the terrain now reaches 46 units out and the orbit camera can
     stand 26 back from a target that is itself off-origin, which puts the
     far corner of the ground at about 93 — close enough to 100 that a
     player panning the camera would have watched the hills get clipped
     away. Nothing is drawn out there but terrain and sky, so the extra
     depth range costs only precision, of which this scene has plenty. */
  const camera = new THREE.PerspectiveCamera(48, 4 / 3, 0.1, rich ? 420 : 200);

  /* The sky's fill, on a machine with no graphics card. Where there is one the
     sky's light comes from the sky (daylight.js), and this is put out. */
  const HEMI_PEAK = 0.85;
  const hemi = new THREE.HemisphereLight(0xdcefff, 0x3d5a2c, HEMI_PEAK);
  scene.add(hemi);

  /* The sun, or by night the moon: colour, intensity and position are all
     driven from daySkyState() each frame, below, rather than fixed here. */
  const SUN_PEAK = rich ? 1.75 : 1.15;
  const sun = new THREE.DirectionalLight(0xfff3d6, SUN_PEAK);
  scene.add(sun);
  scene.add(sun.target);

  // How far out it is placed, which nothing cares about: it is a direction.
  const SUN_DISTANCE = 60;

  /* Which meshes take part, set at each place something is added to the
     scene rather than swept up in one pass afterwards — half of what stands
     in this yard arrives from the network minutes after the scene does, so
     there is no "afterwards" to sweep.

     Three answers, and the interesting one is the middle. `casts` is
     everything that stands up: buildings, trees, fences, crops, animals,
     the farmer. `catches` is the ground and the things that are ground —
     the terrain, the worn paths, the pond's bank — which receive a shadow
     but have nothing above them to cast one. Everything standing does both,
     because a garage should shade its own north wall.

     What is deliberately absent: the water (a custom ShaderMaterial, which
     would need the shadow chunks threaded through it by hand for a surface
     that is already doing its own lighting), the rain (500 falling boxes,
     each of which would cost a shadow nobody would ever identify), the sky
     dome, and the selection marker, which is UI wearing a mesh. */
  /* Wind.

     The farm was, until this, completely still: a photograph of a field
     rather than a field. Nothing costs so little and buys so much life —
     it is one uniform, a dozen lines of GLSL folded into materials the
     scene already walks past, and no extra draw call anywhere.

     Displacement is proportional to the vertex's own height above its
     model's origin, which is what makes it look like bending rather than
     sliding. A tuft of grass pivots on its roots; a tree's trunk barely
     moves at the base and carries its canopy over with it, because the
     canopy's lowest vertices and the trunk's highest ones are at the same
     local height and therefore move by the same amount — the two meshes
     stay joined without knowing about each other. That is also why the
     trunk materials are on the list: bending only the leaves would slide a
     canopy off its own tree.

     The phase is sampled from world position, so neighbouring plants lean
     together and distant ones do not, which is what a gust looks like
     crossing a field. World position has to be reconstructed here rather
     than read from a varying, because this runs before three.js has
     computed one — and it must go through instanceMatrix, or all 540 grass
     tufts would share one phase and beat in unison.

     Strength is driven by the same storm forecast the rain reads, so the
     air gets restless in the days before a hurricane and drops back
     afterwards. Nothing else in the scene had to be told about that. */
  const WIND_MATERIALS = new Set([
    'grass',           // tufts, bushes, reeds, flower stems, pumpkin leaves
    'leafsGreen', 'leafsDark', 'leafsFall',
    'woodBark', 'woodBarkDark', // trunks, so a tree bends instead of shearing
    'crops',           // what is in the beds
  ]);
  let gale = null; // it comes with what is out there: see the crows
  const galeBlows = () => gale?.strength() ?? 0;
  /* How near a hurricane is. The forecast is of the next one the moment this one
     lands, and what is in the air has the last word until it has gone over. */
  const stormNear = () => Math.max(bridge.stormProximity(), gale?.over() ?? 0);
  const windUniforms = {
    farmWindTime: { value: 0 },
    farmWindStrength: { value: 1 },
  };
  const windified = new WeakSet();

  const uInTown = { value: 0 }; // whether what lights things from below is a street or a field

  function windify(material) {
    if (!material || !WIND_MATERIALS.has(material.name) || windified.has(material)) return material;
    windified.add(material);
    const previous = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer2) => {
      if (previous) previous(shader, renderer2);
      shader.uniforms.farmWindTime = windUniforms.farmWindTime;
      shader.uniforms.farmWindStrength = windUniforms.farmWindStrength;
      shader.vertexShader = `
        uniform float farmWindTime;
        uniform float farmWindStrength;
        ${shader.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec4 farmWorld = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
          #else
            vec4 farmWorld = modelMatrix * vec4( transformed, 1.0 );
          #endif
          float farmLean = max( transformed.y, 0.0 ) * 0.05 * farmWindStrength;
          float farmPhase = farmWindTime + farmWorld.x * 0.45 + farmWorld.z * 0.32;
          transformed.x += sin( farmPhase ) * farmLean;
          transformed.z += sin( farmPhase * 0.73 + 1.7 ) * farmLean * 0.55;
        }`,
  )}`;
    };
    // A material already compiled once has to be told to rebuild its program.
    material.needsUpdate = true;
    return material;
  }

  /* One update a frame for every windified material at once, because they
     all share these two uniform objects rather than each holding a copy.

     The gust is a slow sine over the steady breeze, so the field breathes
     instead of vibrating; the storm term is the same forecast syncWeather
     reads to thicken the rain, which means the air picks up over the three
     days before a hurricane lands and settles again after it passes. */
  function syncWind(now) {
    const gust = 0.85 + 0.35 * Math.sin(now / 5200);
    windUniforms.farmWindTime.value = (now / 1000) * 1.1;
    windUniforms.farmWindStrength.value = gust * (1 + stormNear() * 2.2 + galeBlows() * 3);
  }

  const casts = (object) => {
    object.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
    return object;
  };
  const catches = (object) => {
    object.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    return object;
  };

  /* -------------------------------------------------------------- */
  /* Sky — the same clock the 2D strip reads, driving colour, light    */
  /* level, and where the sun sits over the yard                       */
  /* -------------------------------------------------------------- */

  /* What the farm fades to in the distance, and what its pond has overhead,
     by the height of the sun in degrees. The hills hide the horizon here, so
     by day this is bluer than the sky is, which is what makes them far off. */
  const BG_STOPS = [
    [18, 0x7ec8f0], [7, 0xa3bfd0], [2.5, 0xd3ab98], [-0.5, 0xcf9486], [-4, 0x8f7690], [-8, 0x4d5984], [-14, 0x0c1636],
  ].map(([alt, hex]) => [alt, new THREE.Color(hex)]);
  function skyBehind(alt, out) {
    let i = 1;
    while (i < BG_STOPS.length - 1 && alt < BG_STOPS[i][0]) i += 1;
    const [[a, from], [b, to]] = [BG_STOPS[i - 1], BG_STOPS[i]];
    return out.copy(from).lerp(to, THREE.MathUtils.clamp((a - alt) / (a - b), 0, 1));
  }
  /* The hemisphere light's own two colours get their own, much shallower
     stops than the background above — the falloff from day to night is
     already carried by hemi.intensity, below, so tinting its colour all the
     way down to the background's near-black night stop too would darken the
     ambient light twice over: once by colour, once by intensity, compounding
     into a scene that reads as flat black well before intensity alone would
     have. These stay moon-bright at every phase; only the hue shifts. */
  const HEMI_SKY_STOPS = {
    day: new THREE.Color(0xdcefff), dusk: new THREE.Color(0xffd7ad), night: new THREE.Color(0x8fa4d9),
  };
  const HEMI_GROUND_STOPS = {
    day: new THREE.Color(0x3d5a2c), dusk: new THREE.Color(0x5a4a34), night: new THREE.Color(0x2c3550),
  };
  const SUN_STOPS = { day: new THREE.Color(0xfff3d6), dusk: new THREE.Color(0xff9d5c), last: new THREE.Color(0xff5a2e) };
  const MOONLIGHT = new THREE.Color(0xa9c0f5);
  const skySunDir = new THREE.Vector3();
  const skyMoonDir = new THREE.Vector3();
  const domeSun = new THREE.Vector3();
  let moonlight = 0; // how much of a full moon's light there is on the ground

  // Both stop sets fade the same way: day to dusk across the first half of
  // nightFactor's climb, dusk to night across the second — the dusk band is
  // the midpoint of the ramp, not a separate timer of its own.
  function lerpStops(target, stops, t) {
    if (t < 0.5) target.copy(stops.day).lerp(stops.dusk, t * 2);
    else target.copy(stops.dusk).lerp(stops.night, (t - 0.5) * 2);
  }

  /* How far into night we are, last time the sky was synced. The water below
     needs the same number — its sun glint has to die with the sun rather than
     glittering at midnight — and this is cheaper and less brittle than a
     second bridge.daySkyState() call in the same frame that could, if the
     clock ticked between them, disagree with the sky it is reflecting. */
  let skyNight = 0;
  /* What the weather is (weather.js), on a machine that has any but the
     hurricane's; and what a test has said it is to be. */
  let sky2 = { cover: 0.45, rain: 0, wet: 0, grey: 0, mist: 0, snow: false };
  let told = null;
  function weatherNow() {
    const { hour, day, before } = bridge.daySkyState();
    return { ...weather({ day, hour, before, season: bridge.currentSeason(), storm: stormNear() }), ...told };
  }

  /* 1 for a clear sky, dimmer as a hurricane closes in — the same
     stormProximity ramp the 2D sky and the day label already key off, so
     the 3D yard never disagrees with the forecast above it. The wobble on
     top is valueNoise sampled by clock time instead of position, the same
     function the terrain and the foliage scatter already use for their own
     texture, so the cloud cover drifts across the three warning days
     instead of snapping to one flat darkness for all of them. */
  function cloudFactor(now, proximity) {
    if (proximity <= 0) return 1;
    const drift = valueNoise(now * 0.00015, 0);
    return 1 - proximity * (0.55 + drift * 0.25);
  }

  function syncSky(now) {
    const { nightFactor, drift, heaven } = bridge.daySkyState();
    skyNight = nightFactor;
    let cloud = cloudFactor(now, stormNear());
    if (daylight) {
      sky2 = weatherNow();
      // The sun is behind it, or as good as.
      cloud = Math.min(cloud, 1 - 0.62 * sky2.grey);
    }

    skyBehind(heaven.sun.alt, scene.background);
    scene.fog.color.copy(scene.background);
    lerpStops(hemi.color, HEMI_SKY_STOPS, nightFactor);
    lerpStops(hemi.groundColor, HEMI_GROUND_STOPS, nightFactor);
    /* The day-to-night ramp, re-expressed against HEMI_PEAK so the two
       cannot drift apart when one is retuned — and with its floor chosen so
       midnight lands on 0.22, exactly where it sat before the fill was
       turned down. Turning the ambient down is a *daylight* decision: it is
       what lets the sun do the modelling now that it casts. At night there
       is no sun to speak of, so the same cut would only have made the farm
       harder to see, which is a different thing from making it look like
       night. */
    hemi.intensity = HEMI_PEAK * (0.46 + 0.54 * (1 - nightFactor)) * cloud;

    /* Where the sun and the moon are is worked out in almanac.js from the
       date and the minute, for the town the farm is outside of; all that is
       done here is to point at them. North is up the field on the farm and
       along the map in Khoni, so each has its own idea of east.

       There is one light, and it is whichever of the two is up. They never
       change places in sight: the sun's is out by the time it has set, and
       the moon's does not begin until some way into dusk.

       Its height is held to three degrees for the shadows' sake. The last of
       a real sunset throws them clean across the farm and out of the box
       they are drawn in, which looks like the shadows failing and not like
       evening. */
    aloft(heaven.sun, skySunDir);
    aloft(heaven.moon, skyMoonDir);
    const moonUp = THREE.MathUtils.smoothstep(heaven.moon.alt, -1, 14) * heaven.moon.lit ** 1.6;
    const dusk = THREE.MathUtils.smoothstep(-heaven.sun.alt, 3, 10);
    const day = sunlight(heaven.sun.alt);
    moonlight = moonUp * dusk;
    const byMoon = heaven.sun.alt < -1.5;
    const lamp = byMoon ? heaven.moon : heaven.sun;
    aloft({ az: lamp.az, alt: Math.max(3, lamp.alt) }, sun.position);
    sun.position.multiplyScalar(SUN_DISTANCE).add(sun.target.position);
    sun.intensity = SUN_PEAK * (byMoon ? 0.3 * moonlight : day) * cloud;
    if (byMoon) sun.color.copy(MOONLIGHT);
    else sun.color.copy(SUN_STOPS.day).lerp(SUN_STOPS.dusk, 1 - THREE.MathUtils.smoothstep(heaven.sun.alt, 1, 20));
    hemi.intensity += HEMI_PEAK * 0.2 * moonlight * cloud;

    /* The dome's own model of the air stops when the sun does: by two degrees
       below the horizon it has the whole sky black, where in life it is
       another hour before the last of the light has gone out of the west. So
       below the horizon it is told the sun is going down a quarter as fast,
       which draws the afterglow out to the length a real one has, and
       farmEvening puts in the rest. */
    const setting = heaven.sun.alt > 0 ? heaven.sun.alt : heaven.sun.alt * 0.25;
    aloft({ az: heaven.sun.az, alt: setting }, domeSun);
    sky.material.uniforms.sunPosition.value.copy(domeSun);
    skyUniforms.farmBlueHour.value = THREE.MathUtils.smoothstep(-heaven.sun.alt, -7, 4)
      * (1 - THREE.MathUtils.smoothstep(-heaven.sun.alt, 7, 16));
    skyUniforms.farmMoonlit.value = moonlight;
    skyUniforms.farmNight.value = THREE.MathUtils.smoothstep(-heaven.sun.alt, 3, 13);
    skyUniforms.farmSunset.value.set(
      THREE.MathUtils.smoothstep(-heaven.sun.alt, -11, 0.5) * (1 - THREE.MathUtils.smoothstep(-heaven.sun.alt, 1, 11)),
      THREE.MathUtils.smoothstep(heaven.sun.alt, -5, 5),
    );

    if (daylight) {
      aloft(heaven.sun, toSun);
      const lit = daylight.update({
        alt: heaven.sun.alt, toward: toSun, cloud, moonlight, dark: skyUniforms.farmNight.value,
        snow: bridge.currentSeason() === 'winter', mirror: !inside, grey: sky2.grey, rain: sky2.rain, mist: sky2.mist,
      });
      sky.material.uniforms.sunPosition.value.copy(toSun);
      toCloud.copy(toSun);
      aloft({ az: lamp.az, alt: Math.max(3, lamp.alt) }, toSun);
      // By day the sum says what the sun is; by night there is the moon.
      if (!byMoon) {
        sun.intensity = Math.max(lit.sun.x, lit.sun.y, lit.sun.z);
        if (sun.intensity > 0) sun.color.setRGB(lit.sun.x, lit.sun.y, lit.sun.z).multiplyScalar(1 / sun.intensity);
      }
      hemi.intensity = 0;
      scene.fog.color.copy(lit.rim);
      scene.background.copy(lit.rim);
    }

    heavens.update({
      sky: heaven,
      lat: heaven.lat,
      east: town ? KHONI_EAST : FARM_EAST,
      north: town ? KHONI_NORTH : FARM_NORTHWARD,
      sunDir: skySunDir,
      moonDir: skyMoonDir,
      moonlight,
      dark: nightFactor,
      now,
      pixel: renderer.getPixelRatio(),
    });

    /* The dome's own clouds, on the same signals everything else in this
       function already runs on — nothing new had to be invented to tell the
       sky about the weather or the hour.

       The drift is the game's clock's, in seconds: a cloud's width in a minute
       and a half, which reads as a weather system moving through rather than a
       texture scrolling. That it runs on the game's clock at all is the point
       — `now` used to drive it, so the same farm on the same morning drew a
       different sky depending on how long the tab had been open. On this,
       reload at the same hour of the same day and you get the same sky back.

       Cover is the hurricane forecast that already dims the sun above, and
       the floor under it is fair weather: the shader reads this as how low a
       bar a patch of noise has to clear to be cloud, and a sky with none in
       it at all reads as a missing texture rather than as a clear day. */
    skyUniforms.farmCloudTime.value = drift;
    skyUniforms.farmCloudCover.value = 0.45 + (1 - cloud) * 1.1;
    if (daylight && !inside) daylight.clouds.update({ time: drift, sun: toCloud, cover: sky2.cover, rain: Math.max(sky2.rain, sky2.grey * 0.6) });
    /* Clouds are high enough to go on catching the sun when nobody on the
       ground can, and redder for it, so they are lit until it is eight
       degrees down.

       No floor under it, deliberately: this is how much *sun* is on the
       clouds, and at midnight the honest answer is none. What keeps them
       visible then is the moonlight at the other end of the mix the shader
       does with this, which is the one place that decision belongs. An
       earlier version floored this as well and so had two moonlights, which
       is a thing that cannot be tuned — lowering either one leaves the other
       holding the brightness up. */
    skyUniforms.farmCloudLight.value = THREE.MathUtils.smoothstep(heaven.sun.alt, -8, 7);
    skyUniforms.farmCloudSun.value.copy(SUN_STOPS.day)
      .lerp(SUN_STOPS.dusk, 1 - THREE.MathUtils.smoothstep(heaven.sun.alt, 1, 20))
      .lerp(SUN_STOPS.last, 1 - THREE.MathUtils.smoothstep(heaven.sun.alt, -5, 3));
  }

  /* Which way is east and which is north, in each. The farm is laid out
     square to the compass; Khoni's map is drawn with north to the right. */
  const FARM_EAST = new THREE.Vector3(1, 0, 0);
  const FARM_NORTHWARD = new THREE.Vector3(0, 0, -1);
  const KHONI_NORTH = new THREE.Vector3(MAP.north.x, 0, MAP.north.z).normalize();
  const KHONI_EAST = new THREE.Vector3(-KHONI_NORTH.z, 0, KHONI_NORTH.x);
  /** A compass bearing and a height, both in degrees, as a direction where she is. */
  function aloft({ az, alt }, out) {
    const [a, h] = [az * THREE.MathUtils.DEG2RAD, alt * THREE.MathUtils.DEG2RAD];
    const [east, north] = town ? [KHONI_EAST, KHONI_NORTH] : [FARM_EAST, FARM_NORTHWARD];
    out.copy(east).multiplyScalar(Math.sin(a) * Math.cos(h)).addScaledVector(north, Math.cos(a) * Math.cos(h));
    out.y = Math.sin(h);
    return out;
  }

  /* How much of the noon sun's light is left with the sun this high. It comes
     through more and more air on its way down: half of it is gone by six
     degrees, and there is none once it has set. */
  const SUNLIGHT = [[-1, 0], [0, 0.07], [3, 0.3], [8, 0.62], [15, 0.88], [25, 1]];
  const toSun = new THREE.Vector3(0, 1, 0); // or to the moon, if that is what is up
  const toCloud = new THREE.Vector3(0, 1, 0); // never the moon
  /** Points the shadows at what is to be drawn, and gives back what to do when
      it has been. */
  function aimDaylight(from = null) {
    if (inside) return () => {};
    const who = from ? from.position : inCar ? carAt : at;
    const yaw = from ? new THREE.Euler().setFromQuaternion(from.quaternion, 'YXZ').y : cameraYaw();
    const movers = town ? [...town.people.meshes, ...town.traffic.meshes, ...town.strays.meshes, farmer, carObject] : [...citizens?.people.meshes ?? [], farmer, carObject];
    return daylight.aim(activeScene, toSun, who.x, who.z, yaw, movers);
  }

  function sunlight(alt) {
    if (alt <= SUNLIGHT[0][0]) return 0;
    for (let i = 1; i < SUNLIGHT.length; i += 1) {
      const [a, l] = SUNLIGHT[i];
      const [b, was] = SUNLIGHT[i - 1];
      if (alt <= a) return was + ((alt - b) / (a - b)) * (l - was);
    }
    return 1;
  }

  /* -------------------------------------------------------------- */
  /* The beds                                                          */
  /* -------------------------------------------------------------- */

  /* Each of these is drawn once for as many plots as there are to show it on:
     soil and boards for what is hers, and rough ground for what is not dug yet.
     What is hers is always the first so many, so a plot's number is its place
     in the first two. */
  const bedMesh = (mesh, most) => {
    const m = new THREE.InstancedMesh(mesh.geometry, mesh.material, most);
    m.name = mesh.name;
    m.boundingSphere = overTheField();
    m.count = 0;
    yard.add(casts(m));
    return m;
  };
  const ground = plotGround(yardPaint);
  const soilMesh = bedMesh(ground.soil, PLOT_COUNT);
  const turfMesh = bedMesh(ground.turf, PLOT_COUNT);
  const boards = bedBoards(yardPaint);
  const sideMesh = bedMesh(boards.sides, PLOT_COUNT);
  const endMesh = bedMesh(boards.end, GRID * 2);
  // And over them in winter, or nothing would come up at all.
  const cover = bedCover(yardPaint);
  const hoopMesh = bedMesh(cover.hoops, PLOT_COUNT);
  const filmMesh = bedMesh(cover.film, PLOT_COUNT);
  filmMesh.castShadow = false;

  let laidOut = -1;
  function layBeds(unlocked) {
    if (unlocked === laidOut) return;
    laidOut = unlocked;
    const put = (mesh, k, x, y, z) => mesh.setMatrixAt(k, tmpMatrix.makeTranslation(x, y, z));
    let rough = 0;
    let ends = 0;
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const { x, z } = tileWorldPos(i);
      if (i >= unlocked) { put(turfMesh, rough, x, 0.02, z); rough += 1; continue; }
      for (const mesh of [soilMesh, sideMesh, hoopMesh, filmMesh]) put(mesh, i, x, mesh === hoopMesh || mesh === filmMesh ? BED_HIGH : 0, z);
      if (i % GRID === 0) { put(endMesh, ends, x - STEP_X / 2, 0, z); ends += 1; }
      if (i % GRID === GRID - 1 || i === unlocked - 1) { put(endMesh, ends, x + STEP_X / 2, 0, z); ends += 1; }
    }
    turfMesh.count = rough;
    endMesh.count = ends;
    for (const mesh of [soilMesh, sideMesh, hoopMesh, filmMesh]) mesh.count = unlocked;
    for (const mesh of [soilMesh, sideMesh, hoopMesh, filmMesh, turfMesh, endMesh]) mesh.instanceMatrix.needsUpdate = true;
  }
  /** Is there a bed there to step up on to? */
  function onBed(x, z) {
    if (Math.abs(x) > BEDS.x || Math.abs(z) > BEDS.z) return false;
    const row = Math.min(GRID - 1, Math.max(0, Math.round(z / STEP_Z + (GRID - 1) / 2)));
    const col = Math.min(GRID - 1, Math.floor((x + BEDS.x) / STEP_X));
    return Math.abs(z - (row - (GRID - 1) / 2) * STEP_Z) < PLOT_WIDE / 2 + 0.05 && row * GRID + col < laidOut;
  }

  const ROUGH_GROUND = new THREE.Color(0x6d8a43);
  const NEXT_GROUND = new THREE.Color(0x9a7d4a);
  const SOIL_TILE = new THREE.Color(0x5a3d22);
  const TARGETED_TILE = new THREE.Color(0xb59a5c); // a plot the farmer is on her way to

  /* Where the keyboard is looking: a caret hanging over that tile.

     Two things were tried before this one, and both failed for reasons worth
     keeping. A tint on the soil is invisible — at this distance tinted soil
     against soil disappears into the lighting. A bright patch laid flat over
     the tile is invisible for a better reason: this camera sits about twenty
     degrees above the ground, so a one-unit square lying on it foreshortens
     to a bar around eighty pixels wide and eight tall. Drawn in hot magenta
     at full opacity to find out whether it was being drawn at all, it was
     still only a sliver. The same geometry that cost step 4 its horizon
     costs any flat marker its legibility.

     So the marker stands up instead of lying down. A caret above the tile
     keeps its height whatever the camera's pitch, reads at once as "this
     one", and sits clear of whatever is growing rather than over it.
     MeshBasicMaterial, so it takes no light: a focus indicator that dims at
     dusk with everything else stops doing its job for half of every day. */
  const SELECTION_TOP = 2.1; // clears ripe corn, the tallest crop
  const selectionInk = new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false });
  const selection = new THREE.Group();
  {
    /* A head and a stem, not just a head: hung on its own at a height that
       clears the corn, the caret floats up by the treeline and stops
       obviously belonging to any one tile. The stem is what says which. */
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 4).rotateY(Math.PI / 4), selectionInk);
    head.rotation.x = Math.PI; // tipped over, so it points down at its tile
    head.position.y = SELECTION_TOP;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.035, SELECTION_TOP - 0.3, 0.035), selectionInk);
    stem.position.y = (SELECTION_TOP - 0.3) / 2 + 0.12;
    selection.add(head, stem);
  }
  selection.visible = false;
  yard.add(selection);

  /* -------------------------------------------------------------- */
  /* Crops                                                             */
  /* -------------------------------------------------------------- */

  /* A partial tint, not a full swap: a wilting crop is still that crop, and
     lerping partway toward this lets it keep reading as one while the colour
     still visibly sours. */
  const WILT_TINT = new THREE.Color(0xb0742a);

  const tmpColor = new THREE.Color();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpMatrix = new THREE.Matrix4();

  /* Every crop starts as the same two sprouts regardless of what it will become
     — the same beat the 2D grid's 🌱/🌿 swap keeps. From there on it is itself,
     first green and then ripe, and what has gone off no longer needs to say
     which crop it was. See crops.js, which draws them all: a plot's length of
     each, sown in rows along the bed. */
  const cropPaint = windify(rich?.plants
    ? sprigPaint({ name: 'crops', map: buildSprigs(rich.plants), vertexColors: true })
    : new THREE.MeshLambertMaterial({ name: 'crops', vertexColors: true, side: THREE.DoubleSide }));
  cropPaint.toneMapped = false;
  const cropMeshes = {}; // stage -> InstancedMesh, room in it for every plot at once
  for (const [id, geometry] of Object.entries(buildCrops({ sprigs: Boolean(rich?.plants) }))) {
    const mesh = new THREE.InstancedMesh(geometry, cropPaint, PLOT_COUNT);
    mesh.name = id;
    mesh.boundingSphere = overTheField();
    mesh.count = 0;
    yard.add(casts(mesh));
    cropMeshes[id] = mesh;
  }
  const CROP_STAGES = Object.keys(cropMeshes);

  /* Where to look for them: anywhere on the beds. Left to itself three.js
     works this out once, from whatever is there at the first picture, which
     is usually nothing, in the middle: and a pumpkin she was standing over was
     not drawn if the middle of the beds was out of the picture. */
  function overTheField() {
    return new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), Math.hypot(BEDS.x, BEDS.z) + 1);
  }

  /* How many plots are showing each crop-stage model this frame, which is
     what its InstancedMesh.count is set to at the end of syncPlots.
     Step 14 measured why this exists: hiding an instance by scaling it to
     nothing leaves it in the draw, so all eight stage models were submitting
     all sixteen instances every frame whether or not a single seed was in
     the ground — 1,924 triangles a set at sixteen apiece, 30,784 triangles
     and nineteen draw calls, on a farm with nothing planted. Planting the
     whole field cost exactly nothing on top of that, which is what gave the
     game away: a cost that does not move when the thing it is drawing
     changes is a cost being paid for nothing.

     They are packed: the first plot to show a model is its instance 0, and
     so on. For a while each kept its plot's own number and the count was the
     highest number reached, so three ripe pumpkins on the last row were drawn
     as sixteen, thirteen of them nothing, and while a mixed field was going
     from one stage to the next it paid for most of the field several times
     over: 100,508 triangles for about three seconds, on a ceiling of
     100,000. */
  const cropDrawTop = {};

  /** Shows that stage of that crop on plot i, tinted by colorHex (0xffffff for
      "exactly as drawn") — always passed, never left to the caller's judgement,
      because InstancedMesh lazily allocates its per-instance colour buffer on
      the first setColorAt call and leaves every other instance in it at black
      until it too is told otherwise. Half of them stand the other way about, so
      that two plots of the same thing are not the same picture twice. */
  function showCrop(id, i, x, z, high, colorHex) {
    const mesh = cropMeshes[id];
    const slot = cropDrawTop[id];
    cropDrawTop[id] += 1;
    tmpMatrix.compose(
      tmpPos.set(x, BED_HIGH, z),
      tmpQuat.setFromAxisAngle(Y_UP, (i * 7) % 5 < 2 ? Math.PI : 0),
      tmpScale.set(1, high, 1),
    );
    mesh.setMatrixAt(slot, tmpMatrix);
    mesh.setColorAt(slot, tmpColor.set(colorHex));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  /** Which stage of which crop, if any, is drawn on plot i — the honest question
      a test can ask instead of trusting that syncPlots put it there. Reads the
      matrices straight back off the meshes, as far as they are drawn, rather
      than re-deriving the answer from game state, so it can catch this code
      lying about itself, not just echo it. */
  function activeCropStage(i) {
    const m = new THREE.Matrix4();
    const spot = tileWorldPos(i);
    for (const id of CROP_STAGES) {
      const mesh = cropMeshes[id];
      for (let slot = 0; slot < mesh.count; slot += 1) {
        mesh.getMatrixAt(slot, m);
        if (m.getMaxScaleOnAxis() > 0.001 && Math.hypot(m.elements[12] - spot.x, m.elements[14] - spot.z) < 0.01) return id;
      }
    }
    return null;
  }

  /* The jobs the farmer has been given but not yet done, oldest first, and
     the one she is on now. Declared up here only so a tile or a pen slot can
     show that it has been spoken for; everything that fills and drains them
     is in "The farmer, and the walk to work" below. A job is one of:
       { type: 'plot', plot, kind }
       { type: 'animal', kind, id, action, extra }
     kind means two different things across those — a plot's harvest/plant/
     clear/unlock versus an animal's stateKey — because both are just
     whatever plotIntent or the tap handler already decided the job was. */
  const jobQueue = [];
  let activeJob = null;
  /* All there is of one kind of work, begun with the button held down: the picking,
     the sowing, the feeding. What there is of it is asked each time she has done
     one, so what ripens meanwhile is in it, and it ends with the seed or the money. */
  let round = null;
  function dropWork() {
    jobQueue.length = 0;
    activeJob = null;
    if (round) { round = null; bridge.roundOver?.(); }
  }

  function isPlotSpokenFor(idx) {
    const matches = (job) => job.type === 'plot' && job.plot === idx;
    if (activeJob && matches(activeJob)) return true;
    return jobQueue.some(matches);
  }

  function isAnimalSpokenFor(kind, id) {
    const matches = (job) => job.type === 'animal' && job.kind === kind && job.id === id;
    if (activeJob && matches(activeJob)) return true;
    return jobQueue.some(matches);
  }

  function syncPlots(now) {
    const state = bridge.getState();
    const plots = state.plots;
    const unlocked = state.unlockedPlots;
    // Null unless the keyboard is actually in the grid — see selectedPlot in
    // script.js for why the highlight lives out here rather than in the DOM.
    const selected = bridge.selectedPlot();
    const meant = bridge.meant?.() ?? null; // with the button held down, all it would be for

    // Rebuilt from nothing each frame; showCrop raises each one as it places an
    // instance. See cropDrawTop, and where it is applied at the end of this.
    for (const id of CROP_STAGES) cropDrawTop[id] = 0;
    layBeds(unlocked);

    for (let i = 0; i < PLOT_COUNT; i++) {
      const { x, z } = tileWorldPos(i);
      const locked = i >= unlocked;

      tmpColor.copy(locked ? (i === unlocked ? NEXT_GROUND : ROUGH_GROUND) : SOIL_TILE);
      /* A tap no longer does anything on the spot, so the tile it landed on
         has to say that it was heard — otherwise the half-second before the
         farmer arrives reads as a dropped tap. */
      if (isPlotSpokenFor(i) || meant?.has(i)) tmpColor.lerp(TARGETED_TILE, 0.55);
      if (locked) turfMesh.setColorAt(i - unlocked, tmpColor); else soilMesh.setColorAt(i, tmpColor);

      // What the crows are at is there until they have had it.
      const plot = plots[i].crop ? plots[i] : raiders?.standing(i) ?? plots[i];
      if (locked || !plot.crop) continue;
      if (plot.rotten) { showCrop('rotten', i, x, z, 1, 0xffffff); continue; }

      const progress = bridge.plotProgress(plot);
      const ripe = progress >= 1;
      const stage = bridge.plotGrowthStage(progress);
      if (!ripe && stage < 2) { showCrop(stage ? 'seedling' : 'sprout', i, x, z, 1, 0xffffff); continue; }

      // Ripe, it stirs a little, which is how one sees from the gate that it is;
      // left too long, it sinks.
      const wilting = ripe && bridge.isWilting(plot);
      tmpColor.set(0xffffff);
      if (wilting) tmpColor.lerp(WILT_TINT, 0.6);
      showCrop(`${plot.crop}-${ripe ? 'ripe' : 'young'}`, i, x, z, wilting ? 0.86 : ripe ? 1 + Math.sin(now * 0.0022 + i) * 0.025 : 1, tmpColor.getHex());
    }

    /* Moved rather than rebuilt, and hidden the moment the grid gives up
       focus — a highlight left behind on a tile nobody is looking at any
       more would be a worse lie than the one this step came to fix. */
    selection.visible = selected !== null;
    if (selected !== null) {
      const spot = tileWorldPos(selected);
      selection.position.set(spot.x, 0, spot.z); // the pin carries its own height
    }

    /* Draw each only as often as this frame actually used it — zero, and
       three.js skips the draw call outright rather than issuing one for
       instances that will all collapse to nothing. What is past the count is
       whatever was last there, and is not drawn. */
    for (const id of CROP_STAGES) cropMeshes[id].count = cropDrawTop[id];
    if (soilMesh.instanceColor) soilMesh.instanceColor.needsUpdate = true;
    if (turfMesh.instanceColor) turfMesh.instanceColor.needsUpdate = true;
    const winter = bridge.currentSeason() === 'winter';
    hoopMesh.visible = winter;
    filmMesh.visible = winter;
  }

  /* -------------------------------------------------------------- */
  /* The stalls — where the livestock stands                           */
  /* -------------------------------------------------------------- */

  /* The livestock is in a building, because that is a place and a fenced
     rectangle never was: walking in and seeing eighteen wheat stacked against
     the back wall is a different kind of knowing from reading "18" on a tab, and
     the animals had no equivalent.

     Each kind has its own floor and keeps to it (BAYS in plot.js): the cows and
     the hens each a part of the long house, the sheep the fold at the end of the
     farm, the dog the yard inside the gate, and the cat the shade under the
     grapes. The oldest animal comes first in each, so buying and selling
     shuffles them up rather than making the one you were looking at jump
     somewhere new. */
  const LONG_AT = inYard(PLAN.long);
  const GARAGE_AT = inYard(PLAN.garage);
  const LONG_IN = {
    minX: LONG_INSIDE.minX + LONG_AT.x, maxX: LONG_INSIDE.maxX + LONG_AT.x,
    minZ: LONG_INSIDE.minZ + LONG_AT.z, maxZ: LONG_INSIDE.maxZ + LONG_AT.z,
  };
  const insideLong = (x, z) => x > LONG_IN.minX && x < LONG_IN.maxX && z > LONG_IN.minZ && z < LONG_IN.maxZ;
  const inBay = (kind, x, z, by = 0) => { const b = BAYS[kind]; return x > b.minX - by && x < b.maxX + by && z > b.minZ - by && z < b.maxZ + by; };
  const midBay = (kind) => ({ x: (BAYS[kind].minX + BAYS[kind].maxX) / 2, z: (BAYS[kind].minZ + BAYS[kind].maxZ) / 2 });

  /* Shown per kind; a bigger herd is no more to look at. Each visible animal of
     the old sort is its own model with its own AnimationMixer, not one shared
     instance draw the way the plots are — see the pool below — so this is also
     the software rasteriser's usual say in how much it has to keep up with. */
  const PEN_CAP = rendererIsSoftware() ? 3 : 6;
  const PEN_ROWS = ['cow', 'sheep', 'pig', 'dog', 'cat', 'chicken'];

  /* -------------------------------------------------------------- */
  /* The ground — flat under the yard, rolling into hills beyond it     */
  /* -------------------------------------------------------------- */

  /* Now that the field's and the pen's footprints both exist, here is
     where "flat" stops: a rectangle enclosing both fences plus enough
     margin that a post never sits in the transition band. Outside it the
     ground is free to rise — the tile grid, the pen floor and the farmer's
     walk all assume y=0, so nothing gameplay touches may tilt. */
  /* The farm is four rooms now, not one field and a pen, so the flat ground
     has to reach all of them: the crop field and the pasture where they
     already were, an orchard to the north and the dooryard she comes out
     into to the south. These bounds are the whole of the working farm — what
     stays level, what she may walk on, and what the hills start beyond. */
  /* These were 15.2 by 16.2 units, and that was the size of the mistake.
     A farm that small forced every building in it to be built as a model of
     a building: the farmhouse was capped at 2.3 units tall because anything
     honest would not fit between the field and the edge of the world, which
     left a 1.45-unit farmer standing two-thirds the height of her own front
     door. The ground had to grow before the scale could be fixed, so it did
     — roughly 25 by 25, about two and a half times the area — and the
     buildings, the orchard and the pen grew into it. See the scale table in
     docs/ART_BIBLE.md for what each thing is now measured against.

     Everything downstream is derived rather than restated: the flat region,
     the walk bounds, the foliage scatter box and the rain box are all
     computed from these four numbers, so this is the only place the farm's
     size is written down. */
  /* The farm has gone since, to number 7 in Khoni, and what it was built up on
     is a meadow with a pond, an orchard and the old stall by the road. The
     ground is the size it was: it is where the roads were laid from. */
  const FARM_LEFT = -11.9;
  const FARM_RIGHT = 13.4;
  const FARM_NORTH = -15.0; // orchard
  const FARM_SOUTH = 10.5;  // dooryard

  const FLAT_LEFT = FARM_LEFT;
  const FLAT_RIGHT = FARM_RIGHT;
  const FLAT_CENTER_X = (FLAT_LEFT + FLAT_RIGHT) / 2;
  const FLAT_HALF_X = (FLAT_RIGHT - FLAT_LEFT) / 2;
  const FLAT_CENTER_Z = (FARM_NORTH + FARM_SOUTH) / 2;
  const FLAT_HALF_Z = (FARM_SOUTH - FARM_NORTH) / 2;

  /* The middle of what the player is looking at, which the opening shot, the
     sun's shadow target and the rain box all want. It used to be the
     midpoint between the field's west fence and the pen's east one — the
     two places she had to be — and that expression died with the pen: the
     animals live at the far west end of the farm now, so the old formula
     would have framed the field and the stable and pushed the barn a long
     way out of shot.

     The farm's own centre is the honest replacement, and it is a better
     shot than the one it replaces rather than a concession. Three things
     had to be true for that: the frame is about 24 units wide at the
     target's distance in landscape (48 degrees, 15.2 units back, measured
     rather than assumed), the farm is 25.3 wide, and the chase camera takes
     over the moment she moves, so this is the composition the game opens on
     rather than one it has to hold all session. Opening on the whole farm —
     stable, field, barn, all three — is exactly what a game that just gave
     the player three buildings should open on.

     Declared here, with the four numbers it is derived from, rather than
     down in the camera section that is its main customer. */
  const VIEW_CX = FLAT_CENTER_X;

  const TRANSITION_WIDTH = 5; // how far beyond the flat rectangle the rise ramps in over
  const HILL_AMPLITUDE = 2.2;

  /* The ground Farm City stands on, levelled the way the farm's is.

     The city was built on the hills and never noticed. Every hand-placed
     prop is set down at y = 0 whatever the terrain does underneath it —
     dress() puts each one at (x, 0, z) — and out here the terrain rolls a
     good two units either way. A plan view of the ground heights showed the
     square's west side a unit above zero and its east side a unit and a half
     below, with the house at the east edge of the square standing over a
     hollow. Four suburban houses can get away with that from the road. A
     high street of shopfronts cannot: a row of buildings on a slope shows
     every one of them either buried or floating, and the eye reads the
     line of their bases before it reads anything else about them.

     So the town has a plateau of its own, level at zero like the farm, and
     blended into the hills over the same TRANSITION_WIDTH. The edges are
     set by what has to stand on it:
       west   -14   the old city's westernmost house reaches -12.0
       east  42.8   the east end of High Street, and the City Hall Step 3
                    put there, which reaches x 42.3 — first set at 40, which
                    left the hall's east end and its square's east beds on
                    the hills until the test that asks found it
       south  -21   the old city's southern house reaches -21.9
       north  -46   past the world's edge, so the town does not sit in a bowl
                    with a rise behind it

     The southern edge is the one that was chosen rather than forced. The
     farm's own level ground stops at -15, and a town plateau that reached
     down to meet it would have joined the two into one plain — the farm on
     the outskirts of a town rather than a farm with a town nearby. At -21
     the two transition bands meet in the middle of a six-unit seam, and the
     seam is whatever the hill noise makes of it there. Measured: within a
     few tenths of level across the farm's width (+0.42 at x -10, -0.40 at
     x 20), falling away to -1.4 past the farm's east corner. It is a
     shallow hollow more than a ridge, which is enough to say the town is
     somewhere else without hiding it. */
  const TOWN_LEVEL = { minX: -14, maxX: 42.8, minZ: -46, maxZ: -21 };

  /* Every rectangle that is held level, as centre and half-extents. The
     farm comes from the four numbers above it; the town from TOWN_LEVEL. */
  /* And one small piece more, under the pharmacy. It is the only shop on
     the south side of High Street, and the one gap between the two roads
     that a block fits leaves the back of it 1.4 units beyond the town's
     south edge — over the seam, where the ground falls by up to a third of
     a unit, which is enough to see a building float. The patch is the
     pharmacy's own footprint and a little over, and no wider: the seam
     either side of it is untouched. */
  const PHARMACY_LEVEL = { minX: 16.3, maxX: 22.4, minZ: -21.5, maxZ: -19.2 };
  const rectArea = (r) => ({
    cx: (r.minX + r.maxX) / 2, cz: (r.minZ + r.maxZ) / 2,
    hx: (r.maxX - r.minX) / 2, hz: (r.maxZ - r.minZ) / 2,
  });
  /* And the civic square across High Street from the City Hall, which
     needs more depth than the town's south edge leaves: a fountain with
     benches round it is seven and a half units across, and the level ground
     there stops five units from the kerb. The seam to the farm is still two
     and a half units wide at its narrowest, past the square's south side. */
  const PLAZA_LEVEL = { minX: 29.8, maxX: 42.2, minZ: -21.5, maxZ: -17.6 };
  const LEVEL_AREAS = [
    { cx: FLAT_CENTER_X, cz: FLAT_CENTER_Z, hx: FLAT_HALF_X, hz: FLAT_HALF_Z },
    rectArea(TOWN_LEVEL),
    rectArea(PHARMACY_LEVEL),
    rectArea(PLAZA_LEVEL),
  ];
  const TERRAIN_HALF = 46; // comfortably past the fog below, so its own edge is never seen
  /* The last ground there is. Nothing that moves may go past it — not the
     car, and not her feet — because two units beyond this there is no mesh,
     and what the player sees is a vehicle hanging in an empty blue sky.

     Measured, not feared: driving due east off every road runs to x 172
     with nothing to stop it, and the walk circles at the market and the
     villa reach z 47.3 and x 49.3 respectively, both past the edge. The
     car's version of the rule is an invisible wall, which is a poor thing
     in open country and a much better thing than the void. */
  const WORLD_EDGE = TERRAIN_HALF - 2;
  /* Kept at roughly 1.25 units between vertices, which is what it was before
     the farm grew: raising TERRAIN_HALF alone would have stretched the same
     48 segments over half again the distance and flattened the hills into
     ramps. The cost is 72² × 2 triangles against 48² × 2 — about 5,800 more
     — which the draw-cost test's ceiling has room for (measured, see that
     test). */
  const TERRAIN_SEGMENTS = 72;

  /* A cheap value noise — hash the integer lattice, smooth-interpolate
     between corners — not Perlin, not gradient noise, just enough to break
     up a grid without a library. It only ever runs while building this
     mesh once at load, never per frame, so "cheap" matters more than
     "textbook". */
  function hash2(x, z) {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function valueNoise(x, z) {
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    const fx = THREE.MathUtils.smoothstep(x - x0, 0, 1);
    const fz = THREE.MathUtils.smoothstep(z - z0, 0, 1);
    const a = hash2(x0, z0);
    const b = hash2(x0 + 1, z0);
    const c = hash2(x0, z0 + 1);
    const d = hash2(x0 + 1, z0 + 1);
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(a, b, fx),
      THREE.MathUtils.lerp(c, d, fx),
      fz,
    );
  }
  // Two octaves — one broad, one finer on top — so the hills have some
  // texture to them rather than reading as one smooth blob each.
  function terrainNoise(x, z) {
    return valueNoise(x * 0.08, z * 0.08) * 0.7 + valueNoise(x * 0.19, z * 0.19) * 0.3;
  }

  /* The height of the terrain *mesh*, as opposed to the height of the
     function it was built from. They are not the same number anywhere the
     ground is not flat: the mesh only samples terrainHeight at its own grid
     vertices, 1.28 units apart, and renders flat triangles between them, so
     on any rise the drawn surface sits above the curve it approximates.

     The road found this out the hard way. Laid at terrainHeight plus a
     centimetre or three, it spent every slope submerged in the hill it was
     supposed to be lying on, and rendered as grass punching up through the
     tarmac in patches. Interpolating between the same four grid corners the
     mesh uses puts the ribbon on the surface that is actually drawn, and
     leaves the lift doing the one job a lift should do — keeping two
     coincident surfaces from fighting over the depth buffer.

     On the cell's own triangle, not bilinearly across its four corners.
     Bilinear was the first version and it was still wrong — by centimetres
     rather than by a tenth of a unit, but the road only clears the ground by
     six of them, so the black patches came back in smaller pieces. A
     quadrilateral with four corners at four different heights is not flat
     and the mesh does not pretend it is: buildTerrain splits every cell into
     (a, c, b) and (b, c, d), which puts the seam on the anti-diagonal. Which
     side of that seam a point falls on decides which plane it is standing
     on, and this asks. */
  function terrainGridHeight(x, z) {
    const step = (TERRAIN_HALF * 2) / TERRAIN_SEGMENTS;
    const gx = (x + TERRAIN_HALF) / step;
    const gz = (z + TERRAIN_HALF) / step;
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const at = (cx, cz) => hillHeight(-TERRAIN_HALF + cx * step, -TERRAIN_HALF + cz * step);
    const ha = at(ix, iz);
    const hb = at(ix + 1, iz);
    const hc = at(ix, iz + 1);
    if (fx + fz <= 1) return ha + (hb - ha) * fx + (hc - ha) * fz;
    const hd = at(ix + 1, iz + 1);
    return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
  }

  /* Past the edge of the map the hills go down, over so many more squares, to the
     level of the plain: see buildFields in land.js. */
  const HILL_RIM = 10;
  const RIM_WIDTH = HILL_RIM * ((TERRAIN_HALF * 2) / TERRAIN_SEGMENTS);
  function hillHeight(x, z) {
    const out = Math.max(Math.abs(x), Math.abs(z)) - TERRAIN_HALF;
    if (out <= 0) return terrainHeight(x, z);
    return out >= RIM_WIDTH - 1e-6 ? 0 : terrainHeight(x, z) * (1 - THREE.MathUtils.smoothstep(out, 0, RIM_WIDTH));
  }

  function terrainHeight(x, z) {
    /* Distance out from the nearest level area. Taking the nearest rather
       than blending the two is what keeps each plateau's edge exactly where
       its rectangle says it is; where two transition bands overlap, the
       lower of the two wins, which is the saddle between farm and town. */
    let distOut = Infinity;
    for (const a of LEVEL_AREAS) {
      const dx = Math.max(0, Math.abs(x - a.cx) - a.hx);
      const dz = Math.max(0, Math.abs(z - a.cz) - a.hz);
      distOut = Math.min(distOut, Math.hypot(dx, dz));
    }
    if (distOut <= 0) return 0;
    const t = THREE.MathUtils.smoothstep(distOut, 0, TRANSITION_WIDTH);
    const n = (terrainNoise(x, z) - 0.5) * 2; // recenter to roughly [-1, 1]
    return t * n * HILL_AMPLITUDE;
  }

  const GRASS_A = new THREE.Color(0x6fa04a);
  const GRASS_B = new THREE.Color(0x82ae57); // a second grass tone, mottled in below
  const TERRAIN_DIRT = new THREE.Color(0x8a7256);
  /* What a blade of the scattered ground cover is painted, as opposed to
     what the Nature Kit's file says it is. Deliberately a shade lighter and
     a touch yellower than GRASS_A, which is the relationship a real tuft
     has to the turf around it: it catches more sky, so it reads brighter,
     and it is the same plant, so it reads the same hue. Sampled against the
     terrain rather than chosen in the abstract — see scatterInstanced. */
  const GRASS_BLADE = 0x87b356;
  /* Registered before any model is *parsed*, so no placement can miss it —
     the tufts the scatter puts down, the bushes and reeds placed by hand,
     the flower stems and the pumpkin's own leaves all share the kit's one
     `grass` material, and all come out the same green.

     "Before" is a guarantee rather than a hope, and it is worth saying
     which one: a few models are requested further up this file, but a
     request is an XHR and conditionMaterials runs in its callback. This
     module body runs to completion before any callback does, so the
     override is always in place by the time the first file is parsed. */
  overrideKitColor('grass', GRASS_BLADE);
  /* And its trees, which are a teal that nothing is that grows: the greens the
     trees of Khoni are, so that it is one country they stand in. */
  overrideKitColor('leafsGreen', 0x6b9a44);
  overrideKitColor('leafsDark', 0x3f6b3a);
  overrideKitColor('woodBark', 0x7d5f45);
  overrideKitColor('woodBarkDark', 0x5f4735);

  /* Surface finish, registered here for the same reason and with the same
     "before anything is parsed" guarantee as the colour above.

     Dumping the pbrMetallicRoughness of every material in every .glb the
     game loads turned up the same number in all of them: roughness 1 where
     it is stated, and omitted — which glTF defines as 1 — on the seventeen
     textured files. Roughness 1 at metalness 0 is Lambertian. Nothing in the
     farm had a specular response to lose, which is why the yard looked like
     felt however well it was lit, and why nine steps of lighting work never
     shifted it.

     These are deliberately timid. 0.55 on painted metal is still a duller
     finish than real paint; the point is that a barrel and a bark trunk stop
     being the same material. Left at 1: dirt, which genuinely is.

     `_defaultMat` is the exporter's unnamed default and carries a handful of
     small props. It is in the list because the test that checks this one
     found it missing — which is the whole reason that test asks the question
     by enumerating the scene rather than by reading this list back. */
  overrideKitFinish('_defaultMat', 0.85);  // the exporter's unnamed default
  overrideKitFinish('colormap', 0.80);     // buildings, animals, vehicles
  overrideKitFinish('texture-a', 0.85);    // the farmer's cloth and skin
  overrideKitFinish('texture-e', 0.85);
  overrideKitFinish('grass', 0.86);
  overrideKitFinish('leafsGreen', 0.84);
  overrideKitFinish('leafsDark', 0.84);
  overrideKitFinish('leafsFall', 0.84);
  overrideKitFinish('corn', 0.82);
  overrideKitFinish('stone', 0.78);
  overrideKitFinish('wood', 0.70);         // sawn and planed
  overrideKitFinish('woodDark', 0.70);
  overrideKitFinish('woodBirch', 0.80);
  overrideKitFinish('woodBark', 0.94);     // bark is nearly as rough as dirt
  overrideKitFinish('woodBarkDark', 0.94);
  overrideKitFinish('woodInner', 0.88);
  overrideKitFinish('colorRed', 0.55);     // painted
  overrideKitFinish('colorYellow', 0.55);

  const terrainColorTmp = new THREE.Color();

  /* Step 13's three seasonal tints, blended into the same grass-and-dirt
     mix rather than replacing it — a field is still visibly a field under
     frost or fallen leaves, not a different material. */
  const SPRING_TINT = new THREE.Color(0x9fd66a); // a touch brighter, fresher green
  const AUTUMN_TINT = new THREE.Color(0xb97a3a); // dry grass and fallen leaves
  const SNOW_TINT = new THREE.Color(0xeef3f6);

  /* Even on the flat yard, a single flat green would still read as a green
     rectangle up close — the thing step 3 existed to stop being true. So
     every vertex, flat ground included, mixes in a little of a second grass
     tone from the same noise function at a different frequency; slopes
     further out mix toward bare dirt, standing in for the "blended
     textures" ask without needing a photographic tileable texture the
     low-poly kit assets were never going to match anyway.

     season, added in step 13, blends one more tint on top of that same
     base — never a replacement for it, so the ground under snow or fallen
     leaves still reads as the same field. rockAmount already answers "how
     bare is this ground", computed a line above, and both seasonal tints
     reuse it rather than asking the question twice: autumn leaves do not
     collect on scree, and neither does snow. Winter goes further and reuses
     slope directly too — flatter ground holds more of what falls on it,
     which is the same physical fact snow and scree already agree on. */
  function terrainVertexColor(target, x, z, normalY, season) {
    const mottle = valueNoise(x * 0.35 + 100, z * 0.35 + 100);
    target.copy(GRASS_A).lerp(GRASS_B, mottle * 0.5);
    const slope = THREE.MathUtils.clamp(1 - normalY, 0, 1);
    const rockAmount = THREE.MathUtils.smoothstep(slope, 0.18, 0.55);
    target.lerp(TERRAIN_DIRT, rockAmount);

    const bare = 1 - rockAmount;
    if (season === 'spring') {
      target.lerp(SPRING_TINT, 0.16 * bare);
    } else if (season === 'autumn') {
      target.lerp(AUTUMN_TINT, 0.35 * bare);
    } else if (season === 'winter') {
      const coverage = bare * (1 - slope * 0.6);
      target.lerp(SNOW_TINT, THREE.MathUtils.clamp(coverage, 0, 1) * 0.85);
    }
    // summer: the plain grass-and-dirt mix above, unchanged since step 3.
  }

  function buildTerrain() {
    const verts = TERRAIN_SEGMENTS + 1;
    const step = (TERRAIN_HALF * 2) / TERRAIN_SEGMENTS;
    const positions = new Float32Array(verts * verts * 3);

    let p = 0;
    for (let iz = 0; iz <= TERRAIN_SEGMENTS; iz++) {
      const z = -TERRAIN_HALF + iz * step;
      for (let ix = 0; ix <= TERRAIN_SEGMENTS; ix++) {
        const x = -TERRAIN_HALF + ix * step;
        positions[p++] = x;
        positions[p++] = terrainHeight(x, z);
        positions[p++] = z;
      }
    }

    const indices = [];
    for (let iz = 0; iz < TERRAIN_SEGMENTS; iz++) {
      for (let ix = 0; ix < TERRAIN_SEGMENTS; ix++) {
        const a = iz * verts + ix;
        const b = a + 1;
        const c = a + verts;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals(); // needed below, to know how steep each vertex is

    const normalAttr = geo.getAttribute('normal');
    const posAttr = geo.getAttribute('position');
    const colors = new Float32Array(verts * verts * 3);
    for (let i = 0; i < verts * verts; i++) {
      terrainVertexColor(terrainColorTmp, posAttr.getX(i), posAttr.getZ(i), normalAttr.getY(i));
      colors[i * 3] = terrainColorTmp.r;
      colors[i * 3 + 1] = terrainColorTmp.g;
      colors[i * 3 + 2] = terrainColorTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    return geo;
  }

  /* The ground's fine grain, added in the fragment shader rather than in
     the mesh.

     buildTerrain already mottles the vertex colours, and at 1.28 units
     between vertices that is the right tool for the broad patchiness of a
     field seen from across it — but it is the *only* variation there was,
     so anywhere closer than about eight metres the ground went smooth and
     read as painted card. Putting the detail in the mesh instead would
     mean a denser grid: at half a metre between vertices the terrain grows
     from 10,368 triangles to about 68,000, for information that only ever
     modulates colour.

     So: two octaves of the same value noise buildTerrain uses, evaluated
     per pixel against world position, modulating brightness by about a
     tenth either way. It costs a handful of ALU per ground pixel, no
     memory, and no triangles, and it is what stops the farm from having a
     linoleum floor. World position comes through a varying of its own
     rather than three.js's vWorldPosition, which only exists when
     something else — shadows, fog, an environment map — has already asked
     for it, and would therefore vanish on exactly the software path that
     cannot afford shadows. */
  const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  terrainMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 farmGroundPos;
${shader.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
      farmGroundPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`,
  )}`;
    shader.fragmentShader = `varying vec3 farmGroundPos;
      float farmGrainHash( vec2 p ) {
        return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453123 );
      }
      float farmGrainNoise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        float a = farmGrainHash( i );
        float b = farmGrainHash( i + vec2( 1.0, 0.0 ) );
        float c = farmGrainHash( i + vec2( 0.0, 1.0 ) );
        float d = farmGrainHash( i + vec2( 1.0, 1.0 ) );
        return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
      }
${shader.fragmentShader.replace(
    '#include <color_fragment>',
    `#include <color_fragment>
      {
        float grain = farmGrainNoise( farmGroundPos.xz * 2.6 ) * 0.62
                    + farmGrainNoise( farmGroundPos.xz * 9.0 ) * 0.38;
        diffuseColor.rgb *= 0.90 + grain * 0.20;

        /* A third octave, thirty times broader than the other two, and the
           only one of the three that touches hue.

           The two above are worth keeping and were never going to fix what
           they kept being blamed for: they scale all three channels by the
           same number, so a uniform green comes out a noisier uniform green.
           Every screenshot still showed the yard as one flat colour, because
           at arm's length a brightness grain is texture, and what a field
           reads by from across the farm is patches — where it has dried in
           the sun, where it has stayed lush in a hollow. Those are hue
           differences, and they are metres wide, not centimetres.

           So: one low-frequency field, with its two ends pulled in opposite
           directions — up toward straw, down toward a cooler deeper green —
           leaving the middle of the range as whatever colour the terrain was
           already painted. Both act on the vertex colours rather than
           replacing them, which is what keeps the worn paths reading as worn
           paths where a patch crosses one. */
        float broad = farmGrainNoise( farmGroundPos.xz * 0.10 + vec2( 11.0, 4.0 ) );
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.10, 1.04, 0.79 ),
          smoothstep( 0.52, 0.86, broad ) * 0.60 );
        diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.88, 0.99, 0.87 ),
          ( 1.0 - smoothstep( 0.14, 0.46, broad ) ) * 0.50 );
      }`,
  )}`;
  };

  paints.spread(terrainMaterial, 'grass');

  /* In squares, since the whole of it was drawn wherever the camera looked,
     18,500 triangles of it. */
  const terrainGeo = buildTerrain();
  for (const geo of inSquares(terrainGeo, 48)) {
    const square = new THREE.Mesh(geo, terrainMaterial);
    square.name = 'terrain';
    square.position.y = -0.08; // the same offset the flat ground used to sit at
    scene.add(catches(square));
  }
  /* And what is past the edge of it, which nobody gets to: the end of the hills,
     and the fields of the plain. */
  const fields = buildFields({
    half: TERRAIN_HALF, step: (TERRAIN_HALF * 2) / TERRAIN_SEGMENTS, rim: HILL_RIM, sight: rich?.sight ?? 64,
    heightAt: hillHeight, paint: terrainVertexColor,
  });
  fields.season(bridge.currentSeason());
  for (const geo of inSquares(fields.geo, 96)) {
    const square = new THREE.Mesh(geo, terrainMaterial);
    square.name = 'fields';
    square.position.y = -0.08;
    scene.add(catches(square));
  }

  /* Repaints the terrain's own vertex colours for a season, in place —
     buildTerrain's geometry, index and normals never change with the
     seasons, only what colour each vertex reads as, so this walks the same
     loop buildTerrain used to fill the color attribute the first time
     rather than rebuilding the mesh. syncSeason calls it once per season
     change, not per frame — the same "rebuild on change" idiom the plot
     tiles already use for buildPlotCell. */
  function applySeasonToTerrain(season) {
    fields.season(season);
    const geo = terrainGeo;
    const posAttr = geo.getAttribute('position');
    const normalAttr = geo.getAttribute('normal');
    const colorAttr = geo.getAttribute('color');
    for (let i = 0; i < posAttr.count; i += 1) {
      terrainVertexColor(terrainColorTmp, posAttr.getX(i), posAttr.getZ(i), normalAttr.getY(i), season);
      colorAttr.setXYZ(i, terrainColorTmp.r, terrainColorTmp.g, terrainColorTmp.b);
    }
    colorAttr.needsUpdate = true;
  }

  /* -------------------------------------------------------------- */
  /* The pond                                                          */
  /* -------------------------------------------------------------- */

  /* Water is the one surface in this scene that cannot be a flat colour and
     still read as itself. A green rectangle is a field; a blue rectangle is
     not a pond, it is a hole in the ground with paint in it. What makes water
     look wet is that it disagrees with itself across the frame: nearly a
     mirror where you see it edge-on, nearly its own colour where you look
     straight down into it, with the boundary between the two moving. That is
     Fresnel plus ripples, and it is what the shader below does.

     Not three's own Water.js/Water2.js, which were the obvious answer and are
     the wrong one here: they get their reflection from a second render of the
     whole scene through a mirrored camera every frame. This project has
     already dropped shadows twice, gated the whole post-processing chain
     behind rendererIsSoftware(), and thinned the foliage on the same signal,
     for exactly the reason a second scene render is unaffordable — and a
     ninety-centimetre pond seen at a glancing angle would spend that budget
     reflecting a sky it can get from scene.background for free.

     Not a photographic normal map either, for the same reason the terrain
     never got a tileable ground texture (see buildTerrain above): it would
     fight the flat-shaded kit models standing around it, and it is another
     file to vendor and cache. The ripples below are three crossing sine
     wavelets differentiated analytically — the normal is the exact slope of
     the height field, not a sampled approximation of one — which is a dozen
     lines of arithmetic per pixel and no bytes at all. */

  /* The dooryard, south-west of the field, near the camera.

     It was first dug in the quiet north-west corner between the farmhouse and
     the orchard, which is where a farm would actually put a pond and which
     cleared every neighbour on paper. The screenshot killed it: from this
     camera the farmhouse sits at almost exactly the same bearing as that
     corner and only half the distance, so it covered the water completely.
     A pond nobody can see is not worth shading.

     Here it is in the open foreground the default view had nothing in — and
     near the camera is where water most wants to be anyway, because the
     Fresnel term below is an angle, not a distance: across two metres of
     nearby water the view angle swings far enough to run the whole way from
     sky-mirror at the far lip to see-through at the near one, which is the
     entire effect. The same pond twelve metres off would have been one flat
     tone whatever the shader did.

     It grew with the farm, from 2.7 by 2.3 units to 4.3 by 3.9. At the old
     size it was two and a half metres across beside a house seven and a
     half metres wide, which is not a pond, it is a puddle — the last piece
     of the dooryard still carrying the doll's-house scale that everything
     else had just been rescaled out of. Neither the shader nor the bowl
     cares: both are built from POND's own four numbers. What had to move
     was the handful of dooryard props left standing where the water now is,
     and there is a test that none of them still are.

     The neighbours, re-measured at the new size: the path spine stops at
     x = -3.15 and the pond's widest point at -2.81; the branch out to the
     pasture gate ends at z = 3.95 against the pond's northern lip at 4.37;
     she spawns at z = 2.44, in front of it, not in it. It is well inside
     the flat farm, so terrainHeight is exactly 0 under all of it — which is
     why the bowl below is a mesh laid on top rather than a dent in the
     terrain: at 1.28 units between terrain vertices, a pond even this size
     would have had three of them to be carved out of. */
  const POND = { x: -0.65, z: 6.3, rx: 1.95, rz: 1.75 };
  /* Eighteen rings, up from fourteen. The shoreline work below reads the
     bank profile through these vertices, and the profile's interesting part
     is now the outer quarter — where the dish shelves up and the surface
     thins out. Four more rings is under four hundred triangles across both
     the water and the bank, which is nothing next to the foliage, and it is
     what keeps the fade a gradient rather than a staircase. */
  const POND_RINGS = 18;
  const POND_SEGMENTS = 48;

  /* An embanked pond — a ring of earth thrown up around a shallow pool —
     rather than a hole dug into the ground, and the reason is the terrain
     mesh rather than agriculture.

     The first version was the obvious one: a bowl sunk half a metre into the
     ground. It rendered as a faint scratch on the grass, because the terrain
     is a single unbroken sheet at y = -0.08 across the whole farm, and every
     part of the bowl below that line was simply behind it. Only the couple of
     centimetres of rim above the sheet ever showed.

     Cutting a hole in the terrain to see through is the other way, and it is
     not affordable here: at 1.25 units between terrain vertices this pond is
     two cells across, so the hole would be a ragged square nothing like the
     outline of the pond, and making it fit means an order of magnitude more
     terrain vertices — on a project that has already had to drop shadows,
     gate post-processing and thin its foliage to keep the software rasteriser
     in CI inside its budget.

     Building upward costs nothing and needs no terrain change at all, and it
     is the better read from a camera twenty degrees above the ground: a
     raised bank catches the light and casts its own shading, where a
     depression at this angle mostly shows you the grass on its far side.
     Farms do build them this way — a stock pond banked out of its own spoil —
     so it is not a compromise anyone has to be told about. */
  const FLOOR_Y = -0.075; // the deepest point, a hair above the terrain sheet
  /* The rim of the pool floor, where it hands over to the bank's inner face.
     The floor used to be flat at FLOOR_Y all the way out to here, and that
     flatness is what made the pond read as a disc of paint. With the bottom
     level and the face steep, 86% of the surface stood in water at full
     depth and the whole run from full depth to nothing happened across the
     outer 7% of the radius — about ten centimetres, a handful of pixels.
     There was no shallow end for the colour to pale through or for the
     surface to thin out over, so every one of them stopped dead on the same
     hard line.

     Shelving the floor up to here instead gives the outer quarter of the
     pond genuinely shallow water, which is where all of the shoreline work
     below actually happens. Ponds are dug this way regardless — a dish, not
     a tank — so this is the shape being made right rather than bent for the
     shader. It sits below WATER_Y by three centimetres, so the floor never
     breaks the surface. */
  const SHELF_Y = 0.055;
  const CREST_Y = 0.16;   // the top of the bank
  const SKIRT_Y = -0.072; // where the bank's outer slope meets the grass

  // Positions along the radius, 0 at the middle and 1 at the outer foot of
  // the bank: dished pool floor, then up the inner face, then down the skirt.
  const POOL_T = 0.7;
  const CREST_T = 0.86;
  /* Where the water meets the bank. Stating it as a position on the profile
     and reading the height off it, rather than picking a height and solving
     for the radius that matches, means the water's edge lands exactly on the
     bank's inner face by construction — no arithmetic to get wrong, and no
     gap opening up if the bank is ever retuned. */
  const WATER_T = 0.755;

  /* A perfect ellipse reads as a swimming pool. This is the same trick the
     terrain's noise plays, in one dimension and without the lattice: two low
     harmonics on the radius, so the outline bulges and pinches by about a
     tenth of its width. Deterministic and closed-form because the walk
     exclusion below has to agree with the geometry exactly — a seeded random
     edge would mean storing it. */
  function pondEdge(theta) {
    return 1 + 0.07 * Math.sin(theta * 3 + 0.7) + 0.035 * Math.sin(theta * 5 - 2.1);
  }

  function bankY(t) {
    // The dish: a flat deep middle out to 0.15, then shelving up to the foot
    // of the face. Every height below is measured off the end of the one
    // above it, so the three pieces meet without a step at any joint.
    if (t <= POOL_T) return FLOOR_Y + (SHELF_Y - FLOOR_Y) * THREE.MathUtils.smoothstep(t, 0.15, POOL_T);
    if (t <= CREST_T) {
      return SHELF_Y + (CREST_Y - SHELF_Y) * THREE.MathUtils.smoothstep(t, POOL_T, CREST_T);
    }
    return CREST_Y + (SKIRT_Y - CREST_Y) * THREE.MathUtils.smoothstep(t, CREST_T, 1);
  }
  const WATER_Y = bankY(WATER_T);

  /* One centre vertex and POND_RINGS rings of POND_SEGMENTS around it, out to
     tMax of the bank's outer foot. Both the bank and the water surface are
     this shape at different radii and heights, so it is built once and handed
     back with each vertex's own t — the caller needs that to colour mud
     against grass, or to fade the water from deep to shallow, without working
     out a second time where the vertex came from. */
  function radialDisc(tMax, yFn) {
    const position = [POND.x, yFn(0), POND.z];
    const ts = [0];
    const index = [];

    for (let ring = 1; ring <= POND_RINGS; ring += 1) {
      /* Rings bunched toward the outside rather than spread evenly. All the
         shape is in the outer third — the floor is flat, and everything that
         has a silhouette is the bank — so evenly spaced rings would spend
         most of themselves on the featureless middle and leave the crest to
         be described by three of them. The square root is just the cheapest
         curve that does it. */
      const t = Math.sqrt(ring / POND_RINGS) * tMax;
      for (let seg = 0; seg < POND_SEGMENTS; seg += 1) {
        const theta = (seg / POND_SEGMENTS) * Math.PI * 2;
        const r = t * pondEdge(theta);
        position.push(
          POND.x + Math.cos(theta) * r * POND.rx,
          yFn(t),
          POND.z + Math.sin(theta) * r * POND.rz,
        );
        ts.push(t);
      }
    }

    // Wound so the faces point up: with theta running from +x toward +z, that
    // means going the other way round each triangle than it reads.
    for (let seg = 0; seg < POND_SEGMENTS; seg += 1) {
      index.push(0, 1 + ((seg + 1) % POND_SEGMENTS), 1 + seg);
    }
    for (let ring = 1; ring < POND_RINGS; ring += 1) {
      const inner = 1 + (ring - 1) * POND_SEGMENTS;
      const outer = inner + POND_SEGMENTS;
      for (let seg = 0; seg < POND_SEGMENTS; seg += 1) {
        const next = (seg + 1) % POND_SEGMENTS;
        index.push(inner + seg, inner + next, outer + seg);
        index.push(inner + next, outer + next, outer + seg);
      }
    }

    return { position, ts, index };
  }

  const POND_MUD = new THREE.Color(0x7d6749);
  /* How far past the waterline the bank stays muddy, as a distance along the
     radial profile. Widened from the 0.09 it was first built with once the
     water above it learned to fade out at the edge: with an opaque disc
     sitting on top, all this band could ever be was a thin brown line drawn
     outside the water, and a thin line is what it looked like. Now the
     surface thins to nothing over the shallows, most of the damp ring is seen
     *through* water rather than beside it, and it has to be wide enough to
     still read as a bank once the water has taken the inner half of it. */
  const WET_MARGIN = 0.16;

  // The bank's own vertices' shore-distance, 0 at the waterline to 1 at the
  // outer edge — kept alongside the mesh so applySeasonToPondBank can redo
  // the wet/dry mud blend below without re-walking radialDisc for it.
  let pondBankTs = null;

  function buildPondBank() {
    const { position, ts, index } = radialDisc(1, bankY);
    pondBankTs = ts;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();

    /* Coloured by the terrain's own function at the outer edge, so where the
       bank's skirt meets the ground it is literally the same green as the
       grass it interrupts and the seam between the two meshes disappears
       without anything being matched by hand. The normalY passed is 1, i.e.
       "flat", rather than the bank's real slope: the terrain mixes dirt into
       steep ground, and the wet part of this mesh is being painted mud on
       purpose two lines later, so letting slope do it as well would darken the
       waterline twice over. The dry/wet crossover is put a little above the
       waterline because a pond's bank is muddy for a hand's width above the
       water, not exactly to it. */
    const colors = new Float32Array(ts.length * 3);
    for (let i = 0; i < ts.length; i += 1) {
      terrainVertexColor(terrainColorTmp, position[i * 3], position[i * 3 + 2], 1);
      const dry = THREE.MathUtils.smoothstep(ts[i], WATER_T, WATER_T + WET_MARGIN);
      terrainColorTmp.lerp(POND_MUD, (1 - dry) * 0.88);
      colors[i * 3] = terrainColorTmp.r;
      colors[i * 3 + 1] = terrainColorTmp.g;
      colors[i * 3 + 2] = terrainColorTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }

  /* The bank borrows the terrain's compile hook rather than declaring its own
     material outright. It is painted by terrainVertexColor and butted
     straight up against the terrain sheet, so without this it was the one
     patch of ground in the farm with no grain and no patchwork on it — a
     smooth ring sitting inside a field that has both, which the broad octave
     above would only have made more obvious. Two materials producing
     identical shader source share a compiled program, so this costs nothing
     beyond the material object. */
  const pondBankMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  pondBankMaterial.onBeforeCompile = terrainMaterial.onBeforeCompile;
  pondBankMaterial.customProgramCacheKey = terrainMaterial.customProgramCacheKey;
  const pondBank = new THREE.Mesh(buildPondBank(), pondBankMaterial);
  scene.add(catches(pondBank));

  // Same idea as applySeasonToTerrain, and the same reason it exists: the
  // geometry buildPondBank built is fine forever, only the paint changes.
  function applySeasonToPondBank(season) {
    const geo = pondBank.geometry;
    const posAttr = geo.getAttribute('position');
    const colorAttr = geo.getAttribute('color');
    for (let i = 0; i < pondBankTs.length; i += 1) {
      terrainVertexColor(terrainColorTmp, posAttr.getX(i), posAttr.getZ(i), 1, season);
      const dry = THREE.MathUtils.smoothstep(pondBankTs[i], WATER_T, WATER_T + WET_MARGIN);
      terrainColorTmp.lerp(POND_MUD, (1 - dry) * 0.88);
      colorAttr.setXYZ(i, terrainColorTmp.r, terrainColorTmp.g, terrainColorTmp.b);
    }
    colorAttr.needsUpdate = true;
  }

  function buildWaterSurface() {
    const { position, ts, index } = radialDisc(WATER_T, () => WATER_Y);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    /* 0 in the middle, 1 where it meets the bank. This used to be what the
       shader read as "how shallow", and the `depth` attribute below is what
       took that job off it; all it still does is trim the outermost sliver,
       where the water disc and the bank's inner face are the same surface
       and would otherwise fight over the depth buffer. */
    geo.setAttribute('shore', new THREE.Float32BufferAttribute(ts.map((t) => t / WATER_T), 1));
    /* How much water is actually standing over this vertex, as a fraction of
       the deepest part: the surface's height minus the bank profile's,
       evaluated at the same t the vertex was placed at.

       This is the number the first version of this shader was missing, and
       missing it is why the pond had a cut-out edge. `shore` is a radial
       position, and radial position is not depth. The bank's inner face
       climbs through the outer thirteenth of the disc, so the last stretch
       of water is a few centimetres deep while `shore` is still reporting a
       leisurely slide from 0.93 to 1 — nothing in that number says "you can
       see the bottom here". Keyed to depth instead, the surface thins out
       exactly where the ground comes up to meet it, which is what a
       shoreline is. */
    const deepest = WATER_Y - FLOOR_Y;
    geo.setAttribute('depth', new THREE.Float32BufferAttribute(
      ts.map((t) => THREE.MathUtils.clamp((WATER_Y - bankY(t)) / deepest, 0, 1)),
      1,
    ));
    geo.setIndex(index);
    /* The shader below never reads these — its normals are the ripples',
       computed per pixel. They are here so that anything that draws the scene
       with a material of its own finds the attribute it expects. */
    geo.computeVertexNormals();
    return geo;
  }

  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xfff3d6) },
    uSkyColor: { value: new THREE.Color(0x7ec8f0) },
    uDeep: { value: new THREE.Color(0x2a6273) },
    uShallow: { value: new THREE.Color(0x6fb0ad) },
    uNight: { value: 0 },
    uGlint: { value: 1 },
  };

  const WATER_VERT = /* glsl */`
    attribute float shore;
    attribute float depth;
    varying vec3 vWorld;
    varying float vShore;
    varying float vDepth;
    void main() {
      vShore = shore;
      vDepth = depth;
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `;

  const WATER_FRAG = /* glsl */`
    uniform float uTime;
    uniform float uNight;
    uniform float uGlint;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyColor;
    uniform vec3 uDeep;
    uniform vec3 uShallow;

    varying vec3 vWorld;
    varying float vShore;
    varying float vDepth;

    // Three wavelet directions that share no common angle, so the pattern
    // never lines up into visible stripes the way two crossing sets do — and
    // three amplitudes close enough together that no one of them dominates,
    // which is the other way stripes appear.
    const vec2 D1 = vec2(0.94, 0.34);
    const vec2 D2 = vec2(-0.37, 0.93);
    const vec2 D3 = vec2(0.62, -0.78);

    /* A fixed direction for the ripple shading below, deliberately not the
       sun's. Lighting the ripples by the real sun looked right at midday and
       fell apart at dusk: a sun near the horizon grazes the wave faces, so
       the shading term swung nearly its whole range between one ripple and
       the next and the pond came out in hard diagonal bars. The sun still
       drives the glint and the reflected sky colour, which is what actually
       reads as the time of day; the ripple texture itself just needs a light
       to have relief against. */
    const vec3 RIPPLE_LIGHT = vec3(0.4, 0.8199, -0.4099); // already unit length

    /* The height field is a sum of a_i * sin(k_i * (D_i . p) + w_i * t), and
       this is its gradient, term by term: d/dp of that sum is
       a_i * k_i * cos(...) * D_i. Differentiating on paper rather than
       sampling a normal map is why there is no texture to load, and why the
       ripples stay exactly as sharp however close the camera gets. */
    vec3 rippleNormal(vec2 p, float gust) {
      /* Three straight wave trains crossing still read as stripes at this
         screen size — the render showed the pond ruled in soft diagonal
         bars, because straight crests stay straight however many of them
         you add. Bending the plane they live on before sampling them is
         what curves the crests, and the two sines here are an octave apart
         from the waves themselves so the bend is a long lazy one rather
         than more ripple.

         The gradient below is the un-warped one. Differentiating through
         the warp properly costs a 2x2 Jacobian per pixel for a correction
         of at most a quarter of the slope, on a surface whose whole job is
         to shimmer — so this is deliberately the approximation, not an
         oversight. It is the warped field's shading, not the warped
         field's exact normal. */
      p += vec2( sin( p.y * 3.1 + uTime * 0.40 ), sin( p.x * 2.7 - uTime * 0.33 ) ) * 0.13;
      float c1 = 0.052 * cos(23.0 * dot(D1, p) + 2.2 * uTime);
      float c2 = 0.044 * cos(34.0 * dot(D2, p) - 3.1 * uTime);
      float c3 = 0.033 * cos(49.0 * dot(D3, p) + 4.4 * uTime);
      vec2 slope = ( c1 * D1 + c2 * D2 + c3 * D3 ) * gust;
      return normalize(vec3(-slope.x, 1.0, -slope.y));
    }

    void main() {
      /* Patches of breeze drifting across the pond, so some of it is ruffled
         and some of it is glass. A pond ruffled edge to edge by exactly the
         same amount is the other half of why the first version read as a
         painted disc: real water is never uniformly disturbed, and the eye
         reads the uniformity long before it reads the ripples. The slowest
         moving thing in this shader by an order of magnitude — it should
         look like weather, not like a pattern scrolling. */
      float gust = 0.55 + 0.75 * (
        0.5 + 0.5 * sin( vWorld.x * 1.15 + vWorld.z * 0.7 + uTime * 0.29 )
      );
      // Calm in the shallows, where there is no fetch for wind to work on.
      gust *= mix( 0.45, 1.0, smoothstep( 0.0, 0.45, vDepth ) );

      vec3 n = rippleNormal(vWorld.xz, gust);
      vec3 viewDir = normalize(cameraPosition - vWorld);

      /* Schlick's cheap Fresnel, without even the F0 term: at a glancing
         angle this goes to 1 and the surface becomes the sky, looked straight
         down into it goes to ~0 and the surface becomes the water. The whole
         reason the pond reads as a surface rather than a coloured hole is
         that this number is different at the near lip than the far one. */
      float fres = pow(1.0 - max(dot(viewDir, n), 0.0), 2.0);

      /* Coloured by how much water is between the eye and the mud, not by
         how far out the vertex is. Two things fall out of that for free: the
         gradient crowds into the last hand's width the way a real bank's
         does instead of spreading evenly across the whole disc, and the
         bulges and pinches in the pond's outline get a shallow margin that
         follows them, because the bank profile is what both are built from. */
      float shallowness = 1.0 - smoothstep( 0.02, 0.36, vDepth );
      vec3 body = mix(uDeep, uShallow, shallowness * shallowness);
      // The ripples shade the body as well as bending the reflection, so the
      // surface still has texture in the middle of the pond where the view is
      // steep and the Fresnel term is nearly nothing.
      body *= 0.90 + 0.20 * max(dot(n, RIPPLE_LIGHT), 0.0);
      /* Nothing else in this shader knows the sun has gone down. Every other
         material in the scene is lit, so it darkens on its own as the
         hemisphere light and the sun fade; a hand-written one keeps whatever
         colour it was given, and the first night render had the pond glowing
         like a lit pool in an otherwise black farm. The reflected sky needs
         no such help — it is already the night sky's own colour. */
      body *= mix(1.0, 0.27, uNight);
      /* The reflection is pulled a little back toward the water's own
         colour rather than being the raw sky. At midday the two are close
         enough that it makes no odds, but at dusk the sky is a saturated
         orange against a teal pond, and a full-strength reflection turned
         every wave crest into a hard bar — the pond came out looking brushed
         rather than wet. Real water does glitter like that; at this ripple
         scale and this screen size it just reads as stripes. */
      vec3 reflected = mix(uSkyColor, body, 0.3);
      vec3 col = mix(body, reflected, clamp(fres * 0.72, 0.0, 1.0));

      // A tight Blinn-Phong glint, as bright as what is lighting it: a pond
      // still sparkling on a moonless night is the giveaway that nothing is
      // lighting it, only painting it.
      vec3 halfDir = normalize(uSunDir + viewDir);
      /* A broad lobe, not a tight one. The obvious exponent for water is in
         the hundreds, and at that sharpness this pond never glints at all:
         these ripples tilt about nine degrees, and a highlight that narrow
         needs a face turned two and a half times further than that to catch
         the sun. Widening the lobe until the slopes the surface actually has
         can reach it is what puts the sheen back, and it varies ripple to
         ripple rather than sitting flat, which is the point of it. */
      float spec = pow(max(dot(n, halfDir), 0.0), 24.0) * uGlint;
      col += uSunColor * spec * 0.9;

      /* The shoreline, and the single change that stopped this looking like
         a disc of paint dropped on the grass. Opacity is depth: thin water
         lets the mud through and water a centimetre deep is not there at
         all, so the surface dissolves into the wet bank over the last few
         centimetres rather than ending on a cut line. The bank underneath is
         painted mud for a wider margin than the water covers, which is what
         the fade reveals — a damp ring, not a gap.

         vShore still trims the very outermost vertices: the water disc and
         the bank's inner face are the same surface at that radius, and two
         coincident surfaces at a glancing angle fight over the depth buffer.
         Fading the last two percent to nothing settles it without a
         polygonOffset. */
      float edge = smoothstep( 0.0, 0.30, vDepth ) * ( 1.0 - smoothstep( 0.98, 1.0, vShore ) );
      gl_FragColor = vec4(col, edge * mix(0.96, 0.74, shallowness));
    }
  `;

  const water = new THREE.Mesh(buildWaterSurface(), new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
    depthWrite: false, // the bank underneath is opaque and already drawn
  }));
  scene.add(water);

  const pondCentre = new THREE.Vector3(POND.x, WATER_Y, POND.z);
  const waterSunDir = new THREE.Vector3();

  /* Everything the shader cannot know for itself, refreshed per drawn frame.
     The sky colour and the sun are taken from the same scene objects syncSky
     just set rather than re-derived from the clock, so the pond reflects the
     sky that is actually behind it at dusk instead of a second guess at it. */
  function syncWater(now) {
    waterUniforms.uTime.value = now / 1000;
    waterUniforms.uNight.value = skyNight;
    waterUniforms.uGlint.value = sun.intensity / SUN_PEAK; // the moon's as much as the sun's
    waterUniforms.uSunColor.value.copy(sun.color);
    waterUniforms.uSkyColor.value.copy(scene.background);
    waterUniforms.uSunDir.value.copy(waterSunDir.copy(sun.position).sub(pondCentre).normalize());
  }

  /* Is this point over the pond? The margin is what pushes grass back from
     the water's edge; the walk exclusion further down asks for more of it, to
     keep her off the wet slope rather than merely out of the water. */
  function inPondFootprint(x, z, margin = 0) {
    const u = (x - POND.x) / POND.rx;
    const v = (z - POND.z) / POND.rz;
    const r = Math.hypot(u, v);
    return r <= pondEdge(Math.atan2(v, u)) + margin;
  }

  /* -------------------------------------------------------------- */
  /* Dressing the rooms                                                */
  /* -------------------------------------------------------------- */

  /* Placed by hand, one entry per object, because this is the step where the
     farm stops being a diagram and becomes somewhere — and a scatter function
     with a seed would give the even, sourceless spread that makes procedural
     set dressing read as procedural. The rules for where things went: the
     dooryard faces the path she comes out onto, the orchard thins toward the
     hills so the edge of the flat ground is never a visible line, and nothing
     stands where she has to walk between the field and the animals.

     What collides is marked `blocks` below and collected into SOLIDS; see
     keepOutOfSolids. Where that line falls used to be "ankle-high clutter
     does not, because it would be an invisible kerb everywhere she goes",
     which is a sound rule that had been applied by eye and drawn in the
     wrong place. Every prop was measured against the 1.6-unit farmer, and
     the list sorted by height says plainly where the line belongs:

       signpost        1.70   taller than she is
       barrel          0.75   hip
       chest           0.55   knee
       box             0.50   knee
       -------------------------------------------- things stop you above
       flower          0.29   ankle
       rock_largeA     0.26   a flat slab, 1.2 across — you step on it
       grass_large     0.25
       plant_bush      0.24
       stump_round     0.21
       flower_yellow   0.19
       rock_smallA     0.19
       log             0.17

     So a signpost a head taller than the farmer used to be something she
     walked through, and so did every barrel and crate in the dooryard. They
     stop her now. Everything at or under a third of a unit still does not,
     and that is the original rule kept rather than overturned — the two
     wide-but-flat cases, the large rock and the log, are called by height
     on purpose, because what decides whether a thing is clutter is whether
     you would step over it, not how much ground it covers. */
  /* Where the tall things go is a camera question before it is a farm one.
     The camera sits behind her, which for a farmer facing up the field means
     it is standing in the dooryard — so a farmhouse put there, the obvious
     place for it, spends most of the game between the camera and the
     player's own character. Measured that way once and moved: the buildings
     flank the field, west and east, where they are seen past her rather than
     through. What is left in the dooryard is all knee-high.

     Sizes are target heights, and they are the point of this pass. They used
     to be chosen by width instead — "a 1.3 x 0.83 model asked to stand 3
     units tall comes out 4.7 wide, which is how the first attempt put the
     barn through the pen" — and that constraint was real, but the thing it
     was really measuring was that the farm was too small, not that the
     buildings were too big. A 2.3-unit farmhouse beside a 1.45-unit farmer
     is a doll's house: she stands two-thirds the height of her own front
     door. With the ground enlarged the widths fit, so the heights are set
     from the buildings themselves — the farmhouse at 4.8 and the barn at
     5.6, 3.3 and 3.9 times her, which is what a person next to a house
     looks like. (The farmhouse is gone now, replaced in place by the stable
     at 4.4, which inherited the ratio along with the site.) Both are rotated a quarter turn, so their long axis runs north-
     south and the width the old note worried about is spent on the free
     dimension rather than the crowded one. */
  /* -------------------------------------------------------------- */
  /* The country road, and the market at the end of it                */
  /* -------------------------------------------------------------- */

  /* Until this the Market was a flat tab with no seat in the world, and the
     strip of tarmac by the stall was set dressing that led nowhere — the
     art bible said as much, twice. Now it goes somewhere.

     It is a line on a spline, and what lies along it — the tarmac, its
     worn edge, its paint and its verge — is laid by land.js.

     It is deliberately not flat. The road takes its height from
     terrainHeight, the same function the hills are built from, so it rolls
     over them — and the car below reads its own height from that same
     function rather than from what is laid, which is what keeps the two in
     agreement without the car having to raycast anything. */
  const ROAD_WIDTH = 4.4;
  const ROAD_LIFT = 0.06; // clear of the terrain sheet, under the grass blades

  /* The route, as the handful of points it bends through. West of the farm
     gate it is a straight run out of the yard; after that it wanders, which
     is the whole point — a road that arrives in two straight lines is a
     corridor, and the ask was a country road to drive. The last point is
     the market square. */
  const ROAD_WAYPOINTS = [
    [4.7, 8.4], [4.9, 14], [7.5, 19], [13, 22.5], [19, 25], [24, 29],
    [26, 34.5], [23, 39], [16.5, 41.5], [9, 41], [3.2, 37.8],
  ];

  /* Two more lanes, and they are branches rather than separate roads: each
     one starts on a waypoint the market road already passes through, so the
     three meet as T-junctions and the whole network is reachable from the
     pull-in by the stall. Starting them anywhere else would have drawn two
     ribbons that begin in a field.

     They go somewhere the game has always talked about and never shown. The
     country house and the villa are the two endings the whole farm saves
     towards, and until now they existed only as cards on the Market tab —
     you bought one sight unseen. Now each is a place at the end of a lane
     you can drive out to and look at.

     The cottage lane leaves the road just south of the farm and climbs
     north-west up the meadow, passing the farm's western edge; the villa's
     runs east off the long bend and out across the open ground. Both are
     deliberately longer than the run to market: these are the far ends of
     the map, and the drive out to one is meant to feel like going to see
     something rather than running an errand. */
  const HOUSE_WAYPOINTS = [
    [4.9, 14], [0.5, 13.6], [-6, 13.2], [-12, 11.4], [-15.6, 7], [-17.4, 1],
    [-19, -6], [-21.5, -13], [-23.8, -17.2], [-25.6, -20.4],
  ];
  const VILLA_WAYPOINTS = [
    [19, 25], [24, 22.5], [28.5, 19.5], [32.5, 15], [35, 10.5], [36.2, 5.6],
  ];
  /* And the longest of the four: the road to the city.

     It leaves the market road at the bend before the villa's turning, runs
     up the east side of the farm — outside the flat ground, so it never
     crosses anything the walk-to-work queue needs clear — and carries on
     north past the orchard into open country. The branch is 59 units on its
     own and it leaves the market road a third of the way along, so the
     drive into town is about 75 against the market's 64 — the longest in
     the game, which is the point: the city sells the things that make the
     farm better, and they should cost a journey as well as coins. */
  const CITY_WAYPOINTS = [
    [13, 22.5], [15.5, 17], [16.8, 10], [16.6, 2], [16, -7], [14.8, -15],
    [12.5, -21], [7, -24], [3, -27], [2, -30],
  ];

  const MARKET = { x: 3.2, z: 37.8 };
  /* The two viewing places. Radius is what counts as "you are here" — the
     same double duty MARKET_RADIUS does below: how close the car has to get
     for the visit to count, and how far she may wander once she is out. */
  /* The city square, where the tool shops are. Same double duty the market's
     radius does: how close the car has to get for the shops to open, and how
     far she may walk once she is out of it. Bigger than the market's ten
     because the place itself is bigger. */
  /* High Street — Farm City's main street, and the first thing that turns
     the four houses round a square into a town.

     It used to be a nine-unit cross street that crossed the square and
     stopped, which was the right size for a square and the wrong size for a
     town. It now carries straight on east across the levelled ground to
     where Step 3 puts the civic square, and the shops of Step 2 line it.

     The western half keeps the old cross street's exact line, and that is a
     constraint rather than nostalgia: the two stalls, the barrels and the
     chest in the square were placed against it, and a street moved a unit
     and a half north would have put its kerb against the stalls. East of
     the square it runs level at -28.4, which is the one line across the
     block that clears both the stalls to the north and the square's own
     dressing to the south by the 2.5 the lane test holds every road to. */
  /* It starts where the old street started, at x -2, and that is measured
     rather than kept for old times' sake: begun a unit further west it
     passed 1.99 from the house on that corner, against the 2.5 every lane
     is held to. */
  const HIGH_STREET_WAYPOINTS = [
    [-2.0, -30.2], [2, -29.4], [7, -28.6], [14, -28.4], [22, -28.4],
    [30, -28.4], [36.5, -28.6],
  ];

  /* A second road into town, and the reason the town has two ends.

     The city road arrives at the old square from the south-west, which is
     the town's back door now that High Street runs away from it. This one
     forks off the city road a third of the way up the farm's east side,
     dips through the shallow hollow between farm and town (0.57 below
     level at its lowest, measured) and climbs onto the plateau to meet High
     Street at its east end, where the town hall will stand. Two roads in
     make the town a place you can drive through rather than into and back
     out of, and they make the junction at the fork the one place on the
     map where a sign has a real choice to offer. */
  const TOWN_ROAD_WAYPOINTS = [
    [16, -7], [19.5, -11.5], [23.5, -16.5], [26.5, -21.5], [28, -26.4], [28.4, -28.4],
  ];

  /* The road to Khoni, and the only one that does not end anywhere on this
     map. It carries straight on where the market road swings south, and runs
     east off the edge of the world; what is over that edge is a town with a
     scene of its own — see the section on Khoni, below. The last point is as
     far as a car is let go, and driving up to it is what gets her there. */
  const KHONI_WAYPOINTS = [
    [24, 29], [28.5, 30.4], [33.5, 29.8], [38.5, 28.2], [44, 27.6],
  ];

  const CITY = { x: 2, z: -30 };
  const CITY_RADIUS = 13;
  const CITY_WALK_RADIUS = CITY_RADIUS - 0.5;

  const DREAM_SITES = {
    /* Not the same size, because the two places are not. The cottage is a
       house and a garden and nine units holds all of it; the villa is a
       forecourt, a fountain and a block thirteen and a half across, whose
       own middle sits 10.06 from where the lane puts you down. A radius of
       10 left the villa itself outside its own grounds — caught by the test
       that every prop must be *somewhere*, which is exactly the job that
       test was written for. */
    house: { x: -27.2, z: -22.4, radius: 9 },
    villa: { x: 36.8, z: 3.0, radius: 13 },
  };
  /* How close to the square counts as having arrived, and — the same number
     doing a second job — how far out the market's own props are allowed to
     stand before the "nothing has drifted into the hills" test calls them
     lost. One radius rather than two, because they are the same claim: this
     is where the market is. */
  const MARKET_RADIUS = 10;
  /* How far out she may walk, which is deliberately *inside* the radius the
     shop is tested at rather than equal to it.

     Equal was the first version and it put her exactly on the circle, since
     that is what a clamp to a radius does. The distance back then came out at
     10.000000000000002 — two ulp over — and `<= MARKET_RADIUS` is false for
     that, so walking to the edge of the square closed the shop while she was
     standing in it. Half a unit of slack is not a tolerance bolted onto a
     comparison; it is a fence set inside the boundary, so no float can land
     on the wrong side of it. */
  const MARKET_WALK_RADIUS = MARKET_RADIUS - 0.5;

  /* Sampled densely enough that the bends read as curves rather than as a
     polyline. Every sample is a rung of the ladder a ribbon is built from,
     so this is also what decides how closely a road hugs the hills. Held at
     a fixed count per route rather than per unit of length: the two lanes
     are longer than the market road but they are also straighter, so the
     same budget buys the same smoothness where it is actually needed. */
  const ROAD_STEPS = 320;

  function makeRoute(id, waypoints) {
    const curve = new THREE.CatmullRomCurve3(
      waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'catmullrom',
      0.5,
    );
    const samples = [];
    const p = new THREE.Vector3();
    const t = new THREE.Vector3();
    for (let i = 0; i <= ROAD_STEPS; i += 1) {
      const u = i / ROAD_STEPS;
      curve.getPointAt(u, p);
      curve.getTangentAt(u, t);
      samples.push({
        x: p.x,
        z: p.z,
        // Perpendicular, in the ground plane: the tangent turned a quarter
        // turn, which for (dx, dz) is (dz, -dx).
        nx: t.z,
        nz: -t.x,
      });
    }
    return { id, curve, samples };
  }

  const marketRoute = makeRoute('market', ROAD_WAYPOINTS);
  const ROUTES = [
    marketRoute,
    makeRoute('house', HOUSE_WAYPOINTS),
    makeRoute('villa', VILLA_WAYPOINTS),
    makeRoute('city', CITY_WAYPOINTS),
    makeRoute('high-street', HIGH_STREET_WAYPOINTS),
    makeRoute('town-road', TOWN_ROAD_WAYPOINTS),
    makeRoute('khoni', KHONI_WAYPOINTS),
  ];
  // Kept under their old names: everything that means *the road to market*
  // specifically — how far along the errand is, where the ribbon starts and
  // ends — still means that, and did not have to learn about the branches.
  const roadCurve = marketRoute.curve;
  const roadSamples = marketRoute.samples;

  /* How far along a route a point is, and how far off it — answered by
     walking the samples.

     A linear scan of 321 points is not clever and does not need to be: the
     scatter asks a few thousand times at load, and the drive asks once a
     frame. Anything smarter here would be a grid index to save a tenth of a
     millisecond nobody is waiting on. Three routes makes it three times
     that, which is still a tenth of a millisecond nobody is waiting on. */
  function nearestOnRoute(route, x, z) {
    let best = Infinity;
    let at = 0;
    for (let i = 0; i < route.samples.length; i += 1) {
      const s = route.samples[i];
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < best) { best = d; at = i; }
    }
    return { distance: Math.sqrt(best), along: at / ROAD_STEPS, route: route.id };
  }

  /* Progress along the road to market, which is what "how far along" means
     to the errand and to the tests that drive it. Deliberately not the
     nearest of the three: a car sitting on the junction would otherwise
     report an `along` belonging to whichever branch happened to be a
     centimetre closer, and the steering that reads it would swing onto the
     wrong lane. */
  function nearestOnRoad(x, z) {
    return nearestOnRoute(marketRoute, x, z);
  }

  /* The nearest tarmac of any kind, which is the question the surface asks:
     the grip under the wheels and the rule that nothing grows in a
     carriageway care that there is a road here, not which one. */
  function nearestOnAnyRoad(x, z) {
    let best = null;
    for (const route of ROUTES) {
      const hit = nearestOnRoute(route, x, z);
      if (!best || hit.distance < best.distance) best = hit;
    }
    return best;
  }

  const ROAD_CLEARANCE = ROAD_WIDTH / 2 + 1.6; // verge, plus room not to brush a wing mirror
  const offRoad = (x, z) => nearestOnAnyRoad(x, z).distance > ROAD_CLEARANCE;

  /* How wide the car is taken to be, in the one sense anything outside the
     driving code cares about: how much road it needs. Declared up here with
     the other clearances rather than down with the handling, because the
     foliage scatter has to know it — a trunk is a solid the car stops dead
     against, so where a tree may stand is decided against the width of the
     thing that would hit it. */
  const CAR_RADIUS = 1.1;

  /* The widest trunk the scatter can produce. Trunk radius is a fraction of
     the tree's drawn height — see TRUNK_FRACTION below, and the measurement
     behind it — and the tallest thing scattered is a 6.6-unit pine. */
  const TRUNK_MAX_R = 6.6 * 0.085;

  /* The closest a trunk may stand to the middle of a road and still leave
     the car a lane: half the carriageway, the car's own radius, the trunk's,
     and half a unit so that drifting wide on a bend is a wobble rather than
     the end of the drive.

     This number exists because the trees became solid. Before that the
     margins were a question of how the drive *looked* — a pine in the
     carriageway spoiled a screenshot. Now one of them ends the journey, so
     it is derived from the car rather than chosen by eye. ROAD_CLEARANCE
     above, which the hillside fringe used to be held to, works out at 3.8
     and leaves a trunk edge at 3.24 against a car edge at 3.3: six
     centimetres of overlap, and a drive that stops for no visible reason. */
  const TRUNK_ROAD_SETBACK = ROAD_WIDTH / 2 + CAR_RADIUS + TRUNK_MAX_R + 0.5;
  const trunkOffRoad = (x, z) => nearestOnAnyRoad(x, z).distance > TRUNK_ROAD_SETBACK;

  /* What the roads are drawn from: land.js does it, with the houses, in what the
     town's are made of. The ones from place to place have a line down the
     middle; the ones to somebody's gate do not. */
  const ZEBRAS = [20.4, 31.2]; // along High Street, which is painted there already
  const THROUGH = new Set(['market', 'khoni', 'city', 'high-street', 'town-road']);
  const paved = ROUTES.map((route) => ({
    id: route.id, samples: route.samples, length: route.curve.getLength(), half: ROAD_WIDTH / 2, through: THROUGH.has(route.id), open: route.id === 'khoni' ? 'end' : null,
    bare: route.id === 'high-street' ? ZEBRAS.map((x) => ({ x, z: -28.4 })) : [],
  }));
  /* The road to Khoni goes on past the edge of the map, to be seen and not driven on. */
  const [[kx0, kz0], [kx1, kz1]] = KHONI_WAYPOINTS.slice(-2);
  const onward = makeRoute('khoni-onward', [[kx1, kz1], [kx1 * 2 - kx0, kz1 * 2 - kz0], [72, 27.4], [104, 31.5], [TERRAIN_HALF + (rich?.sight ?? 64), 29]]);
  paved.push({ id: 'khoni', samples: onward.samples, length: onward.curve.getLength(), half: ROAD_WIDTH / 2, through: true, open: 'start' });
  /** From (x, z) to the middle of any road but this one, and half how wide that is. */
  const nextRoad = (road, x, z) => ({
    distance: ROUTES.reduce((least, route) => (route.id === road.id ? least : Math.min(least, nearestOnRoute(route, x, z).distance)), Infinity),
    half: ROAD_WIDTH / 2,
  });

  /* -------------------------------------------------------------- */
  /* Farm City's High Street                                           */
  /* -------------------------------------------------------------- */

  /* The five houses the shops are under: how wide each is, how high, how deep,
     and how far in front of the middle of it its wall stands. They were a
     kit's once, and measured; now they are drawn to these (country.js), and
     the shops' own rooms are made to fit inside them. Two storeys to four, and
     no more: a town, and not a city. */
  const HOUSE = {
    grocer: { w: 5.28, h: 7.74, d: 5.64, face: 2.7 },
    bakery: { w: 5.28, h: 7.74, d: 6.06, face: 2.664 },
    dining: { w: 9.84, h: 5.34, d: 6.06, face: 2.664 },
    hardware: { w: 7.44, h: 10.08, d: 7.8, face: 3.666 },
    pharmacy: { w: 5.04, h: 7.74, d: 5.4, face: 2.34 },
  };

  /* Where the street's two sides were measured to have room.

     North: every column from x -6 to 36 is clear of every road by the 2.7
     the lanes are held to once the shop walls stand at z -33.2 or further
     back. The west end is closed by the cottage on the square's north-west
     corner, whose box reaches x -1.7; the east end is left for the civic
     square Step 3 builds where High Street meets the town road. Packed from
     the west with a hand's breadth between blocks, four buildings fill it.

     South: the city road and the town road both come up through it, and
     the one stretch between them that a block fits is x 16.4 to 22.3, with
     its front on z -25. One shop. */
  const HIGH_STREET_FACE = -33.2;
  const HIGH_STREET_WEST = -1.0;
  const HIGH_STREET_GAP = 0.1;
  const HIGH_STREET_BLOCKS = (() => {
    let cursor = HIGH_STREET_WEST;
    const north = ['grocer', 'bakery', 'dining', 'hardware'].map((key) => {
      const { w, face } = HOUSE[key];
      const x = cursor + w / 2;
      cursor += w + HIGH_STREET_GAP;
      return { key, x, z: HIGH_STREET_FACE - face, ry: 0, w, faceZ: HIGH_STREET_FACE };
    });
    // The pharmacy faces north across the street, so its wall is its -z side.
    const { w, d, face } = HOUSE.pharmacy;
    const z = -25.0 + d / 2;
    return [...north, { key: 'pharmacy', x: 19.35, z, ry: Math.PI, w, faceZ: z - face }];
  })();
  const blockOf = (key) => HIGH_STREET_BLOCKS.find((b) => b.key === key);

  /* The shopfronts, for highstreet.js. Each sits on its block's wall, a
     little narrower than the block so the fascia's end brackets stay on its
     own brickwork. The wide two-storey block is two businesses — the café in
     its single-storey wing, the restaurant in the taller half — because the
     widest low building is the one shape on the street that reads as
     two shops side by side, and two cafés and a restaurant were what the
     street was asked for. The bakery's tea room is the second café.

     Colours are the heritage palette a real high street's conservation
     guidance would ask for — deep greens, navy, oxblood — so each shop is
     distinct from its neighbours and none of them is a brand. */
  const SHOPFRONTS = (() => {
    const north = (key, dx, width, rest) => ({
      ...rest, x: blockOf(key).x + dx, z: HIGH_STREET_FACE, yaw: 0, width,
    });
    const ph = blockOf('pharmacy');
    return [
      north('grocer', 0, 4.88, {
        id: 'grocer', name: 'Greengrocer', kind: 'grocer', door: 'right',
        colours: { paint: '#2f5d3a', trim: '#1f3d27', stripe: '#3d7a45', door: '#2f5d3a' },
        extras: [{ kind: 'produce', x: -1.2, out: 0.42 }],
      }),
      north('bakery', 0, 4.88, {
        id: 'bakery', name: 'Bakery', kind: 'bakery', door: 'left', terrace: 1,
        aboard: ['TEA ROOM', 'Fresh bread', 'Cream teas'],
        colours: { paint: '#2a3f6b', trim: '#1b2a49', stripe: '#34558f', door: '#2a3f6b' },
      }),
      north('dining', -2.6, 4.5, {
        id: 'cafe', name: 'Café', kind: 'cafe', door: 'centre', terrace: 2,
        aboard: ['CAFÉ', 'Coffee', 'Cake today'],
        colours: { paint: '#227a74', trim: '#165550', stripe: '#2f9c93', door: '#227a74', chair: '#1d4e4a' },
      }),
      north('dining', 2.45, 4.82, {
        id: 'restaurant', name: 'Restaurant', kind: 'restaurant', door: 'centre', terrace: 2,
        colours: { paint: '#6e2233', trim: '#4a1622', stripe: '#8f2d40', door: '#6e2233', ink: '#e8c76a' },
        extras: [{ kind: 'planters', bloom: '#e889b5' }],
      }),
      north('hardware', 0, 7.04, {
        id: 'hardware', name: 'Hardware & Feed', kind: 'hardware', door: 'centre',
        colours: { paint: '#9b2d20', trim: '#651d15', stripe: '#b23a2a', door: '#9b2d20' },
        extras: [{ kind: 'sacks', x: -2.0, out: 0.45 }],
      }),
      {
        id: 'pharmacy', name: 'Pharmacy', kind: 'pharmacy', door: 'left',
        x: ph.x, z: ph.faceZ, yaw: Math.PI, width: 4.64,
        colours: { paint: '#1f6f4a', trim: '#144a31', stripe: '#2a8c5c', door: '#1f6f4a' },
        extras: [{ kind: 'planters', bloom: '#efc23a' }],
      },
    ];
  })();


  /* -------------------------------------------------------------- */
  /* Farm City's City Hall, Police Station and civic square            */
  /* -------------------------------------------------------------- */

  /* Where the two public buildings and the square go, solved against the
     same constraints the shops were.

     The City Hall closes the east end of High Street, where the street
     ends and the town road arrives: the one plot left on the north side,
     x 29.7 to 42.3 between Hardware & Feed and the edge of the world. Its
     steps stop 2.8 from the middle of the road, its back a little under a
     unit inside the world's edge. Its front faces south, across the street,
     onto the civic square — paved, with the fountain, on the south side of
     the street's east end, where the town's level ground is extended to
     make the room.

     The Police Station takes the plot the cottage on the square's
     north-west corner had, facing the square, with a forecourt in front for
     its two cars. It is deliberately not at the civic end: a police station
     belongs where people come and go, and the square is where the town's
     two roads meet. */
  const CIVIC = {
    hall: { x: 36.0, z: -39.45, yaw: 0 },
    police: { x: -8.0, z: -40.6, yaw: 0 },
    plaza: {
      minX: 30.4, maxX: 41.6, minZ: -25.6, maxZ: -18.0,
      fountain: { x: 36.0, z: -21.8 },
      flagpole: { x: 31.4, z: -24.7 },
      beds: [[40.5, -24.7], [40.5, -18.9], [31.5, -18.9]],
    },
  };
  // The station's front wall, from its middle: half its depth.
  const POLICE_FRONT = 2.8;

  /* What grows out here, and her car. What has been built is after it. */
  const PROPS = [
    /* --- where the farm was ---
       A farmhouse stood to the west here once, then a stable; the beds were
       in the middle and the barn to the east. They are behind number 7 in
       Khoni now (see the yard, at the top). What was planted round them has
       been left, and so has the stall by the road. All of it knee-high, and
       clear of the pond: there is a test that nothing stands in the water. */
    { id: 'nature/plant_bush', x: -10.4, z: -3.9 },
    { id: 'nature/flower_redA', x: -9.2, z: -3.7 },
    { id: 'nature/plant_bush', x: -7.4, z: 6.3 },
    { id: 'nature/flower_yellowA', x: -6.3, z: 7.0 },
    { id: 'nature/plant_bush', x: -6.4, z: 8.8 },
    { id: 'nature/grass_large', x: -7.0, z: 8.1 },
    { id: 'nature/plant_bush', x: 7.5, z: 4.6 },
    { id: 'car/sedan', x: 4.2, z: 8.4, blocks: 'box' },
    { id: 'nature/plant_bush', x: -2.2, z: 4.5 },
    { id: 'nature/plant_bush', x: 1.95, z: 7.8 },
    { id: 'nature/flower_redA', x: -2.6, z: 4.1 },
    { id: 'nature/flower_yellowA', x: -2.8, z: 7.3 },
    // Reeds on the west bank.
    { id: 'nature/grass_large', x: -2.95, z: 5.4 },
    { id: 'nature/grass_large', x: -2.2, z: 8.3 },
    { id: 'nature/plant_bush', x: -1.6, z: 8.9 },
    { id: 'nature/flower_yellowA', x: 0.4, z: 9.4 },
    { id: 'nature/grass_large', x: -0.8, z: 9.6 },

    // --- the market, at the far end of the road ---
    { id: 'nature/tree_detailed', x: -3.6, z: 42.0, h: 4.6, blocks: 'trunk' },
    { id: 'nature/tree_default', x: 9.8, z: 36.4, h: 4.2, blocks: 'trunk' },
    { id: 'nature/plant_bush', x: -1.8, z: 34.4 },
    { id: 'nature/plant_bush', x: 6.4, z: 35.4 },

    /* --- Farm City ---
       One tree and nothing else green. A city planted like the farm is a
       village with taller houses. */
    { id: 'nature/tree_default', x: -3.6, z: -25.4, h: 4.4, blocks: 'trunk' },

    /* --- the country house, at the top of the meadow ---
       The garden stands *beside* the lane, not on it: the first version put
       the hedge across the last few metres of tarmac. */
    { id: 'nature/tree_detailed', x: -24.8, z: -26.8, h: 4.4, blocks: 'trunk' },
    { id: 'nature/plant_bush', x: -31.6, z: -21.2 },
    { id: 'nature/plant_bush', x: -32.2, z: -23.0 },
    { id: 'nature/plant_bush', x: -34.9, z: -25.2 },
    { id: 'nature/flower_redA', x: -30.8, z: -19.9 },
    { id: 'nature/flower_yellowA', x: -32.6, z: -24.2 },
    { id: 'nature/grass_large', x: -25.9, z: -26.4 },

    /* --- the grand villa, out east past the long bend ---
       "Cypress avenue, fountain, the lot" is what the card has always
       promised. The avenue is placed by hand, in pairs, because an avenue is
       the one planting in this game that must not look natural; and each of
       them clear of the lane by TRUNK_ROAD_SETBACK, since a trunk stops a
       car. */
    { id: 'nature/tree_pineDefaultA', x: 30.5, z: 9.3, h: 5.6, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 39.3, z: 12.3, h: 5.6, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 31.5, z: 5.4, h: 6.0, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 40.6, z: 7.1, h: 6.0, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 32.4, z: 1.6, h: 5.8, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 40.4, z: 2.6, h: 5.8, blocks: 'trunk' },
    { id: 'nature/plant_bush', x: 33.4, z: -1.2 },
    { id: 'nature/plant_bush', x: 42.4, z: -1.2 },

    /* --- the orchard, north: rows that loosen toward the hills ---
       Turning the whole of it together, all six trees at once, reads as a
       season changing: see syncSeason and orchardTrees. A fruit tree she
       picks from is three times her height and the pines behind four, and no
       two of them are nearer than three and a half units. */
    { id: 'nature/tree_default', x: -4.6, z: -6.5, ry: 0.3, h: 4.7, blocks: 'trunk' },
    { id: 'nature/tree_detailed', x: -1.1, z: -6.8, ry: 1.2, h: 5.0, blocks: 'trunk' },
    { id: 'nature/tree_default', x: 2.4, z: -6.6, ry: 2.1, h: 4.4, blocks: 'trunk' },
    { id: 'nature/tree_default', x: 5.8, z: -6.9, ry: 0.8, h: 4.6, blocks: 'trunk' },
    { id: 'nature/tree_detailed', x: -5.5, z: -10.3, ry: 2.6, h: 4.9, blocks: 'trunk' },
    { id: 'nature/tree_default', x: -1.9, z: -10.6, ry: 1.6, h: 4.5, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 1.8, z: -10.8, ry: 0.4, h: 6.2, blocks: 'trunk' },
    { id: 'nature/tree_pineDefaultA', x: 6.3, z: -11.1, ry: 2.2, h: 5.8, blocks: 'trunk' },
    { id: 'nature/tree_default', x: -3.9, z: -13.2, ry: 1.0, h: 4.2, blocks: 'trunk' },
    { id: 'nature/tree_default', x: 3.5, z: -13.5, ry: 2.8, h: 4.4, blocks: 'trunk' },
    { id: 'nature/plant_bush', x: -6.2, z: -12.4 },
    { id: 'nature/plant_bush', x: 6.7, z: -13.6 },
    { id: 'nature/plant_bush', x: 0.9, z: -13.9 },
    { id: 'nature/grass_large', x: -3.2, z: -8.4 },
    { id: 'nature/grass_large', x: 5.0, z: -10.2 },
    { id: 'nature/grass_large', x: -7.6, z: -9.6 },
  ];

  /* And what people have put here, all of which country.js draws: see there.
     Every house stands square to the map, so that what is in the way is a
     plain box; and on whatever ground there is, on stone. */
  const SHOP_PROUD = 0.35; // how far out of its wall a shop's front stands
  const FEED = blockOf('hardware').x;
  const COUNTRY = {
    /* The grocer, the bakery, the café with the restaurant, and Hardware &
       Feed, wall to wall along the north side of High Street; and across from
       them the pharmacy. One terrace, as far as walking into it goes: the seam
       between two of them is a party wall, and not a gap. */
    street: HIGH_STREET_BLOCKS.map(({ key, x, ry, faceZ }) => ({
      key, x, z: faceZ, yaw: ry, w: HOUSE[key].w, h: HOUSE[key].h, d: HOUSE[key].d / 2 + HOUSE[key].face,
      id: ry === 0 ? 'terrace' : 'pharmacy',
      box: () => (ry === 0 ? { maxZ: faceZ + SHOP_PROUD } : { minZ: faceZ - SHOP_PROUD }),
    })),
    houses: [
      /* The market is a hamlet: an old wooden house on legs, a newer one of
         two floors, and what is left standing about. */
      { id: 'house', kind: 'oda', x: -6.0, z: 36.5, yaw: Math.PI / 2, w: 8.4, d: 6.4, seed: 21 },
      { id: 'house', kind: 'twoStorey', x: 9.8, z: 30.4, yaw: 0, w: 9.2, d: 6.8, seed: 8 },
      // On the west side of Farm City's square, and facing it.
      { id: 'house', kind: 'twoStorey', x: -10.5, z: -27.5, yaw: Math.PI / 2, w: 10.4, d: 6.2, seed: 33 },
      // "A warm stone cottage at the top of the meadow", as the card has it...
      { id: 'house', kind: 'cottage', x: -30.4, z: -26.9, yaw: 0, w: 7.6, d: 6.2, seed: 5, wall: '#c3b9a4', roof: '#b0533f' },
      // ...and the villa: the biggest house in the game, which is the point of it.
      { id: 'house', kind: 'villa', x: 37.4, z: -6.8, yaw: 0, w: 11.4, d: 9.4, seed: 3 },
    ],
    stalls: [
      { id: 'stall', x: 3.2, z: 4.7, yaw: 0, seed: 4 }, // by the road at the old farm
      { id: 'stall', x: 1.0, z: 32.7, yaw: 0.12, seed: 9 },
      { id: 'stall', x: 2.7, z: 42.2, yaw: Math.PI - 0.16, seed: 14 },
      { id: 'stall', x: -1.5, z: -25.5, yaw: Math.PI / 2, seed: 17 }, // under the tree in Farm City's old square
    ],
    police: [-2.3, 0.15].map((dx) => ({ x: CIVIC.police.x + dx, z: CIVIC.police.z + POLICE_FRONT + 2.6, yaw: 0 })),
    things: [
      // The old dooryard. Put down on the bank, and not in the water.
      { id: 'crate', x: -4.85, z: 5.45, yaw: -0.3, h: 0.5 },
      { id: 'crate', x: -2.15, z: 9.3, yaw: -0.3, h: 0.5 },
      { id: 'crate', x: -5.35, z: 9.0, yaw: 0.6, h: 0.5 },
      { id: 'signpost', x: -6.6, z: 5.85, yaw: 0.4, h: 1.7 },
      { id: 'barrel', x: 8.35, z: 6.4, yaw: 0.2, h: 0.85 },
      { id: 'barrel', x: 8.7, z: 10.05, yaw: 1.1, h: 0.8 },
      { id: 'chest', x: -0.3, z: 9.6, yaw: -0.2, h: 0.55 },
      { id: 'stump', x: -7.6, z: 7.4, yaw: 1.1, h: 0.4 },
      { id: 'stump', x: 1.9, z: 6.3, yaw: 0.9, h: 0.36 },
      { id: 'log', x: 6.8, z: 5.6, yaw: 0.7, h: 0.4 },
      { id: 'log', x: -3.4, z: 8.9, yaw: 1.5, h: 0.34 },
      { id: 'rock', x: 9.2, z: 7.0, yaw: 0.6, h: 0.75 },
      { id: 'rock', x: 1.7, z: 8.6, yaw: 0.9, h: 0.3 },
      // The orchard.
      { id: 'stump', x: 0.4, z: -8.6, yaw: 0.5, h: 0.42 },
      { id: 'stump', x: 7.4, z: -8.8, yaw: 1.9, h: 0.36 },
      { id: 'log', x: -0.3, z: -12.1, yaw: 1.3, h: 0.42 },
      { id: 'rock', x: 7.9, z: -6.8, yaw: 0.6, h: 0.7 },
      { id: 'rock', x: -6.9, z: -7.4, yaw: 1.4, h: 0.34 },
      { id: 'rock', x: 4.3, z: -9.2, yaw: 0.2, h: 0.3 },
      // The market.
      { id: 'barrel', x: 2.75, z: 32.5, yaw: 0.4, h: 0.85 },
      { id: 'barrel', x: 3.4, z: 33.1, yaw: -0.8, h: 0.85 },
      { id: 'crate', x: 0.3, z: 41.6, yaw: 0.2, h: 0.42 },
      { id: 'crate', x: 0.7, z: 42.3, yaw: 1.1, h: 0.5 },
      { id: 'signpost', x: 4.7, z: 43.1, yaw: -0.6, h: 1.6 },
      /* On Hardware & Feed's pavement, east of its door, which is where a feed
         merchant keeps that sort of thing. */
      { id: 'barrel', x: FEED + 2.15, z: HIGH_STREET_FACE + 0.5, yaw: 0.4, h: 0.75 },
      { id: 'barrel', x: FEED + 2.75, z: HIGH_STREET_FACE + 0.6, yaw: -0.8, h: 0.75 },
      { id: 'barrel', x: FEED + 2.45, z: HIGH_STREET_FACE + 1.12, yaw: 1.1, h: 0.62 },
      { id: 'chest', x: FEED + 1.35, z: HIGH_STREET_FACE + 0.5, yaw: 0.1, h: 0.42 },
      /* The old square: two crates by the stall, and somewhere to sit at that end
         of the street, under the tree and round the corner from the police. */
      { id: 'crate', x: -1.9, z: -23.5, yaw: 0.2, h: 0.42 },
      { id: 'crate', x: -1.3, z: -23.6, yaw: 1.1, h: 0.42 },
      { id: 'bench', x: -3.8, z: -27.15, yaw: Math.PI / 2 },
      { id: 'bench', x: -2.5, z: -34.8, yaw: 0 },
      // The cottage and the villa.
      { id: 'rock', x: -24.6, z: -22.8, yaw: 0.5, h: 0.4 },
      { id: 'signpost', x: -21.8, z: -21.4, yaw: 0.8, h: 1.6 },
      { id: 'rock', x: 42.4, z: 6.4, yaw: 0.3, h: 0.8 },
    ],
    grounds: [
      // What the wheels have made of it, by the stall at the old farm.
      { ring: [[1.4, 3.5], [6.9, 4.1], [6.7, 9.4], [2.6, 9.4]], hex: '#a08a68', fray: 0.6 },
    ],
  };

  /* Loaded after the scene is standing, like the farmer, so nothing waits on
     the network to start playing. Failures are per-prop and silent beyond a
     warning: a farm missing its windmill is still a farm, and a rejected
     promise here must not take the rest of the dressing down with it. */
  /* The six hand-placed orchard trees, plus the fall companion each one gets
     loaded alongside — see the PROPS comment above and syncSeason, below,
     for why the whole orchard turns together rather than each tree keeping
     its own clock. Only tree_default and tree_detailed are orchard entries;
     grep confirmed it before this leaned on that fact — the hillside fringe
     scattered by scatterInstanced is a different population and keeps its
     summer green year-round, a scope cut recorded in docs/ART_BIBLE.md. */
  const ORCHARD_TREE_IDS = new Set(['nature/tree_default', 'nature/tree_detailed']);
  const orchardTrees = []; // { base, fall } pairs, toggled by syncSeason

  /* What the farmer cannot walk through, and what grass may not grow in.
     Filled as the props land rather than written out by hand beside PROPS,
     because a hand-written footprint is a second copy of a number that is
     already in the model file, and the first time somebody nudges a
     building or changes its height the copy is wrong and nothing says so.
     Measured off the object that was actually added to the scene, it cannot
     drift.

     Two shapes, because two things are being asked. A building, a stall or
     a car is a box: its bounding box is its footprint, near enough, and
     walking into one should feel like a wall. A tree is a post — the trunk
     stops her, the canopy does not, because a farmer who cannot stand under
     her own apple tree is a farmer in a maze. The trunk radius is a measured
     fraction of the tree's height, not its bounding box: sampled across the
     three kit species, everything below knee height sits within 0.085 of
     the model's own height of the centre line (0.086 for tree_default, 0.069
     for the pine), which is the figure TRUNK_FRACTION carries. */
  const TRUNK_FRACTION = 0.085;
  const SOLIDS = { boxes: [], posts: [] };
  /* The shop she is inside, or null. Declared up here, with the world's
     solids, because it decides which solids she walks against: in a shop
     the room's own furniture and walls are the only things there are, and
     the street outside is as far away as the farm. See enterShop. */
  let inside = null;
  let onRoof = null; // or of the City Hall's, and that is all of it there is to walk about on
  /* The town she has driven to, or null while she is anywhere on this map.
     It is the same kind of thing as `inside`, one size up: a place with a
     scene, a ground and solids of its own. While it is set, `at` and `carAt`
     are places in that town, so anything here that compares them with a
     place on the farm has to ask first. */
  let town = null;
  let activeScene = scene; // the scene drawn: the world's, a shop's, or Khoni's

  /* minY/maxY are carried on the boxes although nothing about walking into a
     wall consults them: they are how a test can ask whether the farmhouse is
     actually a farmhouse-sized object, which is the thing this pass set out
     to fix and therefore the thing most worth holding. Measuring it anywhere
     else would mean re-deriving a height from a model file the scene has
     already loaded and scaled. The id rides along for the same reason — a
     failure that says which building is wrong is worth the eight characters. */
  function addSolid(prop, object) {
    const b = new THREE.Box3().setFromObject(object);
    if (prop.blocks === 'box') {
      SOLIDS.boxes.push({
        id: prop.id,
        model: prop.id,
        minX: b.min.x, maxX: b.max.x,
        minZ: b.min.z, maxZ: b.max.z,
        minY: b.min.y, maxY: b.max.y,
      });
    } else if (prop.blocks === 'trunk') {
      SOLIDS.posts.push({
        id: prop.id, x: prop.x, z: prop.z,
        r: (b.max.y - b.min.y) * TRUNK_FRACTION,
        height: b.max.y - b.min.y,
      });
    }
  }

  /* Resolves once every prop has either landed or failed, so the foliage
     scatter below can wait for the footprints above to exist instead of
     racing them and sowing grass through a wall. The per-prop `catch` is
     what keeps one model that 404s from stranding the scatter; allSettled
     is belt and braces over it, and says the intent — this is a barrier,
     not a promise that everything arrived. */
  const HER_CAR = 'car/sedan';

  /* The day starts in the garden behind number 7, and nothing out in the
     country can be seen from there. So only what is in the first picture is
     made before it: her car, which is on the drive. Everything else out here
     waits until that picture is up, and then comes a piece at a time. */
  let drawnSize = null;
  let pictureIsUp = null;
  const firstPicture = new Promise((done) => { pictureIsUp = done; });
  /* How long it was from when the page was asked for till there was something to
     see, and till she could be let in: in ms (howFast, below). */
  const since = { picture: null, door: null };
  firstPicture.then(() => { since.picture = performance.now(); });
  firstPicture.then(() => bridge.pictureUp?.(level.level));
  /* And nor is what it is made with: see outthere.js. A line that drops is tried
     again, under another name, or the browser would only say what it said before. */
  let outThere = null;
  const sendOut = (tried = 0) => import(`./outthere.js${tried ? `?${tried}` : ''}`).catch(async (err) => {
    if (tried > 3) throw err; // a quarter of a minute of it
    await new Promise((done) => { setTimeout(done, 1000 * 2 ** tried); });
    return sendOut(tried + 1);
  });
  const mapOpened = firstPicture.then(() => sendOut()).then((made) => {
    outThere = made;
    camera.layers.enable(made.DISPLAY_LAYER); // a shop's window display is on a layer of its own (interiors.js)
  });

  /* What the kits have for plants, and what is grown instead of each on a
     machine that can draw it (trees.js): in the same places, to the same
     height, and as much in the way. */
  /* How many dots high the picture is, for what is too thin for one of them. */
  const dots = () => drawnSize?.() ?? 900;
  const wild = rich?.plants ? buildGrove({ look: paints, surfaces: paints.surfaces, ...rich.plants, dots }) : null;
  /* The grass itself, blade by blade, as in the town: laid last, since it grows
     where nothing else has been put. */
  let lawn = null;
  const paving = []; // what there is out here that is not to have any growing through it
  const down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 1.2);
  const onPaving = (x, z) => { down.ray.origin.set(x, terrainHeight(x, z) + 0.8, z); return down.intersectObjects(paving, false).length > 0; };
  const pave = (object) => object.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position) paving.push(o); });
  const stoodOn = []; // SOLIDS, the way turf.js likes them
  function sowLawn() {
    for (const b of SOLIDS.boxes) stoodOn.push({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, hx: (b.maxX - b.minX) / 2, hz: (b.maxZ - b.minZ) / 2, c: 1, s: 0, h: b.maxY - Math.max(0, b.minY), id: b.id });
    for (const p of SOLIDS.posts) stoodOn.push({ x: p.x, z: p.z, r: p.r, h: 2 });
    const flat = [...scene.children.filter((m) => m.name === 'terrain' || m.name === 'fields'), ...built?.blocks.meshes.filter((m) => m.userData.layer === 'ground') ?? []];
    const step = (TERRAIN_HALF * 2) / TERRAIN_SEGMENTS;
    const n = TERRAIN_SEGMENTS + 38;
    lawn = buildTurf({
      renderer, look: paints, surfaces: paints.surfaces, bounds: { minX: -TERRAIN_HALF, maxX: TERRAIN_HALF, minZ: -TERRAIN_HALF, maxZ: TERRAIN_HALF }, solids: stoodOn, ground: flat, covers: [...paving, water],
      lie: { from: -(n - 1) / 2 * step, step, n, at: (x, z) => terrainGridHeight(x, z) - 0.08 }, ...rich.plants, ...rich.plants.turf,
    });
    lawn.mesh.material.toneMapped = false;
    scene.add(lawn.mesh);
  }
  const TURF = [1.02, 1.32, 0.52];
  const WILD = {
    'nature/tree_default': ['round', 4.5], 'nature/tree_detailed': ['fruit', 4.5], 'nature/tree_pineDefaultA': ['pine', 5.6],
    'nature/plant_bush': ['bush', 0.85], 'nature/flower_redA': ['pinks', 0.7], 'nature/flower_yellowA': ['golds', 0.7],
    'nature/grass': ['tussock', 0.3, TURF], 'nature/grass_large': ['tussock', 0.45, TURF],
  };
  let sown = 0;
  function growWild(id, x, y, z, h, yaw = 0) {
    const [kind, usual, tone = null] = WILD[id];
    sown += 1;
    wild.plant(kind, [x, y, z], { h: h ?? usual, yaw: yaw + sown, seed: 60 + sown, tone: tone && tone.map((v) => v * (0.85 + 0.3 * ((sown * 0.618) % 1))) });
    return h ?? usual;
  }

  /* The one of them this file keeps a handle on, because it is the one the player
     gets to drive. It is wherever she is, which by now is Khoni. */
  function takeCar(prop, object) {
    object.position.set(prop.x, 0, prop.z);
    (town ? town.scene : scene).add(casts(object));
    addSolid(prop, object);
    carObject = object;
    object.traverse((obj) => { for (const mat of [obj.material ?? []].flat()) bouncedLight(mat, uInTown, !!rich); });
    /* The sedan is the one kit model with named moving parts, and this
       is what makes the difference between driving a car and sliding a
       car-shaped object: four wheels and a body, each addressable.
       Found by reading the glTF's node list rather than hoped for. */
    carParts = {
      body: object.getObjectByName('body'),
      fl: object.getObjectByName('wheel-front-left'),
      fr: object.getObjectByName('wheel-front-right'),
      bl: object.getObjectByName('wheel-back-left'),
      br: object.getObjectByName('wheel-back-right'),
    };
    dressCar();
    if (rich) object.traverse((o) => o.layers.set(2)); // until it has been beaten out: see reshapeCar
    placeCar(); // it may be a while since she got here without it
  }
  /** What the sums are done on, where that is all the kit's car would be there for:
      a box the size of it, with the wheels where they were. */
  function standIn() {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 2.55).translate(0, 0.575, 0), new THREE.MeshStandardMaterial({ name: 'stand-in', color: 0x7f9fae }));
    body.name = 'body'; car.add(body);
    for (const [name, x, z] of [['wheel-front-left', 0.6, 0.8], ['wheel-front-right', -0.6, 0.8], ['wheel-back-left', 0.6, -0.8], ['wheel-back-right', -0.6, -0.8]]) {
      const hub = new THREE.Object3D(); hub.name = name; hub.position.set(x, 0.3, z); car.add(hub);
    }
    return car;
  }
  /** And if it could not be: then it is the kit's after all, on the same spot. */
  const kitCar = () => loadModel(HER_CAR).then(({ object }) => {
    object.traverse((o) => { for (const mat of [o.material ?? []].flat()) bouncedLight(mat, uInTown, !!rich).toneMapped = false; });
    for (const o of [roofLoad.parent, ...roofLoad.parent.children]) o.traverse((q) => q.layers.set(0));
    carObject.add(casts(object)); herCar.shows = true;
  }).catch((err) => console.warn('farm: there is no car', err));

  function dress(props) {
    // Hers is made here, where there is a card (coachwork.js), and has only to have somewhere to be.
    if (rich && props[0]?.id === HER_CAR) return Promise.resolve().then(() => takeCar(props[0], standIn()));
    if (wild) {
      for (const prop of props.filter((p) => WILD[p.id])) {
        const height = growWild(prop.id, prop.x, 0, prop.z, prop.h, prop.ry);
        if (prop.blocks === 'trunk') SOLIDS.posts.push({ id: prop.id, x: prop.x, z: prop.z, r: height * TRUNK_FRACTION, height });
      }
      props = props.filter((p) => !WILD[p.id]);
    }
    return Promise.allSettled(props.map((prop) =>
      loadModel(prop.id, prop.h).then(({ object }) => {
        object.position.set(prop.x, 0, prop.z);
        object.rotation.y = prop.ry ?? 0;
        /* Materials that arrive after the scene-wide pass have to opt out of
           tone mapping themselves — see that pass for why only the sky wants
           it. */
        object.traverse((obj) => {
          for (const mat of [obj.material ?? []].flat()) windify(mat).toneMapped = false;
        });
        if (prop.id === HER_CAR) { takeCar(prop, object); return; }
        scene.add(casts(object));
        // After scene.add and the position/rotation above, so the box it
        // measures is the one the player will actually walk into.
        addSolid(prop, object);

        if (!ORCHARD_TREE_IDS.has(prop.id)) return;
        loadModel(`${prop.id}_fall`, prop.h).then(({ object: fall }) => {
          fall.position.copy(object.position);
          fall.rotation.y = object.rotation.y;
          fall.traverse((obj) => {
            for (const mat of [obj.material ?? []].flat()) windify(mat).toneMapped = false;
          });
          // Asked directly rather than left at the object's own default and
          // waiting for the next syncSeason tick: a tree that finishes
          // loading mid-autumn should not spend even one frame in summer
          // colour, the same reasoning hideIfWinter applies to grass below.
          const showFall = bridge.currentSeason() === 'autumn';
          object.visible = !showFall;
          fall.visible = showFall;
          scene.add(casts(fall));
          orchardTrees.push({ base: object, fall });
        }).catch((err) => console.warn(`farm: ${prop.id}_fall did not load`, err));
      }).catch((err) => console.warn(`farm: ${prop.id} did not load`, err))));
  }
  let carObject = null;
  let carParts = null;
  /* What has been built, after the first picture is up and before anything is
     sown round it. */
  let built = null;
  /** For something long: to be waited for between one piece of it and the next, it
      lets the picture be drawn whenever it has gone on for so many milliseconds;
      or, where a picture takes long, for a quarter of what one takes. */
  const inPieces = (most) => {
    let from = performance.now(); let piece = most;
    return async (now = false) => {
      const so = performance.now();
      if (!now && so - from < piece) return;
      await new Promise((done) => { setTimeout(done, 0); });
      from = performance.now(); piece = Math.max(most, (from - so) / 4);
    };
  };
  async function buildUp() {
    try {
      // And stones along the verges, where the plough has thrown them.
      const strewn = scatterPoints(makeRng(23), 16, ROADSIDE_BOUNDS.xMin, ROADSIDE_BOUNDS.xMax, ROADSIDE_BOUNDS.zMin, ROADSIDE_BOUNDS.zMax, byTheVerge)
        .map(({ x, z }, i) => ({ id: 'rock', x, z, yaw: i * 2.4, h: 0.26 + (i % 5) * 0.07 }));
      await mapOpened;
      built = await outThere.buildCountry({ ...COUNTRY, things: [...COUNTRY.things, ...strewn], look: paints, roads: paved, next: nextRoad, heightAt: terrainGridHeight, rest: inPieces(10) });
      scene.add(built.group);
      SOLIDS.boxes.push(...built.boxes);
    } catch (err) {
      console.warn('farm: nothing was built in the country', err);
    }
  }
  /* The two that stand at the police station, reversed into its bays: the
     saloon the town has, in white, with a lamp on the roof. */
  let patrol = null;
  async function buildPatrol() {
    await mapOpened;
    patrol = paints.sheets
      ? outThere.buildCoaches({ surfaces: paints.sheets, snow: paints.uniforms.uSnow }, { most: 2 })
      : buildVehicles(null, 2);
    if (patrol.build) for (const level of [2, 1, 0]) { await new Promise((done) => { setTimeout(done, 40); }); patrol.build('saloon', level); }
    for (const m of patrol.meshes ?? [patrol.group]) scene.add(m);
    syncPatrol(camera.position);
  }
  function syncPatrol(from) {
    if (!patrol) return;
    patrol.begin();
    COUNTRY.police.forEach((c, i) => {
      const off = Math.hypot(from.x - c.x, from.y - 1, from.z - c.z);
      if (off < TOWN_DETAIL_RANGE + 6) patrol.add({ ...c, kind: 'saloon', paint: '#eceeef', off, far: off > 20, muck: 0.12, own: 40 + i });
    });
    patrol.end();
  }
  const dressed = Promise.all([
    dress(PROPS.filter((p) => p.id === HER_CAR)),
    firstPicture.then(async () => { await buildUp(); return dress(PROPS.filter((p) => p.id !== HER_CAR)); }),
  ]);

  /* -------------------------------------------------------------- */
  /* Road signs                                                        */
  /* -------------------------------------------------------------- */

  /* Where the roads go, by name — the places a sign can point at. Each is
     the end of a route, because a sign's claim is "this road takes you
     there", and the end of the road is where there is. The same table is
     what the test searches the road network for, so a label and the place
     it is tested against cannot drift apart. */
  const routeById = (id) => ROUTES.find((r) => r.id === id);
  const routeEnd = (id, end) => {
    const r = routeById(id);
    const q = end === 'start' ? r.samples[0] : r.samples[r.samples.length - 1];
    return [q.x, q.z];
  };
  const SIGN_PLACES = {
    farm: { label: 'Orchard', at: routeEnd('market', 'start') }, // where the farm was
    market: { label: 'Market', at: routeEnd('market', 'end') },
    house: { label: 'Country House', at: routeEnd('house', 'end') },
    villa: { label: 'Villa', at: routeEnd('villa', 'end') },
    city: { label: 'Farm City', at: routeEnd('city', 'end') },
    square: { label: 'Town Square', at: routeEnd('city', 'end') },
    high: { label: 'High Street', at: routeEnd('town-road', 'end') },
    hall: { label: 'City Hall', at: routeEnd('high-street', 'end') },
    khoni: { label: 'Khoni', at: routeEnd('khoni', 'end') },
  };

  /* Every junction on the map, and what its arms say. An arm names a place
     and the road it leaves by, and which way along that road — the
     direction it actually points is worked out from the road itself below,
     so nothing here is an angle somebody typed.

     Some arms point the same way as each other, and that is the network,
     not an accident: from the cottage turning, the market and Farm City are
     both south, because the city road leaves the market road further down.
     A fingerpost stacks those, which is what the real ones do. */
  const JUNCTIONS = [
    { id: 'house-turning', at: routeEnd('house', 'start'), arms: [
      { to: 'farm', route: 'market', dir: -1 },
      { to: 'house', route: 'house', dir: 1 },
      { to: 'market', route: 'market', dir: 1 },
      { to: 'city', route: 'market', dir: 1 },
    ] },
    { id: 'city-turning', at: routeEnd('city', 'start'), arms: [
      { to: 'city', route: 'city', dir: 1 },
      { to: 'farm', route: 'market', dir: -1 },
      { to: 'market', route: 'market', dir: 1 },
    ] },
    { id: 'khoni-turning', at: routeEnd('khoni', 'start'), arms: [
      { to: 'khoni', route: 'khoni', dir: 1 },
      { to: 'market', route: 'market', dir: 1 },
      { to: 'farm', route: 'market', dir: -1 },
    ] },
    { id: 'villa-turning', at: routeEnd('villa', 'start'), arms: [
      { to: 'villa', route: 'villa', dir: 1 },
      { to: 'khoni', route: 'market', dir: 1 },
      { to: 'market', route: 'market', dir: 1 },
      { to: 'farm', route: 'market', dir: -1 },
      { to: 'city', route: 'market', dir: -1 },
    ] },
    { id: 'town-fork', at: routeEnd('town-road', 'start'), arms: [
      { to: 'square', route: 'city', dir: 1 },
      { to: 'high', route: 'town-road', dir: 1 },
      { to: 'farm', route: 'city', dir: -1 },
      { to: 'market', route: 'city', dir: -1 },
    ] },
    { id: 'town-square', at: routeEnd('city', 'end'), arms: [
      { to: 'high', route: 'high-street', dir: 1 },
      { to: 'hall', route: 'high-street', dir: 1 },
      { to: 'farm', route: 'city', dir: -1 },
    ] },
    /* The east end of High Street, where the town road comes in. The City
       Hall is the arm pointing on east; it was left off until the building
       was there to point at. */
    { id: 'high-street-east', at: routeEnd('town-road', 'end'), arms: [
      { to: 'hall', route: 'high-street', dir: 1 },
      { to: 'square', route: 'high-street', dir: -1 },
      { to: 'farm', route: 'town-road', dir: -1 },
    ] },
  ];

  /* The way a road leaves a junction: the nearest sample on it, and one
     about two and a half units further along in the direction asked for.
     Far enough that the bend of the junction itself does not decide it, near
     enough that a lane curving away later does not either. */
  function leaving(routeId, [jx, jz], dir) {
    const r = routeById(routeId);
    let at = 0;
    let best = Infinity;
    r.samples.forEach((q, i) => {
      const d = (q.x - jx) ** 2 + (q.z - jz) ** 2;
      if (d < best) { best = d; at = i; }
    });
    const step = Math.max(1, Math.round(2.5 / (r.curve.getLength() / ROAD_STEPS)));
    const to = Math.max(0, Math.min(r.samples.length - 1, at + dir * step));
    const dx = r.samples[to].x - r.samples[at].x;
    const dz = r.samples[to].z - r.samples[at].z;
    const len = Math.hypot(dx, dz) || 1;
    return { dx: dx / len, dz: dz / len };
  }

  /* How far a sign's post stands from the middle of any road: half the
     carriageway, the car's radius, the post's collision half-width, and a
     margin. Derived the way TRUNK_ROAD_SETBACK is, and for the reason §40
     recorded the hard way — a signpost is solid, and one placed by eye at
     the roadside stood in the market carriageway. */
  const SIGN_SETBACK = ROAD_WIDTH / 2 + CAR_RADIUS + 0.4 + 0.3;

  function solidNear(x, z, margin) {
    for (const b of SOLIDS.boxes) {
      if (x > b.minX - margin && x < b.maxX + margin
        && z > b.minZ - margin && z < b.maxZ + margin) return true;
    }
    for (const q of SOLIDS.posts) {
      if (Math.hypot(x - q.x, z - q.z) < q.r + margin) return true;
    }
    return false;
  }

  /* A corner to stand a fingerpost on, found rather than chosen. Rings out
     from the junction, first spot that is clear of every road by the
     setback, clear of anything solid, out of the pond, off the farm itself
     and on the map. The nearest such spot wins, so the sign stands at its
     junction and not somewhere a little way off. Placing these by hand is
     the method §40 recorded as the mistake: every one of nineteen nudged
     props solved the test in front of it and caused the next. */
  function signCorner([jx, jz], taken) {
    for (let r = SIGN_SETBACK + 0.2; r <= 9; r += 0.25) {
      for (let k = 0; k < 72; k += 1) {
        const th = (k / 72) * Math.PI * 2;
        const x = jx + Math.cos(th) * r;
        const z = jz + Math.sin(th) * r;
        if (nearestOnAnyRoad(x, z).distance < SIGN_SETBACK) continue;
        if (Math.abs(x) > WORLD_EDGE - 1 || Math.abs(z) > WORLD_EDGE - 1) continue;
        if (x > ROAM.minX - 0.5 && x < ROAM.maxX + 0.5 && z > ROAM.minZ - 0.5 && z < ROAM.maxZ + 0.5) continue;
        if (inPondFootprint(x, z, 0.6)) continue;
        if (solidNear(x, z, 1.0)) continue;
        /* Clear of any building by the length of an arm. A post a unit off
           a wall is fine; arms 2.9 long at the height of a shop's awning are
           not, and the first High Street put the east fingerpost's "Town
           Square" through the canvas over Hardware & Feed's window. Only
           tall boxes count — a crate is something an arm passes over. */
        /* Tall and wide, that is: a building, the fountain's pedestal. A
           flagpole is tall and an arm passes beside it, and counting it
           left the corner at High Street's east end with nowhere to stand. */
        if (SOLIDS.boxes.some((b) => b.maxY - b.minY > 2
          && (b.maxX - b.minX > 1.5 || b.maxZ - b.minZ > 1.5)
          && x > b.minX - 3.2 && x < b.maxX + 3.2 && z > b.minZ - 3.2 && z < b.maxZ + 3.2)) continue;
        /* And clear of every tree by more than its trunk. The scatter keeps
           its own trees off signs once the signs exist, but the hand-placed
           ones were here first — the square's fingerpost was first put 2.9
           from the tree on the corner, with the canopy over the arms. */
        if (SOLIDS.posts.some((q) => Math.hypot(x - q.x, z - q.z) < 4.0)) continue;
        if (taken.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 3)) continue;
        return { x, z };
      }
    }
    return null;
  }

  /* The two boards that say where you are. One on each road into town,
     at the edge of the levelled ground, turned to face whoever is arriving
     — the direction they drive is the road's own, since both routes are
     drawn from the farm towards the town. Side of the road is found the
     same way the fingerposts' corners are: the first that is clear. */
  /* `near` is on the levelled ground, just inside its edge, which is where
     a town begins. The first targets were a few units short of it, and the
     search walked back towards the farm until it found a clear verge: the
     city road's board ended up one unit outside the farm's own north fence,
     welcoming the orchard to Farm City. */
  /* The city road's board is the one that needed a second look. The road
     swings hard west at the plateau's edge to come into the square, and
     at that bend neither verge has room for a board facing down the road:
     the inside of the curve is too near the carriageway and the outside
     runs into High Street. So it stands on the straight just before the
     bend, on the east side, which is open hillside — the side that faces
     away from the orchard rather than into it. */
  const WELCOME_ROADS = [
    { id: 'welcome-city-road', route: 'city', near: [8.0, -23.6], sides: [1, -1] },
    { id: 'welcome-town-road', route: 'town-road', near: [26.7, -22.4], sides: [1, -1] },
  ];
  const BOARD_REACH = 1.9; // half the board's width, which faces across the road

  function boardSpot({ route: id, near: [nx, nz], sides = [1, -1] }, avoid = []) {
    const r = routeById(id);
    let at = 0;
    let best = Infinity;
    r.samples.forEach((q, i) => {
      const d = (q.x - nx) ** 2 + (q.z - nz) ** 2;
      if (d < best) { best = d; at = i; }
    });
    /* Outward from the target in both directions at once — 0, -2, +2, -4,
       +4 samples — so the board ends up as near the place asked for as the
       ground allows, on whichever side of it the room happens to be. */
    for (let n = 0; n < 60; n += 1) {
      const shift = (n % 2 ? -1 : 1) * Math.ceil(n / 2) * 2;
      const i = Math.max(1, Math.min(r.samples.length - 2, at + shift));
      const q = r.samples[i];
      let tx = r.samples[i + 1].x - r.samples[i - 1].x;
      let tz = r.samples[i + 1].z - r.samples[i - 1].z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      for (const side of sides) {
        const off = SIGN_SETBACK + BOARD_REACH;
        const x = q.x + q.nx * side * off;
        const z = q.z + q.nz * side * off;
        const yaw = Math.atan2(-tx, -tz);
        // Both ends of the board, as well as its middle, have to be clear.
        const ends = [-BOARD_REACH, 0, BOARD_REACH].map((lx) => [x + lx * Math.cos(yaw), z - lx * Math.sin(yaw)]);
        if (ends.some(([ex, ez]) => nearestOnAnyRoad(ex, ez).distance < SIGN_SETBACK - 0.4)) continue;
        if (ends.some(([ex, ez]) => solidNear(ex, ez, 1.0) || inPondFootprint(ex, ez, 0.6))) continue;
        /* Nor on a fingerpost. They are placed first but only reach SOLIDS
           once both kinds are built, so the board has to be told. */
        if (ends.some(([ex, ez]) => avoid.some(([fx, fz]) => Math.hypot(ex - fx, ez - fz) < 3.5))) continue;
        if (ends.some(([ex, ez]) => Math.abs(ex) > WORLD_EDGE - 1 || Math.abs(ez) > WORLD_EDGE - 1)) continue;
        return { x, z, yaw };
      }
    }
    return null;
  }

  let signReport = null;
  /* Where a tree may not grow because a sign stands there. Not the sign's
     collision box, which keeps a trunk's *centre* a third of a unit off the
     post — enough to stop bark growing through it, nowhere near enough to
     keep a canopy off arms that reach nearly three units out. The first
     look at the fork found exactly that: a hillside tree a unit from the
     post with the arms coming out of its leaves. These are circles round
     each sign that the tree scatter respects; grass is left alone, because
     grass round the foot of a signpost is what a signpost stands in. */
  const SIGN_CLEARINGS = [];
  const clearOfSigns = (x, z) => SIGN_CLEARINGS.every((c) => Math.hypot(x - c.x, z - c.z) > c.r);
  /* Placed once the props have landed, because a corner is only clear if
     the buildings standing on it are already in SOLIDS — and before the
     foliage scatter, which chains on this rather than on `dressed`, so the
     grass grows round the posts instead of through them. */
  /* -------------------------------------------------------------- */
  /* Farm City's streets: pavements, lamps, crossings, bunting         */
  /* -------------------------------------------------------------- */

  /* Where the pavements, the lamps and the crossings go, worked out from
     High Street's own samples rather than typed in, so a lamp is a fixed
     distance from the middle of the road wherever the road bends.

     The pavement runs from the kerb — the carriageway's edge — out to the
     shop walls on the north side and two metres of paving on the south,
     narrowing where it has to: at the City Hall's steps, the pharmacy's
     front and the civic square's edge. It stops wherever another road comes
     in, which is twice, both on the south side — the city road and the
     town road, neither of which carries on past High Street's centre line:
     a kerb across the mouth of a road is a kerb nobody can drive over. The
     north side runs unbroken from the old square to the City Hall. */
  const STREET_LAMP_OUT = 2.85;
  function streetscapeLayout() {
    const hs = ROUTES.find((r) => r.id === 'high-street');
    const others = ROUTES.filter((r) => r.id === 'city' || r.id === 'town-road');
    /* Both roads end on High Street's centre line, so the nearest of their
       samples to a point on the far pavement is the end itself, 2.5 units
       away — and a test that asked only how far that was took the north
       pavement up opposite both mouths, where there is no road to keep
       clear of: in front of the Greengrocer and across the alley beside
       Hardware & Feed. A point past the end, measured along the road's own
       last step, is not on it however near the end it is. */
    const onRoad = (r, x, z) => {
      const hit = nearestOnRoute(r, x, z);
      if (hit.distance > ROAD_WIDTH / 2 + 0.3) return false;
      const n = r.samples.length - 1;
      const i = Math.round(hit.along * ROAD_STEPS);
      if (i !== 0 && i !== n) return true;
      const end = r.samples[i];
      const prev = r.samples[i === 0 ? 1 : n - 1];
      return (x - end.x) * (end.x - prev.x) + (z - end.z) * (end.z - prev.z) <= 0;
    };
    const clearOfOthers = (x, z) => others.every((r) => !onRoad(r, x, z));
    const inner = ROAD_WIDTH / 2;
    const north = (q) => {
      const toLine = (z) => (z - q.z) / q.nz; // distance along +normal to a line of constant z
      if (q.x >= 32.6 && q.x <= 39.4) return toLine(-31.3) - 0.05; // the City Hall's steps
      if (q.x >= 29.6) return toLine(-33.1) - 0.05;                 // its podium
      return Math.min(4.8, toLine(HIGH_STREET_FACE) - 0.05);         // the shops' walls
    };
    const south = (q) => {
      const toLine = (z) => (z - q.z) / -q.nz;
      if (q.x >= 16.3 && q.x <= 22.4) return toLine(-25.0) - 0.05;  // the pharmacy
      if (q.x >= 30.2) return toLine(-25.6) - 0.05;                 // the civic square
      return 4.0;
    };
    const runs = (side, outerAt) => {
      const out = [];
      let cur = [];
      hs.samples.forEach((q, i) => {
        if (i % 4 && i !== hs.samples.length - 1) return;
        const o = Math.max(inner + 0.5, outerAt(q));
        const ok = [inner, o].every((d) => clearOfOthers(q.x + q.nx * side * d, q.z + q.nz * side * d));
        if (ok) cur.push([q.x, q.z, q.nx, q.nz, o]);
        else { if (cur.length > 1) out.push(cur); cur = []; }
      });
      if (cur.length > 1) out.push(cur);
      return out.map((pts) => ({ pts, side, inner, outer: 4 }));
    };
    const at = (x, side, d = STREET_LAMP_OUT) => {
      let q = hs.samples[0];
      for (const c of hs.samples) if (Math.abs(c.x - x) < Math.abs(q.x - x)) q = c;
      return { x: q.x + q.nx * side * d, z: q.z + q.nz * side * d, q };
    };
    /* Where a lamp can stand on the north pavement was measured, not
       chosen: the same flood the High Street test walks, run with a lamp
       added at every fifth of a unit along the kerb. Between x 8 and 20 the
       cafés' and the restaurant's tables leave exactly one way along the
       pavement — the lane between the tables and the kerb — and a lamp
       anywhere there closes it. The first layout put lamps at the party
       walls, which is where they look right, and two of them stood in that
       lane. So the north lamps are where the pavement has room for them,
       the terraces are lit by their own windows and by lamps on the south
       pavement opposite, and the crossing is at x 20.4, the nearest point
       past the terraces where its beacon leaves the way open. */
    const lamp = (x, side, group) => {
      const p = at(x, side);
      // The basket's bracket faces the road.
      return { x: p.x, z: p.z, yaw: side > 0 ? 0 : Math.PI, group };
    };
    const lamps = [
      /* Not nearer the square than 4.4: the city road ends in the square
         on High Street's line, and a lamp at 1.4 stood 2.03 from it. */
      ...[4.4, 23.4, 29.9].map((x) => lamp(x, 1, 'north')),
      { x: 40.5, z: -31.4, yaw: 0, group: 'hall' },
      ...[13.0, 16.9, 22.4].map((x) => lamp(x, -1, 'south')),
      ...[34.6, 37.4].map((x) => lamp(x, -1, 'square')),
      { x: -3.0, z: -33.3, yaw: 0, group: 'old-square' },
    ];
    /* Two zebra crossings: from the pharmacy's side to Hardware & Feed's,
       and from the civic square to the City Hall. */
    const crossings = ZEBRAS.map((x) => {
      const { q } = at(x, 1, 0);
      return { x: q.x, z: q.z, dx: -q.nz, dz: q.nx, width: ROAD_WIDTH };
    });
    /* Bunting strung from lamp to lamp along the north side, high enough
       that the long span over the café terraces clears their parasols: a
       pennant's tip at the bottom of the sag is at 2.6, the parasols' tops
       at 2.44. */
    const northLamps = lamps.filter((l) => l.group === 'north');
    const bunting = [];
    for (let i = 0; i < northLamps.length - 1; i += 1) {
      const a = northLamps[i];
      const b = northLamps[i + 1];
      bunting.push([[a.x, 3.45, a.z], [b.x, 3.45, b.z], 0.5, `north-${i}`]);
    }
    return { strips: [...runs(1, north), ...runs(-1, south)], lamps, crossings, bunting };
  }

  /* The shopfronts, the City Hall, the Police Station and the civic square,
     built here and now, while the scene is being set up, rather than later
     on: every piece is built in code, and building it later made it a long
     task in the middle of play: a tenth of a second here, more on CI's
     machine, which the walk credits in full as one frame, so a farmer
     tapped off to a far plot could arrive between two looks at her. Built
     with the garage, it is part of loading, before there is anything to
     interact with. Its solids are in SOLIDS before the signs go looking for
     corners, which is the order that matters. */
  let streetReport = null;
  let civicBuilt = null;
  const seatsOut = []; // out here, for whoever is about (citizens.js); and what lights them
  const lampsOut = [];
  let streetMaterial = null;
  let streetscape = null;
  let countryLights = null; // what its lamps light, where that is worked out (lamps.js)
  /* The town's small things — café chairs, parasols, planters, benches,
     flower beds — drawn only when the camera is close enough to see them.
     From the farm the town is forty to fifty-five units off, behind fog
     that has eaten a third to two thirds of it, and a chair there is a few
     pixels the software rasteriser on CI still paid full price for: with
     the City Hall built, the worst-case frame reached 104,000 triangles
     against the 100,000 it is held to. At forty units the fog is a third of
     the way in, which is where a table stops being a table. */
  /* Everything here stands still, so each entry's box is measured once. */
  const TOWN_DETAIL = [];
  const TOWN_DETAIL_RANGE = 40;
  const addTownDetail = (object) => {
    object.updateMatrixWorld(true);
    TOWN_DETAIL.push({ object, box: new THREE.Box3().setFromObject(object) });
  };
  /* The town after dark: the lamps come on through dusk, and the shops'
     windows and the City Hall's — lit from inside all day, faintly — come
     up with them. */
  function syncTownNight(now) {
    if (!streetscape) return;
    streetscape.update(skyNight, now / 1000);
    const { lit } = streetscape.state();
    if (streetMaterial) streetMaterial.emissiveIntensity = 0.55 + lit * 0.9;
    if (civicBuilt) civicBuilt.materials.atlas.emissiveIntensity = 0.5 + lit * 1.0;
  }

  /* Out here nobody else keeps the leaves' clock, nor asks which trees are in
     the picture. */
  const COUNTRY_SIGHT = (rich?.sight ?? 64) + 2; // past the fog there is nothing to see
  function syncWild(cam) {
    paints.update({ hour: bridge.daySkyState().hour, night: skyNight, season: bridge.currentSeason(), now: performance.now(), wind: reducedMotion() ? 0 : 1 + stormNear() * 2 + galeBlows() * 3 });
    if (khoni && !town) {
      khoni.beyond.at(cam.position);
      khoni.beyond.haze(bridge.daySkyState().heaven.sun.alt, moonlight, scene.fog.color);
      khoni.beyond.update({ season: bridge.currentSeason(), night: skyNight, rain: sky2.rain, fog: scene.fog.color });
    }
    if (!wild) return;
    wild.sort(cam, COUNTRY_SIGHT);
    lawn?.sort(cam, bridge.currentSeason(), inCar ? { x: 1e6, z: 1e6 } : at);
    syncLamps(cam);
  }
  function syncTownDetail(from = camera.position, cam = camera, thin = undefined) {
    built?.look(cam, COUNTRY_SIGHT, thin, bridge.currentSeason());
    syncPatrol(from);
    for (const d of TOWN_DETAIL) d.object.visible = d.box.distanceToPoint(from) < TOWN_DETAIL_RANGE;
  }
  const streetSteps = [
    () => {
      const built = outThere.buildHighStreet({ units: SHOPFRONTS, anisotropy: textureAnisotropy() });
      built.object.traverse((o) => { if (o.material) o.material.toneMapped = false; });
      scene.add(casts(built.object));
      pave(built.object);
      SOLIDS.boxes.push(...built.solids);
      streetReport = built.report;
      streetMaterial = built.material;
      seatsOut.push(...built.chairs);
      built.detail.forEach(addTownDetail);
    },
    () => {
      const civic = outThere.buildCivic({ ...CIVIC, anisotropy: textureAnisotropy() });
      civic.object.traverse((o) => { if (o.material) o.material.toneMapped = false; });
      scene.add(casts(civic.object));
      pave(civic.object);
      SOLIDS.boxes.push(...civic.solids);
      SOLIDS.posts.push(...civic.posts);
      civic.detail.forEach(addTownDetail);
      seatsOut.push(...civic.benches.map((b) => ({ ...b, seats: 2, high: 0.49 })));
      civicBuilt = civic;
    },
    () => {
      const layout = streetscapeLayout();
      const street = outThere.buildStreetscape({ ...layout, anisotropy: textureAnisotropy() });
      lampsOut.push(...layout.lamps.map(({ x, z }) => ({ x, z, r: 4.4 })));
      countryLights = daylight?.lamps.plan(layout.lamps.map((l) => lampOf({ x: l.x, y: 3.1, z: l.z, globe: true }))) ?? null;
      if (countryLights) street.poolsOff();
      street.object.traverse((o) => { if (o.material) o.material.toneMapped = false; });
      scene.add(street.object);
      pave(street.object);
      SOLIDS.boxes.push(...street.solids);
      street.detail.forEach(addTownDetail);
      streetscape = street;
    },
    () => { buildPatrol().catch((err) => console.warn('farm: no police cars', err)); },
    // And the rooms seen through its windows, which are hung in its frames.
    () => { Object.keys(WINDOWED).forEach(makeShopWindow); },
  ];
  function buildStreet(steps = Infinity) {
    if (!outThere) return; // it will be, before she can be there
    try {
      for (let i = 0; i < steps && streetSteps.length; i += 1) streetSteps.shift()();
    } catch (err) {
      streetSteps.length = 0;
      console.warn('farm: the High Street did not build', err);
    }
  }
  /* One a turn, so that no frame has to wait for all of them. */
  const streetBuilt = mapOpened.catch((err) => console.warn('farm: nothing came of what is out there', err)).then(async () => {
    while (outThere && streetSteps.length) {
      await new Promise((done) => { setTimeout(done, 40); });
      buildStreet(1);
    }
  });

  const signed = Promise.all([dressed, streetBuilt]).then(() => {
    if (!outThere) return;
    const taken = [];
    const fingerposts = [];
    for (const j of JUNCTIONS) {
      const spot = signCorner(j.at, taken);
      if (!spot) { console.warn(`farm: no clear corner for the ${j.id} sign`); continue; }
      taken.push([spot.x, spot.z]);
      fingerposts.push({
        id: j.id, x: spot.x, z: spot.z, junction: j.at,
        arms: j.arms.map((a) => ({ label: SIGN_PLACES[a.to].label, to: a.to, ...leaving(a.route, j.at, a.dir) })),
      });
    }
    const boards = [];
    for (const w of WELCOME_ROADS) {
      const spot = boardSpot(w, taken);
      if (!spot) { console.warn(`farm: no clear verge for the ${w.id} board`); continue; }
      boards.push({ id: w.id, ...spot, title: 'Farm City', motto: 'Please drive carefully' });
    }
    const built = outThere.buildSigns({
      fingerposts, boards, groundAt: terrainHeight,
      anisotropy: textureAnisotropy(),
    });
    built.object.traverse((o) => { if (o.material) o.material.toneMapped = false; });
    scene.add(casts(built.object));
    SOLIDS.boxes.push(...built.solids);
    /* A fingerpost's arms reach 2.9 from the post and a tree's canopy is
       about 1.4 across from its trunk, so 4.5 keeps leaves off the arms. A
       board is 3.8 wide and faces the road, so 3.6 round its middle. */
    for (const f of fingerposts) SIGN_CLEARINGS.push({ x: f.x, z: f.z, r: 4.5 });
    for (const b of boards) SIGN_CLEARINGS.push({ x: b.x, z: b.z, r: 3.6 });
    signReport = {
      ...built.report,
      fingerposts: built.report.fingerposts.map((f, i) => ({
        ...f, junction: fingerposts[i].junction,
        arms: f.arms.map((a, k) => ({ ...a, to: fingerposts[i].arms[k].to })),
      })),
    };
  });

  /* -------------------------------------------------------------- */
  /* The villa's fountain                                              */
  /* -------------------------------------------------------------- */

  /* Built rather than loaded, for the plainest possible reason: no kit in
     the mirror has a fountain, and the villa's card has promised one since
     long before there was anywhere to stand and look for it. A basin, a
     plinth, an upper bowl and a disc of water — which at the distance this
     is seen from is a fountain.

     The water is a plain standard material, not the pond's shader. The
     pond's is a ShaderMaterial whose uniforms are bound to that mesh's own
     radial geometry and centre, so reusing it here would mean a second set
     of uniforms and a second centre to keep in step, for ripples on a disc
     two and a half metres across that is only ever seen from the far side
     of a turning circle. A still, slightly reflective surface is the honest
     trade, and it is recorded here rather than left to look like the pond
     shader failing to reach it. */
  /* On the forecourt, in the five units of gap between where the tarmac
     stops and where the villa's own collision box begins — and both of
     those had to be measured rather than eyeballed. The block is 13.5
     across by 10.2 deep at this scale, about twice what it looks, so the
     first placement had the fountain either inside the house or standing in
     the carriageway. The lane was shortened to make the room. */
  const FOUNTAIN = { x: 37.0, z: 1.2 };
  const FOUNTAIN_R = 1.5;
  {
    const ground = terrainHeight(FOUNTAIN.x, FOUNTAIN.z);
    const stone = new THREE.MeshStandardMaterial({
      name: 'fountain-stone', color: 0xbdb5a4, roughness: 0.85, metalness: 0, flatShading: true,
    });
    stone.toneMapped = false;
    const pool = new THREE.MeshStandardMaterial({
      name: 'fountain-water', color: 0x3f7fa6, roughness: 0.18, metalness: 0,
    });
    pool.toneMapped = false;

    const piece = (mesh, y) => {
      mesh.position.set(FOUNTAIN.x, ground + y, FOUNTAIN.z);
      scene.add(casts(mesh));
      return mesh;
    };
    const drum = (rTop, rBot, h) =>
      new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 12), stone);

    /* Tiered, and the tiers have to be told apart at a glance or it is a
       drum with a lid. The first proportions gave it an upper bowl half the
       width of the basin on a short plinth, which from the drive read as a
       parasol; the bowl is a third of the basin now and stands clear above
       it. */
    piece(drum(FOUNTAIN_R, FOUNTAIN_R + 0.1, 0.68), 0.34);   // the basin wall
    piece(new THREE.Mesh(new THREE.CircleGeometry(FOUNTAIN_R - 0.18, 16), pool), 0.60)
      .rotation.x = -Math.PI / 2;                            // the water in it
    piece(drum(0.26, 0.34, 1.35), 1.28);                     // the plinth
    piece(drum(0.52, 0.28, 0.2), 2.02);                      // the upper bowl
    piece(new THREE.Mesh(new THREE.CircleGeometry(0.44, 12), pool), 2.13)
      .rotation.x = -Math.PI / 2;                            // and water in that

    /* And a collider, because the first build had none and the car parked
       *inside* the basin — straight through the stonework and out the far
       side. A fountain is masonry; it stops things. Registered as one box
       on the same list the buildings use, so the walk, the drive and the
       foliage all learn about it at once. */
    SOLIDS.boxes.push({
      id: 'fountain',
      minX: FOUNTAIN.x - FOUNTAIN_R, maxX: FOUNTAIN.x + FOUNTAIN_R,
      minZ: FOUNTAIN.z - FOUNTAIN_R, maxZ: FOUNTAIN.z + FOUNTAIN_R,
      minY: ground, maxY: ground + 2.2,
    });
  }

  /* -------------------------------------------------------------- */
  /* The garage — where the stores are, and she can walk in            */
  /* -------------------------------------------------------------- */

  /* Placed here rather than in PROPS because it is not a prop: it arrives
     synchronously (nothing to fetch), it contributes five collision
     rectangles instead of one bounding box, and the scene keeps hold of its
     walls and roof so they can get out of the camera's way. Everything it
     needs to be positioned is a constant, so it is standing before the
     foliage scatter runs and takes its footprint into account like any
     other solid. */
  const garage = buildGarage(yardPaint);
  garage.object.position.set(GARAGE_AT.x, 0, GARAGE_AT.z);
  yard.add(casts(garage.object));

  /* Its walls, on the yard's ground plan. Khoni files them with its own when
     it is built (khoniBuilt below), so everything there that has to get round
     a wall sees a garage made of five of them. */
  const YARD_WALLS = [...WORKS];
  const wallsOf = (id, building, from) => {
    for (const w of building.walls) {
      YARD_WALLS.push({
        id,
        minX: w.minX + from.x, maxX: w.maxX + from.x,
        minZ: w.minZ + from.z, maxZ: w.maxZ + from.z,
        minY: 0, maxY: w.h ?? building.wallTop,
      });
    }
  };
  wallsOf('garage', garage, GARAGE_AT);

  /* The two rectangles the rest of the file asks about: where she is standing
     when she is indoors, and where the door is when she wants to be. */
  const GARAGE_IN = {
    minX: garage.inside.minX + GARAGE_AT.x, maxX: garage.inside.maxX + GARAGE_AT.x,
    minZ: garage.inside.minZ + GARAGE_AT.z, maxZ: garage.inside.maxZ + GARAGE_AT.z,
  };
  const GARAGE_DOOR = { x: garage.doorway.x + GARAGE_AT.x, z: garage.doorway.z + GARAGE_AT.z };

  function insideGarage(x, z) {
    return x > GARAGE_IN.minX && x < GARAGE_IN.maxX
      && z > GARAGE_IN.minZ && z < GARAGE_IN.maxZ;
  }

  /* The roof and the near walls, hidden while she is under them.

     This is the part of an enterable building that is actually hard, and it
     is a camera problem rather than a geometry one: the shot is the
     player's to orbit, so which wall is in the way changes from frame to
     frame and cannot be decided once at build time. Each shell piece knows
     the direction its outward face points, so the test is one dot product —
     a wall whose outward normal points back towards the camera is a wall the
     camera is looking at the outside of, and therefore the one between the
     camera and the room. Hiding exactly those leaves the far walls standing,
     which is what keeps the inside reading as a room rather than as a floor
     with furniture on it.

     Only ever visibility. The walls stay in SOLIDS the whole time, so a
     hidden wall still stops her — being able to walk out through a wall you
     cannot see would be a worse bug than not being able to see in. */
  /* Written against any building with a shell rather than against the garage,
     because the long house below wants exactly the same treatment and a second
     copy of the dot product would be a second place for the sign to be
     wrong. `at` is the building's origin; `building` is whatever buildGarage
     or buildLongHouse returned. */
  /* From behind her shoulder the camera is indoors when she is. */
  const fromAbove = () => !(hands.near > 0.5);
  function revealInterior(building, origin, showInside) {
    building.roof.visible = !showInside;
    for (const piece of building.shell) {
      if (!showInside) {
        piece.mesh.visible = true;
        continue;
      }
      /* `origin`, not `at` — which is what this argument was called first
         time round, and `at` is the farmer's own position two thousand
         lines up. It read correctly and meant something else. */
      const eye = townToYard(camera.position.x, camera.position.z);
      const toCamera = { x: eye.x - origin.x, z: eye.z - origin.z };
      piece.mesh.visible = piece.normal.x * toCamera.x + piece.normal.z * toCamera.z <= 0;
    }
  }

  /* -------------------------------------------------------------- */
  /* The long house — the building the livestock lives in              */
  /* -------------------------------------------------------------- */

  /* The toilet, the pig, the cow and the chickens, in one row down the right of
     the yard (longhouse.js), and put here for the same reasons the garage is: it
     is there at once, it is a dozen rectangles rather than one, and the scene
     keeps hold of its walls and roof so they can get out of the camera's way. */
  const longHouse = buildLongHouse(yardPaint);
  longHouse.object.position.set(LONG_AT.x, 0, LONG_AT.z);
  yard.add(casts(longHouse.object));
  wallsOf('longhouse', longHouse, LONG_AT);

  /* The gates between one part of the place and the next, which open by
     themselves for whoever comes. So they are in nobody's way, and not among
     what is. */
  const gates = yardGates(yardPaint);
  yard.add(casts(gates.group));
  /* And the one door in it, which is not for whoever comes: she is sent, and it
     shuts behind her (privy.js). */
  const privy = buildPrivy(yardPaint, { says: (what) => cry(what, ...yardToTown(PRIVY_FRONT.x + 1, PRIVY_FRONT.z)) });
  yard.add(casts(privy.leaf));
  let gatesAt = 0;
  function syncGates(now) {
    const dt = gatesAt ? Math.min((now - gatesAt) / 1000, 0.2) : 0; gatesAt = now;
    if (!town) return;
    gates.update(dt, [inCar || inside ? null : me(), ...(pens ? [...pens.pens.dog, ...pens.pens.cat].filter((o) => o.out).map((o) => o.b) : []), ...(raiders?.guests ?? []),
      ...town.people.visitors().map((p) => townToYard(p.x, p.z))]);
  }

  /* What the purchase buys, in the world rather than on a panel: straw, and hay
     in the manger. The building itself is there before that, swept and empty.
     Touched only when ownership actually changes. */
  let beddedDown = null;
  function syncLongHouse() {
    const owned = Boolean(bridge.getState().pasture);
    if (owned !== beddedDown) {
      beddedDown = owned;
      longHouse.bedding.visible = owned;
    }
    const { x, z } = me();
    revealInterior(longHouse, LONG_AT, insideLong(x, z) && fromAbove());
  }

  /* -------------------------------------------------------------- */
  /* What is in the garage                                              */
  /* -------------------------------------------------------------- */

  /* The stores, as objects on the floor rather than as a number on a panel.
     This is the whole reason the building is enterable: the Market tab can
     already tell you that you have eleven wheat, and a tab that tells you
     that is not a storehouse. Walking in and seeing the crop stacked against the
     back wall — and seeing the stacks shrink the week you sell up — is a
     different kind of knowing, and it is the one a farm game is for.

     How many go in a container, and how many containers a commodity may
     stack to, are presentation rather than simulation — the save's
     number is the truth and nothing here rounds it — but the ratio is what
     decides whether the garage reads as full or as empty at the point in the
     game where most players are standing. Three to a crate and six crates
     means a bay fills at eighteen, which a decent wheat run reaches and a
     first harvest does not. */
  const PER_CONTAINER = 3;
  const STOCK_STACK = 6;
  const storeroom = new THREE.Group();
  storeroom.name = 'stores';
  yard.add(storeroom);
  const bays = stores(yardPaint, { width: garage.width, depth: garage.depth }, STOCK_STACK).map(({ key, mesh, spots }) => {
    const m = new THREE.InstancedMesh(mesh.geometry, mesh.material, STOCK_STACK);
    m.name = mesh.name;
    spots.forEach(({ x, y, z }, i) => m.setMatrixAt(i, tmpMatrix.makeTranslation(GARAGE_AT.x + x, garage.floorY + y, GARAGE_AT.z + z)));
    m.computeBoundingSphere(); // with all of them there
    m.count = 0;
    storeroom.add(m); // no shadows: there is a roof over it all
    return { key, mesh: m };
  });
  /* The maize is as high in its crib as there is maize: thirty of it to the top,
     which is more than most people ever have by them. */
  const cobs = maizeCobs(yardPaint);
  yard.add(casts(cobs));
  /* And the hay as high as the time of year leaves it: made in the summer, and
     eaten all the winter. */
  const hay = haystacks(yardPaint);
  yard.add(casts(hay));
  const HAY_LEFT = { summer: 1, autumn: 0.92, winter: 0.62, spring: 0.34 };
  {
    const works = yardWorks(yardPaint, { vines: !rich?.plants });
    works.customDepthMaterial = paints.shade; // a vine in winter has no shadow of leaves
    yard.add(casts(works));
  }

  /* Full, they are two fifths of what the whole yard has in it to draw, in a
     building with one door. So they are only there for somebody who is inside,
     or who could see in. */
  const SEES_IN = 13;
  function storesFor(cam) {
    const { x, z } = me();
    const { x: u, z: v } = townToYard(cam.position.x, cam.position.z);
    storeroom.visible = insideGarage(x, z)
      || (garageDoors.open > 0 && v > GARAGE_DOOR.z - 0.5 && Math.hypot(u - GARAGE_DOOR.x, v - GARAGE_DOOR.z) < SEES_IN);
  }

  function syncStock() {
    const held = (key) => bridge.load.homeQty(key); // and not what she has out with her
    for (const { key, mesh } of bays) mesh.count = Math.min(STOCK_STACK, Math.ceil(held(key) / PER_CONTAINER));
    const maize = Math.min(1, held('corn') / 30);
    cobs.visible = maize > 0;
    cobs.scale.y = 0.12 + 0.88 * maize;
    hay.scale.y = HAY_LEFT[bridge.currentSeason()];
  }

  /* Its doors stand open for as long as it is light and somebody is at home, as
     they do all down the street; and at any hour for whoever comes to them, on
     foot or at the wheel. They are not in the way of anybody, then, and not
     among what is. And they do not shut on a car. */
  const COMES = 3.1;
  const DRIVES = 9;
  const garageDoors = { open: 1, at: 0, moving: false, shut: null };
  const byGarage = (p, far) => Math.hypot(p.x - GARAGE_DOOR.x, p.z - GARAGE_DOOR.z) < far;
  function doorsWanted() {
    const who = me();
    if (!inCar && (insideGarage(who.x, who.z) || byGarage(who, COMES))) return 1;
    const car = townToYard(carAt.x, carAt.z);
    if (carObject && (inCar ? byGarage(car, DRIVES) : byGarage(car, 2) && car.z > GARAGE_DOOR.z - CAR_SOLID.hz && car.z < GARAGE_DOOR.z + 1.4 + CAR_SOLID.hz)) return 1;
    return atHome() && bridge.daySkyState().heaven.sun.alt > -2 ? 1 : 0;
  }
  const barDoors = () => { if (garageDoors.shut) garageDoors.shut.box.x = garageDoors.open > 0.5 ? 1e6 : garageDoors.shut.x; };
  function syncDoors(now) {
    // Coming home, or waking up there, they are how they are.
    if (!town) { garageDoors.at = 0; return; }
    const dt = garageDoors.at ? Math.min((now - garageDoors.at) / 1000, 0.2) : 1e3;
    garageDoors.at = now;
    const want = doorsWanted();
    if (want === garageDoors.open) { garageDoors.moving = false; return; }
    if (!garageDoors.moving && dt < 1) cry(want ? 'unbolt' : 'iron', ...yardToTown(GARAGE_DOOR.x, GARAGE_DOOR.z));
    garageDoors.moving = true;
    const by = dt / (want ? 1.1 : 1.7);
    garageDoors.open = want ? Math.min(1, garageDoors.open + by) : Math.max(0, garageDoors.open - by);
    const k = garageDoors.open;
    garage.doors.open(k * k * (3 - 2 * k));
    barDoors();
  }

  function syncGarage(now) {
    const { x, z } = me();
    const car = townToYard(carAt.x, carAt.z);
    /* Backing in, whoever is looking is held up over the roof: so it is off, then,
       as it is for somebody looking down on her. */
    revealInterior(garage, GARAGE_AT, inCar ? !!town && insideGarage(car.x, car.z) && camera.position.y > garage.wallTop + 0.5 : insideGarage(x, z) && fromAbove());
    syncDoors(now);
    for (const leaf of garage.doors.leaves) leaf.visible = garage.shell[3].mesh.visible;
    syncStock();
    storesFor(camera);
  }

  /* -------------------------------------------------------------- */
  /* Foliage, instanced                                                */
  /* -------------------------------------------------------------- */

  /* A deterministic scatter rather than Math.random(): the same seed on every
     load means a screenshot taken today matches one taken tomorrow, which is
     the only way this step's own tests can assert on it, and the only way a
     bug report ("there's a bush growing out of the barrel") points at a
     reproducible spot rather than a re-roll. Same hash-and-mix shape as the
     terrain's valueNoise above, just walked forward as a stream instead of
     sampled by position — a standard mulberry32, small enough to read in
     five lines rather than pull in a library for. */
  function makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Where grass may not stand: the towns, and the footprint of anything solid.
     The farm's own yard was here once, and had its beds, paths and floors on
     this list. It is behind number 7 in Khoni now, and grass has grown over
     where it was.

     The building clearings used to be two hand-written circles — r = 1.7 at
     the farmhouse, r = 1.9 at the barn — which were roughly right for two
     buildings a third of their present size and wrong the moment those
     changed. They are SOLIDS now, the same measured footprints the farmer
     collides with, so a building that moves takes its clearing with it.
     That is only true if the props have landed before the scatter runs,
     which is what the `dressed` await below is for. */
  const FOLIAGE_CLEARANCE = 0.3; // how far back a tuft stands from a wall or a trunk
  function inFarmClearing(x, z) {
    /* The city square, for a different reason: nothing is wrong with the
       ground there, but the hillside fringe reaches thirteen units past the
       farm — to z -28, where the city starts at -22 — so it sowed pines
       between the buildings and turned the town back into a village with
       taller houses. The market and the two properties are all outside the
       fringe's own bounds and need no such line; the city is the one place
       that is in them. */
    /* Now the whole of the town's level ground rather than a circle round
       its square: the circle stopped at x 15, and High Street runs on to 37. */
    if (x >= TOWN_LEVEL.minX - 2 && x <= TOWN_LEVEL.maxX + 2
      && z >= TOWN_LEVEL.minZ - 2 && z <= TOWN_LEVEL.maxZ + 2) return true;
    for (const r of [PHARMACY_LEVEL, PLAZA_LEVEL]) {
      if (x >= r.minX - 2 && x <= r.maxX + 2 && z >= r.minZ - 2 && z <= r.maxZ + 2) return true;
    }
    const m = FOLIAGE_CLEARANCE;
    for (const b of SOLIDS.boxes) {
      if (x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m) return true;
    }
    for (const p of SOLIDS.posts) {
      if (Math.hypot(x - p.x, z - p.z) <= p.r + m) return true;
    }
    // Grass does not grow in the pond, and the margin keeps a tuft from
    // standing in the shallows at the bank either.
    if (inPondFootprint(x, z, 0.1)) return true;
    return false;
  }

  /* Rejection sampling over a box, kept to whatever the caller decides counts
     as open ground — grass wants the flat farm itself, the tree fringe below
     wants the hillside just past it. Capped by attempts rather than trusting
     the count to land: a farm this cluttered can reject a lot of candidates
     before finding open ground, and an unlucky seed must still terminate. */
  function scatterPoints(rng, count, xMin, xMax, zMin, zMax, accept) {
    const points = [];
    let attempts = 0;
    const maxAttempts = count * 50;
    while (points.length < count && attempts < maxAttempts) {
      attempts += 1;
      const x = xMin + rng() * (xMax - xMin);
      const z = zMin + rng() * (zMax - zMin);
      if (accept(x, z)) points.push({ x, z });
    }
    return points;
  }

  /* Software rendering is the same signal the post-processing budget below
     reads before drawing anything: measuring cost is not free, and a machine
     that has already said it cannot afford the effects chain is not a
     machine to spend extra instances on either (rendererIsSoftware is a
     function declaration, hoisted, so it can be called here even though it
     is written further down with the budget it was built for). This is the
     "LOD" a kit of single-detail low-poly models can actually offer: there is
     no simpler mesh to fall back to per species, only fewer of them. */
  const FOLIAGE_SCALE = rendererIsSoftware() ? 0.4 : 1;

  const instMatrix = new THREE.Matrix4();
  const instScale = new THREE.Vector3();
  const Y_UP = new THREE.Vector3(0, 1, 0);

  /* One species, scattered and built. `accept` decides where it may stand;
     everything else — the random height within heightRange, the random spin,
     the shared transform across a multi-mesh model's parts — is the same
     regardless of what or where. Async because the model has to be fetched,
     and fire-and-forget for the same reason dress() is: nothing here should
     hold up a scene that is otherwise ready to play. */
  /* `shadowing` is a per-species choice, not a global one, and the numbers
     behind it are worth writing down. A grass tuft is 132 triangles and
     there are 540 of them; grass_large is 224 and there are 170. Letting
     them into the shadow map costs 109,360 triangles a frame to draw
     shadows the size of a thumbnail, under blades that are themselves a
     thumbnail — the one place in this scene where a shadow genuinely does
     not read. The hillside fringe is the opposite case: 48 trees, 8,024
     triangles between them, each one big enough that a missing shadow
     would be noticed on the slope. So grass receives and does not cast;
     the trees do both. */
  /* `tint` and `tintSpread` are what stop a scatter reading as a scatter.

     A field of ground cover in which every blade is the same colour is the
     giveaway that a computer put it there — real ground cover varies blade
     to blade, and at 540 of them the eye reads the variation long before it
     reads any single tuft. `tint` recolours the species for this scatter
     only, on a clone, so the same model placed by hand elsewhere keeps the
     colour its file gives it; `tintSpread` then jitters each instance
     around that on the same deterministic rng everything else here uses, so
     today's screenshot still matches tomorrow's.

     Grass needs the tint as well as the spread. Corrected to the colour its
     own file asks for (see assets.js), the Nature Kit's grass is a light
     mint — a fine colour for a plant, a strange one for the ground of a
     farm, and it sat on the terrain looking like a different material
     entirely. This brings it into the same family as the ground it grows
     out of, which is a decision about this scene rather than a correction
     to the kit, and is why it lives here and not in assets.js. */
  /* Trunks the scatter has planted, held here rather than pushed straight
     onto SOLIDS, and the reason is determinism.

     The scatters run concurrently under one Promise.all, and some of their
     `accept` predicates read SOLIDS — inFarmClearing is where grass decides
     it may not grow through a wall. Register a tree the moment it is placed
     and the farm's whole layout starts depending on which of eight async
     scatters happened to resolve first, which is the one thing a seeded
     scatter exists to rule out. So they are collected as they are drawn and
     published in one go below, once every scatter has finished asking. */
  const scatteredTrunks = [];

  async function scatterInstanced(
    id, count,
    { heightRange, seed, bounds, accept, shadowing = casts, tint, tintSpread = 0, blocks },
  ) {
    const n = Math.round(count * FOLIAGE_SCALE);
    if (n <= 0) return [];
    const grown = wild && WILD[id];
    const { meshes, height: authoredHeight } = grown ? { meshes: [null], height: 1 } : await loadMeshes(id);
    if (!authoredHeight || meshes.length === 0) return [];

    const rng = makeRng(seed);
    const points = scatterPoints(rng, n, bounds.xMin, bounds.xMax, bounds.zMin, bounds.zMax, accept);

    /* One transform per point, computed once and shared by every primitive of
       this model — a tree's trunk and its canopy are separate meshes with
       separate materials, each becoming its own InstancedMesh below, and a
       fresh random rotation drawn per primitive instead of per point would
       land the trunk one way and the canopy another. Caught reading this
       code before it was ever run, not after. */
    const transforms = points.map((p) => {
      const [lo, hi] = heightRange;
      const h = lo + rng() * (hi - lo);
      /* Drawn from the same rng stream as the height and the spin, and
         drawn whether or not this species asked for a spread, so that
         turning the spread on does not silently re-roll every position
         that came after it. */
      const jitter = 1 + (rng() - 0.5) * 2 * tintSpread;
      return {
        position: new THREE.Vector3(p.x, terrainHeight(p.x, p.z) - 0.08, p.z),
        quaternion: new THREE.Quaternion().setFromAxisAngle(Y_UP, rng() * Math.PI * 2),
        scale: h / authoredHeight,
        shade: new THREE.Color(jitter, jitter, jitter * (1 - (rng() - 0.5) * tintSpread)),
      };
    });

    const instances = [];
    if (grown) for (const { position, scale } of transforms) growWild(id, position.x, position.y, position.z, scale);
    for (const { geometry, material } of grown ? [] : meshes) {
      // Arrives after the scene-wide tone-mapping opt-out pass below, so —
      // like every other prop loaded after the scene stands — it opts out
      // for itself. See that pass for why only the sky wants ACES.
      material.toneMapped = false;
      /* Cloned only when this scatter actually recolours the species, so
         the shared material — and every other placement of the same model —
         is left exactly as the file defined it in every other case. */
      const instMaterial = windify(tint ? material.clone() : material);
      if (tint) instMaterial.color.copy(tint);
      const mesh = new THREE.InstancedMesh(geometry, instMaterial, transforms.length);
      transforms.forEach((t, i) => {
        instMatrix.compose(t.position, t.quaternion, instScale.setScalar(t.scale));
        mesh.setMatrixAt(i, instMatrix);
        if (tintSpread) mesh.setColorAt(i, t.shade);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      /* The default bounding sphere is the geometry's own — sized for one
         blade of grass at the origin, not the scatter of a few hundred across
         the whole farm. Left alone, that is not a smaller optimisation, it is
         wrong: the renderer culls the whole InstancedMesh against a sphere
         that never moves with the instances, so it either never culls (the
         tiny sphere still overlaps the frustum near the origin) or vanishes
         outright the moment the camera looks anywhere else. computeBoundingSphere
         on an InstancedMesh knows about every instance's matrix and fixes
         both. */
      mesh.computeBoundingSphere();
      scene.add(shadowing(mesh));
      instances.push(mesh);
    }
    /* A collider per trunk, for the species that asked for one. Same shape
       addSolid gives a hand-placed tree, and the same TRUNK_FRACTION of the
       drawn height — a scattered pine and a planted one are the same tree,
       and the player has no way of telling which is which.

       Only trees ask. Grass, bushes and the small rocks stay passable on
       purpose; see the note by the scatter calls for the measurements that
       decided where that line falls. */
    if (blocks === 'trunk') {
      for (const t of transforms) {
        const height = authoredHeight * t.scale;
        scatteredTrunks.push({
          id, x: t.position.x, z: t.position.z,
          r: height * TRUNK_FRACTION, height,
        });
      }
    }

    // Read by the tests, which have no other way to ask a canvas how many
    // grass tufts it just decided to draw.
    foliageCounts[id] = transforms.length;
    // Handed back so a caller — winter's grass, in syncSeason — can hide
    // exactly the meshes this call created, instead of hunting the scene
    // graph for them after the fact.
    return instances;
  }

  const foliageCounts = {};

  const FARM_BOUNDS = { xMin: FARM_LEFT - 0.5, xMax: FARM_RIGHT + 0.5, zMin: FARM_NORTH - 0.5, zMax: FARM_SOUTH + 0.5 };
  const onFarmGround = (x, z) => !inFarmClearing(x, z) && nearestOnAnyRoad(x, z).distance > ROAD_WIDTH / 2 + 0.7 && !(x > 1.2 && x < 7.2 && z > 3.2 && z < 9.7);

  /* A fringe of trees on the hillside just past the farm, so the transition
     from flat ground to hill is not a bare green slope — the gap left after
     the camera opened up onto the horizon in step 6. terrainHeight is 0
     exactly on the flat farm and only departs from it once a point is
     genuinely on the rise, which is a free, already-computed "is this the
     hill" test rather than a new one traced by hand. */
  const HILL_BOUNDS = { xMin: FARM_LEFT - 13, xMax: FARM_RIGHT + 13, zMin: FARM_NORTH - 13, zMax: FARM_SOUTH + 13 };

  /* Nothing on the hillside may stand where the camera does. This was not a
     rule before and did not need to be: the camera used to sit 1.6 units
     past the southern fence, barely into the transition band, where the
     ground has not risen enough for onHillside's own height test to let a
     tree through at all. Enlarging the farm pulled the camera back to about
     five units out — the full width of the ramp — and the first render after
     that had a pine growing up the middle of the frame a unit in front of
     the lens, with half the farm behind it.

     Read off camera.position rather than recomputed from CAM_BACK, so it is
     the answer for wherever the shot actually ends up rather than for where
     this file last said it should be. Safe to read here because the scatter
     is gated behind `dressed` and so runs well after the camera section
     below has aimed it. The radius is the orbit controls' own minDistance,
     which is the closest a player can pull in: inside that, a tree is not
     scenery, it is a blindfold. */
  const CAMERA_CLEARANCE = 5;
  const clearOfCamera = (x, z) =>
    Math.hypot(x - camera.position.x, z - camera.position.z) > CAMERA_CLEARANCE;
  /* ...and nothing may stand in the road, which is the same rule one step
     further out. The hillside fringe's own bounds stop short of the market,
     but they cover the first dozen metres the road climbs through, and a
     pine in the carriageway is worse than a pine in front of the lens: one
     spoils a screenshot, the other is a tree the car drives into. */
  const onHillside = (x, z) =>
    Math.abs(terrainHeight(x, z)) > 0.15 && !inFarmClearing(x, z)
    && clearOfCamera(x, z) && trunkOffRoad(x, z) && clearOfSigns(x, z);

  /* The corridor the road runs through, which is everything the drive is
     seen against. Wider than the road by a good margin on both sides, and
     clipped to the terrain so nothing is scattered past the edge of the
     world. */
  const ROADSIDE_BOUNDS = {
    xMin: -14, xMax: 38, zMin: FARM_SOUTH, zMax: 46,
  };
  /* Trees stand well back. TREE_SETBACK is the number that decides whether
     the road feels like a lane through woods or a slalom: a trunk is a solid
     the car stops dead against, so the margin has to leave room to drift
     wide on a bend without ending the drive. */
  /* Comfortably past TRUNK_ROAD_SETBACK, which is the hard floor — this one
     is a look rather than a limit, and the look wants more room than the car
     strictly needs. Checked against it rather than left to coincidence. */
  const TREE_SETBACK = Math.max(ROAD_WIDTH / 2 + 4.5, TRUNK_ROAD_SETBACK);
  const VERGE_SETBACK = ROAD_WIDTH / 2 + 1.2;
  const nearRoute = (x, z) => nearestOnAnyRoad(x, z).distance;
  const notAtMarket = (x, z) => Math.hypot(x - MARKET.x, z - MARKET.z) > MARKET_RADIUS;
  const byTheRoad = (x, z) => {
    const d = nearRoute(x, z);
    return d > TREE_SETBACK && d < 26 && !inFarmClearing(x, z) && notAtMarket(x, z)
      && clearOfSigns(x, z);
  };
  // Low things may come closer — a bush at the verge is scenery, not a wall.
  const byTheVerge = (x, z) => {
    const d = nearRoute(x, z);
    return d > VERGE_SETBACK && d < 14 && !inFarmClearing(x, z) && notAtMarket(x, z);
  };

  /* The two grass populations' own InstancedMeshes, collected as they land —
     syncSeason hides them under snow rather than styling grass blades that
     have no winter texture to switch to. Trees stay off this list on
     purpose: bare branches read as winter well enough on their own, and the
     kit has no snow variant for them either (checked, not assumed — see
     docs/ART_BIBLE.md). */
  const grassMeshes = [];
  /* Sorted into near, far and out of the picture before each one is drawn,
     whichever camera it is for: see meadow.js. */
  const meadows = [];
  scene.onBeforeRender = (_, __, cam) => { for (const m of meadows) m.sort(cam); };
  function sow(meshes) {
    const all = hideIfWinter(meshes.flatMap((mesh) => {
      const m = meadow(mesh);
      scene.add(catches(m.far));
      meadows.push(m);
      return [mesh, m.far];
    }));
    grassMeshes.push(...all);
  }

  // Grass fetched mid-winter should not flash in green before the next
  // syncSeason tick catches it — same reason the fall companion loader
  // below checks the season itself rather than waiting to be told.
  function hideIfWinter(meshes) {
    if (bridge.currentSeason() === 'winter') meshes.forEach((m) => { m.visible = false; });
    return meshes;
  }

  /* Collected so a test can wait on all of it finishing rather than on a
     fixed delay, and so a page that never got a network reply still resolves
     rather than leaving a caller waiting on a promise that was never going to
     settle — every call is already caught above.

     Gated behind `dressed` because inFarmClearing now asks SOLIDS where the
     buildings are, and SOLIDS is filled by the props landing. Scattering
     first would sow the grass against an empty list and grow it through the
     farmhouse; the props have to be standing before the ground around them
     can be read. The cost is that grass arrives a beat after the buildings
     rather than alongside them, which is the same order it would arrive in
     anyway on a cold cache.

     The counts went up with the ground. They are absolute numbers, not a
     density, so leaving them alone while the farm grew two and a half times
     would have thinned the grass to two-fifths of what step 7 tuned by eye;
     these are the old numbers scaled by the new area, which keeps the farm
     looking as planted as it did. */
  const foliageReady = signed.then(() => Promise.all([
    // Where there is a lawn it is only the longer sort that is put about by hand.
    wild ? [] : scatterInstanced('nature/grass', 540, {
      heightRange: [0.22, 0.34], seed: 1, bounds: FARM_BOUNDS, accept: onFarmGround,
      shadowing: catches, tintSpread: 0.22,
    }).then(sow)
      .catch((err) => console.warn('farm: grass did not load', err)),

    scatterInstanced('nature/grass_large', 170, {
      heightRange: [0.34, 0.5], seed: 2, bounds: FARM_BOUNDS, accept: onFarmGround,
      shadowing: catches, tintSpread: 0.22,
    }).then(sow)
      .catch((err) => console.warn('farm: grass_large did not load', err)),

    /* The hillside fringe grew too, and not only in number: at 2.1 to 3.1 it
       was shorter than the orchard it stands behind, which read as the hill
       being nearer than it is. Now it is the taller population, as a
       treeline seen across a field should be. */
    scatterInstanced('nature/tree_default', 26, {
      heightRange: [3.6, 5.2], seed: 10, bounds: HILL_BOUNDS, accept: onHillside,
      tintSpread: 0.16, blocks: 'trunk',
    }).catch((err) => console.warn('farm: hillside trees did not load', err)),

    scatterInstanced('nature/tree_pineDefaultA', 22, {
      heightRange: [4.4, 6.6], seed: 11, bounds: HILL_BOUNDS, accept: onHillside,
      tintSpread: 0.16, blocks: 'trunk',
    }).catch((err) => console.warn('farm: hillside pines did not load', err)),

    /* Countryside along the road. The hillside fringe above stops thirteen
       units past the farm, which was the whole world until this step; from
       the driving seat the far half of the route crossed a bare green table,
       and nothing says "you are moving" less than an empty plane.

       Scattered in a corridor either side of the route rather than over the
       whole map: these are what the drive is seen against, so they are only
       worth placing where the drive can see them. Kept out of the
       carriageway by the same offRoad the fringe uses, with a wider margin —
       a tree at the kerb of a road you take at twelve units a second is a
       tree you hit. */
    scatterInstanced('nature/tree_default', 30, {
      heightRange: [3.4, 5.0], seed: 20, bounds: ROADSIDE_BOUNDS, accept: byTheRoad,
      tintSpread: 0.18, blocks: 'trunk',
    }).catch((err) => console.warn('farm: roadside trees did not load', err)),

    scatterInstanced('nature/tree_pineDefaultA', 26, {
      heightRange: [4.2, 6.4], seed: 21, bounds: ROADSIDE_BOUNDS, accept: byTheRoad,
      tintSpread: 0.18, blocks: 'trunk',
    }).catch((err) => console.warn('farm: roadside pines did not load', err)),

    scatterInstanced('nature/plant_bush', 34, {
      heightRange: [0.5, 0.9], seed: 22, bounds: ROADSIDE_BOUNDS, accept: byTheVerge,
      tintSpread: 0.14,
    }).catch((err) => console.warn('farm: roadside bushes did not load', err)),

  ]).then((meshes) => {
    /* Every trunk the scatter planted, handed to the collision system in one
       go now that no scatter is still asking SOLIDS where it may stand.

       This is where a hundred-odd trees stopped being scenery. They were
       drawn and never registered, so the hillside and both verges were
       walk-through and drive-through from the day they were sown — the
       setbacks above were already written as though a trunk would stop the
       car, which is how long the gap had been there in intent before it was
       closed in fact.

       Pushed rather than assigned, because the hand-placed trunks are
       already on this list and both kinds are the same thing to everything
       downstream. */
    SOLIDS.posts.push(...scatteredTrunks);
    if (wild) {
      for (const t of hedgerows({ from: TERRAIN_HALF + 2, to: Math.min(150, COUNTRY_SIGHT), clear: (x, z) => !(x > 0 && Math.abs(z - 29) < 6) })) {
        growWild({ round: 'nature/tree_default', pine: 'nature/tree_pineDefaultA', bush: 'nature/plant_bush' }[t.kind], t.x, terrainGridHeight(t.x, t.z) - 0.1, t.z, t.kind === 'bush' ? 1.5 : t.h);
      }
      sowLawn();
    }
    if (wild) { scene.add(wild.build()); wild.group.traverse((o) => { if (o.material) o.material.toneMapped = false; }); }
    return meshes;
  }));

  /* -------------------------------------------------------------- */
  /* Seasons — the calendar script.js already keeps, read here once     */
  /* a day rather than driving a second clock of its own                */
  /* -------------------------------------------------------------- */

  // Repaint and re-dress only on the day the season actually turns, not
  // every frame — the same guard plotSignature uses to gate buildPlotCell.
  let lastSeason = null;

  function syncSeason() {
    const season = bridge.currentSeason();
    if (season === lastSeason) return;
    lastSeason = season;

    applySeasonToTerrain(season);
    applySeasonToPondBank(season);

    const showFall = season === 'autumn';
    for (const { base, fall } of orchardTrees) {
      base.visible = !showFall;
      fall.visible = showFall;
    }

    // Grass has no winter texture of its own to switch to — see
    // grassMeshes' own comment — so winter hides it instead of drawing a
    // summer-green tuft through ground that just went white around it.
    const hideGrass = season === 'winter';
    for (const mesh of grassMeshes) mesh.visible = !hideGrass;
  }

  /* -------------------------------------------------------------- */
  /* Weather — rain, building in on the hurricane's own forecast       */
  /* -------------------------------------------------------------- */

  // Halved on the software path for the same reason PEN_CAP and
  // FOLIAGE_SCALE are: swiftshader/llvmpipe pays for every instance drawn,
  // not just every one visible, and this scene already has plenty of those.
  const RAIN_COUNT = rendererIsSoftware() ? 150 : 500;
  /* Not the whole farm any more. Rain is the one scattered thing that has no
     business covering ground the camera cannot see: a drop seeded twelve
     units behind the barn is paid for on every frame and never appears in
     one. Before the enlargement the farm and the view were close enough in
     size that the distinction did not arise; now the farm is twenty-five
     units across and the default shot holds about ten of them, so the box
     is drawn around the camera's own subject instead. Same drop count over
     a smaller area, which is also the only reason the rain did not thin out
     to drizzle when the ground grew. */
  const RAIN_HALF = 11;
  const RAIN_BOUNDS = {
    xMin: VIEW_CX - RAIN_HALF, xMax: VIEW_CX + RAIN_HALF,
    zMin: -RAIN_HALF, zMax: RAIN_HALF,
  };
  const RAIN_TOP = 6.5;
  const RAIN_FLOOR = -0.15;
  const RAIN_FALL_SPEED = 11; // units/sec

  /* A stretched box, not a sprite: no texture to load, and it reads as a
     falling streak from any angle this camera reaches, where a flat quad
     turned edge-on to the camera would vanish the way the selection marker's
     first, flat attempt did. Unlit and additive-ish translucency, the same
     toneMapped opt-out every other unlit material here uses, so rain never
     dims with the storm's own light drop — the drop already reads in how
     much of it there is. */
  const rainGeo = new THREE.BoxGeometry(0.02, 0.35, 0.02);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xcfe3ee, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  rainMesh.visible = false;

  /* Seeded once, like every other scatter in this file — makeRng and the
     same "rebuild on change" spirit, not scatterPoints itself, since rain
     wants a free column anywhere in the box rather than rejection-sampled
     open ground. x and z never move once picked; only y falls and wraps,
     which is what keeps a computeBoundingSphere taken once, right after
     these initial matrices are set, valid for the rest of the game — the
     drops never leave the box it was measured from. */
  const rainRng = makeRng(99);
  const rainDrops = Array.from({ length: RAIN_COUNT }, () => ({
    x: RAIN_BOUNDS.xMin + rainRng() * (RAIN_BOUNDS.xMax - RAIN_BOUNDS.xMin),
    z: RAIN_BOUNDS.zMin + rainRng() * (RAIN_BOUNDS.zMax - RAIN_BOUNDS.zMin),
    y: RAIN_FLOOR + rainRng() * (RAIN_TOP - RAIN_FLOOR),
    speed: RAIN_FALL_SPEED * (0.85 + rainRng() * 0.3),
  }));
  rainDrops.forEach((drop, i) => {
    tmpMatrix.compose(tmpPos.set(drop.x, drop.y, drop.z), tmpQuat.set(0, 0, 0, 1), tmpScale.set(1, 1, 1));
    rainMesh.setMatrixAt(i, tmpMatrix);
  });
  rainMesh.instanceMatrix.needsUpdate = true;
  rainMesh.computeBoundingSphere();
  scene.add(rainMesh);

  // The clock the fall loop below advances by, in real elapsed seconds
  // rather than a fixed per-frame step — the same reasoning poseFarmer and
  // the water shader already time themselves by `now` instead of by tick.
  let rainLastNow = null;
  // Read back by the tests, the same way foliageCounts is: the honest
  // question of how many columns are actually falling right now, rather
  // than a re-derivation of the ramp formula at assertion time.
  let rainActiveCount = 0;
  let rains = null; // the same thing where there is a card to do it properly (rain.js)

  function syncWeather(now) {
    const proximity = stormNear();
    if (rains) {
      const snow = sky2.snow;
      rains.update({ rain: inside ? 0 : sky2.rain, wet: inside ? 0 : sky2.wet, snow, now, wind: 1 + proximity * 2, still: reducedMotion() });
      return;
    }
    rainMesh.visible = proximity > 0;
    if (proximity <= 0) {
      rainLastNow = null; // next storm starts clean, not with a huge dt
      rainActiveCount = 0;
      return;
    }

    const dt = rainLastNow === null ? 0 : Math.min((now - rainLastNow) / 1000, 0.1);
    rainLastNow = now;

    /* How many of the seeded columns are actually falling, out of the
       fixed pool above — proximity itself, not a curve of its own, so the
       rain thickens across exactly the three days the forecast in
       updateHurricane already warns across. The *1.4 lets it reach full
       density a little before the hurricane actually lands rather than
       right on the doorstep. */
    const active = Math.min(RAIN_COUNT, Math.round(RAIN_COUNT * Math.min(proximity * 1.4, 1)));
    rainActiveCount = active;

    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const drop = rainDrops[i];
      const falling = i < active;
      if (falling) {
        drop.y -= drop.speed * dt;
        if (drop.y < RAIN_FLOOR) drop.y += RAIN_TOP - RAIN_FLOOR;
      }
      tmpPos.set(drop.x, drop.y, drop.z);
      // Idle columns are scaled to nothing rather than left out of the
      // instance count: RAIN_COUNT is fixed at construction, so "how many
      // are falling" has to be told through the matrices already there.
      tmpScale.setScalar(falling ? 1 : 0);
      tmpMatrix.compose(tmpPos, tmpQuat.set(0, 0, 0, 1), tmpScale);
      rainMesh.setMatrixAt(i, tmpMatrix);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
  }

  /* -------------------------------------------------------------- */
  /* Sky — a real atmospheric dome, not a flat colour                  */
  /* -------------------------------------------------------------- */

  /* Preetham's scattering model, the same one most engines reach for —
     given nothing but where the sun is, it produces the warm horizon band
     at dusk and the deep blue overhead at noon on its own, which is the
     whole reason to use it instead of hand-tuning a third gradient to sit
     alongside BG_STOPS and HEMI_SKY_STOPS above. Scaled to sit well inside
     the camera's far plane (200) and outside anywhere the orbit camera can
     reach (its own maxDistance tops out at 26 from a target near the
     origin), so it always fills the background with no visible edge. Grown
     from 80 along with everything else: at that size the dome's own wall
     would have stood inside the terrain, which now reaches 46 units out. */
  const sky = new Sky();
  sky.scale.setScalar(130);
  scene.add(sky);
  sky.material.uniforms.turbidity.value = 3;
  sky.material.uniforms.rayleigh.value = 1.2;
  sky.material.uniforms.mieCoefficient.value = 0.006;
  sky.material.uniforms.mieDirectionalG.value = 0.8;

  /* The sky tone-maps itself now, rather than asking the renderer to do it,
     and the bug that forced this is a good illustration of why "it looked
     fine when I checked" is not the same as "it is right".

     Sky.js ends its fragment shader with `#include <tonemapping_fragment>`,
     and that chunk compiles to nothing unless three.js has defined
     TONE_MAPPING for the program. three.js defines it only when rendering to
     the canvas: render into a *render target* and tone mapping is switched
     off. So wherever the sky was drawn into one it was not tone-mapped at
     all, and Sky.js's unclamped radiance clipped to flat white. Measured
     rather than guessed — the same sky pixel read (208, 220, 226) drawn
     straight to the canvas and (255, 255, 255) through one.

     Doing it here means the answer stops depending on where it is drawn. The curve is three.js's own ACES — the Hill fit it uses
     for ACESFilmicToneMapping, its 0.6 exposure normalisation included —
     under private names, so that the renderer's own copy, which it still
     prepends on the direct path, cannot collide with it. toneMapped goes
     off for the same reason: this material has now done the job once and
     three.js must not do it again. */
  /* Clouds, in the sky's own shader.

     Until this, the 3D dome was the one part of the frame with nothing in
     it: a clean Preetham gradient across the top quarter of the picture,
     under a 2D sky strip that has had drifting clouds since the first
     version. That is the largest single area of the screen and it was the
     emptiest.

     Projected, not marched and not modelled. The view direction is already
     in scope here, so bending it onto a shell overhead (see farmClouds for
     which bend, and why the obvious one is wrong for this camera) gives
     coordinates that fbm turns into a cloudscape with the right perspective
     for free — the shell crowds toward the horizon exactly as real cover
     does. Two fbm samples, the second offset toward the sun, give the
     shading: where the cloud is thicker in the sun's direction than it is
     here, here is underneath it. That is not a physical model of
     scattering, but it is the thing scattering looks like, and it costs one
     extra noise lookup rather than a march.

     Mixed in *after* the tone map, in display space, which is the whole
     reason the tone mapping moved into this shader. Sky.js outputs
     unclamped radiance: a cloud painted at 1.0 into a sky sitting at 9.0
     would have come out as a dark smudge.

     Cover is driven by the same hurricane forecast that dims the sun and
     thickens the rain, so the sky fills in over the three days before a
     storm and clears after it. Nothing new had to be invented to tell it
     about the weather. */
  const SKY_EXPOSURE = renderer.toneMappingExposure;
  const skyUniforms = {
    farmSkyExposure: { value: SKY_EXPOSURE },
    farmCloudTime: { value: 0 },
    farmCloudCover: { value: 0 },
    farmCloudLight: { value: 1 },
    farmCloudSun: { value: new THREE.Color(0xfff3d6) },
    farmBlueHour: { value: 0 },
    farmMoonlit: { value: 0 },
    farmNight: { value: 0 },
    farmSunset: { value: new THREE.Vector2() },
  };
  /* Five octaves of fbm where there is a GPU, three where there is not.
     The sky is a quarter of the frame, so this is the one shader in the
     scene whose cost scales with how much of it you can see. */
  const CLOUD_OCTAVES = shadowsAfforded ? 5 : 3;
  /* And a machine with a graphics card has a sky worked out from the air, and
     all its light from that (daylight.js). */
  const daylight = rich ? buildDaylight(renderer, rich, { sun }) : null;
  const heavens = buildHeavens({ clouds: skyUniforms, octaves: CLOUD_OCTAVES, hides: daylight && { shape: CLOUD_HIDES, uniforms: daylight.clouds.uniforms } });
  scene.add(heavens.group);
  rains = daylight && buildRain(rich.rain, { wet: paints.surfaces.wet, light: daylight.uniforms, lamps: rich.lamps, air: daylight });
  if (rains) scene.add(rains.group);
  if (daylight) {
    sky.material = daylight.dome;
    scene.add(daylight.probe, daylight.wide, daylight.wide.target);
    daylight.adopt(heavens.group);
  }
  sky.material.toneMapped = false;
  if (!daylight) sky.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyUniforms);
    const lit = shader.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      `gl_FragColor.rgb = farmSkyToneMap( gl_FragColor.rgb );
        gl_FragColor.rgb = farmEvening( gl_FragColor.rgb, direction, vSunDirection );
        gl_FragColor.rgb = farmClouds( gl_FragColor.rgb, direction, vSunDirection );`,
    ).replace(
      'smoothstep( sunAngularDiameterCos, sunAngularDiameterCos + 0.00002, cosTheta )',
      `smoothstep( ${Math.cos(DISC).toFixed(7)}, ${(Math.cos(DISC) + 0.00002).toFixed(7)}, cosTheta )`,
    );
    shader.fragmentShader = `
      #define FARM_CLOUD_OCTAVES ${CLOUD_OCTAVES}
      uniform float farmSkyExposure;
      uniform float farmCloudLight;
      uniform float farmBlueHour;
      uniform float farmMoonlit;
      uniform float farmNight;
      uniform vec2 farmSunset; // how much of one there is, and how early in it
      uniform vec3 farmCloudSun;
      ${CLOUD_SHAPE}
      vec3 farmRRTAndODTFit( vec3 v ) {
        vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
        vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
        return a / b;
      }
      vec3 farmSkyToneMap( vec3 color ) {
        const mat3 inputMat = mat3(
          vec3( 0.59719, 0.07600, 0.02840 ),
          vec3( 0.35458, 0.90834, 0.13383 ),
          vec3( 0.04823, 0.01566, 0.83777 )
        );
        const mat3 outputMat = mat3(
          vec3(  1.60475, -0.10208, -0.00327 ),
          vec3( -0.53108,  1.10813, -0.07276 ),
          vec3( -0.07367, -0.00605,  1.07602 )
        );
        color *= farmSkyExposure / 0.6;
        color = inputMat * color;
        color = farmRRTAndODTFit( color );
        color = outputMat * color;
        return clamp( color, 0.0, 1.0 );
      }

      /* What the dome's model of the air leaves out, once the sun is low.

         Going down, it lights the dust along the horizon: gold, then orange,
         then a dull red, most of it under the sun itself and a little pink
         opposite. After that the light that is left comes from high up, so the
         sky is blue again and deepest overhead, which is the blue hour. And
         then it is night, which is not black and not the grey the model has
         for it either; a full moon lifts it by about as much again. */
      vec3 farmEvening( vec3 sky, vec3 dir, vec3 sunDir ) {
        float up = clamp( dir.y, 0.0, 1.0 );
        float toward = 0.5 + 0.5 * dot( normalize( dir.xz + 1e-5 ), normalize( sunDir.xz + 1e-5 ) );
        vec3 night = mix( vec3( 0.0105, 0.0150, 0.0330 ), vec3( 0.0045, 0.0075, 0.0225 ), pow( up, 0.45 ) );
        night += vec3( 0.0090, 0.0140, 0.0310 ) * farmMoonlit * ( 1.25 - 0.6 * up );
        sky = mix( sky, night, farmNight );
        vec3 blue = mix( vec3( 0.082, 0.125, 0.235 ), vec3( 0.020, 0.045, 0.150 ), pow( up, 0.55 ) );
        sky += blue * ( 0.65 + 0.5 * toward ) * farmBlueHour;
        float band = exp( -up * mix( 11.0, 5.0, farmSunset.y ) );
        vec3 fire = mix( vec3( 0.62, 0.13, 0.030 ), vec3( 1.00, 0.46, 0.13 ), farmSunset.y );
        sky += fire * band * pow( toward, 2.5 ) * farmSunset.x;
        sky += vec3( 0.16, 0.070, 0.085 ) * exp( -81.0 * ( up - 0.13 ) * ( up - 0.13 ) ) * pow( 1.0 - toward, 1.5 ) * farmSunset.x;
        return sky;
      }

      /* sunDir is passed in rather than read from the varying: this block is
         prepended to the top of Sky.js's shader, above its own varying
         declarations, so vSunDirection does not exist yet at this point in
         the source. It does at the call site, which is inside main(). */
      vec3 farmClouds( vec3 skyColor, vec3 dir, vec3 sunDir ) {
        // Below the horizon there is ground, not sky.
        if ( dir.y <= 0.0 ) return skyColor;

        /* The textbook projection for a cloud slab is dir.xz / dir.y, and
           it is the wrong one for this game. It diverges at the horizon: a
           ray a hair above level lands kilometres out, so the low band of
           sky either smears a single noise cell across the screen or, once
           clamped, goes flat. That band is the *only* sky the game's own
           camera frames — it sits near head height looking level, so the
           top of the frame is barely six degrees up. Clouds on a flat slab
           were invisible in the view the game is played in and showed up
           only if you orbited the camera skyward, which was how the first
           attempt at this passed its own screenshot and failed the game.

           Softening the divisor bends the slab into a dome. It is bounded
           — at the horizon the divisor is still 0.22, so the coordinate
           tops out near 4.5 instead of running away — which leaves real,
           resolvable structure in the few degrees above the treeline and
           compresses it toward the horizon the way distance does. */
        vec2 plane = dir.xz / ( dir.y + 0.22 );
        vec2 drift = farmCloudDrift();
        float shape = farmCloudFbm( plane * 1.60 + drift );

        float amount = farmCloudAmount( shape, dir );
        if ( amount <= 0.0 ) return skyColor;

        /* Self-shadowing on the cheap: sample again a little way toward the
           sun. Where there is more cloud in that direction than here, here
           is underneath it. */
        float toward = farmCloudFbm( ( plane + sunDir.xz * 0.17 ) * 1.60 + drift );
        float lit = clamp( ( shape - toward ) * 2.6 + 0.62, 0.0, 1.0 );

        vec3 body = mix( vec3( 0.46, 0.50, 0.60 ), vec3( 1.06, 1.04, 1.00 ), lit );
        /* Lit by the same sun colour everything else in the yard is, so the
           clouds go gold at dusk and slate at night without a second table
           — but only part of the way there. Taking the sun's colour neat
           made a midday sky full of peach-coloured cloud, because that
           colour is a warm cream even at noon. */
        vec3 sunLit = mix( vec3( 1.0 ), farmCloudSun, 0.45 );
        /* The unlit end of the ramp is moonlight, and every attempt to pick
           it by eye came out too bright — the first one put the midnight sky
           at 142/255 against a cloudless baseline of 35, a bank of cloud
           blazing over a farm lit by nothing.

           Sampling it needed two things the obvious method got wrong. The
           clouds drift, so one pixel compared between two renders is
           comparing two different parts of the sky; the number below is the
           99th percentile of the whole sky band, which survives that. And
           the value that matters is post-bloom: the same shader measures 72
           with no post-processing and 113 through the FULL tier's bloom
           pass, because a wide soft bright region is exactly what bloom is
           built to find. Tuned against the number the player sees, so the
           software path comes out a little darker still — which is the right
           way round for a path that has no shadows either. */
        vec3 unlit = vec3( 0.018, 0.022, 0.036 ) * ( 0.8 + 1.5 * farmMoonlit )
          + vec3( 0.050, 0.060, 0.105 ) * farmBlueHour;
        vec3 tinted = body * mix( unlit, sunLit, farmCloudLight );
        return mix( skyColor, clamp( tinted, 0.0, 1.0 ), amount * 0.93 );
      }
${lit}`;
  };

  /* What this deliberately doesn't do: generate a PMREM environment map
     from the dome for image-based lighting, the other half of what this
     step's plan asked for. Tried and backed out of, for two reasons found
     before it shipped rather than after. First, a captured environment
     would need to track day/night the way everything else here does, and
     doing that by re-rendering a cubemap on any real cadence is exactly
     the class of per-frame cost steps 4-6 and step 9 both found this
     scene's software-rendered CI path has no patience for — a single
     capture at load wouldn't cost that, but it also wouldn't update, so
     materials would carry a fixed noon-bright sheen straight through
     midnight. Second, it would be fighting the hemisphere light already
     tuned in step 9 for the same job — both are ambient fill colour tied
     to the sky, and stacking a second one risks a wash rather than a
     visible improvement. The dome still does real work without it: fog
     already ties every distant surface to its horizon colour, which is
     most of what "something to reflect" was asking for. */

  /* The camera the constructor left unaimed: centred on the midpoint between
     the field's west fence and the pen's east fence, pulled back and widened
     (48° rather than steps 4-7's tighter 40°) just far enough that both
     fences still fit the frame with room to spare. Everything in it reads
     a little smaller than the field-only shot did — the trade for a farmer
     who visibly has two places to be, not one. VIEW_CX itself is declared
     up beside the two fences it is derived from, because the rain box wants
     the same centre. */
  /* Step 4 measured why this could not be lowered: framing the horizon needs
     the pitch under about 24 degrees, and at that pitch the sixteen tiles
     foreshorten into a band 21% of the frame tall, against a grid of
     invisible plot buttons that had to stay about 59% tall to keep sixteen
     touch targets above the 44px floor. You would have tapped a tile you
     could see and planted in a different row.

     Step 6 removes the reason: the field is no longer tapped through that
     grid at all (see .plots-grid in styles.css, now keyboard-only), so the
     pitch is free. About 21 degrees now, which finally puts step 3's terrain
     and sky, and step 4's bloom, in the picture the game opens on.

     Raised and pulled back when the farm grew, by the two things that
     forced it: the pen got wider, so the frame that has to hold both fences
     did too, and the buildings went from 2.3 units tall to 5.6, which at
     the old height put the barn's roof out of the top of the shot. Roughly
     the same 21-degree pitch, from further away. */
  const CAM_HEIGHT = 5.8;   // above her feet
  const CAM_BACK = 14.0;    // and behind her
  const CAM_LOOK_Y = 1.3;   // and what it is aimed at, a little above her waist
  camera.position.set(VIEW_CX, CAM_HEIGHT, CAM_BACK);
  camera.lookAt(VIEW_CX, CAM_LOOK_Y, 0);
  // The sun's own aim point, set now that VIEW_CX exists — syncSky(), above,
  // only ever moves the light's position around this fixed target.
  sun.target.position.set(VIEW_CX, 0, 0);

  /* Free-look on top of that same framing: one finger orbits, two fingers
     pinch-zoom or pan — OrbitControls' default touch mapping already, with
     nothing to customise there. Clamped so a player can't drag the camera
     under the ground or all the way to a flat top-down view, and damped for
     everyone except a player who has asked for reduced motion, for whom the
     coast-after-release drift is exactly the kind of motion they turned off. */
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(VIEW_CX, CAM_LOOK_Y, 0);
  const DRAG_EASE = 0.08;
  controls.enableDamping = !reducedMotion();
  controls.dampingFactor = DRAG_EASE;
  /* In a hand the picture is small, and from where a table's monitor shows the
     whole of the garden she is a finger's breadth high. So there it is nearer to
     her, whatever it is drawn with. */
  const small = !!window.matchMedia?.('(pointer: coarse)').matches;
  controls.minDistance = rich || small ? 2.2 : 5; // near enough to look somebody in the face, where they have one
  /* Far enough out to see the whole farm at once, which is new: at 14 the
     old ceiling barely cleared the field's own fences, and on ground this
     size that would have left the player unable to look at the half of it
     they had just been given. */
  controls.maxDistance = 26;
  controls.minPolarAngle = Math.PI / 6;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.update();

  /* Real, animated Kenney models rather than a box or an icosahedron — the
     same Cube Pets kit assets.js already has a target height for. Sheep
     stands in for cube-pets/animal-polar: the kit ships no sheep, and a
     polar bear is the closest four-legged silhouette it has at this scale.
     Already recorded as a gap in the art bible; not new to this step, just
     finally on screen instead of only in the 2D tab. */
  const ANIMAL_MODEL = {
    cow: 'cube-pets/animal-cow',
    chicken: 'cube-pets/animal-chick',
    sheep: 'cube-pets/animal-polar',
    pig: 'cube-pets/animal-pig',
    dog: 'cube-pets/animal-dog',
    cat: 'cube-pets/animal-cat',
  };

  /* Where an animal is drawn when it has not taken a step of its own yet —
     the same grid the old boxes stood in permanently. Roaming, below, moves
     an animal away from this point and never puts it back; it exists only
     as everyone's first frame, so buying a fresh cow still has it appear
     where the pen's own layout would put it rather than at the origin. */
  function penGridSlot(kind, index) {
    const b = BAYS[kind];
    return {
      x: b.minX + ((b.maxX - b.minX) * (0.5 + (index % 3))) / 3,
      z: b.minZ + (b.maxZ - b.minZ) * (index % 2 ? 0.75 : 0.25),
    };
  }

  /* Each kind keeps to its own floor, so herds never have to walk through each
     other: that is all there is of steering, and on its own floor an animal is
     free to go where it likes. */
  /** Somewhere for one of them to go next. */
  const somewhere = (kind) => ({ x: randomBetween(BAYS[kind].minX, BAYS[kind].maxX), z: randomBetween(BAYS[kind].minZ, BAYS[kind].maxZ) });

  // Ground covered per second while wandering or on patrol. Cube Pets are
  // small, and these are well under the farmer's own WALK_SPEED — tuned to
  // look unhurried in a pen this size by eye, not measured against
  // anything the kit itself claims, the way WALK_SPEED once was.
  const ANIMAL_SPEED = {
    cow: 0.5, chicken: 0.85, sheep: 0.55, pig: 0.55, dog: 0.95, cat: 0.9,
  };
  const ANIMAL_CLIP_FADE = 0.2;

  /* One independently animated model per pen slot, loaded once and reused —
     not the InstancedMesh the boxes used, which shares a single clip clock
     across every instance. That is fine for a bob that can never fall out
     of step with itself, and wrong for idle/walk/eat blending, where every
     animal in the pen needs to be free to be on a different clip at a
     different point in it from its neighbours. */
  const animalPool = {};
  PEN_ROWS.forEach((kind) => {
    animalPool[kind] = Array.from({ length: PEN_CAP }, (_, i) => {
      const start = penGridSlot(kind, i);
      return {
        object: null, mixer: null, actions: null, clip: null, materials: null, baseColors: null,
        x: start.x, z: start.z, heading: 0,
        mode: 'idle', until: 0, targetX: start.x, targetZ: start.z,
      };
    });
  });

  function loadAnimalSlot(kind, i) {
    const slot = animalPool[kind][i];
    if (slot.object || slot.loading) return;
    slot.loading = true;
    loadModel(ANIMAL_MODEL[kind]).then(({ object, animations }) => {
      const mixer = new THREE.AnimationMixer(object);
      const actions = {};
      for (const clip of animations) actions[clip.name] = mixer.clipAction(clip);

      /* Every mesh in a Cube Pets model shares one material — a single
         textured "colormap", not per-part colours — so cloning it once and
         reusing the clone across this instance's meshes is enough, and
         cheaper than the naive per-mesh clone dress()'s props get away
         with because none of them ever need to be recoloured again. This
         one does: it is what lets the "she's on her way" tint recolour a
         single cow without recolouring the clone(true) shares its material
         with — the rest of its own herd. */
      const materials = [];
      const cloned = new Map();
      object.traverse((obj) => {
        if (!obj.isMesh) return;
        let mat = cloned.get(obj.material);
        if (!mat) {
          mat = bouncedLight(obj.material.clone(), uInTown, !!rich);
          mat.toneMapped = false;
          cloned.set(obj.material, mat);
          materials.push(mat);
        }
        obj.material = mat;
      });

      object.visible = false;
      yard.add(casts(object));
      slot.object = object;
      slot.mixer = mixer;
      slot.actions = actions;
      slot.materials = materials;
      slot.baseColors = materials.map((m) => m.color.clone());
    }).catch((err) => console.warn(`farm: ${kind} could not be loaded`, err));
  }
  // Fetched now rather than waited for: fetchModel's own cache means five
  // network requests total, one per kind, however many times this loop
  // calls loadAnimalSlot for it — the same dedupe preload() relies on.
  // And not at all where there are to be better ones, unless those do not come.
  const oldAnimals = () => PEN_ROWS.forEach((kind) => { for (let i = 0; i < PEN_CAP; i += 1) loadAnimalSlot(kind, i); });
  if (!rich) oldAnimals();

  function playAnimalClip(slot, name) {
    if (!slot.actions || slot.clip === name) return;
    const next = slot.actions[name];
    if (!next) return;
    next.reset().fadeIn(ANIMAL_CLIP_FADE).play();
    const previous = slot.clip && slot.actions[slot.clip];
    if (previous) previous.fadeOut(ANIMAL_CLIP_FADE);
    slot.clip = name;
  }

  /** Moves a pool slot toward a point at a given speed; true once it arrives. */
  function stepSlotToward(slot, tx, tz, speed, dt) {
    const dx = tx - slot.x;
    const dz = tz - slot.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return true;
    const step = Math.min(speed * dt, dist);
    slot.x += (dx / dist) * step;
    slot.z += (dz / dist) * step;
    slot.heading = Math.atan2(dx, dz);
    return step >= dist;
  }

  const randomBetween = (lo, hi) => lo + Math.random() * (hi - lo);

  /* Livestock: walk to a spot in their own lane, pause to look up, graze a
     while, then pick another spot — three clips, three modes, and the loop
     between them is the whole of the steering. Not seeded: nothing here is
     asserted by a test the way the foliage scatter's counts are, so there is
     nothing a fixed seed would buy that Math.random doesn't do more simply.

     A hungry animal is left exactly where it stands, playing idle rather
     than eat. It has nothing to graze until it is fed, so it has no business
     wandering off looking for something that is not there — and freezing it
     is also the only place in this pass where a player can see which of the
     herd needs feeding without opening the Animals tab. */
  function stepLivestock(slot, kind, animal, dt, now, night) {
    slot.down = night && animal.state === 'producing';
    if (slot.down || slot.lie > 0.02) { // up on their feet before they go anywhere
      slot.mode = 'idle';
      playAnimalClip(slot, 'idle');
      return;
    }
    if (animal.state !== 'producing') {
      slot.mode = 'idle';
      playAnimalClip(slot, 'idle');
      return;
    }

    if (slot.mode === 'walk') {
      playAnimalClip(slot, 'walk');
      if (stepSlotToward(slot, slot.targetX, slot.targetZ, ANIMAL_SPEED[kind], dt)) {
        slot.mode = 'look';
        slot.until = now + randomBetween(300, 900);
      }
    } else if (slot.mode === 'look') {
      playAnimalClip(slot, 'idle');
      if (now >= slot.until) { slot.mode = 'eat'; slot.until = now + randomBetween(1800, 3600); }
    } else if (slot.mode === 'eat') {
      playAnimalClip(slot, 'eat');
      if (now >= slot.until) {
        ({ x: slot.targetX, z: slot.targetZ } = somewhere(kind));
        slot.mode = 'walk';
      }
    } else {
      // Bootstrapping out of the initial 'idle', or coming off a hungry
      // spell: pause first rather than setting off immediately, so being
      // fed reads as a moment of relief before she gets moving again.
      slot.mode = 'look';
      slot.until = now;
    }
  }

  /* Guardians already had a state to key off before this step existed: on
     duty they patrol, hungry they wait to be fed. This keeps exactly that
     shape and only replaces what patrolling and waiting look like — a real
     walk cycle back and forth along the lane instead of a sine wave, and a
     real idle pose lowered onto its haunches instead of a squashed box,
     because the squash was standing in for a resting pose no model existed
     to give it yet. */
  function stepGuardian(slot, kind, animal, dt, now) {
    // Of its own size, which is not one: it was made to be as high as a dog.
    const own = slot.object.scale.x;
    if (animal.state !== 'producing') {
      slot.mode = 'idle';
      playAnimalClip(slot, 'idle');
      slot.object.scale.y = own * 0.55; // still resting, low to the ground
      return;
    }
    slot.object.scale.y = own;

    if (slot.mode === 'walk') {
      playAnimalClip(slot, 'walk');
      if (stepSlotToward(slot, slot.targetX, midBay(kind).z, ANIMAL_SPEED[kind], dt)) {
        slot.mode = 'turn';
        slot.until = now + randomBetween(250, 500);
      }
    } else if (slot.mode === 'turn') {
      playAnimalClip(slot, 'idle');
      if (now >= slot.until) {
        slot.targetX = slot.targetX <= midBay(kind).x ? BAYS[kind].maxX : BAYS[kind].minX;
        slot.mode = 'walk';
      }
    } else {
      slot.targetX = BAYS[kind].maxX;
      slot.mode = 'walk';
    }
  }

  /* When it is dark they lie down: the hens as soon as they cannot see, and
     then the rest, one at a time. The hungry ones stay up, because that is how
     she knows them; and so do the dog and the cat, who are at work.

     No such clip came with them, so it is the idle one with the legs folded
     under and the belly let down on to the grass. */
  const BEDDED_AT = -3; // degrees, for the sun
  const LEG = /^leg-(front|back)/;
  function layDown(slot, dt) {
    const want = slot.down ? 1 : 0;
    const was = slot.lie ?? 0;
    slot.lie = Math.abs(want - was) < 0.004 ? want : was + (want - was) * (1 - Math.exp(-2.6 * dt));
    if (slot.lie === 0 && was === 0) return 0;
    if (!slot.legs) {
      slot.legs = [];
      slot.object.traverse((o) => {
        const which = LEG.exec(o.name);
        if (which) slot.legs.push([o, which[1] === 'front' ? -1.35 : 1.35]);
      });
    }
    // Set after the clip has had its say, which it says again when it changes.
    for (const [leg, turn] of slot.legs) leg.rotation.set(turn * slot.lie, 0, 0);
    return -BELLY * slot.object.scale.y * slot.lie;
  }
  const BELLY = 0.17; // off the ground, in the model's own units

  let lastAnimalStepAt = 0;

  /* Crows and a wolf (raiders.js). By the time it is asked for here it has been
     settled; and where there is nobody to see it there is nothing to be seen. They
     come after the first picture, and a hurricane with them: none of the three is
     ever in it. */
  const yardRise = (x, z) => (onBed(x, z) ? BED_HIGH + 0.03 : insideLong(x, z) ? 0.13 : 0.05);
  let raiders = null;
  mapOpened.then(() => {
    gale = outThere.buildGale({ soft: !rich });
    raiders = outThere.buildRaiders({ crows: outThere.buildCrows({ soft: !rich }), rise: yardRise, lamp: (x, z) => (town ? town.people.lampAt(...yardToTown(x, z)) : 0), say: (what, p) => cry(what, ...yardToTown(p.x, p.z)) });
    yard.add(raiders.crows.mesh);
  }, () => {}); // and if it never comes they are cut out of paper, as before: see showRaid's false
  const penned = (kind, id) => { const one = pens?.pens[kind]?.find((o) => o.id === id); return one ? { x: one.b.x, z: one.b.z, yaw: one.b.yaw, as: one.as } : null; };
  /** Where that one is: in its pen, among the old ones, or where its kind is kept. */
  function whereabout(kind, id, index) {
    const old = pens ? null : animalPool[kind]?.[index]?.object;
    if (old?.visible) return { x: old.position.x, z: old.position.z, yaw: old.rotation.y };
    return penned(kind, id) ?? midBay(kind);
  }
  function showRaid({ attacker, defender = null, target = {} }) {
    if (!town || !raiders || inside || reducedMotion() || raiders.on) return false;
    const [who, state] = [me(), bridge.getState()];
    if (Math.hypot(who.x, who.z) > 40) return false;
    const onDuty = (key) => (id) => state[key].some((a) => a.id === id && a.state === 'producing');
    if (attacker === 'crow') {
      const grown = state.plots.map((p, i) => i).filter((i) => i < state.unlockedPlots && state.plots[i].crop);
      const index = target.plot ?? grown[Math.floor(Math.random() * grown.length)] ?? 5;
      const spot = tileWorldPos(index); const eye = townToYard(camera.position.x, camera.position.z);
      // From beyond it as it is being looked at, so that they are seen to come.
      const a = Math.atan2(spot.x - eye.x, spot.z - eye.z) + randomBetween(-0.55, 0.55);
      if (defender) pens?.send('cat', (b) => raiders.prey(b.x, b.z), onDuty('cats'));
      return raiders.crowsAt({ spot, a, defended: !!defender, plot: defender ? null : { index, was: { ...state.plots[index] } } });
    }
    const { kind = 'sheep', id = null } = target.animal ?? {}; const list = state[bridge.ANIMALS[kind].stateKey]; const index = list.findIndex((a) => a.id === id);
    const taken = defender || index < 0 ? null : { kind, id, index, as: penned(kind, id)?.as };
    const at = whereabout(kind, id, index);
    if (defender) pens?.send('dog', () => { const w = raiders.on?.wolf; return w && w.z > FENCE_IN ? w : null; }, onDuty('dogs'));
    return raiders.wolfAt({ at, kind, defended: !!defender, taken, penned: !!pens });
  }
  /* A hurricane, going by: what it has in the air (gale.js), wherever she is out
     of doors, and the trees and the rain with it for as long as it lasts. */
  let galeAt = 0;
  function showStorm(seconds = 9) {
    if (!gale || inside || reducedMotion()) return false;
    activeScene.add(gale.mesh); galeAt = 0;
    gale.blow(seconds, 2.2, inCar ? carAt : at); return true;
  }
  function syncGale(now) {
    const dt = galeAt ? Math.min((now - galeAt) / 1000, 0.2) : 0; galeAt = now;
    if (gale && (gale.strength() > 0 || gale.mesh.visible || gale.state().blowing)) gale.step(inside ? 99 : dt, inCar ? carAt : at);
  }
  const FENCE_IN = -LOT.d / 2 - PLAN.yard.z + 0.6; // and no further: it is her yard the dog minds, not the field
  function syncRaid(dt) {
    if (!raiders?.on) return;
    raiders.step(dt, { her: me(), cat: pens?.pens.cat.find((o) => o.out)?.b ?? null, dog: pens?.pens.dog.find((o) => o.out)?.b ?? null, find: penned });
    town?.strays.visit(raiders.guests, dt, (g) => [...yardToTown(g.x, g.z), g.yaw + LOT.yaw]);
  }

  /* The real ones, when they have come (pens.js); until then, and where they never
     do, the ones above. */
  let pens = null;
  const DUSK = (kind, i) => BEDDED_AT - (i % 4) * 0.7 - (kind === 'chicken' ? 0 : 1.5);
  async function beasts() {
    const stock = await fetchBeasts();
    if (!stock) return false;
    await mapOpened;
    const place = khoniBuilt();
    const [inTown, atNino] = [buildHerd(stock, { most: 11, name: 'khoni-beasts' }), buildHerd(stock, { most: PEN_ROWS.length * 6, name: 'pen-beasts' })];
    await breath();
    inTown.begin(); for (const kind of stock.figures.keys()) for (const far of [0, 20, 1e3]) inTown.add(coat(kind, 0), atGrass(kind), far); inTown.end();
    await madeReady(inTown.group, place.scene);
    await madeReady(raiders.crows.mesh, place.scene); await madeReady(gale.mesh, place.scene); // nobody is to wait for a crow
    // Nor for its shadow, which is only ever made by there being one: one is, far underground.
    raiders.crows.begin(); raiders.crows.add({ x: 0, y: -60, z: 0, yaw: 0, beat: 0, put: 1, nod: 0, nose: 0, bend: 0, lean: 0, size: 1, lit: 0 }); raiders.crows.end();
    await breath(); await breath(); if (!raiders.on) raiders.stop();
    place.scene.add(inTown.group);
    place.strays.embody(inTown);
    yard.add(atNino.group);
    pens = outThere.buildPens(atNino, {
      bays: BAYS, high: { cow: 0.54, sheep: 0.66, pig: 0.32 }, floor: (kind) => (kind === 'cow' ? 0.135 : kind === 'pig' ? 0.13 : kind === 'chicken' ? 0.1 : 0.05), rise: yardRise,
      ways: (from, to) => waysAbout().find(from, to),
    });
    return true;
  }
  function syncPens(state, sunAlt, dt) {
    const herds = Object.fromEntries(PEN_ROWS.map((kind) => [kind, state[bridge.ANIMALS[kind].stateKey]]));
    // One that the books have lost already is there until what took it has.
    const kept = raiders.kept();
    if (kept && !herds[kept.kind].some((a) => a.id === kept.id)) herds[kept.kind] = [...herds[kept.kind].slice(0, kept.index), { id: kept.id, state: 'hungry' }, ...herds[kept.kind].slice(kept.index)];
    pens.step(dt, herds, (kind, i, animal) => ({ down: !bridge.ANIMALS[kind].guards && sunAlt < DUSK(kind, i), held: isAnimalSpokenFor(kind, animal.id) }), me());
    const eye = townToYard(camera.position.x, camera.position.z);
    pens.show(eye, (kind, i, { id }) => ({ wet: kind === 'chicken' ? 0.7 * (paints.surfaces?.wet?.wetHow?.value.x ?? 0) : 0, tint: TARGETED_TILE, by: isAnimalSpokenFor(kind, id) ? 0.35 : 0 }));
  }

  function syncAnimals(now) {
    const state = bridge.getState();
    const sunAlt = bridge.daySkyState().heaven.sun.alt;
    // Drawing time, not simulation time — the same reason poseFarmer keeps
    // its own clock below rather than trusting the walk-timing dt: this only
    // needs to move when someone is looking, and a gap spanning a spell on
    // the Market tab must not be spent crossing the whole pen in one stride.
    const dt = lastAnimalStepAt ? Math.min((now - lastAnimalStepAt) / 1000, 0.2) : 0;
    lastAnimalStepAt = now;
    syncRaid(dt);
    if (pens) { syncPens(state, sunAlt, dt); return; }

    PEN_ROWS.forEach((kind) => {
      const def = bridge.ANIMALS[kind];
      const list = state[def.stateKey];
      const guardian = !!def.guards;
      const pool = animalPool[kind];

      for (let i = 0; i < PEN_CAP; i += 1) {
        const slot = pool[i];
        const animal = list[i];
        if (!slot.object) continue; // still being fetched; nothing to draw yet
        if (!animal) {
          slot.object.visible = false;
          continue;
        }

        slot.object.visible = true;
        if (guardian) stepGuardian(slot, kind, animal, dt, now);
        else stepLivestock(slot, kind, animal, dt, now, sunAlt < DUSK(kind, i));

        /* No equivalent of the farmer's CLIP_WALK_SPEED here — matching a
           clip's own foot-fall to the ground it is meant to cover needs
           watching it play, not the single frames a screenshot gives this
           pass to check by. Left at 1:1 with ANIMAL_SPEED, on the working
           assumption that the kit authors a walk clip at close to one world
           unit per second, roughly what the farmer's own clip turned out to
           keep. If a played build ever shows a visible foot-slide, this is
           the number to correct, the same way CLIP_WALK_SPEED was. */
        const walkAction = slot.actions.walk;
        if (walkAction) walkAction.timeScale = ANIMAL_SPEED[kind];
        slot.mixer.update(dt);

        slot.object.position.set(slot.x, layDown(slot, dt), slot.z);
        slot.object.rotation.y = slot.heading;

        const targeted = isAnimalSpokenFor(kind, animal.id);
        slot.materials.forEach((mat, mi) => {
          tmpColor.copy(slot.baseColors[mi]);
          if (targeted) tmpColor.lerp(TARGETED_TILE, 0.55);
          mat.color.copy(tmpColor);
        });
      }
    });
  }

  /* The position an animal is walked to and rests at — never necessarily the
     position it is drawn at a frame from now, since roaming keeps that
     moving. index beyond the pool's own length clamps to its last slot: an
     eighth cow when only six are ever drawn still resolves to somewhere real
     — wherever the sixth one currently is — rather than to a position
     nothing occupies. */
  function animalSlot(kind, index, who = null) {
    const real = pens?.slot(kind, index, who);
    if (real) return real;
    const pool = animalPool[kind];
    const slot = pool[Math.min(index, pool.length - 1)];
    return { x: slot.x, z: slot.z };
  }

  /* -------------------------------------------------------------- */
  /* The farmer, and the walk to work                                  */
  /* -------------------------------------------------------------- */

  /* This is the one place the scene is allowed to stand between a tap and
     the rules, and the order it does that in is the whole design:

         queue  ->  walk  ->  fire on arrival

     Until she reaches the tile, nothing about the farm has changed. That is
     what makes a reload mid-walk harmless: the queue lives here, in the
     scene, never in the save, so refreshing the page drops it and the crop
     is still standing. The save never heard about the tap, and never needs
     to. The tempting alternative — run the rules on tap and animate the walk
     afterwards — is the broken one: the crop would vanish before she reached
     it, and a reload halfway would leave the farm in a state no tap explains.

     The cost of the delay is that the world can move while she walks. A crop
     can ripen or rot, a hurricane can flatten the field, the player can pick
     a different seed. So a job carries the intent it was created with, and on
     arrival we ask the rules what that same tile would mean *now*: same
     answer, do it; different answer, drop it. That way a walk can be wasted,
     but a player is never charged for something they did not ask for. */

  const WALK_SPEED = 4.2;                       // world units per second on foot
  /* What she actually covers ground at, which is no longer a constant: the
     city sells a tractor, and a tractor that did not change how fast the
     farm gets crossed would be a number on a card.

     Read fresh rather than cached, because the upgrade can be bought while
     the scene is running — she drives to the city, buys it, and the walk
     home is the first thing that should feel different. Three levels at 15%
     each tops out a little over half again, which is noticeable without
     turning the yard into a corridor she overshoots.

     Everything that moves her on foot goes through this, and so does the
     walk cycle's playback rate — those two agreeing is what keeps her feet
     planted instead of skating, so a tractor that sped up one and not the
     other would look worse than no tractor at all. */
  const TRACTOR_STEP = 0.15;
  function walkSpeed() {
    const level = bridge.getState().upgrades?.tractor ?? 0;
    return WALK_SPEED * (1 + TRACTOR_STEP * level) * (bridge.pace?.() ?? 1); // and after a coffee
  }
  const CROUCH_MS = 450;                        // the beat at the tile before the crop pops
  const STAND_OFF = 0.66;                       // she stops this far south of a tile's centre
  /* How much ground the cycle covers at 1x, in the same units as WALK_SPEED.
     A clip carries no ground speed of its own — the legs move, the character
     does not — so this is the contract between the two, and getting it wrong
     is what makes feet skate or windmill.

     2.6 rather than the 1.5 inherited from the kit's walk. She moves at 4.2,
     which is a run for someone 1.6 tall, and against 1.5 the clip was playing
     at 2.8x: five and a half steps a second, which is a cartoon. farmer.js's
     cycle is now authored as a running stride to match, and this is what it
     covers. */
  const CLIP_WALK_SPEED = 2.6;
  /* Which way the model faces at rotation 0. facing is atan2(dx, dz), so the
     scene's forward is +Z — towards the camera — and the kit's characters are
     authored looking that way already, so there is nothing to correct. Kept
     as a named zero rather than dropped: it is the first thing to reach for
     if a future model turns out to have been authored facing the other way,
     and a wrong guess here reads as a farmer who moonwalks to work. */
  const MODEL_FACING_OFFSET = 0;
  /* Where she waits of a morning: between the beds and the vines, off to one side
     so she is not standing in front of what is growing. */
  const HOME = inYard(PLAN.morning);

  /* Which clip stands in for each thing she can be doing. The names are
     farmer.js's, which kept the authored kit's names on purpose so that
     everything below — the crossfades, the clip-speed scaling, the
     once-through crouch — carried over to a built figure untouched. */
  const FARMER_CLIP = {
    idle: 'idle', walking: 'walk', returning: 'walk', crouching: 'pick-up',
    carrying: 'carry', bringing: 'bring', holding: 'hold', lugging: 'lug', hefting: 'heft', sitting: 'sit',
  };
  const CLIP_FADE = 0.16; // seconds of crossfade between two of them

  /* The group is the thing that gets moved and turned; the body hangs inside
     it and is swapped when the player changes farmer. Keeping them separate
     means the walk below never has to know whether a body has arrived yet. */
  const farmer = new THREE.Group();
  farmer.visible = false;
  scene.add(farmer);

  /** gender -> { object, mixer, actions }. */
  const bodies = new Map();
  let body = null;
  let bodyGender = null;
  let clipPlaying = null;

  /* The rules never wait for this. A tap queues a job, the job walks and
     fires, and all of that runs whether or not there is anything on screen to
     see doing it — which is the same separation that lets the queue live
     outside the save. So the model is fetched in the background and dropped
     in when it arrives; until then she is simply not drawn. A failed fetch
     leaves the farm playable and the farmer invisible, which is worth a
     complaint in the console but not a fallback rig: every model here is
     precached by the service worker (see sw.js), so an absent one means a
     broken install rather than a slow network. */
  function ensureBody(gender) {
    if (bodies.has(gender)) return bodies.get(gender);

    const built = buildFarmer(gender);
    /* Materials made after the scene-wide pass below have to opt out of tone
       mapping themselves, or she alone would be graded by a curve nothing
       else in the scene is using — see that pass for why. */
    built.object.traverse((obj) => {
      for (const mat of [obj.material ?? []].flat()) bouncedLight(mat, uInTown, !!rich).toneMapped = false;
    });
    /* Set on the body rather than on the `farmer` group that holds it,
       because three.js reads these per mesh and a group's flag is not
       inherited. */
    casts(built.object);

    /* Resolved rather than returned bare, because the caller awaits this.
       It used to await a network fetch of a glTF; there is nothing to fetch
       now — she is built from arithmetic in under a millisecond — but a
       promise here keeps poseFarmer's swap path, and the tests that watch
       her appear, working exactly as they did. */
    const ready = Promise.resolve(built);
    bodies.set(gender, ready);
    return ready;
  }

  /* Where the machine can draw them there are real people to be had
     (bodies.js), and she is one, and comes first: the door waits for her, and for
     nobody else. Until they come, or if they never do, it is the figure above. */
  let herStock = null; // hers and his
  let folkStock = null; // everybody's
  let everybody = null; // the crowd of them, which is wherever she is
  /* While they are on their way nobody else is drawn in their place (people.js).
     It is seconds; but where it is more than a few there is something the
     matter with the line, and then a doll is better than a street with nobody in. */
  let expecting = !!level.people;
  const LONG_ENOUGH = 25;
  const noLonger = () => { expecting = false; khoni?.people.awaiting(false); citizens?.people.awaiting(false); };
  /* Sent for at once, while the first picture is being made, one lot after another
     in the order they are wanted in. */
  const sentFor = level.people ? fetchBodies(level.people) : Promise.resolve(null);
  sentFor.then((stock) => stock?.send());
  if (rich) sentFor.then(() => fetchBeasts());
  /* Its materials seen to before it is let into the picture: beside the game,
     on a card that can do that, and all at once on one that cannot, which
     three.js would do as well, but not without a word in the console. */
  const asDrawn = (ask) => (picture ? picture.asDrawn(ask) : ask()); // for the target it will be drawn on (picture.js)
  async function madeReady(group, into) {
    if (contextLost) return;
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await asDrawn(() => renderer.compileAsync(group, camera, into)).catch(() => {});
    else asDrawn(() => renderer.compile(group, camera, into));
  }

  const breath = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
  const figures = new Map(); // gender -> her figure, and his
  let doneUp = '';
  function figureOf(gender, stock = herStock) {
    if (!stock) return null;
    if (!figures.has(gender)) figures.set(gender, buildFigure(stock, asTheyAre(gender, bridge.kept?.()), { toneMapped: false }));
    return figures.get(gender);
  }
  /** Her, and nobody else. */
  async function herself() {
    const stock = await sentFor;
    if (!stock) return false;
    /* A card takes a while over a big sheet and over a kind of surface it has
       not seen before, so it is given them one at a time, before anybody is
       drawn with them. */
    for (const t of [stock.skin, stock.cloth]) { await breath(); if (!contextLost) renderer.initTexture(t); }
    const her = figureOf(bridge.getState().farmer ?? 'female', stock);
    her.play(0, {});
    await breath();
    await madeReady(her.object, khoniBuilt().scene);
    herStock = stock;
    return true;
  }
  async function people() {
    const stock = await sentFor;
    if (!stock || !(await stock.rest())) return false;
    const crowd = buildCrowd(stock, { most: 50, name: 'khoni-bodies', toneMapped: false, aside: true });
    const place = khoniBuilt();
    crowd.begin(); crowd.add(clothe(FARMERS.female, {}), atEase()); crowd.end();
    await breath();
    await madeReady(crowd.group, place.scene);
    place.people.embody(crowd);
    citizens?.people.embody(crowd);
    everybody = crowd;
    (town ? place.scene : scene).add(crowd.group);
    folkStock = stock;
    const riders = outThere.buildRiders(stock, { cold: () => ['autumn', 'winter'].includes(bridge.currentSeason()) });
    place.traffic.seat(riders);
    place.scene.add(riders.group);
    for (const room of interiors.values()) room?.embody?.(stock);
    return true;
  }

  /* The cars with a shape to them (coachwork.js), one at a time as well: there
     is a frame's work in beating each of them out. */
  async function coaches() {
    await mapOpened;
    const place = khoniBuilt();
    const made = outThere.buildCoaches({ surfaces: paints.sheets, snow: paints.uniforms.uSnow });
    for (const kind of made.kinds) for (const level of [2, 1, 0]) { await breath(); made.build(kind, level); }
    await breath();
    await madeReady(made.group, place.scene);
    place.traffic.refine(made);
    place.scene.add(made.group);
    return true;
  }

  /** Crossfades to a clip, restarting it only when it is not already the one. */
  function playClip(name, { once = false, seconds = null } = {}) {
    if (!body || clipPlaying === name) return;
    const next = body.actions[name];
    if (!next) return;

    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    // A one-shot is stretched to the beat the rules keep, rather than the
    // rules being made to wait however long the animator's version runs.
    if (seconds) next.setDuration(seconds);
    next.fadeIn(CLIP_FADE).play();

    const previous = clipPlaying && body.actions[clipPlaying];
    if (previous) previous.fadeOut(CLIP_FADE);
    clipPlaying = name;
  }

  /* Where she is and which way she is looking. Deliberately not in the save:
     this is somebody's position in a yard, not something the farm depends on,
     and it starts at the gate again on every load. */
  const at = { x: HOME.x, z: HOME.z };
  let facing = 0;
  const onFoot = buildLegs(); // how fast she is going on them, and how quickly she comes round
  let stance = 'idle'; // idle | walking | crouching | returning
  let crouchLeft = 0;

  /* The handler script.js calls on a tap. Returning true means this scene has
     taken the job on and will run the rules itself, later. Returning false
     leaves the tap to fire immediately, exactly as it did before there was a
     farmer to walk anywhere — which is what happens with no farmer chosen
     yet, and for a player who has asked for reduced motion, for whom a
     journey across the yard is precisely the thing they turned off. */
  bridge.setPlotActionHandler((idx, kind) => {
    if (reducedMotion()) return false;
    if (!bridge.getState().farmer) return false;
    // A second tap on a tile already on the list is the player being
    // impatient, not a second job.
    if (!isPlotSpokenFor(idx)) jobQueue.push({ type: 'plot', plot: idx, kind });
    if (!atHome()) sayLater();
    return true;
  });

  /* She may be the other side of the town, or of the hills, when it is asked
     for. It is kept until she is in at the gate, and said so. */
  let saidLater = -Infinity;
  function sayLater() {
    if (performance.now() - saidLater < 4000) return;
    saidLater = performance.now();
    bridge.announce('📝 Noted, for when you are home.');
  }

  // Same contract, for the pen: which action a tap meant is already known
  // (it came from a specific button on a specific animal's card), so there
  // is nothing to infer here beyond whether it has already been queued.
  bridge.setAnimalActionHandler((kind, id, action, extra) => {
    if (reducedMotion()) return false;
    if (!bridge.getState().farmer) return false;
    if (!isAnimalSpokenFor(kind, id)) jobQueue.push({ type: 'animal', kind, id, action, extra });
    if (!atHome()) sayLater();
    return true;
  });

  // And for an armful out of the storehouse, asked for on the Market tab.
  bridge.setStoreHandler(() => {
    if (reducedMotion() || !bridge.getState().farmer) return false;
    if (activeJob?.type !== 'store' && !jobQueue.some((j) => j.type === 'store')) jobQueue.push({ type: 'store' });
    if (!atHome()) sayLater();
    return true;
  });

  // Where a queued animal currently sits — its index can shift as animals
  // are bought and sold, so this is asked fresh each time rather than
  // captured once when the job was queued. An animal that no longer exists
  // (sold, or lost while she was on her way) falls back to its row's first
  // column: she still walks and crouches, and finishJob's re-check is what
  // actually drops a job for an animal that is not there any more.
  function animalWorldPos(kind, id) {
    const def = bridge.ANIMALS[kind];
    const idx = bridge.getState()[def.stateKey].findIndex((a) => a.id === id);
    return animalSlot(kind, idx === -1 ? 0 : idx);
  }

  /* How she gets there. The farm is behind the garage, the way into it is under
     the grapes, and the animals are each behind a gate of their own: a straight
     line from one job to the next is a wall as often as not. So the way is looked
     for (ways.js), over what the town has filed as being in the way inside her
     wall. The gates are not in that, because they open.

     That is all there is of what used to be one rule for each building with a
     door in it: how to come out of the storehouse, how to go into the hen run,
     which side of the house to go round. */
  let known = null;
  const waysAbout = () => {
    const [w, d] = [LOT.w / 2, LOT.d / 2];
    const { x, z } = PLAN.yard;
    known ??= buildWays({
      area: { minX: -w - x, maxX: w - x, minZ: -d - z, maxZ: d - z },
      blocked: (u, v, room) => { const hit = khoni.solids.hit(...yardToTown(u, v), BODY_RADIUS + 0.03 + room); return hit !== null && hit.id !== 'gate'; },
    });
    return known;
  };
  /* And for her when she is told where to go (goTo): that net and one thing more,
     and one less. She can go up a stair; and the wide gate is for the car. In
     the town's own numbers, or null if either end is not in the yard. */
  let herNet = null;
  function overTheYard(a, b) {
    if (!atHome(a) || !atHome(b) || shutOut()) return null;
    const { x: ox, z: oz } = PLAN.yard; const { x0, x1, z: line } = PLAN.gate; const r = BODY_RADIUS + 0.03;
    herNet ??= buildWays({
      area: { minX: -LOT.w / 2 - ox, maxX: LOT.w / 2 - ox, minZ: -LOT.d / 2 - oz, maxZ: LOT.d / 2 - oz },
      blocked: (u, v, room) => (Math.abs(v + oz - line) < r + room && u + ox > x0 - r && u + ox < x1 + r) || khoni.solids.hit(...yardToTown(u, v), r + room, CLIMBS) !== null,
    });
    return herNet.find(townToYard(a.x, a.z), townToYard(b.x, b.z), standsAbout())?.map((p) => { const [x, z] = yardToTown(p.x, p.z); return { x, z }; }) ?? null;
  }
  /** What is in the way today and may not be tomorrow: her car, and the cows. */
  function standsAbout() {
    const cows = pens ? pens.solids() : [];
    const c = carStands() ? carSolid() : null;
    const from = c && townToYard(c.x, c.z);
    const [cos, sin] = c ? [Math.cos(carHeading - LOT.yaw), Math.sin(carHeading - LOT.yaw)] : [1, 0];
    const room = BODY_RADIUS + 0.03;
    return (x, z) => {
      for (const o of cows) if (Math.hypot(o.x - x, o.z - z) < o.r + room - 0.03) return true;
      if (!c) return false;
      const [dx, dz] = [x - from.x, z - from.z];
      return Math.abs(dx * cos - dz * sin) < c.hx + room && Math.abs(dx * sin + dz * cos) < c.hz + room;
    };
  }
  /** The way she is on: what for, where it ends, and the corners still to come. */
  let route = null;
  /** Where to make for next, for a job: `via` when that is a corner of the way
      and not the end of it. */
  function jobTarget(job) {
    const spot = job.type === 'plot' ? tileWorldPos(job.plot)
      : job.type === 'store' ? { x: GARAGE_DOOR.x, z: GARAGE_DOOR.z - 1.3 - STAND_OFF }
        : animalWorldPos(job.kind, job.id);
    const to = spot.stand ? { ...spot.stand } : { x: spot.x, z: spot.z + STAND_OFF };
    const same = route?.job === job;
    if (!same || Math.hypot(route.to.x - to.x, route.to.z - to.z) > 0.3 || route.stuck > 0.5) {
      const way = waysAbout().find(me(), to, standsAbout()) ?? [to];
      route = { job, to, way, long: lengthOf([me(), ...way]), stuck: 0, tries: same && route.stuck > 0.5 ? route.tries + 1 : 0 };
    }
    return { ...route.way[0], via: route.way.length > 1 };
  }
  /** `dt` seconds of the way to a job. True when she is there. */
  function walkToJob(job, dt) {
    let left = dt;
    for (;;) {
      const next = jobTarget(job);
      const [tx, tz] = yardToTown(next.x, next.z);
      const d = Math.hypot(tx - at.x, tz - at.z);
      if (d >= 0.02) {
        const to = Math.atan2(tx - at.x, tz - at.z);
        const then = next.via ? yardToTown(route.way[1].x, route.way[1].z) : null;
        const on = onFoot.along(facing, to, forTheWay(route.long, walkSpeed()), left, { left: d, next: then && Math.atan2(then[0] - tx, then[1] - tz), after: lengthOf(route.way), stops: !then });
        const from = { ...at };
        /* What is solid is taken out of it; not the pond, deliberately, for the
           reason recorded there. Whether she is there goes by the step she asked
           for and not the one she got: a job must finish when she has walked far
           enough, not when collision agrees she is at it. Those are the same
           thing here, because the way was looked for where nothing stands. */
        moveWithCollision(at.x, at.z, at.x + Math.sin(to) * on.far, at.z + Math.cos(to) * on.far, at, false);
        facing = on.facing; meant += on.far; left -= on.took;
        const went = Math.hypot(at.x - from.x, at.z - from.z);
        // Up against somebody, or something put there since: look again.
        route.stuck = on.far < d - 1e-6 && went < on.far * 0.3 ? route.stuck + on.took : 0;
        if (route.tries > 4) return true;
        if (on.far < d - 1e-6) return false;
      }
      if (!next.via) return true;
      route.way.shift();
    }
  }
  /** Which way what she has come to do is, from where she stands. */
  function towards(job) {
    if (job.type === 'store') return null;
    const spot = job.type === 'plot' ? tileWorldPos(job.plot) : animalWorldPos(job.kind, job.id);
    const [x, z] = yardToTown(spot.x, spot.z);
    return Math.hypot(x - at.x, z - at.z) > 0.2 ? Math.atan2(x - at.x, z - at.z) : null;
  }

  /* What she is standing on at home that is higher than the ground: the soil of
     a bed, or the floor of one of the buildings. Taken in a stride and not in
     one picture. */
  let lift = 0;
  /** And on one of the house's stairs, or the steps down into its cellar: how far
      up that is, there. It slopes, so it is not eased as well. */
  function raised({ x, z } = at) {
    if (inCar) return 0;
    if (!town) return inside ? 0 : onRoof?.high ?? civicBuilt?.rise(x, z) ?? 0;
    return inside ? inside.height?.(x, z) ?? 0 : town.nino7.rise(x, z);
  }
  function stepUp(dt) {
    if (inside) return raised();
    const { x, z } = me();
    const want = onBed(x, z) ? BED_HIGH : insideGarage(x, z) || insideLong(x, z) ? Math.max(0, garage.floorY - GROUND) : 0;
    lift += (want - lift) * (1 - Math.exp(-16 * dt));
    if (Math.abs(want - lift) < 0.002) lift = want;
    return lift + raised();
  }
  /* And on to the tarmac and the pavements in the country, as whoever else is
     on them is. */
  let kerbed = 0;
  function kerb(dt) {
    const want = inside || !citizens ? 0 : citizens.ground(at.x, at.z) - groundAt(at.x, at.z);
    kerbed += (want - kerbed) * (1 - Math.exp(-16 * dt));
    if (Math.abs(want - kerbed) < 0.002) kerbed = want;
    return kerbed;
  }

  function finishJob() {
    const job = activeJob;
    activeJob = null;
    stance = 'idle';
    if (job.type === 'store') {
      storeAct('take');
    } else if (job.type === 'plot') {
      if (bridge.plotIntent(job.plot) === job.kind) bridge.runPlotIntent(job.plot, job.kind);
    } else if (bridge.animalActionValid(job.kind, job.id, job.action, job.extra)) {
      bridge.runAnimalAction(job.kind, job.id, job.action, job.extra);
    }
  }

  /* Starting over, and picking up a newer save from another tab, both swap
     the whole world for a different one. A job queued against the old farm
     means nothing against the new one — plot 3 is a different plot now — so
     the round is dropped rather than carried over. The object identity is the
     signal: the rules replace `state` wholesale in both cases. */
  let worldRef = bridge.getState();

  /* -------------------------------------------------------------- */
  /* Driving her yourself                                              */
  /* -------------------------------------------------------------- */

  /* Two ways to move her, on purpose, and the reason is not indecision.
     Driving is the better game — it is what the reference tier does, and it
     is what step 6 is for. But the queue underneath it is the path a keyboard
     and a screen reader take, and deleting it before step 12 has built the
     replacement would be shipping a regression dressed as a feature. So the
     stick moves her, and anything that queues a job still works; taking hold
     of the stick simply drops whatever round she was on, because a player
     steering is a player who has changed their mind. */
  const drive = { x: 0, z: 0, run: false, hand: false };
  const DRIVE_DEADZONE = 0.12;
  /* How much quicker she runs than she walks, which is quick already: a street
     is a long way at a walk, and her crates are no thing to run with. */
  const RUN = 1.5;
  const legs = (run) => walkSpeed() * (run && !armsFull() ? RUN : 1);

  /** Set from the keyboard and the on-screen stick, in the range -1..1. */
  function setDrive(x, z, run = false) {
    if (door.is) x = z = 0; // whose legs?
    drive.x = Math.max(-1, Math.min(1, x || 0));
    drive.z = Math.max(-1, Math.min(1, z || 0));
    drive.run = !!run;
    drive.hand = false;
  }
  /* At the wheel with two thumbs: what each of them is doing. The car helps with
     that (wheel.js), and with neither of them on it as well, for as long as it
     rolls. */
  function handDrive({ steer = drive.x, pedal = -drive.z }) {
    if (!inCar) return;
    /* Stopped at the end of a road, and pressed again: then it is meant, and she is
       driven on over it. That holds for as long as the pedal is down. */
    if (Math.sign(pedal) !== Math.sign(-drive.z)) { drive.over = pedal !== 0 && atEnd.of === Math.sign(pedal); atEnd.for = 0; }
    drive.x = steer; drive.z = -pedal; drive.hand = true;
  }

  const atEnd = { of: 0, for: 0, said: -1e9 }; // which way she was going when the road stopped, and for how long she has stood there
  const driving = () => Math.hypot(drive.x, drive.z) > DRIVE_DEADZONE;

  /* The whole farm, now that there is one: orchard to the north, dooryard to
     the south, pasture east. She stops at the flat ground's edge rather than
     wandering up the hills, which are scenery and have nothing on them. */
  const ROAM = {
    minX: FARM_LEFT + 0.3,
    maxX: FARM_RIGHT - 0.3,
    minZ: FARM_NORTH + 0.3,
    maxZ: FARM_SOUTH - 0.3,
  };

  /* How far past the water's edge she is held, in the pond's own normalised
     units — about 18cm of bank, enough that she stands on level ground rather
     than halfway down the wet slope with her feet at y=0 and the mud below
     them. */
  const POND_BANK = 0.12;

  /* Pushed straight out to the bank along the ray from the pond's middle,
     rather than refusing the step outright. The difference is what it feels
     like to walk the shore: a refused step means walking into an invisible
     wall and stopping dead, while projecting the step onto the rim lets the
     component of her movement that runs *along* the bank survive, so she
     slides round the water instead of sticking to it.

     Only steering is blocked by the *water*, deliberately — not walkToJob,
     which the job queue walks in a straight line to a plot or a pen. A queue
     that could be given a target it can never reach because something is in
     the way is a farmer stuck forever, and there is nothing to reach across
     the pond anyway: every plot, gate and animal is east of the path spine.
     The solid props below are held against both, which is a different
     judgement for a different reason — see keepOutOfSolids. */
  function keepOutOfPond(x, z, out) {
    const u = (x - POND.x) / POND.rx;
    const v = (z - POND.z) / POND.rz;
    const r = Math.hypot(u, v);
    const rim = pondEdge(Math.atan2(v, u)) + POND_BANK;
    if (r >= rim) {
      out.x = x;
      out.z = z;
      return;
    }
    // Dead centre has no ray to push along; unreachable in practice, but it
    // is a divide by zero rather than a rounding error, so it gets an answer.
    const push = r > 1e-6 ? rim / r : 0;
    out.x = POND.x + (push ? u * push : rim) * POND.rx;
    out.z = POND.z + (push ? v * push : 0) * POND.rz;
  }

  /* How much room she takes up, for the purpose of not being inside things.
     Not half her bounding box, which is 0.86 across and mostly arm: her
     body is about half a metre through the shoulders, so the walls are held
     a quarter of a unit off her centre line. Too generous a figure reads as
     an invisible fence standing off the real one; too mean lets her nose
     through a wall before she stops. */
  const BODY_RADIUS = 0.25;

  // A tenth of a millimetre, so a farmer stopped against a wall is strictly
  // outside it rather than exactly on it. See where it is applied.
  const FACE_EPSILON = 1e-4;

  /* The same trick keepOutOfPond plays, generalised to the solid props: put
     her back on the surface she ran into rather than refusing the step, so a
     wall slides her along itself instead of stopping her dead. A box is
     resolved against the face she came in through, which leaves the part of
     her movement that runs *along* the wall untouched; a trunk is the
     pond's own radial push, which does the same thing for a round thing.
     Everything in SOLIDS is convex, so pressing into one rounds a corner or
     the trunk rather than wedging — there is no concave pocket to catch in.

     This assumes a step shorter than the things it is walking into, and that
     assumption has to be *made* true rather than hoped for: advanceFarmer
     credits the real elapsed time to a starved frame on purpose (see the
     visibility handler), so one stalled frame can ask for a step several
     units long. moveWithCollision below is what makes it true, by cutting
     any step into pieces no longer than MAX_SUBSTEP before it gets here.
     Every caller goes through it.

     That was learned the hard way, twice, both times from the tests rather
     than from reading the code. A first version resolved a box by pushing
     the destination out through whichever face was nearest — the textbook
     answer, correct for short steps — and on four contending workers a long
     step landed past the middle of the barn, found the far wall nearer, and
     put her down outside the *back* of it. A second version tried to fix
     that with a swept test against the whole step, which held for boxes but
     broke trunks: a farmer already standing on a trunk's rim has the
     nearest point of her next step at its own start, so every frame threw
     the entire step away and she stood against the tree for good. Both are
     gone; the fix for both is that steps are now small by construction.

     Applied to walkToJob as well as to steering, which is where this parts
     company with the pond. The pond could be left out of the queue's path
     because nothing the queue walks to is anywhere near the water; the same
     is true of the buildings and the orchard — every plot, gate and animal
     sits inside the yard or the pen, and no solid comes within a unit of
     either (there is a test that holds this to be true, because it is the
     assumption that makes the queue safe). But the user-visible promise is
     that she does not walk through walls, and a promise that lapses whenever
     she is on an errand is not one. */
  const whatStops = () => (inside ?? onRoof ?? SOLIDS).solids ?? SOLIDS;
  function keepOutOfSolids(x, z, out, fromX = x, fromZ = z) {
    out.x = x;
    out.z = z;
    const solids = whatStops();

    for (const b of solids.boxes) {
      if (b.id === HER_CAR || b.id === CLIMBS) continue; // where it stands, not where it stood
      const minX = b.minX - BODY_RADIUS;
      const maxX = b.maxX + BODY_RADIUS;
      const minZ = b.minZ - BODY_RADIUS;
      const maxZ = b.maxZ + BODY_RADIUS;

      const dx = out.x - fromX;
      const dz = out.z - fromZ;

      /* The slab method, one axis at a time: the step enters the box at the
         latest of the two axes' entry fractions and leaves at the earliest
         of their exit fractions. Entering after leaving means it missed.
         An axis with no movement is a pass or a miss outright, depending on
         whether the start is already between that axis's two faces. */
      let enter = 0;
      let exit = 1;
      let hitAxis = null;
      let missed = false;

      for (const [d, from, lo, hi, axis] of [
        [dx, fromX, minX, maxX, 'x'],
        [dz, fromZ, minZ, maxZ, 'z'],
      ]) {
        if (Math.abs(d) < 1e-9) {
          if (from <= lo || from >= hi) missed = true;
          continue;
        }
        const t1 = (lo - from) / d;
        const t2 = (hi - from) / d;
        const near = Math.min(t1, t2);
        const far = Math.max(t1, t2);
        /* Not `>`. Standing exactly on a face — which is precisely where
           this function put her on the previous frame — makes that axis's
           entry fraction exactly zero, and a strict comparison against an
           enter that also starts at zero then leaves hitAxis unset. The
           step is treated as having begun inside the box, the fallback
           below reaches for the nearest face, and a step long enough to
           pass the building's midline finds that the nearest face is the
           far one: she is pushed out through the back wall of the barn.
           Observed, not theorised — the wall tests failed this way on four
           contending workers, where a stalled frame asks for a step several
           units long, and never on a quiet machine, where it cannot. */
        if (near >= enter) { enter = near; hitAxis = axis; }
        if (far < exit) exit = far;
      }
      if (missed || enter > exit || enter > 1) continue;

      /* hitAxis is null when she began the step already inside the box —
         which should not happen, but a resized building or a restored save
         could put her there, and a collider that shrugged would leave her
         walled in. Falling back to the nearest face is exactly the old
         behaviour, which is the right answer for that one case. */
      if (hitAxis === null) {
        const least = Math.min(out.x - minX, maxX - out.x, out.z - minZ, maxZ - out.z);
        if (least === out.x - minX) out.x = minX;
        else if (least === maxX - out.x) out.x = maxX;
        else if (least === out.z - minZ) out.z = minZ;
        else out.z = maxZ;
        continue;
      }
      /* Against the face she arrived at, a hair clear of it rather than
         exactly on it; the other axis keeps everything it asked for, which
         is the component of the step that runs along the wall. The hair is
         belt and braces with the `>=` above: a position strictly outside
         the box gives the next frame's entry fraction a sign to read, so
         the knife-edge case cannot come back through some other path. */
      if (hitAxis === 'x') out.x = dx > 0 ? minX - FACE_EPSILON : maxX + FACE_EPSILON;
      else out.z = dz > 0 ? minZ - FACE_EPSILON : maxZ + FACE_EPSILON;
    }

    /* Trunks are the pond's push exactly: where she is trying to end up,
       moved straight out to the rim. Only the destination is consulted,
       never the step that got there — a step that ends clear of a trunk is
       never touched, which is the property that stops a farmer standing on
       a rim from having her next step cancelled for grazing the tree she is
       already leaning on. Short steps are what make that safe, and
       moveWithCollision guarantees them. */
    for (const p of solids.posts) {
      const rim = p.r + BODY_RADIUS;
      const dx = out.x - p.x;
      const dz = out.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= rim) continue;
      // Dead centre has no ray to push along — same divide-by-zero guard,
      // and the same arbitrary-but-answered direction, as the pond's.
      if (dist < 1e-6) { out.x = p.x + rim; out.z = p.z; continue; }
      out.x = p.x + (dx / dist) * rim;
      out.z = p.z + (dz / dist) * rim;
    }
    if (carStands()) pushOut(carSolid(), BODY_RADIUS, out);
  }

  /* Her car, for somebody on foot. SOLIDS has a box for it, but that is where
     the country was drawn with it, square on: driven anywhere, it could be
     walked straight through, and there was something in the way beside the
     gate that nobody could see. */
  const carStands = () => !inside && !onRoof && !inCar && !!carObject;
  const midCar = { x: 0, z: 0 };
  function insideCar(x, z) {
    if (!carStands()) return false;
    midCar.x = x;
    midCar.z = z;
    return pushOut(carSolid(), BODY_RADIUS - 0.01, midCar);
  }
  /* The longest piece of a step any collision test is ever shown. Comfortably
     under the smallest thing in SOLIDS — the narrowest trunk holds her off
     at 0.61, so 1.22 through — so nothing can be jumped over, and well
     above an ordinary frame's 0.07, so in the ordinary case the loop below
     runs exactly once and costs a divide. */
  const MAX_SUBSTEP = 0.25;

  /* Walks her from where she is to where she wants to be, in pieces short
     enough for the resolvers above to be right, applying them to each piece
     in turn. Every move she makes goes through here — the stick, the keys
     and the job queue alike.

     `avoidPond` is the one difference between them. The queue is held to the
     solid props but not to the water, for the reason keepOutOfPond records:
     nothing it walks to is anywhere near the pond, and it is better for a
     queue to walk a wet line than to be given a target it might not reach.

     Each piece aims at the next point on the *original* straight line rather
     than re-aiming from wherever the last piece was deflected to. That is
     what makes a wall slide rather than a wall deflect: she keeps being
     pushed back against the same face while the along-the-wall part of her
     movement accumulates, which is the behaviour a player expects from
     walking into the side of a building. */
  const midStep = { x: 0, z: 0 };
  /* Is this point inside something it should not be? Used only by the
     safety net below, which is why it answers about the *place* rather than
     resolving a movement into it. */
  function insideSolid(x, z) {
    if (insideCar(x, z)) return true;
    const solids = whatStops();
    for (const b of solids.boxes) {
      if (b.id === HER_CAR || b.id === CLIMBS) continue;
      if (x > b.minX - BODY_RADIUS && x < b.maxX + BODY_RADIUS
        && z > b.minZ - BODY_RADIUS && z < b.maxZ + BODY_RADIUS) return true;
    }
    for (const p of solids.posts) {
      if (Math.hypot(x - p.x, z - p.z) < p.r + BODY_RADIUS) return true;
    }
    return false;
  }

  /* A cow in an alley fills it, from wall to wall as it seems to somebody keeping
     clear of it. Who goes on walking into one all the same gets by: from then on, and
     until it is left behind, it is as narrow as it is; and if that will not do, for
     there are alleys no wider than a cow, it makes room. */
  const CLIMBS = 'stair'; // which is in everybody's way but hers
  let leaning = 0; // m: how much further she would have been but for it
  function cowsAbout(x, z) {
    if (leaning > 2.6) return [];
    const all = town.strays.near(x, z);
    return leaning > 0.9 ? all.map((o) => ({ ...o, r: o.r * 0.4 })) : all;
  }

  function moveWithCollision(fromX, fromZ, toX, toZ, out, avoidPond) {
    if (inside?.house) { inside.move(fromX, fromZ, toX, toZ, BODY_RADIUS, out); return; }
    if (town && !inside) {
      town.move(fromX, fromZ, toX, toZ, BODY_RADIUS, out, townMovers(toX, toZ), CLIMBS);
      const [want, got] = [Math.hypot(toX - fromX, toZ - fromZ), Math.hypot(out.x - fromX, out.z - fromZ)];
      const by = town.strays.near(out.x, out.z, 1.6).length;
      if (!by) leaning = 0; else if (got < want * 0.3) leaning += want - got;
      return;
    }
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const pieces = Math.max(1, Math.ceil(Math.hypot(dx, dz) / MAX_SUBSTEP));
    let atX = fromX;
    let atZ = fromZ;
    for (let i = 1; i <= pieces; i += 1) {
      const nx = fromX + (dx * i) / pieces;
      const nz = fromZ + (dz * i) / pieces;
      if (avoidPond) {
        keepOutOfPond(nx, nz, midStep);
        keepOutOfSolids(midStep.x, midStep.z, out, atX, atZ);
      } else {
        keepOutOfSolids(nx, nz, out, atX, atZ);
      }

      /* The safety net, and the reason it exists is worth stating plainly:
         each exclusion is individually correct and convex, but they know
         nothing about each other. Where two of them overlap, one resolver's
         answer lands inside the other's, and the point that comes out the
         end of this satisfies neither. The player feels that as the game
         getting stuck — she stops responding to the stick in one particular
         spot and there is no way to see why.

         It was not hypothetical. The market stall's footprint and the
         enlarged pond shared a seam: 249 sampled points sat inside both,
         in a band at x 1.00-1.32, z 5.46-6.82. The pond pushed her east
         into the stall, the stall pushed her west into the water. That
         overlap is gone (the stall moved, and a test now holds the two
         apart) — this stays because the next one should cost a refused
         step rather than a stuck farmer.

         Refusing means keeping where she was, which is always somewhere she
         legitimately stood. The exception is the farmer who is *already*
         somewhere invalid — a save restored next to a building that has
         since been resized, say. For her, moving is the only way out, so
         she is let through. */
      const trapped = insideSolid(out.x, out.z) || (avoidPond && inPondFootprint(out.x, out.z));
      if (trapped && !insideSolid(atX, atZ) && !(avoidPond && inPondFootprint(atX, atZ))) {
        out.x = atX;
        out.z = atZ;
        return;
      }

      atX = out.x;
      atZ = out.z;
    }
  }

  /* Where she is allowed to be on foot: the farm, or the market square.

     Two regions rather than one box, and they do not touch — the farm ends at
     z 10.2 and the square starts at 27.8. She cannot walk between them; the
     only way into the second is to drive, which is the whole point of it.

     This is also a bug fix for the step that added the market. The clamp was
     a single ROAM box applied to every step, so parking at the market and
     getting out left her standing 27 units outside it, and her first step
     snapped her back to the farm's southern fence. Nothing reported it
     because getting out at the market is the last thing anyone does; it
     showed up the moment the shop below gave her a reason to.

     The region is chosen by where she *is*, not where she is going, so there
     is no edge to cross that could teleport her: whichever one she is in, she
     stays in until she drives out of it — or walks into one that overlaps
     it, which clampToRegion below explains. */
  /* Everywhere she may get out of the car and stand. The farm is a
     rectangle; the three places at the far ends of the roads are circles,
     and they are listed together because they are the same rule — one
     region chosen by where she already is, so parking somewhere and getting
     out never snaps her back to the farm she drove from.

     The dream homes get the same treatment as the market and for the same
     reason, even though there is nothing to do at either: she is meant to
     be able to walk round the outside and look at it. Being teleported home
     the moment her feet touch the gravel would be the whole feature, undone. */
  /* Farm City is the one place that is not a circle. It used to be —
     CITY_RADIUS round the square — and a circle was the right shape for a
     square. It is the wrong one for a town laid along
     a street: the old circle stops thirteen units from the square, which is
     halfway along High Street, so a player who parked at the east end and
     got out would have been walking inside a circle centred somewhere they
     could not see.

     The walkable town is the levelled ground itself, held half a unit in
     from its edges for the same float reason the circles are. The shop is a
     separate question, and syncShop answers it: the tools are sold over
     the counter inside Hardware & Feed on High Street.

     And the civic square's own level ground with it, which reaches three
     and a half units further south than the town's: the walk was the town's
     rectangle alone, and it stopped her at z -21.5, a step past the
     fountain, with the benches, two of the beds and the welcome board side
     of the square beyond it. Measured before the fix: 55 of the square's
     points out of reach on foot. The two have to overlap, or they are two
     places rather than one, with a seam between them she cannot step
     across — and the levelled ground overlaps by half a unit, which is
     exactly what the half-unit inset takes off each of them. The first
     version of this left that seam. So the square's walk keeps its other
     three edges in from the ground's and runs its north edge on into the
     town's. */
  const inset = (r) => ({ minX: r.minX + 0.5, maxX: r.maxX - 0.5, minZ: r.minZ + 0.5, maxZ: r.maxZ - 0.5 });
  const TOWN_WALK = inset(TOWN_LEVEL);
  const TOWN_WALKS = [TOWN_WALK, { ...inset(PLAZA_LEVEL), minZ: TOWN_WALK.maxZ - 0.5 }];
  const AWAY = [
    { x: MARKET.x, z: MARKET.z, radius: MARKET_RADIUS },
    { x: DREAM_SITES.house.x, z: DREAM_SITES.house.z, radius: DREAM_SITES.house.radius },
    { x: DREAM_SITES.villa.x, z: DREAM_SITES.villa.z, radius: DREAM_SITES.villa.radius },
  ];

  /* How far she may wander from a car parked out in the country. Enough to
     walk round it and look at what she stopped for; not so far that the
     open hills become somewhere to explore on foot. */
  const PARKED_RADIUS = 5;

  /* Which ground she is held to. Every place she may stand is one shape —
     the farm's rectangle, the town's two, a circle at each place at the end
     of a road, and one round the car wherever it is parked off the farm —
     and she is held to the shapes she is standing in, together with any
     that overlap them.

     It used to be one region at a time, chosen by where she was: the town
     first, then the places, then the parked car, then the farm. One at a
     time is the right rule while the places are apart, and it was wrong
     wherever two of them meet, because the order decided which one won
     and the other became a wall. Measured, with the car left on the city
     road 3.3 units short of the town's edge: she could get out and walk up
     into town — the circle round the car reached that far — and then not
     back, since in town the town's rectangle was the only region, and it
     held her 3.2 units from the car against a reach of 2.35. A car parked
     to look at the town lost for good, the thing PARKED_RADIUS exists to
     prevent. And the same order penned her inside the circle round a car
     left just outside the farm's fence, with the farm a step away.

     Only shapes that overlap the ones she is in, never the rest, so this
     is still not a union she could cross: the farm and the town are six
     units of hillside apart, and a long frame — the step is real elapsed
     time, unclamped — must not carry her over it. Off every shape (getting
     out beside a car parked on the farm's very edge, say) she is held to
     the one nearest her. */
  const WALK_SHAPES = [
    ROAM,
    ...TOWN_WALKS,
    /* Half a unit inside each radius rather than on it — see
       MARKET_WALK_RADIUS for the float that taught this lesson. */
    ...AWAY.map((p) => ({ x: p.x, z: p.z, r: p.radius - 0.5 })),
  ];
  const parkedShape = { x: 0, z: 0, r: PARKED_RADIUS - 0.5 };
  const shapesNow = [...WALK_SHAPES, parkedShape];
  const standingIn = new Uint8Array(shapesNow.length);
  const shapeTmp = { x: 0, z: 0 };
  function nearestIn(sh, x, z, o) {
    if (sh.r === undefined) {
      o.x = Math.max(sh.minX, Math.min(sh.maxX, x));
      o.z = Math.max(sh.minZ, Math.min(sh.maxZ, z));
      return;
    }
    const dx = x - sh.x;
    const dz = z - sh.z;
    const d = Math.hypot(dx, dz);
    if (d <= sh.r) { o.x = x; o.z = z; return; }
    o.x = sh.x + (dx / d) * sh.r;
    o.z = sh.z + (dz / d) * sh.r;
  }
  const gapTo = (sh, x, z) => {
    nearestIn(sh, x, z, shapeTmp);
    return Math.hypot(shapeTmp.x - x, shapeTmp.z - z);
  };
  const shapesMeet = (a, b) => {
    if (a.r !== undefined) return gapTo(b, a.x, a.z) <= a.r;
    if (b.r !== undefined) return gapTo(a, b.x, b.z) <= b.r;
    return a.minX <= b.maxX && b.minX <= a.maxX && a.minZ <= b.maxZ && b.minZ <= a.maxZ;
  };

  function clampToRegion(fromX, fromZ, x, z, out) {
    /* In a shop, the room: its floor, held in from the walls. Nothing
       outside it is anywhere she can get to on foot until she goes back
       out through the door. */
    if (inside) {
      out.x = Math.max(inside.walk.minX, Math.min(inside.walk.maxX, x));
      out.z = Math.max(inside.walk.minZ, Math.min(inside.walk.maxZ, z));
      return;
    }
    /* Wherever else she has left the car, so long as that is not on the
       farm — where the farm's own box is the right answer.

       Without this, getting out anywhere but a named place was a trap. She
       steps down beside the car, takes one step, and the clamp put her back
       in the farm: measured at ten and a half units of teleport in a single
       stride, from halfway down the market road back to the top of the
       field. The car stays where it was, eleven units outside anywhere she
       can walk, and on foot she can never reach it again. Parking to look
       at something is a thing players do, and it should not lose them the
       car. */
    const parkedOff = carAt.x < ROAM.minX || carAt.x > ROAM.maxX
      || carAt.z < ROAM.minZ || carAt.z > ROAM.maxZ;
    const count = parkedOff ? shapesNow.length : shapesNow.length - 1;
    parkedShape.x = carAt.x;
    parkedShape.z = carAt.z;

    let any = false;
    let nearest = 0;
    let nearestGap = Infinity;
    for (let i = 0; i < count; i += 1) {
      const gap = gapTo(shapesNow[i], fromX, fromZ);
      standingIn[i] = gap <= 1e-9 ? 1 : 0;
      if (standingIn[i]) any = true;
      if (gap < nearestGap) { nearestGap = gap; nearest = i; }
    }
    if (!any) standingIn[nearest] = 1;

    let best = Infinity;
    for (let i = 0; i < count; i += 1) {
      let allowed = standingIn[i] === 1;
      for (let j = 0; !allowed && j < count; j += 1) {
        allowed = standingIn[j] === 1 && shapesMeet(shapesNow[i], shapesNow[j]);
      }
      if (!allowed) continue;
      nearestIn(shapesNow[i], x, z, shapeTmp);
      const d = (shapeTmp.x - x) ** 2 + (shapeTmp.z - z) ** 2;
      if (d < best) {
        best = d;
        out.x = shapeTmp.x;
        out.z = shapeTmp.z;
        if (d === 0) return;
      }
    }
  }

  /* All of them that can be walked to from here, one after another; which is
     as many as are joined on, and not only the next. For somebody who is going
     a long way and not only the next step of it. */
  function groundFrom(x, z) {
    if (inside) return [inside.walk];
    clampToRegion(x, z, x, z, shapeTmp);
    const got = shapesNow.filter((_, i) => standingIn[i] === 1);
    const others = shapesNow.filter((s, i) => standingIn[i] !== 1 && (s !== parkedShape || Math.hypot(carAt.x, carAt.z) > 0));
    for (let i = 0; i < got.length; i += 1) for (const s of others) if (!got.includes(s) && shapesMeet(got[i], s)) got.push(s);
    return got;
  }

  /* ...and then the world, over the top of all of it. The regions are hand
     placed and two of them overhang the ground: the market square's walk
     circle reaches z 47.3 and the villa's x 49.3 against a terrain that
     stops at 46. Clamping here rather than shrinking those two radii keeps
     the rule in one place and makes it true of the next place added as
     well. */
  function clampToWalkable(fromX, fromZ, x, z, out) {
    // Khoni is all open to her; its own edge is in its own move(), and so are the walls of her house.
    if (town && (!inside || inside.house)) {
      out.x = x;
      out.z = z;
      return;
    }
    clampToRegion(fromX, fromZ, x, z, out);
    if (inside) return; // four walls, and wherever in the world they are
    out.x = Math.max(-WORLD_EDGE, Math.min(WORLD_EDGE, out.x));
    out.z = Math.max(-WORLD_EDGE, Math.min(WORLD_EDGE, out.z));
  }

  const walkTmp = { x: 0, z: 0 };

  /* Which way the camera is looking, as an angle about Y. Read off where the
     camera actually is relative to what it is pointed at, rather than off any
     stored orbit state, so it is the truth for whatever has moved the shot —
     the follow, a drag, the chase camera. */
  function cameraYaw() {
    return Math.atan2(
      camera.position.x - controls.target.x,
      camera.position.z - controls.target.z,
    );
  }

  /* How fast she comes round, and how soon she is under way: legs.js. She goes
     where she faces, so a turn is a bend and not a slide. */

  /* Which way, on the ground, the stick last asked her to go — a unit
     vector, read by the doors: pressing on into a shop's door goes in, and
     pressing on out through it comes back out. */
  const stickWant = { x: 0, z: 0 };
  /* Behind the house she goes in at a door towards the camera, and it is not where
     it was. What was the way in stays it until the stick is let go of or turned:
     she would be out again before anybody had seen that she was in. */
  let heldOn = null;

  function steer(dt) {
    const mag = Math.min(1, Math.hypot(drive.x, drive.z));
    if (heldOn && Math.hypot(drive.x / mag - heldOn.x, drive.z / mag - heldOn.z) > 0.7) heldOn = null;
    const fromX = at.x;
    const fromZ = at.z;

    /* The stick, read as the player sees it rather than as the world does.

       Until this, pushing up walked her toward -Z whatever the camera was
       doing — and the camera is the player's to orbit. Half a turn of the
       shot and up walked her toward the bottom of the screen; a quarter turn
       and it walked her sideways. Nothing was broken, and it was exactly as
       uncomfortable as broken would have been, because the only model anyone
       brings to a third-person view is "that way on the stick is that way on
       the screen".

       Rotating the input by the camera's own yaw is the whole fix. At the
       default shot the yaw is zero and this is the identity, which is why
       every test that drives her without touching the camera still describes
       the same walk. */
    const yaw = heldOn ? heldOn.yaw : cameraYaw();
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wantX = drive.x * cos + drive.z * sin;
    const wantZ = -drive.x * sin + drive.z * cos;
    stickWant.x = wantX / mag;
    stickWant.z = wantZ / mag;

    const on = onFoot.steer(facing, Math.atan2(wantX, wantZ), inside ? indoors(mag, drive.run, walkSpeed()) : drive.run ? legs(true) * mag : gear(mag, walkSpeed()), dt);
    facing = on.facing;
    tread(on.x, on.z);
  }
  /** That much further, or as much of it as there is room for. */
  function tread(x, z) {
    clampToWalkable(at.x, at.z, at.x + x, at.z + z, walkTmp);
    moveWithCollision(at.x, at.z, walkTmp.x, walkTmp.z, at, true);
    meant += Math.hypot(x, z);
  }
  /** Nobody is asking her to go anywhere, and she was going: a step more. */
  function coast(dt) {
    if (onFoot.speed() < 0.05) { onFoot.still(); return false; }
    const far = onFoot.ease(dt);
    tread(Math.sin(facing) * far, Math.cos(facing) * far);
    stance = 'walking';
    return true;
  }

  /* -------------------------------------------------------------- */
  /* Going somewhere because she was asked to                          */
  /* -------------------------------------------------------------- */

  /* A touch on the ground, on a thing, on the map; or the stick let go of on its
     mark. Which way is going.js's business. What is here is what is in the way,
     and what is to be done when she is there. */
  const going = buildGoing();
  const FAR = 24; // metres; further than that she runs, and can be told to stop
  let walkable = []; // out of the town: the ground there is to walk on from where she is
  function inTheWay(x, z, room) {
    if (inside?.house) return inside.filed.hit(x, z, BODY_RADIUS + 0.03 + room) !== null;
    if (town && !inside) {
      if (town.streets.past(x, z) > 0) return true;
      /* Her own wide gate as well, while it is shut: that one is for the car,
         and the narrow one beside it is out of the way for whoever is on foot. */
      return town.solids.hit(x, z, BODY_RADIUS + 0.03 + room, CLIMBS) !== null;
    }
    if (insideSolid(x, z) || (!inside && inPondFootprint(x, z, BODY_RADIUS + room))) return true;
    return (!inside && Math.max(Math.abs(x), Math.abs(z)) > WORLD_EDGE) || !walkable.some((s) => gapTo(s, x, z) <= 0.02);
  }
  /** And what may not be there tomorrow: her car, and the cows. */
  function andToday() {
    if (inside) return () => false;
    const yard = atHome() ? standsAbout() : null;
    if (!yard) return (x, z) => insideCar(x, z);
    return (x, z) => { const p = townToYard(x, z); return yard(p.x, p.z); };
  }
  function halt() {
    if (going.is()) stance = 'idle';
    if (round) { dropWork(); stance = 'idle'; going.stop(); return true; }
    return !!going.stop();
  }
  function goRound(target) {
    if (inCar || inside || seat || !atHome() || !((bridge.roundOf(target)?.can ?? 0) > 0)) return false;
    halt();
    dropWork();
    handsFree();
    bridge.roundBegins(target);
    round = { type: target.type, intent: target.intent };
    // Whoever has asked for less movement has it done, and nobody walking about.
    if (reducedMotion()) { for (let job = nextOfRound(); job; job = nextOfRound()) { activeJob = job; finishJob(); } dropWork(); }
    return true;
  }
  /** The nearest there is of it still, or none. */
  function nextOfRound() {
    const all = bridge.roundOf(round);
    if (!all?.can) return null;
    const { x, z } = me();
    let first = null; let least = Infinity;
    for (const job of all.jobs) {
      const spot = job.type === 'plot' ? tileWorldPos(job.plot) : animalWorldPos(job.kind, job.id);
      const to = spot.stand ?? { x: spot.x, z: spot.z + STAND_OFF };
      const d = Math.hypot(to.x - x, to.z - z);
      if (d < least) { least = d; first = job; }
    }
    return first;
  }
  /** There, or if that is nowhere to stand the last place short of it that is. */
  function standable(from, x, z) {
    if (!town || (inside && !inside.house)) {
      walkable = groundFrom(at.x, at.z);
      let least = Infinity; const to = [x, z];
      for (const s of walkable) {
        nearestIn(s, to[0], to[1], shapeTmp);
        const d = Math.hypot(shapeTmp.x - to[0], shapeTmp.z - to[1]);
        if (d < least) { least = d; [x, z] = [shapeTmp.x, shapeTmp.z]; }
      }
    }
    const far = Math.hypot(x - from.x, z - from.z);
    for (let back = 0; back < far - 1; back += 0.6) {
      const k = 1 - back / far; const p = [from.x + (x - from.x) * k, from.z + (z - from.z) * k];
      if (!inTheWay(...p, 0) || waysHave(...p)) return p;
    }
    return [x, z];
  }
  // As near as going.js will look for somewhere to stand, of its own accord.
  const waysHave = (x, z) => [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([a, b]) => !inTheWay(x + a, z + b, 0));
  /* In the house by a finer net: a doorway there is as wide as somebody and a
     hand on either side, and one as coarse as the yard's has none of its knots
     in it. Nothing in there moves but her, so it is made once for each floor. */
  function roomWays() {
    if (!inside) return null;
    if (!inside.house) {
      inside.ways ??= buildWays({ area: inside.walk, blocked: (a, b, room) => a < inside.walk.minX || a > inside.walk.maxX || b < inside.walk.minZ || b > inside.walk.maxZ || inTheWay(a, b, room), cell: 0.12 });
      return inside.ways;
    }
    const { x, z } = inside.middle;
    inside.ways ??= buildWays({ area: { minX: x - 6, maxX: x + 6, minZ: z - 6, maxZ: z + 6 }, blocked: (a, b, room) => !inside.holds(a, b) || inTheWay(a, b, room), cell: 0.1 });
    return inside.ways;
  }
  /** `floor`: that is in the house, up or down in it. `keep`: what there is to be
      done is still to be done when she is there. */
  function goTo(x, z, then = null, { floor = null, keep = false } = {}) {
    if (inCar || door.is || !bridge.getState().farmer) return false;
    if (seat && !seat.leaving) getUp();
    if (privy.on) privy.out();
    const here = inside?.house ? inside.floor : null;
    if ((floor ?? (here && inside.holds(x, z) ? here : null)) !== here) {
      const d = doorBetween(here ?? floor, { x, z });
      if (!d) return false;
      const by = here ? d.in : d;
      return goTo(by.x, by.z, { door: d.id, stand: { x: by.x, z: by.z }, x: d.at.x, z: d.at.z, next: [x, z, then, { floor, keep }] }, { floor: here, keep });
    }
    const from = seat ? seat.spot.stand : at;
    [x, z] = standable(from, x, z);
    const far = Math.hypot(x - from.x, z - from.z);
    const way = far < 0.12 ? [{ x, z }] : roomWays()?.find({ x: from.x, z: from.z }, { x, z }) ?? wayTo({ x: from.x, z: from.z }, { x, z }, { blocked: inTheWay, also: andToday(), walks: inside ? null : town?.walks ?? null, gate: (p) => (!inside && atHome(p) ? town.nino7.wicket : null), home: inside ? null : overTheYard });
    if (!way) return false;
    if (!keep) dropWork();
    going.set(way, { then, far: far > FAR, from: at });
    going.mark = null;
    going.bed = false;
    going.long = far > 7;
    const end = way[way.length - 1];
    showGoal(end.x, end.z, true);
    return true;
  }
  /** Straight on, the way she is facing: down the street, if she is in one, and
      whichever way of it she is nearer to facing. */
  function keepOn() {
    if (inCar || inside || seat || privy.on || !bridge.getState().farmer) return false;
    let node = null;
    if (town && !atHome()) {
      let least = Infinity;
      for (const n of town.walks.near(at.x, at.z, 8, (k) => k.on && k.links.length > 1)) {
        const [dx, dz] = [n.x - at.x, n.z - at.z]; const d = Math.hypot(dx, dz);
        const turn = Math.abs(wrapped(Math.atan2(dx, dz) - facing));
        if (d < 0.8 || turn > 1.9) continue;
        const much = d + 4 * turn + (town.walks.clear(at, n, 0.26) ? 0 : 5);
        if (much < least) { node = n; least = much; }
      }
    }
    dropWork();
    going.mark = null; going.bed = false; // or this would end where the one before it was to
    going.on(facing, node);
    going.long = true;
    if (node && !town.walks.clear(at, node, 0.26)) stepRound();
    return true;
  }
  /* Sent across the town from beside a counter: she is out of the door with it. */
  const outOfTheShop = () => { if (town && inside && !inside.house) leaveShop(); };
  /** To wherever it is she is wanted, which the map has a mark on. */
  function goToMark() {
    const [to] = town && !inCar ? errandMark() : [];
    const p = to && (to.stand ?? to);
    if (!p) return false;
    outOfTheShop();
    if (!goTo(p.x, p.z)) return false;
    going.mark = { x: p.x, z: p.z, asked: performance.now() };
    return true;
  }
  /** Home, from wherever in the town that is, up the stair and in, and when she is
      there to bed. */
  function goToBed() {
    if (!town || inCar) return false;
    outOfTheShop();
    const [x, z] = floorOf('up') ? houseToTown(...NO7.beds[0].by) : [town.nino7.door.x, town.nino7.door.z];
    if (!goTo(x, z, null, { floor: floorOf('up') ? 'up' : null })) return false;
    going.bed = true;
    return true;
  }
  /** Which door of that floor, for somebody going there: where she is may be on
      either side of it. */
  function doorBetween(floor, to) {
    let best = null; let least = Infinity;
    for (const d of floorOf(floor) ? town.nino7.doors : []) {
      if (d.floor !== floor) continue;
      const [near, far] = inside ? [d.in, d] : [d, d.in];
      const long = Math.hypot(near.x - at.x, near.z - at.z) + Math.hypot(to.x - far.x, to.z - far.z);
      if (long < least) { best = d; least = long; }
    }
    return best;
  }
  /** She is at it: through it, and on. */
  function passDoor({ door: id, next = null }) {
    const { mark, bed } = going;
    going.stop();
    stance = 'idle';
    if (!(inside ? leaveHouse(id) : enterHouse(id))) return;
    if (next && goTo(...next)) { going.mark = mark; going.bed = bed; }
  }
  /** What there is to be done is all down in the yard: out of the house to it,
      and down the stair. */
  function downFirst() {
    const job = activeJob ?? jobQueue[0] ?? (round && nextOfRound());
    if (!job || !(inside || raised() > 0.05)) return false;
    const to = jobTarget(job);
    if (goTo(...yardToTown(to.x, to.z), null, { keep: true })) return true;
    dropWork();
    return false;
  }
  /** And if that is somewhere else by now, there. */
  function markMoved(there = false) {
    const { mark } = going;
    if (!mark || (!there && performance.now() - mark.asked < 1000)) return false;
    mark.asked = performance.now();
    const [to] = errandMark(); const p = to && (to.stand ?? to);
    return !!p && Math.hypot(p.x - mark.x, p.z - mark.z) > 2 && goToMark();
  }
  function goStep(dt, corners = 0) {
    const then = going.then();
    if (then?.gone?.()) { halt(); return; }
    if (then?.door && Math.hypot(then.stand.x - at.x, then.stand.z - at.z) < 0.3) { passDoor(then); return; }
    if (then && !then.door && arrivedAt(then)) return;
    if (markMoved()) return;
    const end = going.end();
    /* Whoever she is going to may not be waiting for her. */
    if (then?.p && end && Math.hypot(then.p.x - end.x, then.p.z - end.z) > 1.9 && going.state().gone > 0.4) {
      const p = beside(then.p);
      if (!goTo(p.x, p.z, then)) halt();
      return;
    }
    const looked = draggingCamera || performance.now() - lastDragAt < LOOK_ASIDE_MS ? cameraYaw() + Math.PI : null;
    const to = going.aim(at, onFoot.speed() * dt, looked);
    if (!to) { if (then?.door) { passDoor(then); return; } if (markMoved(true)) return; const { bed } = going; halt(); if (bed && atHome(at)) bridge.sleep(); return; }
    // Where there is no street to follow, she goes where it is looked.
    const { kind, stuck } = going.state();
    if (kind === 'on' && looked !== null && !town) going.on(looked);
    const on = onFoot.along(facing, Math.atan2(to.x, to.z), going.far() ? legs(true) : forTheWay(going.whole(), walkSpeed()), dt, to);
    const [x, z] = [at.x, at.z];
    tread(to.x * on.far, to.z * on.far);
    facing = on.facing;
    stance = 'walking';
    // Round a corner in the one step, if there is one in it.
    const over = dt - on.took;
    if (!going.took(Math.hypot(at.x - x, at.z - z), on.far, on.took)) { if (over > 1e-3 && corners < 6 && going.is()) goStep(over, corners + 1); return; }
    /* Something is in the way that was not when the way was looked for, a cow or
       somebody's lorry: round it, or wait a moment for it to be gone, and after a
       few of those that is as far as she gets. */
    if (!going.again()) { halt(); return; }
    stepRound();
  }
  const stepRound = () => going.round(at, (a, b) => roomWays()?.find(a, b) ?? across(a, b, inTheWay, aboutHer(), 9));
  function aboutHer() {
    const today = andToday();
    if (!town) return today;
    return (x, z) => {
      if (today(x, z)) return true;
      for (const o of townMovers(x, z)) { stepTmp.x = x; stepTmp.z = z; if (pushOut(o, BODY_RADIUS + 0.06, stepTmp)) return true; }
      return false;
    };
  }
  const stepTmp = { x: 0, z: 0 };

  /* What there is that can be touched, and is worth going to. Each is somewhere,
     as high as it is; `stand` is where to go for it, and `fits` whether what is
     then in reach is what was meant. What costs money, or is over once it is
     done, is not done by a touch: she goes there, and the button has it. */
  const beside = (p, off = 1.15) => { const d = Math.hypot(at.x - p.x, at.z - p.z) || 1; const k = Math.min(1, off / d); return { x: p.x + (at.x - p.x) * k, z: p.z + (at.z - p.z) * k }; };
  function touchables() {
    const out = [];
    const world = bridge.getState();
    if (inside?.house) {
      for (const d of inside.doors) out.push({ is: 'leave', door: d.id, x: d.at.x, z: d.at.z, low: 0, high: d.side > 0 ? 0.1 : 1.9, wide: 0.5, stand: d.inside });
      const { bed, shelves } = inside;
      if (bed) out.push({ is: 'bed', x: bed.in.x, z: bed.in.z, low: 0.2, high: 0.7, wide: 0.7, stand: bed, fits: bridge.canSleep() ? (t) => t.type === 'bed' : null });
      if (shelves) out.push({ is: 'shelves', x: shelves.at.x, z: shelves.at.z, low: 0.3, high: 1.3, wide: 0.8, stand: shelves, fits: (t) => t.type === 'shelves' });
      return out;
    }
    if (inside) {
      const { door } = inside;
      out.push({ is: 'leave', x: (door.inside.x + door.outside.x) / 2, z: (door.inside.z + door.outside.z) / 2, low: 0, high: 2, wide: 0.6, stand: door.inside, fits: (t) => t.type === 'leave' });
      // Whoever serves there, and one is served.
      const { counter, counterZone } = inside.report;
      for (const l of seat ? [] : inside.looks ?? []) out.push({ is: 'look', id: l.id, x: l.x, z: l.z, low: l.y - 0.45, high: l.y + 0.45, wide: 0.5, stand: l.stand, fits: (t) => t.look === l.id });
      if (inside.sells && counterZone) out.push({ is: 'counter', x: inside.keeper.x, z: inside.keeper.z, low: 0.5, high: 1.8, wide: 0.6, stand: { x: (counterZone.minX + counterZone.maxX) / 2 * 0.5 + counter.x * 0.5, z: (counterZone.minZ + counterZone.maxZ) / 2 * 0.5 + counter.z * 0.5 }, fits: (t) => t.type === 'counter' });
      return out;
    }
    if (onRoof) {
      const { high, table, plate, door: d } = onRoof;
      return [{ is: 'look', id: 'plate', ...table, low: high + 0.5, high: high + 1.1, wide: 0.5, stand: plate, fits: (t) => t.look === 'plate' }, { is: 'leave', ...d, low: high, high: high + 2, wide: 0.6, stand: { x: d.x, z: d.z + 0.9 }, fits: (t) => t.type === 'leave' }];
    }
    if (atHome()) {
      for (let i = 0; i < bridge.PLOT_COUNT; i += 1) {
        const intent = bridge.plotIntent(i);
        const { x, z } = tileWorldPos(i);
        const [a, b] = yardToTown(x, z);
        if (intent) out.push({ is: 'plot', id: i, x: a, z: b, low: 0.1, high: 0.5, wide: 0.45, bed: [x, z], job: intent === 'unlock' ? null : { type: 'plot', plot: i, kind: intent } });
      }
      for (const kind of bridge.LIVESTOCK_ORDER) {
        const def = bridge.ANIMALS[kind];
        for (const animal of world[def.stateKey]) {
          const intent = bridge.animalIntent(kind, animal.id);
          if (!intent) continue;
          const p = animalWorldPos(kind, animal.id);
          const [a, b] = yardToTown(p.x, p.z);
          out.push({ is: 'animal', id: animal.id, x: a, z: b, low: 0, high: kind === 'cow' ? 1.4 : kind === 'chicken' ? 0.45 : 0.9, wide: kind === 'cow' ? 0.7 : 0.35, job: { type: 'animal', kind, id: animal.id, action: intent } });
        }
      }
      if (armsFull() || bridge.load.home().length) {
        const [gx, gz] = yardToTown(GARAGE_DOOR.x, GARAGE_DOOR.z); const [fx, fz] = yardToTown(GARAGE_DOOR.x, GARAGE_DOOR.z + 1);
        out.push({ is: 'store', x: gx, z: gz, low: 0, high: 2, wide: 1.2, stand: { x: fx, z: fz }, fits: (t) => t.type === 'store' });
      }
      if (mayGoIn()) for (const d of town.nino7.doors) out.push({ is: 'enter', id: d.id, door: d.id, x: d.at.x + d.out.x * 0.2, z: d.at.z + d.out.z * 0.2, low: d.up, high: d.up + (d.up ? 2 : 1.6), wide: d.half, stand: { x: d.x, z: d.z }, out: d.out });
      const [a, b] = yardToTown(PRIVY_FRONT.x, PRIVY_FRONT.z);
      if (!armsFull()) out.push({ is: 'privy', x: a, z: b, low: 0, high: 2, wide: 0.45, stand: { x: a, z: b }, fits: (t) => t.type === 'privy' });
    }
    if (carObject && !inCar) out.push({ is: 'car', x: carAt.x, z: carAt.z, low: 0.2, high: 1.3, wide: 1.1, stand: beside(carAt, 1.6), fits: (t) => t.type === 'car' });
    if (!atHome()) {
      for (const id of doorsHere()) {
        const d = doorOf(id);
        if (d && Math.hypot(d.x - at.x, d.z - at.z) < (id.startsWith('h-') ? 24 : 60)) out.push({ is: 'enter', ...(town && { out: d.out }), id, x: d.x, z: d.z, low: 0, high: 2.2, wide: 0.8, stand: d.outside, fits: (t) => t.type === 'enter' && t.id === id });
      }
    }
    const people = (town ?? citizens)?.people;
    if (!people) return out;
    for (const p of people.people) {
      if (p.gone || p.spot?.theirs || Math.hypot(p.x - at.x, p.z - at.z) > 40) continue;
      out.push({ is: 'person', id: p.id ?? null, p, x: p.x, z: p.z, low: 0.1, high: 1.75, wide: 0.25, stand: beside(p), gone: () => p.gone, fits: (t) => t.p === p || (people.waiting?.() === p && ['key', 'short'].includes(t.what)) });
    }
    if (town) {
      for (const s of people.spots) {
        if (!people.free(s) || Math.hypot(s.x - at.x, s.z - at.z) > 30) continue;
        out.push({ is: 'seat', id: s.id, x: s.x, z: s.z, low: 0.1, high: s.high + 0.3, wide: 0.35, stand: s.stand, fits: (t) => t.what === 'sit' && (t.spot === s || (s.bench && t.spot.bench === s.bench)) });
      }
      // One that has a list is gone to for that, unless there is something to be sold there first.
      for (const s of new Set([...town.centre.stalls, ...town.centre.counters])) out.push({ is: s.id ? 'counter' : 'stall', id: s.id, x: s.seller.x, z: s.seller.z, low: 0.3, high: 1.7, wide: 0.9, stand: s.buyer, ...(s.id && { fits: (t) => t.counter === s.id }) });
    }
    return out;
  }
  const touchTmp = new THREE.Vector3();
  function onScreen(x, y, z) {
    const { clientWidth: w, clientHeight: h } = renderer.domElement;
    const away = touchTmp.set(x, y, z).distanceTo(camera.position);
    touchTmp.project(camera);
    return { x: ((touchTmp.x + 1) / 2) * w, y: ((1 - touchTmp.y) / 2) * h, ahead: touchTmp.z < 1, away, metre: h / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.1, away)) };
  }
  // The wall a door is in would hide it: that is to be seen from the side it opens to.
  const facesUs = (t) => { const [x, z] = [camera.position.x - t.x, camera.position.z - t.z]; return x * t.out.x + z * t.out.z > 0.4 && Math.hypot(x, z) < 16; };
  const inSight = (t) => !town || inside || (t.out ? facesUs(t) : town.view(camera.position, new THREE.Vector3(t.x, (t.low + t.high) / 2 + 0.2, t.z)) > 0.94);
  /** Where on the ground that is, or up against what stands before it. */
  function groundUnder(x, y) {
    const { clientWidth: w, clientHeight: h } = renderer.domElement;
    const way = touchTmp.set((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5).unproject(camera).sub(camera.position).normalize().clone();
    if (inside?.house) return inside.under(camera.position, way);
    const floor = town || inside ? (inside ? 0 : GROUND) : groundAt(at.x, at.z) + raised();
    const down = way.y < -0.004 ? (floor - camera.position.y) / way.y : Infinity;
    const end = camera.position.clone().addScaledVector(way, Math.min(down, 70));
    const share = town ? town.view(camera.position, end) : 1;
    if (share > 0.985) return down < 70 ? { x: end.x, z: end.z } : null;
    end.sub(camera.position).multiplyScalar(share).add(camera.position).addScaledVector(way, -0.5);
    return { x: end.x, z: end.z };
  }

  /** The bed that is: the first whose soil, or whatever stands in it as high as
      that is, the finger is on. Wheat hides the two rows behind it. */
  function bedUnder(list, x, y) {
    const { clientWidth: w, clientHeight: h } = renderer.domElement;
    const far = touchTmp.set((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5).unproject(camera).clone();
    const eye = townToYard(camera.position.x, camera.position.z);
    const to = townToYard(far.x, far.z);
    const [ex, ey, ez] = [eye.x, camera.position.y - GROUND, eye.z];
    const [dx, dy, dz] = [to.x - ex, far.y - GROUND - ey, to.z - ez];
    let first = null; let least = Infinity;
    for (const t of list) {
      if (!t.bed) continue;
      const crop = cropMeshes[activeCropStage(t.id)]?.geometry;
      if (crop && !crop.boundingBox) crop.computeBoundingBox();
      let [from, till] = [0, Infinity];
      for (const [e, d, a, b] of [[ex, dx, t.bed[0] - PLOT_LONG / 2 - 0.05, t.bed[0] + PLOT_LONG / 2 + 0.05], [ey, dy, 0, 0.12 + (crop ? crop.boundingBox.max.y * 0.92 : 0)], [ez, dz, t.bed[1] - PLOT_WIDE / 2, t.bed[1] + PLOT_WIDE / 2]]) {
        const [p, q] = Math.abs(d) < 1e-9 ? (e < a || e > b ? [1, 0] : [0, Infinity]) : [(a - e) / d, (b - e) / d];
        from = Math.max(from, Math.min(p, q)); till = Math.min(till, Math.max(p, q));
      }
      if (from <= till && from < least) { first = t; least = from; }
    }
    return first;
  }
  /** The picture has been touched. True if that meant something. */
  function touchAt(x, y) {
    if (sitsIn()) { further?.(); return true; }
    if (door.is || door.since || inCar || contextLost || !bridge.getState().farmer || bridge.busy?.()) return false;
    const ground = groundUnder(x, y);
    const mine = ground && atHome() && !inside ? townToYard(ground.x, ground.z) : null;
    // A bed is a piece of ground, and one looks at it from above.
    const list = touchables();
    const bed = mine && bedUnder(list, x, y);
    const t = touched(list.filter((k) => !k.bed && inSight(k)), x, y, onScreen) ?? bed ?? touched(list.filter((k) => k.bed && inSight(k)), x, y, onScreen);
    const her = onScreen(at.x, 0.9 + raised(), at.z);
    if (!t && her.ahead && Math.abs(x - her.x) < 0.35 * her.metre && Math.abs(y - her.y) < 0.9 * her.metre) return halt();
    if (t?.job) {
      // One after another, as they are touched.
      halt();
      if (t.job.type === 'plot' ? !isPlotSpokenFor(t.job.plot) : !isAnimalSpokenFor(t.job.kind, t.job.id)) jobQueue.push(t.job);
      showGoal(t.x, t.z, false);
      return true;
    }
    if (t?.bed) { const [a, b] = yardToTown(t.bed[0], t.bed[1] + 0.4); return goTo(a, b); }
    if (t) return goTo(t.stand.x, t.stand.z, t.fits || t.door ? t : null);
    return !!ground && goTo(ground.x, ground.z);
  }
  let cameFor = null; // while it is asked whether she is there: what would be it
  /** Is she near enough now to whatever she came for? Then that is done. */
  function arrivedAt(then) {
    if (Math.hypot(then.x - at.x, then.z - at.z) < 2.4) facing += wrapped(Math.atan2(then.x - at.x, then.z - at.z) - facing) * (then.p ? 0.5 : 0);
    const wasFar = going.far();
    cameFor = then.fits;
    const it = wasFar ? null : nearestTarget();
    cameFor = null;
    if (wasFar && Math.hypot(then.x - at.x, then.z - at.z) < 3) going.near();
    if (!it || !then.fits(it)) return false;
    if (['seat', 'car', 'privy', 'store'].includes(then.is)) { if (Math.hypot(then.stand.x - at.x, then.stand.z - at.z) > 0.7) return false; }
    halt();
    if (!then.p) facing = Math.atan2(then.x - at.x, then.z - at.z);
    bridge.showPrompt(it);
    bridge.runPrompt();
    return true;
  }
  /* A ring on the ground where that is, for as long as she is on her way. */
  const goal = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  goal.name = 'where she is going';
  goal.visible = false;
  goal.renderOrder = 4;
  scene.add(goal);
  const shown = { since: -1e9, stays: false };
  function showGoal(x, z, stays) {
    goal.position.set(x, (inside ? 0 : (town ? GROUND : groundAt(x, z)) + raised({ x, z })) + 0.05, z);
    shown.since = performance.now();
    shown.stays = stays;
  }
  function syncGoal(now) {
    const t = (now - shown.since) / 1000;
    const on = shown.stays ? going.is() && going.end() !== null : t < 0.8;
    goal.visible = on;
    if (!goal.visible) return;
    const first = Math.min(1, t / 0.35);
    goal.scale.setScalar(2.1 - 1.1 * first * (2 - first) + (reducedMotion() ? 0 : 0.09 * Math.sin(t * 5)));
    goal.material.opacity = shown.stays ? 0.85 : 0.85 * Math.max(0, 1 - t / 0.8);
  }

  /** Is that behind the garage, where things grow? */
  const inTheFarm = ({ x, z }) => atHome() && z < inYard(PLAN.farm).z && x < inYard({ x: PLAN.fold.minX, z: 0 }).x;
  let trod = 0; // metres, with somebody's hand on the stick
  let gone = 0; // and by herself, to where somebody touched
  let meant = 0; // how far she was to go this time, if nothing was in her way
  function advanceFarmer(dt) {
    onFoot.from(at);
    meant = 0;
    walkHer(dt);
    onFoot.came(at, dt, meant);
  }
  function walkHer(dt) {
    // She is in the car; the stick is steering, not walking.
    if (inCar) { halt(); onFoot.still(); return; }
    if (seat) { sitStep(dt); onFoot.still(); return; }
    if (privyStep(dt)) { onFoot.still(); return; }
    const world = bridge.getState();
    if (world !== worldRef) {
      worldRef = world;
      dropWork();
      stance = 'idle';
    }

    if (driving()) {
      // Hands on the stick win: the round she was walking is abandoned rather
      // than resumed the moment she is let go of, which would feel haunted.
      dropWork();
      halt();
      const [x, z] = [at.x, at.z];
      steer(dt);
      trod += Math.hypot(at.x - x, at.z - z);
      stance = 'walking';
      throughDoor();
      return;
    }
    heldOn = null;

    if (going.is()) {
      const [x, z] = [at.x, at.z];
      // In pieces, so that a slow machine takes the same corners as a quick one.
      for (let left = Math.min(dt, 0.6); left > 1e-4 && going.is(); left -= 0.1) goStep(Math.min(left, 0.1));
      trod += Math.hypot(at.x - x, at.z - z);
      gone += Math.hypot(at.x - x, at.z - z);
      return;
    }

    /* Anywhere but at home, the farm's errands wait. A tile tapped from a
       shop is a walk across the town and the hills, and she would start it by
       walking into the shop's back wall; they are kept, the way they are kept
       while she is at the wheel, and started once she is in at the gate. */
    if (!atHome()) {
      if (coast(dt)) return;
      stance = 'idle';
      if (around()) turnStep(dt);
      return;
    }

    if (downFirst()) return;
    if (round && !activeJob && !jobQueue.length) {
      activeJob = nextOfRound();
      if (!activeJob) dropWork();
    }
    if (!activeJob && jobQueue.length > 0) {
      activeJob = jobQueue.shift();
      if (activeJob.type !== 'store') handsFree();
    }

    if (activeJob) {
      if (stance === 'crouching') {
        crouchLeft -= dt * 1000;
        const to = towards(activeJob);
        if (to !== null) facing = onFoot.face(facing, to, dt);
        if (crouchLeft <= 0) finishJob();
        return;
      }
      if (walkToJob(activeJob, dt)) {
        stance = 'crouching';
        crouchLeft = CROUCH_MS;
        onFoot.still();
      } else {
        stance = 'walking';
      }
      return;
    }

    /* She no longer trudges back to the gate on her own. Under the queue that
       was the only way to know where she would be next time; now the player
       decides, and putting her back would be undoing their last instruction. */
    if (coast(dt)) return;
    stance = 'idle';
    turnStep(dt);
  }

  /* -------------------------------------------------------------- */
  /* What she could do from where she is standing                      */
  /* -------------------------------------------------------------- */

  /* Reach, in world units. Generous enough that a player does not have to
     land on a tile centre, tight enough that the answer is never ambiguous:
     tiles are 1.15 apart, so this cannot straddle two of them. */
  const REACH = 0.95;

  /** The nearest thing worth offering, or null. Recomputed as she moves. */
  /* -------------------------------------------------------------- */
  /* Driving the harvest to market                                   */
  /* -------------------------------------------------------------- */

  /* The car was set dressing for three steps and is now the second half of
     the game's economy. Walk to it with something sellable in the garage, load
     it, and drive the road out of the yard to the market at the other end.

     Nothing about the Market tab changed. It sells at the same prices over
     the same counter it always did; this is a longer way round to the same
     coins, for a player who would rather drive than tap. The sale itself
     runs the tab's own sellAll over the live inventory on arrival, which is
     what makes the two impossible to double up: the crates in the back are a
     picture of what she set off with, not a second copy of it. */
  let inCar = false;
  let carSpeed = 0;
  let hemmed = { at: -1e9, back: false }; // when somebody last stood in its way, and at which end
  /* Whether the farm is being drawn. While it is not, she and her car go on, and
     nobody else does: and whoever cannot step aside is not in the way. */
  let onShow = false;
  let carHeading = 0;
  const carAt = { x: 4.2, z: 8.4 };
  let arrived = false;
  let knocked = false; // there, and it was shut
  // One flag per viewing place, so arriving at the villa does not disarm the
  // cottage — they are different journeys and the save records them apart.
  const atDream = { house: false, villa: false };

  /* Handling. These are the numbers the whole thing is judged on, so they
     are named rather than buried: a top speed a little over a brisk run, a
     stopping distance you have to plan for, and a steering rate that is
     useless standing still.

     The last one is the difference between a car and a tank. A vehicle that
     turns on the spot is a turret with wheels; a real one only changes
     direction because it is moving, so the steering is scaled by speed and
     falls to nothing as the car stops. Reverse steers the other way for the
     same reason it does in life — the back wheels are leading. */
  const CAR_TOP = 12;
  const CAR_REVERSE_TOP = 4.5;
  const CAR_ACCEL = 7.5;
  const CAR_BRAKE = 15;
  const CAR_COAST = 3.2; // engine braking with the stick centred
  const CAR_TURN = 1.5; // radians a second at full lock, once up to speed
  const CAR_GRIP_SPEED = 3.0; // below this, the steering has not bitten yet
  // CAR_RADIUS is declared up with ROAD_CLEARANCE, because the foliage
  // scatter has to know how much road the car needs before it plants a tree.
  /* Off the tarmac it will not run on. A field is not a road, and a country
     road matters more if leaving it costs something — this is what keeps the
     drive on the route rather than making the route a suggestion. */
  const CAR_OFFROAD_TOP = 5.5;
  /* Gela has been at it (tales.js), and it pulls like a young one. */
  const tuned = () => (bridge.getState().tales?.gela?.tuned !== undefined ? 1.15 : 1);

  const carOnRoad = () => (town
    ? town.onRoad(carAt.x, carAt.z, 0.6)
    : nearestOnAnyRoad(carAt.x, carAt.z).distance <= ROAD_WIDTH / 2 + 0.6);

  // The height of the ground, wherever she is. Khoni's is flat.
  const groundAt = (x, z) => (town ? 0 : terrainGridHeight(x, z));

  /* The parked car, as something to walk round, in the shape Khoni's solids
     are kept in: a box turned the way the car is. */
  const CAR_SOLID = { x: 0, z: 0, hx: 0.75, hz: 1.28, c: 1, s: 0, h: 1.3, id: 'car' };
  let carReach = 0; // how far ahead of its middle, and behind, it has to be asked again whether there is room
  function carSolid() {
    CAR_SOLID.x = carAt.x;
    CAR_SOLID.z = carAt.z;
    CAR_SOLID.c = Math.cos(carHeading);
    CAR_SOLID.s = Math.sin(carHeading);
    return CAR_SOLID;
  }

  /* In Khoni, everything near a point that can move and be walked into. */
  const townMovers = (x, z) => [carSolid(), ...town.traffic.near(x, z), ...cowsAbout(x, z), ...cowsInTheWay()];
  /* Hers as well, if she is walking of her own accord. Sent to see to one, she is
     let past the others: there is no other way in to them. */
  function cowsInTheWay() {
    if (!pens || activeJob || !atHome() || !insideLong(me().x, me().z)) return [];
    return pens.solids().map((o) => { const [x, z] = yardToTown(o.x, o.z); return { ...o, x, z }; });
  }
  /* Would hers be touching somebody else's, there? Only if it is getting
     nearer to it: whatever has come about, she can always drive away. */
  function carMeets(x, z, wasX = carAt.x, wasZ = carAt.z) {
    const touches = (o) => {
      const dx = x - o.x;
      const dz = z - o.z;
      const lx = Math.abs(dx * o.c - dz * o.s);
      const lz = Math.abs(dx * o.s + dz * o.c);
      const [ox, oz] = [Math.max(0, lx - o.hx), Math.max(0, lz - o.hz)];
      return Math.hypot(ox, oz) < CAR_RADIUS - 0.12
        && dx * dx + dz * dz < (wasX - o.x) ** 2 + (wasZ - o.z) ** 2;
    };
    return town.traffic.near(x, z, 6).some(touches);
  }

  /* Does the car fit here? Deliberately not keepOutOfSolids, which resolves a
     blocked step by sliding along the obstruction — right for a person's
     shoulder against a wall, wrong for a ton of car, which should stop. So
     this is a plain yes or no and the caller kills the speed on a no. */
  /** Is it another car that is in the way, of the middle of it or of the end it goes towards? */
  function meetsCar(x, z) {
    if (!town) return false; // there is no traffic in the country
    const way = carSpeed < 0 ? -carReach : carReach; const [dx, dz] = [Math.sin(carHeading) * way, Math.cos(carHeading) * way];
    return carMeets(x, z) || carMeets(x + dx, z + dz, carAt.x + dx, carAt.z + dz);
  }
  function carBlocked(x, z) {
    if (carNoRoom(x, z)) return true;
    if (!carReach) return false;
    /* A longer one has a nose as well. Only the end it is going towards is asked
       about, so that it can always be backed out of where it has got to. */
    const way = carSpeed < 0 ? -carReach : carReach;
    const [dx, dz] = [Math.sin(carHeading) * way, Math.cos(carHeading) * way];
    return carNoRoom(x + dx, z + dz, CAR_RADIUS - 0.12, dx, dz);
  }
  /* In the garage there is a beam on the floor to stop it by, before what is
     stacked along the back; and it can be backed away from that. */
  function atTheBeam(x, z) {
    const to = townToYard(x, z); if (!insideGarage(to.x, to.z)) return false;
    const reach = Math.abs(Math.cos(carHeading - LOT.yaw)) * CAR_SOLID.hz + Math.abs(Math.sin(carHeading - LOT.yaw)) * CAR_SOLID.hx;
    return to.z - reach < GARAGE_AT.z + CAR_STOPS && to.z < townToYard(carAt.x, carAt.z).z;
  }
  function carNoRoom(x, z, CAR_RADIUS_ = CAR_RADIUS, dx = 0, dz = 0) {
    if (town) return town.blocked(x, z, CAR_RADIUS_) || carMeets(x, z, carAt.x + dx, carAt.z + dz) || atTheBeam(x - dx, z - dz);
    // The edge of the modelled world, before anything in it.
    if (Math.abs(x) > WORLD_EDGE || Math.abs(z) > WORLD_EDGE) return true;
    for (const b of SOLIDS.boxes) {
      if (b.id === HER_CAR) continue; // it cannot crash into itself
      if (x > b.minX - CAR_RADIUS_ && x < b.maxX + CAR_RADIUS_
        && z > b.minZ - CAR_RADIUS_ && z < b.maxZ + CAR_RADIUS_) return true;
    }
    for (const p of SOLIDS.posts) {
      if (Math.hypot(x - p.x, z - p.z) < p.r + CAR_RADIUS_) return true;
    }
    return false;
  }

  /* Is the market open to her? Only if she is standing in it — which, since
     her feet cannot carry her out of the farm, means only if she drove.

     Stated as "the car is in the square and she is in it or beside it"
     rather than just "the car is in the square", so parking there and
     driving home again closes the shop behind her. It is a market, not a
     licence.

     Pushed to script.js on change rather than polled by it: the tab re-renders
     once a second anyway, but a second of a dead Buy button after arriving is
     a second of the player thinking it did not work. */
  /* null rather than false, so the first frame always counts as a change and
     pushes the answer across. Starting it at false would have matched the
     real state at the farm gate and therefore pushed nothing — leaving
     script.js on its own open-by-default, with the shop trading happily
     until she drove to the market and back. The default there exists for
     builds with no scene at all; this is the scene taking ownership of it. */
  let shopOpen = null;
  /* Starts null for the same reason shopOpen does: false is also the real
     state at the farm gate, so a false start would match and push nothing,
     leaving the city's shop trading until she had driven there and back. */
  let cityOpen = null;
  /* Two shops now, in two different places, asked the same question: is the
     car here and is she here with it? Both are needed — the car alone means
     she walked off and left it, and her alone means she got out somewhere
     and the car is elsewhere, which cannot happen but is cheap to hold.

     Written once and called twice rather than copied, because the two gates
     have to answer identically or the difference will be a bug nobody finds
     until a player is standing in one of them wondering why the buttons are
     grey. */
  function atPlace(place, radius) {
    if (town) return false;
    const carThere = Math.hypot(carAt.x - place.x, carAt.z - place.z) <= radius;
    const sheIsThere = inCar || Math.hypot(at.x - place.x, at.z - place.z) <= radius;
    return carThere && sheIsThere;
  }

  /* For going to bed, and for what there is to hear. The bell is Khoni's, so it
     is loud under the church, there all over the town, and only just there
     from out in the country. */
  function syncWhereabouts() {
    const who = inCar ? carAt : at;
    if (town) {
      const d = Math.hypot(who.x - SITES.church.x, who.z - SITES.church.z);
      bridge.setWhereabouts?.({ home: atHome(who), farm: inTheFarm(me()), trod, gone, looked, wheel: inCar, town: true, place: inside ? 'shop' : 'khoni', rain: sky2.rain, bell: Math.max(0.3, 1 - d / 160) });
      return;
    }
    bridge.setWhereabouts?.({ home: false, trod, gone, looked, place: inside ? 'shop' : 'road', bell: 0.12 });
  }

  function syncShop() {
    syncWhereabouts();
    const open = atPlace(MARKET, MARKET_RADIUS);
    if (open !== shopOpen) {
      shopOpen = open;
      bridge.setMarketOpen?.(open);
    }
    /* The tools are sold over Hardware & Feed's counter: she has to be
       standing at it, inside. It used to be a circle 6.5 across on the
       pavement out front, which made stopping the car outside the shop
       the same thing as shopping in it — and made the counter in there,
       once there was one, a piece of furniture. */
    // The list is put down by walking away from what it is about.
    if (bridge.counter.open()) { const about = bridge.counter.spot(); if (about ? Math.hypot(about.x - at.x, about.z - at.z) > 1.4 : !inside?.atCounter?.(at.x, at.z)) bridge.counter.shut(); }
    const cityNow = !!(inside && inside.sells === 'tools' && inside.atCounter(at.x, at.z));
    if (cityNow !== cityOpen) {
      cityOpen = cityNow;
      bridge.setCityOpen?.(cityNow);
    }
  }

  /* However long a frame took, the car is driven through it in steps short
     enough that nothing on the way is jumped over. A frame is never cut short
     here (see lastStepAt), and one that had stalled for two seconds used to
     move her twenty-four metres at once and only then ask what was there:
     through a wall, or a minibus. Walking has been taken in pieces all along. */
  const CAR_STEP = 0.05;
  let backs = false;

  function advanceCar(dt) {
    syncShop();
    /* A parked car still lights its headlamps after dusk and still settles
       back onto its springs — a car that only looks like a car while it is
       being driven is a prop again the moment she gets out of it. So the
       animation runs on every path, including this one. */
    if (!inCar || !carObject) { animateCar(dt); return; }
    const stood = carSpeed < 0.3; // where the one for stopping is for going back
    if (stood !== backs) { backs = stood; pedalBox?.classList.toggle('back', stood); }

    for (let left = dt; left > 1e-6; left -= CAR_STEP) rollCar(Math.min(CAR_STEP, left));
    placeCar();
    if (takeTheRoad() || town) {
      animateCar(dt);
      return;
    }
    if (!arrived && Math.hypot(carAt.x - MARKET.x, carAt.z - MARKET.z) <= MARKET_RADIUS * 0.55) {
      if (!bridge.isOpen('market')) {
        // Said once, and the load stays on until there is somebody to buy it.
        if (!knocked) bridge.announce(`🔒 The market is shut for the night. It opens at ${bridge.opensAt('market')}.`);
        knocked = true;
        animateCar(dt);
        return;
      }
      arrived = true;
      const sold = bridge.sellHaul();
      bridge.announce(sold
        ? '🛒 Sold the load at the market!'
        : '🛒 You arrive at the market with an empty boot.');
    }
    // Leaving again re-arms the arrival, so a second run sells a second load.
    if ((arrived || knocked) && Math.hypot(carAt.x - MARKET.x, carAt.z - MARKET.z) > MARKET_RADIUS) arrived = knocked = false;

    /* And the two viewings. Same shape as the market arrival above — driven
       into, announced once, re-armed on leaving — but what it does is record
       rather than sell: the save remembers that she has been, and the Market
       tab stops asking her to go. Announced every time she comes back, since
       driving out to look at it again is a thing a player does and being
       told nothing would read as the game not noticing. */
    for (const key of Object.keys(DREAM_SITES)) {
      const site = DREAM_SITES[key];
      const near = Math.hypot(carAt.x - site.x, carAt.z - site.z);
      if (!atDream[key] && near <= site.radius * 0.6) {
        atDream[key] = true;
        bridge.visitDreamHome?.(key);
      } else if (atDream[key] && near > site.radius) {
        atDream[key] = false;
      }
    }

    /* And the animation last, after the speed has been integrated and the
       car has moved, so the wheels turn at the speed the car has *now*.

       It used to run first, which gave every moving part a one-frame lag.
       At sixty frames a second that is sixteen milliseconds and invisible.
       On a software rasteriser managing three, the car can go from standing
       to five units a second in a single step while its wheels still show
       zero — which is a third of a second of a car sliding on locked
       wheels, and it is what made the test for this flake. */
    animateCar(dt);
  }

  /* The roads there are to be helped along, here or in the country. How fast is
     sensible on each is for two thumbs only. */
  const ROAD_TOP = { highway: CAR_TOP, main: 11, street: 9, lane: 6.5, yard: 4.5 };
  const wheels = {};
  const wheelHere = () => (wheels[town ? 'town' : 'country'] ??= buildWheel(town
    ? [...town.streets.edges.map((e) => ({ id: e.id, samples: e.samples, half: e.half, top: ROAD_TOP[e.cls] })), herDrive()]
    : ROUTES.map((r) => ({ id: r.id, samples: r.samples, half: ROAD_WIDTH / 2, top: THROUGH.has(r.id) ? CAR_TOP : 8 })), { half: CAR_SOLID.hx, turn: CAR_TURN }));
  /* Her own: from the middle of the street, in at the gate, along the tracks that are
     worn there, and into the garage as far as it goes. */
  function herDrive() {
    const { gate, track } = PLAN;
    const mid = (gate.x0 + gate.x1) / 2;
    let out = gate.z; while (out < gate.z + 12 && !town.onRoad(...lotToTown(mid, out), -2.2)) out += 0.1;
    const kept = [PLAN.yard.x + GARAGE_DOOR.x, PLAN.yard.z + GARAGE_AT.z - 0.3];
    const line = new THREE.CatmullRomCurve3([[mid, out], [mid, gate.z + 1.4], [mid, gate.z - 1.2], ...track.filter(([, z]) => z < gate.z - 2.4 && z > kept[1] + 4.6), [kept[0], kept[1] + 3.4], kept].map(([x, z]) => { const [a, b] = lotToTown(x, z); return new THREE.Vector3(a, 0, b); }), false, 'centripetal');
    return { id: 'home', half: 1.5, top: 4, mid: true, samples: line.getSpacedPoints(40).map(({ x, z }) => ({ x, z })) };
  }
  /** How far there is before it would touch something, steered as it is; `way` -1 for behind it. */
  function roomBefore(bend, most, way = 1) {
    let [x, z, h] = [carAt.x, carAt.z, carHeading];
    for (let d = 0.6; d <= most; d += 0.6) {
      h += bend * 0.6; x += Math.sin(h) * 0.6 * way; z += Math.cos(h) * 0.6 * way;
      if (carNoRoom(x, z)) return d - 0.6;
    }
    return Infinity;
  }
  /** With two thumbs: how far to turn it, and no faster than what. */
  function helped(back) {
    if (back) {
      const h = wheelHere().back({ x: carAt.x, z: carAt.z, heading: carHeading, steer: drive.x, over: drive.over });
      const v = Math.max(1, -carSpeed);
      const room = roomBefore(h.steer * CAR_TURN * Math.min(1, v / CAR_GRIP_SPEED) / v, 3.6, -1);
      return { ...h, top: Math.min(h.top, Math.max(1.2, Math.sqrt(2 * CAR_BRAKE * 0.7 * Math.max(0, room - 0.5)))) };
    }
    const clear = (p) => { for (const f of [0.4, 0.7, 1]) if (carNoRoom(carAt.x + (p.x - carAt.x) * f, carAt.z + (p.z - carAt.z) * f)) return false; return true; };
    const h = wheelHere().help({ x: carAt.x, z: carAt.z, heading: carHeading, speed: carSpeed, steer: drive.x, over: drive.over }, clear);
    const v = Math.max(1, carSpeed);
    const room = roomBefore(-h.steer * CAR_TURN * Math.min(1, v / CAR_GRIP_SPEED) / v, (v * v) / (CAR_BRAKE * 1.4) + 1.8);
    return { ...h, top: Math.min(h.top, Math.max(1.4, Math.sqrt(2 * CAR_BRAKE * 0.7 * Math.max(0, room - 0.5)))) };
  }

  /* It has stopped by itself, with the pedal down. That has to be said, or it is only a
     car that will not go. In the garage it is where it should be. */
  function sayWhichWay(help, throttle, dt) {
    if (!help?.ends || Math.abs(carSpeed) > 0.3) { if (Math.abs(carSpeed) > 0.3) atEnd.of = 0; atEnd.for = 0; return; }
    atEnd.of = Math.sign(throttle);
    atEnd.for += dt;
    if (atEnd.for < 0.7 || bridge.garaged() || performance.now() - atEnd.said < 6000) return;
    atEnd.said = performance.now();
    bridge.announce(`🛣️ The road ends here. Turn the wheel, or press ${throttle > 0 ? 'Go' : 'it'} once more to drive on.`);
  }

  function rollCar(dt) {
    /* The stick, read as pedals and a wheel. Screen-up is -z, which is
       forward, so the throttle is the negated one. */
    const throttle = -drive.z;
    const back = carSpeed < -0.05 || (carSpeed < 0.2 && throttle < -0.05);
    const help = drive.hand && (back || throttle > -0.05) ? helped(back) : null;
    const steer = -(help ? help.steer : drive.x);

    if (throttle > 0.05) carSpeed += throttle * CAR_ACCEL * tuned() * dt;
    else if (throttle < -0.05) {
      // Pulling back is the brake while rolling forward and reverse once
      // stopped, which is one control doing the job players expect of it.
      carSpeed += throttle * (carSpeed > 0.2 ? CAR_BRAKE : CAR_ACCEL) * dt;
    } else {
      const drop = CAR_COAST * dt;
      carSpeed -= Math.sign(carSpeed) * Math.min(Math.abs(carSpeed), drop);
    }

    const pulls = tuned();
    const top = (carOnRoad() ? CAR_TOP : CAR_OFFROAD_TOP) * pulls;
    carSpeed = Math.max(-CAR_REVERSE_TOP, Math.min(top, carSpeed));
    // Its foot off, and on to the brake if it has to be: not from the one speed to the other.
    if (Math.abs(throttle) > 0.05) sayWhichWay(help, throttle, dt);
    if (help && back) carSpeed = Math.max(-help.top, carSpeed);
    else if (help && carSpeed > help.top) carSpeed = Math.max(help.top, carSpeed - CAR_BRAKE * dt - Math.max(0, throttle) * CAR_ACCEL * dt);

    const bite = Math.min(1, Math.abs(carSpeed) / CAR_GRIP_SPEED);
    carHeading += steer * CAR_TURN * bite * dt * (carSpeed < 0 ? -1 : 1);

    /* In town the car will not be driven at anybody: however hard the pedal
       is down, it goes no faster than it could stop from before the nearest
       person in its way. They are getting out of the way as well, so it is
       seldom felt as more than a lift of the foot. */
    if (onShow && around() && Math.abs(carSpeed) > 0.05) {
      const back = carSpeed < 0;
      const from = [carAt.x, carAt.z, carHeading + (back ? Math.PI : 0), CAR_SOLID.hz, CAR_SOLID.hx];
      const room = Math.min(around().people.ahead(...from), town?.strays.ahead(...from) ?? Infinity);
      // And, however long a frame has taken, not past them within it.
      const safe = Math.min(Math.sqrt(2 * CAR_BRAKE * 0.8 * Math.max(0, room - 0.4)), Math.max(0, room - 0.15) / Math.max(dt, 0.016));
      if (safe < 1.2 && Math.abs(throttle) > 0.3) hemmed = { at: performance.now(), back };
      carSpeed = back ? Math.max(carSpeed, -safe) : Math.min(carSpeed, safe);
    }

    const nx = carAt.x + Math.sin(carHeading) * carSpeed * dt;
    const nz = carAt.z + Math.cos(carHeading) * carSpeed * dt;
    if (carBlocked(nx, nz)) {
      /* What it only just touches it is eased past, with two thumbs: a gatepost, the
         corner of a wall. There is no feeling that through glass. */
      const by = (x, z, k) => [x - Math.cos(carHeading) * k, z + Math.sin(carHeading) * k];
      const aside = drive.hand && Math.abs(throttle) > 0.05 && !meetsCar(nx, nz) && [0.06, -0.06, 0.12, -0.12].find((k) => !carBlocked(...by(nx, nz, k)));
      if (aside) {
        // No quicker to the side than it goes on: it is a car.
        const k = Math.sign(aside) * Math.min(Math.abs(aside), Math.hypot(nx - carAt.x, nz - carAt.z));
        const to = [by(nx, nz, k), by(carAt.x, carAt.z, k)].find((p) => !carBlocked(...p));
        if (to) [carAt.x, carAt.z] = to;
        carSpeed = Math.sign(carSpeed) * Math.min(Math.abs(carSpeed), 1.4);
        return;
      }
      if (town && Math.abs(carSpeed) > 1) sayRoadEnds(nx, nz);
      carSpeed = 0; // a wall is a wall
    } else {
      carAt.x = nx;
      carAt.z = nz;
    }
  }

  /* Sits the car on the ground and leans it into the slope it is crossing.
     The pitch and roll are read from terrainHeight a wheelbase apart rather
     than from any surface normal, which is the same trick a physics engine
     would use with four raycasts and costs four arithmetic calls here. */
  /* -------------------------------------------------------------- */
  /* What makes it read as a car rather than a car-shaped object      */
  /* -------------------------------------------------------------- */

  /* Four things, in the order they matter from the chase camera.

     Wheels that turn. A vehicle whose wheels are welded is a sled, and at
     twelve units a second the eye catches it immediately even though each
     wheel is a dozen pixels across. The kit gives them as named nodes, so
     this is arithmetic rather than modelling.

     Front wheels that steer. The same point one step further: the car
     already turns, and until now nothing about it pointed where it was
     going.

     A body that leans on its springs. Rolled into a corner, pitched under
     the brakes. Applied to the `body` node alone rather than to the whole
     model, which is the physical truth — the shell moves on its suspension
     and the contact patches do not — and also the thing that stops the
     wheels lifting off the road when it rolls.

     Lamps. Two red at the back that come on under braking and in reverse,
     two white at the front that light after dusk. */
  const WHEEL_RADIUS = 0.3; // the wheel nodes sit exactly this far up
  const MAX_STEER = 0.42; // radians of lock at the front wheels
  const ROLL_PER_G = 0.085;
  const PITCH_PER_G = 0.05;
  const SUSPENSION_EASE = 0.12;

  let wheelSpin = 0;
  let steerAngle = 0;
  let bodyRoll = 0;
  let bodyPitch = 0;
  let lastCarSpeed = 0;
  let carLamps = null;

  /* Lamps, built here rather than modelled: the kit's sedan has its lights
     painted into the texture atlas, which cannot be turned on. Four small
     emissive plates sitting just proud of the bodywork do what a texture
     cannot, and cost four quads. */
  function dressCar() {
    if (!carParts?.body || carLamps) return;
    const make = (hex) => new THREE.MeshStandardMaterial({
      name: 'car-lamp',
      color: hex,
      emissive: new THREE.Color(hex),
      emissiveIntensity: 0,
      roughness: 0.4,
      metalness: 0,
    });
    const lamp = (material, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      m.position.set(x, y, z);
      if (z < 0) m.rotation.y = Math.PI;
      carParts.body.add(m);
      return m;
    };
    const rack = roofRack(yardPaint);
    rack.position.set(0, ROOF.y, ROOF.z);
    rack.add(roofLoad);
    carParts.body.add(casts(rack));
    const rear = make(0xd8200c);
    const front = make(0xfff0c4);
    /* Placed off the body's measured box rather than by eye: it runs x ±0.75,
       y 0 to 1.15, z ±1.275 in its own space. The first attempt put them at
       z ±1.02 and x ±0.30, which buried all four inside the bodywork — four
       lamps lighting the inside of a car. A hair proud of the panel is where
       a lamp goes. */
    carLamps = {
      rear: [lamp(rear, 0.47, 0.52, -1.285, 0.26, 0.13), lamp(rear, -0.47, 0.52, -1.285, 0.26, 0.13)],
      front: [lamp(front, 0.47, 0.50, 1.285, 0.24, 0.12), lamp(front, -0.47, 0.50, 1.285, 0.24, 0.12)],
      rearMat: rear,
      frontMat: front,
    };
  }

  /* And where there are cars with a shape to them, hers is one (coachwork.js):
     the old saloon, with her rack on it, and her at the wheel. What the kit's
     was made of stays in there, unseen, for the sums that are done on it. */
  let coach = null; // { cars, sprung, riders }
  async function reshapeCar() {
    if (!carObject || coach) return;
    await mapOpened;
    const cars = outThere.buildCoaches({ surfaces: paints.sheets, snow: paints.uniforms.uSnow }, { most: 1 });
    for (const level of [1, 0]) { await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0))); cars.build('hers', level); }
    await madeReady(cars.group, carObject.parent ?? scene);
    const own = new THREE.Group(); // at its own size, whatever that of the other
    own.scale.setScalar(1 / carObject.scale.x);
    const sprung = new THREE.Group();
    const rack = roofLoad.parent;
    carObject.traverse((o) => { if (o.isMesh) o.layers.set(2); });
    rack.traverse((o) => { o.layers.set(0); });
    rack.position.set(0, 1.5, -0.3);
    sprung.add(rack);
    own.add(cars.group, sprung);
    carObject.add(own);
    Object.assign(CAR_SOLID, { hx: 0.77, hz: 1.76, h: 1.45 });
    herCar.long = CAR_SOLID.hz; herCar.wide = CAR_SOLID.hx; herCar.shows = true;
    carReach = 0.7;
    coach = { cars, sprung, own, riders: null };
  }
  /** How much of the car it used to be is still to be seen. */
  const carKit = () => { let n = 0; carObject?.traverse((o) => { if (o.isMesh && o.visible && o.layers.test(camera.layers) && o.material.name !== 'coachwork' && !coach?.own.getObjectById(o.id)) n += 1; }); return n; };
  function seatHer(stock) {
    if (!coach) return;
    coach.riders = outThere.buildRiders(stock, { most: 1, driver: () => asTheyAre(bodyGender, bridge.kept?.()) });
    coach.own.add(coach.riders.group);
  }
  function drawCoach(brake) {
    const { cars, sprung, riders } = coach;
    const off = Math.hypot(camera.position.x - carAt.x, camera.position.z - carAt.z);
    const at = { kind: 'hers', x: 0, z: 0, yaw: 0, paint: '#7f9fae', own: 0.37 };
    cars.begin();
    cars.add({ ...at, off: Math.min(off, 20), roll: -wheelSpin * (WHEEL_RADIUS / 0.29), steer: steerAngle, lights: skyNight > 0.4 ? 1 : 0, brake: brake ? 1 : 0, pitch: -bodyPitch, lean: bodyRoll, muck: 0.45, snow: inCar ? 0 : 1 });
    cars.end();
    sprung.rotation.set(bodyPitch, 0, bodyRoll, 'ZXY');
    if (!riders) return;
    riders.group.visible = inCar;
    if (inCar) { riders.begin(); riders.board(Object.assign(coach.at ??= at, { steer: steerAngle, pitch: -bodyPitch }), off); riders.end(); }
  }

  /* Everything above, stepped once a frame. Split out of placeCar because
     placeCar answers "where is the car" and this answers "what is it doing",
     and the second needs a dt the first has never had. */
  function animateCar(dt) {
    if (!carParts) return;

    /* Spin from ground speed, not from the throttle: a wheel's rate is its
       car's speed over its own radius, which is what keeps the tread still
       relative to the road instead of scrabbling. Negative because a car
       going forward (+Z) turns its wheels the way a positive X rotation does
       not. */
    wheelSpin -= (carSpeed / WHEEL_RADIUS) * dt;
    /* Wrapped, or after ten minutes of driving this is a number big enough
       that single-precision loses the fractional part and the wheels start
       stepping in visible jerks. */
    wheelSpin %= Math.PI * 2;

    // Steering eased rather than snapped: a wheel takes a moment to come off
    // lock, and the ease is what makes it look attached to a hand.
    const wantSteer = inCar ? -drive.x * MAX_STEER : 0;
    steerAngle += (wantSteer - steerAngle) * Math.min(1, dt * 9);

    for (const [k, part] of Object.entries(carParts)) {
      if (k === 'body' || !part) continue;
      const steered = k === 'fl' || k === 'fr';
      part.rotation.set(wheelSpin, steered ? steerAngle : 0, 0, 'YXZ');
    }

    /* Lateral acceleration is speed times yaw rate, which is the physics
       definition and not an approximation of it — and yaw rate here is the
       steering the car is actually getting, bite and all, so the lean
       answers what the car is doing rather than what the stick asked for. */
    const bite = Math.min(1, Math.abs(carSpeed) / CAR_GRIP_SPEED);
    const yawRate = inCar ? -drive.x * CAR_TURN * bite * (carSpeed < 0 ? -1 : 1) : 0;
    const lateral = carSpeed * yawRate;
    const along = dt > 0 ? (carSpeed - lastCarSpeed) / dt : 0;
    lastCarSpeed = carSpeed;

    const wantRoll = THREE.MathUtils.clamp(lateral * ROLL_PER_G * 0.1, -0.16, 0.16);
    const wantPitch = THREE.MathUtils.clamp(-along * PITCH_PER_G * 0.1, -0.08, 0.08);
    /* The spring settles in the same wall-clock time whatever the frame rate,
       which a bare per-frame factor does not: 0.12 a frame is a fifth of a
       second at 60fps and a second and a half at six, so the same car would
       have soft springs on a phone and firm ones on a desktop. Written as the
       fraction left after `dt` seconds of decaying at the 60fps rate. */
    const settle = 1 - (1 - SUSPENSION_EASE) ** (dt * 60);
    bodyRoll += (wantRoll - bodyRoll) * settle;
    bodyPitch += (wantPitch - bodyPitch) * settle;
    if (carParts.body) {
      carParts.body.rotation.set(bodyPitch, 0, bodyRoll, 'ZXY');
      // The shell squats a little under the same forces that tilt it.
      carParts.body.position.y = 0.15 - Math.abs(bodyRoll) * 0.06;
    }

    if (!carLamps) return;
    /* Brake lights on when she is asking the car to slow or go backwards —
       not merely when the car is slowing, which would light them every time
       she lifted off.

       The two conditions have to *tile*, and the first version's did not:
       braking wanted `carSpeed > -0.1` and reversing wanted
       `carSpeed < -0.2`, leaving a tenth of a unit a second between them
       where the stick is hard back and the lamps are dark. Narrow enough to
       be invisible at sixty frames a second and wide enough for a car
       decelerating through it to be sampled there on a slow one, which is
       how a test caught it. The stick being back is now enough on its own. */
    const stickBack = inCar && drive.z > 0.05;
    if (coach) drawCoach(stickBack || (inCar && carSpeed < -0.1));
    carLamps.rearMat.emissiveIntensity = stickBack || (inCar && carSpeed < -0.1) ? 2.4 : 0.15;
    // Headlights follow the same night the lamps in the yard do.
    carLamps.frontMat.emissiveIntensity = skyNight > 0.4 ? 2.2 : 0;
  }

  const CAR_WHEELBASE = 1.3;
  const CAR_TRACK = 0.8;
  function placeCar() {
    if (!carObject) return;
    const sin = Math.sin(carHeading);
    const cos = Math.cos(carHeading);
    const y = groundAt(carAt.x, carAt.z) + ROAD_LIFT;
    const front = groundAt(carAt.x + sin * CAR_WHEELBASE, carAt.z + cos * CAR_WHEELBASE);
    const back = groundAt(carAt.x - sin * CAR_WHEELBASE, carAt.z - cos * CAR_WHEELBASE);
    const left = groundAt(carAt.x + cos * CAR_TRACK, carAt.z - sin * CAR_TRACK);
    const right = groundAt(carAt.x - cos * CAR_TRACK, carAt.z + sin * CAR_TRACK);

    carObject.position.set(carAt.x, y, carAt.z);
    carObject.rotation.set(0, 0, 0);
    carObject.rotateY(carHeading);
    carObject.rotateX(-Math.atan2(front - back, CAR_WHEELBASE * 2));
    carObject.rotateZ(Math.atan2(left - right, CAR_TRACK * 2));
  }

  /* What she has with her, to be seen: in crates, like those in the storehouse
     and drawn by the same hand. Two in her arms are all she can carry. Six go on
     the roof of the car, on a rack, which is how anything gets to a bazaar there;
     everything she is taking is in one of them, and what there is most of is in
     more than one. */
  const TO_A_CRATE = 12;
  const ON_THE_ROOF = 6;
  const ROOF = { y: 1.17, z: -0.2 }; // the middle of the rack, on the car's own body
  const crateOf = Object.fromEntries(bays.map(({ key, mesh }) => [key, mesh]));
  const armful = new THREE.Group();
  const roofLoad = new THREE.Group();
  armful.name = 'armful';
  roofLoad.name = 'roof-load';
  /* What is not in a crate of its own goes on top of what is. */
  const LOOSE = ['wheat', 'wool', 'egg', 'milk'];
  /** As many crates as that comes to, but one of everything first. */
  function cratesOf(goods, most) {
    const each = [...goods].sort((a, b) => b.qty - a.qty).slice(0, most).map(({ key, qty }) => ({ key, qty, n: 1 }));
    for (let n = each.length; n && n < most; n += 1) {
      const next = each.reduce((a, b) => (b.qty / b.n > a.qty / a.n ? b : a));
      if (next.qty / next.n <= TO_A_CRATE) break;
      next.n += 1;
    }
    return each.flatMap(({ key, n }) => Array(n).fill(key)).sort((a, b) => LOOSE.indexOf(a) - LOOSE.indexOf(b));
  }
  function stack(group, keys, size, place) {
    group.clear(); // the shapes in it are the storehouse's
    keys.forEach((key, i) => {
      const { geometry, material } = crateOf[key];
      const crate = new THREE.Mesh(geometry, material);
      crate.name = `load-${key}`;
      crate.scale.setScalar(size);
      crate.position.set(...place(i));
      group.add(casts(crate));
    });
  }
  const CRATE_LOW = 0.74; // where the lower one is held
  let loadShown = '';
  /** Once a frame: is what is drawn what she has? */
  function syncLoad() {
    const [arms, car] = [bridge.load.arms(), bridge.load.car()];
    const now = `${bridge.load.list(arms)}|${bridge.load.list(car)}`;
    armful.visible = !inCar;
    // Not from close behind it, or it is all that there is to be seen.
    roofLoad.visible = !inCar || Math.hypot(camera.position.x - carAt.x, camera.position.z - carAt.z) > 5;
    if (now === loadShown) return;
    loadShown = now;
    if (!armful.parent) farmer.add(armful);
    stack(armful, cratesOf(arms, 2), 0.8, (i) => [0, CRATE_LOW + i * 0.21, 0.36]);
    stack(roofLoad, cratesOf(car, ON_THE_ROOF), 0.76, (i) => (i < 4
      ? [i % 2 ? 0.232 : -0.232, 0.03, i < 2 ? -0.19 : 0.19]
      : [i % 2 ? 0.232 : -0.232, 0.24, 0]));
  }
  const armsFull = () => bridge.load.arms().length > 0;

  /** Is the car near enough to that to be unloaded there? */
  const CAR_IS_BY = 24;
  const carIsBy = (x, z) => !!carObject && !inCar && Math.hypot(carAt.x - x, carAt.z - z) < CAR_IS_BY;

  const hoursOfBazaar = () => (bridge.isOpen('bazaar')
    ? `open until ${bridge.shutsAt('bazaar')}`
    : `shut until ${bridge.opensAt('bazaar')}`);
  /** At the storehouse: an armful out of it, or back into it. */
  function storeAct(act) {
    if (act !== 'take') {
      bridge.load.putBack();
      bridge.announce('🧺 All back on the shelf.');
      return true;
    }
    const goods = bridge.load.take();
    if (!goods.length) return false;
    bridge.announce(`🧺 ${bridge.load.list(goods)} to carry. The bazaar is ${hoursOfBazaar()}.`);
    return true;
  }
  /* She cannot dig with her arms full. */
  function handsFree() {
    if (!armsFull()) return;
    bridge.load.putBack();
    bridge.announce('🧺 That has gone back in the storehouse for now.');
  }

  function boardCar() {
    if (inCar || !carObject || seat || privy.on) return false;
    /* Loaded from the garage, so only at home. Anywhere else she gets back into
       the car with whatever it already had in it. */
    const home = atHome();
    const cargo = bridge.load.stow(home);
    handsOff();
    inCar = true;
    bridge.putAway(null);
    carSpeed = 0;
    arrived = false;
    /* The camera stays the player's throughout. followCar only steers the
       angle back when nobody is holding it, so a drag no longer fights the
       chase — see that function for why being unable to look around was the
       worst thing about the drive. */
    lastDragAt = performance.now();
    if (home) {
      bridge.announce(cargo.length
        ? `🚚 Loaded ${cargo.map((c) => c.emoji).join('')} — to the bazaar, ${hoursOfBazaar()}, or out of town to the market.`
        : '🚗 Nothing to sell, but the road is there.');
    }
    return true;
  }

  function leaveCar() {
    if (!inCar) return false;
    handsOff();
    inCar = false;
    carSpeed = 0;
    if (atHome(carAt)) bridge.load.unloadCar(); // into the storehouse, where it came from
    // Put away, it is there in the morning.
    const to = townToYard(carAt.x, carAt.z);
    const away = !!town && insideGarage(to.x, to.z);
    bridge.putAway(away ? (Math.cos(carHeading - LOT.yaw) < 0 ? 'nose' : 'tail') : null);
    if (away) bridge.announce('🏠 The car is in the garage.');
    /* Put down beside the driver's door rather than wherever she was when
       she got in, which could be sixty metres away at the other end of the
       road. Offset across the car's own heading so she never lands inside
       it. */
    at.x = carAt.x + Math.cos(carHeading) * 1.7;
    at.z = carAt.z - Math.sin(carHeading) * 1.7;
    // In a street there may be a wall there. Whichever side of it is open.
    if (town) town.solids.push(at.x, at.z, BODY_RADIUS, at, townMovers(at.x, at.z));
    facing = carHeading;
    return true;
  }

  /* The chase camera. Behind and above, easing rather than rigid, and aimed
     a little ahead of the car — the three things that separate a camera that
     follows a car from one bolted to its roof. The easing is also what makes
     a turn read as a turn: the shot swings in after the car rather than with
     it, which is the whole look of driving in a game seen from outside. */
  const CHASE_BACK = rich ? 6.9 : 8.5;
  const CHASE_UP = rich ? 2.7 : 3.6;
  const CHASE_EASE = 0.10;
  /* Every easing the cameras do is a share of what is left, thirty times a
     second. It used to be that share of it every picture drawn, which is the
     same thing on a machine that draws thirty. On a telephone that managed
     twelve the camera was two and a half times as slow to come after her, and
     walking, she was that much nearer the edge of the picture.

     No more than ten at once, or a picture that was a second in coming would
     be a jump. */
  let easings = 1;
  const shareNow = (share) => 1 - (1 - share) ** easings;
  /* How long after the player lets go of the camera before it starts finding
     its way back behind the car. Long enough to look at something and still
     be looking at it; short enough that letting go means letting go. */
  const LOOK_ASIDE_MS = 1400;
  const chaseTmp = new THREE.Vector3();
  const lookTmp = new THREE.Vector3();
  let draggingCamera = false;
  let lastDragAt = 0;
  let looked = 0; // how far round, with a finger, in all
  let lookedFrom = 0;
  controls.addEventListener('start', () => { draggingCamera = true; lookedFrom = cameraYaw(); });
  controls.addEventListener('end', () => {
    draggingCamera = false;
    looked += Math.abs(wrapped(cameraYaw() - lookedFrom));
    lastDragAt = performance.now();
  });

  /* The chase camera, which now lets go when the player takes hold of it.

     The first version simply disabled the orbit controls for the whole drive
     and drove the camera by hand. That is the easy way to stop the two
     fighting, and it costs the player the ability to look at anything —
     glance at the market coming up on the left, check what is behind, see
     where the road goes before committing to the bend. On a drive that lasts
     a minute each way, being unable to turn your head is the single least
     comfortable thing about it.

     So the controls stay live and this only moves what they orbit *around*:
     the target follows the car always, and the camera's own angle is eased
     back to behind the car only while nobody is holding it. Drag and it is
     yours; let go and it comes back on its own.

     setAzimuthalAngle rather than moving camera.position, because the angle
     is the controls' own state — writing the position instead would put the
     two out of step and the next drag would jump. */
  function followCar() {
    lookTmp.set(
      carAt.x + Math.sin(carHeading) * 3,
      groundAt(carAt.x, carAt.z) + 1.1,
      carAt.z + Math.cos(carHeading) * 3,
    );
    /* The target is moved rather than lerped toward, minus the same easing —
       lerping a target that is itself chasing a moving car compounds two lags
       into a camera that trails visibly behind at speed. */
    controls.target.lerp(lookTmp, shareNow(CHASE_EASE * 1.6));

    /* Moved as a position rather than as an angle, because this version of
       OrbitControls has getAzimuthalAngle but no setter for it — checked in
       the vendored file rather than assumed from the docs, after the setter
       version threw on every frame of the first drive.

       Writing the position works because update() derives its spherical from
       wherever the camera actually is, every call: it reads object.position
       against target, converts, applies whatever the player's drag has
       queued, and writes back. So the two compose instead of fighting — this
       nudges the camera home, the drag turns it, and update() is the only
       thing that finally sets the position. */
    const holding = draggingCamera || performance.now() - lastDragAt < LOOK_ASIDE_MS;
    if (!holding) {
      const bx = carAt.x - Math.sin(carHeading) * CHASE_BACK;
      const bz = carAt.z - Math.cos(carHeading) * CHASE_BACK;
      chaseTmp.set(bx, groundAt(bx, bz) + CHASE_UP, bz);
      camera.position.lerp(chaseTmp, shareNow(CHASE_EASE));
    }
    controls.update();
  }

  function nearestTarget() {
    const world = bridge.getState();
    if (!world.farmer) return null;

    /* At the wheel there is exactly one thing she can do, and it is not
       harvesting anything — the plots and the pen are sixty metres behind
       her and the reach search below would happily offer one of them from
       the driving seat. */
    if (inCar) {
      return Math.abs(carSpeed) < 0.4 && !(drive.hand && drive.z < 0) // stood, and not only waiting for somebody
        ? { type: 'park', distance: 0 }
        : null;
    }

    // On her way of her own accord there is one thing to say to her.
    if (going.far()) return { type: 'halt', distance: 0 };
    if (round) return { type: 'halt', distance: 0, left: bridge.roundOf(round)?.can ?? 0 };

    if (bridge.counter.open()) return null; // the list is all there is to press
    if (inside?.house) return inReachIndoors();
    /* In a shop there is one thing to do, and it is to leave — offered on
       the mat inside the door. */
    if (inside) {
      if (seat) return seat.leaving ? null : inTown('stand', '🚪 Slip out');
      const d = Math.hypot(inside.door.inside.x - at.x, inside.door.inside.z - at.z);
      /* And at a counter that sells something, to be served: in a small room that is
         no further from the door than an arm is long, and it goes by which is nearer. */
      const { counter } = inside.report; const served = inside.sells && inside.atCounter(at.x, at.z);
      if (d <= DOOR_REACH && !(served && Math.hypot(counter.x - at.x, counter.z - at.z) < d)) return { type: 'leave', id: inside.report.id, name: inside.report.name, distance: d };
      if (served) {
        const door = town && doorOf(inside.report.id)?.outside; // and what is in the car goes along with her, where that is at the door
        return { type: 'counter', id: inside.report.id, name: inside.report.name, sells: inside.sells, by: !!door && carIsBy(door.x, door.z), distance: 0 };
      }
      // Or before something that there is more to be said about than one sees.
      let best = null;
      for (const l of inside.looks ?? []) {
        const far = Math.hypot(l.stand.x - at.x, l.stand.z - at.z);
        if (far < Math.min(l.wide, best?.distance ?? 9)) best = { type: 'look', id: inside.report.id, name: inside.report.name, look: l.id, label: `🔎 Look at ${l.name}`, spot: l.stand, distance: far };
      }
      return best;
    }

    if (onRoof) {
      const far = (p) => Math.hypot(p.x - at.x, p.z - at.z);
      if (far(onRoof.plate) < 0.8) return { type: 'look', id: 'hall', name: 'City Hall', look: 'plate', label: '🔎 Read what it says', spot: onRoof.plate, distance: 0 };
      return far(onRoof.door) < 1.6 ? { type: 'leave', id: 'hall', label: '🚪 Down again', distance: 0 } : null;
    }
    if (privy.on) return privy.done ? { type: 'privy', act: 'out', distance: 0 } : null;
    let best = null;
    const who = town ? me() : at;
    const consider = (candidate, pos) => {
      const d = Math.hypot(pos.x - who.x, pos.z - who.z);
      if (d > REACH || (best && d >= best.distance)) return;
      best = { ...candidate, distance: d };
    };
    const considerCar = () => {
      if (!carObject) return;
      const d = Math.hypot(carAt.x - at.x, carAt.z - at.z);
      if (d <= REACH + 1.4 && (!best || d < best.distance)) {
        best = { type: 'car', distance: d, load: 0 };
      }
    };

    /* At home, whatever there is to do in the yard; and then whatever there is
       to do in the town, which goes on round it. */
    if (town) {
      if (atHome()) {
        yardTarget(world, consider);
        for (const d of mayGoIn() ? town.nino7.doors : []) {
          const far = Math.hypot(d.x - at.x, d.z - at.z);
          if (far <= DOOR_REACH && Math.abs(raised() - d.up) < 0.4 && (!best || far < best.distance)) best = { type: 'enter', id: d.id, label: d.floor === 'up' ? '🚪 Go in' : d.side > 0 ? '🚪 Down to the kitchen' : '🚪 Down to the living room', distance: far };
        }
      }
      return best ?? townTarget();
    }

    /* A shop's door, from the pavement in front of it. */
    for (const id of doorsHere()) {
      const door = doorOf(id);
      if (!door) continue;
      const d = Math.hypot(door.outside.x - at.x, door.outside.z - at.z);
      if (d < 14 && ENTERABLE[id].office && !offices) officesReady();
      if (d <= DOOR_REACH && (!best || d < best.distance)) {
        best = { type: 'enter', id, name: door.name, distance: d };
      }
    }

    /* The car, offered last so a door still wins. Its own reach is wider: she
       is walking up to a vehicle, and the sedan is a metre and a half wide
       before she gets to the door handle. */
    considerCar();
    /* And somebody to talk to, if they are nearer than the car; but whoever is
       standing by a door is not in the way of it. */
    if (citizens && best?.type !== 'enter') {
      const somebody = whoIsBy(citizens.people);
      if (somebody && somebody.score < (best?.distance ?? Infinity)) return inTown('talk', `💬 Talk to ${citizens.talk.nameOf(somebody.p)[0]}`, { p: somebody.p });
    }
    return best;
  }

  /** In the house: the doors, the bed when it is time for it, and the shelves with
      what is in store. */
  function inReachIndoors() {
    let best = null;
    const near = (p, reach, what) => { const d = Math.hypot(p.x - at.x, p.z - at.z); if (d <= reach && (!best || d < best.distance)) best = { ...what, distance: d }; };
    for (const d of inside.doors) near(d.inside, DOOR_REACH - 0.25, { type: 'leave', id: d.id, label: `🚪 ${inside.floor === 'up' ? 'Out' : 'Up and out'} at the ${d.side > 0 ? 'front' : 'back'}` });
    if (bridge.canSleep()) for (const b of inside.beds) near(b, b.id === 'hers' ? 1.1 : 0.85, { type: 'bed' });
    if (inside.shelves) near(inside.shelves, 0.9, { type: 'shelves' });
    return best;
  }

  /** Whatever in the yard there is something to do to, offered to `consider`. */
  const PLOT_REACH = PLOT_LONG / 2 - 0.35;
  function yardTarget(world, consider) {
    if (!armsFull()) consider({ type: 'privy', act: 'in' }, PRIVY_FRONT);
    const act = armsFull() ? 'back' : bridge.load.home().length ? 'take' : null;
    if (act) consider({ type: 'store', act }, insideGarage(me().x, me().z) ? me() : GARAGE_DOOR);
    for (let i = 0; i < bridge.PLOT_COUNT; i += 1) {
      const intent = bridge.plotIntent(i);
      // plotIntent is null for a tile there is nothing useful to do to.
      if (!intent) continue;
      /* A plot is half as long again as it is wide, so it is reached for all
         along the middle of it: from its centre alone there was a place on the
         path between every two of them with nothing in reach at all. */
      const { x, z } = tileWorldPos(i);
      consider({ type: 'plot', plot: i, intent }, { x: x + Math.max(-PLOT_REACH, Math.min(PLOT_REACH, me().x - x)), z });
    }

    for (const kind of bridge.LIVESTOCK_ORDER) {
      const def = bridge.ANIMALS[kind];
      world[def.stateKey].forEach((animal, index) => {
        const intent = bridge.animalIntent(kind, animal.id);
        if (intent) consider({ type: 'animal', kind, id: animal.id, intent }, animalSlot(kind, index, me()));
      });
    }
  }

  /* Reported to the UI rather than drawn here: the prompt is a real button in
     the DOM, so it is reachable by tab, announced by a screen reader and
     styled with the rest of the interface, none of which a label painted into
     the canvas would be.

     Sent every drawn frame, unconditionally. An earlier version only sent
     changes, keyed on the target and its intent, and that key was wrong in a
     way worth remembering: picking a different seed changes what the button
     should say without changing either, so the prompt went on offering to
     plant a crop the player had stopped choosing. Whether anything needs
     repainting is a question about the label, so it is answered where the
     label is written — see showPrompt in script.js. */
  let about = null; // the last of those
  function syncPrompt() {
    about = nearestTarget();
    bridge.showPrompt(about);
    if (asked && (inCar || !town)) asked = null;
    bridge.showAnswers(asked?.answers ?? null);
    syncErrand();
    syncLoad();
  }

  /* The camera keeps her in the middle of the picture without taking the look
     of the place away from the player: OrbitControls still owns the angle and
     the distance, and all this does is slide its target — and the camera with
     it, by the same vector — to wherever she is. Drag still orbits, pinch
     still zooms, and neither fights the follow, because the follow never
     touches the offset between the two.

     Eased rather than snapped. At a walking pace a hard lock reads as the
     world sliding under a fixed farmer, which is both uglier and, on a scene
     with a horizon in it, faintly seasick. */
  const FOLLOW_EASE = 0.12;
  const followTmp = new THREE.Vector3();

  /* With a sheet up over the farm (sheets.css) she is in the middle of what is
     left of the picture, and not behind it. It goes with the sheet as that is
     pulled, and comes back a little after it. */
  const over = { x: 0, y: 0, back: 0, at: 0 };
  function moveOver(now) {
    const { right = 0, bottom = 0 } = bridge.covered?.() ?? {};
    const k = 1 - Math.exp(-Math.min(0.1, (now - over.at) / 1000) / 0.07);
    over.at = now;
    const { width, height } = container.getBoundingClientRect();
    let [x, y] = [right / 2, bottom / 2];
    /* A room is looked at as it is, and she may be at the far end of it: then as far over
       as it takes for her to be in what is left, from head to foot. */
    if ((inside || bridge.counter.open()) && (right || bottom)) {
      const [head, foot] = [1.8, 0].map((h) => onScreen(at.x, h + raised(), at.z));
      const [u, v0, v1] = [head.x / width + over.x, head.y / height + over.y, foot.y / height + over.y];
      if (head.ahead) { x = Math.min(u - 0.09, Math.max(u + 0.09 - (1 - right), x)); y = Math.min(v0 - 0.09, Math.max(v1 + 0.03 - (1 - bottom), y)); }
    }
    over.x += (x - over.x) * k; over.y += (y - over.y) * k; over.back += (bottom / 2 - over.back) * k;
    if (Math.max(Math.abs(over.x), Math.abs(over.y), over.back) < 0.001) { if (camera.view?.enabled) { camera.zoom = 1; camera.clearViewOffset(); } return; }
    camera.zoom = 1 - over.back * 0.8; // and from a little further off, where what is left is low and wide
    camera.setViewOffset(width, height, over.x * width, over.y * height, width, height);
  }

  function followFarmer() {
    if (!bridge.getState().farmer) return;
    const aim = hands.want ? aimFor(hands.near, camera.aspect) : { y: 1.1, right: 0 };
    const [ox, oz] = [camera.position.x - controls.target.x, camera.position.z - controls.target.z]; const o = Math.hypot(ox, oz) || 1;
    const who = followed();
    followTmp.set(who.x + (oz / o) * aim.right, aim.y + raised(who), who.z - (ox / o) * aim.right).sub(controls.target).multiplyScalar(shareNow(FOLLOW_EASE));
    controls.target.add(followTmp);
    camera.position.add(followTmp);
  }

  /* Behind her shoulder, on a machine that can draw what is to be seen from
     there (shoulder.js). It comes down when she first walks anywhere, so that
     a visit still begins with the whole of the garden; in a hand it begins there
     too, and comes down of itself. After that it is wherever the player last
     put it. */
  const hands = { want: rich || small ? { ...AT_HOME } : null, theirs: false, on: small, near: 0, rush: 0, walked: 0, pace: 0, was: [0, 0], took: null, fov: 0 };
  const reach3 = () => {
    chaseTmp.copy(camera.position).sub(controls.target);
    const away = chaseTmp.length() || 1;
    return { away, up: Math.asin(Math.min(1, Math.max(-1, chaseTmp.y / away))) };
  };
  if (hands.want) {
    controls.addEventListener('start', () => { armFull(); hands.took = inCar || inside || !town || door.since ? null : reach3(); });
    controls.addEventListener('end', () => {
      const [was, now] = [hands.took, inCar || inside || !town ? null : reach3()];
      hands.took = null;
      if (!was || !now) return;
      if (Math.abs(Math.log(now.away / was.away)) > 0.03) { hands.want.away = now.away; hands.want.up = now.up; hands.on = hands.theirs = true; }
      else if (Math.abs(now.up - was.up) > 0.05) { hands.want.up = Math.max(-0.12, now.up); hands.theirs = true; }
    });
  }
  /* Until somebody lives here there is nobody to follow, and it goes to and fro
     across the end of the beds, looking at the house. Held upright a picture
     is all sky and question, so there it looks lower. The seconds are for a
     test, and for the picture that stands in for this one (door/). */
  const inPlan = (x, y, z) => { const q = inYard({ x, z }); const [a, b] = yardToTown(q.x, q.z); return [a, y, b]; };
  const AT_THE_FARM = { from: inPlan(-1.4, 1.75, 11.2), to: inPlan(-0.7, 2.2, 9.6), look: inPlan(0.3, 2.0, -2), upright: inPlan(-0.5, -0.6, -2).map((v, i) => v - inPlan(0.3, 2.0, -2)[i]) };
  const DOOR = { round: 48, in: inYard({ x: -3.2, z: 9.4 }), takes: 2400 };
  const door = { is: false, since: 0, stand: new THREE.Vector3(), look: new THREE.Vector3(), held: null };
  /* A new game begins at the bus station, and a farm that was here before there was
     anybody to choose begins where it is. */
  const newcomer = () => bridge.story?.on() === 'letter' && !bridge.getState().farmer;
  /* Then whoever it is comes in along the path, in front of whoever is looking,
     and from there on they are followed: a few steps in behind them. */
  function comeIn(now) {
    [at.x, at.z] = yardToTown(DOOR.in.x, DOOR.in.z);
    facing = LOT.yaw;
    inBehind(now, [camera.position, controls.target]);
  }
  /** From wherever that was, round behind them. */
  function inBehind(now, [stood, looked]) {
    hands.on = true;
    hands.was = [at.x, at.z];
    door.stand.copy(stood);
    door.look.copy(looked);
    door.since = reducedMotion() ? now - DOOR.takes : now;
  }
  function comingIn(now) {
    const t = (now - door.since) / DOOR.takes;
    if (!door.since || !town || inside || inCar) { door.since = 0; return false; }
    if (t >= 1) door.since = 0;
    const k = t >= 1 ? 1 : t * t * (3 - 2 * t);
    const aim = aimFor(1, camera.aspect);
    const arm = atHome(at) ? AT_HOME : SHOULDER;
    const [away, up] = [arm.away * Math.cos(arm.up), arm.away * Math.sin(arm.up)];
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    controls.target.set(at.x - dz * aim.right, aim.y, at.z + dx * aim.right);
    camera.position.set(controls.target.x - dx * away, aim.y + up, controls.target.z - dz * away);
    controls.target.lerpVectors(door.look, controls.target, k);
    camera.position.lerpVectors(door.stand, camera.position, k);
    camera.lookAt(controls.target);
    return true;
  }
  function atTheDoor(now) {
    const was = door.is;
    door.is = !!rich && !!town && !inside && !inCar && !!bridge.atDoor?.();
    if (was && !door.is && bridge.getState().farmer) comeIn(now);
    if (!door.is) return comingIn(now);
    const t = door.held ?? (reducedMotion() ? 0 : (1 - Math.cos((now / 1000 / DOOR.round) * Math.PI * 2)) / 2);
    const view = newcomer() ? AT_THE_STATION : AT_THE_FARM;
    const upright = Math.min(1, Math.max(0, (1.15 - camera.aspect) / 0.6));
    camera.position.set(...view.from.map((v, i) => v + (view.to[i] - v) * t));
    controls.target.set(...view.look.map((v, i) => v + view.upright[i] * upright));
    camera.lookAt(controls.target);
    return true;
  }

  /** Once a picture, on foot in the town, before the controls have their say. */
  function comeDown(dt) {
    if (!hands.want) return;
    const went = Math.hypot(at.x - hands.was[0], at.z - hands.was[1]);
    hands.was = [at.x, at.z];
    if (went < 3) { hands.walked += went; hands.pace += (went / Math.max(dt, 0.01) - hands.pace) * (1 - Math.exp(-6 * dt)); }
    if (!hands.on && went > 0.01 && went < 3 && hands.walked > 0.6) hands.on = true;
    if (!hands.theirs) Object.assign(hands.want, atHome(at) ? AT_HOME : SHOULDER);
    if (hands.on && !hands.took && !seat) {
      const to = settle(reach3(), hands.want, Math.min(dt, 0.2));
      const flat = Math.hypot(chaseTmp.x, chaseTmp.z) || 1;
      chaseTmp.set((chaseTmp.x / flat) * Math.cos(to.up), Math.sin(to.up), (chaseTmp.z / flat) * Math.cos(to.up)).multiplyScalar(to.away);
      camera.position.copy(controls.target).add(chaseTmp);
    }
    controls.maxPolarAngle = lowest(controls.target.y, reach3().away);
  }
  /** And after them: how much is taken in, and the hands it is in. */
  function inHand(now, dt) {
    if (!hands.want) return;
    const out = !!town && !inside && !inCar;
    if (!out) controls.maxPolarAngle = Math.PI / 2.05;
    hands.near = out ? nearness(arm.out ? arm.offset.length() : reach3().away) : 0;
    const fast = reducedMotion() ? 0 : inCar ? Math.min(1, Math.abs(carSpeed) / 9) : Math.max(0, hands.pace - 1.8) / 4;
    hands.rush += (Math.min(1, fast) - hands.rush) * (1 - Math.exp(-2 * dt));
    const fov = inside ? 48 : takenIn(camera.aspect, hands.near, hands.rush);
    hands.fov = inside || !hands.fov ? fov : hands.fov + (fov - hands.fov) * (1 - Math.exp(-3 * dt));
    if (Math.abs(camera.fov - hands.fov) > 0.01) { camera.fov = hands.fov; camera.updateProjectionMatrix(); }
    if (hands.near > 0 && !reducedMotion()) {
      const h = handsOf(now / 1000, figure ? figure.b.phase : hands.walked / 1.44, hands.pace, hands.near);
      camera.rotateX(h.pitch); camera.rotateY(h.yaw); camera.rotateZ(h.roll);
    }
    camera.updateMatrixWorld();
    chaseTmp.set(at.x, 1.15 + raised(), at.z).applyMatrix4(camera.matrixWorldInverse);
    HER.value.set(chaseTmp.x, chaseTmp.y, chaseTmp.z, hands.near);
  }
  const inFocus = () => (hands.want && hands.near > 0 && !sparing ? focused(camera.position.distanceTo(controls.target), hands.near, skyNight, speech?.talking() ? 1 : 0) : null);

  /* In Khoni there is always something behind her: a house, a walnut, a
     neighbour's grapes. So the camera there is on an arm. Where the player has
     put it is the arm at its full length, which the controls go on owning;
     what is drawn from is as far along that arm as can see her. It comes in
     quickly, since the other side of a wall is no place to be looking from,
     and goes back out slowly, so that a row of trees is not a row of jumps. */
  const ARM_IN = 12;
  const ARM_OUT = 2.6;
  const ARM_LEAST = 1.7;
  const arm = { offset: new THREE.Vector3(), out: false, share: 1, duck: 0 };
  const armEnd = new THREE.Vector3();
  let lastArmAt = 0;

  /** Puts the camera back at the end of its arm, for the controls. */
  function armFull() {
    if (!arm.out) return;
    camera.position.copy(controls.target).add(arm.offset);
    arm.out = false;
  }

  /* Whoever is holding it ducks under what she has walked under: this far. At
     its own height it had its head in the leaves of the arbour. */
  function duckUnder(x, z, offset, high, near) {
    if (!(near > 0)) return 0;
    let roof = Infinity; const up = raised({ x, z });
    for (const f of [0, 0.5, 1]) roof = Math.min(roof, town.over({ x: x + offset.x * f, y: 1.5 + up, z: z + offset.z * f }));
    return Math.max(0, high - Math.max(1.2 + up, roof - 0.35)) * near;
  }
  /** Where it would come to rest with her at (x, z) and going `yaw`; or where
      it is while she is still `going`, and it has not come round yet. */
  function eyeFor(x, z, yaw, going = false) {
    const want = !hands.want || hands.theirs ? reach3() : atHome({ x, z }) ? AT_HOME : SHOULDER;
    const near = nearness(want.away);
    const aim = aimFor(near, camera.aspect);
    const back = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const target = new THREE.Vector3(x + back.z * aim.right, aim.y + raised({ x, z }), z - back.x * aim.right);
    const offset = new THREE.Vector3(back.x * Math.cos(want.up), Math.sin(want.up), back.z * Math.cos(want.up)).multiplyScalar(want.away);
    const turn = going ? 0 : roomyTurn(target, offset, near);
    offset.applyAxisAngle(swingAxis, turn);
    const end = target.clone().add(offset);
    end.y -= duckUnder(x, z, offset, end.y, near);
    const share = Math.max(leastArm(near) / want.away, town.view(target, end));
    const eye = new THREE.Vector3();
    const look = alongArm(target, end, share, near, eye, raised({ x, z })).clone();
    return { target, eye, look, share, turn };
  }

  /* How near it may come: on foot and down behind her, as near as it must. */
  const leastArm = (near) => (near > 0.5 ? 0.12 : ARM_LEAST);
  /* Where that far along it is, into `eye`, and what is looked at from there.
     With no room behind her it is held up over her head, and looks past her. */
  const lookAhead = new THREE.Vector3();
  function alongArm(target, end, share, near, eye, up = 0) {
    eye.copy(end).sub(target);
    const flat = Math.hypot(eye.x, eye.z) || 1;
    const tight = near > 0.5 ? Math.max(0, 1 - (flat * share) / ARM_LEAST) : 0;
    lookAhead.set(-eye.x / flat, 0, -eye.z / flat).multiplyScalar(1.8 * tight).add(target);
    lookAhead.y -= 0.4 * tight;
    eye.multiplyScalar(share).add(target);
    if (tight > 0) eye.y += (Math.min(2.25 + up, town.over({ x: eye.x, y: 1.5 + up, z: eye.z }) - 0.3) - eye.y) * tight;
    return lookAhead;
  }
  /** How far round it would have to go to have room, and the way to go: 0 if
      it has some, or there is none to be had. */
  const ROOMY = 1.8;
  function roomyTurn(target, offset, near) {
    if (!(near > 0.5)) return 0;
    const long = offset.length();
    const has = (turn) => {
      const end = offset.clone().applyAxisAngle(swingAxis, turn).add(target);
      end.y -= duckUnder(target.x, target.z, { x: end.x - target.x, z: end.z - target.z }, end.y, near);
      const share = town.view(target, end);
      return town.post(target, end.sub(target).multiplyScalar(share).add(target)) ? Math.min(share * long, 1.2) : share * long;
    };
    const now = has(0);
    if (now >= ROOMY) return 0;
    let best = { score: now / 3, turn: 0 };
    for (let k = 1; k <= 9; k += 1) {
      for (const turn of [(k * Math.PI) / 9, (-k * Math.PI) / 9]) {
        const score = Math.min(3, has(turn)) / 3 - 0.09 * k;
        if (score > best.score + 0.02) best = { score, turn };
      }
    }
    return best.turn;
  }

  function armToView(dt) {
    arm.offset.copy(camera.position).sub(controls.target);
    armEnd.copy(camera.position);
    if (hands.want) {
      const { x, z } = followed(); const low = duckUnder(x, z, arm.offset, camera.position.y, hands.near);
      arm.duck += (low - arm.duck) * (1 - Math.exp(-4 * dt));
      if (arm.duck < 0.01) arm.duck = 0;
      armEnd.y -= arm.duck;
    }
    const full = arm.offset.length();
    const cars = inCar ? 1 : town.past(controls.target, armEnd); // a van has stopped for her, right behind
    const free = Math.max(leastArm(hands.near) / full, Math.min(cars, town.view(controls.target, armEnd)));
    const rate = free < arm.share ? ARM_IN : ARM_OUT;
    arm.share += (free - arm.share) * (1 - Math.exp(-dt * rate));
    if (Math.abs(arm.share - free) < 0.004) arm.share = free;
    arm.out = arm.share < 1 || arm.duck > 0;
    if (arm.out) {
      const look = alongArm(controls.target, armEnd, arm.share, hands.near, camera.position, raised());
      /* Where the car is kept there is the house behind it, and as near as
         that is on its roof, among the crates. So it goes up instead. */
      if (inCar && rich) camera.position.y += Math.max(0, 7.4 - full * arm.share) * 0.95;
      camera.lookAt(look);
    }
  }

  /* And it swings round after her as she walks, so that a street with a bend
     in it can be walked with one thumb. Only by how far across the picture she
     is going: straight up the screen it does not turn, and straight down it,
     which is somebody coming back towards the camera, it does not either.
     Never while the player is holding it, nor for a moment after. */
  const SWING = 1.15;
  const swingAxis = new THREE.Vector3(0, 1, 0);
  function swingRound(dt) {
    if (!driving() || privy.on || reducedMotion()) return;
    if (draggingCamera || performance.now() - lastDragAt < LOOK_ASIDE_MS) return;
    const mag = Math.hypot(drive.x, drive.z);
    if (mag < 0.05) return;
    chaseTmp.copy(camera.position).sub(controls.target)
      .applyAxisAngle(swingAxis, -(drive.x / mag) * Math.min(1, mag) * SWING * Math.min(dt, 0.1));
    camera.position.copy(controls.target).add(chaseTmp);
  }

  /* When she goes somewhere of her own accord nobody is steering, and it comes
     round behind her by itself, to look where she is going: gently, and only on
     a way long enough to be worth it. */
  function swingBehind(dt) {
    const { on, gone = 0, left } = going.state();
    if (!on || driving() || reducedMotion() || !(going.far() || going.long)) return;
    if (draggingCamera || performance.now() - lastDragAt < LOOK_ASIDE_MS || left === 0) return;
    const delta = wrapped(facing + Math.PI - cameraYaw());
    if (Math.abs(delta) < 0.05) return;
    const rate = Math.min(1.15, Math.abs(delta) * 1.3) * Math.min(1, gone / 3);
    chaseTmp.copy(camera.position).sub(controls.target).applyAxisAngle(swingAxis, Math.sign(delta) * rate * Math.min(dt, 0.1));
    camera.position.copy(controls.target).add(chaseTmp);
  }

  /* Under the bazaar's roof it is a good deal darker than in the street, and that
     strikes nobody for longer than a moment: eyes open wider, and so does this. */
  const pupils = { wide: 1 };
  function eyesOpen(dt) {
    const goal = 1 + (town?.roofed(camera.position.x, camera.position.z) ?? 0) * (0.85 - 0.6 * skyNight);
    pupils.wide += (goal - pupils.wide) * (1 - Math.exp(-dt / 0.4));
    return pupils.wide;
  }

  /* A bench has its back to something as a rule, a wall or a fence, which is
     just where a camera following her would be. So as she sits down it comes
     round to where there is room to see her from: in front for choice, and no
     further than it need. Anyone who takes hold of it keeps it. */
  function seatView(spot) {
    const from = armEnd.copy(camera.position).sub(controls.target).clone();
    if (hands.want) { // by where it will come to rest: just now it may be held close to her, for want of room
      const { away, up } = hands.theirs ? hands.want : atHome(spot) ? AT_HOME : SHOULDER; const flat = Math.hypot(from.x, from.z) || 1;
      from.set((from.x / flat) * Math.cos(up) * away, Math.sin(up) * away, (from.z / flat) * Math.cos(up) * away);
    }
    const mid = new THREE.Vector3(spot.x, 1.1, spot.z);
    const aside = hands.want ? aimFor(hands.near, camera.aspect).right : 0;
    let best = { score: -Infinity, turn: 0 };
    for (let k = -9; k <= 9; k += 1) {
      const turn = (k * Math.PI) / 9;
      const to1 = from.clone().applyAxisAngle(swingAxis, turn);
      const flat = Math.hypot(to1.x, to1.z) || 1; const [bx, bz] = [to1.x / flat, to1.z / flat];
      const front = bx * Math.sin(spot.yaw) + bz * Math.cos(spot.yaw);
      // She is not in the middle of it: it looks past her, and so does not stand straight behind.
      to1.add(mid); to1.x += bz * aside; to1.z -= bx * aside;
      const score = town.view(mid, to1) + 0.3 * front - 0.12 * Math.abs(turn) - (town.post(mid, to1, 0.16) ? 0.4 : 0); // nor one of the posts that hold the vines up
      if (score > best.score) best = { score, turn };
    }
    return best.turn;
  }
  /* With a list up out in the open she has her back to it, and whoever she is buying from
     is right behind her. So it comes round to one side of them, whichever there is more
     room on, and there are two people in it who have something to do with each other. */
  const stallView = { spot: null, turn: 0, since: 0 };
  function besideThem({ x, z, yaw }) {
    const from = camera.position.clone().sub(controls.target); const flat = Math.hypot(from.x, from.z) || 1; const is = Math.atan2(from.x, from.z);
    const mid = new THREE.Vector3(x, 1.1, z); let best = { score: -Infinity, turn: 0 };
    for (const off of [-0.8, -0.65, -0.5, 0.5, 0.65, 0.8]) {
      const a = yaw + Math.PI + off; const turn = wrapped(a - is); const end = new THREE.Vector3(x + Math.sin(a) * flat, 1.1 + from.y, z + Math.cos(a) * flat);
      const score = town.view(mid, end) - 0.1 * Math.abs(turn) - (town.post(mid, end, 0.16) ? 0.4 : 0);
      if (score > best.score) best = { score, turn };
    }
    return best.turn;
  }
  function askingAt() {
    const spot = town && !inside && bridge.counter.open() ? bridge.counter.spot() : null;
    if (spot === stallView.spot) return;
    stallView.spot = spot ?? null; stallView.turn = spot ? besideThem(spot) : 0; stallView.since = performance.now();
  }
  function swingToSeat(dt) {
    askingAt();
    const view = seat ?? (privy.on ? privyView : stallView.spot && stallView);
    if (!view?.turn) return;
    if (draggingCamera || lastDragAt > view.since) { view.turn = 0; return; }
    const by = reducedMotion() || Math.abs(view.turn) < 0.01 ? view.turn : view.turn * (1 - Math.exp(-3.2 * Math.min(dt, 0.1)));
    view.turn -= by;
    chaseTmp.copy(camera.position).sub(controls.target).applyAxisAngle(swingAxis, by);
    camera.position.copy(controls.target).add(chaseTmp);
  }

  /* Up on the City Hall it goes round the tower with her. */
  function swingRoundTower(dt) {
    if (draggingCamera || performance.now() - lastDragAt < LOOK_ASIDE_MS) return;
    chaseTmp.copy(camera.position).sub(controls.target);
    const by = onRoof.round(at.x, at.z, Math.hypot(chaseTmp.x, chaseTmp.z), cameraYaw());
    if (by) camera.position.copy(controls.target).add(chaseTmp.applyAxisAngle(swingAxis, reducedMotion() ? by : by * (1 - Math.exp(-3.2 * dt))));
  }

  /* And wherever she stands with her back to something, once she stands. */
  const roomy = { turn: 0, asked: 0 };
  function swingToRoom(dt) {
    const now = performance.now();
    if (!(hands.near > 0.5) || seat || privy.on || stallView.spot || driving() || draggingCamera || now - lastDragAt < LOOK_ASIDE_MS || hands.pace > 0.2) { roomy.turn = 0; roomy.asked = now; return; }
    chaseTmp.copy(camera.position).sub(controls.target);
    if (!roomy.turn && now - roomy.asked > 350) {
      roomy.asked = now;
      roomy.turn = roomyTurn(controls.target, chaseTmp, hands.near);
    }
    if (!roomy.turn) return;
    const by = reducedMotion() || Math.abs(roomy.turn) < 0.01 ? roomy.turn : roomy.turn * (1 - Math.exp(-2.6 * Math.min(dt, 0.1)));
    roomy.turn -= by;
    camera.position.copy(controls.target).add(chaseTmp.applyAxisAngle(swingAxis, by));
  }

  /* -------------------------------------------------------------- */
  /* Inside the shops                                                  */
  /* -------------------------------------------------------------- */

  /* The shops that open, and how each is dressed inside. The rest of the
     room — where its walls are, where its door is — is not written down
     here but read off the street as built: the block's footprint for the
     walls, the shopfront's painted door for the doorway, so the door she
     walks in by is the one she walked up to. */
  const ENTERABLE = {
    grocer: {
      kind: 'grocer',
      block: 'grocer',
      colours: { wall: '#6f9a6c', dado: '#eeeadf', rail: '#2f5d3a' },
      details: () => ({
        chalkTitle: 'Today\'s prices',
        prices: ['wheat', 'corn', 'carrot', 'pumpkin']
          .map((k) => [bridge.CROPS[k].name, bridge.CROPS[k].sellPrice]),
        posterTitle: 'Grown in Farm City',
        posterLines: ['Fresh from the farms', 'round town, picked', 'this morning'],
      }),
    },
    bakery: {
      kind: 'bakery',
      block: 'bakery',
      floor: 'checker',
      colours: {
        wall: '#f4e6d8', dado: '#f1ede4', rail: '#2a3f6b', pattern: 'floral',
        bloom: '#d88aa0', bloom2: '#7f9bd0', leaf: '#86a477', tileA: '#efe6d2', tileB: '#2a3f6b',
      },
      details: () => ({}),
    },
    cafe: {
      kind: 'cafe',
      block: 'dining',
      colours: { wall: '#efe6d2', dado: '#2f8a82', rail: '#165550' },
      details: () => ({}),
    },
    restaurant: {
      kind: 'restaurant',
      block: 'dining',
      floor: 'carpet',
      colours: { wall: '#7a2a38', dado: '#4a2a1c', rail: '#c9a227', carpet: '#5e1a26', carpetLine: '#b8902a' },
      details: () => ({}),
    },
    pharmacy: {
      kind: 'pharmacy',
      block: 'pharmacy',
      floor: 'checker',
      colours: { wall: '#f3f5f1', dado: '#cfe6d8', rail: '#1f6f4a', tileA: '#bfe3cf', tileB: '#f2f5f2', clean: true },
      details: () => ({}),
    },
    /* Where the tools are sold, at the counter — see syncShop. Its six
       lines are the game's own upgrade table, in the order the Farm City
       tab lists them, so a line added there is a card added here. */
    hardware: {
      kind: 'hardware',
      block: 'hardware',
      sells: 'tools',
      colours: { wall: '#dccba3', dado: '#7b5636', rail: '#4e321b', shade: '#e6dfcc' },
      details: () => ({
        upgrades: bridge.UPGRADE_ORDER.map((id) => ({
          id, name: bridge.UPGRADES[id].name, max: bridge.UPGRADES[id].maxLevel,
        })),
      }),
    },
    // And the two that are not shops: civic.js says where their doors are, and offices.js what is behind them.
    hall: { office: 'City Hall' },
    police: { office: 'Police Station' },
  };
  let offices = null;
  let officesComing = null;
  const officesReady = () => (officesComing ??= import('./offices.js').then((m) => (offices = m), () => (officesComing = null)));

  /* How near the door she has to be for it to be offered: the reach she has
     for anything, and the step from the mat to the threshold. */
  const DOOR_REACH = REACH + 0.3;

  /* A shop's frame — the one highstreet.js and interiors.js both build in:
     x along the frontage, +z out to the street — and what is in it. */
  function shopFrame(id) {
    const unit = SHOPFRONTS.find((u) => u.id === id);
    const built = streetReport?.units.find((u) => u.id === id);
    if (!unit || !built) return null;
    const c = Math.cos(unit.yaw);
    const s = Math.sin(unit.yaw);
    const toLocal = (x, z) => {
      const dx = x - unit.x;
      const dz = z - unit.z;
      return { x: dx * c - dz * s, z: dx * s + dz * c };
    };
    return { unit, built, toLocal, out: { x: s, z: c } };
  }

  /* The door, from outside: its middle on the face of the wall, the spot on
     the pavement it is offered from, and the way out. */
  const doorCache = new Map();
  function doorOf(id) {
    if (doorCache.has(id)) return doorCache.get(id);
    if (KHONI_NAMES[id] || id.startsWith('h-')) return khoniDoorOf(id);
    if (ENTERABLE[id].office) {
      const r = civicBuilt?.report[id];
      if (!r) return null;
      const [{ x, z }, out] = [r.door, { x: r.faceX, z: r.faceZ }];
      doorCache.set(id, { name: ENTERABLE[id].office, x, z, outside: { x: x + out.x * 0.7, z: z + out.z * 0.7 }, out, half: r.wide / 2 });
      return doorCache.get(id);
    }
    const f = shopFrame(id);
    if (!f) return null;
    const door = {
      name: f.unit.name,
      x: f.built.door.x,
      z: f.built.door.z,
      outside: { x: f.built.door.x + f.out.x * 0.7, z: f.built.door.z + f.out.z * 0.7 },
      out: f.out,
      half: outThere.FRONT.door.w / 2 - 0.1,
    };
    doorCache.set(id, door);
    return door;
  }

  /* And the shops along Khoni's main road that one can go into (khonirooms.js):
     what is on the button at the door of each. Their doors are where khonicentre.js
     has put them, half a step in front of the wall. */
  const KHONI_NAMES = {
    'k-bread': 'Bread Oven', 'k-khachapuri': 'Khachapuri House', 'k-cafe': 'Café', 'k-sweets': 'Cake Shop',
    'k-meat': 'Butcher’s', 'k-wine': 'Wine Cellar', 'k-shop': 'General Shop',
    'k-pharmacy': 'Pharmacy', 'k-salon': 'Hairdresser’s', 'k-shoes': 'Shoemaker’s', 'k-flowers': 'Flower Shop',
    'k-books': 'Bookshop', 'k-post': 'Post Office', 'k-bank': 'Bank',
    // And the town's own.
    'k-church': 'Church of St. George', 'k-museum': 'Museum', 'k-theatre': 'Theatre', 'k-townhall': 'Town Hall',
    'k-station': 'Ticket Office', 'k-guesthouse': 'Guest House',
    // And the four in St. Nino Street, where one knocks (nextdoor.js has put their doors up).
    'k-merab': 'Merab’s', 'k-zhuzhuna': 'Zhuzhuna’s', 'k-gela': 'Gela’s', 'k-shalva': 'Shalva’s',
  };
  /* As khonicentre.js says it. The front of a shop is the front of its plot; of the
     others it is known how far out from the middle it is (`face`). */
  const shopInKhoni = (id) => khoni?.centre.shops.find((k) => `k-${k.trade}` === id) ?? khoni?.centre.places.find((k) => k.face && `k-${k.id}` === id) ?? khoni?.homes.find((h) => h.who && `k-${h.who}` === id)?.room ?? otherHomes().get(id) ?? null;
  /* And everybody else's: a hundred and nineteen houses, and six stairs in the flats. They go by a
     number, and who lives there nobody knows before the rooms have come (households.js). */
  let others = null;
  const otherHomes = () => (others ??= khoni && new Map([
    ...khoni.homes.filter((h) => !h.who).map((h) => [`h-${h.id}`, h.room]),
    ...khoni.centre.places.filter((p) => p.doors).flatMap((p) => p.doors.map(([x, z], i) => {
      const [s, c] = [Math.sin(p.yaw), Math.cos(p.yaw)]; const u = (x - p.x) * c - (z - p.z) * s; const along = u + (i ? -1 : 1) * 1.4;
      return [`h-${p.id}${i}`, { kind: 'flat', x: p.x + along * c, z: p.z - along * s, yaw: p.yaw, w: 8, d: p.d, face: p.d / 2, deep: 5.1, door: { x, z }, knock: { x, z } }];
    })),
  ])) ?? new Map();
  const doorsHere = () => (town ? [...Object.keys(KHONI_NAMES), ...otherHomes().keys()] : onRoof ? [] : Object.keys(ENTERABLE));
  const isDoor = (id) => (town ? !!KHONI_NAMES[id] || otherHomes().has(id) : !!ENTERABLE[id]);
  function khoniDoorOf(id) {
    const shop = shopInKhoni(id);
    if (!shop) return null;
    const out = { x: Math.sin(shop.yaw), z: Math.cos(shop.yaw) };
    const [x, z] = shop.knock ? [shop.knock.x - out.x * 0.5, shop.knock.z - out.z * 0.5] : shop.face ? [shop.x + out.x * shop.face + out.z * shop.along, shop.z + out.z * shop.face - out.x * shop.along] : [shop.door.x - out.x * 0.5, shop.door.z - out.z * 0.5];
    const door = { get name() { return KHONI_NAMES[id] ?? khoniRooms?.doorName(id) ?? 'the door'; }, x, z, outside: { x: x + out.x * 0.75, z: z + out.z * 0.75 }, out, half: 0.43, home: !!shop.knock };
    doorCache.set(id, door);
    return door;
  }
  /* What is in them comes when somebody is first near one of their doors, and is
     there, mostly, by the time that they are at it. */
  let khoniRooms = null;
  let khoniRoomsComing = null;
  function roomsReady() {
    khoniRoomsComing ??= import('./khonirooms.js').then((m) => { m.settle([...otherHomes()]); khoniRooms = m; return m; }, (err) => {
      khoniRoomsComing = null; // and is asked for again, at the next door
      console.warn('farm: the shops in Khoni did not come', err);
      return null;
    });
    return khoniRoomsComing;
  }
  /** Which of them she is at the door of, or null. */
  function khoniDoorBy(reach = DOOR_REACH) {
    let best = null;
    for (const id of doorsHere()) {
      const d = doorOf(id);
      if (!d) continue;
      const far = Math.hypot(d.outside.x - at.x, d.outside.z - at.z);
      if (far < (d.home ? 5 : 14) && !khoniRooms) roomsReady(); // there is hardly a place without somebody's door within fourteen
      if (far <= reach && (!best || far < best.distance)) best = { type: 'enter', id, name: d.name, home: d.home, distance: far };
    }
    return best;
  }
  /* How things are in the street, for whoever is to say whether anybody is at home. */
  const asItIs = () => ({ hour: bridge.daySkyState().hour, season: bridge.currentSeason(), rain: sky2.rain, ...bridge.neighbours.about() });

  /* The room the shop's block leaves inside its walls. */
  function roomSpec(id) {
    if (KHONI_NAMES[id] || id.startsWith('h-')) return khoniRooms && shopInKhoni(id) ? khoniRooms.roomSpecOf(id, doorOf(id).name, shopInKhoni(id), { town: khoni, home: LOT }) : null;
    const def = ENTERABLE[id];
    if (def.office) return offices && civicBuilt ? offices.officeOf(id, def.office, civicBuilt.report[id]) : null;
    const f = shopFrame(id);
    const block = blockOf(def.block);
    if (!f || !block) return null;
    const hw = HOUSE[block.key].w / 2;
    const hd = HOUSE[block.key].d / 2;
    const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]
      .map(([dx, dz]) => f.toLocal(block.x + dx, block.z + dz));
    const wall = 0.12;
    let minX = Math.min(...corners.map((p) => p.x)) + wall;
    let maxX = Math.max(...corners.map((p) => p.x)) - wall;
    /* A block with two shops in it — the dining block is the Café and the
       Restaurant side by side — is two rooms, with a party wall between
       them halfway across the gap between their frontages. Each room is its
       own shop's side of that wall, so the Café's tables are never laid out
       on the Restaurant's floor. */
    for (const other of SHOPFRONTS) {
      if (other.id === id || other.yaw !== f.unit.yaw) continue;
      const o = f.toLocal(other.x, other.z);
      if (Math.abs(o.z) > 0.5 || o.x - other.width / 2 > maxX || o.x + other.width / 2 < minX) continue;
      if (o.x > 0) maxX = Math.min(maxX, (f.unit.width / 2 + (o.x - other.width / 2)) / 2 - wall / 2);
      else minX = Math.max(minX, (-f.unit.width / 2 + (o.x + other.width / 2)) / 2 + wall / 2);
    }
    return {
      id,
      kind: def.kind,
      name: f.unit.name,
      x: f.unit.x,
      z: f.unit.z,
      yaw: f.unit.yaw,
      room: {
        minX,
        maxX,
        back: Math.min(...corners.map((p) => p.z)) + wall,
      },
      door: { x: f.toLocal(f.built.door.x, f.built.door.z).x, w: outThere.FRONT.door.w },
      colours: { ...def.colours, paint: f.unit.colours.paint, trim: f.unit.colours.trim },
      floor: def.floor ?? 'boards',
      ...def.details(),
    };
  }

  /* Built the first time she goes in, not at load: a room is fifteen
     thousand triangles and a new set of shaders nobody needs who never opens
     the door. The fade covers the frame it costs. */
  const HOMES_KEPT = 3;
  const interiors = new Map();
  function interiorOf(id) {
    if (interiors.has(id)) return interiors.get(id);
    const spec = roomSpec(id);
    if (!spec) return null;
    let room = null;
    try {
      room = outThere.buildInterior(spec, { anisotropy: textureAnisotropy(), shadows: shadowsAfforded, rich: !!rich });
    } catch (err) {
      console.warn(`farm: the inside of the ${spec.name} did not build`, err);
    }
    if (room) room.sells = ENTERABLE[id]?.sells ?? 'list';
    if (folkStock) room?.embody?.(folkStock);
    interiors.set(id, room);
    /* The shops are kept, and the last few of the houses: there are too many of those for all of them. */
    const homes = [...interiors.keys()].filter((k) => k.startsWith('h-'));
    for (const k of homes.slice(0, Math.max(0, homes.length - HOMES_KEPT))) if (interiors.get(k) !== inside) { interiors.get(k)?.undo(); interiors.delete(k); }
    return room;
  }

  /* ------------------------------------------------------------------ */
  /* What the shop windows show                                          */
  /* ------------------------------------------------------------------ */

  /* Every shop's room is seen through its glass, photographed from across
     the road (windows.js) — from where the street's camera stands with her
     at the door, or, for the two shops that spot cannot see, from where it
     comes out of the shop. Measured per shop over the cameras round her at
     its door (ART_BIBLE section 56): where a shop can be seen from 14.7 out
     its own door view is best photographed from there, and where it cannot
     its doorstep view is best photographed from 7.8. */
  const WINDOWED = {
    grocer: 'VANTAGE',
    bakery: 'VANTAGE',
    cafe: 'VANTAGE',
    hardware: 'VANTAGE',
    restaurant: 'VANTAGE_NEAR',
    pharmacy: 'VANTAGE_NEAR',
  };
  const shopWindows = new Map();
  /* Where every window's photographs are taken, one at a time (windows.js):
     its buffers are held only while there is a photograph to take. */
  let darkroom = null;
  /* A photograph has a texel for each pixel of its window seen at its
     largest, in a picture the height this one is when it is taken: on a
     desktop at 1280 by 800 that is the full 512, and a phone held upright
     needs as many, its picture being as tall (ART_BIBLE section 57). */
  const pictureSize = new THREE.Vector2();
  const photoSize = () => outThere.photoSizeFor(renderer.getDrawingBufferSize(pictureSize).y);
  function makeShopWindow(id) {
    if (shopWindows.has(id)) return true;
    const f = shopFrame(id);
    const spec = roomSpec(id);
    if (!f || !spec) return false;
    try {
      darkroom ??= outThere.buildDarkroom();
      const win = outThere.buildShopWindow({
        unit: f.unit, panes: f.built.glass, room: spec.room, vantage: outThere[WINDOWED[id] ?? 'VANTAGE'], size: photoSize,
      });
      /* The glass inside a group of its own, which is what the town's
         detail range shows and hides — so that the glass's own visibility
         can mean one thing only: its room has been photographed. */
      const holder = new THREE.Group();
      holder.name = `shop-window-holder:${id}`;
      holder.add(win.mesh);
      scene.add(holder);
      addTownDetail(holder);
      /* `shows`: what the room had on its shelves when it was photographed.
         `facing`: whether a point is on the street side of the glass. */
      const out = new THREE.Vector3(f.out.x, 0, f.out.z);
      const face = new THREE.Vector3(f.unit.x, 0, f.unit.z);
      const facing = (p) => out.x * (p.x - face.x) + out.z * (p.z - face.z) > 0;
      /* `shaders`: whether the shaders its photographs are drawn with
         are still 'wanted', 'compiling' in the background, 'warming' in
         the darkroom, or 'ready'. */
      shopWindows.set(id, { win, holder, shows: null, facing, shaders: 'wanted' });
      return true;
    } catch (err) {
      console.warn(`farm: the ${f.unit.name}'s window did not build`, err);
      return false;
    }
  }

  /* The pavement a shop window reflects, as its stone is lit: a little by
     the lamps after dark, the rest by the day. */
  const WINDOW_PAVEMENT = new THREE.Color('#9e998f');
  const windowStreet = { sky: scene.fog.color, ground: new THREE.Color(), day: 1 };
  /* What a room shows can change while the photograph of it stands: the
     cards at Hardware & Feed's counter show the levels the farm has
     bought, and buying one is done at that counter. So when the farm's
     upgrades change, every built room is restocked, and a window whose
     room now shows something else is taken again. Nothing else a room
     shows changes after it is built. */
  let upgradesSeen = null;
  const shelvesOf = (room) => JSON.stringify(room.stockShown());
  const windowView = new THREE.Frustum();
  const windowViewMatrix = new THREE.Matrix4();
  /* Each frame: the glass's lamps set by the same clock as the room's, and
     at most one piece of work towards a photograph — building a room,
     warming one of its shaders, or taking one of its pairs of pictures —
     so the town coming into view is never one long frame. The work goes
     to the nearest window the camera can see that still wants it, and to
     no other: a window off the edge of the picture, or past the town's
     detail range, waits until it is in it.
     A page that never leaves the farm never pays for a room it cannot see,
     and a walk up High Street builds the rooms it passes, not all six at
     once. Nothing is done while she is in a shop either, when the street
     is not being drawn and the room is hers. Returns whether it did any
     work. */
  function syncShopWindows() {
    if (!shopWindows.size) return false;
    const lit = outThere.lampsLit(skyNight);
    windowStreet.day = 1 - skyNight;
    windowStreet.ground.copy(WINDOW_PAVEMENT).multiplyScalar(0.06 + 0.5 * windowStreet.day);
    const upgrades = bridge.getState().upgrades ?? {};
    const key = JSON.stringify(upgrades);
    if (key !== upgradesSeen) {
      upgradesSeen = key;
      for (const [id, entry] of shopWindows) {
        const room = interiors.get(id);
        if (!room || entry.shows === null) continue;
        room.stock(upgrades);
        if (shelvesOf(room) !== entry.shows) entry.win.retake();
      }
    }
    let wanted = null;
    let wantedAt = Infinity;
    windowView.setFromProjectionMatrix(windowViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const [id, entry] of shopWindows) {
      const { win, holder } = entry;
      win.setLit(lit, bridge.isOpen(id));
      win.setStreet(windowStreet);
      if (inside || !holder.visible || win.ready() || entry.shaders === 'compiling') continue;
      const box = win.mesh.geometry.boundingBox;
      // In the picture, and seen from the street side, not from behind.
      if (!windowView.intersectsBox(box) || !entry.facing(camera.position)) continue;
      const far = box.distanceToPoint(camera.position);
      if (far < wantedAt) {
        wanted = id;
        wantedAt = far;
      }
    }
    // Nothing to photograph this frame: the darkroom's buffers go back.
    if (wanted === null) {
      darkroom.release();
      return false;
    }
    const entry = shopWindows.get(wanted);
    if (!interiors.has(wanted)) {
      interiorOf(wanted);
      return true;
    }
    const room = interiors.get(wanted);
    /* A room that would not build (interiorOf has said so) leaves its
       window painted, and out of the running for the work. */
    if (!room) {
      shopWindows.delete(wanted);
      return false;
    }
    /* Its shaders made ready before the first photograph, not in it:
       compiled in the background where the browser can, while the work
       goes to the next window, and then the room drawn into the darkroom a
       shader a frame, which finishes each for the darkroom's kind of
       target (windows.js). The first photograph of a room drew them all at
       once, and on the software renderer that was the longest frame of
       the walk up the street, up to 800 ms (ART_BIBLE section 57). */
    if (entry.shaders === 'wanted') {
      const pending = darkroom.compile(renderer, room.scene, entry.win.camera);
      if (pending) {
        entry.shaders = 'compiling';
        pending.catch(() => {}).then(() => {
          if (entry.shaders === 'compiling') entry.shaders = 'warming';
        });
        return true;
      }
      entry.shaders = 'warming';
    }
    if (entry.shaders === 'warming') {
      if (entry.win.warm(renderer, room, darkroom) === 0) entry.shaders = 'ready';
      return true;
    }
    if (shadowsAfforded) renderer.shadowMap.needsUpdate = true;
    try {
      room.stock(upgrades);
      entry.shows = shelvesOf(room);
      entry.win.photograph(renderer, room, entry.win.next(), darkroom);
    } catch (err) {
      console.warn(`farm: the ${wanted}'s window could not be photographed`, err);
      shopWindows.delete(wanted);
      entry.win.mesh.visible = false;
    }
    return true;
  }

  /* For the test surface: the three renders windowAgreement compares, at
     one camera, into a target of their own — the street with the glass
     drawn flat magenta, which marks the glass that can be seen; the street
     with the glass as it is, less the fog the room is not drawn in; and
     the room itself, without its street wall, at the same hour. Bytes as
     the picture has them, bottom row first. Everything is put back. With
     `painted`, the second is the street with the painted window the glass
     replaced, as a measure of how far off a window can be; `glassMode`
     draws the glass in another of its modes (windows.js) — 0 as seen, 3
     the sides of the opening, 4 what it reflects. */
  function windowViews(id, {
    position, target, night = skyNight, width = 320, height = 180, fov = camera.fov, painted = false, glassMode = 1,
  } = {}) {
    const entry = shopWindows.get(id);
    const room = interiors.get(id);
    if (!entry || !room || !entry.win.ready()) return null;
    const cam = camera.clone();
    cam.fov = fov;
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
    cam.position.set(...position);
    cam.lookAt(...target);
    cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(width, height, { colorSpace: THREE.SRGBColorSpace });
    const counts = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    const prev = renderer.getRenderTarget();
    const read = () => {
      const buf = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, width, height, buf);
      return buf;
    };
    syncTownDetail(cam.position, cam);
    entry.win.setLit(outThere.lampsLit(night));
    const shown = entry.win.mesh.visible;
    entry.win.mesh.visible = true;
    renderer.setRenderTarget(rt);
    entry.win.setMode(2);
    renderer.render(scene, cam);
    const mask = read();
    // With `painted`, the window as it was before: the glass left out.
    entry.win.setMode(glassMode);
    entry.win.mesh.visible = !painted;
    renderer.render(scene, cam);
    entry.win.mesh.visible = shown;
    const glass = read();
    entry.win.setMode(0);
    room.forPhoto(true);
    room.update(night, 0);
    renderer.render(room.scene, cam);
    room.forPhoto(false);
    const truth = read();
    renderer.setRenderTarget(prev);
    rt.dispose();
    syncTownDetail();
    entry.win.setLit(outThere.lampsLit(skyNight), bridge.isOpen(id));
    renderer.info.render.calls = counts.calls;
    renderer.info.render.triangles = counts.triangles;
    return { mask, glass, truth, width, height };
  }

  /* The fade between outside and in: black at once, then clearing over
     four tenths of a second. Purely a picture — the swap itself has already
     happened, so nothing waits on it, and a player who has asked for less
     motion gets the cut without it. */
  const fadeEl = document.createElement('div');
  fadeEl.className = 'scene-fade';
  fadeEl.setAttribute('aria-hidden', 'true');
  canvas.parentElement?.appendChild(fadeEl);
  /* The same, but black for as long as it takes: until the first picture of
     the new place has been drawn, however long the new place took to make. */
  let blackFor = 0;
  function blackUntilDrawn() {
    fadeEl.classList.add('on');
    blackFor = 2;
  }
  function fadeThrough() {
    if (reducedMotion()) return;
    fadeEl.classList.add('on');
    void fadeEl.offsetWidth; // commit the black before the transition back
    fadeEl.classList.remove('on');
  }

  /* Which scene the frame draws, the composer's passes included: both of
     them render a scene they were given at construction, and the ambient
     occlusion would otherwise go on shading the street behind a shop. */
  function setActiveScene(next) {
    activeScene = next;
  }

  /* Where the camera was relative to her outside, to put it back there. */
  let outsideView = null;

  function enterShop(id) {
    if (inside || inCar || !isDoor(id)) return false;
    /* Shut. Whoever is already in there when the hour comes is served and let
       out in their own time, as anywhere; it is only the door that is locked.
       Walked into as well as pressed, so it is not said again at every step. */
    if (!bridge.isOpen(id)) {
      const { name, home } = doorOf(id);
      if (performance.now() - triedAt > 4000) bridge.announce(home ? `🌙 There is no light on. One does not knock at ${name} before ${bridge.opensAt(id)}.` : `🔒 Shut. The ${name} opens at ${bridge.opensAt(id)}.`);
      triedAt = performance.now();
      return false;
    }
    /* Not here yet: in as soon as it is, unless they have gone on in the meantime. */
    const coming = town ? !khoniRooms && roomsReady : ENTERABLE[id].office && !offices && officesReady;
    if (coming) {
      coming().then((m) => { const d = isDoor(id) && doorOf(id); if (m && d && !inside && Math.hypot(d.outside.x - at.x, d.outside.z - at.z) < DOOR_REACH + 0.5) enterShop(id); });
      return true;
    }
    const n = town && doorOf(id).home ? asItIs() : null; const out = n && khoniRooms.nobodyIn(id, n);
    if (out) { if (performance.now() - triedAt > 4000) bridge.announce(out); triedAt = performance.now(); return false; }
    const room = interiorOf(id);
    if (!room) return false;
    if (town) { armFull(); outsideReach = reach3(); halt(); lampOnHer(0); }
    outsideView = camera.position.clone().sub(controls.target);
    /* An errand under way is put back at the head of the queue rather than
       dropped: it was the player's, and it is still waiting when she comes
       out. */
    if (activeJob) { jobQueue.unshift(activeJob); activeJob = null; }
    stance = 'idle';
    inside = room;
    room.scene.add(farmer, goal);
    at.x = room.door.inside.x;
    at.z = room.door.inside.z;
    facing = Math.atan2(-room.door.out.x, -room.door.out.z);
    setActiveScene(room.scene);
    controls.enabled = false;
    /* Framed now, not on the next frame drawn: the stick is read against
       the camera, and for that one frame it was still the street's. */
    room.framedAt = null;
    frameInterior();
    fadeThrough();
    if (room.sells === 'list') bridge.counter.ready(); // to be there by the time she is at it
    bridge.announce(room.greeting(bridge.daySkyState().hour, n));
    return true;
  }

  function leaveShop() {
    if (!inside) return false;
    const room = inside;
    going.stop();
    inside = null;
    if (town) {
      town.scene.add(farmer, goal);
      stance = 'idle';
      const d = doorOf(room.report.id); outOfDoor(d.outside, d.out);
      return true;
    }
    toStreet(room.door);
    return true;
  }
  /* The roof of the City Hall, for whoever has paid to be up there (deeds.js): out of the
     little door in the foot of the tower, and a few steps on, to where one sees furthest. */
  function goAloft() {
    if (!inside || town || !civicBuilt) return false;
    inside = null;
    onRoof = civicBuilt.roof;
    toStreet({ outside: onRoof.from, out: { x: 0, z: 1 } }, -1);
    return true;
  }
  function comeDownAgain() {
    onRoof = null;
    toStreet(doorOf('hall'));
    return true;
  }

  function toStreet({ outside, out }, side = 1) {
    going.stop();
    scene.add(farmer, goal);
    at.x = outside.x;
    at.z = outside.z;
    facing = Math.atan2(out.x, out.z);
    setActiveScene(scene);
    /* The street's camera as it was — its height and its distance — but
       turned to stand on the street side of this shop's door, looking at
       the shopfront: the same way the camera inside was looking. Put back
       exactly as it was, it was wrong for the Pharmacy, the one shop that
       faces north. A stick held "out" inside, towards the camera, became
       held "south" outside, and she walked straight back in through the
       door she had come out of. Turned this way, out stays out, and she is
       seen stepping out of the shop with its front behind her. For the five
       shops on the north side it is the camera the street had anyway. */
    /* And no further off than 7.5. At the street's usual distance, turned
       to face the Pharmacy, the camera stood across High Street inside the
       roof of Hardware & Feed, and the roof filled the bottom of the
       picture; at 7.5 it is over the road, from either side of it. */
    const back = (outsideView ?? new THREE.Vector3(0, 9, 11)).clone();
    back.multiplyScalar(Math.min(1, 7.5 / back.length()));
    const across = Math.hypot(back.x, back.z);
    controls.target.set(at.x, 1.1 + raised(), at.z);
    camera.position.copy(controls.target).add(chaseTmp.set(out.x * across * side, back.y, out.z * across * side));
    controls.enabled = true;
    controls.update();
    leftAt = performance.now();
    fadeThrough();
  }

  /* When she last came out of a door, so that walking on does not take her
     straight back in through it in the same breath. */
  let leftAt = -Infinity;
  /* And when she last tried one that was locked. */
  let triedAt = -Infinity;

  /* Walking through a doorway: pressed on into a shop's door from the
     pavement, or pressed on out of it from the mat. The prompt does the
     same; this is for a player who walks up to a door expecting to walk
     through it, which is everyone. */
  function throughDoor() {
    if (Math.hypot(stickWant.x, stickWant.z) < 0.5) return;
    if (inside?.house || (town && !inside && atHome())) { throughHouseDoor(); return; }
    if (inside) {
      const { door } = inside;
      const l = inside.toLocal(at.x, at.z);
      // Held at the front of the walk by the clamp, between the door's
      // posts, and pressing on out.
      if (l.z < door.frontZ - 0.03) return;
      if (l.x < door.x0 || l.x > door.x1) return;
      if (stickWant.x * door.out.x + stickWant.z * door.out.z < 0.6) return;
      leaveShop();
      return;
    }
    if (performance.now() - leftAt < 600) return;
    if (onRoof && Math.abs(at.x - onRoof.door.x) < 0.4 && at.z - onRoof.door.z < 0.55 && at.z > onRoof.door.z && stickWant.z < -0.8) comeDownAgain();
    for (const id of doorsHere()) {
      const door = doorOf(id);
      if (!door) continue;
      const dx = at.x - door.x;
      const dz = at.z - door.z;
      const across = Math.abs(dx * door.out.z - dz * door.out.x);
      const off = dx * door.out.x + dz * door.out.z;
      /* Within a step of the wall: the blocks stand up to 0.35 proud of
         the shopfront at the plinth, so she is held 0.6 out from the door
         at the Bakery against 0.36 at the Greengrocer. */
      if (across > door.half || off < 0 || off > 0.95) continue;
      if (-(stickWant.x * door.out.x + stickWant.z * door.out.z) < 0.6) continue;
      enterShop(id);
      return;
    }
  }

  /* ---- Her own house (indoors.js) ----------------------------------------- */

  /* Two floors, and neither has a way to the other but by the stairs outside, as
     it was drawn. Each is a scene of its own as a shop's room is, and stands where
     the house stands: she is at home while she is in it, and where she comes out
     is where she would. The town stands still in the meantime, the clock does not. */
  const floors = new Map();
  function floorOf(id) {
    if (floors.has(id)) return floors.get(id);
    if (!outThere) return null;
    let floor = null;
    try {
      floor = outThere.buildFloor(id, { anisotropy: textureAnisotropy(), shadows: shadowsAfforded, rich: !!rich });
    } catch (err) {
      console.warn('farm: the inside of the house did not build', err);
    }
    floors.set(id, floor);
    return floor;
  }
  const mayGoIn = () => !!outThere && !!bridge.getState().farmer && !shutOut();
  let outsideReach = null; // how far off the camera was, and how high
  const lying = { on: false };
  function enterHouse(id) {
    const d = town && !inside && !inCar && mayGoIn() && town.nino7.doors.find((k) => k.id === id);
    const floor = d && floorOf(d.floor);
    if (!floor) return false;
    armFull();
    outsideReach = reach3();
    stance = 'idle';
    lift = 0;
    inside = floor;
    floor.scene.add(farmer, goal);
    [at.x, at.z] = [d.in.x, d.in.z];
    facing = Math.atan2(-d.out.x, -d.out.z);
    setActiveScene(floor.scene);
    controls.enabled = false;
    lampOnHer(0);
    houseEye.is = false;
    frameHouse(1);
    leftAt = performance.now();
    fadeThrough();
    if (!floor.told) bridge.announce(d.floor === 'up' ? '🏠 A table for guests, your bed, and a room for whoever stays' : '🍳 The kitchen with its fire, a room to sit in, and what’s put by for the winter');
    floor.told = true;
    return true;
  }
  /** Out by that door, or whichever is the nearest. */
  function leaveHouse(id = null) {
    if (!inside?.house) return false;
    const { floor } = inside;
    const near = (d) => Math.hypot(d.in.x - at.x, d.in.z - at.z);
    const d = town.nino7.doors.find((k) => k.id === id && k.floor === floor)
      ?? town.nino7.doors.filter((k) => k.floor === floor).reduce((a, b) => (near(b) < near(a) ? b : a));
    inside = null;
    lying.on = false;
    town.scene.add(farmer, goal);
    stance = 'idle';
    outOfDoor(d, d.out);
    return true;
  }
  /** On to the street in Khoni, in front of a door: seen from in front of it, as at
      any shop's, for behind her there is a house. */
  function outOfDoor({ x, z }, out) {
    [at.x, at.z] = [x, z];
    facing = Math.atan2(out.x, out.z);
    setActiveScene(town.scene);
    const { away, up } = outsideReach ?? AT_HOME;
    controls.target.set(at.x, 1.1 + raised(), at.z);
    camera.position.set(at.x + out.x * Math.cos(up) * away, controls.target.y + Math.sin(up) * away, at.z + out.z * Math.cos(up) * away);
    controls.enabled = true;
    controls.update();
    arm.out = false; arm.share = 1; lastArmAt = 0;
    hands.was = [at.x, at.z];
    leftAt = performance.now();
    fadeThrough();
  }
  /** Pressed on into one of its doors, from either side of it. */
  function throughHouseDoor() {
    if (inside ? !inside.house : !atHome() || !mayGoIn()) return;
    if (performance.now() - leftAt < 350) return;
    for (const d of town.nino7.doors) {
      if (inside ? d.floor !== inside.floor : Math.abs(raised() - d.up) > 0.4) continue;
      const [dx, dz] = [at.x - d.at.x, at.z - d.at.z];
      const off = dx * d.out.x + dz * d.out.z;
      if (Math.abs(dx * d.out.z - dz * d.out.x) > d.half || (inside ? off < -0.57 : off < 0 || off > d.off + 0.05)) continue;
      if ((stickWant.x * d.out.x + stickWant.z * d.out.z) * (inside ? 1 : -1) < 0.6) continue;
      const yaw = heldOn?.yaw ?? cameraYaw(); const mag = Math.hypot(drive.x, drive.z);
      if (inside ? leaveHouse(d.id) : enterHouse(d.id)) heldOn = { yaw, x: drive.x / mag, z: drive.z / mag };
      return;
    }
  }
  /* The camera over it: from the street's side and up, and near enough to see her
     by, so on a narrow picture there is not room for all of it and it goes with
     her from side to side. */
  const houseEye = { is: false, u: 0, v: 0 };
  function frameHouse(dt) {
    const [u, v] = townToHouse(at.x, at.z);
    const { aspect } = camera;
    const away = 12.4 - 4.1 * Math.min(1, Math.max(0, (aspect - 0.5) / 0.9)) + Math.max(0, 0.46 - aspect) * 14;
    const wide = Math.tan((24 * Math.PI) / 180) * away * aspect;
    const reach = Math.max(0, NO7.half.u + 0.5 - wide);
    const want = { u: Math.min(reach, Math.max(-reach, u)), v: 0.25 + 0.16 * v + (aspect < 1 ? 0.5 : 0) };
    const k = houseEye.is && !reducedMotion() ? 1 - Math.exp(-3.4 * Math.min(dt, 0.2)) : 1;
    houseEye.is = true;
    houseEye.u += (want.u - houseEye.u) * k; houseEye.v += (want.v - houseEye.v) * k;
    const put = (to, a, y, b) => { const [x, z] = houseToTown(a, b); to.set(x, y, z); };
    put(controls.target, houseEye.u, 0.5, houseEye.v);
    put(camera.position, houseEye.u, 0.5 + Math.sin(HOUSE_UP) * away, houseEye.v + Math.cos(HOUSE_UP) * away);
    camera.lookAt(controls.target);
  }
  const HOUSE_UP = 0.92; // about 53 degrees above the floor

  /* The camera in a shop: out over the pavement and up, looking down into
     the room through where its street wall was, as far back as it has to
     be for the whole room — floor and walls to their tops — to fit the
     picture. Found by trying, rather than worked out from the field of
     view, because the picture's shape is whatever the page has made it: 4:3
     on a desktop, tall and narrow on a phone. Held still while she walks:
     a room five units across does not need following, and a camera that
     drifted would be the only thing in there that moved without reason. */
  const INTERIOR_ELEVATION = 0.98; // about 56 degrees above the floor
  const framePt = new THREE.Vector3();
  function frameInterior(dt = 1) {
    const room = inside;
    const v = room.view;
    if (room.show?.on) { fromTheBack(room.show); return; }
    if (v.wide && room.framedAt === camera.aspect && room.alongside) { besideHer(room, dt); return; }
    controls.target.set(v.centre.x, v.centre.y, v.centre.z);
    if (room.framedAt !== camera.aspect) {
      room.framedAt = camera.aspect;
      const dir = new THREE.Vector3(
        v.out.x * Math.cos(INTERIOR_ELEVATION), Math.sin(INTERIOR_ELEVATION), v.out.z * Math.cos(INTERIOR_ELEVATION),
      );
      const corners = [];
      for (const x of [v.box.min.x, v.box.max.x]) {
        for (const y of [v.box.min.y, v.box.max.y]) {
          for (const z of [v.box.min.z, v.box.max.z]) corners.push(new THREE.Vector3(x, y, z));
        }
      }
      /* The bottom of the picture is where the stick and the prompt sit,
         so the room is held off it by more than it is held off the top —
         and by more again on a phone, where the two of them are a third of
         a narrow picture's width each. */
      const bottom = camera.aspect < 1 ? -0.6 : -0.7;
      const fits = (dist) => {
        camera.position.copy(controls.target).addScaledVector(dir, dist);
        camera.lookAt(controls.target);
        camera.updateMatrixWorld();
        return corners.every((p) => {
          framePt.copy(p).project(camera);
          return Math.abs(framePt.x) <= 0.94 && framePt.y <= 0.92 && framePt.y >= bottom;
        });
      };
      let lo = 2;
      let hi = 60;
      for (let k = 0; k < 24; k += 1) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid; else lo = mid;
      }
      /* A shop in Khoni is as wide as the house it is in, and on a telephone held
         upright that would be a room for dolls. It is looked at from no further off
         than one can see who is in it, and then the picture goes along with her. */
      room.alongside = v.wide && hi > MOST_AWAY ? { dir, u: null, v: 0 } : null;
      room.cameraAt = controls.target.clone().addScaledVector(dir, hi);
      if (room.alongside) { besideHer(room, 1); return; }
    }
    camera.position.copy(room.cameraAt);
    camera.lookAt(controls.target);
  }
  const MOST_AWAY = 11.5;
  /** From the back of the hall, over everybody's heads, for as long as she is one of them:
      as far back as it has to be for the two on the stage to be in the picture, both. */
  function fromTheBack({ from, at: to, both }) {
    controls.target.copy(to);
    camera.position.copy(from).sub(to); const d = camera.position.length();
    camera.position.multiplyScalar(Math.max(1, both / (Math.tan((24 * Math.PI) / 180) * camera.aspect) / d)).add(to);
    camera.lookAt(controls.target);
  }
  function besideHer(room, dt) {
    const { view: v, report: { floor } } = room; const eye = room.alongside;
    const along = { x: v.out.z, z: -v.out.x };
    const [dx, dz] = [at.x - v.centre.x, at.z - v.centre.z];
    const across = Math.tan((24 * Math.PI) / 180) * MOST_AWAY * camera.aspect;
    const reach = Math.max(0, floor.width / 2 + 0.35 - across);
    const want = [Math.min(reach, Math.max(-reach, dx * along.x + dz * along.z)), 0.35 + (floor.depth > 7 ? 0.5 : 0.22) * (dx * v.out.x + dz * v.out.z)];
    const k = eye.u === null || reducedMotion() ? 1 : 1 - Math.exp(-3.4 * Math.min(dt, 0.2));
    eye.u = (eye.u ?? want[0]) + (want[0] - (eye.u ?? want[0])) * k; eye.v += (want[1] - eye.v) * k;
    controls.target.set(v.centre.x + along.x * eye.u + v.out.x * eye.v, 0.6, v.centre.z + along.z * eye.u + v.out.z * eye.v);
    camera.position.copy(controls.target).addScaledVector(eye.dir, MOST_AWAY);
    camera.lookAt(controls.target);
  }

  /* -------------------------------------------------------------- */
  /* Khoni                                                             */
  /* -------------------------------------------------------------- */

  /* The town at the far end of the road east. It is built by khoni.js into a
     scene of its own the first time she drives out there, and kept. What this
     part does is the journey: which scene is drawn, and carrying across the
     things there is only one of — the light, the sky, the rain, the car, the
     load in the back of it, and her.

     Nothing about where she is is saved: a reload puts her in her own yard and
     the car on the drive. */
  let khoni = null;
  let townMap = null;
  const khoniRoad = routeById('khoni').samples;
  const khoniRoadEnd = khoniRoad[khoniRoad.length - 1];

  function khoniBuilt() {
    if (khoni) return khoni;
    khoni = buildKhoni({
      look: paints,
      air: daylight,
      plants: rich?.plants && { renderer, ...rich.plants, dots },
      hours: bridge.opening,
      season: bridge.currentSeason(),
      anisotropy: textureAnisotropy(),
      // The farm's own grass, on ground with no slope to it.
      groundColour: (target, x, z, season) => terrainVertexColor(target, x, z, 1, season),
    });
    /* Nobody needs a patch of dark painted under their feet where there are
       real shadows, and real dark in corners. */
    if (rich) for (const m of khoni.people.meshes) if (m.name === 'underfoot') m.material.visible = false;
    if (expecting) khoni.people.awaiting(true);
    // The same colour object, so it is always the same sky.
    khoni.scene.background = scene.background;
    if (rich) daylight.adopt(khoni.scene);
    khoni.scene.add(yard);
    for (const w of YARD_WALLS) khoni.solids.box(...yardToTown((w.minX + w.maxX) / 2, (w.minZ + w.maxZ) / 2), w.maxX - w.minX, w.maxZ - w.minZ, LOT.yaw, w.maxY, w.id);
    khoni.views.box(...yardToTown(HUT.x, HUT.z), HUT.w + 0.3, HUT.d + 0.4, LOT.yaw, HUT.high, 'fold hut').y0 = HUT.low - 0.05;
    khoni.turf?.keepOff(...yardToTown(0, 0), BEDS.x * 2 + 0.16, BEDS.z * 2 + 0.16, LOT.yaw);
    for (const [p, made, id] of [[GARAGE_AT, garage, 'garage'], [LONG_AT, longHouse, 'longhouse']]) {
      khoni.turf?.keepOff(...yardToTown(p.x, p.z), made.width, made.depth, LOT.yaw);
      // And their roofs, for a camera to keep under or out of.
      khoni.views.box(...yardToTown(p.x, p.z), made.width + 0.7, made.depth + 0.5, LOT.yaw, made.height, id).y0 = made.wallTop - 0.15;
      // Shut, its doors are in the way of a camera as well, which has come round
      // behind her through where they are. They open for her and not for it.
      if (id === 'garage') {
        const [x, z] = yardToTown(GARAGE_DOOR.x, GARAGE_DOOR.z);
        garageDoors.shut = { x, box: khoni.views.box(x, z, made.doorway.width, 0.12, LOT.yaw, made.wallTop, 'garage doors') };
        barDoors();
      }
      // What holds them up is to see past, and not to go round.
      for (const [x, z] of made.posts) khoni.views.post(...yardToTown(p.x + x, p.z + z), 0.12, 2.4, 'post').slim = true;
    }
    talk = buildTalk({ town: khoni });
    if (canvas.parentElement) {
      townMap = buildTownMap({
        host: canvas.parentElement, streets: khoni.streets, labels: mapLabels(khoni.streets, [...khoni.centre.landmarks, ...khoni.homes.filter((h) => h.who).map((h) => ({ label: NEIGHBOURS[h.who].name[0], x: h.house.x, z: h.house.z, when: () => Object.keys(NEIGHBOURS).some((k) => NEIGHBOURS[k].home === h.who && bridge.neighbours.memory(k)) })), { label: 'No. 7', x: khoni.nino7.house.x, z: khoni.nino7.house.z }]),
        onPlace: (x, z) => { outOfTheShop(); return goTo(x, z); },
      });
    }
    return khoni;
  }

  /* Is any of the yard to be seen from where she is? It is behind a house and a
     wall, so not from far. */
  const YARD_IN_SIGHT = 62;
  function syncYard() {
    yard.visible = !!town && Math.hypot(camera.position.x - yard.position.x, camera.position.z - yard.position.z) < YARD_IN_SIGHT;
    return yard.visible;
  }

  /* From one scene to the other, with the car on the road in the new one and
     the camera behind it. `place` is the town, or null for the farm. */
  function travelTo(place, { x, z, heading }) {
    if (inside?.house) leaveHouse();
    onRoof = null;
    town?.people.rise();
    seat = null;
    privy.stop();
    offer = lastNear = null;
    speech?.quiet();
    const to = place ? place.scene : scene;
    /* What she is leaving is kept, so that going back is quick, but not on the
       graphics card, which a phone has none too much of. Whatever is drawn
       again is sent there again. */
    if (to !== activeScene) activeScene.traverse((o) => o.geometry?.dispose());
    for (const o of [hemi, sun, sun.target, daylight?.probe, daylight?.wide, daylight?.wide.target, sky, heavens.group, rainMesh, rains?.group, farmer, carObject, everybody?.group]) if (o) to.add(o);
    if (rains) { if (place) rains.look(renderer, place.stands, place.bounds); else rains.open(); }
    // The mountains are one lot of mountains, wherever they are looked at from.
    if (khoni) { to.add(khoni.beyond.mesh); khoni.beyond.face(place ? KHONI_NORTH : FARM_NORTHWARD); }
    if (to !== activeScene) (place ? lawn : khoni?.turf)?.rest();
    town = place;
    uInTown.value = town ? 1 : 0;
    carAt.x = x;
    carAt.z = z;
    carHeading = heading;
    // On foot, which only a test ever is: put down beside the car.
    if (!inCar) {
      at.x = x + Math.cos(heading) * 1.7;
      at.z = z - Math.sin(heading) * 1.7;
      facing = heading;
    }
    placeCar();
    if (!town) {
      citizens?.people.arrive();
      lampOnHer(0);
      sky.position.set(0, 0, 0);
      rainMesh.position.set(0, 0, 0);
      sun.target.position.set(VIEW_CX, 0, 0);
    }
    setActiveScene(to);
    townMap?.show(!!town);

    arm.out = false;
    arm.share = 1;
    lastArmAt = 0;
    controls.target.set(x + Math.sin(heading) * 3, groundAt(x, z) + 1.1, z + Math.cos(heading) * 3);
    const bx = x - Math.sin(heading) * CHASE_BACK;
    const bz = z - Math.cos(heading) * CHASE_BACK;
    camera.position.set(bx, groundAt(bx, bz) + CHASE_UP, bz);
    controls.update();
    lastDragAt = 0;
    arrived = false;
    /* The time it took to build the town is not time the car was moving, and
       not a slow frame either. */
    lastStepAt = 0;
    lastDrawAt = 0;
    blackUntilDrawn();
  }

  /** Where her car is when she is at home and not in it: in the garage, if that
      is where she put it, or out on the drive. */
  function whereKept() {
    const away = bridge.garaged();
    const [x, z] = away ? yardToTown(GARAGE_DOOR.x, GARAGE_AT.z + 0.32) : lotToTown(PLAN.drive.x, PLAN.drive.z);
    return { x, z, heading: LOT.yaw + (away === 'nose' ? Math.PI : 0) };
  }

  /* Where every day starts, and every visit: in her own yard, by the beds. The
     town is put up round her now rather than when somebody first drives to it. */
  function wakeAtHome() {
    if (newcomer()) putAtStation(); else putAtHome();
    holdBack(town.scene);
  }
  function putAtHome() {
    const place = khoniBuilt();
    travelTo(place, whereKept());
    [at.x, at.z] = yardToTown(HOME.x, HOME.z);
    facing = LOT.yaw + Math.PI;
    settleIn(place);
    const [ex, ez] = yardToTown(HOME_VIEW.x, HOME_VIEW.z);
    controls.target.set(at.x, CAM_LOOK_Y, at.z);
    camera.position.set(ex, HOME_VIEW.y, ez);
    controls.update();
  }

  /* ---- The arrival (STORY in script.js, and arrival.js) ----------------- */

  /* Out of whatever they are in, wherever they are: a new farm can be begun, and
     the arrival asked for, from anywhere there is. */
  function putDownTools() {
    onRoof = null;
    if (inside?.house) leaveHouse(); else if (inside) leaveShop();
    if (inCar) { inCar = false; carSpeed = 0; }
    dropWork();
    stance = 'idle';
    door.is = false;
    door.since = 0;
  }
  /* Nobody lets themselves in at number 7 until they have been given the key. */
  const shutOut = () => { const on = bridge.story?.on(); return on === 'letter' || on === 'way'; };
  /** On the platform, looking along it. The car is where their grandmother left it,
      which is at home. */
  function putAtStation() {
    putDownTools();
    const place = khoniBuilt();
    travelTo(place, whereKept());
    const to = setDown();
    [at.x, at.z] = [to.x, to.z];
    facing = to.yaw;
    settleIn(place);
    trod = 0; gone = 0; looked = 0;
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    controls.target.set(at.x, groundAt(at.x, at.z) + CAM_LOOK_Y, at.z);
    camera.position.set(at.x - dx * 4.4, groundAt(at.x, at.z) + 2.3, at.z - dz * 4.4);
    controls.update();
  }
  /** The minibus has just set them down there, with a bag. Whoever has been looking
      over the yard until now goes in behind them. */
  function offTheBus(now) {
    const seen = door.is && !!town && [camera.position.clone(), controls.target.clone()];
    // Nobody on the benches changes places while they are being looked at.
    if (seen) door.is = false; else putAtStation();
    town.traffic.setDown();
    if (!hands.want) return;
    if (seen) inBehind(now, seen);
    else { hands.on = true; hands.was = [at.x, at.z]; }
  }
  /** Straight home from there, without the walk. */
  function goHome() {
    putDownTools();
    putAtHome();
  }
  /* The neighbour, outside the narrow gate until they come. */
  function neighbourWaits() {
    const { wicket } = town.nino7;
    const { sort, name, look } = NEIGHBOURS.tsiala;
    town.people.await({ x: wicket.x + Math.sin(LOT.yaw) * 0.9, z: wicket.z + Math.cos(LOT.yaw) * 0.9, yaw: LOT.yaw }, { sort, name, who: look() });
  }
  function takeTheKey() {
    const { people } = town;
    const words = withTheKey(bridge.story.first());
    const p = people.waiting();
    const { wicket } = town.nino7;
    if (p && awayFrom(p) < 6) says(p, words);
    else speech?.say({ name: bridge.story.neighbour.name[0], ...words, at: () => ({ x: wicket.x, y: 1.7, z: wicket.z }), now: performance.now() });
    people.await(null);
    people.adopt('tsiala', p); // and home, to her bench
    bridge.story.key();
    // And whoever was waiting for something before all this is waiting for it still.
    const errand = bridge.khoni.errand();
    if (errand) somebodyWaits(errand);
    return true;
  }
  /* The bag is on their back until they are through the gate and in among the beds. */
  let bag = null;
  function syncBag() {
    const on = bridge.story?.on();
    const wanted = !!town && !inCar && !seat && (on === 'letter' || on === 'way' || on === 'vines');
    if (!wanted) { if (bag) bag.visible = false; return; }
    if (!bag) { bag = buildBag(); casts(bag); farmer.add(bag); }
    bag.visible = true;
    const [x, y, z] = figure ? figure.shoulders() : [0, 1.27, -0.05];
    bag.position.set(x, y, z);
  }
  /* What the map marks for it, and how far off that is. In the farm it is a bed, or the
     garage; `stand` is where to go for it, if that is not where it is. */
  const laden = () => armsFull() || bridge.load.car().length > 0;
  /** Where to with that: on foot the nearest stall that has somebody at it, and
      nobody before it, if there is one of those not much further. Once she is
      there herself it is that one, whoever else would like to be. */
  function toSell() {
    const { stop, stalls } = town.centre;
    if (inCar || !stalls.length) return { x: stop.x, z: stop.z };
    // From further off nobody is there yet to be seen: then it is any of them, until she is near.
    const kept = stalls.filter((s) => town.people.spots.some((k) => k.stall === s && k.by));
    const off = (s) => { const d = Math.hypot(s.buyer.x - at.x, s.buyer.z - at.z); return d + (d > 1.2 && town.people.spots.some((k) => k.before === s && (k.by || k.coming)) ? 8 : 0); };
    const s = (kept.length ? kept : stalls).reduce((a, b) => (off(b) < off(a) ? b : a));
    return { x: s.seller.x, z: s.seller.z, stand: { x: s.buyer.x, z: s.buyer.z } };
  }
  function storyMark() {
    const on = bridge.story?.on(); const then = bridge.story?.then?.();
    if (!(on || then) || !town) return null;
    const from = inCar ? carAt : at;
    const there = (x, z) => { const [a, b] = yardToTown(x, z); return { x: a, z: b }; };
    const beds = bridge.story.beds().map((i) => { const p = tileWorldPos(i); return { ...there(p.x, p.z), stand: there(p.x, p.z - STAND_OFF) }; });
    // The nearest of those who have still to be told; or the table, by the free seat.
    const doors = (then?.who ?? []).map((who) => town.homes.find((h) => h.who === who)?.gate).filter(Boolean);
    const to = then?.table ? (([x, z]) => ({ x, z }))(town.nino7.world(LONG.x + 1.5, LONG.z + LONG.bench + 0.7))
      : doors.length ? doors.reduce((a, b) => (Math.hypot(b.x - from.x, b.z - from.z) < Math.hypot(a.x - from.x, a.z - from.z) ? b : a))
      : on === 'letter' || on === 'way' ? town.nino7.wicket
      : on === 'vines' ? there(0, 0)
        : on === 'sell' && laden() ? toSell()
          : beds.length ? beds.reduce((a, b) => (Math.hypot(b.x - from.x, b.z - from.z) < Math.hypot(a.x - from.x, a.z - from.z) ? b : a))
            : on === 'sell' && bridge.load.home().length ? { ...there(GARAGE_DOOR.x, GARAGE_DOOR.z), stand: there(GARAGE_DOOR.x, GARAGE_DOOR.z + 0.5) } : null;
    const far = to && Math.hypot(to.x - from.x, to.z - from.z);
    return to && { x: to.x, z: to.z, stand: to.stand ?? null, far, near: far < (to.stand ? 2 : 4) };
  }

  /* What there is in the town that is not in the first picture, which is of a
     garden behind a house and a wall: everybody and everything that moves, the
     lettering, the lamps' light. Each kind of surface makes a graphics card
     get something ready the first time it is drawn, and a picture with all of
     them in it was a third of a second later than one without.

     So they are left out of that one, on a layer no camera looks at, and come
     in after it one kind a frame. The wires over the street come first, being
     the only ones of them that can be seen from there. */
  const HELD_BACK = [
    'khoni-wires', 'khoni-folk', 'khoni-underfoot', 'khoni-vehicles', 'under-vehicles', 'headlights',
    'khoni-cow', 'khoni-dog', 'khoni-signs', 'khoni-boards', 'khoni-lamplight', 'khoni-water',
  ];
  const heldBack = [];
  let everythingIsIn = null;
  const allShown = new Promise((done) => { everythingIsIn = done; });
  /* What there is a better kind of where there is a card, one lot after another, in
     the order it is missed in. First her, and then the door is opened; then her car,
     which until it is there is not there at all, and what is in her pens; and then
     the traffic and the town, which have others standing in for them. */
  const orElse = (what, instead) => (err) => { console.warn(`farm: ${what}`, err); instead?.(); return false; };
  const outAndAbout = Promise.all([foliageReady, streetBuilt, allShown]).then(populate).catch(orElse('nobody in Farm City'));
  const hers = level.people ? allShown.then(herself).catch(orElse('she stays as she was')) : Promise.resolve(false);
  const shod = rich ? Promise.all([hers, dressed]).then(reshapeCar).then(() => { if (herStock) seatHer(herStock); return true; }).catch(orElse('her car could not be made', kitCar)) : Promise.resolve(false);
  const herded = rich ? shod.then(beasts).then((there) => { if (!there) oldAnimals(); return there; }).catch(orElse('the old animals stay', oldAnimals)) : Promise.resolve(false);
  const coached = rich ? herded.then(coaches).catch(orElse('the cars stay as they were')) : Promise.resolve(false);
  const peopled = level.people ? hers.then(people).catch(orElse('the people could not be put in')) : Promise.resolve(false);
  if (level.people) { peopled.then(noLonger); hers.then(() => setTimeout(noLonger, LONG_ENOUGH * 1000)); }
  Promise.all([firstPicture, hers]).then(() => { since.door = performance.now(); bridge.comeIn?.(); });
  function holdBack(from) {
    for (const kind of HELD_BACK) {
      const some = [];
      from.traverse((o) => { if (o.material && (o.material.name === kind || o.name === kind)) some.push(o); });
      some.forEach((o) => o.layers.set(1));
      heldBack.push(some);
    }
  }
  function letIn(kinds = 1) {
    for (const some of heldBack.splice(0, kinds)) some.forEach((o) => o.layers.set(0));
    if (!heldBack.length) everythingIsIn();
  }
  /* Everybody there is out here: see citizens.js. */
  let citizens = null;
  async function populate() {
    if (!outThere || !streetscape) return false;
    await breath();
    const points = (id) => ROUTES.find((q) => q.id === id).samples.map((q) => [q.x, q.z]);
    citizens = await outThere.buildCitizens({
      routes: ROUTES.map(({ id }) => ({
        id, points: points(id), half: ROAD_WIDTH / 2,
        ...(id === 'high-street' ? { pave: 1.8, over: ZEBRAS.map((x) => [x, -28.4]) } : {}),
      })),
      boxes: SOLIDS.boxes.filter((b) => b.id !== HER_CAR), posts: SOLIDS.posts, stalls: COUNTRY.stalls, lamps: lampsOut,
      seats: [...seatsOut, ...COUNTRY.things.filter((t) => t.id === 'bench').map(({ x, z, yaw }) => ({ x, z, yaw, seats: 2 }))],
      doors: Object.keys(ENTERABLE).filter((id) => !ENTERABLE[id].office).map((id) => ({ id, d: doorOf(id) })).filter(({ d }) => d).map(({ id, d }) => ({ id, ...d.outside, yaw: Math.atan2(d.out.x, d.out.z) })),
      houses: [
        ...COUNTRY.houses.map((h, i) => ({ id: `house-${i}`, x: h.x, z: h.z, yaw: h.yaw, often: Math.abs(h.x) < 14 && h.z < -20 ? 2.5 : 0.6 })),
        { id: 'city-hall', ...CIVIC.hall, often: 2.5 }, { id: 'police', x: CIVIC.police.x + 2.6, z: CIVIC.police.z, yaw: CIVIC.police.yaw, often: 2.5 },
      ],
      squares: [[[CIVIC.plaza.minX, CIVIC.plaza.minZ], [CIVIC.plaza.maxX, CIVIC.plaza.minZ], [CIVIC.plaza.maxX, CIVIC.plaza.maxZ], [CIVIC.plaza.minX, CIVIC.plaza.maxZ]]],
      uniforms: paints.uniforms, hours: { bazaar: bridge.opening?.bazaar }, heightAt: terrainGridHeight, lift: ROAD_LIFT, breath,
    });
    if (countryLights) citizens.people.realLamps();
    if (rich) for (const m of citizens.people.meshes) if (m.name === 'underfoot') m.material.visible = false;
    scene.add(...citizens.people.meshes);
    if (everybody) citizens.people.embody(everybody); else if (expecting) citizens.people.awaiting(true);
    return true;
  }
  /* Whoever there is where she is. In a shop there is only its keeper. */
  const around = () => (inside ? null : town ?? citizens);

  /* What she is first seen from: over the beds from the bottom of the garden,
     with the house she lives in behind them. */
  const HOME_VIEW = { ...inYard({ x: -1.2, z: -20 }), y: 6.4 };

  function settleIn(place) {
    place.people.arrive();
    place.traffic.arrive();
    place.strays.arrive();
    lastTownAt = 0;
    /* Whoever is waiting for something from last time is still waiting,
       unless it is somewhere that is not there any more. */
    const errand = bridge.khoni.errand();
    if (errand && !talk.placeOf(errand.place)) bridge.khoni.drop();
    else if (shutOut()) neighbourWaits();
    else if (errand) somebodyWaits(errand);
  }

  function goToKhoni() {
    if (town || inside) return false;
    let place = null;
    try {
      place = khoniBuilt();
    } catch (err) {
      console.warn('farm: Khoni did not build', err);
      return false;
    }
    travelTo(place, place.gate);
    settleIn(place);
    bridge.announce('🏘️ Khoni — ხონი');
    return true;
  }

  function goToFarm() {
    if (!town) return false;
    /* On the road she left by, a few lengths in from its end, coming back
       along it: near enough to see where she is, far enough in that the
       first bend does not take her straight out again. */
    const i = Math.round(khoniRoad.length * 0.72);
    const q = khoniRoad[i];
    // If she is so quick that it is not there yet.
    buildStreet();
    travelTo(null, { x: q.x, z: q.z, heading: Math.atan2(-khoniTangent(i).x, -khoniTangent(i).z) });
    bridge.announce('🛣️ Out of town. Farm City and the market are along this road.');
    return true;
  }
  const khoniTangent = (i) => {
    const a = khoniRoad[Math.max(0, i - 2)];
    const b = khoniRoad[Math.min(khoniRoad.length - 1, i + 2)];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
  };

  /* Off the end of the road, either way, if she is driving at it. True if
     that is where she has just gone. */
  function takeTheRoad() {
    /* Driving at it, or stood against the edge of the map with her foot down: a
       machine that draws three pictures a second has the car there and stopped
       within one of them, and she would never have got any further. */
    if (carSpeed < 0.5 && drive.z > -0.2) return false;
    const hx = Math.sin(carHeading);
    const hz = Math.cos(carHeading);
    if (town) {
      const { dx, dz } = town.streets.exits[0];
      return town.leaving(carAt.x, carAt.z) && hx * dx + hz * dz > 0.2 && goToFarm();
    }
    const out = khoniTangent(khoniRoad.length - 1);
    return Math.hypot(carAt.x - khoniRoadEnd.x, carAt.z - khoniRoadEnd.z) < 3.2
      && hx * out.x + hz * out.z > 0.2 && goToKhoni();
  }

  /* Said when the car is stopped by the edge of town rather than by anything
     that can be seen. */
  let saidRoadEndsAt = -Infinity;
  function sayRoadEnds(x, z) {
    const { minX, maxX, minZ, maxZ } = town.bounds;
    if (x > minX && x < maxX && z > minZ && z < maxZ) return;
    const now = performance.now();
    if (now - saidRoadEndsAt < 5000) return;
    saidRoadEndsAt = now;
    bridge.announce(town.exitAt(x, z)
      ? '🛣️ The road goes on, but this is the edge of Khoni. Farm City is up the highway.'
      : '🌾 Nothing but fields out here. Khoni is behind you.');
  }

  /* -------------------------------------------------------------- */
  /* Living in Khoni                                                   */
  /* -------------------------------------------------------------- */

  /* What there is to do there on foot: talk to somebody, run an errand for
     them, sell at the bazaar, sit on a bench, and go home on the minibus.
     Who is where belongs to people.js, what is said to talk.js, how it is
     shown to speech.js and what it is worth to script.js. This is only what
     is in reach, and what the button then does. */
  let talk = null;
  const speech = canvas.parentElement ? buildSpeech({ host: canvas.parentElement, onDrop: dropErrand, onGo: () => goToMark() }) : null;
  let lastNear = null; // { p, at }: whoever the button last offered to talk to
  let offer = null; // { errand, p, until }: asked, and not yet answered
  let asked = null; // { p, ask, answers, at, until }: a neighbour's question, likewise
  const heard = {}; // the last few things each neighbour has said
  let seat = null; // { spot, t, from, leaving, share }
  let turnTo = null; // which way to turn to, to be polite
  let askedBy = null; // what whoever asked looked like, to know them again
  let lastWhat = null;
  const ERRAND_INK = '#8a3fb0';
  const BAZAAR_INK = '#2f8f4e';
  const STORY_INK = '#c8452f';

  const townHour = () => bridge.daySkyState().hour;
  const townNow = () => ({
    hour: townHour(),
    season: bridge.currentSeason(),
    rain: Math.max(sky2.rain, Math.min(1, stormNear())),
    wish: bridge.khoni.wish(),
    goods: bridge.khoni.canBring(),
    errand: bridge.khoni.errand(),
    fee: bridge.khoni.fee,
    // Nobody asks anything of somebody who has a first day to get through.
    busy: !!offer || !!bridge.story?.on(),
    way: shutOut() ? { from: at, to: town.nino7.wicket } : null,
  });
  const ANSWER_IN = 40; // seconds, before a question is let drop
  const awayFrom = (q) => Math.hypot(q.x - at.x, q.z - at.z);
  const inTown = (what, label, more) => ({ type: 'town', town: true, what, label, ...more });

  /** One of the four houses' own, spoken to: what they say depends on what they
      remember, and it may be a question (neighbours.js). */
  function neighbourSays(p) {
    const id = p.own;
    const now = { ...townNow(), ...bridge.neighbours.now(carIsBy(at.x, at.z)) };
    const words = outThere.speak(id, now, { ...bridge.neighbours.memory(id), heard: heard[id] });
    heard[id] = [words.en, ...(heard[id] ?? [])].slice(0, 3);
    bridge.neighbours.spoke(id);
    const seconds = says(p, words, words.answers ? ANSWER_IN : 0);
    p.spokenAt = performance.now();
    if (words.brought) bridge.neighbours.brought(words.brought, partOf(words.brought, now.tales[words.brought]).done);
    if (words.answers) asked = { p, ask: words.ask, answers: words.answers, at: performance.now(), until: performance.now() + seconds * 1000 };
    return true;
  }
  /** And what she says to that: `key`, of the answers there were. */
  function answer(key) {
    const { p, ask, answers } = asked ?? {};
    if (!p || !answers.some((a) => a.key === key)) return false;
    asked = null;
    // What they say to it depends on how things were, and not on what comes of it.
    const words = outThere.reply(p.own, ask, key, { ...townNow(), ...bridge.neighbours.now(carIsBy(at.x, at.z)) });
    bridge.neighbours.told(p.own, ask, key, NEIGHBOURS[p.own].home, words?.deed);
    if (words) { heard[p.own] = [words.en, ...(heard[p.own] ?? [])].slice(0, 3); says(p, words); }
    return true;
  }

  /** Everything that one of them is waiting for; and what the button says for it. */
  const wants = () => (town && !shutOut() ? wanted(bridge.neighbours.about().tales) : []);
  function talkTo(p) {
    const w = p.own && wants().find((k) => k.by === p.own);
    const name = talk.nameOf(p)[0];
    if (p.own === 'gela' && sought(bridge.neighbours.about().tales)?.have === 3) return `🔧 Give ${name} all three`;
    return w && hasAll(bridge.neighbours.now(carIsBy(at.x, at.z)).has, w.want) ? `🧺 Give ${name} the ${bridge.neighbours.listOf(w.want)}` : `💬 Talk to ${name}`;
  }

  /** Who there is to talk to. Somebody walking past is in reach for about as long
      as it takes to press the button, so whoever it last named stays in reach a
      little longer, until they are really gone. */
  function whoIsBy(people) {
    const somebody = people.nearby(at.x, at.z, facing, seat?.spot);
    if (somebody) lastNear = { p: somebody.p, at: performance.now() };
    else if (lastNear && !lastNear.p.gone && performance.now() - lastNear.at < 1500 && awayFrom(lastNear.p) < 3.4) {
      return { p: lastNear.p, d: awayFrom(lastNear.p), score: 0.8 };
    }
    return somebody;
  }

  /** What she could do from here in Khoni, or null. */
  function townTarget() {
    const { people, traffic, centre } = town;
    // Whoever is waiting at the gate with the key is not waiting for eggs.
    const errand = shutOut() ? null : bridge.khoni.errand();
    const bus = traffic.boarding(at.x, at.z, seat ? 7 : 4.4);

    // The answers are on buttons of their own; this one says the first of them.
    if (asked && (performance.now() > asked.until || awayFrom(asked.p) > 3.6 || asked.p.gone)) dropQuestion();
    if (asked) return inTown('answer', '');
    // Things that are only there for a moment come before things that stay.
    if (offer && (performance.now() > offer.until || awayFrom(offer.p) > 3.6 || offer.p.gone)) offer = null;
    if (offer) {
      const e = offer.errand;
      return inTown('accept', `👍 Yes, for ${e.who}`);
    }
    const place = errand && talk.placeOf(errand.place);
    const waiting = people.waiting();
    const there = place && (awayFrom(place) < 2.2 || (waiting && awayFrom(waiting) < 2.2));
    if (there && errand.ready && !seat) {
      if (errand.kind !== 'fetch' || bridge.khoni.brought(carIsBy(at.x, at.z))) return inTown('deliver', `${errand.emoji} Hand over the ${brief(errand)}`);
      if (bridge.khoni.brought(true)) return inTown('far', `🚗 The ${brief(errand)}: in the car`);
      return inTown('fetch', `🏠 The ${brief(errand)}: still at home`);
    }
    if (shutOut() && !seat) {
      const w = people.waiting();
      if ((w && awayFrom(w) < 2.4) || awayFrom(town.nino7.wicket) < 2.6) return inTown('key', `🔑 Talk to ${bridge.story.neighbour.name[0]}`);
    }
    if (bus) return inTown('ride', shutOut() ? '🚐 Get on, to St. Nino Street' : '🚐 Get on, and home');

    const found = [];
    const add = (score, target) => found.push([score - (lastWhat === target.what ? 0.25 : 0), target]);
    // A door is a door, whoever happens to be standing by it.
    const door = seat || shutOut() ? null : khoniDoorBy();
    if (door) found.push([door.distance * 0.3 - 0.5, door]);
    const somebody = whoIsBy(people);
    if (seat) {
      if (seat.leaving) return null;
      // A neighbour on the bench, once; and then it is for getting up.
      if (somebody && somebody.d < 1.9 && !(somebody.p.spokenAt > performance.now() - 20000)) return inTown('talk', talkTo(somebody.p), { p: somebody.p });
      return inTown('stand', '🧍 Get up');
    }
    // Whoever is waiting for something has only that on their mind.
    if (there && somebody && somebody.p === waiting) add(somebody.score, inTown('short', `💬 ${errand.who}: ${errand.have} of ${errand.qty} ${errand.emoji}`));
    else if (somebody) add(somebody.score, inTown('talk', shutOut() ? `💬 Ask ${talk.nameOf(somebody.p)[0]} the way` : talkTo(somebody.p), { p: somebody.p }));
    /* At a stall. What can be sold at it is what she has brought, and that is
       what is in her arms and in the car, if the car is by. */
    const boot = bridge.load.car().length > 0;
    for (const s of centre.stalls) {
      const d = awayFrom(s.buyer);
      if (d > 1.7) continue;
      const by = carIsBy(s.buyer.x, s.buyer.z);
      const worth = bridge.load.worth(by);
      if (!worth && !boot && !bridge.load.home().length) continue;
      if (!bridge.isOpen('bazaar')) { add(d * 0.4 + 0.6, inTown('shut', `🔒 The bazaar opens at ${bridge.opensAt('bazaar')}`)); continue; }
      if (!people.spots.some((k) => k.stall === s && k.by)) { add(d * 0.4 + 0.7, inTown('away', '🧺 Nobody at this stall')); continue; }
      if (worth) add(d * 0.4, inTown('sell', `🧺 Sell it all for ${worth}💰`, { by, counter: s.id }));
      else if (boot) add(d * 0.4 + 0.3, inTown('far', '🚗 Your load is in the car'));
      else add(d * 0.4 + 0.6, inTown('bare', '🧺 Sell something here'));
    }
    /* And before one that has something of its own to sell (OUTDOORS in khonisites.js). */
    for (const c of centre.counters) {
      const d = awayFrom(c.buyer);
      if (d < 12) bridge.counter.ready();
      if (d > 1.3) continue;
      const what = { counter: c.id, spot: c.buyer, by: carIsBy(c.buyer.x, c.buyer.z) };
      if (!bridge.isOpen(c.open)) add(d * 0.4 + 0.55, inTown('shut', `🔒 ${c.inside ? c.name : 'The bazaar'} opens at ${bridge.opensAt(c.open)}`, { ...what, says: c.inside ? `🔒 The shutter is down. The kiosks open at ${bridge.opensAt(c.open)}.` : null }));
      else if (!people.spots.some((k) => k.stall === c && k.by)) add(d * 0.4 + 0.55, inTown('away', `🧺 ${c.who[0]} will be back in a moment`, { ...what, says: `🧺 ${c.who[0]} has only gone for change.` }));
      else found.push([d * 0.4 + 0.2, { type: 'counter', sells: 'list', id: c.id, name: c.name, label: `🛒 See what ${c.who[0]} has`, distance: d, ...what }]);
    }
    const bench = people.seatNear(at.x, at.z, facing);
    if (bench) add(bench.score, inTown('sit', '🪑 Sit down', { spot: bench.spot }));
    for (const [place, stop, near] of [['bazaar', centre.stop, 3.2], ['station', centre.station, 5]]) {
      if (awayFrom(stop) < near && !traffic.hailed() && !traffic.coming(place)) add(awayFrom(stop) * 0.4 + 0.5, inTown('wave', '🚐 Wave for the minibus', { place }));
    }
    if (carObject) {
      const d = Math.hypot(carAt.x - at.x, carAt.z - at.z);
      if (d <= REACH + 1.4) found.push([Math.max(0.1, d - 0.8), { type: 'car', distance: d, load: atHome() ? bridge.load.home().length + bridge.load.arms().length : 0 }]);
    }
    found.sort((a, b) => a[0] - b[0]);
    // What she has come for before whoever happens to be standing by it.
    const target = ((cameFor && found.find(([, t]) => cameFor(t))) ?? found[0])?.[1] ?? null;
    lastWhat = target?.what ?? null;
    return target;
  }

  /* Walked away from, or waited out: it is asked again another time. */
  function dropQuestion() {
    if (speech?.state().said?.name === talk.nameOf(asked.p)[0]) speech.quiet();
    asked = null;
  }

  function says(p, words, least = 0) {
    const seconds = Math.max(least, 2.4 + words.en.length * 0.055);
    const { people } = around();
    people.hold(p, seconds);
    turnTo = Math.atan2(p.x - at.x, p.z - at.z);
    speech?.say({ name: talk.nameOf(p)[0], ...words, at: people.headOf(p), now: performance.now(), seconds });
    return seconds;
  }

  /* Somebody outside the place she is going to, to give it to: the one who
     asked, if it is for them. */
  function somebodyWaits(errand) {
    town.people.await(talk.placeOf(errand.place), {
      sort: errand.sort, name: [errand.who, errand.ka], who: askedBy?.name === errand.who ? askedBy.who : null,
    });
  }

  function dropErrand() {
    const e = bridge.khoni.errand();
    const [w] = e ? [] : wants();
    if (w) { bridge.neighbours.giveUp(w.home); bridge.announce(`👌 Another day. ${NEIGHBOURS[w.by].name[0]} will say if it’s still wanted.`); return; }
    if (!e || !bridge.khoni.drop()) return;
    if (town) town.people.await(null);
    bridge.announce(`👌 Never mind. Somebody else will see to it for ${e.who}.`);
  }

  /** What the button does. */
  function townAct(target) {
    if (target.what === 'stand') { getUp(); return true; } // which one does in a theatre as well, where there is no town round one
    if (inCar || !around()) return false;
    const { people, traffic } = around();
    if (target.what === 'talk') {
      const { p } = target;
      if (p.gone) return false;
      if (p.own && !shutOut()) return !!outThere && neighbourSays(p);
      // Nobody out here asks for anything: what is wanted, and where, is in Khoni.
      const words = town ? talk.speak(p, townNow()) : citizens.talk.speak(p, { ...townNow(), errand: null, busy: true });
      const seconds = says(p, words);
      p.spokenAt = performance.now();
      if (words.errand) offer = { errand: words.errand, p, until: performance.now() + Math.max(9000, seconds * 1000 + 3000) };
      return true;
    }
    if (target.what === 'key') return takeTheKey();
    // Not with the press that asked for it.
    if (target.what === 'answer') return performance.now() - asked.at > 700 && answer(asked.answers[0].key);
    if (target.what === 'accept') {
      const { errand, p } = offer ?? {};
      offer = null;
      if (!errand || !bridge.khoni.take(errand)) return false;
      askedBy = errand.kind === 'fetch' ? { name: errand.who, who: { ...p.who } } : null;
      says(p, talk.thanks());
      somebodyWaits(errand);
      // And off home to wait for it, if it is they who will be waiting.
      if (errand.kind === 'fetch') people.goAndWait(p);
      return true;
    }
    if (target.what === 'deliver') {
      const e = bridge.khoni.finish();
      if (!e) return false;
      const p = people.waiting();
      const place = talk.placeOf(e.place);
      const words = talk.done(e);
      if (p && awayFrom(p) < 6) says(p, words);
      else speech?.say({ name: e.who, ...words, at: () => ({ x: place.x, y: 2.2, z: place.z }), now: performance.now() });
      people.await(null);
      bridge.announce(`💰 ${e.pay} coins from ${e.who}`);
      return true;
    }
    if (target.what === 'short') {
      const e = bridge.khoni.errand();
      const p = people.waiting();
      if (e && p) says(p, talk.short(e));
      return !!e;
    }
    if (target.what === 'sell') return bridge.khoni.sell(target.by) > 0;
    if (target.what === 'far') { bridge.announce('🚗 It is too far to carry from there. Bring the car nearer.'); return true; }
    if (target.what === 'away') { bridge.announce(target.says ?? '🧺 Nobody is behind this one just now. Try the next stall.'); return true; }
    if (target.what === 'bare') { bridge.announce('🧺 They would buy what you have, but it is at home. Load up at the storehouse, or drive it here.'); return true; }
    if (target.what === 'fetch') { bridge.announce(`🧺 ${brief(bridge.khoni.errand())}: it is at home. What somebody is waiting for goes in first when you load up.`); return true; }
    if (target.what === 'shut') { bridge.announce(target.says ?? `🔒 Nobody is selling now. The bazaar opens at ${bridge.opensAt('bazaar')}.`); return true; }
    if (target.what === 'sit') {
      if (target.spot.by || target.spot.coming) return false;
      people.sit(target.spot);
      seat = { spot: target.spot, t: 0, from: { x: at.x, z: at.z, yaw: facing }, leaving: false, share: 0, turn: seatView(target.spot), since: performance.now() };
      return true;
    }
    if (target.what === 'wave') {
      traffic.hail(target.place);
      bridge.announce('🚐 There’s a minibus on its way.');
      return true;
    }
    if (target.what === 'ride') return rideHome();
    return false;
  }

  /* The minibus takes her to her own gate, and somebody brings the car: unless
     it never left, and is in the garage. */
  function rideHome() {
    if (!town.traffic.boarding(at.x, at.z, 8)) return false;
    // Without the key it is as far as the gate.
    if (shutOut()) {
      travelTo(town, whereKept());
      const { wicket } = town.nino7;
      const [ox, oz] = [Math.sin(LOT.yaw), Math.cos(LOT.yaw)];
      Object.assign(at, { x: wicket.x + ox * 3.4 + oz * 1.2, z: wicket.z + oz * 3.4 - ox * 1.2 });
      facing = LOT.yaw + Math.PI;
      controls.target.set(at.x, groundAt(at.x, at.z) + CAM_LOOK_Y, at.z);
      camera.position.set(at.x + ox * 4.4, groundAt(at.x, at.z) + 2.3, at.z + oz * 4.4);
      controls.update();
      bridge.announce('🚐 St. Nino Street, number 7.');
      return true;
    }
    const [x, z] = lotToTown(PLAN.drive.x, PLAN.drive.z);
    travelTo(town, { x, z, heading: LOT.yaw });
    if (bridge.garaged()) { const kept = whereKept(); Object.assign(carAt, { x: kept.x, z: kept.z }); carHeading = kept.heading; placeCar(); }
    bridge.load.unloadCar();
    bridge.announce(`🚐 Home: number 7, St. Nino Street.${bridge.garaged() ? '' : ' A neighbour has driven your car back.'}`);
    return true;
  }

  const wrapped = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function getUp() {
    if (!seat || seat.leaving) return;
    seat.leaving = true;
    seat.t = 0;
  }
  /* Down on to a bench, there, and up off it again. The stick gets her up as
     well as the button does. */
  function sitStep(dt) {
    if (!seat.leaving && driving() && seat.t > 0.4) getUp();
    seat.t += dt;
    const f = Math.min(1, seat.t / 0.45);
    const k = f * f * (3 - 2 * f);
    const { spot, from } = seat;
    const [a, b] = seat.leaving ? [spot, spot.stand] : [from, spot];
    at.x = a.x + (b.x - a.x) * k;
    at.z = a.z + (b.z - a.z) * k;
    seat.share = seat.leaving ? 1 - k : k;
    if (!seat.leaving) facing = from.yaw + wrapped(spot.yaw - from.yaw) * k;
    stance = 'sitting';
    if (seat.leaving && f >= 1) {
      town.people.rise(); if (inside?.show) inside.show.on = false;
      seat = null;
      stance = 'idle';
    }
  }
  /* In the theatre she is in her seat, or out of it, before the light comes back
     (evening.js); and what is said on the stage is said over whoever says it. */
  function sitIn(on) {
    const show = inside?.show; if (!show) return;
    show.on = on; show.who = null; speech?.quiet();
    const { x, z, yaw, stand } = show.seat;
    seat = on ? { spot: show.seat, t: 1, from: { x, z, yaw }, leaving: false, share: 1, since: 0 } : null;
    Object.assign(at, on ? { x, z } : stand); facing = on ? yaw : yaw + Math.PI;
    if (!on) stance = 'idle';
  }
  const sitsIn = () => !!(seat && !seat.leaving && inside?.show?.on);
  /** Put down on the platform, by whatever has brought them back, with their back to it. */
  function backByBus() {
    if (!town) return false;
    outOfTheShop(); leaveCar();
    const { x, z, yaw } = khoniBuilt().centre.station; outOfDoor({ x, z }, { x: Math.sin(yaw), z: Math.cos(yaw) });
    return true;
  }
  /** Up, in the room where they have slept: and if they had gone out for a moment, then they had come back. */
  function wakeThere() {
    if (!town) return false;
    if (!inside?.rest) { outOfTheShop(); enterShop('k-guesthouse'); }
    if (!inside?.rest) return false;
    const { x, z, yaw } = inside.rest; Object.assign(at, { x, z }); facing = yaw; stance = 'idle'; seat = null; inside.framedAt = null;
    return true;
  }
  let further = null; // for whoever has read it already
  function onStage(who, name, en, seconds) {
    if (!sitsIn()) return;
    inside.show.who = who;
    if (who === null) { speech?.quiet(); cry('claps', at.x, at.z); return; }
    speech?.say({ name, en, seconds, at: () => inside.show.heads[who], now: performance.now() });
  }
  /* In at the door of the toilet and out of it again (privy.js). The stick gets
     her out, and so does anything there is for her to do. */
  function privyStep(dt) {
    if (!privy.on) { privy.step(dt, me()); return false; }
    if (driving() || jobQueue.length || activeJob) privy.out();
    const p = { ...me(), yaw: facing - LOT.yaw };
    stance = privy.step(dt, p) ? 'walking' : 'idle';
    [at.x, at.z] = yardToTown(p.x, p.z);
    facing += wrapped(p.yaw + LOT.yaw - facing) * (1 - Math.exp(-10 * dt));
    return true;
  }
  /* Whoever is looking stays in front of the door: what they follow is the place
     she went in from, and they come round to look at it. */
  const followed = () => { if (!privy.on) return at; const [x, z] = yardToTown(PRIVY_FRONT.x, PRIVY_FRONT.z); return { x, z }; };
  function privyAct() {
    if (inCar || inside || seat || !atHome()) return false;
    if (privy.on) return privy.out();
    if (!privy.go()) return false;
    const [x, z] = yardToTown(PRIVY_FRONT.x, PRIVY_FRONT.z);
    privyView.turn = seatView({ x, z, yaw: LOT.yaw - Math.PI / 2 }); privyView.since = performance.now();
    return true;
  }
  const privyView = { turn: 0, since: 0 };
  function turnStep(dt) {
    if (turnTo === null) return;
    facing = onFoot.face(facing, turnTo, dt);
    if (Math.abs(wrapped(turnTo - facing)) < 0.03) turnTo = null;
  }

  /* What she is taking to somebody, in her arms. */
  let parcel = null;
  const parcelShown = () => !!parcel?.visible;
  function parcelBuilt() {
    if (parcel) return parcel;
    const card = new THREE.MeshStandardMaterial({ name: 'parcel', color: 0xb98d5a, roughness: 0.9, flatShading: true, toneMapped: false });
    const string = new THREE.MeshStandardMaterial({ name: 'parcel-string', color: 0xf0e6cf, roughness: 0.9, toneMapped: false });
    parcel = new THREE.Group();
    parcel.add(
      new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.26), card),
      new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.03), string),
      new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.25, 0.27), string),
    );
    casts(parcel);
    farmer.add(parcel);
    return parcel;
  }

  /* A figure's own hands say where it is; or it is on top of what is in them. */
  function carryParcel() {
    const [x, y, z] = figure.hands();
    if (armsFull() && !seat) parcel.position.set(0, armful.position.y + 0.98 + 0.21 * armful.children.length, armful.position.z + 0.36);
    else parcel.position.set(x, y + 0.05, z + 0.11);
  }

  /* The errand: its note, wherever she is, and what is in her arms. */
  function syncErrand() {
    const errand = bridge.khoni.errand();
    // What a neighbour is waiting for can wait for an errand: it is only over the road.
    const [w] = errand ? [] : wants();
    const s = errand || w || shutOut() ? null : sought(bridge.neighbours.about().tales);
    speech?.note(errand ? { emoji: errand.emoji, what: brief(errand), who: errand.who, where: errand.where, have: errand.have, qty: errand.qty }
      : w ? { emoji: bridge.neighbours.have(w.want), what: 'what they could do with', who: NEIGHBOURS[w.by].name[0], where: w.home === 'zhuzhuna' ? 'Over the side street' : 'Over the road' }
        : s ? { emoji: '🔧', what: 'what the car under the sheet wants', who: 'Gela', where: !s.at[0] ? 'Farm City, the hardware' : s.at[0] === 'gela' ? 'Next door but one' : `${NEIGHBOURS[s.at[0]].name[0]} has one`, have: s.have, qty: 3 } : null, !!town);
    syncBag();
    const mark = storyMark(); bridge.story?.where(!!town, mark?.far ?? null, !!mark?.near);
    const carried = !!town && !inCar && errand?.kind === 'carry';
    if (carried || parcel) {
      parcelBuilt().visible = carried;
      if (figure) carryParcel();
      else if (seat) parcel.position.set(0, 0.79, 0.24);
      else parcel.position.set(0, armsFull() ? 0.98 + 0.21 * armful.children.length : 1.02, 0.34);
    }
  }
  /* And in Khoni, whatever is being said: once the camera is where this
     frame is drawn from, so that a bubble stays over its own head. */
  function syncSpeech(now) {
    if (!speech) return;
    const { people } = around();
    const wanted = shutOut() ? '🔑' : bridge.khoni.errand()?.emoji;
    for (const p of people.greetings()) {
      const [ka, en] = talk.hello(townHour());
      if (!inCar && !(p.held > 0)) speech.pass({ ka, en, at: people.headOf(p), now });
    }
    const w = wanted && people.waiting();
    speech.waiting(w && awayFrom(w) < 26 ? wanted : null, w && people.headOf(w));
    camera.updateMatrixWorld();
    speech.draw(camera, now, inCar ? carAt : at);
  }

  /* And which thing it is that the button is about, and where she is wanted
     (marks.js), where the picture is all there is. */
  const marks = canvas.parentElement ? buildMarks({ host: canvas.parentElement }) : null;
  const ABOVE = 0.42; // clear of whatever that is, by this much
  const over3 = (x, z, high) => ({ x, y: (town ? GROUND : inside ? 0 : groundAt(x, z)) + high + ABOVE, z });
  const overBed = (i) => {
    const { x, z } = tileWorldPos(i);
    return { bed: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [u, v] = yardToTown(x + a * (PLOT_LONG / 2 + 0.06), z + b * (PLOT_WIDE / 2 + 0.06)); return [u, GROUND + 0.14, v]; }) };
  };
  /** Where that thing is: a bed, by its four corners, or somewhere above it. */
  function whereIs(t) {
    if (!t) return null;
    // On her round, or on her way to do something, it is what she is about to do.
    if (t.type === 'halt') {
      const job = activeJob ?? jobQueue[0];
      return job && atHome() ? whereIs(job) : null;
    }
    const { people } = around() ?? {};
    const head = (p) => { const h = people.headOf(p)(); return { x: h.x, y: h.y + ABOVE - 0.08, z: h.z }; };
    if (t.type === 'plot') return overBed(t.plot);
    if (t.type === 'animal') {
      const p = animalWorldPos(t.kind, t.id); const [a, b] = yardToTown(p.x, p.z);
      return over3(a, b, t.kind === 'cow' ? 1.45 : t.kind === 'chicken' ? 0.45 : 0.95);
    }
    if (t.type === 'store') { const [a, b] = yardToTown(GARAGE_DOOR.x, GARAGE_DOOR.z); return over3(a, b, 1.9); }
    if (t.type === 'privy') { const [a, b] = yardToTown(PRIVY_FRONT.x, PRIVY_FRONT.z); return t.act === 'in' ? over3(a, b, 1.9) : null; }
    if (t.type === 'car') return over3(carAt.x, carAt.z, 1.45);
    if (inside?.house) return null;
    if (t.type === 'enter' && t.id in NO7.doors) { const d = town.nino7.doors.find((k) => k.id === t.id); return over3(d.at.x, d.at.z, d.up + (d.up ? 2.1 : 1.7)); }
    if (onRoof) return null;
    if (t.type === 'leave') return { x: inside.door.outside.x, y: 2.1, z: inside.door.outside.z };
    if (t.type === 'enter') { const d = doorOf(t.id); return d && over3(d.x, d.z, 2.1); }
    if (t.type !== 'town') return null;
    if (t.p) return head(t.p);
    if (t.what === 'accept') return offer && head(offer.p);
    if (t.what === 'sit') return over3(t.spot.x, t.spot.z, t.spot.high ?? 0.5);
    if (['sell', 'bare', 'shut', 'away', 'far'].includes(t.what)) {
      const [s] = [...town.centre.stalls].sort((a, b) => awayFrom(a.buyer) - awayFrom(b.buyer));
      if (awayFrom(s.buyer) < 1.7) return over3(s.seller.x, s.seller.z, 1.75);
    }
    return null; // whoever is waiting has what they are waiting for over their head as it is
  }
  function syncMarks() {
    if (!marks) return;
    const whole = document.body.classList.contains('whole') && !door.is && !door.since;
    marks.about(whole ? whereIs(about) : null);
    const [to] = whole && town && !inside ? errandMark() : [];
    const { x, z } = inCar ? carAt : at;
    const far = to ? Math.hypot(to.x - x, to.z - z) : 0;
    marks.wanted(to && far > (to.stand ? 2 : 4) ? { x: to.x, y: GROUND + 2.5, z: to.z, ink: to.ink, far } : null);
    marks.draw(camera);
  }

  /* What a drawn frame does in Khoni in place of the farm's plots, garage
     and animals. */
  /* The street lamps are not lights (see khonicentre.js), so she is lit by
     them the way everyone else in town is: by glowing a little. */
  let lampedBy = 0;
  let lampedWho = null;
  function lampOnHer(lit) {
    if (!farmer || (Math.abs(lit - lampedBy) < 0.01 && lampedWho === farmer)) return;
    lampedBy = lit;
    lampedWho = farmer;
    farmer.traverse((o) => {
      const m = o.material;
      if (!m?.emissive || !m.color) return;
      m.emissive.copy(m.color).multiply(LAMPLIGHT);
      m.emissiveIntensity = lit;
    });
  }
  const LAMPLIGHT = new THREE.Color().setRGB(1, 0.74, 0.42);
  /* Only what a camera can see is sent to be drawn, so each camera asks. */
  function townLook(cam) {
    town.people.look(cam);
    town.traffic.look(cam);
    town.strays.look(cam);
    storesFor(cam);
    syncLamps(cam);
  }
  function countryLook(cam, thin) {
    syncTownDetail(cam.position, cam, thin);
    syncWild(cam);
    citizens?.people.look(cam);
  }
  const TORCH = 72; // and a car's two are 34
  /* Where nothing is lit by a lamp it is a patch of light on the ground before her. */
  let pool = null;
  function torchPool(on) {
    if (!pool && !on) return;
    if (!pool) {
      pool = new THREE.Mesh(new THREE.PlaneGeometry(4, 7).rotateX(-Math.PI / 2).translate(0, 0, 3.7), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        // 0 at her feet, 1 at the end of it, and no more than that (vehicles.js says why).
        fragmentShader: `varying vec2 vAt; void main() {
          float far = clamp( 0.5 - 0.5 * vAt.y, 0.0, 1.0 ); float wide = abs( vAt.x ) / ( 0.2 + 0.8 * far );
          gl_FragColor = vec4( vec3( 0.40, 0.36, 0.26 ) * ( 1.0 - smoothstep( 0.3, 1.0, wide ) ) * smoothstep( 0.0, 0.18, far ) * ( 1.0 - far ), 1.0 );
          #include <colorspace_fragment>
        }`,
      }));
      pool.name = 'torch'; pool.renderOrder = 3;
    }
    pool.visible = on;
    if (!on) return;
    if (pool.parent !== farmer.parent) farmer.parent.add(pool);
    pool.position.set(farmer.position.x, farmer.position.y + 0.05, farmer.position.z); pool.rotation.y = facing;
  }
  /* After dark: which lamps there are, who is standing in their light, and whose
     headlamps are on (lamps.js). */
  function syncLamps(cam) {
    const lamps = daylight?.lamps;
    const dark = inside ? { uLamp: 0 } : town ? town.lookState() : { uLamp: streetLamps(skyNight), uLit: 0, uGlow: 0 };
    const hers = !inCar && dark.uLamp > 0 && !!farmer && bridge.getState().torch === true;
    if (!lamps) { torchPool(hers); return; }
    lamps.use(inside ? null : town ? town.lights : countryLights);
    if (!dark.uLamp) { lamps.set({}); return; }
    const { folk, beams } = lamps.spec;
    const people = inCar ? [] : [{ x: at.x, y: farmer?.position.y ?? 0, z: at.z, high: 1.72, wide: 0.2 }];
    const [x, z] = [cam.position.x * 0.5 + controls.target.x * 0.5, cam.position.z * 0.5 + controls.target.z * 0.5];
    people.push(...around()?.people.about(x, z, folk - people.length) ?? []);
    // Her torch is one of them, held in front of her and pointed at the road some steps ahead.
    const cars = inCar ? [{ x: carAt.x, z: carAt.z, yaw: carHeading, long: CAR_SOLID.hz, bright: 40 }] : hers ? [{ x: at.x, z: at.z, yaw: facing, long: 0.35, high: farmer.position.y + 1.05, down: 0.24, bright: TORCH }] : [];
    if (town) { town.traffic.beam(beams - cars.length); cars.push(...town.traffic.beams()); }
    lamps.set({ street: dark.uLamp, windows: dark.uLit, glow: dark.uGlow, people, cars });
  }
  /* -------------------------------------------------------------- */
  /* What there is to hear                                             */
  /* -------------------------------------------------------------- */

  /* sounds.js makes it, and this tells it how things are: as they are where she
     is, and to whichever side of the picture they are on. */
  const hearing = { sounds: null, ctx: null, is: null, phase: 0, x: 0, z: 0, crowd: null, crowdAt: 0, roundAt: 0, built: 0, leaves: 0, next: {}, on: '' };
  const looksTo = new THREE.Vector3();
  const underRoof = () => { const who = me(); return !!town && (town.roofed(who.x, who.z) > 0.1 || (atHome(at) && (insideGarage(who.x, who.z) || insideLong(who.x, who.z)))); };
  /** What her foot is on, as a foot knows it. */
  function underfoot(x = at.x, z = at.z) {
    if (inside?.house) return inside.underfoot(x, z);
    if (inside) return inside.toLocal(x, z).z > 0 ? 'paving' : inside.report.underfoot;
    if (!town) return nearestOnAnyRoad(x, z).distance <= ROAD_WIDTH / 2 ? 'asphalt' : onPaving(x, z) ? 'paving' : 'grass';
    const who = townToYard(x, z); let on = null;
    if (atHome({ x, z })) on = onBed(who.x, who.z) ? 'soil' : insideGarage(who.x, who.z) ? 'paving' : insideLong(who.x, who.z) ? 'straw' : null;
    if (on) return on;
    on = outThere?.footOn(town.underfoot(x, z)) ?? null;
    // Snow lies on whatever nobody drives over.
    return bridge.currentSeason() === 'winter' && on !== 'asphalt' ? 'snow' : on;
  }
  function cry(what, x, z, how) { hearing.sounds?.call(what, { x, z }, how); }
  /* Hers, and the ones in the street: each says something now and then, by day. */
  const SAYS = { chicken: ['cluck', 3, 10], sheep: ['baa', 14, 45], cow: ['moo', 28, 80], pig: ['grunt', 9, 32] };
  function beastsSay(now) {
    const light = bridge.daySkyState().heaven.sun.alt > -4;
    for (const [kind, [what, soon, late]] of Object.entries(SAYS)) {
      const due = hearing.next[kind] ??= now + randomBetween(soon * 0.3, late) * 1000;
      if (now < due) continue;
      hearing.next[kind] = now + randomBetween(soon, late) * 1000;
      const herd = bridge.getState()[bridge.ANIMALS[kind].stateKey]; const one = herd[Math.floor(Math.random() * herd.length)];
      if (one && light && Math.hypot(me().x, me().z) < 60) { const p = whereabout(kind, one.id, herd.indexOf(one)); cry(what, ...yardToTown(p.x, p.z)); }
    }
  }
  /* And a dog that is on duty, at a wolf, for as long as it is there. */
  /* Gela: whatever it is that he is hitting, now and then by day while he is at it,
     and on some nights for as long as the whole street is awake. Indoors as well. */
  function gelaAtIt(now) {
    if (!town || now < (hearing.next.gela ?? 0)) return;
    const { loud } = bridge.neighbours.about(); const p = town.people.people.find((q) => q.own === 'gela' && !q.gone && q.do === 'own');
    if (!loud && !p) { hearing.next.gela = now + 1500; return; }
    hearing.next.gela = now + (loud ? randomBetween(1600, 5200) : randomBetween(9000, 26000));
    const { house } = town.homes.find((h) => h.who === 'gela'); cry('hammer', p?.x ?? house.x, p?.z ?? house.z, inside ? 0.35 : 1);
  }
  function dogSays(now) {
    if (!raiders?.on?.wolf || !raiders.on.defended || now < (hearing.next.dog ?? 0)) return;
    hearing.next.dog = now + randomBetween(900, 1700);
    const dogs = bridge.getState()[bridge.ANIMALS.dog.stateKey]; const i = dogs.findIndex((d) => d.state === 'producing');
    if (i >= 0) { const p = whereabout('dog', dogs[i].id, i); cry('bark', ...yardToTown(p.x, p.z)); }
  }
  /* It is not worth a picture: a browser that will not have some part of it does
     without all of it. */
  function hear(now) {
    if (hearing.deaf) return;
    try { listen(now); } catch (err) { hearing.deaf = true; hearing.sounds?.hush(); hearing.sounds = null; console.warn('farm: there will be nothing to hear', err); }
  }
  function listen(now) {
    const dt = hearing.at ? Math.min((now - hearing.at) / 1000, 1) : 0; hearing.at = now;
    const { ctx, volume } = bridge.loudspeaker?.() ?? {};
    // Nothing is to be heard before somebody has touched something, and by then it has come (outthere.js).
    if (!ctx || !outThere) { hearing.sounds?.hush(); return; }
    if (hearing.ctx !== ctx) { hearing.ctx = ctx; hearing.sounds = outThere.buildSounds(ctx); }
    const who = inCar ? carAt : at; camera.getWorldDirection(looksTo);
    const rain = bridge.currentSeason() === 'winter' ? 0 : Math.max(sky2.rain, Math.min(1, stormNear()));
    if (around() && now - hearing.crowdAt > 900) {
      hearing.crowdAt = now; const { x, z } = town ? town.centre.stop : who; let [n, sx, sz] = [0, 0, 0];
      for (const p of around().people.people) if (Math.hypot(p.x - x, p.z - z) < (town ? 24 : 16)) { n += 1; sx += p.x; sz += p.z; }
      hearing.crowd = n > 2 ? { many: n, x: sx / n, z: sz / n } : null;
    }
    const under = inCar ? 'car' : inside ? 'shop' : underRoof() ? 'tin' : null;
    // What is round about, by what is on the ground there: what grows, or what is built.
    if (now - hearing.roundAt > 400) {
      hearing.roundAt = now; const [on, season] = [outThere.footOn(town ? town.underfoot(who.x, who.z) : 'grass'), bridge.currentSeason()];
      hearing.built = inside || !town ? 0 : atHome(who) ? 0 : { asphalt: 0.75, paving: 1, gravel: 0.8 }[on] ?? 0.6; // there are houses along every street
      hearing.leaves = inside ? 0 : (1 - 0.85 * hearing.built) * ({ winter: 0.25, autumn: 1.25 }[season] ?? 1);
    }
    hearing.sounds.frame(dt, hearing.is = {
      volume, under, rain, ears: { x: who.x, z: who.z, yaw: Math.atan2(looksTo.x, looksTo.z) },
      wind: 1 + Math.min(1, stormNear()) * 1.6 + galeBlows() * 2.4, leaves: hearing.leaves, among: hearing.built, behind: town && atHome(who) ? 1 : 0,
      cars: town && !inside ? town.traffic.list().map((c) => ({ key: c.solid, x: c.x, z: c.z, v: Math.abs(c.speed), kind: c.kind })) : [],
      own: inCar ? { v: Math.abs(carSpeed), push: Math.abs(drive.z), kind: 'jeep', loose: carOnRoad() && !(town && town.underfoot(carAt.x, carAt.z) === 'gravel') ? 0 : 1 } : null,
      crowd: around() ? hearing.crowd : null,
    });
    if (!inside) { beastsSay(now); dogSays(now); }
    gelaAtIt(now);
    /* Her feet: as each comes down in the picture, where it is her figure that is
       walking, and as often as it would, where it is not. */
    const went = Math.hypot(at.x - hearing.x, at.z - hearing.z); hearing.x = at.x; hearing.z = at.z;
    if (inCar || seat || went > 3 || (went < 0.002 && !(figure?.b.stride > 0.3)) || dt <= 0) return; // the last step is heard too
    const speed = Math.min(7, went / dt); const was = hearing.phase;
    hearing.phase = figure ? figure.b.phase : (was + went / strideOf(speed, 1.7)) % 1;
    const crossed = (at) => (was <= hearing.phase ? was < at && hearing.phase >= at : was < at || hearing.phase >= at);
    const foot = crossed(0.5) ? 1 : was > hearing.phase ? 0 : null;
    if (foot === null) return;
    hearing.on = underfoot();
    const wet = inside || underRoof() ? 0 : Math.max(rain, paints.surfaces?.wet?.wetHow?.value.x ?? 0) * ({ grass: 0.45, straw: 0, snow: 0.2 }[hearing.on] ?? 0.9);
    hearing.sounds.step({ on: hearing.on, speed, foot, wet });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hearing.sounds?.hush(); });

  let lastTownAt = 0;
  const herCar = { long: CAR_SOLID.hz, wide: CAR_SOLID.hx, solid: CAR_SOLID, hers: true, shows: !rich }; // `shows`: is there anything there yet to have a shade under it
  /* Everything on wheels, for whoever has to look out for it. A car that is only
     not moving because of who is in front of it is a car that wants to be let by
     (`wants`): or they stroll down the lane and it is behind them all the way. */
  function townCars() {
    carSolid();
    const wants = inCar && performance.now() - hemmed.at < 500;
    const back = wants ? hemmed.back : carSpeed < 0;
    Object.assign(herCar, { x: carAt.x, z: carAt.z, heading: carHeading + (back ? Math.PI : 0), speed: inCar ? Math.abs(carSpeed) : 0, wants });
    return [herCar, ...town?.traffic.list() ?? []];
  }
  /* One step of everybody and everything in Khoni that has a will of its own. */
  function errandMark() {
    const errand = bridge.khoni.errand();
    const place = errand && talk.placeOf(errand.place);
    const story = storyMark();
    if (story && !(bridge.story.on() === 'sell' && laden())) return [{ x: story.x, z: story.z, stand: story.stand, ink: STORY_INK }];
    const marks = place ? [{ x: place.x, z: place.z, ink: ERRAND_INK }] : [];
    if (!errand) for (const w of wants()) { const { gate } = town.homes.find((h) => h.who === w.home); marks.push({ x: gate.x, z: gate.z, ink: ERRAND_INK }); }
    if (!errand && !marks.length && !shutOut()) for (const who of sought(bridge.neighbours.about().tales)?.at ?? []) { const h = town.homes.find((k) => k.who === who); if (h) marks.push({ x: h.gate.x, z: h.gate.z, ink: ERRAND_INK }); }
    if (!laden()) return marks;
    // And with something to sell, which way the bazaar is.
    return [...marks, { ...toSell(), ink: BAZAAR_INK }];
  }
  /** Where she is as far as the street knows: a shop's room is square to the map, which the
      shop is not (khonirooms.js), and so she is a step inside its door, wherever she is in it. */
  function whereabouts() {
    const d = town && inside && !inside.house ? doorOf(inside.report.id) : null;
    return d ? { x: d.x - d.out.x * 1.2, z: d.z - d.out.z * 1.2, turn: Math.atan2(d.out.x, d.out.z) } : { x: at.x, z: at.z, turn: 0 };
  }
  const lifeNow = () => {
    const { hour, heaven } = bridge.daySkyState();
    const now = {
      hour,
      sunAlt: heaven.sun.alt,
      season: bridge.currentSeason(),
      ...bridge.neighbours.about(), // the day, and how things stand with the neighbours
      // She is at the gate of number 7 with the key, and not on her bench.
      elsewhere: shutOut() ? ['tsiala'] : inside?.host ? [inside.host] : [], // or has come in with her, to put the kettle on
      rain: Math.max(sky2.rain, Math.min(1, stormNear())),
      her: { ...(inCar ? { x: carAt.x, z: carAt.z } : whereabouts()), foot: !inCar },
      cars: townCars(),
      herCar,
      camera,
    };
    // Whoever is waiting at her gate does not ring.
    if (!shutOut() && callsRound(now) && town.people.isAt('shalva', 'nino7.gate')) bridge.neighbours.called('shalva', '🍷 There is somebody at your gate. It is Shalva, and he has something behind his back.');
    return now;
  };
  /** The one at the bazaar that is theirs, if they have one: of those with nobody else's
      in front of them the nearest to the bus. */
  let ownStall = null;
  function theirStall() {
    if (ownStall) return ownStall;
    const { stop } = town.centre; const stalls = town.centre.stalls.filter((s) => !s.id); const off = (s) => Math.hypot(s.x - stop.x, s.z - stop.z);
    const first = stalls.filter((s) => !town.solids.hit(s.x + Math.sin(s.yaw) * 2.6, s.z + Math.cos(s.yaw) * 2.6, BODY_RADIUS));
    ownStall = (first.length ? first : stalls).reduce((a, b) => (off(b) < off(a) ? b : a));
    return ownStall;
  }
  /* Whoever is picking for her: a bed every so often, while they are at the end of
     the row it is in. */
  let picked = 0;
  function lendAHand(dt) {
    const { helping } = bridge.neighbours.about();
    if (!helping || !town.people.isAt(helping.by, `nino7.bed${helping.row}`)) { picked = 0; return; }
    picked += dt;
    if (picked > 1.4) { picked = 0; bridge.neighbours.helpPicks(); }
  }
  function townLife(dt) {
    const now = lifeNow();
    town.people.update(dt, now);
    town.nino7.update(dt, now.her, herCar, shutOut(), town.people.visitors());
    const table = bridge.neighbours.table(); town.nino7.lay(table); town.people.offer('nino7.front0', !!table);
    const { roses, name, stall, hive, coat } = bridge.kept();
    town.nino7.plant(roses, now.day); town.nino7.keep(!!hive, now, dt); town.nino7.dress(coat >= now.day, now, dt); town.nino7.call(name, stall ? theirStall() : null);
    lendAHand(dt);
    town.traffic.update(dt, now);
    now.cars = townCars();
    town.strays.update(dt, now);
  }
  /* And in Farm City; or not, while she is in one of its shops. */
  function syncCitizens(now) {
    if (!around()) { if (lastTownAt) speech?.quiet(); lastTownAt = 0; return; }
    lampOnHer(inCar ? 0 : citizens.people.lampAt(at.x, at.z));
    citizens.people.update(lastTownAt ? (now - lastTownAt) / 1000 : 0.016, lifeNow());
    lastTownAt = now;
    syncSpeech(now);
  }
  function syncTown(now) {
    const who = inCar ? carAt : whereabouts();
    lampOnHer(inCar || inside ? 0 : town.people.lampAt(at.x, at.z));
    townLife(lastTownAt ? (now - lastTownAt) / 1000 : 0.016);
    lastTownAt = now;
    sky.position.copy(camera.position);
    rainMesh.position.set(who.x - VIEW_CX, 0, who.z);
    if (inCar || inside) town.her.set(1e6, 0, 1e6); else town.her.set(at.x, 0, at.z);
    // Indoors none of it is to be seen, so it waits; but she is still on the map.
    if (!inside) town.update({
      season: bridge.currentSeason(),
      hour: bridge.daySkyState().hour,
      night: skyNight,
      sunAlt: bridge.daySkyState().heaven.sun.alt,
      moonlight,
      camera,
      now,
      wind: reducedMotion() ? 0 : 1 + stormNear() * 2 + galeBlows() * 3,
      rain: sky2.rain,
    });
    syncLamps(camera);
    if (townMap && !townMap.built) {
      townMap.built = true;
      townMap.drawSheet([...town.homes.map((h) => h.house), town.nino7.house, ...town.centre.shops, ...town.centre.places]);
    }
    if (!inside) syncSpeech(now); else if (sitsIn()) speech?.draw(camera, now, at); else speech?.quiet();
    if (!townMap) return;
    townMap.name(town.placeName(who.x, who.z), now);
    townMap.draw({
      x: who.x, z: who.z,
      heading: inCar ? carHeading : facing + who.turn,
      car: inCar ? null : carAt,
      marks: errandMark(),
    });
  }

  /* Drawing time, not simulation time: the walk is stepped by advanceFarmer on
     every frame whether or not the field is on screen, but the limbs only need
     to move when someone is looking, and feeding the mixer a gap that spans a
     spell on the Market tab would teleport her through half a stride. */
  let lastPoseAt = 0;

  /* The same things to do as the clips are chosen for below, for a body. How
     fast she is going is asked of the ground, so that her feet stay on it
     whatever is making her go: her own legs, a kerb, or a wall in the way. */
  let figure = null;
  /* Nobody goes about looking straight ahead of them. Whoever is near is looked at,
     as far as a head turns; and stood still with nobody there, this and that is. */
  const eyes = { t: 0, still: 0, on: null, till: 0 };
  function glance(dt) {
    eyes.t += dt; eyes.still = onFoot.speed() > 0.1 ? 0 : eyes.still + dt;
    // In a crowd it is one after another, and not whoever is nearest at each step.
    if (eyes.t > eyes.till) { eyes.on = seat || inside?.house ? null : inside ? inside.keeper : (town ?? citizens)?.people.closest(at.x, at.z); eyes.till = eyes.t + 1.6; }
    const who = eyes.on; const off = who ? wrapped(Math.atan2(who.x - at.x, who.z - at.z) - facing) : 9;
    if (Math.abs(off) < 1.7 && Math.hypot(who.x - at.x, who.z - at.z) < 5) return Math.max(-1, Math.min(1, off)) * (eyes.still ? 0.9 : 0.5);
    return Math.min(1, eyes.still / 2) * 0.55 * Math.sin(eyes.t * 0.41) * Math.sin(eyes.t * 0.77 + 1);
  }
  const stoop = { x: 0, v: 0 }; let doing = 'idle';
  const wasAt = { x: 0, z: 0 };
  let stepping = 0; // how fast her legs are going, where it is a clip that moves them
  function poseFigure(dt, moving, gone, speed) {
    const full = armsFull(); const parcel = !!town && parcelShown();
    const got = stoops(stoop, stance === 'crouching', dt);
    doing = got > 0.25 ? 'pick-up' : seat && !seat.leaving ? (parcel ? 'hold' : 'sit') : full ? 'heft' : parcel ? 'hold' : 'idle';
    figure.play(dt, {
      does: doing,
      speed, gone: moving ? gone : 0, at: { x: at.x, z: at.z, yaw: facing }, turn: glance(dt), ahead: onFoot.ahead(), goal: moving ? onFoot.goal() : 0, bank: onFoot.lean(), push: onFoot.push(), arms: onFoot.arms(),
      sat: seat?.share ?? 0, seat: seat ? seat.spot.high - farmer.position.y : 0.45, crouch: got, full: full || parcel,
      far: Math.hypot(camera.position.x - at.x, camera.position.y - farmer.position.y - 1, camera.position.z - at.z),
    });
  }

  function poseFarmer(now) {
    const gender = bridge.getState().farmer;
    const since = lastPoseAt ? (now - lastPoseAt) / 1000 : 0;
    const poseDt = Math.min(since, 0.1);
    lastPoseAt = now;
    /* How far the ground says she has come since the last picture, and so how
       fast: by the whole of the time there was between them. What is more than anybody
       runs in that time she was put there. (It was more than three metres, and so with half
       a second to a picture her legs stood still while she ran.) */
    let gone = Math.hypot(at.x - wasAt.x, at.z - wasAt.z); if (gone > Math.max(3, 9 * Math.min(since, 3))) gone = 0;
    wasAt.x = at.x; wasAt.z = at.z;

    if (!gender) {
      farmer.visible = false;
      return;
    }

    if (gender !== bodyGender) {
      bodyGender = gender;
      // Resolves immediately once cached, so switching back is not a reload.
      ensureBody(gender).then((loaded) => {
        if (bodyGender !== gender || !loaded) return;
        if (body) farmer.remove(body.object);
        body = loaded;
        clipPlaying = null;
        farmer.add(body.object);
      });
    }

    farmer.visible = !!body && !privy.hidden;
    if (!body) return;
    const now3 = figureOf(gender);
    if (now3 !== figure) {
      figure?.object.removeFromParent();
      figure = now3;
      if (figure) farmer.add(figure.object);
    }
    body.object.visible = !figure;
    // As they were last done up: at the hairdresser's, and at the shoemaker's.
    const { hair, boots } = bridge.kept?.() ?? {};
    const how = `${gender} ${hair?.cut} ${hair?.colour} ${hair?.beard} ${!!boots}`;
    if (how !== doneUp) {
      doneUp = how;
      const now = asTheyAre(gender, { hair, boots });
      if (figure) Object.assign(figure.as, now);
      // One cut of wood does for the other: but it can be painted.
      const paint = { 'farmer-hair': now.inks[1], 'farmer-brow': now.inks[1], ...(boots && { 'farmer-boots': [0.115, 0.05, 0.022] }) };
      body.object.traverse(({ material: m }) => { if (m?.name in paint) m.color.setRGB(...paint[m.name]); });
    }

    /* Not drawn at the wheel. The sedan is a solid low-poly body with a
       painted-on windscreen and no cabin to sit in — measured the direct
       way, by seating her in it and looking: her head came out through the
       roof and her left arm through the door. There is nowhere in that model
       for a person to be.

       So the car is the thing you are driving, which is what a chase camera
       behind a vehicle shows anyway. Returning early also skips the whole
       pose pass while driving, which is a mixer update and a dozen matrix
       writes a frame for a figure nobody can see. */
    if (inCar) {
      farmer.visible = false;
      return;
    }

    const moving = stance === 'walking' || stance === 'returning';
    if (stance === 'crouching') playClip(FARMER_CLIP.crouching, { once: true, seconds: CROUCH_MS / 1000 });
    else if (seat && !seat.leaving) playClip(FARMER_CLIP.sitting);
    // Her own crates before whatever somebody in Khoni has given her to take.
    else if (armsFull()) playClip(moving ? FARMER_CLIP.lugging : FARMER_CLIP.hefting);
    else if (town && parcelShown()) playClip(moving ? FARMER_CLIP.bringing : FARMER_CLIP.holding);
    else playClip(moving ? FARMER_CLIP.walking : FARMER_CLIP.idle);

    /* The walk cycle is played at the speed she is actually covering ground,
       so her feet stay planted instead of skating: the clip is authored for
       CLIP_WALK_SPEED, and anything else is that much faster or slower. What she
       is covering, and not what she could: with the stick pushed half way her
       legs used to go as if it were pushed all the way.

       Above her own two feet's pace that stops being the right trade. A
       real runner going faster lengthens the stride as well as quickening
       it, and this rig cannot lengthen anything — so matching the ground
       exactly at tractor speed means 2.34x playback, which on a one-second
       two-step cycle is 4.7 steps a second. §34 of the art bible measured
       5.5 and called it a cartoon, and it was right.

       So past the base pace the rate follows the square root of the ratio:
       unchanged on foot, and at the fastest tractor 1.95x — just under four
       steps a second — with about a fifth of the ground going under her
       feet as slide. A little slide at a sprint is what every locomotion
       system in the business accepts; windmilling legs is not. */
    const speed = moving && since > 0 ? Math.min(7, gone / since) : 0;
    // By how long it really was: at three pictures a second her legs were a second behind her.
    stepping += ((moving ? speed : 0) - stepping) * (1 - Math.exp(-14 * since));
    onFoot.seen(poseDt);
    const ratio = Math.max(0.3, stepping / WALK_SPEED);
    for (const name of [FARMER_CLIP.walking, FARMER_CLIP.lugging, FARMER_CLIP.bringing]) {
      const action = body.actions[name];
      if (action) action.timeScale = (WALK_SPEED / CLIP_WALK_SPEED) * (ratio > 1 ? Math.sqrt(ratio) : ratio);
    }

    if (figure) poseFigure(poseDt, moving, gone, speed); else body.mixer.update(poseDt);
    /* Khoni's streets are laid a few centimetres up from the flat it stands
       on, and so are the feet of everybody in it. */
    const feet = (inside ? 0 : town ? GROUND : groundAt(at.x, at.z) + kerb(poseDt)) + stepUp(poseDt);
    farmer.position.set(at.x, seat && !figure ? feet + seat.share * (seat.spot.high - SEAT_HIGH - feet) : feet, at.z);
    // Sat down, her crates are on the ground by her knee.
    if (seat) armful.position.set(0.46, -CRATE_LOW - (farmer.position.y - feet), 0.3);
    else if (figure && armsFull()) { const [x, y, z] = figure.hands(); armful.position.set(x, y - CRATE_LOW - 0.02, z - 0.28); }
    else armful.position.set(0, 0, 0);
    // Into the bend, and forwards as she gets going: a doll all in one piece, and a body from its feet up (gait.js).
    if (figure) farmer.rotation.set(0, facing + MODEL_FACING_OFFSET, 0, 'YXZ'); else farmer.rotation.set(onFoot.push(), facing + MODEL_FACING_OFFSET, onFoot.lean(), 'YXZ');
    if (!lying.on) return;
    // On her back, with her head on the pillow.
    farmer.position.set(lying.in.feet.x, 0.68, lying.in.feet.z);
    farmer.rotation.set(-Math.PI / 2, lying.in.yaw, 0, 'YXZ');
  }

  /* Every material but the sky's opts out of the tone mapping the renderer
     turned on above. That mapping exists because Sky.js's HDR output clips
     to white without it — nothing else in this scene has that problem,
     and everything else was tuned, carefully, entirely without it (the
     day/night lighting curve is step 9's, and ACES's toe crushes toward
     black hard enough at low intensity that reaching for it there would
     mean re-deriving that whole curve rather than trusting what already
     shipped and was already verified). One pass over everything already
     built, instead of setting the flag at each material's own
     construction, is what keeps this true as the farmer and the herd —
     built above but never named here — join the scene without each one
     having to remember to opt out. */
  for (const built of [scene, yard]) built.traverse((obj) => {
    if (obj === sky || !obj.material) return;
    for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      mat.toneMapped = false;
    }
  });

  /* -------------------------------------------------------------- */
  /* From light to a picture, and what it is costing                   */
  /* -------------------------------------------------------------- */

  /* A machine with a graphics card draws light, and then makes a picture of
     it (picture.js). One without draws the picture straight on to the canvas,
     which is all it can do in time, and none of that is made or compiled. */
  const picture = rich ? buildPicture(renderer, rich, {
    pixelRatio, daylight, wet: paints.surfaces.wet, tooMuch: () => level.asked === 'auto' && tooMuch(level.level),
  }) : null;
  if (picture) drawnSize = () => picture.state().height;

  /* How hard to filter the town's lettered textures — the signs, the
     shopfronts, the civic buildings. On a GPU, anisotropic filtering is
     close to free and keeps lettering sharp seen at a slant, so it gets the
     most the hardware offers. On a software rasteriser it is anything but:
     measured on this machine, the High Street's shopfronts cost 58 ms of a
     400 ms frame at full anisotropy and 14 ms without it, and the road signs
     41 ms and 5. A farm scene that draws at four frames a second there can
     not afford the difference, and lettering seen by a software renderer is
     seen by a test. */
  function textureAnisotropy() {
    return rendererIsSoftware() ? 1 : renderer.capabilities.getMaxAnisotropy();
  }

  function rendererIsSoftware() {
    return !rich;
  }

  /* What is measured is how far apart the draws actually land, not how long
     the draw call takes to return. Timing the call was tried first and is
     worthless here: GL queues the work and returns, so everything measured one
     to two milliseconds and the most expensive thing came out *fastest*. The
     gap between frames, by contrast, is the thing the player and the test
     runner both actually feel, and it counts GPU time, driver time and the
     rest of the page's main thread along with it.

     A moving average rather than a bucket that empties: a bucket has no
     answer at all for most of its life, which makes it useless to anything
     asking what this scene is costing. */
  let intervalEma = 0;
  let every; // so many ms from one picture to the next
  const pace = buildPace();
  function chargeFrame(intervalMs) {
    pace.took(intervalMs);
    intervalEma = intervalEma ? intervalEma * 0.9 + intervalMs * 0.1 : intervalMs;
    picture?.took(intervalMs, every);
  }

  /* -------------------------------------------------------------- */
  /* The controls a player actually touches                            */
  /* -------------------------------------------------------------- */

  /* Held keys rather than key events: a key that is down should keep her
     walking, and keydown repeat is a text-entry cadence, not a movement one.
     Both WASD and the arrows, because both are what people try. */
  const held = new Set();
  const KEY_VECTORS = {
    KeyW: [0, -1], ArrowUp: [0, -1],
    KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
  };

  function applyHeldKeys() {
    let x = 0;
    let z = 0;
    for (const code of held) {
      const v = KEY_VECTORS[code];
      if (v) { x += v[0]; z += v[1]; }
    }
    setDrive(x, z);
  }

  /* Who the arrows belong to. Typing in a field was always excluded; step 12
     added the plot grid, which navigates itself with them, and a select,
     which opens itself with them.

     Everything else — a seed button, the prompt, a tab — keeps driving her,
     on purpose: clicking a seed and then walking off to plant it is one
     gesture, and making the player click the background first to "give the
     keys back" would be a tax on the common case to fix an uncommon one.
     What was wrong before this step was narrower than "buttons": the arrows
     drove her from *inside the grid*, where they were also supposed to be
     moving between tiles — measured at 2.87 units of walking while a plot
     button held focus, in a probe written for this step. */
  const arrowsBelongToUi = (el) => !!el && (
    el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'
    || el.isContentEditable
    || (typeof el.closest === 'function' && el.closest('#plotsGrid') !== null)
  );

  window.addEventListener('keydown', (event) => {
    // With another tab to be read, they are for reading it.
    if (bridge.getActiveTab() !== 'farm' || arrowsBelongToUi(event.target)) return;
    if (KEY_VECTORS[event.code]) {
      held.add(event.code);
      applyHeldKeys();
      // Arrows scroll the page otherwise, which fights the farm for the view.
      event.preventDefault();
      return;
    }
    /* Space acts on whatever is in reach — but only when the player is not
       on a button, where space is already that button's own job. */
    if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
      if (event.repeat ? bridge.keyHeld() : bridge.keyPressed()) event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') bridge.keyUp();
    if (!held.delete(event.code)) return;
    applyHeldKeys();
  });

  // A tab switch or a lost window leaves keys stuck down otherwise, and she
  // walks into the fence for as long as nobody is looking.
  const releaseAll = () => { held.clear(); handsOff(); };
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  /* The on-screen stick, and everything else a finger does on the picture: see
     thumbs.js. */
  const stick = document.getElementById('driveStick');
  const knob = document.getElementById('driveKnob');
  const thumbs = stick && knob ? buildThumbs({
    host: document.getElementById('farmScene'), canvas: renderer.domElement, stick, knob,
    drive: setDrive, keepOn, tapped: touchAt, tick: (ms) => bridge.feel?.(ms),
    canLock: () => !inCar && !inside && !seat && !!bridge.getState().farmer,
    wheel: () => inCar && document.body.classList.contains('hand'), steer: (x) => handDrive({ steer: x }),
  }) : null;
  const pedalBox = document.getElementById('pedals');
  const pedals = pedalBox ? buildPedals({
    box: pedalBox, go: document.getElementById('pedalGo'), stop: document.getElementById('pedalStop'),
    press: (v) => handDrive({ pedal: v }), tick: (ms) => bridge.feel?.(ms),
  }) : null;
  /** Neither thumb is on anything that was there a moment ago. */
  function handsOff() { thumbs?.letGo(); pedals?.letGo(); applyHeldKeys(); }
  /* A finger's breadth turns it as far on a telephone on its side as on one held
     upright: OrbitControls goes by the height of the picture. */
  function setLookSpeed(h) { controls.rotateSpeed = Math.min(1.15, Math.max(0.5, h / 720)); }

  /* How much work is outstanding. The tests wait on this rather than on a
     stopwatch, and it is the honest question to ask when debugging: has the
     tap been taken, and has it been carried out? */
  window.Farm3DScene = {
    pendingActions: () => jobQueue.length + (activeJob ? 1 : 0) + (round ? 1 : 0),
    /** Of that kind of work, all there is: see roundOf in script.js. */
    goRound,
    /* What the budget above settled on, so a test can assert the scene
       degrades rather than dying on a machine that cannot afford it. */
    /* How much picture this machine is being given, and how much of that it is
       keeping up with: its level, who chose it, and the size it is drawn at. */
    /* For whoever asks how it is running: see renderHowFast in script.js. */
    /** Sparing, even or smooth (pace.js), from now on. */
    howOften,
    /** What is wrong with the last picture (picture.js). */
    flaws: () => picture?.flaws() ?? null,
    howFast: () => ({ ...pace.read(), most: 1000 / every, since: { ...since }, level: level.level, card: level.card, dots: renderer.getDrawingBufferSize(pictureSize).toArray(), share: 1, ...(picture ? (({ width, height, share }) => ({ dots: [width, height], share }))(picture.state()) : null) }),
    graphics: () => ({ level: level.level, asked: level.asked, card: level.card, sheets: surfaces?.drawn ?? 0, sheetsTook: surfaces?.took, sheetsBytes: surfaces?.bytes, ...picture?.state() }),
    surfacesReady: () => surfaces?.ready ?? Promise.resolve(),
    /* For a test: the picture as small as it goes, at once and not by falling
       behind a step at a time, so that nothing changes under a measurement. */
    giveWay: (to) => picture?.giveWay(to),
    grove: () => khoniBuilt().grove?.planted.map((t) => ({ name: t.form.name, x: t.x, z: t.z, tall: t.tall, much: t.much })) ?? [],
    groveState: () => khoniBuilt().grove?.state() ?? null,
    khoniKiosks: () => khoniBuilt().kiosks()?.state() ?? null,
    khoniRoofed: (x, z) => khoniBuilt().roofed(x, z),
    khoniSolids: () => khoniBuilt().solids.all.map(({ id, x, z }) => ({ id, x, z })),
    turfState: () => khoniBuilt().turf?.state() ?? null,
    turfAt: (x, z) => khoniBuilt().turf?.at(x, z) ?? null,
    frameIntervalMs: () => intervalEma,
    /* Which authored clip is driving the farmer, or null before her model has
       arrived — the honest question to ask of the animation, in the same way
       pendingActions is the honest question to ask of the queue. */
    farmerClip: () => clipPlaying,
    /* Where she is standing, and what is in reach of it. The tests drive her
       with these rather than by waiting out a walk on a stopwatch. */
    farmerAt: () => ({ x: at.x, z: at.z, facing }),
    farmerFeet: () => farmer?.position.y ?? null,
    reachable: () => nearestTarget(),
    /* How many instances of each foliage species got scattered, and a way to
       wait for that to be settled rather than guessing at a delay — the
       scatter runs after loadMeshes resolves, same as the props above, and
       there is otherwise nothing in the DOM to say it happened at all. */
    foliageCounts: () => ({ ...foliageCounts }),
    foliageReady: () => foliageReady,
    /* Steering from a test, in the same units the stick reports. Left in
       rather than hidden behind a debug flag: it is the only way to exercise
       free movement without synthesising a drag on every assertion, and it is
       the same call the stick and the keys already make. */
    drive: (x, z, run) => setDrive(x, z, run),
    /* Where she is going of her own accord, and the ways of sending her: a
       touch on the picture, a place in the world, wherever she is wanted, and
       straight on. */
    going: () => ({ ...going.state(), long: going.long, jobs: jobQueue.length + (activeJob ? 1 : 0), round: round && { ...round } }),
    touchAt: (x, y) => touchAt(x, y),
    /** Where on the picture that is. */
    onScreen: (x, y, z) => { const p = onScreen(x, y, z); return { x: p.x, y: p.y, ahead: p.ahead, metre: p.metre }; },
    touchable: () => touchables().map((t) => { const p = onScreen(t.x, (t.low + t.high) / 2, t.z); return { is: t.is, id: t.id ?? null, x: p.x, y: p.y, ahead: p.ahead, seen: inSight(t), at: { x: t.x, z: t.z } }; }),
    goTo: (x, z) => goTo(x, z),
    isSat: () => !!seat && !seat.leaving,
    backByBus, wakeThere, sitIn, sitsIn, onStage, further: (f) => { further = f; }, cry: (what) => cry(what, at.x, at.z),
    herOnScreen: (high = 0.9) => onScreen(at.x, high, at.z),
    /** What the marks are on (marks.js), and what she is about to do. */
    marksNow: () => marks?.state() ?? null,
    nextJob: () => activeJob ?? jobQueue[0] ?? null,
    /** Whether nobody gives way to the lens; and everybody in the street out of sight, or back. */
    inTheirWay: (on) => khoniBuilt().people.stubborn(on),
    onlyThem: (id) => khoniBuilt().people.alone(id),
    khoniPeopleOut: (out) => khoniBuilt().people.alone(out ? -1 : null), // whenever their bodies come
    /** How long it was between the last few pictures. */
    lastGaps: (n) => pace.last(n),
    /** How many pictures there have been. */
    drawn: () => pace.count(),
    goToMark: () => goToMark(),
    keepOn: () => keepOn(),
    isHome: (x, z) => atHome({ x, z }),
    halt: () => halt(),
    goToBed,
    /* So many seconds of her own two feet, at once: a test has not the time to
       watch her cross the town. */
    walkOn: (seconds, dt = 0.05) => { for (let t = 0; t < seconds && (going.is() || jobQueue.length || activeJob || round); t += dt) advanceFarmer(dt); return { ...at, facing }; },
    /* And so many of being pushed with the stick, which stays where the picture
       has it for as long as that. */
    pushOn: (x, z, seconds, dt = 0.05, seen = false) => { // and with a picture of her each time, if they are to be `seen`
      const now = performance.now(); setDrive(x, z); for (let t = 0; t < seconds; t += dt) { advanceFarmer(dt); if (seen) poseFarmer(now + (t + dt) * 1000); } setDrive(0, 0); if (seen) lastPoseAt = now; return { ...at, inside: inside?.report.id ?? null }; },
    /** The house: how far up a stair she is, and in which of its rooms. */
    house: () => ({ up: raised(), floor: inside?.house ? inside.floor : null, room: inside?.house ? inside.roomAt(at.x, at.z) : null, lying: lying.on, bed: lying.on ? lying.in.id : null, lights: inside?.house ? inside.state() : null }),
    thumbs: () => thumbs?.state() ?? null,
    /* The two the prompt button calls, and what a test drives the whole
       errand through. `driving()` already means "the stick is pushed" in
       this file, so the car's own state is asked for by a different name
       rather than by overloading that one. */
    board: () => boardCar(),
    /* Puts the car somewhere and points it somewhere, for the one test
       that needs to arrive at the edge of the world down a clear line —
       which, once the town filled its last open plot, no road end faced any
       more. Refused anywhere the car could not legitimately be. */
    putCarAt: (x, z, heading) => {
      if (carBlocked(x, z)) return false;
      carAt.x = x;
      carAt.z = z;
      carHeading = heading;
      carSpeed = 0;
      placeCar();
      return true;
    },
    /* Khoni. Where she is; the journey without the drive; the town as it was
       built; its streets, to steer by; and what the corner map is showing. */
    place: () => (town ? town.id : 'country'),
    /* As if she had just driven in at the edge of town, wherever she was; or
       out of it, into the country. */
    travel: (to) => {
      if (to !== 'khoni') return goToFarm();
      if (town) goToFarm();
      return goToKhoni();
    },
    /* Out in the country where the farm used to be, which is where most of
       what is asked about the country is asked from: the car where the road
       begins, with her in it if she was, or by where the beds were if not,
       and the camera looking north. */
    toOldFarm: () => {
      if (town) goToFarm();
      carAt.x = 4.2;
      carAt.z = 8.4;
      carHeading = 0;
      carSpeed = 0;
      placeCar();
      if (inCar) return;
      Object.assign(at, { x: -1.45, z: 3.05 });
      facing = 0;
      controls.target.set(VIEW_CX, CAM_LOOK_Y, 0);
      camera.position.set(VIEW_CX, CAM_HEIGHT, CAM_BACK);
      controls.update();
    },
    /* The yard's own ground plan, which plotAt, animalAt, garage and longHouse
       are on: where she is in it, putting her in it, and where a point of it is
       in the town. */
    yardAt: () => me(),
    putInYard: (x, z) => {
      if (!town) goToKhoni();
      inCar = false;
      [at.x, at.z] = yardToTown(x, z);
      dropWork();
      stance = 'idle';
      return me();
    },
    yardPoint: (x, z) => yardToTown(x, z),
    /** Home, from the bus station, without the walk (skipTheWay in script.js). */
    goHome,
    /* What the arrival has put out there: the bag, the gates, and who is at them. */
    arrival: () => ({
      bag: !!bag?.visible, at: bag ? bag.position.toArray() : null, mark: storyMark(), shut: shutOut(),
      way: town && talk.theWay(at, town.nino7.wicket),
      bus: town?.traffic.boarding(at.x, at.z, 14) ? 'here' : null, waiting: town?.people.waitingAt() ?? null,
    }),
    /** The stick, held whichever way that is on the yard's own ground plan. */
    driveInYard: (x, z) => {
      const turn = LOT.yaw - cameraYaw();
      setDrive(x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn));
    },
    yardWalls: () => YARD_WALLS.map((w) => ({ ...w })),
    atHome: () => atHome(inCar ? carAt : at),
    khoni: () => khoniBuilt().report(),
    khoniStreets: () => {
      const { nodes, edges, exits, bounds, core, west, greens } = khoniBuilt().streets;
      return {
        bounds, core, west, exits, greens,
        nodes: Object.values(nodes).map(({ id, x, z, edges: e }) => ({ id, x, z, edges: e.map((k) => k.id) })),
        edges: edges.map(({ id, a, b, cls, name, half, pave, length, guess, beyond, west, yard, samples }) => ({
          id, a, b, cls, name, half, pave, length, guess, beyond, west, yard, pts: samples.map((q) => [q.x, q.z]),
        })),
      };
    },
    /** How far out of town a place is: nought, in it. */
    khoniPast: (x, z) => khoniBuilt().streets.past(x, z),
    khoniGate: () => ({ ...khoniBuilt().gate }),
    /* The people of Khoni: each of them, what a picture of them costs, and a
       way to have them get on with it for a while without watching. */
    khoniPeople: () => ({ ...khoniBuilt().people.report(), who: khoniBuilt().people.state() }),
    table: () => khoniBuilt().nino7.table(),
    /** How much better than a car pulls that nobody has had the bonnet of up. */
    carPulls: () => tuned(),
    khoniPeopleRun: (seconds, dt = 0.05) => {
      for (let t = 0; t < seconds; t += dt) townLife(dt);
      return khoniBuilt().people.state();
    },
    khoniFolkOut: (out, beasts = true) => { for (const top of [...khoniBuilt().people.meshes, ...(beasts ? khoniBuilt().strays.meshes : [])]) top.traverse((m) => m.layers.set(out ? 9 : 0)); },
    /* And of Farm City, the same. */
    citizens: async () => { if (!(await outAndAbout)) return null; return { ...citizens.people.report(), walks: citizens.walks.report(), who: citizens.people.state(), lost: citizens.walks.lost.map((l) => ({ ...l, edge: undefined })) }; },
    citizensOut: async (out) => { if (await outAndAbout) for (const top of citizens.people.meshes) top.traverse((m) => m.layers.set(out ? 9 : 0)); },
    citizensNow: () => citizens && { ...citizens.people.report(), who: citizens.people.state() },
    citizensRun: (seconds, dt = 0.05) => { for (let t = 0; t < seconds; t += dt) citizens.people.update(dt, lifeNow()); return citizens.people.state(); },
    citizensAnew: () => citizens.people.arrive(),
    /** Which place it is that the bodies are in. */
    bodiesAre: () => (everybody?.group.parent === scene ? 'country' : everybody?.group.parent === khoni?.scene ? 'khoni' : null),
    citizenSpots: () => citizens.people.spots.map(({ id, kind, x, z, yaw, by, coming }) => ({ id, kind, x, z, yaw, by: by?.id ?? null, coming: !!coming })),
    khoniTraffic: () => ({ ...khoniBuilt().traffic.report(), crossing: khoniBuilt().traffic.crossing(), cars: khoniBuilt().traffic.state(), parkedAt: khoniBuilt().traffic.parked, stops: khoniBuilt().traffic.stops.map(({ x, z }) => ({ x, z })), platform: (({ x, z }) => ({ x, z }))(khoniBuilt().traffic.platform) }),
    khoniBus: (by) => { const c = khoniBuilt().traffic.sendBus(by); return c?.id ?? null; },
    khoniLanes: () => khoniBuilt().traffic.ways(),
    khoniMeetings: (most) => khoniBuilt().traffic.meetings(most),
    khoniRound: (street) => khoniBuilt().traffic.sendRound(street),
    khoniTrafficOut: (out) => khoniBuilt().traffic.clear(out),
    khoniRoom: (x, z) => khoniBuilt().traffic.room(x, z),
    /** Other cows and other dogs, somewhere else. */
    khoniStraysAnew: () => khoniBuilt().strays.arrive(),
    khoniCow: (x, z, seconds) => khoniBuilt().strays.stand(x, z, seconds),
    khoniStrays: () => khoniBuilt().strays.state(),
    khoniDogBefore: (car, under, seconds, across) => khoniBuilt().strays.before(car, under, seconds, across),
    /* What the action button does in Khoni, and how things stand there: what
       is being said, what she has been asked, and whether she is sitting. */
    townAct,
    answer,
    khoniLife: () => {
      const t = around() ? nearestTarget() : null;
      return {
        target: t && { type: t.type, what: t.what ?? null, label: t.label ?? null, person: t.p?.id ?? null, spot: t.spot?.id ?? null },
        offer: offer && { ...offer.errand }, seated: !!seat && !seat.leaving && seat.share > 0.99, spot: seat?.spot.id ?? null,
        parcel: parcelShown(), waiting: town?.people.waiting()?.id ?? null, waitingAt: town?.people.waitingAt() ?? null,
        clip: clipPlaying, ...speech?.state(),
      };
    },
    khoniPlaces: () => { khoniBuilt(); return talk.places.map((p) => ({ ...p })); },
    khoniDeaf: (so) => { khoniBuilt().people.ignoreCars(so); citizens?.people.ignoreCars(so); },
    khoniSendTo: (id) => khoniBuilt().people.sendTo(id),
    khoniSpots: () => khoniBuilt().people.spots.map(({ id, kind, x, z, yaw, stand, high, by, coming, node }) => ({ id, kind, x, z, yaw, stand, high: high ?? null, by: by?.id ?? null, coming: !!coming, from: node && { x: node.x, z: node.z } })),
    /* The web of ways to walk: its points, and which of them join. */
    khoniWalks: () => {
      const { nodes, gates, doors, lost, report } = khoniBuilt().walks;
      return {
        ...report(), lostAt: lost,
        nodes: nodes.map((n) => [n.x, n.z, n.on ? 1 : 0]),
        joins: nodes.flatMap((n) => n.links.filter((l) => l.to.i > n.i).map((l) => [n.i, l.to.i, l.road ? 1 : 0])),
        gates: gates.map((g) => ({ id: g.id, gate: g.gate.i, door: g.door.i })),
        doors: doors.map((d) => ({ id: d.id, node: d.node.i })),
      };
    },
    /** For a test, or a picture: the weather is to be this. */
    weather: (is) => { told = is; return { ...sky2, ...rains?.state() }; },
    lampState: () => daylight?.lamps.state() ?? null,
    cloudRow: (at) => Array.from(daylight.clouds.row(at)),
    /** What stands that many degrees to the right of north. */
    hillsSeen: (deg) => { const a = deg * THREE.MathUtils.DEG2RAD; const d = KHONI_NORTH.clone().multiplyScalar(Math.cos(a)).addScaledVector(KHONI_EAST, Math.sin(a)); return khoniBuilt().mountains.seen(renderer, d.x, d.z); },
    roofAt: (x, z) => rains?.roof(renderer, x, z) ?? null,
    cloudState: () => daylight?.clouds.state() ?? null,
    khoniHomes: () => JSON.parse(JSON.stringify(khoniBuilt().homes)),
    /* Number 7: where it is, how its gates stand, and a point of its own
       ground plan on the town's. */
    nino7: () => { const n = khoniBuilt().nino7; return JSON.parse(JSON.stringify({ lot: n.lot, house: n.house, gate: n.gate, wicket: n.wicket, door: n.door, doorsteps: n.doorsteps, gates: n.gates(), bought: n.bought(), called: n.called() })); },
    /** How whoever plays is done up: the real figure, and the wooden one that does for it. */
    herLooks: () => ({ figure: figure && { cut: figure.as.wear, hair: figure.as.inks[1], beard: figure.as.beard ?? 0, boots: figure.as.boots }, doll: (() => { const out = {}; body?.object.traverse(({ material: m }) => { if (m?.name?.startsWith('farmer-')) out[m.name] = m.color.getHexString(); }); return out; })() }),
    nino7Hive: () => town?.nino7.hive() ?? null,
    nino7Coat: () => town?.nino7.coat() ?? null,
    nino7At: (x, z) => khoniBuilt().nino7.world(x, z),
    inNino7: (x, z) => khoniBuilt().nino7.inside(x, z),
    khoniCentre: () => {
      const { places, shops, seats, lamps, stalls, counters, park, stop, station: { board, ...station } } = khoniBuilt().centre;
      return JSON.parse(JSON.stringify({ places, shops, seats, lamps, stalls, counters, park, stop, station: { ...station, board: board.shows() } }));
    },
    /* What stands at a point, if anything does, for something `r` across. */
    khoniHit: (x, z, r = BODY_RADIUS) => khoniBuilt().solids.hit(x, z, r) || null,
    /* How much of the way from her to the camera can be seen along, 0 to 1,
       and how far out the camera is on its arm. */
    khoniView: () => ({
      from: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      to: { x: controls.target.x, z: controls.target.z },
      clear: town.view(controls.target, camera.position),
      share: arm.share,
      full: arm.out ? arm.offset.length() : camera.position.distanceTo(controls.target),
      distance: camera.position.distanceTo(controls.target),
    }),
    /* Puts the street lamps out, or lets them follow the hour again. */
    khoniLampsOut: (out) => { khoniBuilt().lampsOut(out); },
    /* Where the camera is held from, and how (shoulder.js). */
    /** How much of the way from `a` to `b` there is nothing in the way of. */
    khoniClear: (a, b) => town?.view(a, b),
    /** Whether a post is between the two, or beside that and near the lens. */
    khoniPost: (a, b, wide) => town?.post(a, b, wide),
    /** Where it would come to rest behind her there; and the town itself, for
        a test to see for itself what is between the two. */
    khoniEye: (x, z, yaw, going) => { const { eye, look, share, turn } = eyeFor(x, z, yaw, going); return { eye: eye.toArray(), look: look.toArray(), share, turn }; },
    khoniScene: () => khoniBuilt().scene,
    /** What a raid looks like, if there is anybody there to see it; and how it is going. */
    raid: showRaid,
    storm: showStorm,
    stormState: () => gale?.state() ?? null,
    raidState: () => raiders?.state() ?? null,
    mayBeRaided: () => !!raiders,
    /** What is being heard, and what is under a place. */
    heard: () => (hearing.sounds ? { ...hearing.sounds.state(), on: hearing.sounds.on() } : null),
    ears: () => hearing.is,
    groundUnder: (x, z) => underfoot(x, z),
    /** And so many seconds of it further on, without drawing them. */
    /** At the wheel for so many seconds, without waiting for them: `hand(t)` before each thirtieth of one. */
    driveAhead: (s, hand) => { for (let t = 0; t < s - 1e-6 && inCar; t += 1 / 30) { if (hand?.(t) === false) return t; advanceCar(1 / 30); if (town) townLife(1 / 30); } return s; },
    handDrive, pedals: () => pedals?.state() ?? null,
    wheelsOff: () => { // how many of the four are off the road, whichever that is
      const [s, c] = [Math.sin(carHeading), Math.cos(carHeading)]; let n = 0;
      for (const u of [-0.7, 0.7]) for (const v of [-0.85, 0.85]) { const [x, z] = [carAt.x + c * u + s * v, carAt.z - s * u + c * v]; if (!(town ? town.onRoad(x, z, 0) : nearestOnAnyRoad(x, z).distance <= ROAD_WIDTH / 2)) n += 1; }
      return n;
    },
    galeAhead: (s) => { for (let t = 0; t < s - 1e-6; t += 0.05) gale.step(0.05, inCar ? carAt : at); return gale.state(); },
    raidAhead: (s) => { for (let t = 0; t < s - 1e-6; t += 0.05) { syncRaid(0.05); if (pens) syncPens(bridge.getState(), bridge.daySkyState().heaven.sun.alt, 0.05); } return raiders.state(); },
    /** Holds the view from the door still, so far along its way, or lets it go. */
    doorAt: (t) => { door.held = t; return { is: door.is, coming: door.since > 0 }; },
    /** Put down behind her there, as if she had walked up to where she is. */
    khoniStandBehind: (x, z, yaw) => {
      hands.on = true;
      const { away, up } = atHome({ x, z }) ? AT_HOME : SHOULDER;
      controls.target.set(x, 1.46, z);
      camera.position.set(x - Math.sin(yaw) * Math.cos(up) * away, 1.46 + Math.sin(up) * away, z - Math.cos(yaw) * Math.cos(up) * away);
      arm.out = false; arm.share = 1; arm.duck = 0;
    },
    handheld: () => ({ ...reach3(), near: hands.near, on: hands.on, want: hands.want && { ...hands.want }, fov: camera.fov, focus: inFocus() }),
    khoniLook: () => khoniBuilt().lookState(),
    khoniCloseUp: () => { const { wares, panes } = khoniBuilt().closeUp(); return { wares, panes }; },
    khoniOnRoad: (x, z, margin) => khoniBuilt().onRoad(x, z, margin),
    khoniPlaceName: (x, z) => khoniBuilt().placeName(x, z),
    townMap: () => townMap?.state() ?? null,
    onTownMap: (x, z) => townMap?.onIt(x, z) ?? null,
    /* A picture of Khoni from anywhere, as a data URL, by this frame's
       light: how the town is looked over, and how a test looks at a part of
       it she is nowhere near. */
    khoniPicture: (position, target, fov = camera.fov, thin = undefined) => {
      if (!town) return null;
      const cam = camera.clone();
      cam.fov = fov;
      cam.updateProjectionMatrix();
      cam.position.set(...position);
      cam.lookAt(...target);
      cam.updateMatrixWorld();
      const from = camera.position.clone();
      town.look(cam.position, thin, cam);
      townLook(cam);
      sky.position.copy(cam.position);
      if (picture) {
        renderer.shadowMap.needsUpdate = true;
        const putBack = aimDaylight(cam);
        picture.render(town.scene, cam);
        putBack();
      } else renderer.render(town.scene, cam);
      const url = canvas.toDataURL('image/png');
      sky.position.copy(from);
      town.look(from);
      townLook(camera);
      return url;
    },
    /* And the same of the country, where the ground is not flat: `position` and
       `target` have their heights from the ground under each. */
    /** What there is at a place in the country, from the top down: what it is
        called, and how high it is drawn. The grass itself is not in it. And,
        if it is asked for, what has been built there instead. */
    countryGround: (() => {
      let lie = null;
      let stands = null;
      const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
      return (x, z, above = false) => {
        stands ??= built.blocks.meshes.filter((m) => m.userData.layer !== 'ground');
        lie ??= [...scene.children.filter((m) => m.name === 'terrain' || m.name === 'fields'), ...built.blocks.meshes.filter((m) => m.userData.layer === 'ground')];
        ray.ray.origin.set(x, 20, z);
        return (above ? stands : lie).flatMap((m) => {
          m.updateMatrixWorld();
          const [was, some] = [m.visible, m.geometry.drawRange.count];
          m.visible = true; m.geometry.setDrawRange(0, Infinity);
          const hits = ray.intersectObject(m, false).map((h) => ({ what: m.name === 'terrain' || m.name === 'fields' ? m.name : built.blocks.made(m, h.faceIndex), y: h.point.y, up: h.face.normal.y }));
          m.visible = was; m.geometry.setDrawRange(0, some);
          return hits;
        }).sort((a, b) => b.y - a.y);
      };
    })(),
    lawnState: () => lawn?.state() ?? null,
    lawnAt: (x, z) => lawn?.at(x, z) ?? null,
    /** The hills on the horizon: whose scene they are in, and how far round they have been turned. */
    horizonNow: () => { const b = khoni?.beyond; return b && { in: b.mesh.parent === scene ? 'country' : b.mesh.parent === khoni.scene ? 'khoni' : null, turn: b.turned(), north: [KHONI_NORTH.x, KHONI_NORTH.z] }; },
    countryPicture: (position, target, fov = camera.fov) => {
      if (town || inside) return null;
      const cam = camera.clone(); cam.fov = fov; cam.updateProjectionMatrix();
      cam.position.set(position[0], terrainGridHeight(position[0], position[2]) + position[1], position[2]);
      cam.lookAt(target[0], terrainGridHeight(target[0], target[2]) + target[1], target[2]); cam.updateMatrixWorld();
      const from = sky.position.clone(); sky.position.copy(cam.position); countryLook(cam);
      if (picture) { renderer.shadowMap.needsUpdate = true; const putBack = aimDaylight(cam); picture.render(scene, cam); putBack(); } else renderer.render(scene, cam);
      const url = canvas.toDataURL('image/png'); sky.position.copy(from); countryLook(camera); return url;
    },
    /* Puts her somewhere in Khoni on foot, if she could stand there. */
    putHerAt: (x, z, yaw = null) => {
      if (!town || inCar || (inside?.house ? inside.filed.hit(x, z, BODY_RADIUS) : inside || town.solids.hit(x, z, BODY_RADIUS, CLIMBS))) return false;
      if (seat) { town.people.rise(); seat = null; }
      privy.stop();
      at.x = x;
      at.z = z;
      if (yaw !== null) facing = yaw;
      turnTo = null;
      return true;
    },
    /* The streets, as built, and the town's lights as they are this frame. */
    streetscape: () => streetBuilt.then(() => streetscape && JSON.parse(JSON.stringify(streetscape.report))),
    townLights: () => (streetscape ? {
      ...streetscape.state(),
      shops: streetMaterial?.emissiveIntensity ?? null,
      civic: civicBuilt?.materials.atlas.emissiveIntensity ?? null,
    } : null),
    /* The same, asked of a given hour and second rather than this frame's:
       the beacons blink once a second, and a test that wanted to see both
       halves of a blink would otherwise be timing frames on a rasteriser
       that draws four a second. The next frame puts the real hour back. */
    townLightsAt: (night, t) => {
      if (!streetscape) return null;
      streetscape.update(night, t);
      return streetscape.state();
    },
    /* What a frame costs from a given place, looking at a given point:
       rendered once from a camera put there, with the town's detail decided
       for that camera, then everything put back. How a test holds the town
       to the same draw budget as the farm without driving to it. */
    drawCostFrom: (position, target, thin = undefined) => {
      const cam = camera.clone();
      cam.position.set(...position);
      cam.lookAt(...target);
      cam.updateMatrixWorld();
      /* renderer.info is reset once a frame, not per render (see where
         autoReset is turned off), so this render is measured from a reset
         of its own and the frame's figures are put back after it. */
      const frame = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      if (town) { town.look(cam.position, thin, cam); townLook(cam); } else countryLook(cam, thin);
      renderer.info.reset();
      renderer.render(town ? town.scene : scene, cam);
      const cost = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      if (town) { town.look(camera.position, undefined, camera); townLook(camera); } else countryLook(camera);
      renderer.info.render.calls = frame.calls;
      renderer.info.render.triangles = frame.triangles;
      return cost;
    },
    /* And how much of that is crops: the same picture with them and without,
       taken before anybody in the street has time to move. The first is thrown
       away, since whatever was waiting to be brought up to date goes in it. */
    cropCostFrom: (position, target) => {
      const cost = () => window.Farm3DScene.drawCostFrom(position, target).triangles;
      cost();
      const all = cost();
      const shown = Object.values(cropMeshes).flat().filter((m) => m.visible);
      for (const m of shown) m.visible = false;
      const rest = cost();
      for (const m of shown) m.visible = true;
      return all - rest;
    },
    // Which of the town's small things are being drawn this frame.
    townDetail: () => TOWN_DETAIL.map((d) => ({ name: d.object.name, visible: d.object.visible })),
    alight: () => leaveCar(),
    store: (act) => storeAct(act),
    privy: () => privyAct(),
    privyState: () => ({ ...privy.state(), done: privy.done, seen: farmer.visible }),
    handsFree: () => handsFree(),
    // Where one of the livestock might take it into its head to go next.
    wander: (kind) => somewhere(kind),
    /** What she can be seen to have in her arms. */
    armful: () => ({ drawn: armful.visible && armful.children.length > 0, crates: armful.children.map((c) => c.name.slice(5)) }),
    /* The shops she can go into: their doors as seen from the pavement,
       going in and coming out, and the room she is in. */
    shopDoors: () => Object.keys(town ? KHONI_NAMES : ENTERABLE).map((id) => ({ id, ...doorOf(id) })),
    /* And everybody else's, and which of them are still standing as they were left. */
    homeDoors: () => [...otherHomes()].map(([id, room]) => ({ id, ...doorOf(id), room })),
    roomsStanding: () => [...interiors.keys()],
    /** Khoni's rooms have come. */
    roomsReady: () => roomsReady().then((m) => !!m),
    officesReady: () => officesReady().then((m) => !!m),
    enter: (id) => (id in NO7.doors ? enterHouse(id) : enterShop(id)),
    leave: (id) => (inside?.house ? leaveHouse(id) : onRoof ? comeDownAgain() : leaveShop()),
    goAloft,
    aloft: () => onRoof && { high: raised(), ...onRoof },
    /** Into her bed and out of it, if it is there that she is going to sleep. */
    abed: (on) => {
      const far = (b) => Math.hypot(b.x - at.x, b.z - at.z);
      lying.in = on && inside?.house ? inside.beds.filter((b) => far(b) < 1.6).sort((a, b) => far(a) - far(b))[0] ?? null : null; lying.on = !!lying.in;
      return lying.on;
    },
    interior: () => (inside ? { ...inside.report, at: { ...at }, stage: inside.show?.heads } : null),
    /* The shop windows that show their rooms: what each has photographed,
       and whether its glass is being drawn this frame. */
    shopWindows: () => [...shopWindows.values()].map(({ win, holder, shaders }) => ({
      ...win.report(), shown: win.mesh.visible && holder.visible, roomBuilt: interiors.has(win.id), shaders,
    })),
    /* Where they are photographed: whether its buffers are held, and what
       they hold; and the size a photograph taken now would be. */
    windowDarkroom: () => (darkroom ? { ...darkroom.report(), photoSize: photoSize() } : null),
    /* The renders themselves, for a test to count pixels in, in the page:
       { mask, glass, truth, width, height }, bottom row first. */
    windowRender: (id, view = {}) => windowViews(id, view),
    /* The glass over every photographed window shown or left out, or over
       the one shop named, for a test to weigh what it costs against the
       same street without it. */
    shopWindowGlass: (on, id = null) => {
      for (const { win } of shopWindows.values()) {
        if (id === null || win.id === id) win.mesh.visible = !!on && win.ready();
      }
    },
    /* How far what a window shows is from the room it shows, seen from one
       camera (see windowViews), on the pixels of glass that camera can
       see, in the 0-255 of the picture: the mean difference, the 90th
       percentile, and how many pixels that was over. */
    windowAgreement: (id, view = {}) => {
      const v = windowViews(id, view);
      if (!v) return null;
      const { mask, glass, truth } = v;
      const diffs = [];
      for (let i = 0; i < mask.length; i += 4) {
        if (mask[i] !== 255 || mask[i + 1] !== 0 || mask[i + 2] !== 255) continue;
        diffs.push((Math.abs(glass[i] - truth[i]) + Math.abs(glass[i + 1] - truth[i + 1]) + Math.abs(glass[i + 2] - truth[i + 2])) / 3);
      }
      diffs.sort((a, b) => a - b);
      const mean = diffs.reduce((a, b) => a + b, 0) / Math.max(1, diffs.length);
      return { pixels: diffs.length, mean, p90: diffs[Math.floor(diffs.length * 0.9)] ?? null };
    },
    /* The same three renders as pictures, for a person to look at: the
       window as drawn and the room it should be showing, side by side, the
       glass outlined in magenta in a third. PNG data URLs. */
    windowPictures: (id, view = {}) => {
      const v = windowViews(id, view);
      if (!v) return null;
      const picture = (buf) => {
        const c = document.createElement('canvas');
        c.width = v.width;
        c.height = v.height;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(v.width, v.height);
        // Read bottom row first, as GL keeps them.
        for (let y = 0; y < v.height; y += 1) {
          img.data.set(buf.subarray((v.height - 1 - y) * v.width * 4, (v.height - y) * v.width * 4), y * v.width * 4);
        }
        ctx.putImageData(img, 0, 0);
        return c.toDataURL('image/png');
      };
      // And the street with the room's own pixels where the glass is seen:
      // what the window ought to look like, in its place.
      const inPlace = v.glass.slice();
      for (let i = 0; i < inPlace.length; i += 4) {
        if (v.mask[i] === 255 && v.mask[i + 1] === 0 && v.mask[i + 2] === 255) inPlace.set(v.truth.subarray(i, i + 4), i);
      }
      return { glass: picture(v.glass), truth: picture(v.truth), mask: picture(v.mask), inPlace: picture(inPlace) };
    },
    interiorReport: (id) => (ENTERABLE[id] || KHONI_NAMES[id] || id.startsWith('h-') ? (interiorOf(id)?.report ?? null) : null),
    interiorLights: () => inside?.state() ?? null,
    /** Where the street has her: in a shop, a step inside its door. */
    whereabouts,
    /* Who is in the shop she is in: where the one behind the counter is, and how many sit there. */
    whoIsIn: () => (inside && !inside.house ? { keeper: inside.keeper, guests: inside.guests(), real: !!folkStock } : null),
    /* Where the room's corners and she herself land in the picture, in
       normalised device coordinates — -1 to 1 across and up. */
    interiorFraming: () => {
      if (!inside) return null;
      frameInterior();
      camera.updateMatrixWorld();
      const { box } = inside.view;
      const pts = [];
      for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
          for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
        }
      }
      const ndc = (p) => { const q = p.clone().project(camera); return { x: q.x, y: q.y }; };
      return {
        corners: pts.map(ndc),
        farmer: ndc(new THREE.Vector3(at.x, 1.0, at.z)),
        aspect: camera.aspect,
      };
    },
    /* Puts her down somewhere, as a test's starting point. Not a feature:
       nothing in the game moves her but her own legs and the car. */
    putFarmerAt: (x, z, yaw = facing) => {
      at.x = x;
      at.z = z;
      facing = yaw;
      dropWork();
      stance = 'idle';
      return { ...at };
    },
    atWheel: () => inCar,
    atMarket: () => shopOpen,
    /* The city's counterpart, and the pair being separate is the claim
       worth testing: standing in one square must not open the other's
       shop. */
    atCity: () => cityOpen,
    city: () => ({ x: CITY.x, z: CITY.z, radius: CITY_RADIUS }),
    /* Where the tools are sold: the strip along the front of Hardware &
       Feed's counter, inside the shop, as a world rectangle. */
    toolShop: () => ({ shop: 'hardware', ...(interiorOf('hardware')?.report.counterZone ?? {}) }),
    interiorStock: () => inside?.stockShown() ?? null,
    /* The City Hall, the Police Station and the square, as built — and the
       clock, as it stands this frame: the hour it shows and the angle of
       each hand. */
    civic: () => streetBuilt.then(() => civicBuilt && JSON.parse(JSON.stringify(civicBuilt.report))),
    civicClock: () => (civicBuilt ? civicBuilt.clock() : null),
    /* The shopfronts, as built: every name over a door, which way each one
       faces, how big its lettering came out, and its tables. Waits on the
       street being built, like signs() does. */
    highStreet: () => streetBuilt.then(() => streetReport && JSON.parse(JSON.stringify({
      ...streetReport,
      blocks: HIGH_STREET_BLOCKS.map(({ key, x, z, ry, faceZ }) => ({ key, x, z, ry, faceZ })),
    }))),
    /* Farm City's levelled ground, which is where the town is now — the
       circle above is still the square, and still where the tool shop is. */
    town: () => ({ ...TOWN_LEVEL }),
    /* What the tractor is actually doing to her, in the units the walk
       uses. A card that says 15% faster and a farmer who walks at the same
       speed is the failure this catches. */
    walkSpeed: () => walkSpeed(),
    /** How fast she is going just now, and what her feet are doing. */
    onFoot: () => ({ speed: onFoot.speed(), lean: onFoot.lean(), push: onFoot.push(), arms: onFoot.arms(), looks: figure?.b.p[9] ?? 0, down: stoop.x, does: doing, upright: farmer.rotation.x === 0 && farmer.rotation.z === 0, feet: figure?.b.feet?.state() ?? null }),
    /* How fast the walk cycle is being played. Paired with walkSpeed so a
       test can hold the two against each other: the tractor makes her
       quicker, and the question that matters is whether her legs keep up
       without turning into a windmill. */
    walkClipRate: () => {
      const action = body?.actions?.[FARMER_CLIP.walking];
      return action ? action.timeScale : null;
    },
    worldEdge: () => WORLD_EDGE,
    parkedRadius: () => PARKED_RADIUS,
    /* Which way the shot is facing. The walk is read through this — the stick
       is rotated into the camera's frame — so a test that wants to prove
       "forward means away from the camera" needs to be able to ask where the
       camera is pointing, and asking it here is asking the same function the
       walk asks. */
    cameraYaw: () => cameraYaw(),
    /* The moving parts of the car, which are what separate driving a vehicle
       from sliding a vehicle-shaped object across the ground. A test can
       watch the wheels turn with the speed, the front pair follow the stick,
       the shell lean on its springs, and the lamps answer the brake and the
       hour. */
    carParts: () => {
      if (!carParts?.body) return null;
      return {
        spin: carParts.fl ? carParts.fl.rotation.x : null,
        steer: carParts.fl ? carParts.fl.rotation.y : null,
        rearSteer: carParts.bl ? carParts.bl.rotation.y : null,
        roll: carParts.body.rotation.z,
        pitch: carParts.body.rotation.x,
        brakeLamp: carLamps ? carLamps.rearMat.emissiveIntensity : null,
        headLamp: carLamps ? carLamps.frontMat.emissiveIntensity : null,
      };
    },
    /* Which way she is pointing. Where she *ends up* cannot tell a turn from
       a snap — both finish facing the same way — so the test needs to be able
       to read the heading mid-turn, frame by frame. */
    facing: () => facing,
    /* Paired with `facing`: how much time the step that produced it was
       given. A turn is a claim about radians per second, and both halves of
       that have to come from the same frame for the claim to be checkable. */
    frameDt: () => frameDt,
    turnRate: () => TURN_RATE,
    /* Where the shot is, so a test can ask whether the chase camera is
       keeping up with the car rather than trailing it into the distance —
       which is a question about the camera and cannot be asked of anything
       else the scene reports. */
    cameraAt: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),
    /* The garage, as the numbers a test can hold it to. A screenshot is the
       only thing that can say it looks like one; these say it is a place
       — a door in a known spot, a room with walls round it, and a roof that
       gets out of the way when she is under it. */
    garage: () => ({
      door: { ...GARAGE_DOOR },
      inside: { ...GARAGE_IN },
      walls: YARD_WALLS.filter((b) => b.id === 'garage').length,
      indoors: insideGarage(me().x, me().z),
      roofVisible: garage.roof.visible,
      open: garageDoors.open,
      car: (() => { const p = townToYard(carAt.x, carAt.z); return insideGarage(p.x, p.z); })(),
      /* How many of the shell's walls are currently drawn. Outdoors this is
         all of them; indoors the ones between the camera and the room are
         not, which is the whole trick and the thing most likely to break
         quietly. */
      wallsDrawn: garage.shell.filter((piece) => piece.mesh.visible).length,
    }),
    /* How many containers are standing in the stock bay. Not what is in the
       save — the save is script.js's business — but how much of it has been
       put on the floor, which is the only claim this side makes. */
    inStore: () => bays.reduce((n, { mesh }) => n + mesh.count, 0),
    stockReady: () => Promise.resolve(true),
    /** How much light from a lamp falls there, in the town. */
    lampAt: (x, z) => town.people.lampAt(x, z),
    /** How much of the crib is maize, and of the stacks is left, of what they hold. */
    keeping: () => ({ maize: cobs.visible ? cobs.scale.y : 0, hay: hay.scale.y, storesDrawn: storeroom.visible }),
    /** The floor each kind has, where the way in to it is, and the gates. */
    bays: () => Object.fromEntries(Object.entries(BAYS).map(([k, b]) => [k, { ...b }])),
    waysIn: () => Object.fromEntries(Object.entries(WAYS_IN).map(([k, p]) => [k, inYard(p)])),
    yardGates: () => gates.state(),
    /** A place on number 7's own plan, on the yard's. */
    planAt: (x, z) => inYard({ x, z }),
    /** The way she would go from one place at home to another, corner by corner. */
    wayThere: (from, to) => (khoniBuilt(), waysAbout().find(from, to, standsAbout())),
    beds: () => ({ dug: soilMesh.count, rough: turfMesh.count, boards: sideMesh.count, ends: endMesh.count, covered: filmMesh.visible, stepX: STEP_X, stepZ: STEP_Z, high: BED_HIGH, on: onBed(me().x, me().z), feet: farmer.position.y }),
    stacks: () => STACKS.map((k) => ({ ...k })),
    /* The long house, in the same shape as the garage above and for the same
       reason. */
    longHouse: () => ({
      inside: { ...LONG_IN },
      parts: [...longHouse.parts],
      walls: YARD_WALLS.filter((b) => b.id === 'longhouse').length,
      height: longHouse.height,
      indoors: insideLong(me().x, me().z),
      roofVisible: longHouse.roof.visible,
      wallsDrawn: longHouse.shell.filter((piece) => piece.mesh.visible).length,
    }),
    /* Whether it is bedded down in the world, as opposed to whether the save
       says the pasture was bought — the two being the same thing is the claim. */
    beddedDown: () => beddedDown === true,
    /* Where each kind's livestock is standing, so a test can ask the one
       question the whole feature turns on: is the herd you bought inside the
       building it is meant to be inside? Positions are live — roaming moves
       them — which is the point; a row that reads as indoors only on its
       first frame would not be worth much. */
    penAnimals: () => {
      const out = {};
      for (const kind of PEN_ROWS) {
        out[kind] = pens
          ? pens.pens[kind].map(({ b, mode, as }) => ({ x: b.x, z: b.z, yaw: b.yaw, lie: b.lie, sit: b.sit, nod: b.nod, mode, marks: as.marks, home: inBay(kind, b.x, b.z, 0.01) }))
          : animalPool[kind].filter((slot) => slot.object && slot.object.visible).map((slot) => ({ x: slot.x, z: slot.z, lie: slot.lie ?? 0, home: inBay(kind, slot.x, slot.z, 0.01) }));
      }
      return out;
    },
    car: () => ({ x: carAt.x, z: carAt.z, stands: carObject && [carObject.position.x, carObject.position.z], heading: carHeading, speed: carSpeed, coach: !!coach, kit: carKit(), cargo: bridge.load.car().length, roof: roofLoad.children.map((c) => c.name.slice(5)) }),
    /* The pond, as numbers. A test cannot look at a canvas and say whether
       that is water, but it can ask whether she is standing in it, and it can
       watch the shader's clock to know the ripples are actually running
       rather than frozen at t=0 — which is the difference between water and a
       painting of water. */
    pond: () => ({ x: POND.x, z: POND.z, rx: POND.rx, rz: POND.rz, surfaceY: WATER_Y }),
    /* The road and where it goes. `along` is 0 at the farm gate and 1 at the
       market square, which is the one number a test needs to say whether a
       drive actually got anywhere. */
    market: () => ({ x: MARKET.x, z: MARKET.z, radius: MARKET_RADIUS }),
    road: () => ({
      width: ROAD_WIDTH,
      length: roadCurve.getLength(),
      start: { x: roadSamples[0].x, z: roadSamples[0].z },
      end: { x: roadSamples[roadSamples.length - 1].x, z: roadSamples[roadSamples.length - 1].z },
    }),
    onRoad: (x, z) => nearestOnRoad(x, z),
    /* The whole network, as the polylines it is drawn from. A test can ask
       whether a lane starts on the road it branches from and finishes at the
       place it is named after, which is the pair of claims that make it a
       branch rather than a ribbon lying in a field. */
    roads: () => ROUTES.map((r) => ({
      id: r.id,
      length: r.curve.getLength(),
      start: { x: r.samples[0].x, z: r.samples[0].z },
      end: {
        x: r.samples[r.samples.length - 1].x,
        z: r.samples[r.samples.length - 1].z,
      },
      points: r.samples.filter((_, i) => i % 8 === 0).map((q) => [+q.x.toFixed(2), +q.z.toFixed(2)]),
    })),
    onAnyRoad: (x, z) => nearestOnAnyRoad(x, z),
    /* The per-route pair of the two above, so a test can follow any lane the
       way the market errand already follows its own: ask where you are along
       it, then ask where it goes next. Without these, driving the branches
       would mean steering at the destination in a straight line, which is
       not what the road is for and would prove nothing about whether the
       lane actually goes there. */
    onRoute: (id, x, z) => {
      const route = ROUTES.find((r) => r.id === id);
      return route ? nearestOnRoute(route, x, z) : null;
    },
    routePointAt: (id, along) => {
      const route = ROUTES.find((r) => r.id === id);
      if (!route) return null;
      const i = Math.max(0, Math.min(route.samples.length - 1,
        Math.round(along * ROAD_STEPS)));
      return { x: route.samples[i].x, z: route.samples[i].z };
    },
    dreamSites: () => JSON.parse(JSON.stringify(DREAM_SITES)),
    /* A point on the route and the way it is heading there, so anything that
       wants to follow the road — a test, a bot — can steer by it rather than
       by aiming at the destination and hoping the road happens to go that
       way. `along` is 0 at the farm gate, 1 at the market. */
    roadPointAt: (along) => {
      const i = Math.max(0, Math.min(roadSamples.length - 1,
        Math.round(along * ROAD_STEPS)));
      const s0 = roadSamples[i];
      return { x: s0.x, z: s0.z, heading: Math.atan2(-s0.nz, -s0.nx) };
    },
    inPond: (x, z) => inPondFootprint(x, z),
    waterPhase: () => waterUniforms.uTime.value,
    /* Where the nth animal of a kind is actually standing right now, not
       where the pen's grid would put it — the honest question for something
       that roams, in the same way farmerAt is the honest question for her.
       A test drives on this rather than waiting out a wander on a stopwatch. */
    animalAt: (kind, index) => animalSlot(kind, index),
    /** How much taller it is than it was made to be: 1, unless it is resting. */
    animalStretch: (kind, index) => { const o = animalPool[kind][index]?.object; return o ? o.scale.y / o.scale.x : null; },
    /* A way to wait for every crop growth stage to have arrived, same
       reason foliageReady exists — and the honest question of which one,
       if any, a plot is actually showing right now, read back off the mesh
       itself rather than re-derived from state. */
    cropModelsReady: () => Promise.resolve(true),
    cropStageAt: (plotIndex) => activeCropStage(plotIndex),
    /* Step 13. The season the ground and the orchard are actually painted
       for right now — bridge.currentSeason() directly, the live source,
       rather than lastSeason's change-gated cache, so a test asking early
       gets today's real answer instead of null. orchardReady lets a test
       wait for both fall companions to have finished their own network
       fetch before asking whether they're showing, the same shape
       cropModelsReady already gives crops. rainVisible and rainActive read
       the weather system the same honest way foliageCounts reads the
       scatter: off the thing itself, not a re-derivation of its formula. */
    season: () => bridge.currentSeason(),
    orchardReady: () => orchardTrees.length >= PROPS.filter((p) => ORCHARD_TREE_IDS.has(p.id)).length,
    orchardAutumn: () => orchardTrees.length > 0 && orchardTrees.every(({ fall }) => fall.visible),
    grass: () => ({
      near: meadows.reduce((n, m) => n + m.near.count, 0), far: meadows.reduce((n, m) => n + m.far.count, 0), all: meadows.reduce((n, m) => n + m.all, 0),
    }),
    grassShowing: () => grassMeshes.length > 0 && grassMeshes.every((m) => m.visible),
    rainVisible: () => rainMesh.visible,
    rainActive: () => rainActiveCount,
    // The same honest question the pond's water asks of its own shader
    // clock: is this actually falling, or a field of streaks frozen in
    // place. Index 0 is always among the first to fall once any are —
    // syncWeather's active count only ever grows from the front of the
    // seeded array.
    rainDropY: (i) => rainDrops[i]?.y ?? null,
    /* Step 14. What the last drawn frame actually asked the driver for.
       The frame budget above measures how long frames take, which is a
       property of the machine as much as of the scene; this is the part
       that is purely the scene's own doing and means the same thing on
       every machine, which is what makes it something a test can hold to a
       ceiling. `calls` is zero when the farm is not on screen, because a
       frame that is not drawn is not charged for — see frame(). */
    /* The farm's solid footprints, measured off the models that were
       actually placed — see SOLIDS. A test can ask whether a point is
       inside one without having to know which building it is, and can
       check the assumption the job queue rests on: that nothing solid
       stands within reach of a plot, a gate or an animal. `solidsReady`
       is the props having landed, since an empty SOLIDS would let every
       one of those questions answer "no" for the wrong reason. */
    solids: () => ({
      boxes: SOLIDS.boxes.map((b) => ({ ...b })),
      posts: SOLIDS.posts.map((p) => ({ ...p })),
    }),
    peopled: () => peopled,
    herded: () => herded,
    /** How many of the real animals are being drawn, in town and at home, and what of. */
    herds: () => ({ town: khoniBuilt().strays.herd?.count() ?? null, home: pens?.herd.count() ?? null, old: Object.values(animalPool).flat().filter((s) => s.object?.visible).length }),
    coached: () => coached,
    /** How many of the old figures are being drawn in town. */
    khoniDolls: () => khoniBuilt().people.meshes.filter((m) => m.name.startsWith('folk') && m.visible).reduce((n, m) => n + m.geometry.instanceCount, 0),
    /** Where her hands are, from the ground she is on, and the crate in them. */
    inHerHands: () => {
      if (!figure) return null;
      const [x, y, z, apart] = figure.hands();
      const crate = armful.children[0]?.position.clone().add(armful.position);
      return { hands: [x, y, z], apart, crate: crate?.toArray() ?? null, settled: Math.abs(figure.b.p[4] + 0.4) < 0.02 };
    },
    solidsReady: () => Promise.all([signed, allShown]).then(() => SOLIDS.boxes.length + SOLIDS.posts.length),
    heldBack: () => heldBack.length,
    /* The signs, as what they claim: every arm's label, where it is meant
       to lead and which way it actually points; every board and which way
       its lettering faces; and how big the lettering came out. A
       screenshot can say a sign looks right. These say it is right. */
    signs: () => signed.then(() => signReport && JSON.parse(JSON.stringify(signReport))),
    signPlaces: () => Object.fromEntries(Object.entries(SIGN_PLACES).map(([k, v]) => [k, { ...v }])),
    /* Every road at full resolution, for a test that wants to search the
       network rather than trust any one route's idea of where it goes. */
    roadNetwork: () => ROUTES.map((r) => ({ id: r.id, pts: r.samples.map((q) => [q.x, q.z]) })),
    /* Where every hand-placed prop was asked to stand. The farm just grew
       around these numbers and several of them moved; a test that walks the
       list can hold what no single assertion can — that nothing ended up in
       the pond, or outside the ground it is standing on. */
    props: () => [...PROPS, ...COUNTRY.houses, ...COUNTRY.stalls, ...COUNTRY.things].map(({ id, x, z }) => ({ id, x, z })),
    /* The walkable rectangle, so a test can say how big the farm is without
       driving her to each wall and timing it. */
    roam: () => ({ ...ROAM }),
    /* How tall the farmer is standing, measured off her own model rather
       than read back out of the table that set it — the ratio between this
       and a building is the whole point of the scale pass. Null until she
       has loaded. */
    /* What she is built out of, for the tests that care that she is a person
       rather than a block. `headFraction` is the number the whole rebuild
       turns on: a Lego minifigure is a third head, a chibi a third, and an
       adult about a sixth. */
    farmerBuild: () => {
      if (!body) return null;
      const size = new THREE.Vector3();
      const total = new THREE.Box3().setFromObject(body.object).getSize(size).y;
      const head = body.object.getObjectByName('head');
      const headY = head
        ? new THREE.Box3().setFromObject(head).getSize(new THREE.Vector3()).y
        : 0;
      const wanted = ['hips', 'chest', 'neck', 'head',
        'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
        'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
      return {
        height: total,
        headFraction: headY / total,
        joints: wanted.filter((n) => !!body.object.getObjectByName(n)),
        clips: Object.keys(body.actions).sort(),
      };
    },
    farmerHeight: () => (body
      ? new THREE.Box3().setFromObject(body.object).getSize(new THREE.Vector3()).y
      : null),
    /* The ground's own height at a point — the function the terrain mesh,
       the roads and the car all read, so a test can ask whether a place is
       level without having to trust a screenshot's eye for slope. */
    groundAt: (x, z) => terrainHeight(x, z),
    blocked: (x, z) => {
      if (town && !inside) return town.solids.hit(x, z, BODY_RADIUS - 0.01) !== null || insideCar(x, z);
      const out = { x: 0, z: 0 };
      keepOutOfSolids(x, z, out);
      return out.x !== x || out.z !== z;
    },
    /* And one step on foot, collisions and all; and where a plot is. */
    stepOnFoot: (fromX, fromZ, x, z) => {
      const out = { x: fromX, z: fromZ };
      moveWithCollision(fromX, fromZ, x, z, out, true);
      return out;
    },
    plotAt: (i) => tileWorldPos(i),
    /* The car's version of the same question. Not the same answer: her
       collision resolves a blocked step by sliding along the obstruction,
       the car's stops it dead, and the two use different radii. A test that
       asks whether a tree stops the car has to ask the car. */
    carBlockedAt: (x, z) => carBlocked(x, z),
    /* Where one step on foot from (fromX, fromZ) towards (x, z) is allowed
       to land, by the region rule alone — before any solid gets a say. The
       town's walk region is a rectangle laid along a street, and the way to
       know a player can walk the length of it is to ask the rule that holds
       her, not to time a stroll on a three-frame-a-second rasteriser. */
    walkClamp: (fromX, fromZ, x, z) => {
      const out = { x: 0, z: 0 };
      clampToWalkable(fromX, fromZ, x, z, out);
      return out;
    },
    /* How the scene is actually lit, which is the honest question to ask of
       a graphics pass. `shadows` says whether this machine earned a shadow
       map at all — false on every software rasteriser, which is what CI
       runs — and the rest is the shadow camera's own footprint, so a test
       can check it still covers the farm after somebody moves a fence. */
    lighting: () => ({
      shadows: shadowsAfforded && renderer.shadowMap.enabled,
      sunPeak: SUN_PEAK,
      hemiPeak: HEMI_PEAK,
      shadowExtent: shadowsAfforded ? sun.shadow.camera.right : 0,
      shadowMapSize: shadowsAfforded ? sun.shadow.mapSize.x : 0,
      // The sky does its own tone mapping — see the sky section for the bug
      // that made that necessary.
      skySelfToneMapped: sky.material.toneMapped === false,
    }),
    /* Where a plot actually sits in the world. The same question
       `animalAt` answers for a cow, and it exists for the same reason: a
       test that has to walk her onto a particular tile needs to know where
       that tile is, and guessing it from GRID and TILE in the test file
       would be a second copy of the layout to get wrong. */
    plotAt: (index) => tileWorldPos(index),
    /* The wind, read off the uniforms every windified material shares
       rather than re-derived from the formula. A test can watch the phase
       advance and watch the strength answer a hurricane. */
    wind: () => ({
      phase: windUniforms.farmWindTime.value,
      strength: windUniforms.farmWindStrength.value,
    }),
    /* The sky dome's clouds, read off the uniforms the shader actually
       samples rather than re-derived from the formula — the same bargain
       wind() strikes. `time` is the one worth a test on its own: it is a
       function of the save now, not of how long the page has been open, and
       that is what makes a screenshot of the sky comparable to another one.
       `light` is how much sun is on them, which must reach 0 at midnight; a
       lit cloud over an unlit farm was the first version's actual bug. */
    sky: () => ({
      octaves: CLOUD_OCTAVES,
      time: skyUniforms.farmCloudTime.value,
      cover: skyUniforms.farmCloudCover.value,
      light: skyUniforms.farmCloudLight.value,
      // Straight at the sun and the moon, and at what is lighting the ground.
      sun: skySunDir.toArray(),
      moon: skyMoonDir.toArray(),
      lamp: sun.position.clone().sub(sun.target.position).normalize().toArray(),
      strength: sun.intensity / SUN_PEAK,
      moonlight,
      blueHour: skyUniforms.farmBlueHour.value,
      stars: heavens.stars.visible ? heavens.stars.material.uniforms.uFaintest.value : null,
      moonShown: heavens.moon.visible,
    }),
    starAt: (ra, dec) => heavens.toStar(ra, dec).toArray(),
    /* The pond's vertical profile, which is what the shoreline is built on.
       A test can check that the water actually shallows out — that there is
       a spread of depths across the surface and not one flat slab with a
       cliff at the rim, which is the shape that made it read as a disc of
       paint — without knowing anything about the shader that draws it. */
    pondProfile: () => {
      const depth = water.geometry.getAttribute('depth');
      const deep = [];
      for (let i = 0; i < depth.count; i += 1) deep.push(depth.getX(i));
      return {
        deepest: WATER_Y - FLOOR_Y,
        rings: POND_RINGS,
        // What fraction of the surface's vertices stand in water less than a
        // third of full depth: the shallow end, which is what the colour
        // ramp and the opacity fade both live in.
        shallowFraction: deep.filter((d) => d < 0.34).length / deep.length,
        max: Math.max(...deep),
        min: Math.min(...deep),
      };
    },
    /* What a material actually came out as, once assets.js has corrected
       the kit's own mistakes about it. The three things worth holding:
       nothing is accidentally metal, the farmer is lit rather than unlit,
       and the ground cover is the farm's green rather than the kit's mint. */
    materialFacts: () => {
      const facts = { metallic: [], unlit: [], grass: null, roughness: {} };
      for (const built of [scene, yard]) built.traverse((obj) => {
        if (!obj.isMesh) return;
        for (const mat of [obj.material ?? []].flat()) {
          /* Additive materials are exempt: they are light, not surfaces —
             the pools a street lamp throws on the paving — and the sun has
             no business shading them. What this is here to catch is a model
             that declared itself unlit and came out noon-bright at night. */
          if (mat.isMeshBasicMaterial && mat.map && mat.blending !== THREE.AdditiveBlending) {
            facts.unlit.push(mat.name || obj.name);
          }
          if (mat.metalness === 1 && !mat.metalnessMap) facts.metallic.push(mat.name || obj.name);
          if (mat.name === 'grass' && !facts.grass) facts.grass = `#${mat.color.getHexString()}`;
          /* Roughness by material name. Every kit ships these at 1, which is
             a Lambertian surface with no specular response at all, so a test
             that finds a 1 here has found the finish table failing to reach
             something — which is how a newly added prop would come out matte
             in a farm where nothing else is. */
          if (mat.name && facts.roughness[mat.name] === undefined) {
            facts.roughness[mat.name] = mat.roughness;
          }
        }
      });
      // Every one of her materials, not the first one that turns up: the
      // characters are six meshes, and a half-converted farmer is exactly
      // the bug this is here to catch.
      let farmerMats = 0;
      let farmerLit = 0;
      if (body) {
        body.object.traverse((obj) => {
          if (!obj.isMesh) return;
          for (const mat of [obj.material ?? []].flat()) {
            farmerMats += 1;
            if (mat.isMeshStandardMaterial) farmerLit += 1;
          }
        });
      }
      facts.farmerLit = farmerMats > 0 && farmerLit === farmerMats;
      return facts;
    },
    drawCost: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    }),
  };

  /* -------------------------------------------------------------- */
  /* Resize and the render loop                                        */
  /* -------------------------------------------------------------- */

  /* #plotsGrid stays a plain CSS grid (see styles.css) rather than being
     positioned from this camera — deliberately. An earlier version of this
     file projected each tile's corners to lay the accessibility buttons out
     pixel-for-pixel under the perspective view, and it was wrong in a way
     that only showed up under real touch input: at this grid's on-screen
     size a tile's natural spacing is smaller than the 44px touch-target
     floor, so neighbouring buttons' hit areas overlapped, and which one won
     depended on a hit-test race between the compositor and the DOM — a tap
     square in the middle of one tile could resolve to its neighbour. A CSS
     grid's cells can't overlap each other, so that failure mode is gone
     entirely; what's lost is pixel-perfect alignment between an invisible
     button and its receding tile, which costs nothing since neither is ever
     seen at the same time (see the opacity rule on .plot). */

  let fitted = null;
  function fitPicture() {
    const { clientWidth: w, clientHeight: h } = container;
    if (w === 0 || h === 0 || fitted === `${w}x${h}`) return;
    fitted = `${w}x${h}`;
    renderer.setSize(w, h, false);
    setLookSpeed(h);
    // The composer keeps its own render targets, which are useless at the
    // wrong size — a resize that skipped this would stretch the last frame.
    picture?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  /* Now, and whenever it changes. The observer alone first speaks after the
     first frame, which was drawn at a canvas's own 300 by 150 and thrown away. */
  fitPicture();
  new ResizeObserver(fitPicture).observe(container);

  function farmTabVisible() {
    const tab = document.getElementById('farmTab');
    return !!tab && !tab.classList.contains('hidden');
  }

  // Nothing in this scene needs 60fps — the fastest thing in it is a farmer
  // walking — so drawing is paced to 30 rather than however fast
  // requestAnimationFrame wants to run. Halving the render calls halves the
  // main thread time this scene takes from everything else on the page.
  // Whoever has the machine for it, or not the battery, can say otherwise.
  const FRAME_INTERVAL_MS = 1000 / 30;
  every = HOW_OFTEN.even;
  let sparing = false;
  let touchedAt = performance.now();
  for (const what of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(what, () => { touchedAt = performance.now(); }, { passive: true, capture: true });
  function howOften(which) {
    every = HOW_OFTEN[which] ?? HOW_OFTEN.even;
    if (sparing === (which === 'sparing')) return;
    sparing = !sparing;
    if (picture) picture.spare(sparing);
    else { renderer.setPixelRatio(pixelRatio * (sparing ? 0.74 : 1)); fitted = null; fitPicture(); }
  }
  howOften(bridge.howOften?.());
  const wantedEvery = () => (sparing && !inCar && !going.is() && !round && !activeJob && !(Math.hypot(stickWant.x, stickWant.z) > 0) && performance.now() - touchedAt > NOBODY.after ? NOBODY.every : every);
  let lastDrawAt = 0;
  let lastStepAt = 0;
  /* The seconds the last frame handed the movement code, kept so a test can
     ask questions in the units the movement actually works in. Wall clock
     from outside the page cannot answer them: this scene runs at a handful
     of frames a second on a software rasteriser, so an observation taken
     between two animation frames is quantised to a sixth of a second and a
     rate and a teleport look alike. */
  let frameDt = 0;

  /* A backgrounded tab is where rAF genuinely stops — the browser simply
     never calls frame() again until the tab is visible, at which point the
     one call that does land carries a real-world gap that can be minutes
     long. Catching that here, at the instant it closes, means the walk step
     below can credit real elapsed time unconditionally: this is the only
     place a gap needs discounting, so it is the only place that does it,
     rather than a per-frame cap that cannot tell why a gap happened.

     A version of this used to live as Math.min(dt, 0.1) inside frame() —
     capping every tick's step, not just the one after a real background gap.
     That is wrong for a tab that is merely slow rather than hidden: under
     four-worker CI contention on this box's four cores, rAF itself starves
     to a handful of ticks a second while the tab stays fully visible the
     whole time, and each of those rare ticks was still only allowed to credit
     100ms — so a walk that should finish in under a second was measured
     taking upwards of five, well past what "planting a seed costs coins and
     fills the plot" and its neighbours were waiting on, and that pair failed
     10 of 12 runs at --workers=4 with the cap in place. Removing the cap and
     discounting only the one real gap fixed it: the same stress run held
     12 of 12. */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lastStepAt = 0;
  });

  /* -------------------------------------------------------------- */
  /* When the browser takes the canvas away                            */
  /* -------------------------------------------------------------- */

  /* A phone short of memory can drop a page's WebGL context at any moment,
     and some of them never give it back. This is not a hypothetical: the
     report that prompted this arrived as a screenshot of Microsoft Edge on
     Android saying it had "removed some content to save storage space", over
     a farm that had become a plain blue-to-green gradient.

     That gradient is .farm-scene's own CSS background. Once the context is
     gone the canvas has no drawing buffer at all and composites as fully
     transparent whatever its alpha setting, so the backdrop shows straight
     through it — and the drive stick and the Harvest button, being DOM
     siblings rather than pixels, sit on top of it looking perfectly
     operable. Reproduced exactly with WEBGL_lose_context: draw calls go 154
     to 0 and stay there.

     three.js already does its part. It listens for the same event, calls
     preventDefault (which is what permits a restore at all), stops
     rendering, and on webglcontextrestored rebuilds every buffer and
     texture — verified by losing and restoring the context and finding the
     frame afterwards identical to the frame before, 154 calls and 88,894
     triangles either side. What it cannot do is the two things that actually
     left the player stuck: say anything, and cope with a restore that never
     arrives.

     So the game keeps running the whole time — she walks, the clock turns, a
     wolf takes a chicken — and the player watches a blank rectangle. The
     only way out was a reload nobody had been told to perform. */
  let contextLost = false;
  let restoreDeadline = null;
  const sceneLost = document.getElementById('sceneLost');
  const sceneLostText = document.getElementById('sceneLostText');
  const sceneLostBtn = document.getElementById('sceneLostBtn');

  /* How long to let the browser try before handing the player the reload
     button. Long enough not to flash it at a loss the browser was always
     going to undo in a moment — on a desktop that recovery is usually
     immediate — and short enough that nobody sits looking at a dead farm
     wondering whether it is their turn to do something. */
  const RESTORE_GRACE_MS = 6000;

  function showSceneLost(message, offerReload) {
    if (!sceneLost) return;
    if (sceneLostText) sceneLostText.textContent = message;
    if (sceneLostBtn) sceneLostBtn.hidden = !offerReload;
    sceneLost.hidden = false;
  }

  function hideSceneLost() {
    if (sceneLost) sceneLost.hidden = true;
    if (sceneLostBtn) sceneLostBtn.hidden = true;
  }

  if (sceneLostBtn) {
    sceneLostBtn.addEventListener('click', () => {
      /* Committed by hand before going, rather than trusting the pagehide
         handler a reload also fires. It costs one write and it is the
         difference between a recovery and a recovery that eats the last
         few minutes of play, on the one path in this game whose whole
         reason for existing is that something already went wrong. */
      bridge.commitSave?.();
      window.location.reload();
    });
  }

  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    herStock?.gone();
    // Whatever the photographs held went with the context.
    for (const entry of shopWindows.values()) {
      entry.win.forget();
      entry.shaders = 'wanted';
    }
    darkroom?.release();
    darkroom?.forget();
    restoreDeadline = performance.now() + RESTORE_GRACE_MS;
    showSceneLost('The farm view paused while your browser freed up memory. Trying to bring it back…', false);
  });

  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    restoreDeadline = null;
    hideSceneLost();
    /* Both of these are per-frame flags that the frame which would have set
       them never reached, because it returned early while the context was
       gone. Clearing lastDrawAt also keeps the interval that spans the
       outage from being charged to the frame budget as one catastrophically
       slow frame, which would step the quality tier down for a stall that
       was not the scene's doing — the same reason the hidden-tab path
       zeroes it. */
    lastDrawAt = 0;
    if (shadowsAfforded) renderer.shadowMap.needsUpdate = true;
    // And what was drawn once, at the start, and kept.
    surfaces?.draw();
    daylight?.again();
    khoni?.turf?.again();
    lawn?.again();
    khoni?.mountains?.again();
    herStock?.again();
    if (town) rains?.look(renderer, town.stands, town.bounds);
  });

  let lastInteriorDraw = 0;
  function frame(now) {
    requestAnimationFrame(frame);

    // She keeps walking whether or not the field is on screen. A job taken
    // on the Farm tab has to finish even if the player flicks over to the
    // Market a moment later, or the tap would be quietly lost — so only the
    // drawing below is skipped, never the walking.
    const dt = lastStepAt ? (now - lastStepAt) / 1000 : 0;
    lastStepAt = now;
    frameDt = dt;
    advanceFarmer(dt);
    advanceCar(dt);
    // The town clock keeps the farm's time, and the flag moves.
    if (civicBuilt) { civicBuilt.update(bridge.daySkyState().hour, now / 1000); const k = bridge.kept?.(); civicBuilt.called(k?.bench ? k.name || 'From a farmer' : ''); }
    syncTownNight(now);
    syncTownDetail();
    if (!town && !inside) syncWild(camera);

    /* Nothing drawn while the context is gone, and none of the per-frame
       sync work that only exists to feed a draw. three.js's render() is
       already a no-op here, so this is not about correctness — it is about
       not spending a phone's battery animating water and wind for a surface
       that cannot display them, on a device that just told us it is short of
       resources.

       She keeps walking, though, for the same reason she keeps walking on
       the Market tab: a job taken before the outage has to finish, or the
       tap that started it is quietly lost. */
    if (contextLost) {
      hearing.sounds?.hush();
      pictureIsUp();
      letIn(Infinity);
      lastDrawAt = 0;
      onShow = false;
      renderer.info.reset();
      /* The one piece of the draw pass that is not drawing. syncPrompt only
         writes to a DOM button, and that button is the sole way a player
         using a screen reader is told what is within reach — the visual
         panel above tells them nothing. Skipping it here would also have
         left reachable() and the prompt contradicting each other for as long
         as the outage lasted, which is a disagreement no caller should have
         to know about. */
      syncPrompt();
      // The browser has had its grace period and is not going to give the
      // context back on its own. Hand the player the one control that works.
      if (restoreDeadline !== null && now >= restoreDeadline) {
        restoreDeadline = null;
        showSceneLost('Your browser could not restore the farm view. Reloading will bring it back — your farm is saved.', true);
      }
      return;
    }

    /* Backgrounded tab, or a different in-game tab open: nothing to draw, so
       skip the GPU work entirely rather than render an invisible scene.
       Forgetting when we last drew is what keeps the gap spent on the Market
       from being charged to the budget below as a very slow frame — the first
       draw after coming back has nothing to be measured against.

       This is deliberately not a "ignore any gap longer than X" rule, which
       is what it was first written as. That version could not tell a slow
       frame from a tab that wasn't drawing, so it went blind at exactly the
       frame times the budget exists to catch: on the software rasteriser here
       every interval sat above the threshold and the average never moved off
       zero, quietly disabling the step-down on the machines that need it. */
    if (document.hidden || !farmTabVisible()) {
      // Or there would never be one, and nothing that waits for it would come.
      hearing.sounds?.hush();
      pictureIsUp();
      letIn(Infinity);
      lastDrawAt = 0;
      onShow = false;
      /* Zeroed on the way past, so drawCost() reports what this frame cost
         — nothing — rather than holding up the last frame drawn before the
         player switched tabs. Without this the instrument reads as though
         the scene were still drawing a farm nobody is looking at, which is
         precisely the claim it exists to be able to check. */
      renderer.info.reset();
      return;
    }
    if (!isDue(now, lastDrawAt, wantedEvery())) return;
    if (lastDrawAt) chargeFrame(now - lastDrawAt);
    easings = lastDrawAt ? Math.min(10, Math.max(0.4, (now - lastDrawAt) / FRAME_INTERVAL_MS)) : 1;
    controls.dampingFactor = shareNow(DRAG_EASE);
    lastDrawAt = now;
    onShow = true;
    syncSeason();
    syncSky(now);
    syncWeather(now);
    syncWind(now);
    /* The pond is in the country, and the yard is behind number 7: whichever
       of them cannot be seen from here is left alone. They have clocks of
       their own that pick up again. */
    if (!town) syncWater(now); // after syncSky: it reflects the sky that pass just set
    const yardSeen = !inside && syncYard();
    if (yardSeen) {
      syncPlots(now);
      syncAnimals(now);
    }
    syncGale(now);
    poseFarmer(now);
    syncGoal(now);
    hear(now);
    if (yardSeen) {
      syncGarage(now);
      syncLongHouse();
      syncGates(now);
    }
    syncPrompt();
    /* One camera or the other, never both. followFarmer slides the orbit
       target to wherever she is standing, which while she is sitting in a
       moving car is a fight the chase camera would win only intermittently.
       controls.update() is skipped for the same reason — it is disabled for
       the duration, and calling update on a disabled control is a no-op that
       still costs a matrix. */
    armFull();
    const armDt = (town || onRoof) && lastArmAt ? Math.min(0.25, (now - lastArmAt) / 1000) : 1;
    lastArmAt = town || onRoof ? now : 0;
    if (bridge.story?.due()) offTheBus(now);
    if (inCar) followCar(); // which drives controls.update() itself
    else if (inside) {
      // A shop's own camera, and its lamps, by the farm's own clock.
      const since = lastInteriorDraw ? (now - lastInteriorDraw) / 1000 : 0;
      if (inside.house) frameHouse(armDt); else frameInterior(since);
      inside.update(skyNight, since, bridge.currentSeason(), bridge.daySkyState().hour, { kept: bridge.kept?.(), day: bridge.getState().day });
      inside.stock(bridge.getState().upgrades);
      lastInteriorDraw = now;
    } else if (!atTheDoor(now)) {
      followFarmer();
      if (town) { swingRound(armDt); swingBehind(armDt); swingToSeat(armDt); swingToRoom(armDt); comeDown(armDt); }
      if (onRoof) swingRoundTower(armDt);
      controls.update();
    }
    if (town && !inside && !door.is && !door.since) armToView(armDt);
    inHand(now, armDt);
    moveOver(now);
    /* A frame that built a room or photographed one is not charged to the
       budget: it is a one-off, like the frames that compile the shaders,
       and the budget's average would carry it for the next dozen draws. */
    if (town) syncTown(now);
    else {
      syncCitizens(now);
      if (syncShopWindows()) lastDrawAt = 0;
    }
    syncMarks();

    // Zeroed here rather than by the renderer itself, so what drawCost()
    // reports is this whole frame across every pass — see renderer.info
    // .autoReset above.
    renderer.info.reset();
    /* One shadow map per frame, asked for by hand. Left on autoUpdate,
       three.js rebuilds the map at the start of *every* renderer.render()
       call — and on the composer tiers there are several a frame, because
       RenderPass renders the scene and SSAOPass renders it again for depth
       and normals. The map was being drawn twice a frame for one frame's
       worth of use, which step 14's instrument caught as an exactly doubled
       count: 234,768 triangles charged to shadow casters whose geometry
       adds up to 117,384. Costs nothing when shadows are off, where
       needsUpdate is never read. */
    if (shadowsAfforded) renderer.shadowMap.needsUpdate = true;
    if (picture) {
      const putBack = aimDaylight();
      // A room by lamplight is let in for longer than a street.
      picture.render(activeScene, camera, inside ? { squeeze: false, exposure: 1.7 } : { focus: inFocus(), exposure: eyesOpen(armDt) });
      putBack();
    } else renderer.render(activeScene, camera);
    if (blackFor > 0) {
      blackFor -= 1;
      /* Neither of the first two is a fair measure of the machine: both have
         shaders to compile and a whole town to hand to the card. */
      lastDrawAt = 0;
      if (blackFor === 0) {
        fadeEl.classList.remove('on');
        pictureIsUp();
      }
    } else if (heldBack.length) {
      letIn();
      lastDrawAt = 0; // nor is this one, or the next, which gets it ready
    }
  }
  /* Every shader the scene already has, compiled now, as part of loading.
     Three.js otherwise compiles a material's program the first frame
     something drawn with it is in view, and Farm City brought half a dozen
     new ones — stone, brick, two atlases, water, the flag, the clock's
     hands. On a software rasteriser each costs a noticeable fraction of a
     second, and all of them landed on the first frames of play, which the
     walk credits in full: the phone test that steers her onto a plot with
     the stick went from four runs in four to two in three. Models that
     arrive later still compile when they first draw, as they always have.

     Khoni's, that is, since that is where she is by then. The country's are
     compiled in the dark as she drives out into it. */
  wakeAtHome();
  asDrawn(() => renderer.compile(activeScene, camera));

  requestAnimationFrame(frame);
}
