# Art bible — Farm Life 3D overhaul

Step 1 of the two-week overhaul. Everything after this step inherits these
decisions, so each one below is *verified* rather than assumed: every asset
named here was downloaded, parsed, and rendered before it was written down.

Pinned: **2026-09-06**.

---

## 1. What the network allows (the constraint that reshaped the plan)

The overhaul plan named Kenney.nl, Quaternius and Mixamo as asset sources.
None of them are reachable from this environment. Measured:

| Host | Result |
|---|---|
| `raw.githubusercontent.com` | ✅ 200 |
| `registry.npmjs.org` | ✅ 200 |
| `github.com` (git clone/push) | ✅ works |
| `kenney.nl`, `quaternius.com` | ❌ egress-blocked |
| `cdn.jsdelivr.net`, `unpkg.com` | ❌ egress-blocked |
| `api.github.com`, `codeload.github.com` | ❌ 403 |
| `poly.pizza`, Mixamo, YouTube | ❌ blocked |

**Consequence:** assets come from GitHub raw or npm, and get vendored into the
repo. That was going to be true anyway — the game precaches its shell and must
run with the network off, so a runtime CDN was never an option.

## 2. Asset source

**[`shorepine/kenney`](https://github.com/shorepine/kenney)** @ commit
`3694c6879e487c108f55677be7dd2ca75b07cc3b` — a CC0 mirror of Kenney's library,
4,812 glTF-binary models across 49 kits, textures beside the models they belong
to. All art is Kenney's, released **CC0** (`LICENSE.txt` in that repo).

Fetch pattern, one file at a time, no tarball needed:

```
https://raw.githubusercontent.com/shorepine/kenney/<commit>/3d/<kit>/<model>.glb
```

Secondary source, for engine pieces rather than art —
**[`mrdoob/three.js`](https://github.com/mrdoob/three.js) @ r169** (MIT):
`examples/jsm/objects/Sky.js` (procedural physical sky, drives the day/night
cycle), `objects/Water.js` + `textures/waternormals.jpg` (step 9),
`jsm/loaders/GLTFLoader.js`, `jsm/postprocessing/*` (step 4).

> `GLTFLoader.js` imports `../utils/BufferGeometryUtils.js`, so vendoring a jsm
> module means vendoring its dependency tree. Step 2 read this as an argument
> for npm and a bundler; it turned out to be twenty lines of `tools/vendor.mjs`
> instead, and the game kept its zero-build-step property. See that file.

## 3. Kits in, kits out

**In:**

| Kit | Models | What it gives us |
|---|---|---|
| `nature` | 329 | Crops *with growth stages*, tilled dirt rows, fences, trees, bushes, flowers, grass, logs, stumps, cliffs, bridges |
| `cube-pets` | 24 | The herd — animated (`idle`/`walk`/`run`/`eat`) |
| `blocky-characters` | 18 | The farmer — 27 clips, verified working |
| `survival` | 80 | Tools (hoe, axe, shovel), barrels, boxes, chest, signposts, rocks |
| `city-suburban` | 40 | Farmhouse candidates, paths, driveways, garden fences |
| `fantasy-town` | 167 | Windmill, market stalls, roof/wall pieces to assemble a barn |
| `food` | 200 | Produce for inventory and market UI |

**Out, with reasons:**

- **`mini-characters`** — looked ideal (6 female + 6 male, 32 clips including
  `pick-up` and `interact-right`, plus wheelchair and mobility-aid clips). It is
  **broken in this export**: 10 nodes and 2 skins for a whole humanoid, with only
  7 nodes actually animated. Rendered, it stands with its arms splayed
  horizontally in every clip including bind pose. Verified against a known-good
  control (three.js `Soldier.glb`, 68 nodes / 52 animated) that renders
  perfectly through the identical code path — so this is the asset, not us.
- **`Soldier.glb` / `RobotExpressive.glb`** — technically excellent, wrong
  world. A photoreal soldier in a cozy farm is a worse mismatch than a blocky
  farmer.
- **Mixamo** — needs a login, host unreachable.

## 4. The scale contract

The kits do **not** share a world scale. Measured bounding boxes:

| Asset | Authored size (units) |
|---|---|
| `nature/fence_simple` | 1.00 w × 0.35 h |
| `nature/crops_dirtRow` | 1.00 × 0.62 |
| `nature/tree_default` | 1.71 h |
| `nature/crop_pumpkin` | 0.44 |
| `blocky-characters/character-a` | **2.70 h** |
| `cube-pets/animal-cow` | **1.65 h** |
| `cube-pets/animal-chick` | **2.23 w** (bigger than the cow) |

**Rule: the Nature Kit is the reference.** It is authored on a clean 1-unit grid
that already matches this game's 1-unit plot tiles, so it maps onto the existing
world with no conversion. Everything else is normalised to it on load:

Cube Pets are authored at a uniform "pet" size regardless of the real animal, so
each species needs its own correction to restore relative size.

**Implemented as target heights, not multipliers.** `assets.js` measures the
model on load and scales it to a stated height, so the table reads as what it
means and survives an asset being swapped for one of a different authored size:

| Model | Target height |
|---|---|
| `nature/*` | as authored — the reference |
| `blocky-characters/character-{a,b}` | 1.7 |
| `cube-pets/animal-cow` | 0.9 |
| `cube-pets/animal-polar` (sheep stand-in) | 0.75 |
| `cube-pets/animal-dog` | 0.45 |
| `cube-pets/animal-chick` | 0.4 |
| `cube-pets/animal-cat` | 0.35 |

One table, in `assets.js`, applied at load — never per-instance magic numbers.

## 5. Entity → asset map

Crops keep the game's existing three-stage growth model — plotGrowthStage
still returns 0/1/2 — but stage 2 turned out, once actually built in step 11,
to have real models for both "grown but not yet ripe" and "ripe" for two of
the four crops, which this table's first draft did not anticipate. See §19
for the shipped mapping and why carrot and pumpkin only get one model apiece
for stage 2 rather than four crops getting a matched pair:

| Crop | Sprout (0) | Seedling (1) | Growing (2, not ripe) | Ripe (2, ripe) |
|---|---|---|---|---|
| Wheat | `crops_leafsStageA` | `crops_leafsStageB` | `crops_wheatStageA` | `crops_wheatStageB` |
| Corn | `crops_leafsStageA` | `crops_leafsStageB` | `crops_cornStageB` | `crops_cornStageD` |
| Carrot | `crops_leafsStageA` | `crops_leafsStageB` | `crop_carrot` | `crop_carrot` |
| Pumpkin | `crops_leafsStageA` | `crops_leafsStageB` | `crop_pumpkin` | `crop_pumpkin` |

| Entity | Asset |
|---|---|
| Soil tile | `nature/crops_dirtSingle`, `crops_dirtRow` (+ corner/end pieces) |
| Field & pen fence | `nature/fence_simple`, `fence_corner`, `fence_gate` |
| Farmer (f/m) | `blocky-characters/character-{a,b}` — clips `idle`, `walk`, `sprint`, `interact-*`, `pick-up`, `sit`, `emote-yes/no` |
| Cow / chicken / dog / cat | `cube-pets/animal-{cow,chick,dog,cat}` — clips `idle`, `walk`, `run`, `eat` |
| Farmhouse | `city-suburban/building-type-a` |
| Windmill, market stall | ~~`fantasy-town/windmill`, `stall`~~ neither shipped — see the step 7 and step 11 addenda; `stall-green` did |
| Tools, crates, rocks | `survival/tool-hoe`, `barrel`, `box`, `chest`, `rock-a..c` |
| Foliage (instanced) | `nature/grass`, `grass_large`, `plant_bush`, `flower_{red,yellow,purple}A` |
| Trees | `nature/tree_default`, `tree_detailed`, `tree_fat` |

**Seasons come free:** every nature tree ships `_default`, `_dark` and `_fall`
variants. Step 13's autumn is a model swap, not a shader.

*What step 13 found, checked against the pinned Kenney mirror rather than
assumed from this table: true for `tree_default` and `tree_detailed`, not
true for the pines. `tree_pineDefaultA` and `tree_pineRoundA` ship no
`_dark`, `_fall` or `_snow` variant at all — four fetches each, all 404.
Caught before anything was built on top of it, not after. The shipped scope
follows the assets that exist: the six hand-placed `tree_default`/
`tree_detailed` trees in the orchard get a real fall companion and turn
together, as one season changing rather than six trees on separate clocks;
the instanced hillside fringe from step 8 — both species, pines included —
keeps its summer green all year. See §21.*

## 6. Two gaps, and what to do about them

**There is no sheep.** Not in Cube Pets, not anywhere in 4,812 models (the only
hit in the whole library is a hexagon terrain tile). The game's economy needs
sheep for wool, so swapping the species would break it.

- Default: `cube-pets/animal-polar` at ×0.5, tinted cream. It is a white,
  rounded quadruped and reads as woolly at play distance.
- Fallback: keep the existing hand-built faceted sheep. It already reads well,
  and one procedural model among kit models is a smaller cost than a bear.
- Decide in step 11, by looking at both. Do not spend longer than that on it.

**There is no barn or silo,** and the game sells Small Barn / Large Barn as
hurricane shelters. Assemble one from `fantasy-town` roof and wall pieces, or
use a second `city-suburban/building-type-*` at a larger scale. Step 7.

## 7. Budget

A complete 44-asset shortlist covering every entity above: **1.75 MB**, largest
single file 267 KB. For comparison the current shell already ships a 670 KB
`three.module.js`.

That is small enough to **precache the whole asset set in the service worker**.
No lazy-loading, no streaming, no loading-screen machinery — step 2 keeps the
offline-first promise with the same precache-on-install approach the game uses
today. Anything that pushes this past ~4 MB should be reconsidered rather than
lazily loaded.

## 8. Palette

Sampled from the kits rather than invented, so the UI and the scene agree:

| Role | Hex |
|---|---|
| Grass / ground | `#7FAE55` |
| Sky, day | `#9ED0F0` |
| Tilled soil | `#8A6A47` |
| Fence / timber | `#9E6B43` |
| Foliage, mid | `#3E7A46` |
| Sun / warm light | `#FFF3D6` |

Day/night colour ramps stay as they are: the 2D sky strip and the 3D scene
already read the same clock through `daySkyState()`, and that stays the single
source of truth.

## 9. Movement model

Confirmed, per decision 02 of the overhaul plan: **direct control with a
following third-person camera.** The tap-to-queue-a-walk mechanic retires in
step 6. Interaction becomes proximity plus a prompt — walk up to a plot, press
the button.

The accessibility consequence is not optional and is not deferred: the invisible
`#plotsGrid` button layer is the game's entire keyboard and screen-reader story,
and free movement invalidates it. Step 12 answers it, and step 12 is on the
"never cut" list for exactly this reason.

*What step 12 actually did, once it got there: not replace the grid. Free
movement invalidated three things about it — where its highlight was drawn,
how many tab stops it cost, and its claim on the arrow keys — and all three
were repaired. The grid of labelled plots itself turned out to be the right
interface for the player it exists for, and swapping it for a character to
steer blind would have been the regression, not the fix. See §20.*

---

## 10. Sky, terrain and tone mapping — step 3 addendum

Step 1 called for "an HDRI sky". What shipped is
[`three.js`'s own `Sky.js`](https://github.com/mrdoob/three.js/blob/r169/examples/jsm/objects/Sky.js)
— a real-time Preetham atmospheric scattering shader, not a baked `.hdr` file —
and that turned out to be the better fit, not a fallback: a static HDRI would
need a different capture per time of day, or fading between several; Sky.js
takes nothing but a sun direction and produces the whole day/dusk/night range
on its own, already in sync with `daySkyState()` through `syncSky()`. No new
asset to license or vendor beyond the module itself (MIT, same as three.js
core).

**It does not work without tone mapping.** Sky.js's shader outputs unclamped
HDR radiance by design; without a tone-mapping curve, every pixel above 1.0
clips to flat white — confirmed by screenshot before this was understood,
hills in silhouette against a blown-out sheet instead of a sky. `renderer.
toneMapping = THREE.ACESFilmicToneMapping` (exposure `0.5`, matching three.js's
own Sky.js example) fixes it, but it is not free: applied globally, it also
recompressed the day/night lighting curve step 9 tuned — night went darker
than the double-darkening bug that step 9 itself found and fixed, confirmed by
sweeping exposure from 0.5 to 2.4 and watching night stay black regardless,
because ACES crushes near-black input toward zero independent of exposure.

**The fix was `material.toneMapped = false`** on every material except the
sky's, set in one pass over the finished scene rather than at each material's
own construction. Nothing but the sky dome needed ACES in the first place, so
nothing else pays for it, and step 9's lighting curve is provably untouched —
confirmed by screenshot, pixel for pixel, before and after. **Anything step 4
adds — bloom, SSAO, colour grading — needs the same check**: verify it doesn't
also reach into materials that were tuned for a different renderer state.

**Terrain is a hand-built heightfield, not a Kenney model**: flat under the
field and pen (a rounded rectangle, margined so no fence post sits in the
transition band), rising into gentle hills beyond via a two-octave value noise
(hashed lattice, smooth-interpolated — not gradient/Perlin noise, deliberately
the cheapest thing that isn't a flat plane, since it only ever runs once at
load). Vertex-coloured rather than textured: a mottled two-tone grass blended
toward dirt by slope, standing in for "blended textures" without a photographic
tileable that would have clashed with the kit models' flat-shaded look anyway.

**Deliberately not done: a PMREM environment map for image-based lighting**,
the other half of step 1's ask. A captured environment needs to track day/night
like everything else here, and re-rendering one on any real cadence is the
same class of per-frame cost steps 4-6 and step 9 both found this scene's
CI path has no patience for; a single fixed capture would just paint a
permanent noon-bright sheen across materials through midnight. It would also
duplicate the hemisphere light's own job. Fog already ties distant surfaces to
the horizon colour, which is most of what "something to reflect" was for.

---

## 11. Post-processing, and the camera that blocks it — step 4 addendum

Step 4 asked for bloom, ambient occlusion and ACES grading through an
`EffectComposer`, on a measured frame budget. The composer, the budget and the
two effects all ship. **What does not ship is the visible payoff, and the
reason is the camera, not the effects.**

**The tone-mapping trap section 10 warned about is real, and avoided.** A
composer chain normally ends in `OutputPass`, which applies
`renderer.toneMapping` to the whole finished image — which would have
overruled the per-material `toneMapped = false` that keeps ACES on the sky and
off everything else, re-crushing night exactly as step 3 found. The chain
therefore ends in `ShaderPass(GammaCorrectionShader)`: sRGB conversion and
nothing else. Verified by rendering the default view at midday, dusk and
midnight against a step-3 baseline — the only differences are contact shading
where geometry meets geometry, which is the AO doing its job.

**Ambient occlusion is the contact shadow this scene has been missing.**
Shadow mapping was tried and dropped twice on CI cost. AO gets most of what
they were for — objects sitting on the ground rather than floating — for a
pass that does not scale with the number of casters. Two numbers matter and
they are in *different units*: `kernelRadius` is world units (metres), while
`minDistance`/`maxDistance` are compared against a depth difference normalised
across the camera's near and far planes (0.1 and 100), so one of those units is
about a hundred metres and a centimetre is `0.0001`. The first attempt used
`0.0015`/`0.06` — 15cm to 6m — which rejected every sample a 28cm kernel could
produce and rendered a pure white, entirely absent AO buffer that looks exactly
like a pass that isn't running.

**Bloom is tuned far below a first guess** (`0.15` strength, `0.3` radius,
`0.8` threshold) because the sky is a third of the frame once it *is* in
frame, and bloom spreads brightness outward: at `0.32`/`0.62` it poured milk
over the hills until they vanished, at midday and dusk alike.

**The camera is the blocker, and it is an interaction problem.** The default
view sits at about 44 degrees of downward pitch against a 48-degree vertical
FOV, which puts the horizon roughly 20 degrees above the top of the picture —
so the terrain and sky section 10 describes are, in ordinary play, never on
screen, and step 3's own test of itself ("reads as a place with a horizon, not
a green rectangle") is not met by the view the game opens on. Post-processing
cannot help a frame with nothing bright or distant in it, which is why both
effects measured as near-invisible before this was understood.

Framing the horizon needs the pitch under about 24 degrees. Measured, at that
pitch the sixteen tiles foreshorten into a band **21% of the frame tall**. The
invisible plot buttons layered over the canvas (`.plots-grid`) have to stay
about **59% tall**, because that is what keeps sixteen of them above the 44px
touch-target floor on a phone — already an overshoot of the field's current
43%, tolerable only because it is roughly right. Against a 21% band it would
not be: you would tap a tile you could see and plant in a different row.

So the horizon cannot be framed while sixteen screen-space buttons stand in
for the field. **Step 6 replaces them with proximity prompts and step 12
rebuilds the accessibility path around that; the camera opens up there, and
that is when the bloom already sitting in the scene starts earning its cost.**

**The budget measures the gap between draws, not the time the draw call
takes.** Timing the call was tried first and is worthless: GL queues the work
and returns, so all three tiers measured one to two milliseconds and the most
expensive one came out *fastest*. Two further mistakes worth not repeating —
the first version discarded any interval over 500ms as "we weren't drawing",
which went blind at exactly the frame times it exists to catch (the software
rasteriser here draws at ~800ms, so the average never moved off zero); and
judging a tier only after a fixed twenty draws takes sixteen seconds at those
frame times, which is longer than most CI test pages live. The rule now
forgets `lastDrawAt` whenever it skips a draw, so a long gap can only mean a
slow frame, and acts after three draws when the verdict is more than 3x over
budget while still making a marginal one survive the full window.

**And measuring is not free, so the driver is asked first.** Even with a fast
step-down, starting every page at the top tier means every page pays several
800ms frames to reach the same conclusion. Across a suite that loads the game
a few hundred times that took the run from **6.7 minutes to 20.2**, against a
CI timeout of ten — the measurement cost more than the feature was worth. So
`WEBGL_debug_renderer_info` is checked before the first draw, and a renderer
naming itself SwiftShader, llvmpipe or software starts at the plain tier with
nothing wasted. The string is a hint, not a contract: the measured budget
still runs underneath it, and still has the last word on hardware that
reports itself as real and then fails to keep up.

One consequence worth stating plainly: **CI never exercises the composer's
own passes**, because CI is exactly the environment this drops to plain. The
passes are covered by screenshot comparison during development instead, and
the tests assert only that the budget is measuring and that the tier is one
of the three — never which one, since which tier a machine can afford is the
whole question, and pinning it would be a test that fails precisely when the
feature works.

---

## 12. The farmer — step 5 addendum

The boxes-and-cones rig is gone. She is a Kenney *Blocky Characters* model
driven by an `AnimationMixer`, and the hand-authored limb swing —
`sin(walkPhase)` on four rotations, plus a 24% squash along Y to fake a
crouch — retires with it.

**Three of the kit's twenty-seven clips are used**: `idle`, `walk`, and
`pick-up` for the beat at the tile. `pick-up` is a real bend-and-lift, which
is exactly what the squash was imitating. One-shots are stretched with
`setDuration` to the beat the rules already keep (`CROUCH_MS`), rather than
the rules being made to wait however long the animator's version runs.

**The two farmers are two authored characters, not one recoloured.** The old
rig distinguished them with a skirt, a longer fringe and two shirt colours,
which was the whole of the difference. The picker offers "Female farmer" and
"Male farmer" by name, so the models have to read that way — and most of this
pack does not: four of the eight are robots and several of the rest are
androgynous. `character-e` reads as the former and `character-a`, bearded, as
the latter. Found by rendering the whole cast into the scene and looking, not
from the file names; `character-b`, the obvious second file, is androgynous
and no longer shipped.

**They are 1.45 units, not the 1.7 a person stands.** These characters are
chibi — the head is close to a third of the height — so a "realistic" farmer
stands beside a 1-unit plot tile with a head half a tile wide and reads as a
giant. 1.45 keeps her clearly a character without competing with the field;
judged against 1.7 and 1.25. The rule for anything with human proportions is
still its real height.

**Two things that a wrong guess hides rather than breaks.** The model's
forward is +Z, matching `facing = atan2(dx, dz)`, so the rotation offset is
zero — but it is kept as a named constant, because the first guess of `π` was
wrong and produced a farmer who walked to work backwards, which reads as a
deliberate style choice for exactly as long as it takes to notice. And the
walk clip carries no ground speed of its own: `timeScale` is set from
`WALK_SPEED / CLIP_WALK_SPEED` so her feet stay planted instead of skating.

**The body is fetched, so the scene has to cope with not having one.** The
mixer is fed drawing time rather than simulation time — the walk is stepped
every frame whether or not the field is on screen, but feeding the mixer a
gap that spans a spell on the Market tab would teleport her through half a
stride. A model that fails to load leaves the farm entirely playable and the
farmer invisible: worth a console complaint, but not a fallback rig, since
every model here is precached and an absent one means a broken install.

---

## 13. Driving her, and the camera that came with it — step 6 addendum

**The field is driven now, not tapped.** A stick in the bottom-left corner and
WASD/arrows both feed one `drive` vector; a single prompt in the bottom-right
offers whatever is within `REACH` (0.95 units — generous enough not to demand
a tile centre, tighter than the 1.15 between tiles so the answer is never
ambiguous). Space runs it, or tap the button.

**This is what unblocked the camera, which is the real prize.** Sections 11
and 12 record the deadlock: framing the horizon needs the pitch under about
24°, at which the sixteen tiles foreshorten to a 21%-tall band, while the
invisible plot buttons had to stay ~59% tall to keep sixteen touch targets
above 44px. Nothing tapped through that grid any more, so `.plots-grid` became
`pointer-events: none` and the pitch went to ~21°. **The terrain from step 3,
the sky from step 3 and the bloom from step 4 are all on screen for the first
time**, in the view the game opens on rather than one a player has to go
looking for.

**The camera follows by moving OrbitControls' target, not by replacing it.**
The target slides to wherever she is and the camera moves by the same vector,
so drag still orbits and pinch still zooms — the follow never touches the
offset between the two, so the two cannot fight. Eased at 0.12 rather than
locked: at walking pace a hard lock reads as the world sliding under a fixed
farmer, which on a scene that now has a horizon in it is faintly seasick.

**The walk queue is still there, deliberately.** It is what a keyboard and a
screen reader use: tab still reaches all sixteen plots, and activating one
still sends her walking to it. Deleting it here — before step 12 has built the
replacement — would have been shipping a regression dressed as a feature. The
two models coexist cleanly because taking hold of the stick drops whatever
round she was on; a player steering is a player who has changed their mind,
and resuming the old errand when they let go would feel haunted. What did go
is the trudge home when the queue ran dry: where she stands is now the
player's decision, and undoing it would be undoing their last instruction.

**Two things the tests had to change shape for, and one worth not repeating.**
The plot buttons take no pointer input, so the suite activates them the way a
keyboard does (`dispatchEvent('click')`) rather than with a synthesised mouse
press that would now land on the canvas behind them. And the mobile "playable
by tapping" test drives the stick with real pointer events — which is why the
stick listens for pointer rather than touch events, and is also why a laptop
can use it. The mistake worth remembering: the prompt was first refreshed only
when the target or its intent changed, and picking a different seed changes
neither while changing what the button must say, so it went on offering a crop
the player had stopped choosing. Whether anything needs repainting is a
question about the label, so it is now answered where the label is written.

---

## 14. Four rooms, and where the tall things go — step 7 addendum

The farm is four places now: the **crop field** and the **pasture** where they
were, an **orchard** north, and the **dooryard** south that she comes out
into. Two paths join them — a spine down the west side and a branch east to
the pasture gate, plus a spur to the farmhouse door.

**Where the tall props go is a camera question before it is a farm one.** The
follow camera sits about nine units behind her, which for a farmer facing up
the field means it stands in the dooryard — so the farmhouse put there, the
obvious place for it, spent most of the game between the camera and the
player's own character. The buildings now flank the field east and west,
where they are seen past her rather than through, and the dooryard keeps
nothing taller than a barrel.

**Buildings are sized by width, not the height the loader normalises to.** A
1.3 x 0.83 model asked to stand 3 units tall comes out 4.7 wide; the first
attempt put the barn straight through the pasture fence. `loadModel` now takes
a per-placement height override, because an orchard of identically sized trees
reads as wallpaper while a cow still has exactly one right size.

**Paths are a ribbon of geometry, not vertex colours and not tiles.** The kit
does ship path tiles, and vertex-colouring the terrain was the cheaper idea —
until the numbers were checked: the terrain is 48 segments across 60 units, so
its vertices are 1.25 apart and a path 0.8 wide would not have registered in
its colours at all, while tiling real meshes along two routes is dozens of
draw calls for something nobody looks at directly. Three rectangles in one
mesh, one draw call.

**Props are placed by hand, one entry each.** A seeded scatter would give the
even, sourceless spread that makes procedural dressing read as procedural.
Nothing collides — she walks through a tree trunk if she insists; collision is
a step-14 question about a scene ten times this size, and building it now for
thirty props would be building it twice.

**Gaps, checked rather than assumed.** The mirror has **no barn and no silo**
in any kit — probed directly, across `fantasy-town`, `holiday`, `farm`,
`castle` and `survival`. The barn is a second `city-suburban` block standing
in. And `fantasy-town/windmill` is **not a windmill**: it is the sail assembly
alone, meant to be pinned to a building, so at every scale it hangs in the air
beside the farmhouse looking like a fallen gate. Dropped, and the kit is left
in `tools/vendor.mjs` as an empty entry so the next person can see it was
tried.

---

## 15. Grass, and a fringe of trees on the hills — step 8 addendum

Two `InstancedMesh` grass species scattered across the farm's open ground —
`nature/grass` (220 requested) and `nature/grass_large` (70) — plus a light
fringe of hillside trees just past the flat farm (`tree_default`,
`tree_pineDefaultA`, 14 and 12) to close the gap step 6 opened: once the
camera could see the horizon, the hills behind it turned out to be bare.

**Placement is rejection sampling against shapes the scene already has**, not
a new layout traced by hand: a candidate point is accepted for grass when it
falls outside the tile grid, the pen, the paths and a clearing around each
building, and accepted for the hill fringe when `terrainHeight` says it is
genuinely on the rise (that function returns exactly 0 on the flat farm and
only departs from it past the transition, which is a free "is this the hill"
test already computed for the terrain mesh — no second one needed). Seeded
with a small mulberry32 rather than `Math.random()`, so the same farm loads
the same way twice, which is the only way a screenshot from today can be
compared against one from tomorrow.

**A tree's parts must share one transform, not one each.** Kenney's
low-poly trees are two or three primitives — a trunk and a canopy, sometimes
two canopy colours — each needing its own material and therefore its own
`InstancedMesh`. The first version drew a fresh random rotation and scale per
primitive instead of per point, and every multi-part model came apart:
trunks facing one way, canopies another. Fixed by computing one transform per
scattered point up front and reusing it across every primitive of that
species.

**The default bounding sphere is wrong for a scattered mesh, not just
imprecise.** `InstancedMesh` inherits `Mesh`'s bounding sphere, sized for the
one blade of grass at the geometry's own local origin — not the few hundred
instances spread across the farm. Left alone, that does not make culling
approximate, it makes it incorrect: the renderer culls the whole mesh against
a sphere that never moves with the instances it actually contains, so it
either never culls (the tiny sphere still overlaps the frustum near the
origin) or the whole species vanishes the moment the camera looks anywhere
else. `InstancedMesh.computeBoundingSphere()` — confirmed present in this
build's vendored r169 before relying on it — recomputes the sphere from every
instance's matrix and fixes both failure modes at once. This is the "culling
pass" the step asked for.

**The "LOD" a kit with one detail level per model can actually offer is
fewer instances, not simpler ones.** There is no low-poly-of-the-low-poly to
swap to. `rendererIsSoftware()` — the same check step 4's post-processing
budget reads before building anything, because measuring cost is not free —
gates a flat density multiplier: full counts on a real GPU, 40% of them on a
software rasteriser. It is a function declaration, hoisted, so it can be
called here even though it is written later in the file alongside the budget
it was built for; no logic was duplicated to reach it.

## 16. A walk-timing bug found landing step 8, not caused by it

Step 8's push failed CI on two long-standing tests — "planting a seed costs
coins and fills the plot" and "a ripe crop can be harvested and yields
produce" — both walk-dependent, both timing out waiting on her to arrive.
Checked against a clean pre-step-8 tree before assuming cause: the same pair
failed identically there too, 10 of 12 runs at `--workers=4` on this box's
four cores. Not a regression step 8 introduced; a pre-existing bug it
happened to surface, severely enough to be worth fixing rather than filing
under the contention flakiness this project has otherwise learned to accept.

**The cause was `frame()`'s per-tick walk cap**, `Math.min(dt, 0.1)`, written
to stop a backgrounded tab — where `requestAnimationFrame` genuinely
stops — from making her teleport across the yard on the one large-gapped
frame that fires when it resumes. That reasoning is sound for a tab that was
actually hidden. It is wrong for a tab that is simply slow: under real
four-worker CPU contention, `requestAnimationFrame` starves to a handful of
ticks a second even while the tab stays fully visible throughout, and each of
those rare ticks was still only allowed to credit 100ms of walk. A walk that
should complete in under a second was measured taking upwards of five —
past what the two tests' `expect.poll` were waiting on.

**Fixed by discounting the one gap that actually needs it, at the moment it
closes, instead of capping every tick regardless of cause.** A
`visibilitychange` listener resets the step clock exactly when the page
stops being hidden, so the next `frame()` call — which happens right away,
since that is what resuming visibility means — computes `dt = 0` for that
one tick via the same bootstrap path the very first frame already uses. No
teleport, because nothing between the hide and the resume is credited. Every
other tick, however far apart in wall-clock time, now credits real elapsed
time in full: a slow-but-visible tab catches her up to where she should be
instead of making her walk in slow motion.

Confirmed by the same means the bug was found: the targeted pair went from
2 of 12 to 12 of 12 at `--workers=4`, and a full-suite run at the same
contention went from double digits of failures (13 of 237 was step 4's own
measured baseline) to 2 of 251 — an improvement beyond just the two tests
that made this worth chasing down, since every other walk-dependent test was
paying the same tax to a smaller degree.

**The fix above then broke a different test for a related reason**, worth
recording separately because the mechanism is not the same bug wearing a
different hat — it is what fixing the first bug exposed. Mobile's "the whole
loop is playable by tapping" drives the on-screen stick with real pointer
events, waits for a plot to come into reach, then releases. Releasing is
itself a round trip — `page.mouse.up()` back into the page — and a
`requestAnimationFrame` tick can land in the gap between "reach detected" and
"stick actually let go." With the per-tick cap gone, that one tick now
credits however much real time has passed, which under contention was enough
to carry her past the plot before the release took effect: 9 of 10 runs at
`--workers=4`, tapping a "Pick a seed first" prompt over an overshot empty
tile instead of harvesting the ripe one it meant to land on.

Not a reason to bring the cap back — the cap was wrong for every walk in the
game, and this is one test's interaction with a real device correcting for
it. **Fixed in the test**: after releasing, check whether the target is still
in reach, and if not, nudge back a small fixed amount in the opposite
direction, repeated as needed. A shrink-and-flip correction was tried first
and could send her back past the plot the other way — overshoot only ever
happens moving in the direction just pushed, so the fix has to converge in
one direction, not oscillate. 15 of 15 after.

---

## 17. Water — step 9

The ask was "a pond or an irrigation channel gets an animated Fresnel-plus-
scrolling-normal-map shader", and the delivered thing is a pond with a
hand-written `ShaderMaterial`. Four decisions in it went the other way from
the obvious one, and all four were forced by something measured rather than
preferred.

**No `Water.js` / `Water2.js`.** three's own water objects get their
reflection from a second render of the scene through a mirrored camera, every
frame. This project dropped shadows twice, gated the whole post-processing
chain behind `rendererIsSoftware()` and thinned the foliage on the same
signal, all to keep the software rasteriser in CI inside its budget. A second
scene render is the one thing that budget cannot buy. The sky it would be
reflecting is already in `scene.background`, for nothing.

**No normal map.** Same reasoning that kept a photographic tileable off the
terrain in §10: it would fight the flat-shaded kit models standing around it,
and it is another file to vendor, cache and version. The ripples are three
crossing sine wavelets differentiated on paper — the surface normal is the
exact analytic gradient of the height field, not a sampled approximation —
which costs a dozen lines of arithmetic per pixel and no bytes at all.

**Banked, not dug.** The first version was a bowl sunk half a metre into the
ground, which is what a pond is. It rendered as a faint scratch on the grass:
the terrain is one unbroken sheet at `y = -0.08` across the whole farm, so
everything below that line was simply behind it, and only the couple of
centimetres of rim above the sheet ever showed. Cutting a hole to see through
is the other way and is not affordable — at 1.25 units between terrain
vertices this pond is two cells across, so the hole would be a ragged square
nothing like its outline, and making it fit means an order of magnitude more
terrain vertices on the machine class that is already the binding constraint.
Building the bank upward costs nothing, needs no terrain change, and reads
better from a camera twenty degrees above the ground, where a depression
mostly shows you the grass on its far side. Farms do build stock ponds this
way, out of their own spoil, so nothing has to be explained away.

**Moved into the dooryard.** It was first dug in the quiet north-west corner
between the farmhouse and the orchard — where a farm would put it, and it
cleared every neighbour on paper. The screenshot killed it: from this camera
the farmhouse sits at almost exactly the same bearing and half the distance,
and covered the water completely. Near the camera is also where water most
wants to be, because Fresnel is an angle and not a distance: across two metres
of nearby water the view angle swings far enough to run from sky-mirror at the
far lip to see-through at the near one, which is the entire effect. The same
pond twelve metres off is one flat tone whatever the shader does. Four props
that stood where the water now is were moved onto the bank rather than
deleted, and reeds and a log were added, because a rim of bare mud reads as a
hole.

### Three shader values that are what a render made them

- **The ripple light is not the sun.** Lighting the wave faces by the real sun
  looked right at midday and fell apart at dusk: a sun near the horizon grazes
  them, so the shading term swung nearly its whole range between one ripple
  and the next and the pond came out in hard diagonal bars. The ripple relief
  now uses a fixed direction; the sun still drives the glint and the reflected
  sky colour, which is what actually reads as time of day.
- **The reflection is pulled 30% back toward the water's own colour.** At
  midday sky and pond are close enough that this makes no odds. At dusk a
  saturated orange sky against a teal pond turned every wave crest into a bar
  and the surface looked brushed rather than wet. Real water does glitter like
  that; at this ripple scale and this screen size it just reads as stripes.
- **The specular lobe is exponent 24, not the several hundred water deserves.**
  At that sharpness this pond never glints at all: the ripples tilt about nine
  degrees, and a highlight that narrow needs a face turned two and a half times
  further to catch the sun. Widening the lobe until the slopes the surface
  actually has can reach it is what puts the sheen back.

And one that a render made necessary rather than merely better: **the body
colour is scaled by night**. Every other material in the scene is lit, so it
darkens on its own as the hemisphere light and the sun fade. A hand-written
shader keeps whatever colour it is given, and the first night render had the
pond glowing like a lit pool in an otherwise black farm.

### Where she may and may not walk

The water is blocked in `steer()` — the player-driven path — and deliberately
not in `stepToward()`, which the job queue walks in a straight line to a plot
or a pen. A queue that can be handed a target it can never reach is a farmer
stuck forever, and there is nothing to reach across the pond anyway: every
plot, gate and animal is east of the path spine. The block projects her step
out onto the bank along the ray from the pond's middle rather than refusing it,
so the component of her movement running *along* the bank survives and she
slides round the water instead of sticking to an invisible wall.

---

## 18. Animals that roam — step 10

The boxes and the icosahedron are gone. Every animal in the pen is now the
same Cube Pets glTF the character-scale table in `assets.js` already carried
a target height for — cow, chicken, dog and cat by name; sheep stands in for
`cube-pets/animal-polar`, the kit ships no sheep, and this was already
recorded as a gap before this step gave it a body. Each one is its own
`AnimationMixer` playing `idle`, `walk` or `eat`, not an `InstancedMesh`: an
instanced draw shares one clip clock across every copy, which was fine for a
sine-wave bob that could never fall out of step with itself and is wrong the
moment idle/walk/eat blending means neighbours are meant to be on different
clips at different points in them.

**Lanes, not open ground.** Five different kinds share one enclosure, and the
"simple" in "simple steering" is that there is no collision avoidance between
them — instead each kind keeps to its own band of the pen's depth (the same
`PEN_ROW_Z` the old grid used) and is free to roam the pen's full width
within it. A cow and a chicken can still end up close together at the edge of
adjoining lanes, but they can never be asked to walk through one another,
because the geometry never lets their bands overlap.

**A three-clip loop, not a wander.** Livestock cycle walk → look → eat → walk:
arrive at a random point in the lane, pause and look up, graze a while, pick
a new point. Guardians patrol: walk to one end of the lane, pause and turn,
walk back — the same shape their pre-model sine trot already had, just with a
real walk cycle under it instead of a clamped `Math.sin`. Neither reads a
seed. Nothing about the wander is asserted by a test the way the foliage
scatter's counts are (see §15), so a fixed seed would buy determinism nobody
was going to check for and Math.random is simply less code.

**State drives the pose, not just the tint.** A hungry animal — livestock or
guardian — is left exactly where it stands rather than wandering off toward
grass it cannot reach yet: nothing to graze until it is fed. This is also
now the only place in the 3D scene a player can see, without opening the
Animals tab, which of the herd needs feeding — the ones standing still.
Guardians additionally drop onto their haunches (a Y-scale of 0.55, the same
trick the old squashed box used) since the kit has no dedicated resting pose;
the scale is the one thing here still faked rather than authored.

**One material clone, not per-mesh.** Every Cube Pets model turned out to
share a single textured "colormap" material across all of its meshes — legs,
body and head alike — rather than one per part. Cloning it once per animal
instance and reusing the clone (deduped by identity, not assumed to be
one-mesh-one-material) is what lets the "she's on her way" tint recolour a
single cow without recolouring the clone(true) shares that material with —
the rest of its own herd — and it is cheaper than the naive per-mesh clone
dressFarm's static props get away with, since none of them are ever
recoloured again after they're placed.

**Softer renderers see fewer of them, not smaller ones.** `PEN_CAP` — how
many of each kind are ever drawn — now reads `rendererIsSoftware()` the same
way `FOLIAGE_SCALE` and the post-processing tier do, and for the same reason:
thirty individually animated, multi-mesh models is a real cost this project
has already had to defend its CI budget against once per system that adds
weight to the scene. There is no simpler LOD for a single-detail kit to fall
back to, same as §15's foliage — only fewer instances, not cheaper ones.

**A real bug, not a step-10 one, caught by writing this step's own tests.**
`animalIntent` in script.js — the function the 3D prompt has read since step
6 — checked `animal.state === 'ready'`. Nothing has ever assigned that value;
`animal.state` is only ever `'producing'` or `'hungry'`, and "ready" was
always the derived `animalProgress(...) >= 1` check the Animals tab computed
separately and correctly. The 3D prompt could not offer "Collect" to a ready
animal from the day step 6 shipped it — only "Feed", once the animal later
went hungry, and nothing at all while it sat there full. Confirmed with
`git log -S` against the line before it was touched, so the step responsible
is recorded accurately rather than folded into this one's own commit.
Fixed here because this is the step that finally puts a live, moving target
at the end of that path for a test to walk up to.

**What the test-writing itself found, twice.** The first version of the
walking-up-to-a-live-animal test drove her in a fixed direction and polled
from Node between drive commands. Both were wrong, independently: a straight
line missed the pen entirely, because its lane sits north of where she
spawns, not due east of it; and re-aiming every tick at full stick deflection
overshot a slow-moving target so badly under WALK_SPEED's 4.2 units/second
that the loop mostly saw her fly through REACH and out the other side.
Slowing the stick down inside a settle radius fixed the chase — and then
revealed a second problem: the round trip between "she's in reach" and "so
what does the prompt say" was long enough, and frequent enough across many
short Node-side ticks, to occasionally let the still-roaming cow wander back
out in the gap, and to starve this page's own rAF loop under the two workers
this suite runs at, which is the same class of contention the walk-timing
bug in §16 exists to defend against — a chatty enough test was found to
budge tests it had nothing to do with while it ran alongside them. The fix
was to run the whole chase as a single `page.evaluate` driven by the page's
own `requestAnimationFrame`, so nothing crosses back to Node until the
outcome is already settled — no round-trip gap, and no contention from the
test itself.

---

## 19. Crops as real models, and the market stall — step 11

The cone and the icosahedron are gone from every plot that isn't rotten.
`nature/crops_leafsStageA` and `crops_leafsStageB` cover the sprout and
seedling stages every crop shares — the same beat the 2D grid's 🌱/🌿 swap
keeps, modelled instead of iconified. From there each crop diverges into
what the Nature Kit actually ships for it, and what it ships is uneven on
purpose, not by oversight: wheat and corn each get two stage-2 models,
`...StageA`/`crops_cornStageB` for "grown but not yet ripe" and
`...StageB`/`crops_cornStageD` for ripe — a distinction the 2D grid does not
draw at all, both reading the same emoji until the progress bar underneath
says otherwise (`plotGrowthStage`, script.js). Carrot and pumpkin get one
model apiece for the whole of stage 2, because that is what the kit ships
for them; inventing a halfway carrot to match wheat's pair would be dressing
up a guess as an asset, the same call §18 made about a resting pose for the
guardians. All eight models were vendored back in step 2, anticipating this
step by name — `tools/vendor.mjs`'s own comment already read "the three
growth stages the rules already model."

**Real models needed to be told apart per plot, so the tint moved from the
tile to the crop.** The old system was two InstancedMeshes total, generic
enough that a single material colour could stand for a crop's identity
outright. Eight models, several with two materials each, is closer in shape
to the foliage species of §15 than to the old crop system — one
InstancedMesh per primitive per model, capacity PLOT_COUNT, shown or hidden
per plot per frame. Wilting used to fully replace the head's colour, because
the head had no real colour of its own to protect. A real wheat or pumpkin
model does, so wilting is now a partial lerp toward a sour tint rather than
a swap — the shape and its own texture keep reading through it.

**Rotten still has no model, on purpose.** The kit ships nothing that is a
wilted, unharvested crop of any kind, and there is no version of "which
crop" for it to distinguish — what has gone off no longer needs to say what
it used to be. The old cone and icosahedron were kept, squashed, in their
same rotten colours, covering every crop alike; a real WILT_TINT lerp exists
for the one case that still has a real look to sour, not for this one.

**The market stall is set dressing, not a destination.** `fantasy-town/stall`
turned out to be a small sub-piece — 0.365 units tall, table-height, clearly
one part of a modular assembly the way the windmill was a sail assembly on
its own. `stall-green` checked out where it didn't: one mesh, one material,
a 1 × 1.24 × 1 footprint, a real assembled stall. It stands in the dooryard
because that is where a farm's other commerce-adjacent clutter — the chest,
the crates — already was, not because anything walks her to it: the Market
tab is a flat screen with no seat in the 3D world at all, the same as
Achievements and Dream (see `field-screen` in index.html, present on Farm
and Animals, absent on the other three).

**A stray file, found while adding a real one.** `fantasy-town/windmill.glb`
was still sitting in the repo, tracked in git since step 2, orphaned since
step 7 dropped it from `KENNEY_MODELS` and never removed the file itself —
70 KB of dead weight the service worker was never even precaching, since
the manifest is generated from the same list that no longer named it.
Deleted alongside the stall-green addition, not left for a future pass to
notice a second time.

---

## 20. The keyboard plays the same game — step 12

This is the step the plan marked never-cut, and the one where the plan's own
wording had to be checked before it was followed. It called for "world-space
prompts and a genuine keyboard path through free movement, rather than a grid
of invisible buttons that no longer matches how the game is played." Two
thirds of that was right. The last third was not, and following it literally
would have shipped a regression under this step's name.

**What was actually wrong, measured.** A probe written before any code:

- Focusing plot 1 painted its flat 2D face into **the sky above the farmhouse
  roof** — the CSS grid sits at a fixed box that lined up with the field
  until step 6 pointed the camera at the horizon, and has lined up with
  nothing since. There is a screenshot of it. The rule that did this was
  added for a good reason (a sighted keyboard user should see which tile they
  are on) and had simply outlived the layout it was written for.
- The Farm tab had **twenty-one focusable controls, sixteen of them tiles**,
  all sitting between the seed bar and everything past it.
- A held arrow key **walked her 2.87 units while a plot button had focus**.
  The drive keys were bound at the window with only text fields excluded, so
  the same press both moved between tiles and moved her.

**What was not wrong: the grid itself.** The obvious reading of the plan is
to delete sixteen invisible buttons and tell a keyboard player to drive.
For a player who cannot see the canvas that is strictly worse — steering a
character around a field they cannot see, hunting for tiles by proximity, in
place of sixteen labelled plots in a stable order they can move through
directly. The grid is not scaffolding for that player; it is the interface.
So it stayed, and what got fixed is the three things above.

- **One tab stop, not sixteen.** A roving tabindex: one tile holds the stop,
  the arrows move between the sixteen, Home and End jump to the ends. Locked
  tiles cannot hold the stop, since a disabled element takes no focus and the
  grid would vanish from the tab order behind it.
- **The arrows belong to whoever is using them.** They navigate the grid
  while it has focus and drive her when it does not — which makes them mean
  one consistent thing either way, "move what I am paying attention to". A
  seed button or the prompt still keeps them driving, on purpose: clicking a
  seed and walking off to plant it is one gesture.
- **The highlight moved into the scene**, where the tile actually is.

**The marker took three attempts, and the failures are the useful part.**
Tinting the tile's soil is invisible: at this distance tinted soil against
soil disappears into the lighting. A bright patch laid flat over the tile is
invisible for a better reason — the camera sits about twenty degrees above
the ground, so a one-unit square lying on it foreshortens to a bar about
eighty pixels wide and eight tall. Rendered in hot magenta at full opacity,
purely to establish whether it was being drawn at all, it was still a sliver.
The same geometry that cost step 4 its horizon costs any flat marker its
legibility. What works is a marker that stands up: a caret on a stem, hung
over the tile, tall enough to clear a ripe corn stalk. The stem is not
decoration — the caret alone, at a height that clears the corn, floats up by
the treeline and stops obviously belonging to any one tile.

It is `MeshBasicMaterial`, so it takes no light. A focus indicator that dims
at dusk with the rest of the scene is one that stops doing its job for half
of every day.

**And the part free movement was missing: it said nothing.** The prompt
button has always carried a proper label, but a button's text changing is
silent to a screen reader unless that button happens to be focused, and it
never is while she is being driven. So walking her about — the actual game
since step 6 — told a player who could not see the canvas absolutely nothing.
A polite live region now says what has come into reach. Arrivals only:
"nothing in reach" every time she steps off a tile is chatter, and the
silence says it just as well.

---

## 21. Weather, seasons, and a UI that matches — step 13

The plan's own wording for this step was "weather, seasons, and a UI that
matches" — the last three words asking, by the same phrasing §20 opened
with, for "world-space prompts." §20 already answered that question once,
for a different feature: the DOM grid and its prompt button are the
interface, not scaffolding standing in for one. Nothing in this step
reopens that finding, so nothing here draws text in the 3D world either.
"A UI that matches" turned out to mean the day label already on screen
learning to say what season it is and whether a storm is coming — a glyph
change, not a new layer.

**The calendar was already there.** Four seasons cycling every four weeks is
just `WEEK_LENGTH_DAYS` read a second way — `SEASON_LENGTH_DAYS` is the same
seven, `SEASON_ORDER` cycles spring/summer/autumn/winter through it, and
`seasonIndex()` is the same `Math.floor((state.day - 1) / N) % length` shape
`weeksElapsed`-style helpers already use elsewhere in script.js. No new
clock, no new field on `state` — a season is a pure function of the day
already being counted for the subsidy.

**The storm was already there too.** Rather than invent a second weather RNG
for rain to key off, `stormProximity()` reads the same forecast
`updateHurricane()` already warns the player with: 0 outside
`HURRICANE_WARNING_DAYS`, ramping to 1 on the day itself. The sky's cloud
cover, the light level's dip, and the rain's own density all read this one
number, so a player who sees the sky start to grey and rain start to fall is
seeing the same three-day window the toast already told them about, not a
second forecast that might disagree with the first.

**The orchard's fall colour is real, and scoped to what the kit actually
has.** §5 records what checking the mirror found: `tree_default` and
`tree_detailed` each ship a `_fall` variant, the two pine species ship
neither. The six hand-placed orchard trees — all `tree_default` or
`tree_detailed`, confirmed by grep against `PROPS` before relying on it —
each get their fall companion loaded alongside the summer one and swap
together in autumn, which reads as one season arriving rather than six
trees on independent clocks. The instanced hillside fringe from step 8,
pines included, keeps its summer green in every season; there is nothing to
swap it to, and a fringe that greyed toward a texture it does not have would
have looked worse than a fringe that simply held its colour.

**The ground repaints; the geometry does not rebuild.** `terrainVertexColor`
already mixed grass, dirt and slope into one colour per vertex — steps 3 and
9's own function, extended with a fifth `season` argument rather than
replaced, so summer's look is exactly what it always was, reached by falling
through every seasonal branch untaken. Spring and autumn lerp a tint over
the existing mix, weighted by the same "how bare is this ground"
(`rockAmount`) the slope blend already computed; winter goes one step further
and reuses slope a second time, so snow gathers less on a scree slope than
on flat ground, which is the same physical fact steep ground already got
credit for. `applySeasonToTerrain` and `applySeasonToPondBank` repaint the
`color` attribute in place on a season change — the same "rebuild on
change, not per frame" idiom the plot tiles already use for
`buildPlotCell` — rather than reconstructing geometry that never actually
moves.

**Grass disappears in winter; trees do not.** The Nature Kit's grass tufts
have no winter texture to switch to, and a summer-green tuft standing in
snow-tinted ground would have read as a bug rather than a season. Hidden
instead, by toggling the `InstancedMesh`es `scatterInstanced` now hands back
to its caller rather than swallowing internally — a caller-visible return
value it never needed before this step. Trees, orchard and hillside alike,
keep their leaves: bare branches are what winter usually asks a tree to do,
but this kit's canopies are not built to hide, and a wall of leafless trunks
across the whole tree line was a worse trade than the small dishonesty of a
green tree in the snow. Recorded here rather than silently decided.

**The storm darkens the sky twice, on purpose, by two different paths.**
The 3D yard's `hemi` and `sun` lights are scaled by a `cloudFactor` — mostly
`stormProximity` itself, with a little `valueNoise` sampled by clock time
laid on top so the cloud cover drifts across the three warning days instead
of arriving as one flat dimmer switch. The 2D strip above the UI darkens
independently, by blending `skyColorAt`'s three gradient stops toward a flat
grey. The two were kept apart rather than driven off one shared number: the
2D sky already had a `--night` custom property doing double duty as the
star field's opacity switch (see `styles.css`), and blending storm gloom
into it would have put stars in a daytime sky the moment a hurricane got
close — caught while writing the darkening, not after a screenshot showed
it, by reading what else `--night` already drove before reusing it.

**What a test can hold onto, same question the pond and the crops already
asked of themselves:** not whether the ramp looks right — that is what the
screenshots in "Verified, not assumed" below are for — but that nothing
here is frozen. `rainDropY` gives a test the same "moving, not painted"
check `waterPhase` already gives the pond.

**A regression the full suite caught, not a screenshot.** Widening
`#dayLabel` with a season glyph pushed the topbar's `.stats` row over its
available width at a 360px viewport, and flexbox's default shrink behaviour
spread the deficit evenly across every child in that row — including the
help and mute buttons, which lost 5 of their 48px down to 43. Caught by the
mobile suite's own existing "touch targets hold up at 360px" test, confirmed
as this step's regression rather than a pre-existing one by reproducing it
against a clean pre-step-13 tree and watching it pass there. The fix keeps
the accessibility floor non-negotiable rather than shrinking the label back
down: `.mute-btn` now carries `flex-shrink: 0`, so a narrow row gives ground
from the coin and day badges — text that can afford to lose a few pixels —
before it ever touches a tap target.

---

## 22. Performance, at ten times the scene — step 14

This step's plan asked for LOD, draw-call budgeting, texture compression and
a real-phone GPU pass. What it got first was a measurement, because three of
those four are answers and nobody had yet established the question.

**How it was measured.** The counts below come from patching
`drawElements`/`drawArrays` and their instanced forms on the GL context
prototypes before the page loads, so the game is measured exactly as it
ships with nothing added to it. A second, independent instrument —
`renderer.info`, now exposed as `Farm3DScene.drawCost()` — agrees with it to
the call and to the triangle, which is the only reason either is trusted
here.

**What this box cannot tell you, stated plainly.** There is no GPU in this
sandbox. Every run is swiftshader, which means `rendererIsSoftware()` is
true, the scene starts at its PLAIN tier, and foliage, pen and rain all come
up at their reduced counts. So every *frame time* measured here — 183ms at
1280×800, 217ms and 250ms under 4× and 6× CPU throttling on a phone
viewport — describes this box's software rasteriser and says nothing
whatever about a phone. **The plan's "holds 30fps on your own phone" was not
verified and cannot be from here.** What is portable is what the scene asks
the driver to do, which is the same on every machine; that is what the
numbers below are, and what the tests hold to.

To get the counts for the settings real hardware gets, the
`UNMASKED_RENDERER_WEBGL` string is spoofed so `rendererIsSoftware()`
answers no — the same hint the scene itself reads — giving PEN_CAP 6,
FOLIAGE_SCALE 1 and RAIN_COUNT 500. Swiftshader still rasterises, so only
the counts from that configuration mean anything, not its timings.

**What was found.** One drawn frame, hardware-path settings:

| state | before | after |
|---|---|---|
| opening farm, nothing planted | 114 calls / 96,796 tris | 95 / 66,012 |
| worst case, summer | 234 / 108,684 | 216 / 79,116 |
| worst case, winter + rain at full | 233 / 69,964 | 215 / 40,396 |

Two of those rows are the finding. **Planting all sixteen plots cost exactly
zero extra draw calls and exactly zero extra triangles** — 114 and 67,442 on
an empty farm, 114 and 67,442 on a full one, identical. A cost that does not
move when the thing it is drawing changes is a cost being paid for nothing.
The cause is that crop stages hide by scaling an instance to nothing, which
leaves it in the draw: all eight stage models were submitting all sixteen
instances every frame regardless. Read straight out of the vendored `.glb`
files, the eight models are 1,924 triangles and 19 primitives per set, so
that is 30,784 triangles and 19 draw calls on a farm with nothing in it.
Capping each mesh's `count` to how far the frame actually reached — three.js
skips a zero-count instanced draw outright — gave back exactly 30,784
triangles and 19 calls, prediction and measurement agreeing to the triangle.
The instance index deliberately stays the plot index rather than being
packed down, which is what keeps `cropSpin`, the wilt tint and
`activeCropStage` all addressing the plot they mean; the saving is therefore
largest on an empty or early farm and smallest with a crop on the last plot.

The third row is step 13 paying a dividend nobody designed: winter draws
40,396 triangles against summer's 79,116, because hiding the grass under
snow hides half the farm's geometry.

**LOD: already answered, in step 8.** The Nature Kit ships one detail level
per model. The only LOD available to a single-detail kit is fewer instances,
not simpler ones, which is exactly what FOLIAGE_SCALE, PEN_CAP and now
RAIN_COUNT already do off the same `rendererIsSoftware()` signal. There is
nothing to add here that is not already there under a different name.

**Texture compression: measured, and refused.** Every texture the game ships
is a shared kit colormap: six PNGs totalling **76 KB** across the whole
game, inside a 1.8 MB asset set whose weight is geometry, not pixels. A
KTX2/Basis transcoder is several hundred kilobytes of WASM and JavaScript —
*larger than the entire payload it would compress* — and would need the
build step this project deliberately does not have (decision 01). Compressing
76 KB by adding 200 KB is not an optimisation. Recorded as declined with the
number, not skipped quietly.

**What the scene actually costs, and whether that is a problem.** 216 draw
calls and 79,116 triangles in the worst state the game can reach. For any
real GPU, including a mid-range phone, neither figure is near where trouble
starts. The honest conclusion is that this scene was not draw-call bound or
triangle bound before this step and is not after it; what it had was one
unconditional cost, now conditional. The frame budget from step 4 remains
the thing that copes with a machine that genuinely cannot keep up, and it
still has the last word.

**So the lasting deliverable is the instrument and its ceiling.** Today's
numbers being fine is not a property that stays true by itself — step 16
adding thirty props, or a later hand at the foliage un-instancing something,
is exactly the regression nobody notices. `Farm3DScene.drawCost()` makes the
cost askable, and three tests hold it: a ceiling on the worst case (260
calls, 100,000 triangles — above both paths with room, tight enough that
putting the crop instances back would breach it), the conditional-cost
property that was broken here, and that a farm behind another tab draws
nothing at all. That last one is not a micro-optimisation: it is the
difference between a phone spending its battery on a 3D scene nobody is
looking at and not. `renderer.info.autoReset` had to be turned off and reset
by hand in `frame()` for any of it to be true at the composer tiers, where
the renderer's own per-`render()` reset would otherwise have reported a
frame's cost as the three calls of its last fullscreen pass.

**The four-worker stress, and what it actually showed.** The plan's "done
when" for this step names it, so it was run — and then run again against a
clean pre-step-14 tree, because a stress run's failures mean nothing until
you know what the same stress does to the same box without your change:

| full suite, `--workers=4`, no retries | failed | passed |
|---|---|---|
| clean tree, step 13 as shipped | 12 | 256 |
| with step 14 | 6 | 265 |

Every failure in the step 14 run was a timeout or a timing assertion, and
the two most incriminating — `crops, modelled`, which exercises the exact
instance counts this step changed, and the farmer's walk cycle — **fail on
the clean tree too**. So they are the four-worker contention this project
has been documenting since step 8, not a regression. Four workers on this
box with no GPU is past what the environment sustains; CI itself runs the
default worker count with one retry, which is the number that has to be
green, and is.

The step 14 run failing half as often as the clean one is consistent with
30,000 fewer triangles a frame leaving more CPU for everything else, since
on the software rasteriser every one of those triangles is main-thread work.
That is stated as consistent-with rather than proven: variance this deep
into contention is large, and one pair of runs is not a measurement of an
improvement in flakiness. What the pair does establish is the direction of
blame, which is what it was run for.

---

## 23. Tests and the playtest bot, re-armed — step 15

Three things were asked for here. Two of them had already happened, and
saying so is more useful than doing them twice. The third was true, and
considerably worse than the plan knew.

**"Rebuild the Playwright suite around free movement."** Already done, not
as a rebuild but as a habit: every step since 6 brought its own tests for
its own mechanic as it landed — the stick, the keys and the prompt in step
6, roaming animals in 10, modelled crops in 11, the keyboard's own path
through the game in 12, seasons and rain in 13, what the scene costs to
draw in 14. There is no separate pile of old-mechanic tests waiting to be
replaced, because none was ever allowed to accumulate. Rebuilding working
tests to satisfy the wording would have been churn, and §20 already
established what this project does when a plan's instruction and the code
disagree.

**"Redesign the accessibility test story around the reachability
prompts."** Step 12 did this, and §20 records it: the roving tabindex, the
arrows belonging to whoever has focus, the marker drawn on the real tile,
and the live region that finally gave free movement a voice. The six older
accessibility tests still describe the game as it is played now — plots
are still labelled buttons, a crop can still be planted from the keyboard
alone — so they stayed.

**"Update `tools/playtest.js` to drive a walking character instead of
tapping a grid."** True. And what looking found was not a bot testing the
wrong mechanic — it was a bot testing *nothing at all*, and saying so in
the affirmative.

`.plots-grid` has been `pointer-events: none` since step 6; that is the
whole reason the camera could turn to the horizon (§13). The bot drove the
farm with real mouse clicks on those tiles, every one wrapped in
`.catch(() => {})`. So every click went through to the scene behind the
grid, did nothing, threw nothing, and was swallowed. Run for eight steps,
the bot's verdict was:

```
relaxed #1  day 1  coins 60  earned 0  harvested 0  plots 8
farmer  #1  day 1  coins  0  earned 0  harvested 0  plots 8
hard    #1  day 1  coins 10  earned 0  harvested 0  plots 8

NO PROBLEMS FOUND
```

Not one seed planted, not one crop harvested, not one coin earned, not one
plot unlocked, on any tier — and a clean bill of health, because **a farm
that nothing happens to cannot break an invariant.** The animals column
was the tell that something still worked: those are ordinary DOM buttons,
which is why they alone kept being pressed.

The fix is the one the suite had already found for itself: activate a tile
the way a keyboard does, through the element's own handler, rather than
with a mouse press that now lands on the scene. Same call and same reason
as `tapPlot`. On top of that the bot now also plays the mechanic step 6
actually shipped — driving her by hand and taking whatever the prompt
offers when she arrives somewhere — because no sweep of tiles reaches
that, and a fuzzer's whole value is being somewhere no scripted path
thought to go. After it:

```
relaxed #1  day 2  coins 38  earned 156  harvested 36  plots 10
farmer  #1  day 1  coins 13  earned 144  harvested 24  plots 8
hard    #1  day 1  coins 30  earned  72  harvested 18  plots 8
```

**The part worth keeping is the guard, not the fix.** A fuzzer that stops
reaching the game reports no problems, which is indistinguishable from
good news — that is the failure mode, and it will recur the next time the
UI moves under it. So the bot now holds an invariant about *itself*: a run
that ends without a single crop in the ground has not exercised the loop
it exists for, and says so instead of printing a row of zeroes nobody
reads. Getting a seed into the ground is the signal rather than harvesting
one, deliberately — planting is the first thing the loop does and happens
at any run length, while a harvest also needs the crop to grow and the
farmer to walk back to it, which a twenty-second run can honestly miss. A
watchdog that cries wolf on short runs is one nobody reads either. Checked
both ways: it fires on the broken bot, and is silent on the fixed one.

What this step deliberately did **not** do is put the bot in CI. It is a
nondeterministic fuzzer that plays for minutes; CI already sits at about
fourteen minutes against a twenty-minute budget (see `ci.yml`, and the
step 7 run that was cancelled mid-stride at 10.3). Adding a fuzzer to that
buys flaky failures rather than coverage. The liveness check is the guard
appropriate to a tool a person runs on purpose.

One thing fixed in passing: the launcher's `executablePath` was hardcoded
to this sandbox's Chromium, so the tool ran here and nowhere a contributor
would run it. It now reads `CHROMIUM_PATH` and otherwise takes Playwright's
own browser, the same escape hatch `playwright.config.js` already uses.

### The flake that took CI down, and what was actually wrong with it

Step 15's own push went red, on a test it had not touched: *a keyboard-only
player can plant and harvest without touching the plot grid*, step 12's
acceptance test. It lost its attempt and its retry, which is how a
one-in-three flake eventually spends a CI run. It had been failing on a
clean tree since at least step 13 — noticed then, attributed to contention,
and left. Leaving it was the mistake; a step called "tests, re-armed" is
where that debt comes due.

Three distinct faults, each found by measurement rather than by reading:

1. **Reading a position that was still moving.** It held ArrowUp, waited
   *in the page* for a tile to come into reach, then released the key and
   asked *from Node* what that tile was. She kept walking for the width of
   that round trip, frequently past the tile the wait had just seen, so
   `reachable()` returned null and the next line read `.intent` off
   nothing. Exactly the race §18's roaming-cow test was rewritten for.
   Fixed by stopping first and looking second.
2. **Walking at all was the wrong default.** The replacement pushed the key
   in short bursts and checked between them — better, and still wrong,
   because under contention rAF starves to a few ticks a second while
   `advanceFarmer` still credits real elapsed time (deliberately: see the
   visibility-handler note in scene.js). One starved frame can carry her
   most of the way across the farm, so a version that always walked first
   overshot the field entirely. She spawns within reach of a tile — the
   live-region test above turns on precisely that — so it now looks before
   it walks, and usually never moves.
3. **A single keypress is not guaranteed to land on anything.** Under the
   same starvation a press can arrive while she is mid-stride between one
   job and the next and find nothing to act on. `worked()` looked like the
   fix and is not — it waits for the action queue to drain, and immediately
   after a press that queue is still empty because the press has not been
   handled, so it returns at once having proved nothing. What works is what
   a person does: check, and press again if nothing happened. The check
   comes before the press, so the extra presses cost nothing when the first
   one worked.

Measured at four workers, twelve repeats, which is the load that shows it:

| | failed | passed |
|---|---|---|
| as it stood | 4 | 8 |
| after fault 1 fixed | 2 | 10 |
| all three fixed | **0** | **36** (three runs) |

At the worker count CI actually uses it is ten of ten, about five seconds
apiece. The test is also marked `test.slow()`, because it honestly is —
a plant, a growth and a harvest, each waiting on the farmer rather than a
stopwatch — and was being guillotined at the default thirty seconds
mid-harvest, which was the second of the two ways it failed rather than a
separate bug.

---

## 24. Ship — step 16

The last step, and mostly a matter of making the writing catch up with the
game. Two things were found by looking rather than by assuming they were
fine.

**The README described a game that no longer existed.** It said, in the
paragraph introducing the whole 3D half: *"Tapping a plot sends her there,
and the crop is worked when she arrives rather than when you tap."* That has
not been how this game works since step 6 — `.plots-grid` is
`pointer-events: none`, and the field is driven and acted on through the
prompt. It is the same staleness the playtest bot had in §23, in prose
instead of code, and it had sat at the top of the file for ten steps.
Three other claims went with it: "tap a ripe plot to harvest"; a promise of
"a high-contrast focus ring" on plots, which step 12 replaced with a marker
drawn in the scene; and a phone layout that "reflows from a three-column
field in portrait to six columns in landscape", which is a leftover from the
2D game — `.plots-grid` is a fixed four columns with no landscape rule at
all, checked before it was rewritten rather than after. What replaced them
describes driving, the prompt, the pond, the seasons, the rain, the modelled
crops and animals, the one-tab-stop grid and the reachability live region.

**A cross-device look, at six configurations.** Desktop, phone, landscape,
360px, plus autumn and winter on the large screen, each mid-game with a
worked farm rather than an empty one. No console errors anywhere, no
sideways scroll anywhere, and draw costs between 144 and 150 calls — well
inside §22's ceiling, and a reminder that winter is the cheapest season to
draw (29,364 triangles against summer's 47,252) because the snow takes the
grass with it.

That pass found one real blemish, and it was step 13's doing: the season
glyph had made the day badge wide enough to fold "Day 10" onto two lines
inside its own pill on a narrow phone. The first fix — letting the whole
stats row wrap — worked and was worse, because at 360px it spent an entire
extra topbar row and pushed the farm further down the page, which is the
opposite of what a small screen needs. What shipped instead is a notch off
the badge's own font and padding below 480px, so the row stays one row and
the label stays one line. Both versions were screenshotted before choosing;
the mobile suite's touch-target test was re-run afterwards, since the last
time this badge changed width it cost two controls their 44px floor (§21).

**What ships, and what does not.** CI green, Pages deploying on every push
to `main`. The live site itself could not be fetched from this sandbox —
`giorgijv.github.io` is outside what the egress policy in §1 allows, the
same wall that shaped the asset pipeline in the first place — so
"deployed" here means the deployment ran and succeeded, not that the page
was loaded and looked at. And the phone frame rate from §22 remains
unverified for the same reason it was then: there is no GPU here to measure
one on. Those are the two things a person with a phone and a browser can
confirm in a minute and this environment cannot confirm at all.

---

## 25. A post-ship bug hunt, and two real flakes it found

Asked, after step 16, to go looking for bugs the shipped game might still
have. Two rounds of scripted exploratory testing — the playtest bot across
all three tiers plus its stress phase, then fifteen hand-written scenarios
covering game-over and restart, the dream-home ending, rotten crops, raids,
a mid-game difficulty switch, a corrupted save, rapid tab switching,
achievements, a hurricane against a Large Barn, buying every upgrade and
selling every good, affordability at zero coins, feeding a dog, the
save-download round trip, and a wilting-but-not-rotten harvest.

**Seven apparent findings, all of them the test scripts' own bugs, not the
game's — proven, not asserted.** Each was chased down and reproduced clean
once fixed, the same discipline as every "verified, not assumed" entry
above: a missing `page.on('dialog', ...)` handler read `restartGame`'s
`window.confirm()` as declined; two scenarios read state right after a tap
without waiting on the walk-to-work queue, the exact race §18's roaming-cow
test and §23's keyboard test were both rewritten for; a `spoilsAt` was set
in seconds where the game stores milliseconds, aging a crop a thousandfold
in an instant; and a rapid loop of DOM clicks with no wait between them
silently dropped several — confirmed a test artifact by calling `sellAll`
directly and by re-running the same clicks one at a time with a wait, both
of which sold everything correctly.

**The full suite, re-run clean, surfaced two further flakes — real ones,
just older than this bug hunt.** A `--workers=4` run of the shipped tree
failed two tests neither the exploratory pass nor CI had ever caught.
Checked against the step-12 tree, from before this overhaul's last four
steps, before either was touched: comparable failure rates on both (2–3 in
23 repeats each), which is what pins them to code that predates this
session's work rather than to anything it shipped.

- *`harvesting and replanting never leaves the old crop's model standing`*
  read `stageAt()` — the 3D scene's own instance matrices — with a bare
  `expect()` immediately after a mutation. The save updates synchronously
  inside `runPlotIntent`; the mesh only catches up on `syncPlots`' next
  drawn frame. Fixed by polling `stageAt()` the same way the save read
  beside it already was. 25 of 25 afterward, up from roughly 1 in 8.
- *`the offer keeps up with a change of seed`* took longer to place: the
  bare-`expect()` explanation didn't fit, since `toHaveText` already polls
  for five seconds and still never saw the update. Instrumented instead of
  guessed at — a try/catch around the failing assertion that dumped
  `reachable()`, the prompt text, and the frame budget's own tier and EMA
  on failure — and every capture showed the same shape: `reach: null`,
  `quality: 0` (already stepped down to PLAIN), an EMA of 300–380ms against
  a 55ms budget. She had drifted out of reach entirely. The cause was
  `driveUntilReachable`: a `page.waitForFunction` resolving in-page,
  followed by a *separate* `drive(0, 0)` round trip to actually stop her —
  and `advanceFarmer` credits real elapsed time to a starved frame by
  design (see scene.js), so under the contention the diagnostics had just
  shown, she kept walking for the width of that round trip and overshot.
  The same race as the keyboard test in §23, reached this time through the
  stick. Fixed the same way: the wait and the stop happen inside one
  `page.evaluate`, driven by the page's own `requestAnimationFrame`, so
  nothing has to survive a trip back to Node in between. A second test in
  the same describe block, `the offer follows her, and goes away when
  nothing is in reach`, turned out to share the identical shape for the
  opposite condition (waiting for reach to become null rather than
  non-null) — found by re-running the whole block under heavy repeats
  rather than declaring the one fix finished, and folded into the same
  helper rather than patched separately. 271 of 271 at CI's own worker
  count afterward.

Both fixes were measured before and after, not just written and trusted:
the failing rate under contention, then the same command clean, then the
full suite at CI's actual settings — the bar that matters, since 4 workers
on this box's 4 cores with no GPU is past what it sustains and both step
14's and step 15's addenda already say so.

---

## 26. A road and a car at the market — a post-ship addition

Asked for, after ship: a route and cars at the market, where the farmer
sells the harvest. Scoped down on the way in, the same way §21's "a UI that
matches" was — pure set dressing beside the stall, nothing that drives or
is driven, matching what the stall itself already is (§19's own words:
"nothing in this game ever walks her to it, since that tab has no seat in
the 3D world at all"). A road with traffic on it, or a delivery mechanic
with its own timing, would be a different, much larger ask than what a
market stall standing alone in the grass was actually missing.

**Neither kit already vendored has a road or a vehicle.** Checked before
being declared, the same way every gap in this document has been: probed
against the pinned mirror rather than inferred from a kit's name.
`city-suburban` and `fantasy-town` were the two candidates that sound like
they might, and neither does. What exists, at this same commit, is a
dedicated `city-roads` kit (`road-straight`, `road-bend`, `road-crossroad`,
`road-split`, `road-end`, each exactly 1×0.02×1 — the Nature Kit's own
1-unit grid, with no conversion needed) and a `car` kit (`sedan`, `taxi`,
`van`, `truck`, `delivery`, `tractor`, `police`, `ambulance`, `firetruck`,
and more, each roughly 1,900–2,300 triangles across five or six primitives).
Both need the same `Textures/colormap.png` atlas pattern as `survival` and
`fantasy-town` already do.

**Placement:** a three-tile pull-in off the dooryard's open south-east
corner — `road-straight`, `road-straight`, `road-end` capping the far
side — with a parked `car/sedan` at the near end, beside the stall. Nothing
else stood there; the dooryard's own props (the pond, the chest, the
barrels, the stump) all sit west of the stall, and `FARM_SOUTH`/`FARM_RIGHT`
leave the flat ground east and south of it genuinely empty.

**The car's rotation was chosen by rendering it, not by guessing a plausible
number.** Six candidates — nose-on, both broadside directions, rear-on, and
two arbitrary diagonals — were screenshotted side by side from the same
follow-camera angle a player actually gets. Broadside read best in both
directions; only one of the two also pointed the car's own nose back down
the road it arrived by rather than into the crop fence behind the stall,
which is the one that shipped. The three-tile road itself was confirmed the
same way, from three separate camera positions including a drag-orbit, to
be one continuous run rather than a visible seam at the join between the
two kit pieces.

**Cost:** nine more draw calls, on the order of 2,300 more triangles — a
car's five or six primitives plus three single-primitive road tiles.
Checked against §22's instrument rather than assumed trivial: 90 calls and
37,506 triangles measured with these added, against a 260-call,
100,000-triangle ceiling that already had room to spare. `sw.js`'s
`CACHE_VERSION` bumped for the two new kits.

---

## 27. The scale pass — a bigger farm, honest sizes, and walls that stop her

Asked for, after ship, in one sentence with three demands in it: enlarge the
playing ground, make the farmer and the environment adequate relative to
each other ("now the farmer is much larger than the house"), and stop her
walking through house walls and trees.

**The complaint was right, and the measurement is worse than it sounds.**
The farmer is scaled to 1.45 units. The farmhouse was placed at `h: 2.3` and
the barn at `h: 2.5` — 1.6 and 1.7 times her. She was not literally larger
than the house, but she stood two-thirds the height of her own front door,
which is what the eye reports as "larger". Measured, not eyeballed: every
figure in this section came from loading the model through `assets.js` in a
real page and reading its `Box3`.

**The cause was recorded in this document before the symptom was.** §14 and
the `PROPS` comment both explain that buildings had to be sized by *width*,
because "a 1.3 × 0.83 model asked to stand 3 units tall comes out 4.7 wide,
and put the barn through the pen". That constraint was real. What it was
actually measuring, though, was that the farm was too small — 15.2 by 16.2
units — not that the buildings were too big. So the ground had to grow
before the scale could be fixed, which is why one request had three parts.

### What changed size

| | was | now | against a 1.45 farmer |
|---|---|---|---|
| flat farm | 15.2 × 16.2 | 25.3 × 25.5 | 2.6× the area |
| farmhouse | 2.30 tall | 4.80 (7.5 × 6.0 footprint) | 3.3× |
| barn | 2.50 | 5.60 (9.0 × 5.6) | 3.9× |
| orchard trees | 2.6–3.1 | 4.2–5.0 | 2.9–3.4× |
| orchard pines | 3.2–3.4 | 5.8–6.2 | 4.0–4.3× |
| hillside fringe | 2.1–3.6 | 3.6–6.6 | — |
| market stall | 1.24 (authored) | 2.50 | 1.7× |
| pond | 2.7 × 2.3 | 4.3 × 3.9 | — |
| survival props | 0.25–0.46 (authored) | 0.5–1.7 | — |
| pen | 2.1 × 4.4 | 3.0 × 5.8 | — |
| camera | 3.9 up, 9.2 back | 4.8 up, 14.0 back | — |

Two rows of that table have since been overtaken, and it is left as it was
written because it is the record of what that pass did. The **farmhouse** is
gone: §39 pulled it down and the stable stands on its footprint at 4.4 tall,
which is 3.0× the farmer — it inherited the site and, near enough, the
ratio. The **pen** is gone with it; the livestock stands in the stable's
stalls, on a floor 4.39 × 5.10. Anything reading this table for a *current*
figure wants §39 for those two and this table for the rest.

Two of those were not in the request and are here because the same ruler
condemned them. The **market stall** at its authored 1.24 was shorter than
the farmer, so she could not stand under her own awning. The **pond**, at
two and a half metres across, was a puddle beside a seven-metre house — the
last thing in the dooryard still at doll's-house scale. Enlarging it meant
moving six dooryard props that were standing where the water now is, which
is what the "nothing is standing in the pond" test exists to keep true. The
`sedan` and the Cube Pets animals were checked against the same ruler and
left alone: a 1.3-unit car roof just under a 1.45-unit farmer's head is
correct, and the chicken at 0.4 is a chicken.

The **road** was widened from one lane to two at the same time, for a reason
that only became visible once everything else was right: the tiles are a
metre square and the sedan is 1.5 across, so §26's single-lane strip was
narrower than the car standing on it. With a real road under it the car's
rotation stopped being a judgement call — it faces along the lane, which is
what §26's broadside compromise was reaching for when there was no lane to
face along.

**Things that had to move with the ground**, each because it was derived
from a number that changed: the terrain mesh (`TERRAIN_HALF` 30 → 46, and
`TERRAIN_SEGMENTS` 48 → 72 so the vertex spacing stayed near 1.25 rather
than stretching the same grid over half again the distance), the fog (16/34
→ 30/64, which had begun *inside* the farm), the camera's far plane (100 →
200) and the sky dome (80 → 130, which the terrain had grown past), the
orbit controls' `maxDistance` (14 → 26), the foliage counts (scaled by area,
or the grass would have thinned to two-fifths of what §14 tuned), and the
paths.

**One thing that had to stop moving with it.** Rain was scattered over the
whole farm; at 25 units across, against a default shot holding about ten of
them, most of the drops were being paid for behind the barn. The rain box is
now drawn around the camera's own subject instead — same count over less
ground, which is also why the rain did not thin out when everything else
grew.

**A hillside pine grew in front of the lens.** Not a rule that existed
before, because it did not need to: the camera used to sit 1.6 units past
the southern fence, barely into the terrain's transition band, where the
ground has not risen enough for the hillside scatter's own height test to
admit a tree. Pulling the camera back to five units out put it in the middle
of that band, and the first render after the enlargement had a pine a unit
in front of the camera hiding half the farm. Fixed by excluding a disc of
the orbit controls' own `minDistance` around wherever `camera.position`
actually is — read off the camera rather than recomputed from `CAM_BACK`, so
it tracks the shot rather than what the file last said about it.

**The farmhouse was not rotated, and that was checked rather than assumed.**
Standing next to it, the east face reads as a blank gable in a screenshot,
and the obvious conclusion is that the door faces the wrong way. Rendering
the model at all four quarter-turns, and then the shipped rotation from due
east, showed the door and both windows already facing the field: what looks
blank is the raking camera angle plus the farmer standing in front of the
door. Nothing changed.

### Collision

`BUILDING_CLEARINGS` — two hand-written circles that kept grass out of the
buildings — is gone. Its replacement is `SOLIDS`, built by measuring each
prop's `Box3` *as it lands in the scene*, and used for both jobs: the grass
exclusion and the farmer's collision. A hand-written footprint is a second
copy of a number that is already in the model file, and the old circles
(r = 1.7 and 1.9) were exactly the kind of copy that goes quietly wrong —
they were already too small for buildings a third of the present size.

Two shapes, because two questions are being asked. A building, a stall or a
car is a **box**: its footprint is its bounding box, and walking into one
should feel like a wall. A tree is a **post** — the trunk stops her, the
canopy does not, because a farmer who cannot stand under her own apple tree
is a farmer in a maze. The trunk radius is 0.085 × the tree's height, which
is measured: sampling each kit species' geometry below knee height gives
0.086 of model height for `tree_default` and 0.069 for the pine.

Because `SOLIDS` is filled by the props arriving, the foliage scatter now
waits on them. That ordering is the price of having one source of truth
instead of two, and it is cheap: measured at 2.7s to the footprints and 3.7s
to the last grass tuft, against 2.5s for the scene itself.

**Collision applies to the job queue's walk as well as to the stick**, which
is where this parts company with §17's pond. The pond is deliberately left
out of the queue's path, because a queue given a target it cannot reach is a
farmer stuck forever. The same argument would apply here — but "she does not
walk through walls" is a promise to the player, and one that lapses whenever
she is on an errand is not a promise. What makes it safe is that nothing
solid stands in the yard, in the pen, or on the ground between them, and
there is now a test that sweeps that whole rectangle and holds it.

**Two collider bugs, both found by the tests and neither by reading the
code.** They are worth recording because they share a root that is not
obvious.

`advanceFarmer` credits the real elapsed time to a starved frame on purpose
(§16). On four contending software-rendered workers that means a single
frame can ask for a step several units long — and every textbook collision
resolver quietly assumes steps shorter than the things they hit.

1. *Ejected out the back of the barn.* The first resolver pushed the
   destination out through whichever face was nearest. A long step that
   landed past the middle of the building found the far face nearer, and put
   her down outside the back wall. Reported by the test as "expected < 7.39,
   received 13.26" — which is `barn.maxX + BODY_RADIUS` to the centimetre.
2. *Pinned to a tree for good.* The fix for (1) was a swept test against the
   whole step. It held for boxes and broke trunks: a farmer already standing
   on a trunk's rim has the nearest point of her next step at its own start,
   so every frame discarded the entire step. She stood at (−4.02, −6.79),
   0.648 units from a trunk with a 0.65 rim, for twenty-five seconds. This is
   the exact failure §17 refused to risk on the queue, arrived at from the
   other direction.

The fix for both is that steps are now short by construction:
`moveWithCollision` cuts any step into pieces of at most 0.25 units — under
the narrowest trunk's 0.61 rim, over a normal frame's 0.07, so the loop runs
once in the ordinary case — and every move she makes goes through it. The
box resolver keeps its swept test, which is strictly more correct than
nearest-face; the trunk resolver went back to the pond's plain radial push,
which cannot stall.

### What this cost, measured

§22's instrument, re-run on the worst case the game can reach:

| | before | after |
|---|---|---|
| software path (what CI runs) | 168 calls, 44,992 tris | 174 calls, 48,426 tris |
| full density, no post-processing | 216 calls, 79,116 tris | 223 calls, 57,530 tris |

Both still clear the 260-call, 100,000-triangle ceiling with room to spare,
so the ceiling is unchanged. While re-measuring, a claim in that test's own
comment turned out to be wrong and has been corrected: it read as though the
ceiling covered "real hardware" generally, and it does not. With bloom and
SSAO on, the same worst case measures **479 calls and 121,381 triangles** —
over the ceiling — because SSAO gets its occlusion by rendering the scene a
second time, so any tier with it on costs about twice the scene by
construction. The ceiling covers the density dimension, which is where a
regression would come from; the post-processing dimension has its own
governor in §22's frame budget, and CI cannot reach that tier at all because
this box has no GPU. (The 479 figure was taken by forcing both switches
locally, not from a run that ships.)

### One more race, found by CI and not by this box

The first push of this work went red on a test nothing here had touched:
"the crop is picked when she arrives, not when the plot is tapped", failing
on both the attempt and the retry, once reporting the harvested inventory
and once the emptied plot. Both are the same thing — she had already
finished the walk before the assertion ran.

**Checked before being attributed, the same way §25's flakes were.** The
window in which "nothing has happened yet" is true is the length of her walk
to plot 0, and that was measured on both trees, ten runs each: 1.0–1.2
seconds before the enlargement and 1.0–1.2 seconds after. (The frame *count*
dropped from nine to seven, because each frame now carries slightly more
work — but the wall-clock is identical, which is exactly what crediting real
elapsed time to a starved frame means.) So the race is not this pass's
doing. It is a test that asked three separate questions over three Node
round trips inside a 1.1-second window, and a loaded CI runner is entirely
capable of taking longer than that.

Fixed at the root rather than padded: the click is now dispatched from
inside the page and all three answers read in the same synchronous turn, so
the window is not narrowed but closed — the walk cannot advance until the
next animation frame.

### Known gaps, still

- The barn is still `city-suburban/building-type-b` — a second suburban
  block, not a barn. Making it four times the size has, if anything, made
  that read more clearly. The mirror has no barn and no silo in any kit
  (§14), and that is unchanged.
- The hillside fringe still keeps its summer green through autumn (§21).
  There are 48 of those trees now rather than 26, so the scope cut is
  proportionally larger than it was.
- `tree_detailed`'s canopy starts low enough that the measured "below knee
  height" radius (0.377 of a 1.33-unit model) is canopy, not trunk. It gets
  the same 0.085 × height figure as the others, deliberately: brushing past
  low branches should not stop a farmer.
- Frame rate on a real phone is still unmeasured here, for the reason §22
  gives — this box has no GPU. What is measured is what the scene asks the
  driver for, which is the part that means the same thing on every machine.

---

## 28. Making it look like somewhere — the graphics pass

Asked for, after the scale pass: better graphics, and a more realistic
farmer and farm.

The largest wins here were not new features. Three of the four were defects
in data the game had been loading correctly and rendering faithfully for
twenty-seven sections — the kits describe themselves wrongly, three.js
believes them, and the result had been reviewed by eye and accepted more
than once. Reading the glTF JSON took ten minutes and found all three.

### What the files were actually saying

**Every Nature Kit material declares `metallicFactor: 1`**, with no
metallic-roughness texture and a plain coloured base. That is not a
description of metal; it is a default nobody overrode. It is also ruinous,
because a fully metallic surface has no diffuse response whatsoever: with no
environment map to reflect, every tree, bush, tuft of grass, log and rock in
the game was lit by one broad specular lobe and nothing else. That is why
the orchard read as a row of near-black blobs and the grass as dark spikes.
Rendered side by side at 1 and at 0, the same `leafsGreen` goes from murky
bottle-green to the sage its base colour actually is.

**Every Nature Kit colour is a pastel of the thing it is called.** glTF
defines `baseColorFactor` as linear; this kit's numbers are the sRGB values
written straight into the linear slot. It is diagnosable from the material
names alone, with no appeal to taste:

| material | as loaded | corrected |
|---|---|---|
| `colorRed` | `#f19398` pink | a red |
| `dirt` | `#f2be9e` peach | a brown |
| `woodBark` | `#f2be9e` peach | a brown |
| `stone` | `#ddf2f5` near-white | a grey |
| `corn` | `#fbdfa8` cream | a corn yellow |

A material called `dirt` that is the colour of a peach is not a stylistic
choice.

**The characters declare `KHR_materials_unlit`**, so `GLTFLoader` correctly
gives them a `MeshBasicMaterial`. Correct to the letter of the file, and
wrong for a game with a day/night cycle: the farmer took no light at all.
She stayed noon-bright through dusk and midnight, ignored the sun every
other object answers to, and — once there were shadows — could neither cast
one nor receive one. She is the thing the player looks at most and she was
the only thing in the scene not lit by the scene. Rebuilt as a standard
material carrying the same texture, which is what puts her in the same world
as her own cows.

All three are corrected once per parse in `assets.js`, before any clone is
handed out, so every placement and every `InstancedMesh` gets the corrected
version. They apply on **every** path, including the software rasteriser CI
runs — which is why the low-end look improved as much as the high-end one.

### Shadows, on the third attempt

§9 and an earlier step both tried shadows and both abandoned them on
measurement: even one 512px caster with nothing receiving cost an unrelated
test its timing window under contention. Both measurements were taken on the
software rasteriser — which is what CI runs, and what nobody plays on.

The scene already answers that question separately for the two kinds of
machine. `rendererIsSoftware()` gates the post-processing chain, the foliage
density, the pen's head count and the rain; a shadow map is the same sort of
cost and now sits behind the same gate. On the software path nothing changes
at all — the map is never enabled, never rendered, never sampled, and both
earlier measurements stand untouched. There is a test asserting exactly that.

One 2048 map, `PCFSoftShadowMap`, an orthographic box of half-extent 22 over
the whole farm — about 2.1cm a texel. Three things had to change with it:

- **The sun had to move out.** It sat 9 units from its target, which is
  irrelevant to a directional light's shading and fatal to its shadow
  camera: anything further from the target than the light itself falls
  behind the near plane and stops casting. That was most of the farm. It is
  pushed to 60 along the identical direction.
- **The sun had to come down.** The arc put midday at about 75° — roughly
  where the real one goes, and fine while nothing cast, since elevation only
  changed how square-on the light struck each face. With shadows it lays
  every shadow underneath the thing casting it, so at the hour the player
  sees the farm most there was nothing to see. Flattened to a peak near 55°
  and leaned south, behind the default camera's shoulder, so lit faces turn
  toward the player and shadows run away up the field.
- **The fill had to come down and the key up.** With no shadow and no
  occlusion, ambient was the *only* light on every surface the sun did not
  face, so a wall in sun and a wall in shade differed by very little. The
  hemisphere drops from 0.85 to 0.58 and the sun rises from 1.15 to 1.75;
  the night floor is re-derived to land on 0.22, exactly where it was, since
  turning the ambient down is a daylight decision and at night there is no
  sun to take over.

### The sky was blown out on two of the three tiers, and had been for ages

`Sky.js` ends its fragment shader with `#include <tonemapping_fragment>`,
and **three.js compiles that chunk out when rendering into a render target**
— on the reasoning that a composer chain will tone-map at the end. This
chain deliberately does not: §10 chose `GammaCorrectionShader` over
`OutputPass` precisely so ACES is not applied to the whole image.

So on the direct path the sky was tone-mapped and looked right, and on both
composer tiers Sky.js's unclamped Preetham radiance went into the buffer raw
and clipped to flat white. The same pixel, measured:

| | before | after |
|---|---|---|
| direct path (what CI and every screenshot use) | (210, 222, 227) | (219, 228, 233) |
| composer path (what a real GPU gets) | **(255, 255, 255)** | (214, 225, 229) |

It had been that way since the composer was added, and survived because the
direct path is the one every software-rendered screenshot uses. The fix is
to give the sky three.js's own ACES curve inside its own shader, under
private names so the renderer's copy cannot collide with it, and turn
`toneMapped` off so it cannot be applied twice. The two tiers now agree to
within 5/255, and the direct path is preserved to within 9.

### Wind

The farm was completely still: a photograph of a field. Displacement is
proportional to each vertex's height above its model's origin, which is what
makes it read as bending rather than sliding — and it is why the *trunk*
materials are on the list, because bending only the leaves slides a canopy
off its own tree. Phase is sampled from world position, through
`instanceMatrix`, so neighbours lean together and 540 grass tufts do not
beat in unison. Strength reads the same hurricane forecast the rain does, so
the air gets restless in the days before a storm.

Verified as motion, not assumed from the code: with the day phase pinned and
wind strength forced to 0 against 9, **37.4% of the pixels in the orchard
band change**. The band deliberately excludes the pond, whose shader
animates on its own clock and would have proved nothing.

### Two smaller things

**Per-instance colour variation on the scatter.** A field where every blade
is the same colour is the giveaway that a computer put it there. Each
instance is jittered on the same deterministic rng everything else uses, so
today's screenshot still matches tomorrow's.

**Ground grain in the fragment shader.** `buildTerrain` mottles vertex
colours, which is right for the broad patchiness of a field seen from across
it, but at 1.28 units between vertices it was the only variation there was —
so closer than about eight metres the ground read as painted card. Two
octaves of the same value noise, per pixel, modulating brightness by about a
tenth. Doing it in the mesh instead would take the terrain from 10,368
triangles to roughly 68,000 for information that only ever changes colour.

### What it costs

Measured on the worst case the game can reach, at full quality with
post-processing — the tier only a real GPU reaches:

| | calls | triangles |
|---|---|---|
| before this pass | 349 | 319,929 |
| shadows added, naively | 685 | 614,681 |
| shipped | 515 | 357,945 |

Two findings closed most of that gap, and neither was visible by reading the
code:

1. **The shadow map was being drawn twice a frame.** Left on `autoUpdate`,
   three.js rebuilds it at the top of *every* `renderer.render()` call, and
   on the composer tiers there are several — `RenderPass` renders the scene
   and `SSAOPass` renders it again for depth and normals. The instrument
   caught it as an exactly doubled count: 234,768 triangles charged to
   casters whose geometry adds up to 117,384. Now asked for once a frame by
   hand.
2. **Grass was casting shadows.** 540 tufts at 132 triangles and 170 at 224
   is 109,360 triangles a frame, to draw shadows the size of a thumbnail
   under blades that are themselves a thumbnail. Grass receives and no
   longer casts; the hillside fringe — 48 trees, 8,024 triangles between
   them — still does both, because a missing shadow on a tree that size
   would be noticed.

The software path is unchanged in structure and costs 166 calls and 89,526
triangles, comfortably inside §22's 260/100,000 ceiling, which is the one
the test can actually reach.

### The reach tests, and a 33% flake rate older than this pass

The first push of this work went red on three tests that drive the farmer
until something comes into reach. **Checked before being attributed**, the
same way §25 and §27's were: 4 workers, 10 repeats, the identical selection
run against the untouched tree and against this one. **10 failed and 20
passed on both.** The graphics pass does cost about 5% on the software path
(a frame interval of 174ms against 166ms, split evenly between the ground
grain and the wind), and it moved that rate not at all.

Two false starts on the way to the measurement, both worth recording
because both produced a confident wrong number:

- An A/B that "proved" the ground grain cost 128ms a frame. The patch had
  assigned `false` to `onBeforeCompile`, so the terrain stopped rendering
  altogether — the largest mesh on screen vanishing is not a saving. A
  result three times better than the baseline is a broken experiment, not a
  discovery.
- A "baseline" comparison run against a tree that was already clean at
  HEAD, so `git stash` had nothing to stash and the current code was
  compared with itself.

**The real cause, instrumented rather than reasoned about.** Under four
contending pages the frame interval sits near 328ms. She walks at
wall-clock speed, so that is 1.38 units between two consecutive reads of
`reachable()`, against plot rows 1.16 apart. Every captured failure had her
stopped at `z = -14.7` — `ROAM.minZ`, the far wall of the farm — having
walked past all sixteen plots without one sample landing near any of them.

She spawns 0.76 units from plot 12 and `REACH` is 0.95, so for these tests
the honest answer to "drive until something is in reach" was that something
already was. The helper now checks before it touches the stick: 20/30
became 30/30.

**The mobile tapping test needed more, and its first fix was wrong in an
instructive way.** That test walks her onto one *particular* tile, so
checking first does not help. Bounding each push by milliseconds looks like
the answer and is not: `advanceFarmer` credits a starved frame with the
real time that elapsed and reads the stick at frame time, so a 1.5-second
stall straddling a held stick carries her six units however brief the push
was meant to be. That version oscillated and left her *south* of where she
started, which is exactly what a time-bounded push looks like when time is
not what bounds it.

What does bound it is distance, checked inside the page where it can be
acted on without a round trip: each push releases the drive the moment she
has covered its allowance. Corrections also push the stick *gently* — the
knob's offset sets her speed against a 44px radius, so a 9px nudge walks
her at a fifth of full pace and a stall during one moves her a fifth as
far. 0/8 became 8/8 at the contention that had failed CI twice.

The same test is now `test.slow()`. It plays the whole loop by touch on a
software rasteriser and measures 37-41 seconds; the 30-second default was
the wrong number, not the test, and the original had been timing out there
too.

### Known gaps, still

- The barn is still a suburban house (§14, §27). No lighting fixes that.
- Nothing here touches the character models themselves. "More realistic
  farmer" is answered by lighting her, shadowing her and grounding her, not
  by replacing a blocky kit character with something from a different visual
  language — the kits reading as one language is the thing §2 established
  and every section since has protected.
- The pond's water is still a custom `ShaderMaterial` and therefore neither
  casts nor receives shadows. Threading the shadow chunks through it by hand
  is real work for a surface already doing its own lighting.
- Frame *rate* on real hardware remains unmeasured here, for §22's reason:
  this box has no GPU. What is measured is what the scene asks the driver
  for, which means the same thing on every machine.

---

## 29. The phone screen, and a place the game got stuck

Two things asked for together, and they turned out to be unrelated: give the
playing area the phone screen, and find out why the game sometimes stops
responding.

### The yard was getting a quarter of the phone

Measured at 393x852 before anything changed: the 3D scene came out **325x244
— 28.6% of the viewport — and started 571px down**, which on a shorter phone
is below the fold. You had to scroll to see the farm you were playing.

Three things were eating it, and the fix for each is dull:

| | was | now |
|---|---|---|
| tab bar | 158px (three rows of two) | 53px (one row of five) |
| top bar | 107px (two rows) | 70px (one row) |
| farm scene | 4:3 box, cannot grow | fills what is left |

The tab bar was `flex: 1 1 calc(50% - 7px)` — two per row, so five tabs made
three rows. Stacking the icon over the label makes each tab a squat square
that fits five across a 360px screen. The top bar gives up the words "Farm
Life" and keeps the tractor: the title is the only thing in that row which
is decoration rather than information, so it is the thing that yields.

**The structural change is that `#farmTab` became a column that fills the
screen, with the scene taking whatever the rest does not want** — scoped to
that one tab, because the others are lists that are *meant* to run past the
bottom and be scrolled. `100dvh` rather than `100vh`: on a phone browser
`100vh` is measured as if the address bar were hidden, which would have
sized the farm to a screen that is not all there.

**The footer had to move out of `#app`.** This is the part that would not
have been found by reading the CSS. With the fill in place the scene still
would not grow, and the reason was a 158px slab of credits sitting in the
same flex column: `flex-grow` distributes *free* space, and with the footer
inside there was none — the content already overflowed. Moving it outside
`#app`, where a site footer belongs anyway, is what let the yard take the
room. The scene went from 244px to 414px on the same phone.

| profile | before | after |
|---|---|---|
| 393 x 852 | 244px, 28.6% | **414px, 48.6%** |
| 360 x 640 | 219px, 34.2% | **266px, 41.6%** |
| 740 x 360 landscape | 166px, 46.1% | unchanged |

Landscape is left alone deliberately. There is genuinely no spare height on
a phone lying down, and `mobile.spec.js` caps the scene there on purpose so
it cannot push the tab bar off the screen.

One thing the narrow layout cost, found by measuring rather than by eye: at
360px the top bar row no longer wraps, so the pressure moved sideways and
`.stats` came out 322px wide in a 286px slot. The two pills take a size
smaller below 400px. The help and mute buttons deliberately do not — they
are thumb targets and the 44px floor is asserted.

### The stuck spot was where two exclusion zones overlapped

"Every now and then" is the hard part of a bug report like this, so the
answer had to come from a sweep rather than from reproducing it by hand.

Every exclusion in this scene is individually correct and convex. The pond
pushes her out to its bank; a solid pushes her out to its nearest face.
**Neither knows the other exists.** Where two of them overlap, one
resolver's answer lands inside the other's, and the point that comes out the
end of `moveWithCollision` satisfies neither. The player feels that as the
game getting stuck, in one particular place, with nothing on screen to
explain it.

Found by scanning the walkable farm at 4cm and asking which points are
inside both the pond and a solid: **249 of them, in a band at x 1.00-1.32,
z 5.46-6.82** — the seam between the enlarged pond's east rim and the market
stall's collision box. §28 enlarged the pond; §27 placed the stall. Each was
fine on its own.

Worth noting against my own words: §27's comment claimed "there is no
concave pocket anywhere in SOLIDS for her to get caught in". That was true
of SOLIDS and false of the scene, because the pond is not in SOLIDS. A
convexity argument is only as good as the set it ranges over.

Fixed at both levels:

- **The cause.** The stall moved north-east off the water, and the car south
  along its own road so the two of them stop overlapping as well. A test now
  holds that no solid may overlap the pond, and that no two solids may
  overlap each other — so the next time either the pond or a prop moves,
  this fails rather than shipping.
- **The class.** `moveWithCollision` now refuses a step whose resolved
  position is still inside the water or a wall, keeping her where she was —
  which is always somewhere she legitimately stood. The farmer who is
  *already* somewhere invalid is let through, because for her moving is the
  only way out. The next overlap costs a refused step rather than a stuck
  farmer.

And the invariant a stuck player actually cares about, swept rather than
spot-checked: for all **7,526** points she can stand on, at least one of
sixteen directions leads somewhere she can also stand. Zero fail.

### What was checked and found innocent

The queue was the other obvious suspect and it is not guilty: 40 errands
tapped from random positions, with random wanders in between, all drained to
zero. Recorded because "we looked and it was fine" is worth as much as a
fix when the next report comes in.

## 30. A second graphics pass — the sky, the water's edge, the ground, the finish

§28 lit the farm. This pass is about what §28's own screenshots still showed
once the lighting stopped being the thing you noticed, and it started by
writing that list down honestly rather than by picking something to improve:

1. **The top quarter of every frame was a featureless pale wash.** Sky.js was
   drawing a physically-derived gradient and nothing else. Biggest gap by
   area, by a wide margin.
2. **The pond was a cyan disc with a cut edge.** Not a pond — a shape of
   paint dropped on the grass.
3. **The ground was one flat green.** There was already a two-octave grain on
   it, and it had not helped.
4. The distant hills are a flat mauve band.
5. Shadows are soft and low-resolution.
6. Everything is perfectly matte.

Items 1, 2, 3 and 6 are done. Items 4 and 5 are not — see the gap list at the
end of this section for why each was left.

### 1. Clouds, and the projection that was wrong for this game

Clouds are fbm noise injected into Sky.js's fragment shader through the same
`onBeforeCompile` hook that already carries §28's private tone map, and mixed
in **after** it, in display space, for the reason §28 records: Sky.js emits
unclamped radiance, so a cloud painted at 1.0 into a sky sitting at 9.0 comes
out as a dark smudge.

The interesting part is the projection, because the obvious one is wrong here
in a way that does not show up in a screenshot taken by the person who wrote
it. The textbook way to put clouds on a slab is `dir.xz / dir.y`. It diverges
at the horizon: a ray a hair above level lands kilometres out, so the low band
of sky smears one noise cell across the screen or, once clamped, goes flat.

**That band is the only sky this game frames.** The camera sits near head
height looking level; the top of the frame is about six degrees up. The first
implementation was invisible in the game and looked correct the moment the
camera was orbited skyward — which is exactly the screenshot that got taken.

Softening the divisor to `dir.xz / (dir.y + 0.22)` bends the slab into a dome.
It is bounded — at the horizon the divisor is still 0.22, so the coordinate
tops out near 4.5 instead of running away — which leaves resolvable structure
in the few degrees above the treeline and compresses it toward the horizon the
way distance does.

The rest falls out of signals that already existed. Cover is the hurricane
forecast that already dims the sun and thickens the rain, so the sky fills in
over the three warning days. The tint runs off the sun's own colour, so the
clouds go gold at dusk — but only 45% of the way there, because taking that
colour neat gave a midday sky full of peach.

**Night was the one real bug, and it took two corrections to measure.** The
first tuning put the midnight sky at 142/255 against a cloudless baseline of
35: a bank of cloud blazing over a farm lit by nothing.

- Comparing one pixel between two renders is comparing two different parts of
  the sky, because the clouds drift. The figures here are the 99th percentile
  of the whole sky band.
- The number that matters is **post-bloom**. The same shader measures 72 with
  no post-processing and 113 through the FULL tier's bloom pass, because a
  wide soft bright region is precisely what bloom is built to find. Tuned
  against what the player sees; the software path therefore comes out a
  little darker still, which is the right way round for a path that has no
  shadows either.

Midnight now reads 103 against that 35 — a moonlit overcast, not a lit one.

One thing this did **not** establish, and worth saying because the obvious
reading of the numbers is wrong: removing the sun floor measured *brighter*
than leaving it in — 113 against 91. The 99th percentile still tracks which
cloud masses happen to be in frame, so that pair is noise, not a result. The
floor is gone on the argument, not on a measurement: no sun falls on a
midnight cloud, and two independent moonlight terms is a thing that cannot be
tuned, because lowering either one leaves the other holding the brightness
up.

**The drift moved off the wall clock.** It ran on `performance.now()`, which
meant the same farm on the same morning drew a different sky depending on how
long the tab had been open, and made one screenshot of the sky impossible to
compare with another. It now runs on `state.day + phase` — neither half works
alone, because `dayElapsedMs` saws back to its remainder every rollover and
`state.day` only moves in whole steps. Summed, they climb smoothly. The sky is
a function of the save.

### 2. The pond, and the difference between radius and depth

The shoreline stopped dead on a hard line because **the shader was keyed to
radial position and a shoreline is made of depth**.

The pond's floor was flat at `FLOOR_Y` all the way out to a steep inner face.
Counted on the surface's own vertices through the bank profile, that put **86%
of the water at full depth** — the same 86% by area — and left the entire run
from full depth to nothing in the **outer 7% of the radius**. About ten
centimetres. A handful of pixels. Nothing that narrow survives being drawn.

So the fix is a change of shape, not of shader. The floor is now a dish —
deepest in the middle, shelving up to the foot of the face — which is how
ponds are actually dug, so this is the geometry being made right rather than
bent to suit a shader. **A quarter of the surface now stands in the shallow
end**, and a test asserts that fraction so the shape cannot quietly go flat
again.

On top of that shape:

| | before | after |
|---|---|---|
| colour | `mix(deep, shallow, shore²)` | keyed to depth, so the gradient crowds into the last hand's width |
| opacity | 0.97 → 0.80 at the rim | fades to zero over the shallows; the water dissolves into wet mud |
| bank mud | a 0.09-wide band outside the water | 0.16 wide, and mostly seen *through* water now |
| ripples | three straight wave trains | domain-warped, so crests curve |
| ripple amplitude | uniform across the pond | patches of breeze; calm in the shallows, where there is no fetch |

Two notes on the ripples. The straight trains read as soft diagonal bars
however many were added — straight crests stay straight — so the plane is bent
before they are sampled. The gradient is then the *un-warped* one: doing it
properly costs a 2x2 Jacobian per pixel for at most a quarter of the slope, on
a surface whose whole job is to shimmer. That is a deliberate approximation,
not an oversight. And a pond ruffled identically edge to edge was half of why
it read as painted — the eye catches the uniformity long before it catches the
ripples.

### 3. The ground, and why two octaves of grain never fixed it

The existing grain scales all three channels by the same number, so a uniform
green comes out a **noisier uniform green**. At arm's length a brightness
grain is texture; what a field reads by from across the farm is patches —
dried in the sun, lush in a hollow — and those are hue differences, metres
wide.

A third octave, thirty times broader than the other two and the only one that
touches hue, pulls one end of a low-frequency field toward straw and the other
toward a cooler green, leaving the middle as whatever the terrain was already
painted. Both act on the vertex colours rather than replacing them, so a worn
path crossed by a patch still reads as a worn path.

The pond bank now shares the terrain's compile hook. It is painted by the same
function and butted straight against the terrain sheet, and without this it
was the one patch of ground in the farm with no grain and no patchwork — which
the new octave would only have made more obvious.

### 6. Nothing could catch the light

This one was a measurement, not an impression. Dumping the
`pbrMetallicRoughness` of every material in every `.glb` the game loads:

```
_defaultMat  r=1  colormap  r=undefined   grass  r=1   woodBark  r=1
colorRed     r=1  texture-a r=undefined   stone  r=1   leafsGreen r=1
```

**Every material ships roughness 1**, stated on the untextured ones and
omitted — which glTF defines as 1 — on the seventeen textured files that
carry the buildings, animals, vehicles and the farmer. Roughness 1 at
metalness 0 is a Lambertian surface: no specular response at all. "Everything
in the farm is matte" was not taste. Nothing in the farm was *able* to catch
the light, and no amount of relighting was going to change that.

`overrideKitFinish(name, roughness)` mirrors §28's `overrideKitColor` — the
same name-keyed, once-per-parse route, registered by the scene because this is
art direction rather than a defect being repaired. Values run 0.55 (painted
metal) to 0.94 (bark); dirt stays at 1, because dirt genuinely is matte. They
are deliberately timid: at metalness 0 the Fresnel reflectance at normal
incidence is 0.04, so nothing in this range turns the farm to plastic. And the
only specular light in the scene is the sun — three.js's hemisphere light
contributes irradiance and nothing else — so the sheen follows the time of day
for free, as the pond's glint already did.

The test for this enumerates the scene rather than reading the table back, and
that is not pedantry: it immediately found `_defaultMat` missing from a table
written by hand from the asset dump.

### Cost

| | calls | triangles |
|---|---|---|
| FULL tier, before | 498 | 355,811 |
| FULL tier, after | 498 | 357,347 |

No new draw calls: the clouds and the ground patchwork are fragment work
inside shaders that were already compiled, and the finish table changes
uniforms. The 1,536 extra triangles are the pond's four extra rings, which
are what keep the new shoreline a gradient rather than a staircase.

The clouds are the one thing here whose cost scales with how much of the frame
you can see, so they run five octaves of fbm where there is a GPU and three
where there is not, on the same `rendererIsSoftware()` gate that already
decides shadows, foliage density and rain.

### The CI budget, which this pass ran out

The first push of this work came back **cancelled, not failed** — twenty
minutes into a job with `timeout-minutes: 20`, with nothing having failed.

That is worth recording as a finding rather than as a footnote, because the
five tests added here are not really the cause. The previous run, at 290
tests, took **nineteen minutes of the twenty**. The margin was about a
minute, which is another way of saying the next test added to this suite —
anywhere, testing anything — was going to cancel the run. These five were
simply the ones that arrived.

Both halves of the fix are in this commit:

- The most expensive of the new tests did two full page loads to compare two
  saves. It now does one, setting `state.day` in the page and reading the
  uniform back on the next drawn frame, which asks exactly the same question
  — six minutes of drift cannot come from a wall clock because a variable was
  assigned. Locally that took it from 11s to 6s.
- `timeout-minutes` goes to 30. Not to buy back the minute that ran out — to
  restore a margin, so the next person to add a test is not paying for this.

A cancelled run reads as a red build and says nothing at all about the code,
which is the least useful thing a CI signal can do. The number to watch from
here is the run's own duration: if it climbs toward thirty, the answer is a
cheaper suite, not a third raise.

### What this pass did not do

- **The distant hills are still a flat mauve band.** That band is correct
  atmospheric perspective — it is the fog colour, reached because everything
  at that distance is fully fogged. Making it graded means changing the fog
  range, which is load-bearing for how the whole farm sits in its landscape,
  and is a bigger change than it looks. Left deliberately, not missed.
- **Shadows are still soft.** A view-following or distance-scaled shadow
  frustum would sharpen them, and it is the right fix. It is also a change to
  the one subsystem §28 measured as the most expensive thing in the frame,
  on a project whose CI runs on a software rasteriser — so it wants its own
  pass with its own before-and-after numbers, not a corner of this one.
- **No environment map**, for the reasons §28 already recorded. The new
  finish table makes that omission slightly more visible in principle: a
  glossier surface has more to reflect and still nothing to reflect it from.
  In practice at these roughness values the sun and the hemisphere light
  carry it, which is what the screenshots show.

## 31. The blank playing field

Reported as: "every now and then the game play ground gets blank and cannot do
with the game anything", with a screenshot.

### What the screenshot already said

The scene box was a plain blue-to-green vertical gradient. That gradient is not
a rendering of anything — it is `.farm-scene`'s own CSS `background`, which
exists to fill the box before the first frame lands. Sitting on top of it, fully
drawn, were the drive stick and the Harvest button, because those are DOM
siblings of the canvas rather than pixels in it. The tab bar, the seed row and
a "a wolf took one of your chickens" toast were all working.

So: the page was alive, the DOM was alive, the game logic was alive, and the
canvas was drawing nothing. That is one specific failure, not a general hang.

The other half of the screenshot was the browser saying so out loud. Across the
top, Microsoft Edge on Android: *"Originalinhalt anzeigen? Um Speicherplatz zu
sparen, hat Microsoft Edge einige Inhalte entfernt."* — the browser had removed
page content to save storage.

### Reproduced, not inferred

`WEBGL_lose_context` is the real event, not a stand-in for it. Losing the
context on a healthy farm:

| | draw calls | farmer z |
|---|---|---|
| before | 154 | 2.44 |
| after `loseContext()` | **0** | walks to −1.41 |

Draw calls to zero and stay there; the canvas screenshot is the user's
screenshot, gradient, stick, Harvest button and all. And **she still walks** —
the frame loop keeps running, the clock keeps turning, wolves keep taking
chickens. The game was never hung. It was invisible.

That is what "cannot do anything with the game" means from the player's side:
the farm is being played, and they cannot see it.

### What three.js already does, and the two things it cannot

The renderer is not passive here. It listens for `webglcontextlost`, calls
`preventDefault()` — which is the call that permits a restore at all — stops
rendering, and on `webglcontextrestored` rebuilds every buffer and texture.
That last part works completely: losing and restoring the context returns
**123 calls and 74,284 triangles, identical either side**.

What a renderer cannot do is the two things that actually left the player
stuck:

1. **Say anything.** A lost context is silent. `console.log` is not a player.
2. **Cope with a restore that never arrives.** `preventDefault()` permits a
   restore; it does not compel one. A phone that dropped the context because
   it was short of memory is under no obligation to hand it back, and Edge
   discarding page content is exactly that situation. The only way out was a
   reload nobody had been told to perform.

### The fix

A panel over the scene box — not the page, because the market, the animals and
the awards are all still working and taking the whole screen would be a bigger
claim than the truth.

- On `webglcontextlost`: stop the per-frame sync work (three.js's `render()` is
  already a no-op, so this is about not animating water and wind for a surface
  that cannot show them, on a device that just said it is short of resources),
  and say that the view paused and is coming back. No button yet — on a desktop
  the restore is usually immediate and a button would be a flash of alarm.
- She keeps walking, for the same reason she keeps walking on the Market tab: a
  job taken before the outage has to finish or the tap that started it is lost.
- On `webglcontextrestored`: clear the panel, clear `lastDrawAt` so the outage
  is not charged to the frame budget as one catastrophically slow frame, and
  ask for a fresh shadow map. Automatic — the player does nothing.
- After six seconds with no restore: the message changes and a **Reload the
  farm** button appears. The save is committed by hand first rather than
  trusting the `pagehide` handler a reload also fires — it costs one write, and
  this is the one recovery path in the game, reached on a device that has
  already demonstrated it is low on resources.

### The bug in the fix, caught by looking rather than asking

The first build of the panel shipped a worse bug than the one it explained: the
farm came back and **the panel stayed up over it, permanently**.

An author `display: flex` beats the user agent's `[hidden] { display: none }`
regardless of specificity, so the panel ignored its own `hidden` attribute. The
DOM said what you would want to hear the whole time — `el.hidden === true` —
and the screen showed an overlay welded across a working farm. Screenshotting
the restore is what found it; reading the property back never would have. The
rule is now `.scene-lost[hidden] { display: none; }` and the test asks the
layout (`toBeVisible`) rather than the attribute.

### The CI failure that followed, which was not this

The push CI'd red on a test this work never touched — `the stick and the
prompt stay reachable in landscape`, failing on `boundingBox()` returning null
for a button that was still hidden.

Two things had to be separated before anything was changed. The first was a
genuine defect this work *had* introduced, found while looking: the frame
loop's new "context is gone" early return sat above `syncPrompt()`, so
`reachable()` — which answers live — and the prompt button, which only updates
on a drawn frame, could contradict each other for as long as an outage
lasted. That is fixed by keeping `syncPrompt()` running through the outage; it
writes to a DOM button, and that button is the only thing telling a screen
reader what is in reach, which no visual panel replaces.

The second was whether that defect was the failure. It was not. Run at
`--workers=4 --repeat-each=12`:

| | failures |
|---|---|
| this commit | 5 of 12 |
| the commit before it | **8 of 12** |

Worse on the build without any of this in it, so pre-existing, and CI simply
drew the short straw. Recorded because "the build went red right after my
change" is the most inviting wrong answer available.

The real cause is the hazard this project has written up twice before.
`advanceFarmer` credits a starved frame the whole wall-clock time it lasted,
by design — so a step taken under load is not a small step, it is a long one.
The test waited for `reachable()` from the test process and then sent a
separate `drive(0, 0)`, putting a full round-trip between noticing she had
arrived and telling her to stop, and at four workers she crossed the tile and
came out the far side inside that gap. The stale `aria-label` on a
still-hidden button is the fingerprint: she *was* in reach, for a moment.

Fixed by stopping her on the page's own frames, in the same frame the target
comes into reach, which is the shape `driveOnto` in that file already uses.
16 of 16 afterwards at the contention that failed 8 of 12.

## 32. A person, a road, and somewhere to drive it

Three asks together: make the farmer human rather than Lego, lay a road to the
market, and let her load the harvest and drive it there like a country drive in
GTA.

### The farmer had to be built, because no kit has a person in it

The pinned CC0 mirror has exactly two character kits, and both were checked
rather than assumed.

| kit | what it is |
|---|---|
| `blocky-characters` (in use) | a Lego minifigure — slab body, peg arms, cube head, no neck |
| `mini-characters` | real limbs, hair, faces, **and a ready-made `drive` clip** |

`mini-characters` looked like the answer and is not. It renders with its arms
fragmented and splayed — **width 1.10 against height 0.78** in its own bind
pose, before any code here touches it. That was run down properly before it was
abandoned: the raw glTF has one `JOINTS_0` set, joint indices in range (max 5 of
7), and weights normalised to 1.0000 on every vertex; `skeleton.pose()` changes
nothing; playing `static` — the only clip with a track for all seven joints —
changes nothing. The breakage is authored into the file. It is also a Funko: a
third of its height is head, which is not much less Lego than what it replaces.

So she is built from primitives in `farmer.js`. That buys the one thing no kit
here offers: **proportions**.

|  | minifigure | built |
|---|---|---|
| head as a fraction of height | ~⅓ | **~⅙** |
| neck | none | yes |
| joints that bend | shoulder, hip | shoulder, elbow, wrist, hip, knee, ankle |

Six and a half heads, not the seven and a half a life-drawing class measures.
The first build used 7.5 and it was wrong in a way only the render showed: at
the distance this game is played at, an anatomically correct head is a handful
of pixels and she came out pin-headed — the failure mode at the far end from
the one being fixed.

Three other things were wrong and found by looking rather than by reasoning:

- **The legs ran through the floor.** The thigh bone hangs 0.35 heads below the
  pelvis centre and the thigh's *length* was computed from the pelvis, so both
  boots sat 8.6cm under the field. Found by printing every mesh's world extent,
  not by looking at the screen — the grass hid it.
- **The hair was a motorcycle helmet.** A hemisphere of hair comes down to the
  equator of the skull, which is eye height. Tilting the opening forward lifts
  the front rim off the brow and drops the back one over the nape in one move;
  a cap short enough to clear the eyes left a bare patch at the back of her
  head, which is the view this game is mostly played from.
- **She had no face.** Two dark chips for eyes, three pixels each at playing
  distance, and still the difference between a person and a mannequin.

The rig is a plain `Object3D` hierarchy with a ball at each joint rather than a
`SkinnedMesh`. Nothing here needs vertices to follow bones smoothly, and the
ball fills the wedge that opens on the inside of a bend — which is how a
low-poly figure gets away without skinning at all. Clips are built as ordinary
`AnimationClip`s on the ordinary mixer, so `poseFarmer`'s crossfades, its clip
speed scaling and its once-through crouch all drove the new figure untouched.

**One test had to be restated rather than satisfied.** The orchard asserted
`tree.height / farmer > 2.7`, and that threshold was calibrated against the
1.45-unit farmer. She is 1.6 now, so the same 4.2-unit tree comes out at 2.6.
Nothing about the orchard changed — the yardstick did, and it moved *toward*
the truth: a four-metre tree over a person really is about two and a half times
their height. The ratio is restated against the figure actually standing there,
with the tree's absolute height asserted alongside it so the pair cannot both
be met by a mistake.

### The road is one mesh, not a hundred tiles

The kit's road pieces are a metre square. Sixty-odd units of road would have
been well over a hundred models and a hundred draw calls, laid on a grid that
cannot bend — a road made of squares turns in right angles, which is a street.

So it is a ribbon generated along a Catmull-Rom spline: **one geometry, one draw
call, 63.6 units long**, curving as smoothly as it is sampled and rolling over
the hills it crosses. The markings are drawn in the shader from the ribbon's own
along-the-road coordinate — a dashed centre line and two solid edges, no second
mesh and no texture to load.

Two rendering bugs, both found in screenshots and both fixed at the cause:

- **Black patches on the tarmac.** `computeVertexNormals` on a ribbon whose
  inner edge barely advances through a tight bend produces triangles with
  flipped winding, whose normals point into the hill. Every point of a road
  lying on a hillside has a normal that is knowable without reference to any
  triangle — it is the hill's gradient — so that is what it uses now.
- **Grass punching up through the road.** The ribbon was laid at
  `terrainHeight` plus a few centimetres, and that is the height of the
  *function*, not of the *mesh*: the terrain only samples that function at its
  own grid vertices 1.28 units apart and draws flat triangles between them, so
  on every rise the drawn ground sits above the curve. Interpolating bilinearly
  across the four corners fixed most of it and left smaller patches;
  `buildTerrain` splits each cell on the anti-diagonal, so the fix is to ask
  which of the two triangles the point is actually standing on.

### Driving

Handling deliberately unlike a tank. The steering is scaled by speed and falls
to nothing as the car stops, because a vehicle that turns on the spot is a
turret with wheels; reverse steers the other way for the reason it does in
life. Top speed is 12 units a second on tarmac and 5.5 off it, which is what
keeps the road worth staying on.

| | |
|---|---|
| turn radius at full lock, full speed | ~8 units |
| tightest bend on the route | ~6 units |

Those two numbers are the drive. You cannot take that corner flat out; you lift
off. The test bot in `game.spec.js` brakes for bends for exactly this reason,
and the first version of it — which held the throttle down and steered at the
destination — drove into the hills and wedged against a tree. That was the bot
being a bad driver, not the car being wrong.

**She is not drawn at the wheel.** A driving pose was written, seated, and
deleted: the sedan is a solid body with a painted-on windscreen and no cabin,
so her head came out through the roof and her left arm through the door. The
car is the thing you are driving, which is what a chase camera behind a vehicle
shows anyway.

**Nothing about the Market tab changed**, which was the explicit decision: it
sells at the same prices over the same counter, and the drive is a longer way
round to the same coins. The two cannot double up because the sale on arrival
runs the tab's own `sellAll` over the live inventory — the crates in the back
are a picture of what she set off with, not a second copy of it. A load that
never arrives costs nothing, and there is a test for that.

The market itself is built entirely from kits already vendored. The obvious
move was to pull the `mini-market` kit the mirror does have; it would have
meant a new texture atlas, a new manifest entry and a new set of colour
corrections to check, to arrive at a row of stalls this game can already build.

### What this cost

No new assets were fetched, and the draw budget is unchanged — the road is one
mesh and the roadside scenery is instanced, so the worst-case test passes at
the same ceilings it did before.

## 33. The shop moved to the market

Buying now costs a journey: upgrades and barns can only be bought while she is
standing in the market square, which she can only reach by car.

Selling did not move. Goods leave the farm exactly as they always did, over the
same counter at the same prices — §32 committed to that and this does not take
it back. The asymmetry is the point: a buyer comes to you, a shop does not.

### What is gated, and what is not

| | where |
|---|---|
| Sell Goods | the farm, as before |
| 🔧 Upgrades | **the market** |
| 🌪️ Barns | **the market** |
| Difficulty, Farmer, Sound, Save Data | anywhere — settings, not purchases |
| Animals, plots | their own tabs, untouched |

Scoped to the Market tab because that is what "buy stuff in the market" names.
Animals are bought on the Animals tab and plots on the Farm; neither moved.

### The default is open, and that is load-bearing

`marketOpen` starts **true** in script.js, and the scene sets it false on its
first frame. That direction is deliberate and it is the most important line in
the change: on any build where there is no scene to own the value — WebGL
refused, the module failed to load, a browser that cannot run it — the shop
stays open and the game stays playable. A gate whose *closed* state is also its
failure mode eventually locks somebody out of their own save.

The scene's own flag starts at `null` rather than `false` for the matching
reason. Starting it false would have matched the real state at the farm gate
and therefore pushed nothing, leaving script.js on its open-by-default and the
shop trading happily until she drove to the market and back. `null` guarantees
the first frame counts as a change.

### Three bugs, none of them in the rule

The rule itself was ten lines. Everything that went wrong was in the wiring.

- **Getting out at the market threw her home.** Her walk is clamped to the farm
  and the clamp was one box applied to every step — so parking at the market,
  which §32 shipped, left her standing twenty-seven units outside it and her
  first step snapped her back to the southern fence. This was already broken
  before this section; nothing had reported it because getting out at the
  market is the last thing anyone does, and the shop is what finally gave her a
  reason to. She now has two places she may stand, the farm and the square,
  chosen by where she *is* so there is no edge to cross.
- **The barn cards never redrew.** `renderBarns` skips a card whose signature
  is unchanged, and the signature is `status:price` — driving to the market
  changes neither, so the Build button kept whatever it was first drawn as.
  Arriving visibly did nothing.
- **Refreshing the market tab was not enough.** The barns are rendered from
  `render()`'s market branch rather than from inside `renderMarket`, so opening
  the shop refreshed the upgrades and left the barns alone.

### The tests that had to move

Two whole describes — `barns` and `upgrades` — buy things while standing at the
farm, because they are about what a purchase *costs*. They now open the shop
through the bridge first, with a comment saying why: making each of them drive
sixty metres would be slower, flakier, and would test the road over and over
instead of the pricing rule it came to check. Where a purchase can be made has
its own describe, with the drive in it.

That helper has to **wait for the scene's first frame** before overriding.
Setting it earlier is silently undone by that frame, which is what happened,
and which read as a Build button greyed out for no reason. `atMarket()` answers
null until the scene has reported, so the wait is for that frame specifically
rather than for a guessed delay.

### The fence inside the boundary

The square's walk clamp is half a unit *inside* the radius the shop is tested
at, and that half unit is a fix rather than a margin of taste.

Equal was the first version, and a clamp to a radius puts her exactly on the
circle. The distance back came out **10.000000000000002** — two ulp over — and
`<= MARKET_RADIUS` is false for that number, so walking to the edge of the
square closed the shop while she was standing in it. The answer is not a
tolerance bolted onto the comparison; it is a fence set inside the boundary, so
no float can land on the wrong side of it.

Found by a test asserting she was still inside the square after a walk, which
failed on the fifteenth decimal place. The assertion was right and the code was
wrong, which is the less common way round.

### The consequence worth stating

A hurricane that arrives while she is at the farm can no longer be answered by
buying a barn on the spot — the barn is at the market, and the round trip is
about twelve seconds of driving. That is a real difficulty change and it
follows directly from the rule as asked for, rather than being an oversight.

---

## 34. Two passes: making them look real, then making them comfortable to move

Two jobs done in order, because the second one is only worth doing once the
first has settled: detail on the farmer and the car, then the controls that
move them.

### The car was a shape, not a vehicle

The sedan was already a good model. What it was not was a car: it slid across
the ground with four welded wheels, no lamps, and a shell that stayed perfectly
level through a corner taken at twelve units a second. None of that is a
modelling problem — every part needed was already in the glTF, named, and
sitting unused.

`dressFarm` now keeps hold of five of those nodes (`body`, and the four
`wheel-*`), and `animateCar` drives them each frame:

| Part | Driven by | Number |
|---|---|---|
| Wheel spin | road speed ÷ wheel radius | `WHEEL_RADIUS = 0.3` |
| Front steer | stick, eased | `MAX_STEER = 0.42` rad |
| Body roll | lateral acceleration | `ROLL_PER_G = 0.085` |
| Body pitch | along-axis acceleration | `PITCH_PER_G = 0.05` |

The rear wheels are pointedly *not* steered. It is a detail nobody would
consciously notice and everybody would feel: four-wheel steering reads as a
shopping trolley.

The lamps are four emissive planes rather than lights, because four lights on
a moving object is a real cost on a phone and the effect wanted is the lamp
being *lit*, not the ground being lit by it. Rear lamps sit at 0.15 and go to
2.4 under brake or reverse; front lamps sit at 0 and come up to 2.2 once the
sky is past `skyNight > 0.45`, so the car turns its headlights on when the
player would.

Their positions are measured, not placed by eye: the body's local bounding box
is x ±0.75, y 0 to 1.15, z ±1.275, so the lamps go at z ±1.285 — just proud of
the bodywork. The first attempt guessed ±1.0 and buried all four inside the
shell, which renders as nothing at all and looks exactly like code that does
not work.

### The farmer, closer up

She is built from primitives (see §32 for why), and the gap between "built from
primitives" and "a person" is mostly seams. Added here: a belt band at the
torso join, a collar ring at the neck, cuffs at the elbows, soles under the
boots, and two brow chips above the eyes. Limbs went from 6-sided to 8-sided,
which at her on-screen size is the difference between a rounded arm and a
visible flat.

The brows are the cheapest thing in the list and did the most. A face with eyes
and no brows reads as blank in a way that is hard to name until it is fixed.

### Then: four things that made her uncomfortable to move

With the models settled, the controls. Four problems, found by playing rather
than by reading:

1. **The stick moved her in world directions.** Push up and she walked toward
   −Z — regardless of where the camera was, and the camera is the player's to
   orbit freely. A quarter turn of the shot and up walked her sideways; a half
   turn and up walked her toward the viewer. Nothing was broken and it was
   exactly as uncomfortable as broken would have been, because the only model
   anyone brings to a third-person view is *that way on the stick is that way
   on the screen*. Fixed by rotating the input by the camera's own yaw before
   it becomes a step. At the default shot the yaw is zero and the rotation is
   the identity, which is why every existing walk test still describes the same
   walk.

2. **She pivoted on the spot.** The heading was assigned, not turned, so a
   change of direction was a single-frame snap with the walk cycle continuing
   underneath it. Now eased — and rate-capped, which is its own story below.

3. **The walk clip ran at 2.8×.** `CLIP_WALK_SPEED` is a contract: it says how
   fast the authored clip's feet move, so the player can be moved at
   `WALK_SPEED` without the legs skating. The authored clip was a stroll and
   she moves at 4.2, so it was being played at nearly three times speed —
   frantic little legs under a body gliding along. Re-authored as an actual
   running stride (longer reach, a real shin kick, arms swinging from the
   shoulder) and the constant raised 1.5 → 2.6 to match what was drawn.

4. **The camera was locked while driving.** The chase camera took the controls
   away entirely, so a player who wanted to look at where they were going
   could not. Now the orbit stays live: a drag is honoured immediately, and
   the chase eases back in `LOOK_ASIDE_MS = 1400` after the player lets go.

### The turn that was only a turn on a fast machine

Item 2 was written as the obvious ease:

```js
facing += delta * Math.min(1, dt * TURN_EASE);   // TURN_EASE = 14
```

which is wrong, and wrong in a way that hides. `dt * 14` reaches 1 the moment a
frame takes 1/14 of a second, and this frame loop hands out **real elapsed time,
unclamped** — so at 12fps the ease evaluates to `delta * 1` and is precisely the
assignment it was written to replace. The turn was smooth on a desktop and a
snap on a phone: it degraded on exactly the hardware where a snap is most
jarring, and no amount of playing it on a fast machine would ever have shown it.

It was caught by a test, and only because the test ran somewhere slow. The
suite draws on a software rasteriser at around six frames a second; the first
version of the test watched two animation frames and asserted the turn was only
part-done, and it failed with a turn of exactly π. Exactly π is not a wobble, it
is an assignment.

The fix is a ceiling in radians per second, which does not care how the frames
fall:

```js
const cap = TURN_RATE * dt;                      // TURN_RATE = 10
const eased = delta * Math.min(1, dt * TURN_EASE);
facing += Math.max(-cap, Math.min(cap, eased));
```

Both numbers earn their place. For the bulk of a large turn the cap is smaller
and she comes round at a steady rate; inside the last ~40° the ease is smaller
and lands her softly instead of stopping dead. A half turn takes π/10 of a
second of simulated time whether that is three frames or thirty.

### Testing a rate from outside the page

Two honest attempts failed before the third worked, and the failures are the
useful part.

*Counting frames* — "she should not have finished after two animation frames" —
is false here. At six frames a second a half turn genuinely does fit in two,
and the assertion fails on a correct implementation.

*Timing it from outside* — "a half turn cannot take less than π/10 seconds" —
measured **2.7ms**. The scene's `dt` runs from its own previous step, not from
the moment the stick moved, so the first frame after the input carries a slice
of time that elapsed before the input existed. The turn really did complete
within three milliseconds of wall clock, while respecting a 10 rad/s cap in the
scene's own accounting. Both numbers are true.

What is actually being claimed is *radians per second*, and both halves have to
come from the same frame for it to be checkable at all. So the scene now
exposes `frameDt()` alongside `facing()`, and the test asserts the thing the
code promises: **no single frame turns her further than `TURN_RATE * dt`.** That
holds at six frames a second and at six hundred.

The test was then run against the old unclamped ease to confirm it fails —
a regression guard that does not fail on the regression is decoration.

### The sibling bug that turned out not to exist

Having found one per-frame constant doing damage, the obvious move is to
suspect the others. There are two: `CHASE_EASE = 0.10` on the driving camera
and `SUSPENSION_EASE = 0.12` on the car's springs, both applied per frame with
no `dt` in sight.

The arithmetic says the camera one should be ruinous. A lerp at factor α toward
a target moving at speed v settles at a lag of `v·Δt·(1−α)/α`, which at 60fps
and 12 units a second is 1.8 units and at six frames a second is **eighteen** —
the car would drive off and leave the shot behind.

Measured, the worst distance over a full-throttle run at six frames a second
was **10.8 units**, against a chase point set 8.5 back. There is no runaway,
and the reason is in how the follow is built rather than in the lerp: the
camera's position is rebuilt by `controls.update()` every frame from
`controls.target` plus the spherical offset. The target is what is following
the car, so the camera is carried along with it rigidly, and the lerp only ever
has the *offset* to correct — a bounded quantity, not an accumulating one. The
formula was being applied to the wrong thing.

So `CHASE_EASE` stays as it is, and the measurement is now a test, because the
argument that makes it safe is subtle enough to be broken by a refactor that
looks harmless.

`SUSPENSION_EASE` was a real, if small, frame-rate dependence — the same spring
settling in a fifth of a second on a desktop and a second and a half on a
phone — and is now written as `1 - (1 - ease) ** (dt * 60)`, which is the same
decay expressed in seconds instead of frames. It is cosmetic either way; it is
fixed because it was two lines and because leaving a known one in place
immediately after writing this section down would be an odd thing to do.

### A mistake worth recording

Both car tests failed for a while against code that was working. The cause was
a leftover debugging copy of the `carParts` test accessor left in the returned
object literal below the real one — and in JavaScript the later key wins
silently. The tests were reading a probe's shape (bounding boxes, a nested
`lamps` object) and finding no `brakeLamp` or `rearSteer` on it.

No error, no warning, and the failure looked exactly like broken car code. The
habit that would have caught it instantly: after any session of probing, grep
the test surface for duplicate keys before believing a failure.

---

## 35. A building with an inside, and a field with a price

Two changes asked for together, and they turn out to be the same change seen
twice: the farm had things on it that were scenery, and both of these make one
of them into somewhere you go or something you own.

### The barn had to be built, and not for the usual reason

The farmer is built from primitives because no kit in the mirror has a human
in it (§32). The barn is built for a harder reason: **no authored building can
be walked into.** Every model in `city-suburban` is an exterior — a closed
shell with a painted-on door and no volume behind it. Cutting a hole in the
south wall does not reveal a room; it reveals the back of the north wall's
outward face, lit from the wrong side, with nothing in between.

Which turns out not to matter, because an enterable building is a short list:
four walls that stop her, one gap that does not, a floor, and a roof that gets
out of the camera's way. Building it exactly is also what lets the collision
rectangles *be* the walls you can see, rather than the one bounding box a
loaded model would have given — and a door you cannot walk through is not a
door.

So the east building is now `barn.js`: red boards, white trim, a gambrel roof,
and a doorway two and a third units wide. Gambrel rather than gable because
that profile reads as "barn" against the treeline at fifty metres, which is
most of the job — from the yard this is a silhouette.

It is sized to the gap it lives in rather than to a picture of a barn. The
pasture fence ends at x 6.19 and the farm's flat ground stops at 13.4, so 6.8
across centred at 9.9 fills that strip with a hand's breadth either side.

### Seeing in

This is the part that is actually hard, and it is a camera problem rather than
a geometry one. The shot is the player's to orbit freely, so *which* wall is
between the camera and the room changes every frame and cannot be decided once
at build time.

Each shell piece carries the outward normal of the face it belongs to, so the
test is one dot product: a wall whose outward normal points back toward the
camera is one the camera is looking at the outside of, and therefore the one in
the way. Hiding exactly those — plus the roof — leaves the far walls standing,
which is what keeps the interior reading as a room rather than as a floor with
furniture on it.

**Visibility only, never collision.** The walls stay in `SOLIDS` the whole
time. Being able to stroll out through a wall you cannot see would be a worse
bug than not being able to see in, and there is a test that drives her hard at
the hidden back wall and requires her to still be indoors afterwards.

### Three things the first build got wrong

All three were caught by screenshot, and none would have been caught by
reading the code.

**The roof splayed open like a pair of shutters.** A sign. A gambrel pitch runs
from the eave *inward and upward* — on the right-hand side that is up and to
the left — so `rotation.z` wants `-side * tilt`, not `side * tilt`. (A box is
symmetric end to end, so the angle that is formally correct and the one used
here differ by exactly pi and draw the same roof.)

**Grass grew across the threshing floor.** The foliage scatter keeps clear of
`SOLIDS`, and the barn's solids are five *walls* — so the room between them is
open ground as far as the scatter is concerned. The clearing test needed the
interior rectangle added explicitly. This is the standing cost of modelling a
building as walls instead of a footprint, and it will catch the next thing that
reasons about buildings from `SOLIDS` too.

**A white rectangle hung in the air over the doorway.** The trim was parented
to the root rather than to the wall it sits on, so hiding a wall left its trim
behind. A child goes with its parent; the bands and the door surround are now
children of the boards they are painted on.

### The stores, as objects

The Market tab can already tell you that you have eleven wheat, and a tab that
tells you that is not a barn. Crops stack in crates and animal produce in
barrels — which is both what those containers are for and a way to read the two
halves of the harvest apart from the doorway.

Three to a container, six containers to a bay, so a bay fills at eighteen: a
decent wheat run reaches it and a first harvest does not. The numbers shown are
presentation and the save is the truth — nothing here rounds anything — but the
bay answers to the save, and a test sells the lot and watches it empty.

**One bug worth recording, because the cache invited it.** The stock is redrawn
only when a signature over the stores changes. The stores are readable long
before the crate models are, so the first sync ran against an empty mesh table,
recorded the signature it had drawn nothing for, and then skipped every frame
after the crates arrived. The barn stood empty with eighteen wheat in the save.
The signature is now cleared when the models land.

### Where the barn could stand, which was narrower than it looked

The east edge is the farm's flat ground at 13.4. The west edge is set by
something much less obvious, and the first placement got it wrong.

The walk-to-work queue walks a **straight line** to a plot or an animal and
finishes when it has covered the distance — it does not ask collision whether
it arrived. That is safe only while the rectangle holding the field and the
pasture is clear of anything solid, and there is a test that holds it to be,
scanning out to x 6.5. The first barn put its west wall at exactly 6.5, which
with the farmer's body radius reached 6.25 and put 806 blocked points inside
that rectangle. A job sent to the pen's east edge would have ended with her
standing against a wall believing she had arrived.

So the barn is 6.3 across rather than 6.8, centred at 10.25 rather than 9.9,
which puts the wall at 7.1 and keeps a third of a unit of daylight. The
interior lost half a unit and nothing else changed.

### Two tests that had to change, and why that is not the same as weakening them

**"Walking east stops her at the barn wall"** looked up its target by the model
id `building-type-b`. The barn is not that any more — but the market village
has one of those standing in it, so the query did not fail. It quietly measured
a building sixty metres away and asserted against it. Now it asks for the boxes
called `barn`, requires there to be five of them, and takes the westmost face.

**"No exclusion zone overlaps another"** flagged four `barn and barn` pairs, and
it was right to: the walls of a room are within half a unit of each other by
construction, and no geometry for an enclosed building can satisfy that check.
The invariant was written when every solid was a separate object, and "there is
no reason to have an overlap" was true then. There is a reason now.

Same-id pairs are exempt, and the exemption is worth being careful about,
because exempting the thing your new feature broke is how a suite stops meaning
anything. What makes it legitimate here: the concern behind the invariant —
that two resolvers' answers land inside each other and the player gets stuck —
is covered directly by the escape test next to it, which walks the whole farm
and requires every point she can stand on to be one she can get out of. That
test was **not** relaxed, it runs over the barn's inside corners, and it passes.
The overlap test is a proxy; the escape test is the property.

### The pasture is bought; the field is not

The crop field comes with the farm, because a farm game that opens with nothing
to do is not a farm game. The pasture does not. That turns "should I keep
animals at all?" into a decision with a price on it (120 coins — a little over
two plot unlocks, well under a small barn) rather than a tab that is simply
there from the first minute.

The fence is not built until it is paid for, and the ground under it stays flat
and walkable either way. An unbought pasture is a corner of the farm with
nothing on it, not a hole she falls into — making it impassable would mean a
player who wanders east before buying hits an invisible wall for reasons the
game never explained.

The gate is checked twice on purpose: the buy button is disabled *and*
`buyAnimal` refuses. The button is a courtesy to the player; the check in the
action is the rule, because a keyboard, a stale render or a queued walk can all
reach the action without passing through a button drawn a moment ago. The
button also says **"needs a pasture"** rather than showing a price — a greyed
-out control displaying a sum the player can plainly afford is a bug report
waiting to be filed.

### The migration that matters

`pasture` is a new field, so **every save in the wild is missing it, and a
missing boolean reads as false.** Shipped naively, that takes the pen away from
somebody mid-game and leaves their herd standing in a field they no longer own.
Nothing else in the save would be wrong; the cows would simply have nowhere to
be.

So: anybody whose save shows animals already has a pasture. Anybody with none
starts without one and buys it, which is the point of the change. Both
directions have a test, because this is the kind of rule that is easy to write
and easy to get backwards.

---

## 36. Two lanes, and somewhere to want

The farm has always had two endings — a country house at twenty thousand and a
grand villa at forty — and until now they were cards. You saved for years and
bought one sight unseen. This gives each of them a road, a place at the end of
it, and a rule: you cannot buy a house you have never been to see.

### Three roads where there was one

The road was a single Catmull-Rom curve with a module-level `roadSamples`
array, and every question about tarmac went through it. It is now a list of
routes built by one `makeRoute`, and the interesting part is which callers
wanted which question:

| Question | Answers from |
|---|---|
| Is there tarmac here? (grip, foliage) | **any** route |
| How far along the errand am I? | the **market** route only |

That split is not tidiness. `nearestOnRoad` returns an `along` that the car's
steering reads, and a car sitting on a T-junction is within a few centimetres
of two routes at once — so a "nearest of the three" answer would have handed
the steering an `along` belonging to whichever branch won by a hair, and swung
it onto the wrong lane at the junction. The market route keeps its own
function; `nearestOnAnyRoad` is the new one, and only the surface questions
use it.

Both lanes start on a waypoint the market road already passes through, so they
meet it as T-junctions and the whole network is drivable from the pull-in. A
branch that starts anywhere else is a ribbon lying in a field.

### Where the buildings could go, measured twice

Both placements were wrong first time, both in the same way, and the way is
worth stating because it will happen again: **a kit building's collision box is
much bigger than it looks.**

The villa is `building-type-b` at 7.5 units tall. Measured, its box is **13.5
across by 10.2 deep** — roughly twice what the eye gives it from the road. The
cottage lane's last few metres ran *inside* the cottage's box, so the car would
have hit a wall at the end of its own drive, and the villa's fountain was first
placed where the house's box already was.

The fix in both cases was the same: measure the box, then decide. The cottage
moved back and its lane stops short; the villa's lane was shortened to open a
five-unit forecourt, and the fountain sits in it.

### The fountain, and a claim I had to withdraw

No kit in the mirror has a fountain, and the villa's card has promised one
since long before there was anywhere to stand and look for it — so it is built:
a basin, a plinth, an upper bowl, water in both.

The first version's comment said the water used the pond's own shader, "so it
ripples on the same clock". **It did not, and it should not.** The pond's
material is a `ShaderMaterial` whose uniforms are bound to that mesh's own
radial geometry and centre; reusing it here would mean a second set of uniforms
and a second centre to keep in step, for ripples on a disc two and a half
metres across seen from the far side of a turning circle. It is a plain
standard material, the comment now says so, and the trade is recorded rather
than left looking like the pond shader failing to reach it.

Two other things the first fountain got wrong, both caught by screenshot:
it had **no collider**, so the car parked inside the basin and out the other
side; and its upper bowl was half the width of the basin on a short plinth,
which from the drive read as a parasol.

### The rule: nobody buys a house sight unseen

This is what makes the lanes part of the game rather than scenery you may
optionally drive down.

Each dream card gains a viewing state. Unseen, it carries the directions to the
place and its button reads **"🚗 Drive out and see it first"**, disabled. Seen,
it carries a line about what she found there and the ordinary buy button
returns. Driving the car inside the site's radius is what records it.

The button is deliberately not a greyed-out "Buy the Grand Villa" beside a
price the player has just earned — that reads as a bug, and they would be right
to think so. It says what is actually in the way.

Checked twice, as every gate in this codebase is: the button is a courtesy
drawn from a render that may be stale, and the refusal inside `buyDreamHome` is
the rule. This one earns the belt and braces more than most — it is the
purchase that ends the run, and it is irreversible.

### No amnesty, and why that is not inconsistent

`seenHomes` is a new save field, and unlike the pasture in §35 there is **no
migration granting it to existing saves**. The difference is what is at stake.

The pasture migration exists because shipping it naively would have *taken
something away* — a herd left standing in a field its owner no longer owned.
This takes nothing away. Both properties are still for sale at the same prices;
what is new is a drive, to a place that did not exist before, ending at a
building that did not exist before. Asking a player who was about to buy to go
and look at it first **is the feature**, not a regression of it.

### One thing the tests had to learn

The walk helper in the new tests rotates its world direction into camera space
before it touches the stick, and nothing else in the suite does. That is
because §34 made the stick camera-relative, and this is the only walk in the
file that happens *after a drive* — which leaves the camera swung round behind
the car rather than at its default yaw of zero. Fed a raw world direction, she
sets off at whatever angle the shot happens to be at. The older helpers are
correct only because the camera has not moved when they run.

---

## 37. The city, and one shop becoming two

The farm's shop sold everything: your harvest went over the same counter the
sprinklers came back across, and both were in the market village. That is one
shop with two jobs, and the drive to it meant the same thing whichever you
were doing. Now there are two places, and they sell different things.

| | Where | Sells |
|---|---|---|
| **Market village** | south, 64 units of road | farming goods — it buys the harvest, it sells barns |
| **The city** | north, about 75 units | tools and chemicals — every productivity upgrade |

### One gate function, called twice

`syncShop` used to ask one question. It asks the same question of two places
now, and the check is written once and called twice rather than copied:

```js
function atPlace(place, radius) {
  const carThere = ...;
  const sheIsThere = inCar || ...;
  return carThere && sheIsThere;
}
```

Two copies would have drifted, and the way that failure shows up is a player
standing in a square wondering why the buttons are grey. `cityOpen` starts
`null` in the scene and `true` in the page for exactly the reasons `shopOpen`
and `marketOpen` do — see §33; the argument is unchanged and now load-bearing
in two places.

### Making it read as a city, with two building models

The market hamlet and the city are built from the same two suburban blocks,
and the first draft of the city was the same composition at a different
address: four buildings, two stalls, some crates. It read as another village.

Three things changed that, and only one of them is masonry.

**Height.** Everything in town is 6.2 to 7.0 against the market's 4.8 and 5.4,
so the smallest building in the city is taller than the farmhouse.

**A cross street.** This is the one that did the work, and it is the cheapest
thing in the section: a second ribbon through the square, built with the same
machinery as the roads out. Buildings around a crossroads read as a place with
a plan; the same buildings with one road past them read as a hamlet. Standing
in the street with buildings crowding both sides is the first view of the city
that actually looked like one.

**Fewer buildings than the draft wanted.** Seven became four, and the reason
is measurement. These blocks are much larger than they look — type-b at 7
units tall measures 11 by 7, type-a at 6.6 measures 8 by 10 — so seven of them
on a ring either overlapped each other or ran off the edge of the terrain, and
the road went straight through one. Four well-spaced buildings with the stalls
filling the square between them reads as a town; seven overlapping ones read
as a bug.

### The pines in the square

The hillside fringe scatters trees up to thirteen units past the farm, which
reaches z −28. The city starts at −22. So the first build sowed pines between
the buildings and turned the town straight back into a village with taller
houses — caught by looking at it, and fixed by adding the city's radius to the
clearing test the barn floor already uses.

Worth noting which places needed this and which did not: the market and both
properties sit outside the fringe's own bounds and need no such line. The city
is the only one inside them. A blanket "no trees near any destination" rule
would have been three-quarters dead code.

### Two new things to buy, and why they hook into old numbers

The city could have been the upgrades tab at a new address. Two new items make
it a place worth the drive, and both were chosen because the game already had
the number they change:

- **🚜 Tractor** — 15% a level off the time it takes to cross the farm. This
  turned `WALK_SPEED` from a constant into `walkSpeed()`, read fresh every
  step so buying one in town makes the walk home different. Both the movement
  *and the walk cycle's playback rate* read it — those two agreeing is what
  keeps her feet planted, and a tractor that sped up one and not the other
  would look worse than no tractor at all.
- **🧴 Pesticide** — 25% a level onto the window a ripe crop has before it
  spoils, multiplied into `cropSpoilMs()` alongside the difficulty's own
  factor. Multiplicative because a chemical that helped more on Relaxed than
  on Hard would be an odd thing to sell.

No save migration was needed and none was written: the upgrade sanitiser walks
`UPGRADE_ORDER`, so a key an old save has never heard of defaults to zero on
its own. There is a test holding that true rather than fixing anything. The
*default state* did need a change — it listed the four upgrade keys by hand,
which would have left the two new ones undefined, so it is derived from
`UPGRADE_ORDER` now.

### Three tests that had to move rather than bend

The upgrades were the market's, so the market's describe tested them. They are
the city's now, and the tests followed the subject rather than being relaxed
where they stood:

- The `upgrades` describe opens the **City** tab and a new `openCity` helper,
  the exact mirror of `openShop`.
- *"Nothing can be bought from the farm"* was about upgrades in a describe
  called "the shop is at the market". It now tests the barn — the thing the
  market still sells — and the upgrades' version of the same rule lives in
  the city's describe.
- *"Driving there opens the shop"* bought a sprinkler to prove the counter had
  opened. It buys a barn now, for the same reason.

### Five more tests the city broke, and what each was really saying

None was relaxed; each was repaired by correcting a fact that had changed.

**The reset test listed four upgrades.** `expect(s.upgrades).toEqual({...})`
on a new farm. It now lists six, and listing them is the right shape: adding
a seventh should fail this until somebody confirms a new farm really does
start without it. That is precisely what it did here.

**The "adrift" check needed the city.** Same repair as the two properties in
§36, for the same reason: the invariant is "everything is somewhere", and a
new somewhere is named rather than excused.

**The solid-overlap check found three real clashes** among the city's own
props — two stalls clipping the buildings behind them and the two eastern
blocks 0.45 apart against a 0.5 margin. The square is four and a half units
between the street and the buildings, and a stall is three across needing
half a unit off masonry and two and a half off tarmac. The street moved north
to make the room rather than the stalls being squeezed into a gap that was
not there.

**"Driving there opens the shop" failed twice, for two different reasons that
looked identical.** It used to buy a sprinkler; retargeted to a barn, the
button was disabled — because the describe's fixture has 9,000 coins and a
small barn is 10,000. *A button disabled for the price reads exactly like a
button disabled for the distance*, which is the thing the test exists to
check. Then, with money, the click did nothing: buying a barn asks for
confirmation and an unhandled dialog is dismissed. An upgrade never asked.

**The sun-and-moon test started timing out**, and it is not broken: sixteen
seconds alone against a thirty-second budget, over the line once the rest of
the suite is competing. The city's props made every scene load a little
heavier and this was the test with the least headroom. Marked slow, like the
three before it. Worth saying plainly: that is now five tests carried by
`test.slow()`, and the next feature to add props should expect to find a
sixth rather than treat it as a surprise.

### A locator that became ambiguous

`getByRole('button', { name: /Market/ })` had been the way to click the Market
tab all through the suite. The City tab's list contains a **Market Contacts**
upgrade, so that query matches two elements the moment the City tab has been
rendered once — which only happens in the tests that visit both. Those use
`.tab-btn[data-tab="market"]`. The rest are untouched and safe, because
`#upgradeList` is empty until the City tab is opened.

### A claim measured after being asserted

The first version of the road test said the city lane should be longer than
the market road, and it is not: 59 units against 64. The lane *branches off*
the market road a third of the way along, so the journey is the sum — about
75 — and comparing the branch to the whole road says the opposite of the
truth. The test computes the junction's position along the market road and
adds. The code comment had guessed "forty-odd units" and was corrected to the
measured figures at the same time.

---

## 38. A testing pass, and the three things it found

Not a feature — a deliberate hunt for what the last few passes had broken or
left open. Most of what was checked was fine: a fresh farm starts correctly
with six upgrade keys and no pasture, every tab renders, the plant-harvest-sell
loop pays out, the endings and the game-over both fire, a garbage save
recovers to a playable farm, no achievement silently depends on the number of
upgrades, the six-tab row still fits a 360px phone with 51x53 targets and no
sideways scroll, and a minute of continuous walking with the clock spinning
leaks nothing — the heap *fell* from 33MB to 16MB and the frame rate held.

Three things were wrong.

### The car could be driven off the edge of the world

`carBlocked` checked the solids and nothing else. Driving due east off every
road ran to **x 172** against a terrain that stops at 46, and what the player
saw was a car hanging in an empty blue sky: no ground, no horizon, no clue
which way home was.

The same gap let her walk off it. The walk circles are hand placed and two of
them overhang the ground — the market square's reaches z 47.3 and the villa's
x 49.3. Both were found by arithmetic against `TERRAIN_HALF` rather than by
looking, which is the only way that sort of thing gets found.

There is now one rule, `WORLD_EDGE`, applied in two places: the car treats it
as a wall, and every walkable region is clamped to it after the region clamp
has had its say. Clamping there rather than shrinking the two radii keeps it
in one place and makes it true of the next place added.

### Parking anywhere but a named place lost the car

The worse of the two, because it is a soft-lock rather than a curiosity.

She could get out of the car anywhere. But the only ground her feet were
allowed on was the farm and the places at the ends of the roads, so the first
step from a car parked halfway down the market road teleported her **10.6
units in one stride** back to the top of the field. The car stayed where it
was, eleven units outside anywhere she could reach, and on foot it was gone
for good.

Fixed by giving the parked car a walkable circle of its own — five units,
enough to walk round it and look at whatever she stopped for — but *only when
it is parked off the farm*, because on the farm the farm's own box is the
right answer and a circle round the car would pen her in beside it.

### The tractor turned her legs into a windmill

This one is a defect in a feature two commits old, and it was found by taking
the project's own recorded standard seriously rather than by looking at it.

The walk cycle is played at the speed she covers ground, so her feet stay
planted. The tractor makes her up to 45% faster. That means 2.34x playback on
a one-second, two-step clip: **4.7 steps a second**. §34 measured 5.5 and
called it a cartoon, and fixed it down to 3.2. Tractor level 3 had put it
most of the way back.

Past her own pace the rate now follows the square root of the ratio: level 0
is untouched at 1.62x, level 3 is 1.95x — just under four steps a second —
and about a fifth of the ground goes under her feet as slide. A little slide
at a sprint is what every locomotion system accepts; windmilling legs is not.
It is worth being plain that this knowingly breaks the exact
feet-match-the-ground rule §34 established, and why: that rule was written
when her speed was a constant.

### One thing changed that nobody asked for

The city is visible from the farm. Standing in the field and looking north,
its roofs sit on the horizon above the orchard, fogged but legible. That is a
side effect of putting a town 15 units past the farm's northern edge on a map
whose fog starts at 30, and it changes how remote the farm feels.

It is recorded here rather than quietly fixed because it is a judgement call
and not a defect: nothing is broken, it reads as a town on a hill, and there
is an argument that seeing where the road goes is a gain. The terrain ends at
46 and the city's own buildings already reach -45, so there is nowhere much
further to put it if the answer turns out to be no.

---

## 39. The house came down and a stable went up

The farm had two buildings that were not really buildings and one that was.
The barn was a place — you walk into it, the roof gets out of the way, and
your harvest is stacked against the back wall as crates and barrels rather
than as a number on a tab. The farmhouse was a kit model with a painted-on
door. And the livestock was in a fenced rectangle east of the field, which
is a perfectly good pen and was never anywhere at all.

The ask was to remove the house, put a stable in, and make sure the harvest
shows in the barn and the bought livestock shows in the stable. The harvest
half was already true. The other half turned into three decisions, none of
them obvious in advance.

### Where it goes, and why the east side was wrong

The instinct was to build the stable where the animals already were, since
that changes least. The numbers said no: the field's east fence is at 2.79
and the barn's west wall at 7.1, which leaves 4.31 units. A stable in that
gap would have an interior about 3.4 across — narrower than the pen it
replaced was tall, and not a building so much as a shed with the animals
filed into it edgewise.

The farmhouse's site had 6 by 7.5 sitting empty the moment the house came
down, and three things were already drawn around it: the farm's flat ground,
`FARM_LEFT`, and the one path branch on the west side, which had been laid
to the farmhouse door. Building on the footprint meant none of those had to
move. The stable is 6.0 by 8.6 — the same wall line to within a handspan,
two thirds of a unit longer, because long is what a stable is.

### The side that isn't there

The barn makes you walk in. That is right for a barn: going in and finding
out what is in there is the small event the building exists for. It is
wrong for livestock. The entire reason to spend 220 coins on a cow is
watching the cow be there, and a building you have to enter to see your herd
is a tab with extra steps.

So the stable has no east wall. It is a row of posts under the eave — a
run-in stable, which is a real building type and happens to be exactly the
one that solves the problem. From the field you are looking straight down
five open stalls. It also solved a problem nobody had raised yet, which is
the next section.

Two consequences worth stating. The collision list has three rectangles
where the barn's has five, and that is where the difference is actually
made — an open face that is only open to the eye is a wall. And the shape is
deliberately not the barn's: the barn is tall, red and gambrel, this is long,
low, limewashed and gabled. Two buildings that read as two buildings from
across the field is worth more than either being individually prettier.

### The walk that used to be a straight line

The walk-to-work queue walks a straight line to a plot or an animal and
finishes when it has covered the distance. That is the whole of it, and it
worked because the field and the pasture were open ground with nothing solid
in between — a fact the suite has asserted for several passes by sweeping
the rectangle that holds both and checking nothing is blocked in it.

Moving the animals inside a building breaks that, and the failure is
specific rather than general. From the field it is fine: the line runs west
and enters through the opening, because the opening is the whole east face.
From the dooryard it is not. A line from south of the stable to a stall
crosses the south gable, and what she would do is grind along the outside of
it until the distance was spent and then crouch down to milk a cow through a
wall.

The fix is a two-leg walk: out to a muster point east of the opening, then
west through it. Three things about how it is written are worth recording
because each was a choice:

- **Stateless.** The detour is recomputed from where she is standing every
  frame rather than latched when the job was queued, because the player can
  take the stick mid-errand and put her somewhere the first leg no longer
  makes sense from.
- **The muster point is held back from both gable ends**, not just placed
  east of the opening. Level with a gable and east of the building is
  exactly the corner the detour exists for, so being east of the opening is
  not on its own enough to go direct.
- **Reaching a waypoint is not arriving.** The arrival test cannot tell one
  target from another, and the muster point is by construction somewhere she
  can reach — so the first build had her crouch down at the threshold and do
  the job from the doorway. The waypoint is flagged and the crouch is
  suppressed for it.

One case is not covered, and it is stated rather than hidden: if she is
already west of the building when the job lands, the walk to the muster
point crosses the stable from behind. That strip is 0.3 of a unit between
the west wall and the farm's edge, there is nothing out there to walk to,
and being wrong in it costs the same shuffle the detour exists to avoid.
Not worth a third leg.

### What the pen took with it, and what it gave back

The pen's layout survived the move almost unchanged — five rows, one per
kind, oldest animal in the leftmost column — because the layout was never
the problem. What changed is the numbers around it, and the first version of
this section claimed more for them than was true.

The old note in `scene.js` had recorded the pen's central trade honestly:
width cost the camera, so the pen was denied it, and six cows at 0.86 across
each stood 0.54 apart in a 3.0-unit band — shoulder to shoulder. The
stable's interior is 5.7, and the obvious thing to write down is that the
animals therefore got 5.7. They did not. The stalls pay for the west wall
(0.3), the walkway she comes down (0.96) and the margin that keeps an animal
off the back wall (0.35), which leaves 4.39 — six cows at 0.82 apart. Half
again the room they had, and still not spacious.

Worse, the first build gave them 3.00 — exactly what the pen had, so the
move bought nothing at all on the measure that prompted it. Two numbers were
wrong: a walkway at 30% of a 6-unit building (1.8, when the farmer is 0.7
across), and a 0.45 inset applied to the walkway side as well as the three
walls, which is insetting the same edge twice. Both were caught by working
the arithmetic out to write this section down, not by looking at the
screenshot — the screenshot showed animals in stalls, which is what it was
asked, and six cows is more than any of the test saves held.

Getting to a genuine unit apart means a wider building. That was costed
rather than dismissed: 6.8 across would do it, and it would put the stable's
east wall 0.55 from the path spine and swallow most of the yard between the
building and the field. Not worth 0.18 of a unit between cows.

Depth went the same way but less far — 5.1 across the five rows against the
pen's 4.9 — because `PEN_ROW_MARGIN` has to give the last row 1.01 of floor
behind it and that is most of what the extra depth bought.

One constraint got tighter and it is the only measured number in the block.
The gable walls are solid where a fence was not, and the job queue stops her
`STAND_OFF` (0.66) short of what she was sent to, with a body radius of
0.35. So the last row needs 1.01 of floor behind it or she finishes the
errand pressed against the south wall. `PEN_ROW_MARGIN` is 1.1 — that, with
a handspan.

### What the purchase buys now

The pasture announced itself by putting a fence up. Something had to take
that job, because a purchase with no effect on the world is a purchase the
player has no reason to believe in.

Stall gates were the obvious answer and the wrong one: they would sit across
the open face, in the one sightline the whole building exists to keep clear,
and she would walk through them every time she went to milk a cow. What the
120 coins buy is bedding — straw down and a trough in every stall. The
building itself is never hidden. It stands on an unbought farm the way an
empty stable stands on a real one, swept and waiting, and hiding it would
have meant either an invisible wall where its walls are or a building that
pops into existence on a button press.

The save key is still `pasture`, and it is staying that way. It named a
fenced rectangle that no longer exists, but every save in the wild has that
field under that name and renaming it would buy a migration and nothing
else: the flag means what it always meant, which is that you have somewhere
to keep animals. What the player is sold is named in the UI, which is where
names are for reading.

### Four things a screenshot found that arithmetic had not

The building was measured before it was looked at, and then looked at, and
the looking changed four things:

- **The troughs were lost in the straw.** At 0.3 tall on a 0.08 floor with
  0.07 of bedding under them they stood eight centimetres proud and read as
  lumps in the litter. The arithmetic was there to be done and was not done.
  They are 0.5 now.
- **The partitions ran the full depth of the building**, which turned the
  open face into five separate mouths and left her stepping over a beam
  every time she walked along it. They stop a third of the way back now,
  which gives the building what a real stable has — a walkway down the open
  side with stalls off it — and it is the same walkway the job queue already
  sends her down. The animals' own x range was pulled back to match, via a
  second exported rectangle, so nothing stands in the aisle.
- **The gable ends were blank.** Four and a half metres of limewash facing
  the shot the game opens on: a building-shaped panel rather than a
  building. Daub-and-timber hangs its frame outside, so a post and two
  braces per end is both the honest detail and the cheap one. First attempt
  centred them in the wall, where a 0.35-deep brace on a 0.3 wall pokes five
  millimetres through to the inside and z-fights the limewash there — which
  the next screenshot showed as a diagonal scar across both interiors.
- **Two of the five moved plants were invisible.** The dooryard planting had
  hugged the farmhouse's east wall, which is now one to two thirds of a unit
  in front of the stable's open face — in the sightline and across the walk.
  Moving it to the gable ends fixed that, and a shot of the north-west
  corner showed the orchard's own scatter already crowds that end with
  conifers taller than the building. Two went south instead, where the
  dooryard camera looks.

### Forty-seven draw calls for one building

The draw-budget test failed at 285 calls against a ceiling of 260, and it
was right to. The farmhouse was one loaded model; the stable as first built
was forty-seven separate slabs, each its own mesh and each its own draw.
Nothing about that was necessary — it was just the shape the code fell into,
one `slab()` call per thing, the same way `barn.js` is written.

The ceiling's own note says it exists to catch this: "un-instancing the
foliage or the sixty-odd hand-placed props would blow through the call
ceiling immediately." Raising it to fit the building would have been arguing
with the instrument, so the building was fixed instead.

Slabs are now collected into batches and merged, one mesh per material per
batch, with `BufferGeometryUtils.mergeGeometries` — already vendored and
already in the service worker's manifest. A batch exists for each thing that
has to hide on its own and one for everything nailed down:

    three walls, two draws each (limewash, timber frame)    6
    the roof (slate, ridge timber, gable infill)            3
    the fabric (floor, posts and beam, partitions)          3
    the bedding (straw, troughs)                            2
                                                           --
                                                           14

The per-slab transform is baked into the geometry at collection time, since
a merged geometry has nowhere to carry one afterwards. The only thing given
up is moving or hiding a slab individually, and nothing in this building
wants to: the walls hide as groups, and a `Group`'s `visible` takes its
children with it — which is also what now keeps each wall's trim attached to
it, a thing `barn.js` had to be taught by hand after leaving white trim
hanging in the air.

Two figures worth keeping. Merged, the worst case is 258, so the stable
costs about eighteen calls more than the farmhouse it replaced rather than
forty-seven. And 258 against 260 is not headroom — it is a ceiling that has
stopped meaning anything — so it was re-measured and set to 300, which is
the same proportional margin 260 had over the 223 it was set from. The barn
is still a mesh per slab, about thirty-two of them, and is where to look
first if that number ever needs to come down again.

### The camera centre, which turned out not to matter much

`VIEW_CX` was the midpoint between the field's west fence and the pen's east
one — the two places she had to be — and that expression died with the pen.
The replacement is the farm's own centre, and the arithmetic that made it
safe is worth writing down because the instinct was that it would not be:
the frame is about 24 units wide at the target's distance in landscape (48
degrees, 15.2 units back), the farm is 25.3 wide, so opening on the whole
farm costs no pull-back at all. The old "it must hold both fences" concern
dated from a farm 15 units across and a camera much closer.

What the screenshots then showed is that it matters less than any of that
suggests: the chase camera takes hold within a second of load and the
opening composition is gone. It is the shot the game opens on, not one it
has to hold.

A related non-result: on a portrait phone the frame is about 6.2 units wide,
which means the old formula's "both fences in shot" was already false there
and had been for some time. Nothing was done about it — the chase camera is
the answer on a phone — but it is recorded so nobody re-derives the
constraint from the comment that used to state it.

---

## 40. A hundred and five trees that were not there

A player reported walking and driving through trees. They were right, and
the number was worse than it sounds: the farm draws about a hundred and
fifteen trees and stopped you at ten.

The ten are the orchard, hand-placed with `blocks: 'trunk'` on each line.
Everything else went through `scatterInstanced`, which draws a species,
records how many it drew, and never touches `SOLIDS` — so the hillside
fringe, both roadside belts, the market's trees, the city's, and the six
pines of the villa avenue were all scenery you passed through. Eleven more
hand-placed trees away from the farm had simply never been given `blocks`.

The collision system itself was blameless and that is worth saying, because
it is where the time would have gone. `keepOutOfSolids` resolves a post
correctly, `carBlocked` checks posts and boxes with the car's own radius,
and `moveWithCollision` cuts a step short enough that nothing can be jumped.
Every one of those was right. The bug was entirely in what got registered.

### The comment that was already true in its own mind

The villa avenue's note read:

> Trees carry trunk colliders, so the pairs are set wide enough that the gap
> between them is a lane and not a slalom.

Both halves were false at once. Those trees carried no collider, and the
pairs were *not* set wide enough — the second pine stood 1.27 units from the
middle of a carriageway 4.4 wide, which is to say inside it. Nobody noticed
in either direction, because you drove through the tree.

Giving every tree a collider made the sentence true and the placement false
on the same afternoon. Five hand-placed trees had to move: four villa pines
and one at the market, the largest move 3.4 units. The scatter's own trees
needed none — their `accept` predicates had been written as though trunks
were solid all along, which is the second place this gap existed in intent
before it was closed in fact.

### Where the line between scenery and obstacle actually falls

The old rule was sound and had been drawn by eye: *ankle-high clutter does
not collide, because it would be an invisible kerb everywhere she goes.*
Measuring every prop against the 1.6-unit farmer showed where it belonged:

      signpost        1.70   taller than she is
      barrel          0.75   hip
      chest           0.55   knee
      box             0.50   knee
      ------------------------------------------- solid above this line
      flower          0.29   ankle
      rock_largeA     0.26   a flat slab, 1.2 across — you step on it
      grass_large     0.25
      plant_bush      0.24
      stump_round     0.21
      rock_smallA     0.19
      log             0.17

So a signpost a head taller than the farmer was something she walked
through, as was every barrel and crate in the dooryard. They stop her now.
The two wide-but-flat cases, the large rock and the log, are judged by
height rather than footprint on purpose: what makes a thing clutter is
whether you would step over it, not how much ground it covers.

### What making things solid broke, and what it cost to fix

Turning twenty-three props and a hundred trunks solid moved obstacles into
places that had never had to be clear before. The dooryard had been dressed
over several passes by an eye that knew nothing in it would ever stop
anybody, and that assumption was load-bearing in more places than it looked.
Found by sweeping, not by playing:

- **A signpost in the market carriageway**, 0.19 from the centre line.
  Signposts stand at the roadside by design, so three of the four moved back
  to a measured setback rather than becoming passable again.
- **Four crates and a barrel narrowing the farm paths.** The spine is 1.1
  wide and a crate with its collision halo ate half of it. All four moved,
  none by more than 0.6.
- **A barrel 0.4 behind the parked car.** Not a trap — a ray cast over 36
  headings showed twelve units clear in twenty-one of them — but reversing
  hit it instantly. Moved 1.2.
- **The city lane passing 2.37 from a solid** against a 2.5 bar, which is
  the suite's own guard doing exactly its job.

Nothing in the job queue's reach was affected: that sweep reported zero both
before and after, because the stalls are inset 0.35 and the dooryard is not
in it.

### Four more the suite found, and the lesson in how they were fixed

The first full run after all that came back with four failures, and the
instructive part is that three of them were one mistake wearing three hats.
The dooryard's clutter had been nudged clear of the *paths* by checking each
prop's centre, and centres are not footprints. Two crates ended up on the
pond's west rim — 438 points inside both the water's exclusion zone and a
solid, which is the seam the suite has a test for. The same two crates
turned the gap between the spine and the water into a 0.55-unit pinch she
could not walk through, which broke the pond test and the dooryard walk.

Chasing that with one more nudge each time was the wrong method and produced
exactly what it deserved: a crate moved out of the pond landed where she
exits it, a chest moved off the water landed on the same line. The fix that
held was to stop nudging and state the constraint — **keep a clear walkable
ring round the pond, and keep the one line west along the dooryard open end
to end** — then solve every prop against it at once. The second of those is
not a number anybody chose; it is in the suite's own comment, which has said
for several passes that the last leg of that test "runs west along the
dooryard, which is the one line west that no wall stands on."

The fourth failure was the orchard's scale test, which had always read
*every* trunk collider and could do that safely while the orchard was the
only one. Scattered trees are 3.4 units and up against the orchard's 4.2, so
it started failing on a roadside tree seen across two fields. It is scoped to
the farm now, and the way it tells them apart is itself a measured fact:
`onHillside` requires ground that has begun to rise and ROAM stops her
inside the flat, so the trees on the farm *are* the orchard.

### The one test rule that had to be relaxed, and why that is not a cheat

`no exclusion zone overlaps another` flags two solids whose collision boxes
touch. Fourteen pairs appeared, every one of them a crate against a wall or
a barrel beside a stall — which is where dressing goes. Moving all of them a
clear unit off every building would have made the farm look like its own
props were afraid of it.

The rule now exempts a pair when either side is dressing, judged by
footprint: nothing the game calls a building, stall or vehicle is under a
unit across, and nothing in the survival kit is over one. That is a real
weakening of a real test, so it is worth being precise about what still
protects the player there, and it is not an argument — it is the escape
test, which walks the whole farm and requires every point she can stand on
to be a point she can get out of. It was run against all of this dressing
before the rule was touched, and it passes. The property that matters is
checked directly; the pair check was only ever an approximation of it, and
the same section already made that exact argument for the barn's own
corners.

### The number that had to be derived rather than chosen

`TRUNK_ROAD_SETBACK` is new and is the one figure that could not be eyeballed:
half the carriageway, plus the car's radius, plus the widest trunk the
scatter can make, plus half a unit to drift on a bend. 4.36.

The hillside fringe had been held to `ROAD_CLEARANCE` instead — 3.8, which
was written for *looks*, with a comment about not brushing a wing mirror.
Against solid trunks it leaves a trunk edge at 3.24 and a car edge at 3.30:
six centimetres of overlap, and a drive that stops for no visible reason.
`CAR_RADIUS` moved up the file to sit with the other clearances so the
scatter could be measured against the thing that would hit it.

### The second round, which was all about the car

The next full run failed four driving tests, and the diagnosis is the useful
part: three of them — the dooryard walk, the market shop opening and
closing, the drive out to the cottage — had nothing individually wrong with
them. They all begin by driving off the pull-in, and the pull-in was walled
in. A ray cast with the car's own radius showed the western arc had gone
from twelve units of clear ground to under one.

The cause was mine and it was the same blind spot three times over: every
prop had been re-placed against the constraints that *walking* cares about —
the pond, the paths, the lane west — and the car has a radius of 1.1 against
her 0.25, needs room to turn, and stops dead where she would slide. A barrel
moved out of the pond's rim landed in the only space the car had to
manoeuvre in.

So the constraint set grew a fourth member, and the final solve ran every
remaining prop against all of them at once: clear of the pond's ring, clear
of the paths, clear of the lane west, and **four and a half units clear of
the parked car, with every road passable by a vehicle 2.2 wide**. The
barrels ended up grouped by the barn, which is where barrels belong anyway.
All five lanes now report zero blocked points along their whole length.

### One consequence, stated rather than smuggled

Open country is no longer open in every direction, and the measurement is
blunter than the first draft of this section claimed. A ray cast over 72
headings out of the pull-in finds that **no straight line reaches the
eastern or western edge of the world at all** — a trunk stops every one.
Two headings still run out to the southern edge.

Nothing is enclosed: all five roads are clear end to end and tested to be,
the farm itself is untouched, every destination is reachable, and the ground
just inside three of the four edges is still drivable. But the belts of
trees round the farm and along the roads are walls now, which is what was
asked for and is also a real change to how the map plays.

The test that drove due east to prove the world has an edge could not
survive that, and the fix was not to find another heading and hope. It asks
the rule where the rule lives — past the edge is off limits on all four
sides, and the ground just inside is not — and keeps a drive, aimed down one
of the two lines that still reach an edge, to prove the rule holds against a
car actually arriving at it.


## 41. Farm City, step one: the ground, the roads and the signs

The town north of the farm is becoming Farm City, in five steps. This is
the first, and it builds nothing you would call a building: it is the site.
Level ground for a town to stand on, a High Street to stand along, a second
road in, and signs that say where every road goes. The shops, cafés and
restaurants, the police station and the city hall come after, and each needs
the ground under it to be flat and the street in front of it to be a street.

### The ground

The terrain was flat only inside the farm's rectangle, and rolled ±2.2
everywhere else — including under the old city, whose houses stood level
only because the kit's buildings have deep plinths. A High Street forty
units long on that ground would have had shopfronts on stilts at one end
and buried at the other.

`TOWN_LEVEL` is a second levelled rectangle, x −14 to 40 and z −46 to −21,
and `terrainHeight` now takes the distance to the *nearest* level area
rather than to the farm alone. Taking the nearest instead of blending keeps
each plateau's edge exactly where its rectangle says it is. A test reads
every whole-unit point of the plateau and requires all of them to be zero.

The south edge, −21, was a choice. The farm's level ground stops at −15,
and a town plateau that came down to meet it would have joined the two
into one plain. The first draft of the comment said the six-unit seam
between them was "a low ridge". Measured, it is not: within a few tenths of
level across the farm's width (+0.42 at x −10, −0.40 at x 20), falling to
−1.4 past the farm's east corner. It is a shallow hollow, and the comment
now says so. The town road dips 0.57 into it on the way up.

### The roads

The square's old cross street went nowhere by design. **High Street**
replaces it: it starts in the square and runs east to x 36.5, on the level
ground all the way. Its west end was first laid 1.99 from the house on the
square's west side, inside the 2.5 every road is held to; it now starts at
x −2 and clears it by 2.57. One house at (14.5, −32) stood where the street
had to go, and moved to (17.5, −37.6), turned to face it.

**The town road** forks off the city road a third of the way up the farm's
east side and climbs into town at High Street's east end, where Step 3 puts
the city hall. Two roads in make a loop — up the city road, along High
Street, back down the town road — which is what makes the town somewhere
you drive through rather than into and back out of, and what gives the fork
the one real choice on the map for a sign to offer.

Every road still clears every solid by 2.5 or more along its whole length,
with no point that stops the car.

She can walk the town, and the walk region changed shape to let her. It
used to be a circle round the square, which stopped thirteen units out —
halfway down a street now forty long. It is the levelled rectangle, held
half a unit in from its edges, and checked before the circles. The tool
shop still asks the old circle, because the tool merchants are still in the
square until Step 2 gives them a shopfront.

### The signs

Six fingerposts, one at every junction, and two welcome boards, all in
`signs.js`.

**Nothing on a sign is an angle somebody typed.** A junction's arms name a
place, a road and a direction along it; which way an arm points is read off
the road itself, two and a half units out from the junction, far enough
that the junction's own bend does not decide it. Some arms point the same
way as each other, and that is the network: from the cottage turning, the
market and Farm City are both south.

The test does not trust that. It builds a graph of every sample of every
road, joins samples on different roads within a unit of each other — which
is what a junction is — and runs a shortest-path search from each place
named. Every arm has to point within 20° of the way that search leaves the
junction. Flipping a single arm to check the test catches it gave 179.5°.

**Where a sign stands is found, not chosen.** §40 recorded nineteen nudged
props, each of which solved the test in front of it and caused the next.
So each fingerpost rings out from its junction and takes the first spot
that is clear of every road by `SIGN_SETBACK` — half the carriageway, the
car's radius, the post's collision box and a margin, 4.0 — clear of any
solid, out of the pond, off the farm and on the map. They came out between
4.01 and 4.10 from the nearest road centre.

The first look at the town square found its post 2.9 from a hand-placed
tree, with the canopy over the arms; the first look at the fork found a
scattered one a unit from the post. Two different fixes, because they are
two different trees. The scatter now respects a clearing round each sign
(4.5 for a fingerpost, whose arms reach 2.9; 3.6 for a board). The corner
search now refuses any spot within 4.0 of a tree that was already there.
The nearest tree to any fingerpost is now 6.46 away.

**Lettering is one size everywhere.** A sign whose words shrink to fit
reads as a mistake. Every label is fitted at the size the longest label
needs — 48 px on a 400-wide arm, which is 0.21 units of cap height on a
board 2.5 by 0.5. The first draft came out at 0.172 against the 0.21 its
own comment promised; the arm was enlarged rather than the comment. Black
on white, the colours of an English fingerpost, with a pointed end that
does the pointing.

**Welcome boards face the traffic arriving.** One on each road at the edge
of town, green, "WELCOME TO / Farm City / Please drive carefully" on the
face, and "THANK YOU FOR VISITING" on the back for the drive home. The city
road's board was first aimed at a spot on a bend, where neither verge had
room; the search walked back towards the farm and stood it a unit outside
the orchard fence, welcoming the apple trees to Farm City. It now stands on
the straight before the bend, on the open side. The test requires each
face within about 26° of head-on to the road's direction of travel.

**One draw call for all of it.** Every plank, post, finial and board is
merged into one mesh over one canvas atlas, 2048 × 512, with the board
designs deduplicated. The first atlas was 2048 × 4096 for the same content.
The farm view draws about 211 calls against a ceiling of 300.

Two things the screenshots taught. Extruded geometry's UVs are not 0–1, so
the solid-colour parts sample the centre of a swatch rather than trusting
the extruder. And lit like everything else, white paint went the grey of
the barn's shadow side; road-sign paint is retroreflective, so the atlas is
also the material's emissive map at 0.22, which brings the white back and
leaves the black lettering black.

Signs are solid. A fingerpost's post has a 0.8 box; a board, which turns
to face its road at whatever angle the road arrives at, has a row of small
boxes along it, because an axis-aligned box round a turned board is mostly
air.

### What CI caught that the local run did not

The test that drives the car into the edge of the world failed on CI and
passed here. Since §40 it had aimed south-east out of the pull-in, down the
one straight line a ray cast had found clear to the edge. The cottage
turning's fingerpost now stands six units along that line, and whether the
car clips it depends on the arc of the turn out of the pull-in — which is a
different arc at CI's frame rate than at this machine's. A ray cast after
the signs went in found one heading in 360 still clear from the pull-in.

That is the §40 lesson again, from the other side: the test depended on a
line through the countryside staying empty, and the countryside is where
signs go. It now drives by road to the end of the town road and casts its
rays from wherever the car actually stopped. It takes the widest clear
fan within a right angle of the way the car is facing, so there is no turn
to drift on. The car stops 0.03 short of the north edge. When Step 3 builds the
civic square there, that fan narrows, and the test will say so by name
rather than stop against a building.

The next CI run found a second test of the same kind. Leaving the market
reversed in a straight line, and straight back from the square points at
the south edge of the world. From the middle of the square that line is
clear for 12.2 units, against the 12 the test needs. Half a unit further
along it is 11.2, so whether the car got out depended on where it had
braked. That predates this step, and CI's frame rate found the short case
twice running. The car now backs up the road it came in on, steering the
tail after it, and comes out 12.05 from the centre at full reverse speed
on three runs out of three.

### Found, and left for later

The cottage west of the town at (−30.4, −26.8) is outside the levelled
ground, and the hollow under one corner leaves it up to 1.18 above the
grass. It predates this step and is not on the way to anything Farm City
needs; it is recorded here rather than fixed in passing.


## 42. Farm City, step two: the High Street

Six shops on High Street, seen from outside and not entered: a
Greengrocer, a Bakery with a tea-room table, a Café and a Restaurant with
tables under parasols, Hardware & Feed, and a Pharmacy across the road.
The tool shop moved into Hardware & Feed.

### The blocks, measured before anything was placed

The City Kit (Commercial) has fourteen blocks. All fourteen were loaded
in a browser and measured — bounding box, triangle count, materials —
and rendered side by side, then front-on through an orthographic camera
at 200 pixels to the kit unit. What that gave:

- **Every block is one mesh on the kit's one texture.** No merging needed
  to keep each block to a draw call.
- **The boxes are the buildings.** The suburban houses' boxes are twice
  what you can see, because they include each house's plot; these are not.
- **A storey is 0.4 kit units and a door 0.3.** At a scale of 6 a door is
  1.8 against the farmer's 1.62 and a storey is 2.4. One scale for every
  block, so a two-storey shop stands two storeys beside a three-storey
  one.
- **Three of the fourteen are five and six storeys** (`l`, `m`, `n`), and
  the skyscrapers are separate files again. None of them is used: the plan
  said no towers, and the tallest block on the street is four storeys at
  10.1. A test holds every block under 11.
- **The wall is not the box.** Rays cast at each front found the
  ground-floor wall 0.12 to 0.36 world units behind the box, depending on
  the block — the plinth and the window frames stand proud. The shopfronts
  are mounted on the measured wall, per block.

Five blocks are used, vendored through `tools/vendor.mjs` like every other
kit model.

### Where the street had room

Measured against the rule every lane is held to — 2.7 from the middle of
any road to any solid:

- **North side.** With the shop walls on z −33.2, every column from x −6
  to 36 is clear. The west end is closed by the cottage on the square's
  north-west corner; the east end, past x 28, is left for the civic square
  Step 3 builds where High Street meets the town road. Four blocks fill
  it, packed from the west a hand's breadth apart as a terrace.
- **South side.** The city road and the town road both climb through it.
  The one stretch a block fits between them is x 16.4 to 22.3. One shop,
  the Pharmacy, facing north.

Making room cost the town two houses. One stood where the shops had to go;
the other's box already reached z −44.9, a unit past the end of the world.
The two on the square's west side remain. The square's two stalls were the
tool merchants standing in for a shop the kit did not have; they went when
the shop opened, and their barrels, crate and chest went with them to
Hardware & Feed's pavement. The tree that stood where the Bakery is went
too.

The Pharmacy's back is 1.4 units past the town's level ground, over the
seam to the farm where the ground falls by up to a third of a unit. A
level patch the size of its footprint, and no wider, sits under it.

The blocks are tinted — sage, butter, terracotta, blue-grey, mint — by
multiplying their material, so the walls take the colour and the dark
ground floors and windows stay dark. A tinted block gets its own
materials: clones of a kit model share materials with the cached
original, and tinting in place would have painted the whole street the
last colour set.

### The shopfronts

The kit's ground floors are a band of dark grey. Two of the five have a
door; none has a window you can see into, a name, or anything to say what
is sold inside. A street of those reads as offices. So `highstreet.js`
builds, on the face of each wall:

- a painted shopfront — pilasters with plinths and capitals, a stallriser,
  display windows with glazing bars and a transom, a panelled door with
  glass and a brass handle, a stone step;
- a **fascia** with the shop's name signwritten in cream serif capitals
  with a gilt line, a cornice above it and console brackets at its ends;
- a **striped awning** with triangular cheeks, a roller box, iron arms and
  a scalloped valance whose scallops are real — cut out of the texture with
  an alpha test, so there is sky between them;
- a **hanging sign** on a scrolled iron bracket at first-floor height with
  the trade drawn, not written: an apple, a loaf, a steaming cup, a knife
  and fork, crossed hammer and spanner, a green cross;
- **display windows with the goods painted inside** — crates of fruit,
  loaves and cakes on shelves, a counter of cups and a chalked menu, laid
  tables with candles, tools on a pegboard over feed sacks, rows of
  bottles. A second canvas of the same layout carries only the windows and
  is the material's emissive map, so they read as lit rooms behind glass
  by day and are still lit after dark, while the paintwork beside them is
  not;
- outside: café tables with bistro chairs under eight-panelled parasols,
  chalk A-boards, a fruit stand, feed sacks, planters of flowers.

The colours are a real high street's heritage palette — bottle green,
navy, teal, oxblood, barn red — so each shop is distinct from its
neighbours and none is a brand.

**All of it is one mesh on one atlas**, 2048 × 1024: every shop on the
street is one draw call, the method `signs.js` set and the stable's
forty-seven-call first build taught. The atlas, the swatches and the
packing follow `signs.js`; its three geometry helpers are exported rather
than copied.

The widest low block holds two businesses — the Café in its one-storey
wing, the Restaurant in its taller half — because it is the one shape on
the street that reads as two shops side by side. The plan asked for two
cafés and a restaurant; the second café is the Bakery's tea room.

### What the tests and screenshots caught

- **She is 1.62 tall, not 1.45.** The first build was drawn against an
  older figure and hung the awnings' valances at 1.58. The test that asks
  her own model caught it. The fascia and awnings went up a tenth and the
  drop shortened: the lowest edge of anything she walks under is now 1.74
  (an awning's valance) or 1.96 (a parasol's skirt).
- **The fingerpost at the east end of the street stood at Hardware &
  Feed's corner** with "Town Square" through the awning. The corner
  search kept the post a unit off any solid, and an arm reaches 2.9. It
  now keeps posts 3.2 clear of anything taller than two units.
- **The welcome boards never knew where the fingerposts were.** Both are
  placed together and only reach `SOLIDS` once built, so a board could
  have stood on a post. It is told now.
- **The Pharmacy took the city road's welcome board's spot**, and the
  search walked the board back down the road to just off the orchard —
  the mistake §41 had already fixed once. It was re-aimed at the bend into
  the square and stands on the open west verge at (5.4, −18.2), three
  units below the plateau, where a driver coming up the road sees it with
  the High Street behind it.
- **Things on the pavement.** The produce stand stood 2.19 from the road
  where High Street bends towards the square, and the Bakery's A-board
  2.38, both inside the 2.5 the lanes test. The stand became a smaller
  two-crate stand against the wall, and the boards moved in from the kerb.
  Café tables in one long window overlapped each other and their A-board;
  the café and restaurant doors moved to the centre, one table per window,
  the board in line with the door.
- **The overlap test and the terrace.** It asks that separate solids
  stand half a unit apart, and the four north blocks are a hand's breadth
  apart on purpose: a terrace is built wall to wall. Its own rule is that
  walls of one thing may meet, so the terrace is one thing in `SOLIDS` —
  the boxes carry a shared id and keep their model for anything that asks.
  The planters, sacks and fruit stand are under a unit across, which is
  the test's definition of dressing that may stand against a wall.

A test floods the north pavement from the square to Hardware & Feed in
steps smaller than she is wide and requires it to get through.

**What it costs, measured.** The farm view draws 215 calls, four more
than Step 1 (the five blocks are one call each, the shopfronts one between
them, and from the farm most of the street is outside the frustum). With
the town in view — down the street, from its east end, arriving up the city
road, and an overview from above the farm — 55 to 105. The ceiling is 300.
Building the street is one long task while the page loads, about 100 ms on
this machine: the canvas drawing and the merge.

### What the full run caught that the targeted runs did not

Two failures under the full suite's load, both timing:

- **A farm test that has nothing to do with the town.** "Tapping the same
  plot twice does not queue it twice" sent two taps and read the queue in
  three round trips. The scene deliberately credits a walk with all the
  real time that has passed — the per-frame cap was removed for good reason,
  see the frame loop — so when the street's 100 ms build landed between
  them, the walk finished in one frame and the queue read nought. It passed
  on the commit before this step three times out of three and failed on
  this one three out of three, so it was this step's to fix. The taps and
  the read now happen in one synchronous turn, the way the test above it
  already reads its answer.
- **The drive to the tool shop.** First it overshot: at a few frames a
  second the car crossed the shop's stopping circle between frames. Then,
  sent on from the square along High Street, it circled: the city road
  comes into the square heading west and High Street runs east, a hairpin
  for a car on an eight-unit turning circle. A driver would take the town
  road, which climbs to High Street's east end five units from the shop, so
  the test does, and brakes then coasts to a stop rather than braking into
  reverse. It holds eight runs of eight at two workers, which is what the
  suite and CI use; at three workers on four cores the steering wanders on
  roads this test has always used, and that is not a load anything runs at.

That the square no longer opens the tool counter is held geometrically —
the shop's radius stops more than twice its own length short of the square
— rather than by a drive that has to be in the square on a frame.

### And what CI caught after it was pushed

Two shards green at twelve minutes and the third cancelled at twenty, the
limit — with two failures in it before the clock ran out: the farmer's walk
cycle not seen while she walked, and the drive to the market not arriving.
Both passed here and on Step 1's CI. Both are what a long frame does: the
street was built once the kit blocks had loaded, which on CI's machine
lands in the middle of a test, and the walk credits the whole stall as one
frame.

Nothing in the street needs the kit blocks; every piece of it is built in
code. So it is built now with the barn, while the scene is being set up,
and the long task is part of loading rather than of play. And the workflow
has four shards, as its own comment said to do when one reached twenty.

### Left for Step 4

The pavements are grass. Kerbs, paving, street lights, and the windows
brightening at night are Step 4's, and so is a draw budget asserted for the
town in view rather than measured here.


## 43. Farm City, step three: the City Hall and the Police Station

Neither is in any kit: the mirror has houses, shops and towers, and no town
hall or police station. Both are built in `civic.js` from boxes, cylinders
and a few extruded shapes, the way the barn and the stable were. So is the
civic square in front of the City Hall.

### Where they went

- **The City Hall closes the east end of High Street.** It takes the one
  plot left on the north side, between Hardware & Feed and the edge of the
  world: x 29.7 to 42.3. Its steps stop 2.8 from the middle of the road,
  where the street ends, and its back is just under a unit inside the
  world's edge. Its front faces south across the street onto the square.
- **The civic square is on the south side of the street's east end.** The
  town's level ground stops five units from the kerb there, and a fountain
  with benches round it is seven and a half across. A level patch extends
  it, the way the pharmacy's did; the seam to the farm is still two and a
  half units wide at its narrowest.
- **The Police Station is on the old square's north-west corner**, facing
  it, where the last cottage stood. Not at the civic end: a police station
  belongs where people come and go, and the square is where the two roads
  into town meet.

The town's level ground used to end at x 40. The City Hall reaches 42.3,
and the test that reads the ground under every civic building found its
east end, and its square's east beds, standing on the hills. The plateau
now reaches 42.8.

### The City Hall

A stone block on a podium, its ground floor rusticated, with a string
course and a balustraded parapet. A portico of six columns, each with a base
and capital, carries an entablature with CITY HALL incised in the frieze and
a pediment with the town's wheat-sheaf in a medallion. Sash windows sit in
stone architraves on three faces, and the great door has a fanlight. Behind
the portico a clock tower rises from the roof: a stone shaft with corner
pilasters, dials on its front and west faces, an open belfry with a bell, a
copper dome, a lantern, and a gilt weathervane at 18.4. That makes it the
tallest thing in town by more than four units, and a test holds it there,
and under twenty.

**The clock works.** Its hands are meshes, turned every frame to the farm's
own time of day — `daySkyState`'s phase is nought at noon, so the hour is
twelve plus a day's worth of the phase. A farm day is ninety seconds, so the
minute hand visibly sweeps. The test sets the farm's clock, lets a frame
draw, and reads the angle of each hand back off the meshes. It does not
restate the sum. At night the dials are lit, as a town clock is.

The first look at it found **the pediment invisible**: a triangle of the
same stone as the parapet behind it, with no edges, and from the square it
vanished. A pediment reads by its raking cornices and a recessed tympanum,
so it has both now, and taller columns lift its apex above the parapet.

### The Police Station

Red brick, two storeys, and plain on purpose: the opposite kind of building
to the City Hall. Stone quoins run up every corner, alternately long and
short. There is a stone plinth, a string course, a cornice and a coped
parapet. Across its front, between the floors, is POLICE STATION, white on
navy. Over the entrance a canopy sits on iron brackets, and above it the
**blue lamp**: four panes lettered POLICE in an iron frame under a pyramid
roof, lit. There is a roller-shuttered garage, sash windows with stone
sills and lintels, and a radio mast on the roof.

The two police cars are the kit's own (`car/police`, with its light bar and
push bar), at the kit's size like the farm's car. They are reversed into
marked bays on a tarmac forecourt. The first layout parked the second car
across the front door, and the test that walks up to the door found a
police car where the pavement should be. The bays are in front of the
garage and the window now. The station became a little shallower so the
cars clear the house next door by the half unit separate solids are held
to.

### The civic square

The square is flagstoned, with a darker kerb. In the middle is a tiered
fountain: an octagonal basin with a rim, a pedestal, two bowls and a copper
finial. Four benches on the diagonals face it, there are flower beds in
three corners, and the town's flag — green, a white band at the hoist, the
gold sheaf — flies from a pole on a stepped base, rippling.

**The basin first hid its own water.** It was a solid drum and the pool was
inside the stone. It has a raised rim now, and the water lies within it.

**The fountain's collider is a circle.** A box round an octagon reaches
three units out at its corners, and with the benches at three and a half,
that closed the way round the fountain on all four diagonals. The test that
walks a ring round it found it. The basin is a round solid now, the pedestal
a small box standing up out of it, and the benches moved out by a fifth of
a unit.

That split also mattered to the signs. The rule from §42 keeps fingerposts
an arm's length from anything tall, and at first it counted the flagpole
and the whole fountain. That left the corner at High Street's east end with
nowhere to stand, and the fingerpost there was not built — a warning in
the console, and the test that counts six fingerposts counted five. A
fingerpost is only kept off things that are tall *and* wide now: a
building, the fountain's pedestal. The east fingerpost points the way to
the City Hall, and so does the square's.

### Three materials

Everything static is merged by material, and there are three: stone and
brick, each a small canvas tiled at its real coursing so no wall is a
stretched picture, and one atlas for everything with lettering or a
painted face. The water, the flag (which moves) and the clock's hands
(which turn) are their own meshes.

### What the full run found: the town costs the farm

Three failures, and they were one finding. **The worst case the game can
reach** — every plot grown, every pen full, a hurricane coming — came to
104,468 triangles against the 100,000 it is held to. **No sun falls on the
clouds at midnight**, which has a window of a few seconds of farm time to
read its answer in, missed it, because frames had got slower. And **the car
cannot be driven off the edge of the world** found no clear line from the
end of the town road, which §41 had said would happen once Step 3 built
there.

A breakdown of the worst-case frame, mesh by mesh, rather than a guess:

- The town's own building is modest: 2,900 triangles of shopfronts, 2,800
  of civic stone, 1,800 of civic atlas, and 7,900 of kit blocks.
- **The two police cars were the most expensive thing in it**: the kit's car
  is six meshes, and the pair came to about 6,300 triangles and twelve draw
  calls, for two cars forty-eight units off in fog.

So, three changes:

- **Detail the camera cannot see is not drawn.** The cafés' tables, chairs
  and parasols, the boards, the stands, the planters, the square's benches
  and flower beds, and the police cars are each drawn only while the camera
  is within forty units of them. From the farm the town is forty to
  fifty-five units off, and at forty the fog is a third of the way in,
  which is where a café chair stops being a chair. Each shop's furniture is
  its own mesh for this, so one shop's chairs go without its neighbour's.
- **Triangles nobody sees, cut.** The flower beds were a plant per bloom,
  1,700 triangles; they are a mound of green with a scatter of flowers on
  it now. The station's quoins are seven courses a corner instead of
  fourteen: the rhythm is what reads. A window's surround is one plate
  behind it, not two jambs and a head. Columns have ten sides, not
  fourteen. A café chair's legs are two crossed frames, not four posts.
- **The edge drive is put at the end of High Street, facing east**, along
  the line past the City Hall's steps that this step left open. No road end
  in the game faces open ground to the edge any more — the map is full,
  which is the town working — so `putCarAt` puts the car there, refusing
  anywhere the car could not be, and the drive to the edge and the stop
  against it are the same as before.

Measured after, three runs: 93,000 to 97,000 triangles, and 259 to 263 draw
calls, against ceilings of 100,000 and 300.

### And what it costs a frame

The next full run turned up two walking tests, and comparing them against
earlier commits told the story. On Step 1's commit the phone test that
plays the whole loop with the stick passed four runs in four. On today's
code it failed one in three. So the town had made it worse, and two things
were found.

- **Shaders compiled mid-play.** Three.js compiles a material's program on
  the first frame that draws it, and Farm City brought half a dozen new
  ones. All of them landed on the first frames of play, on a software
  rasteriser, where the walk credits the stall in full. The scene now
  compiles everything it has with `renderer.compile` before the test
  surface exists, so it is part of loading.
- **The town costs the phone's view about a seventh of its frames**: 5.3
  frames a second on Step 1, 4.6 now, measured on that viewport. Hiding the
  code-built town brings it back. Finer measurement than that was noise at
  under five frames a second, and this is recorded as a cost, not
  explained away. Winning it back is Step 4's job.

Then the full run after that turned up two more walking tests, and they
pointed somewhere better. Each failed on the first run in a browser and
passed on repeats, and in steady state the 1280 × 720 view now took more
than 400 ms a frame where Step 1's rarely did. Turning each part of the
town off for ten seconds at a time, each part's cost could be measured, and the
answer was not geometry: **the High Street's shopfronts cost 58 ms a frame
and the road signs 41**, and both had their textures at the renderer's
maximum anisotropic filtering. On a GPU that is close to free. On a software
rasteriser it is the most expensive thing in the frame. With it off there
the shopfronts cost 14 ms and the signs 5, the whole frame got 30 ms
faster, and the walk-cycle test went from half its runs failing to none. A
GPU still gets full anisotropy, which keeps lettering sharp at a slant. The
farmhouse walk still fails a run in four or so, and on Step 1's commit it
failed two in six: that one is older than the town.

The phone test is one long walk, so it scales with the frame rate. Its
budget went from three minutes to five, with the measurement in its
comment, and its helper's last-step nudges are now in proportion to the
gap left: a fixed nudge at four frames a second carried her past the tile
and back. The farmhouse walk passed three runs in three on today's code
and failed two in three on the commit Step 2 was pushed as. That commit
still built the town mid-play. That margin is thin, and Step 4,
which is about detail and night, has to pay for what it adds out of it.
With the town in view the frame costs 41 to 65 draw calls.


## 44. Farm City, step four: the streets, the night, and the bill

Step 4 was meant to be detail, night and performance. In the event Step 3
paid most of the performance bill: anisotropic filtering, distance culling
and up-front shader compilation are all recorded in §43. What was left was
the streets themselves, the town after dark, and two merges.

### The streets

`streetscape.js` builds what is between the buildings.

- **Pavements and kerbs.** High Street gets stone paving out from a
  kerb at the carriageway's edge. On the north side it runs to the shop
  walls; on the south it is two metres wide. It narrows where it has to:
  at the City Hall's steps, the pharmacy's front and the civic square's
  edge. It is built from High Street's own samples, so it follows the bend
  into the square. It breaks wherever another road comes in, because a kerb
  across the mouth of a road is a kerb nobody can drive over. The paving
  sits at 0.075, under the 0.08 top of the stone step at every shop door:
  laid over it, it would have buried them.
- **Street lamps.** Victorian, with a moulded base, a fluted post, a gold
  collar, a four-paned lantern under a pyramid roof, and a hanging basket of
  flowers on a bracket towards the road.
- **Two zebra crossings**, with a Belisha beacon at each end — a black and
  white banded pole and an amber globe that blinks once a second, day and
  night, as real ones do.
- **Bunting** strung from lamp to lamp along the shops.

### Where a lamp can stand was measured

The first layout put the north side's lamps at the party walls between
shops, which is where they look right. Two of them closed the pavement. The
High Street test that floods the north pavement from the square to Hardware
& Feed stopped at x 9.6. Between x 8 and 20 the cafés' and the restaurant's
tables leave exactly one way along the pavement — the lane between the
tables and the kerb — and a lamp at the kerb anywhere there fills it.

Rather than move lamps one at a time until the test passed — the method
§40 recorded as the mistake — the flood was run with a lamp added at every
fifth of a unit along the kerb. A lamp keeps the pavement open between
x −0.4 and 8, between 20.2 and 24.8, and past 27, and nowhere else; a
beacon the same, give or take. So the north lamps stand at 4.4, 23.4 and
29.9. The terraces are lit by their own windows and by three lamps on the
south pavement opposite. The crossing moved from x 19.6 to 20.4, the
nearest point past the terraces where its beacon leaves the way open. The
chosen set was flooded together before it was written in.

One more came out of the road test. A lamp at x 1.4, where High Street
bends into the square, stood 2.03 from the city road's end, which comes
into the square right there. It is at 4.4.

### At night

The lamps come on through dusk, the way the yard's lamps do, rather than at
a switch. None of them is a light. A forward renderer pays for every light
on every pixel, so a dozen lamps would be a dozen lights. Instead the glass
glows (and blooms where bloom is affordable), and each lamp throws a pool
of warm light on the paving: a soft disc drawn additively, faded in as the
glass comes up. The shop windows and the City Hall's — lit from inside all
day, faintly — come up with them, and the clock's dials are lit.

The pools are the one unlit, textured material in the scene on purpose, and
the full run said so: the check that nothing is accidentally unlit — written
for kit characters that declare themselves unlit and stay noon-bright at
midnight — flagged them. They are light, not a surface, so the check now
passes additive materials and still catches what it was written for.

The tests set the farm's clock to noon and midnight and read the lights.
For the beacons they ask for the state at a chosen second, because a
blink seen by timing frames on a rasteriser drawing four a second would
be a coin toss.

### The two merges

The five High Street blocks were five draw calls. The two police cars were
twelve: the kit's car is six meshes, one per wheel, a body and a grille.
Once loaded, each set is baked into one mesh, and the tint each block was
given rides along as a vertex colour, so one material draws the terrace
in its five colours. The first attempt merged nothing. Each block is its
own glTF file, so each parsed its own copy of the one kit texture, and
grouping by the texture object found five groups of one. They are grouped
by the kit material now. The solids were measured off the loaded models
and are unchanged.

### The bill

Measured after, against the ceilings of 300 calls and 100,000 triangles:

- **The farm's worst case**: 263 to 264 calls and about 93,900 triangles,
  level with Step 3, with the streets added. The merges paid for them.
- **Inside the town**: 15 to 25 calls and 30,000 to 38,000 triangles, down
  High Street, at the City Hall and at the Police Station. **From above the
  farm, looking at the whole town**: 63 calls and 92,500 triangles. That is
  the view nearest the ceiling, and a test now holds all four to it.
  `drawCostFrom` renders the frame from a camera put there, with the town's
  detail decided for that camera. Its first version reported 161,000 from
  inside the town. That was this frame and the previous one together:
  `renderer.info` is reset once a frame here, not per render. It resets for
  its own render now and puts the frame's figures back.
- **The phone's view**: 5.2 to 5.3 frames a second on the software
  rasteriser, which is Step 1's figure. Before the anisotropy fix in §43
  it was 4.5.

### What CI caught

The drive to Hardware & Feed failed both attempts on one shard. A trail of
the car every three seconds, recorded under the same load here, showed two
ways for it to fail. One run left the city road on a bend at eleven units a
second — at CI's frame rate a car at full speed moves three or four units
between frames, further than the point it steers for — and spent the rest
of the test against the barn. Another stopped the moment the tool counter
opened, which is at the edge of the counter's reach, and could coast back
out. The drive is held to six-tenths of full speed now, and it stops well
inside the counter's reach or at the town road's end, never at its edge.
Ten runs in ten under load.

### Left for Step 5

Renaming City to Farm City in the interface and the help panel, and the
last of the documentation.


## 45. Farm City, step five: the name on the tab

The town has been Farm City on its own signs since Step 1, and "City"
everywhere a player taps. Now it is Farm City in both places: the tab, its
entry in the help panel, and the label on every tool's button while the
counter is shut.

- **The tab** says "🏙️ Farm City". On a 360-pixel phone it wraps to two
  lines inside its button, like its neighbours' icons and words already
  stack there. Nothing overflows: the page is 360 wide at 360, every tab
  51 by 63, and the mobile suite's touch-target and sideways-scroll checks
  still hold. The tab's id and `data-tab` stay `city`, which is the code's
  and the save's name for it.
- **The buttons** say "🏙️ Farm City · 120💰" while the counter is shut. The
  first wording, "In Farm City", wrapped the price onto a second line on
  desktop, where each card is about 180 pixels wide. The wordier
  explanation is the note above the list, which names Hardware & Feed and
  the High Street.
- **The tests** found the tab by the pattern `/City/`, which now also
  matches the upgrade buttons' own labels, since they mention Farm City's
  High Street. They select it by `data-tab` now, the way the Market tab
  already was.

### Farm City, all five steps

| Step | What it built | Art bible |
|---|---|---|
| 1 | The town's level ground, High Street, the town road, fingerposts at every junction, the welcome boards | §41 |
| 2 | Six shops on High Street, with shopfronts, awnings, hanging signs, lit windows and terraces; the tool shop moved into Hardware & Feed | §42 |
| 3 | The City Hall with its working clock, the Police Station, the civic square; the town's cost to the frame found and paid | §43 |
| 4 | Pavements, street lamps, zebra crossings, bunting, the town at night; the blocks and police cars merged | §44 |
| 5 | The name in the interface, and this record | §45 |

What is honestly still open:

- **The view of the whole town from above the farm** costs 93,000 of its
  100,000 triangles (92,500 before §46 closed the pavements' edges). That
  is the margin any more detail has to fit in.
- **The phone test that plays the whole loop** has a five-minute budget,
  for the reason recorded in §43. Its runs take one and a half to two
  minutes.
- **The farmhouse walk** fails now and then under load, as it did on
  Step 1's commit before any of the town existed (§43). CI retries it.
- **The cottage west of the town** still floats up to 1.18 over a hollow
  (§41). Its grounds are not part of Farm City.

## 46. Farm City, the audit: five bugs the tests had not asked about

After all five steps were green, each was gone back over: screenshots by
day and by night, and probes that asked what a player would find rather
than what the tests already checked. Five real bugs came out of it, and
one wording error. Each fix has a test, and each of the four new tests was
run against the code before its fix and fails there.

- **The civic square's south half could not be walked on (Step 3).** The
  square's level ground runs to z -17.6, but the town's walk was the town's
  rectangle alone, which stops at -21.5. She was held a step past the
  fountain, with the south benches, two beds and the welcome-board side of
  the square out of reach. That was 55 of the square's sampled points. The
  walk is now the town's rectangle and the square's together. The first
  version of that fix left a half-unit gap between them, because each was
  held half a unit in from level ground that overlaps by exactly half a
  unit. A point in neither rectangle belongs to the farm, so she would have
  been teleported ten units. The square's walk now runs its north edge on
  into the town's. *Test:* a flood fill from High Street, clamped step by
  step the way her feet are, reaches every free point of the square.
- **The north pavement was missing in two places (Step 4).** In front of
  the Greengrocer (x -0.1 to 4.2), and across the alley beside Hardware &
  Feed (26.8 to 29.7), there was grass where the paving should be. The
  layout broke the pavement wherever a point was near another road's
  samples. The city road and the town road both end on High Street's centre
  line, so from the far pavement their nearest sample is the end itself,
  2.5 units away. A point past a road's end, measured along that road's
  last step, is not on it, and the test now says so. The north side is one
  strip from the old square to the City Hall. The south side still breaks
  at both roads' mouths, where it should. *Test:* there is exactly one
  north strip, and it runs from High Street's first sample to its last.
- **Nobody could reach the café's door (Step 2).** The A-board stands in
  line with the door, which is the one stretch with no table in front of
  it. But the café has tables on both sides of its door, so that stretch
  is the only way in: an aisle 0.98 wide, with the board in it, 0.21 off
  each table. The existing door test asked only whether the spot outside
  the door was solid. It was not solid; it was free and fenced in. Where
  tables flank a door, the board now stands back beside it, against the
  shop and out past the plinth, where the restaurant's planters stand.
  *Test:* a flood fill from the middle of the road reaches the pavement
  outside every one of the six doors.
- **A car parked just short of town could be lost (Steps 1 and 3).** The
  walk regions were taken one at a time, in a fixed order: the town, then
  the places at the ends of the roads, then a circle round a car parked off
  the farm, then the farm. With the car on the city road three units short
  of the town's edge, she could get out and walk up into town, because the
  circle round the car reached that far. Then she could not walk back,
  because in town the town was the only region. She was held 3.2 from the
  car, and her reach is 2.35. The same order penned her inside the circle
  round a car left just past the farm's fence, with the field a step away.
  Each place is now a shape. She is held to the shapes she stands in plus
  any that overlap them, never the rest, so a long frame still cannot carry
  her across the six units of hillside between the farm and the town.
  *Test:* she walks from a car parked short of town into town and back to
  within reach of it, and from a car past the fence into the field.
- **The pavement's edges were open (Step 4).** The paving is laid 0.075
  above the ground and the kerb 0.12. Neither had a face down to the
  ground, so the south pavement's outer edge was a lip with daylight under
  it, and at each of the four strip ends the kerb's profile showed hollow,
  end on. They are closed now, in the kerb's material, which is drawn from
  both sides. That is 480 triangles in the view from above the farm.
- **The help panel's wording (Step 5).** It said the town was at the end
  of "the longest road on the map". At 59.3 units the city road is
  shorter than the market road's 63.6. The drive there is still the
  longest trip in the game, and the help panel and the README now say
  "drive".

Also corrected: two test titles that still counted the roads as they were
before the town ("there are three roads…", "nothing solid stands in either
new lane"), and two comments that still put the tool counter in the old
square. The service worker's cache is bumped to v36, so a returning
player gets the fixed files.

Checked and left alone: everything in town stands at ground level, while
the paving is 0.06 to 0.075 above it. That includes the farmer, the
chairs, the benches and the lamp bases, so they all sink into the paving
by the same few centimetres. Lifting only the furniture would put the
chairs on the paving with her feet still in it. The flood that found the
café also covers the rest of the town on foot, from Police Station to
City Hall. It found no other spot that is free but cannot be reached.

## 47. Inside the shops, step one: the Greengrocer, and the way in

The first shop that opens, and the system every later one will use.

### How going in works

- **A room of its own.** Each interior is its own `THREE.Scene` with its
  own lights (`interiors.js`). While she is inside, the frame draws that
  scene instead of the world's, and so do the composer's render and
  ambient-occlusion passes. So the street costs nothing in there, and the
  room costs nothing out here. Cutting doorways into the kit blocks was
  ruled out: the five blocks are one merged mesh with painted windows.
- **Built where the shop stands.** The room is placed in world coordinates
  inside the block's own footprint, not somewhere convenient. Every rule
  that asks where she is (the reach to a plot, to the car, the tool
  counter's radius) then gives the answer it would give on the pavement
  outside, and none of them had to learn about indoors.
- **Read off the street as built.** The room's walls come from the block's
  measured footprint less a 0.12 wall. The doorway comes from the painted
  door on the shopfront, so the door she walks in by is the one she walked
  up to. For the Greengrocer that is a floor of 5.04 by 5.28, with the
  door 1.59 right of the frontage's middle.
- **Two ways in, two ways out.** The prompt offers "🚪 Go into the
  Greengrocer" from the pavement outside the door and "🚪 Back out to High
  Street" from the mat inside it. Pressing on into the door from the
  pavement goes in, and pressing on out from the mat comes out. That is
  the same rule the stick already follows everywhere, read against the
  direction she was pushing.
- **Her solids and her ground change with her.** Inside, collision is
  against the room's furniture only, and the walk is clamped to the
  room's floor, held 0.27 in from the walls. Farm errands queued while she
  is inside wait, the way they wait while she is at the wheel, and start
  once she is back out. Without that, a tile tapped from the shop was a
  walk into its back wall.
- **A dollhouse camera.** There is no ceiling, and the street wall is cut
  to the 0.5 of the stall riser. The camera stands out over the pavement,
  56 degrees up, looking in. Its distance is found by trying, not by
  working it out from the field of view: the view is 4:3 on a desktop but
  stretches to the free height on a phone. It backs off until the room's
  floor and walls, to the tops of the walls, fit the picture, clear of the
  stick and the prompt along the bottom.
- **Built the first time she goes in**, not at load, and covered by a fade
  to black that clears over four tenths of a second. A player who has
  asked for less motion gets the cut without the fade.

### The room

Green paint above white tongue-and-groove boarding, a dado rail at 1.0 and
a skirting board, all drawn into one wall texture at their real heights.
Floorboards run back from the street.

- **Behind the window:** crates are stepped up on three tiers: fruit
  nearest the glass, then greens, then pumpkins and potatoes.
- **Down the left wall:** a two-step stand of the farm's own crops under a
  "Grown in Farm City" poster.
- **In the middle:** a table with three wicker baskets, under a rail hung
  with strings of garlic and bunches of herbs.
- **Across the back:** the counter, with a brass scale facing the
  customer, a till, and paper bags with the shop's name on them. Behind it
  stands the shopkeeper: the farmer's own figure in a cream shirt and the
  shop's green apron, idling. `buildFarmer` now takes look overrides,
  including an apron, rather than a third character.
- **On the back wall:** the chalkboard shows the market's price for each
  crop, read from the game's own crop table rather than typed. Next to it
  are shelves of jam, honey, pickles and marmalade.
- **On the right-hand wall:** a rack of more jars between the door and the
  counter.
- **In the back corner:** sacks of potatoes.
- **Light:** a hemisphere fill, daylight from the street side, and a warm
  point at each of the two pendant lamps. The lamps take over through
  dusk, and the bulbs glow brighter with them.

Everything static is merged into five materials: walls, floor, the strip
of pavement outside the cut wall, one atlas, and the bulbs.

### Measured

| | Draw calls | Triangles |
|---|---|---|
| Inside the Greengrocer, by day | 80 | 15,128 |
| The street, from the pavement outside it | 25 | 38,220 |
| The farm's ceiling | 300 | 100,000 |

Most of the 80 calls are the two figures, which are built of separate
parts. The room itself is five.

### What the tests found

- **A pocket behind the counter.** The first flood fill of the floor
  found free floor nobody could reach: the space behind the counter, shut
  off by the counter and its flap. That is right, since it is the
  shopkeeper's, but free floor that can never be reached is what a fenced
  corner looks like to a test. It is now a solid, named `behind-counter`,
  so a fenced corner anywhere else still fails.
- **"Morning!" at midnight.** The shopkeeper's greeting was one string. It
  now reads the farm's clock (morning, afternoon or evening), and the test
  enters at noon, midnight and nine in the morning.
- **The stick covered the window display on a phone.** The first framing
  held the room 0.78 off the bottom of the picture. On a phone the stick
  and the prompt are each a third of the picture's width, and they sat
  over the front row of crates. The margin is now 0.7 on a desktop and 0.6
  on a phone, and the test checks both.
- **The sacks were boxes.** The first potato sacks were labelled boxes and
  read as crates from the camera's height. They are now soft eight-sided
  sacks, narrowing to a rolled-down rim, with a label on the front.

### Still open

- **The interiors cannot be seen from the street.** The shop windows show
  the goods drawn on the shopfront, not this room. Repainting each
  window's picture to match its interior is a later step's job.
- **The other five shops** are still painted doors. One step each, in the
  order the plan set: Hardware & Feed, the Bakery, the Café, the
  Restaurant, the Pharmacy.

## 48. Inside the shops, step two: Hardware & Feed, where the tools are bought

The second shop that opens, and the first with something to do inside.

### The tools are sold over the counter

The tools used to be sold within a circle 6.5 across on the pavement in
front of Hardware & Feed. Stopping the car outside was the same thing as
shopping there. With a counter inside, that circle would have made the
counter furniture. So the circle is gone:

- **The shop is open only while she stands at the counter.** That means
  the strip along the counter's front, inside the shop. `syncShop` asks
  the room, and nothing else opens it.
- **The prompt there says "🔧 See the tools for sale"** and opens the Farm
  City tab, the same tab and the same rules as before.
- **A step back and it is shut again**, with the note above the list
  saying where to go: "Walk into Hardware & Feed on Farm City's High
  Street and up to its counter to buy this".
- **The test hook now describes the counter.** `toolShop()` returns the
  counter strip as a world rectangle. The test that used to hold the
  circle to the shop's front now holds the counter inside the block's
  walls.
- **The drive test walks in.** "The two shops are separate places" used
  to drive into the circle and buy. It now parks, gets out, goes in and up
  to the counter first.

### The room

7.2 by 7.3 inside, with the door in the middle of the frontage. The walls
are ochre over brown matchboard.

- **The way in** is a straight two-unit aisle from the door to the
  counter.
- **The windows** either side of the door hold a wheelbarrow, watering
  cans and a stack of pots on one side, and a barrel of tool handles,
  buckets and a coil of hose on the other.
- **The counter** runs across the back, dark wood, with a bin of grain at
  one end and a flap at the other. On it are a till, a scale for nails, a
  bell and brown paper on a roll. Behind it are three shelves of stock
  under a board that reads "HARDWARE & FEED · EST. 1902", and the
  shopkeeper in a khaki coat and the shop's red apron.
- **The left wall** has a pegboard of rakes, forks, spades, a saw and a
  hammer over a bench of paint tins and a rack of seed packets.
- **The right wall** has feed sacks on a pallet, printed side to the
  aisle, and hay bales.
- **The two islands** down the middle carry the six things only this shop
  sells:

  | Upgrade | On show as |
  |---|---|
  | Sprinkler | A sprinkler and its hose |
  | Rich Feed | A sack of it |
  | Fertiliser | A green can |
  | Market Contacts | An order book on a lectern, with a card file |
  | Tractor | A model tractor |
  | Pesticide | A knapsack sprayer |

  The cards are read from the game's own upgrade table, in the order the
  Farm City tab lists them, so a line added there is a card added here.

### The cards show what the farm has bought

Each line has a card leaning back on its island towards the camera, with
its name and three sockets. A gold pip fills a socket for each level the
farm has bought, and a red SOLD OUT band crosses the card when all three
have been.

They are two instanced meshes, one for every pip in the shop and one for
every band. A hidden one is scaled to nothing, so buying a level changes a
matrix, not the scene. The room is told the farm's levels on every frame
it is drawn, and it only touches the matrices when they have changed.

### What the screenshots found

- **The ceiling beams crossed the islands.** The first room had two beams
  running back from the street. From the dollhouse camera they were dark
  bars laid straight across the islands, the one part of the room that
  has to be read. They were taken out, and the lamps hang on cords.
- **The six lines and their cards were too small to read.** At a shop's
  real sizes the items were a handful of pixels from the camera, and the
  cards were half a unit across. Each item is now built at its own size
  and scaled by half again about the spot it stands on. The cards are
  0.62 across, as wide as the island.
- **The lamps hid what they were hung over.** From out over the pavement,
  56 degrees up, a shade 2.17 off the floor hides her head at 0.4 behind
  it and her feet at 1.5. Over the islands the lamps hid the displays.
  When they were moved to the aisle, the second one was in front of the
  counter and hid her at the till. They now hang at 1.9 and 3.1 into the
  aisle, so what they hide is aisle floor.
- **A flood fill's last row was off the floor.** The new test that floods
  every room from its door found "fenced" floor in Hardware & Feed, along
  the very front. The grid had rounded its last row 0.01 past the walk's
  front edge. It is rounded down now, and both rooms are clear.

### Measured

| | Draw calls | Triangles |
|---|---|---|
| Inside Hardware & Feed, by day | 83 | 12,010 |
| Inside the Greengrocer, by day | 80 | 15,128 |
| The street, from the pavement outside | 25 | 38,220 |

### Still open

- **The four other shops** are painted doors still: the Bakery, the Café,
  the Restaurant and the Pharmacy.
- **The interiors cannot be seen through the shop windows**, as §47
  recorded.

## 49. Inside the shops, step three: the Bakery & Tea Room

The third shop that opens: a bakery with a tea room in it, the way market
towns keep both under one roof.

### The room

5.0 by 5.45, with the door on the left of the frontage. It is the first
room that needed four new things from the shared builder:

- **A tiled floor.** It is chequered navy and cream, a quarter of a repeat
  to each tile, in the Bakery's own blue.
- **Wallpaper.** Small flowers in a half-drop repeat over the white
  boarding, drawn into the same wall texture as the paint, so the dado
  rail stays at 1.0.
- **Glass.** The cake counter's case is the only see-through thing in any
  room so far, on a material of its own, drawn after everything else.
- **A doorway through the back wall,** to the bakehouse. The wall is
  built in three pieces around it.

What is in it:

- **The counter side**, which is the door's side: a glass counter of
  cakes runs across the back, with buns on a tray and a till at the end.
  Behind it are the baker, in white with the shop's navy apron, and
  loaves on sloping wicker racks either side of the bakehouse door. Her
  figure is the farmer's own female figure: `design.keeper.figure` picks
  it, where the first two shopkeepers were both his.
- **The tea room**, on the side the table outside is on: two tables with
  lace cloths, teapots and cups. One is by the window; the other is
  against the back wall under the chalked menu, with a stand of cakes and
  scones. A dresser of blue-and-white china stands between them.
- **The window** has a three-tier celebration cake on a stand and baskets
  of bread.
- **The left wall** has a wicker stand of bread.
- **The bakehouse**, through the doorway, has a brick oven with its mouth
  alight. It is one of the glowing things, and it has its own light.

A new test holds the tea room to the outside: across the frontage, measured
from the door, both tables inside are on the same side as the table on the
pavement, and the cake counter is nearer the door's side than either.

### What the screenshots and the tests found

- **A chimney.** The bakehouse's back wall first stood the room's full
  2.7. From the camera's 56 degrees, a ray over the top of the shop's back
  wall has come down to 0.9 by 1.2 behind it, so a full-height wall back
  there stood up above the shop like a chimney. Through the doorway the
  camera sees no higher than 0.2 at that depth, so none of the wall's
  height could be seen anyway. The bakehouse walls are 0.9 now.
- **White discs on the wallpaper.** The room is lit by wall lamps,
  because a shade hung anywhere in a room this size hides a table or the
  counter from the camera. Their lights at first sat at the bulbs, a third
  of a unit off the paper, and each burned a white disc into it. The
  lights now sit 0.8 out from the wall, and a design can turn its lamps
  down (`lampPower`): this one runs them at 0.6.
- **A fenced corner.** The first tea room had both tables out on the
  floor, chairs either side, and the dresser behind the second. Those
  chairs met the counter's screen, so the floor in front of the dresser
  could not be reached. The flood fill found it, 42 points. The second
  table moved to the back wall under the menu, with the dresser between
  the tables.
- **A door she could not press into.** Walking on into a door from the
  pavement only counted within 0.6 of the wall. The Bakery's block stands
  0.35 proud of its shopfront at the plinth, so she is held 0.6 out, and
  the check missed her by the solid's own hair. It counts within 0.95
  now.

### Two old flakes, looked at rather than retried

- **The farmhouse walk** ("the farm she can walk is bigger than the field
  she works") failed on CI on Step 2's commit, on its retry as well. The
  replay found the cause: on a slow machine she ran on past the dooryard
  mark before the stick was let go, as far as z 9.1. West from there
  stands a crate, solid since §40 made the props solid, which she walked
  into face-on and stood against until the timeout. That has been the
  flake since §40. The farm is right; the test's route was not. It now
  steers back to z 7.3 and then west along that line, and has passed four
  runs in four.
- **"Shelf life does not burn down while the game is closed"** failed
  twice locally while two other runs shared the machine. It reads a clock
  started in Node before the page loads, so it has about eighteen seconds
  of loading to spare. With the machine to itself, it passes.

### Measured

| | Draw calls | Triangles |
|---|---|---|
| Inside the Bakery & Tea Room, by day | 82 | 15,886 |
| Inside Hardware & Feed | 83 | 12,010 |
| Inside the Greengrocer | 80 | 15,128 |

### Still open

The Café, the Restaurant and the Pharmacy are still painted doors.

## 50. Inside the shops, step four: the Café

The fourth shop that opens, and the first that shares its building.

### A party wall

The dining block is two shops: the Café in its single-storey half and the
Restaurant in the taller half. A room built from the whole block, as the
first three were, would have laid the Café's tables on the Restaurant's
floor.

So `roomSpec` now looks for any other shopfront on the same block. It puts
a party wall halfway across the gap between the two frontages, and gives
each room its own shop's side of it. For the Café, that wall stands at x
14.53, between its frontage's edge at 14.33 and the Restaurant's at 14.72.
That makes the room 4.6 by 5.45.

The rule is general, so the Restaurant gets the other side of the same
wall when it opens. A new test holds the Café's floor between the two
frontages and to the block's own end wall.

One check had to change with it. The test that floods every room
asserted that every room is more than 4.8 wide, which was a measurement
of the first three, not a rule. The rule is that a room is at least as
wide as its own shopfront.

### The room

The door is in the middle of the frontage.

- **Walls:** teal boarding under cream walls, in the shopfront's colours.
- **The windows:** marble-topped tables on iron stands, with bentwood
  chairs, either side of the door, the way its two tables stand outside.
  A test holds the two sides to match. A third table stands at a leather
  banquette down the left wall.
- **The counter:** across the back. On it are the espresso machine, which
  is a chrome body with two group heads and cups warming on top, the
  grinder, a stack of cups, and a chocolate cake under a glass dome.
  Behind it are the barista, in black with the shop's dark teal apron,
  and bags of beans on a shelf. Over it hangs the chalked menu, priced in
  drawn coins: coffee and tea 2, hot chocolate and cake 3, a toastie 4.
- **The corners:** a tall fig in a pot and a shelf of biscuit jars on one
  side of the counter; a newspaper rack and a plant on the right-hand
  wall.
- **The light:** bare bulbs on long cords over each table and the
  counter. A shade hung anywhere hides something from this camera, as
  §48 and §49 found, but a bulb is a few centimetres across and hides
  nothing.

### Measured

| | Draw calls | Triangles |
|---|---|---|
| Inside the Café, by day | 82 | 6,568 |
| Inside the Bakery & Tea Room | 82 | 15,886 |
| Inside Hardware & Feed | 83 | 12,010 |
| Inside the Greengrocer | 80 | 15,128 |

The lightest room so far: no crates of produce, no loaves.

### Still open

The Restaurant and the Pharmacy are still painted doors.

## 51. Inside the shops, step five: the Restaurant

The fifth shop that opens: the taller half of the dining block. Its room
is the other side of the Café's party wall, which §50's rule gave it
without being asked. The rooms are 0.12 apart, the wall's thickness, and
together they fill the block from end wall to end wall. A test holds
both.

### The room

4.9 by 5.45, with the door in the middle.

- **Walls and floor:** burgundy over dark wood panelling, with a gold
  rail, on a carpet with a gold diamond lattice. The carpet is the third
  floor the builder knows.
- **The tables:** four for two, in white cloths to the floor, two down
  either side of an aisle from the door to the bar. Each has two
  upholstered chairs facing across it, two places laid with plate, napkin
  and glass, and a candle in a silver stick.
- **The bar:** at the back, with a waiter in white shirt and long black
  apron behind it, and bottles on the shelves either side of the hatch.
- **The kitchen hatch:** through the back wall. It is the first opening
  with a sill, at 1.0 and up to 1.75, with plates going out on the pass.
  Behind it is a stove with a pot on, steaming.
- **The rest:** a rack of wine lying in a lattice in the back-left
  corner, paintings round the walls in gilt frames (the farm's fields,
  the City Hall, the sea), and a stand by the door with the bookings open
  on it under a little lamp.

### What moves

- **The candles are lit at dusk, not before**, on the same curve as the
  lamps. A candle burning at noon is a restaurant that has forgotten it
  is open for lunch. They flicker: each flame's glow and each candle's
  own small light follow two sine waves of their own, so no two are in
  step. A test reads them out at noon and twice at midnight.
- **The steam** climbs from the pot in the kitchen and out over the back
  wall: eight puffs, swelling as they rise and gone at the top, drawn
  instanced in one call. The first steam was lit like everything else
  and read as grey lumps against the dark beyond the wall, which is
  smoke. It now carries a faint light of its own.

### What the screenshots and the tests found

- **A bottle with no colour.** The bottles' colours were picked by
  `round(x × 10) % 3`, and on the left of the bar x is negative. A
  negative index is undefined in JavaScript, and the whole room failed to
  build. The index wraps now.
- **The chandelier** was planned over the middle of the room, where it
  would have hidden a table from the camera, as every hanging lamp in
  §48 and §49 did. It hangs over the aisle by the door, so what it hides
  is aisle.

### Measured

| | Draw calls | Triangles |
|---|---|---|
| Inside the Restaurant, by day | 83 | 12,064 |
| Inside the Café | 82 | 6,568 |
| Inside the Bakery & Tea Room | 82 | 15,886 |
| Inside Hardware & Feed | 83 | 12,010 |
| Inside the Greengrocer | 80 | 15,128 |

### Still open

The Pharmacy is the last painted door. It is step six, with the check
across all six rooms.

## 52. Inside the shops, step six: the Pharmacy, and all six together

The last shop that opens, and the check across all six rooms.

### The one room turned round

The Pharmacy is the only shop on the south side of High Street. Its
frontage faces north, so its room is the first built with a yaw of a half
turn. The room builder works in the shop's own frame, so nothing in it
had to change. The camera inside stands out over the pavement to the
north and looks south. A new test holds all three: the door looks north,
the room is behind it, and the camera inside is half a turn from the
others'.

The room is 4.8 by 4.8, with the door on the left of the frontage as the
shop sees it, between the two planters outside.

- **Floor and walls:** mint and white tiles, and white over pale mint
  boarding. These walls have no plaster speckle (`colours.clean`): on a
  clean white wall, the speckle the other rooms' paint carries read as
  dirt.
- **Shelves:** boxes and bottles floor to ceiling down both walls, the
  boxes' printed sides turned to the aisle.
- **The counter:** long and white, across the back, with the pharmacist in
  a white coat behind it. Behind her, a hatch through the back wall onto
  the dispensary's shelves of brown and blue bottles. It is the second
  opening with a sill, after the Restaurant's. PRESCRIPTIONS is over the
  hatch, with the green cross beside it.
- **The window:** three carboys of red, green and blue liquid in clear
  glass on brass stands, a pestle and mortar, and boxes of scent.
- **The floor:** a red weighing machine in the back corner, a spinner of
  plasters, and a gondola of soap down the middle.
- **Light:** bright and cool, from tubes along the tops of the side walls,
  with the room's lights a cold white for the first time
  (`design.lampColour`).

### What turning a room round found

- **She walked straight back in.** Leaving put the street's camera back
  exactly as it had been before she went in. For the five shops on the
  north side that is a camera looking north at them, and so was the
  camera inside: a stick held "out" towards it inside stayed "out"
  outside. For the Pharmacy the two cameras faced opposite ways. "Out"
  inside became "south" outside, which is back into the door she had just
  come out of, so she went in again.

  Leaving now turns the street's camera to stand on the street side of
  that shop's door, looking at the shopfront. That is the way the camera
  inside was looking, so out stays out. For the five north-side shops it
  is the camera they had anyway. A door cannot be walked into for 0.6 of
  a second after coming out of one.

  The walk-out test now keeps holding the stick for a second after she is
  out, for every shop, and checks she is still out. Against the old code
  it fails on the Pharmacy: "back in".
- **A camera in a roof.** Turned to face the Pharmacy at the street's
  usual distance, the camera stood across the road inside the roof of
  Hardware & Feed, and the roof filled the bottom half of the picture.
  Coming out, it is now no further off than 7.5, which is over the road
  from either side.
- **The stick, read against a camera not yet turned.** Going in framed the
  room's camera on the next frame drawn, so for one frame the stick was
  read against the street's camera. Going in frames it at once now.
- **Two tests that only knew the north side.** "Pressing on into the door
  from the pavement" pressed "up", which walks into a north-side shop
  from the default camera and straight away from the Pharmacy. Both door
  tests now work out the stick from the door's own direction and the
  camera's. And the room-depth check, "deeper than 5", was the first
  rooms' number again: the Pharmacy's block is 5.4 deep, its room 4.8.

### All six

A tour of every room, by day and at night on a desktop and by day on a
phone, found no console errors or warnings. Every room's draw costs
matched what its own step measured. The help panel's Farm City entry now
says that every shop on High Street can be walked into.

| Shop | Room | Door | Draw calls | Triangles | Its own test |
|---|---|---|---|---|---|
| Greengrocer | 5.0 × 5.3 | right | 80 | 15,128 | — |
| Hardware & Feed | 7.2 × 7.3 | middle | 83 | 12,010 | the tools are sold at its counter; its cards show the levels bought |
| Bakery & Tea Room | 5.0 × 5.45 | left | 82 | 15,886 | the tea room is on its table outside's side |
| Café | 4.6 × 5.45 | middle | 82 | 6,568 | it stops at its party wall; its tables match those outside |
| Restaurant | 4.9 × 5.45 | middle | 83 | 12,064 | it takes the other side of that wall; its candles flicker |
| Pharmacy | 4.8 × 4.8 | left | 82 | 9,464 | it faces north and is seen from the north |

Every room is held by the shared tests:
- it is offered from the pavement and the prompt takes her in;
- every part of its floor can be reached from the door, and nothing solid
  can be walked through;
- the camera sees all of it, and her, on a desktop and on a phone;
- walking out of the door brings her back to High Street and on away from
  it, and pressing into the door takes her in;
- only the room is drawn inside, for less than the street costs;
- its lamps light it after dark, and its shopkeeper knows the time of day.

### Still open

- **The rooms cannot be seen through their shop windows.** The windows
  still show the goods painted on the shopfronts. Repainting each
  window's picture from its room is the obvious next piece of work.
- **The City Hall and the Police Station** stay closed, as the plan set
  out: it was for the shops and restaurants.

---

## 53. Through the shop windows, step one: the Greengrocer

High Street's windows showed goods painted into the shopfronts' atlas.
The Greengrocer's window, and the pane in its door, now show its room.

### How the glass shows the room

Every room is built where it stands, behind its own shopfront, so the
glass knows exactly what is behind it: a box from the window to the back
wall, the floor to the top of the walls. Drawing the room behind the
glass would cost about eighty draw calls on a street that costs
twenty-five. So the room is photographed instead, off screen, and the
glass looks the photograph up (`windows.js`).

- **Where from:** the street's own camera with her at the door: 14.7 out
  from the wall and 5.8 up. That is 14 behind her and 5.8 above her feet,
  with her 0.7 out on the pavement.
- **The glass:** for each pixel it follows the line of sight on into the
  room's box, finds the wall or the floor it meets, and asks the
  photograph what is there. The walls and the floor are where they really
  are, so the room moves behind the glass as the camera goes past. What
  stands in the room is printed onto them as the photograph saw it.
- **The ceiling,** which a photograph taken from above has no picture of,
  is the colour at the top of the back wall above the same spot, a shade
  darker. Only a camera below the head of the window looking up sees it.
- **Two photographs,** the lamps off and the lamps on. Every light in a
  room is a straight line in one number, `lampsLit` (the sun, the sky
  fill, the lamps and the glowing bulbs alike), so the two mixed by that
  number are the room at any hour. The Restaurant's candles are the one
  light on a curve of their own.
- **Left out of the photograph:** the room's street wall and the strip of
  pavement in front of it, which stand between the photograph and the
  room. They are a mesh of their own now, which costs each room one more
  draw call inside (the Greengrocer's 80 is 81).
- **The photographs** are 512 by 343: eight bits a channel stored as sRGB,
  smoothed at the edges and mipmapped, 1.9 MB for the two with their
  mipmaps. Eight bits of the room's light stored straight would band in
  its dark corners at night; sRGB spends its steps where the eye sees
  them, and the GPU turns it back into light before the two are mixed.
- **When:** not until the glass is within the town's detail range, 40
  units, so a page that never leaves the farm builds no room and takes no
  photograph. From the farm the window is about 50 units off. After that,
  one piece of work a frame: build the room, take the lamps-off
  photograph, take the lamps-on one. A frame that did any of it is not
  charged to the frame budget, as the frames that compile the shaders are
  not. Measured here: 134 to 235 ms for both photographs, and the window
  showing its room 2.3 to 2.9 seconds after she arrives at the door.
- **The painted window** is still there, 5 mm behind the glass. It is what
  shows until the photographs are in, and again after a lost WebGL
  context, which takes everything a render target held, until they are
  taken again.
- **What it costs the street:** one draw call, and two triangles a pane.

### Measured against the room

`windowAgreement` renders the room itself from a camera, without its
street wall, and compares it with the glass on every pixel of glass that
camera can see, as a mean difference out of 255. The same check run on
the painted window says how far off a window can be.

| Camera | Glass, noon / midnight | Painted window |
|---|---|---|
| Where the photograph was taken | 5.0 / 8.5 | 22.9 / 37.6 |
| The street's camera, her at the door | 5.1 / 8.0 | 24.4 / 31.1 |
| The same, her 2 along the pavement | 13.6 / 18.5 | 24.1 / 33.3 |
| The same, her 4 along | 14.9 / 15.8 | 21.1 / 35.8 |
| Coming out of the shop, 7.5 off | 13.8 / 21.3 | 26.8 / 34.5 |
| Eye height, 3 off the glass | 36.8 / 44.8 | 33.7 / 39.2 |

At dusk, with the lamps halfway up, the glass is 5.8 from the room at the
photograph's own camera: between noon's 5.0 and midnight's 8.5, which is
what an exact mix gives. What is left near the photograph's own camera
is not the room being in the wrong place: with her at the door, the
photograph shifted 0.3 along the frontage takes the 5.1 to 14.7. Some of
it will be the photograph
being smoothed and mipmapped where the room it is compared with is not;
that was not measured apart.

### What the measuring found

- **The window display is the error, and step 3 is for it.** Four places
  to take the photograph from were tried over the same 53 camera
  positions: 14.7 out and 5.8 up, 7.8 out and 3.5 up, 11 out and 3 up, 12
  out and 8 up. They scored 22.3 to 24.0, near enough the same. What
  every one of them got wrong was the Greengrocer's display: crates
  stepped up 0.3 to 0.8 behind the glass, which the photograph prints onto
  the floor behind them.
  - From the street's camera they are right.
  - From 40 degrees round they smear into streaks.
  - From eye height they are gone, and the window looks straight through
    to the back of the room. There it is further off than the painted
    window was: 36.8 against 33.7.

  Step 3 puts the display on a layer of its own. Until then the
  photograph is taken from the street's camera, the view of a shopfront
  the game gives most, and the four places are measured again once the
  display is off the room.
- **A console warning that was not the windows'.** "GPU stall due to
  ReadPixels" appeared four times with the glass in. It was blamed first
  on the photographs' format, and half-float photographs seemed to cure
  it. But the browser stops repeating that message after four, and every
  format tried after the first had run in the same browser. Tried again
  with a browser each, every format warned, and so did the pushed code
  with no windows at all, standing on High Street. It is the software
  renderer's. The photographs went back to sRGB, which is half the memory.
- **Two tests that go into all six shops** took 25 seconds each on their
  own, before the windows as after. With three workers beside them they
  ran past the minute, and they are marked slow like the other tests that
  visit all six.

### The tests

- **The Greengrocer's window shows its own room.** From the street's
  camera with her at the door it is under 8 from the room by day and
  under 12 at midnight. The painted window is at least three times as far
  off. At dusk it is no further off than at either end of the day.
- **Nothing is photographed from the farm.** Over thirty frames there, no
  room is built and no photograph taken. In town, the glass covers
  exactly the window and the door pane it replaced, a hair in front of
  their painted faces.
- **The window costs the street one draw call** and two triangles a pane,
  weighed with and without the glass in the same frame.
- **A lost context takes the photographs.** The painted window shows,
  not a black one. When the context comes back, the photographs are
  taken again and agree with the room again.

Each test was checked to fail on the bug it is there for:
- shifting the photograph by 0.3 put the window at 14.7 against a limit
  of 8;
- photographing whatever the distance built the room from the farm;
- not forgetting the photographs on a lost context left the glass drawn.

### Still open

- **Step 2, the glass itself:** a reflection of the street, the awning's
  shade across the top of the window, the sides of the opening, the
  candles' own curve, and the photographs taken again when what a room
  shows changes.
- **Step 3:** the window displays on a layer of their own.
- **Steps 4 and 5:** the other five shops, and phones.

## 54. Through the shop windows, step two: day, night, and the glass

Step one put the Greengrocer's room behind its glass. Step two checks
that room at every hour, makes the glass read as glass, and retakes the
photographs when what a room shows changes.

### The room at every hour

Every light in a room is a straight line in `lampsLit`, so the
lamps-off and lamps-on photographs mixed by it should be the room at any
hour, not only at noon and midnight. Measured from the street's camera,
mean difference from the room out of 255:

| Night | 0 | 0.2 | 0.3 | 0.4 | 0.45 | 0.5 | 0.6 | 0.8 | 1 |
|---|---|---|---|---|---|---|---|---|---|
| Greengrocer, at its door | 5.1 | 5.1 | 5.2 | 5.3 | 5.7 | 6.1 | 7.6 | 8.0 | 8.0 |
| Restaurant, 7.5 out | 20.5 | 20.5 | 21.0 | 20.4 | 19.6 | 18.6 | 17.6 | 17.6 | 17.6 |

The Greengrocer rises with its lamps and the Restaurant falls, with no
bump at dusk in either. The Restaurant's level is its tables standing at
the glass, which is step 3's work.

- **The Restaurant was measured from 7.5 out, not 14.7.** At 14.7 out
  from its door, the street's camera stands just behind the Pharmacy's
  block across the road, and sees the back of it. The camera coming out
  of a shop is brought in to 7.5 for the same kind of reason.
- **The candles have their own curve.** They are lit on a curve of their
  own, from 0.2 to 0.5 of the night where the lamps run from 0.25 to
  0.65, so the two-photograph mix does not follow them exactly. Measured
  with them moved onto the lamps' curve for comparison, they cost 0.5 at
  0.3 of the night (21.0 against 20.5) and 0.7 at 0.4 (20.4 against
  19.7), and nothing at either end. That is too little for a third
  photograph.
- **Candles are held steady for a photograph.** A photograph used to
  catch them at whatever moment of their flicker it happened on. It now
  holds them at their average, 0.78.

### The glass

- **What it reflects:** the sky's colour above the horizon and the
  pavement below it, lit as the hour has it. Where the reflection runs
  up under the shop's own awning, it reflects the awning's shaded
  underside instead: the canvas, or the valance hanging from its lip,
  with the stripes and the white between them taken together. The glass
  passes 94 parts in a hundred of the room's light.
- **How much:** four parts in a hundred straight on, rising towards a
  glancing angle by Fresnel's law (Schlick's form). Counted over the
  pixels where the room and the reflection differ enough to tell:

  | Angle from the glass | Glass pixels nearer the reflection |
  |---|---|
  | Straight on | 0% |
  | 60° | 0% |
  | 80° | 66% |
  | 85° | 99% |

- **The awning's shade** was a dark band painted across the top of the
  old windows. Its counterpart in the glass is the awning reflected, and
  that only shows to a camera below the head of the window. From close
  in at 0.9 up, the reflection runs, bottom to top: the pavement (115
  out of 255), the sky (189), and under the awning 150 falling to 127.
  From the street's camera, high up, the glass reflects the pavement,
  which is dim, and the room shows through it almost untouched. By day
  from low down the glass takes a veil of sky, as a shop window does.
  At night the reflection all but goes, and the room's own lamps are
  the light in the window.
- **The sides of the opening.** The glass stands at the front of a wall
  0.165 deep: the shopfront and the room's street wall together. A line
  of sight at a slant that leaves its pane's rectangle before it is
  through that wall has met the side of the opening, not the room. Each
  pane carries its rectangle for this. The sides are painted in the
  shopfront's colour, the head in its own shadow, the sill catching the
  sky, with a little of the room's light on all of them.

  | Camera | Left side | Right side | Head and sill |
  |---|---|---|---|
  | Straight on | 0.8% | 1.1% | 1.8% |
  | 40° to the right | 6.0% | 0 | 4.7% |
  | 40° to the left | 0 | 6.4% | 3.2% |

  The sill seen straight on is the camera looking down over it.
- **None of this is in the room-alone check.** The agreement check
  compares the room alone (mode 1), so step one's numbers still mean
  the same thing. The reflection and the sides of the opening each have
  a mode of their own for tests: 4 and 3.

### Photographs taken again

What a room shows can change while its photograph stands. The cards at
Hardware & Feed's counter show the levels the farm has bought, and
buying one is done at that counter.

- **When the farm's upgrades change,** every built room is restocked, and
  a window whose room now shows something else is taken again.
- **The old pair stays up while it is retaken,** so the window never goes
  back to paint for the frames between.
- **Nothing else a room shows changes after it is built.** A lost WebGL
  context was already handled in step one.

Measured: buying a sprinkler with Hardware & Feed's and the Greengrocer's
windows both up took Hardware & Feed's two photographs again and not the
Greengrocer's, and both windows showed a room on every frame between.

Hardware & Feed's and the Restaurant's windows are not up yet; that is
step 4. The test surface's `windowShop(id)` puts one up for a test that
needs it first: these measurements and two of the tests.

### The tests

- **The room at every hour.** The two photographs are the room at seven
  hours from noon to midnight, for the Greengrocer and the Restaurant,
  candles and all. No hour is further from the room than the two ends of
  the day by more than a level.
- **The reflection.** The glass reflects the street, and more of it
  towards a glancing angle: the room straight on, the reflection at 80
  degrees.
- **The awning.** Seen from below, the top of the window reflects the
  awning rather than the sky: at least 30 levels darker than the sky
  below it.
- **The sides of the opening.** At a slant they show, on the side away
  from the camera and never the near side. Straight on, hardly at all.
- **The retake.** Buying a tool takes Hardware & Feed's window again and
  no other, without going back to paint.

Each was checked to fail on the bug it is there for:
- Fresnel held at four parts in a hundred: no pixel nearer the reflection
  at 80 degrees.
- The awning left out: the top of the window as bright as the sky.
- The sides swapped: 41% of the glass "near side".
- No retake: Hardware & Feed's photographs not taken again.
- The old pair not kept up: the window back to paint for a frame.
- The mix the wrong way round: 28.4 at noon against a limit of 8.

### Still open

- **Step 3:** the window displays on a layer of their own.
- **Step 4:** the other five shops, and the place each one's photographs
  are taken from, measured shop by shop. From 14.7 out, the Restaurant
  is hidden by the Pharmacy across the road, and the Pharmacy faces the
  other way.
- **Step 5:** phones.

## 55. Through the shop windows, step three: what stands behind the glass

The error left after steps one and two was the window display. The
Greengrocer's crates are stepped up from right behind the glass to a
unit back from it, and one photograph printed them onto the floor
behind. From the street's camera they were right. From the side they
smeared into streaks, and from below they were gone. Step three gives a
room's display a layer of its own.

### How

- **Marked in the room.** `kit.display(fn)` moves whatever `fn` builds
  onto meshes of the display's own, on camera layer 3 (`DISPLAY_LAYER`).
  The room's lights reach both layers. Her camera sees both, so inside
  the shop nothing has changed: every triangle drawn as before (15,128
  in the Greengrocer, 9,464 in the Pharmacy), for one more draw call
  each, 82 and 84. The Greengrocer's three tiers of crates and the
  Pharmacy's plinth of carboys are marked. The other four rooms' displays
  are step four.
- **Photographed apart.** The room's photographs now leave the display
  out, which shows what stands behind it. Beside each, in the same frame
  and the same light, the display is photographed alone on nothing, its
  own draw calls only. So the window is still ready after three frames
  of work: the room built, then the lamps-off pair, then the lamps-on
  pair. The display's photographs are fitted round it, 336 by 144 for
  the Greengrocer, a texel covering the same ground as one of the
  room's. All four photographs and their mipmaps come to 2.4 MB a shop,
  from 1.9.
- **In the glass.** Before the line of sight reaches the room's walls or
  floor, it meets the plane the display is drawn on. There it takes the
  display's photograph, over the room by the photograph's own coverage.
  Its gaps are the room seen through them. Its glass carboys are
  coloured light over whatever is behind them, the way the room shows
  them: stored already weighted by coverage, so the edges and the glass
  mix correctly.
- **The plane** runs from the display's front at the bottom to its back
  at the top. That is the slope of a stepped display, and nearly upright
  for one tall and shallow.

### Measured

Over the same 53 camera positions as step one, the mean difference from
the room out of 255:

| Shop | No layer | Sloped plane | Upright plane | Fitted plane |
|---|---|---|---|---|
| Greengrocer | 24.0 | 16.2 | 18.1 | 16.5 |
| Pharmacy | 52.9 | 36.5 | 36.7 | 36.6 |

- **The fitted plane** was fitted to the faces the photograph sees,
  weighted by how much of the picture each fills. It did no better than
  two corners of the display's box, so the simpler one stayed.
- **The Pharmacy's window is not up yet.** It was put up for these
  measurements with the test surface's `windowShop`.

The named views, before and after:

| View | Greengrocer | Pharmacy |
|---|---|---|
| The street's camera at the door | 5.1 to 5.2 | (hidden from 14.7 out) |
| 40 degrees to the side | 20.9 to 14.6 | 37.9 to 38.0 |
| Close in, 3.1 up | 13.8 to 10.0 | 33.2 to 20.0 |
| From below, 0.9 up | 21.4 to 14.5 | 32.9 to 30.0 |
| Eye height, 3 out | 17.5 to 12.9 | 33.0 to 26.8 |

The pictures say more than the numbers:
- **The Greengrocer from 40 degrees round:** stepped rows of crates where
  there were streaks.
- **The Pharmacy from below:** its three carboys where there were none.

### What the measuring found

- **The Pharmacy's side shelves are past what one photograph can hold.**
  Its shelves run floor to ceiling down both walls, their fronts facing
  the aisle. From in front, where the photograph is taken, those fronts
  are seen almost edge-on, so the photograph barely has them. From 40
  degrees round, where they face the camera, the window shows the floor
  in their place, and the error stays at 38 with the layer or without.
  The Pharmacy's numbers run high in general: white walls and floor
  against hundreds of small coloured boxes make every slip cost more
  than the Greengrocer's wood and veg does.
- **Where the photograph is taken from, measured again.** Without the
  display's error to hide it, there is still not much in it:

  | Taken from | Greengrocer | Pharmacy |
  |---|---|---|
  | 14.7 out, 5.8 up | 16.2 | 36.5 |
  | 7.8 out, 3.5 up | 15.6 | 34.4 |
  | 11 out, 3 up | 16.8 | 36.3 |
  | 12 out, 8 up | 16.5 | 36.4 |

  The Greengrocer's own door view is its commonest, and it is better
  from 14.7 (5.2 against 7.1), so the Greengrocer keeps 14.7. For the
  Pharmacy, 14.7 out is behind the buildings across the road, where no
  one stands. Each shop's own place to photograph from is step four's.
- **No layer for the counter and the shopkeeper.** From eye height, the
  stretch of the Greengrocer's window around its counter and keeper
  carries 40% of what error is left on 23% of the glass (26.5 against
  15.3). But from the heights the street's camera works at, the counter
  is not in the window at all: close in at 3.1 up, the window shows the
  display and the floor in front of it. The numbers do not ask for it.
- **The window's first appearance got slower, and was brought back.**
  Taking the display's photographs in frames of their own made five
  frames of work instead of three. With a test beside it on the other
  worker, the farm test's thirty frames and the town after them ran past
  the minute. The display's photographs now go in the same frame as the
  room's. The farm test is also marked slow, since its thirty frames are
  there on purpose.

### The tests

- **The window display is a layer of its own.** It is photographed
  apart, as wide as it is and no wider, on a plane leaning back and up
  between the room's street wall and its back wall. Inside the shop it
  is still there: every one of the room's triangles drawn, the
  display's 3,358 among them.
- **From the side and from below, the display stands where it does in
  the room.** The Greengrocer from 40 degrees round and from below, and
  the Pharmacy close in: under 18, 18 and 26 against 20.9, 21.4 and 33.2
  without the layer.
- **The lost-context test** now checks that every photograph is gone,
  however many a window has.

Each was checked to fail on the bug it is there for:
- the display not drawn in the glass: 24.2 from the side, against a
  limit of 18;
- her camera not seeing the display's layer: 11,770 triangles drawn
  inside, against the room's 13,036;
- the display back in the room's photograph: 20.9;
- the display photographed on the room's background instead of on
  nothing: 13.2 at the door, against a limit of 8.

### Still open

- **Step 4:** the other five shops, their displays marked, and where each
  is photographed from.
- **Step 5:** phones.

## 56. Through the shop windows, step four: the whole of High Street

All six shops now show their rooms through their glass: the Greengrocer
since step one, and the Bakery, the Café, the Restaurant, Hardware &
Feed and the Pharmacy from this step.

### The four displays marked

Each room's window display is on a layer of its own, as the
Greengrocer's and the Pharmacy's were in step three:
- **Hardware & Feed:** both of its windows: the wheelbarrow, cans and
  pots on the left; the barrel of handles, buckets and hose on the right.
- **The Bakery:** the lace-covered shelf with the cake stand and the
  baskets of bread.
- **The Café:** its two tables at the windows.
- **The Restaurant:** its two front tables and the booking stand inside
  the door.

The Restaurant's front tables carry candles, so a display can now hold
flames. A room switched its one flame mesh on at dusk and off by day; it
now switches all of them together.

Inside, each room draws the same triangles as before and costs two
draw calls more than section 52 measured: one for the street wall, split
off in step one, and one for the display.

| Room | Draw calls | Triangles |
|---|---|---|
| Greengrocer | 82 | 15,128 |
| Bakery | 84 | 15,886 |
| Café | 84 | 6,568 |
| Restaurant | 85 by day, 87 after dark | 11,936 by day, 12,064 after dark |
| Hardware & Feed | 85 | 12,010 |
| Pharmacy | 84 | 9,464 |

The Restaurant's 128 triangles between day and night are its four
candle flames, hidden by day.

### Where each one is photographed from

Three places were tried for each shop, over the same 54 cameras round
her at its door as before. The first figure is the mean over those
cameras. The second is the street's camera at the door, from 14.7 out,
or, where it cannot see the shop from there, the camera at its
doorstep, 7.8 out.

| Shop | 14.7 out, 5.8 up | 11 out, 4.6 up | 7.8 out, 3.5 up |
|---|---|---|---|
| Bakery | 29.2; door 6.1 | 28.7; door 9.3 | 28.2; door 14.0 |
| Café | 19.1; door 4.4 | 18.7; door 4.6 | 18.1; door 5.2 |
| Hardware & Feed | 16.2; door 2.7 | 15.9; door 4.2 | 15.6; door 7.2 |
| Restaurant | 20.3; doorstep 10.6 | 19.5; doorstep 8.4 | 18.7; doorstep 5.7 |
| Pharmacy | 36.5; doorstep 12.3 | 38.7; doorstep 10.8 | 34.4; doorstep 7.4 |

- **The means are no guide.** No shop's mean varies by much over 2
  between the three, as with the Greengrocer and the Pharmacy in step
  three.
- **The deciding view is each shop's commonest.** Where the street's
  camera at the door can see the shop, it is best photographed from
  there, 14.7 out: so are the Greengrocer, the Bakery, the Café and
  Hardware & Feed.
- **The Restaurant and the Pharmacy** cannot be seen from 14.7 out. From
  there the camera stands behind the Pharmacy's block, for the
  Restaurant, or in among the blocks across the road, for the Pharmacy.
  Their camera is the one that comes out of the shop, brought in to 7.5,
  so they are photographed from their doorsteps (`VANTAGE_NEAR`).

### From the doorstep, the Restaurant's candles showed

Photographed from 7.8 out, the Restaurant's own error falls to 5.7, and
its candles, lit on a curve of their own, stood out against it:

| Night | 0 | 0.3 | 0.4 | 0.45 | 0.5 | 0.6 | 1 |
|---|---|---|---|---|---|---|---|
| Candles on their own curve | 5.69 | 6.68 | 7.07 | 6.85 | 6.41 | 5.79 | 5.75 |
| Candles on the lamps' curve | 5.69 | 5.81 | 5.83 | 5.73 | 5.65 | 5.73 | 5.75 |

That is 1.2 at dusk where step two measured 0.7 from across the road.
Rather than a third photograph for one small light, the candles are now
lit with the lamps, from 0.25 of the night to 0.65 instead of 0.2 to 0.5.
They are still out at noon and lit at dusk, which is what the
Restaurant's own test asks of them. Every light in every room is now a
straight line in `lampsLit`, and on the lamps' curve the mix is flat all
day.

### Photographing only what is in view

Six rooms photographed as soon as the town is in range would be six
rooms built and twelve photographs taken behind every test that goes to
town, and behind every player arriving there. So each frame's one piece
of work now goes to the nearest window that:
- is within the town's detail range,
- is in the picture,
- and is seen from its own street side.

The street-side check matters. From the north side's doors the street's
camera looks north, and the Pharmacy is between it and the shops,
facing away; the frustum alone counted it in.

Measured from Hardware & Feed's door, the Greengrocer, off the edge of
the picture at the street's far end, and the Pharmacy, showing the
camera its back, are not photographed at all. Each of the rest was
showing its room 0.8 to 2.4 seconds after she came to its door. A window
coming into view shows its painted goods for the frames its work takes.
The Pharmacy is photographed when the camera comes round to its side of
the road, as it does when she comes out of the Pharmacy.

### Measured

From each shop's own camera, out of 255:

| Shop | Glass, noon / midnight | Painted, noon / midnight |
|---|---|---|
| Greengrocer | 5.2 / 8.4 | 23.2 / 39.9 |
| Bakery | 6.1 / 6.8 | 54.8 / 49.2 |
| Café | 4.4 / 5.3 | 35.2 / 37.9 |
| Restaurant (doorstep) | 5.7 / 5.8 | 47.2 / 44.1 |
| Hardware & Feed | 2.7 / 2.8 | 25.5 / 37.0 |
| Pharmacy (doorstep) | 7.4 / 9.2 | 108.6 / 87.9 |

- **The party wall.** Each window's room is its own shop's room, and
  the Café's and the Restaurant's come from either side of their party
  wall. The two rooms behind the glass stop 0.12 apart, the wall's
  thickness. Looking across the Café's glass from the left towards that
  wall, the window is 17.3 from the room.
- **Memory.** The photographs of all six come to 13.7 MB on a desktop.
  Making that smaller for phones is step five.

### The tests

- **Every shop on High Street shows its own room**, by day and after
  dark, from its own camera:
  - with its glass in full view;
  - with its window display on a layer of its own;
  - under 9 by day and 12 at midnight;
  - at least three times closer to the room than its painted window.

  The Restaurant and the Pharmacy, and only they, are photographed from
  the doorstep.
- **The Café and the Restaurant each show their own side of the wall
  between them:** their rooms 0.12 apart, and the slanting view along
  the Café's glass under 22.
- **A window is photographed only when the camera can see it from the
  street.** From Hardware & Feed's door, neither the Greengrocer nor the
  Pharmacy is photographed. Out of the Pharmacy, it is.
- **The north side of the street pays a draw call a window,** five for
  its five windows, and two triangles a pane.
- **Step two's and three's tests now meet the new rules:**
  - the cost of one window is weighed alone;
  - the retake asks the windows that were showing a room to go on
    showing one;
  - the Pharmacy's display test brings the camera round by coming out of
    the shop.
- **The test surface's `windowShop`** put up a window ahead of its step.
  It has gone, since every shop has one.

Each was checked to fail on the bug it is there for:
- the street-side check taken out: the Pharmacy photographed from
  Hardware & Feed's door;
- the in-view check taken out: the Greengrocer photographed from there;
- the Café's room run 0.4 past its wall: 0.28 of overlap where 0.12 of
  wall should be;
- the Restaurant photographed from 14.7: its window not in view of its
  camera at all, which the test now asks of every shop;
- the Café's tables left off its display layer.

### Still open

- **Step 5:** phones: the photographs' size by device, and the cost of
  the town arriving on the slowest.
- **The Pharmacy's side shelves,** seen edge-on from in front: past what
  one photograph holds (section 55).

## 57. Through the shop windows, step five: phones, and what the windows cost

The plan for this step was smaller photographs on phones, 256 across
against a desktop's 512. Measured, a phone needs as many texels as a
desktop. The costs worth cutting were elsewhere: the GPU memory the
windows held, which was eight times what section 56 reported, and the
first photograph of each room, which was the longest frame of the walk
up the street.

### What the windows held

Counted from the WebGL calls themselves: every texture and renderbuffer
made with `windows.js` on the stack, and every one deleted, with all six
shops photographed on a desktop at 1280 by 800.

| | Step 4 | Now |
|---|---|---|
| Colour and depth, four samples deep | 82.1 MB | none; 7.0 MB while a photograph is being taken |
| Depth for the picture those resolve to | 10.3 MB | none; counted in the 7.0 |
| The photographs and their mipmaps | 13.7 MB | 13.7 MB |
| All told | 106.1 MB | 13.7 MB |

Section 56's 13.7 MB was the last row only. A render target smoothed at
its edges keeps its four-sample buffers for as long as it lives, and
each of the 24 photographs was one: six rooms, the lamps off and on, the
room and its display.

The photographs are taken one at a time, so now one set of those buffers
serves them all. The **darkroom** (`buildDarkroom`) is one smoothed
target, grown to the largest photograph asked of it, 512 by 380 for the
Café. Each photograph is drawn there and copied, texel for texel, into a
plain texture with no depth and no samples, which is what the glass
reads. The first frame with nothing left in view to photograph gives the
darkroom's buffers back.

The copy loses nothing. From each shop's own camera, by day and at
midnight, all twelve figures are the same as section 56's to within
0.01 out of 255.

### How big a photograph needs to be

Screen pixels to a texel of a 512 photograph, over each window's glass,
with the game's camera as it stands with her at the door:

| Picture | Grocer | Bakery | Café | Hardware | Restaurant | Pharmacy |
|---|---|---|---|---|---|---|
| Desktop 1280 by 800 (862 by 647) | 0.33 | 0.47 | 0.44 | 0.69 | 0.47 | 0.90 |
| Phone 390 by 844, one pixel a point (322 by 407) | 0.23 | 0.30 | 0.28 | 0.43 | 0.30 | 0.56 |

Under 1 everywhere: no screen measured was showing more than one pixel
for each texel. The Pharmacy from its doorstep is the window seen
largest.

The camera's field of view is fixed top to bottom, so how big a
shopfront is on the screen goes with the picture's height. A phone held
upright has a tall, narrow picture. A Pixel 7-sized phone, at two pixels
a point (the cap on the renderer's pixel ratio), has a picture 688 by
800, taller than the desktop's. There a 256 photograph was clearly worse
for the two windows photographed from their doorsteps. Measured at the
phone's own picture size, by day and at midnight:

| Pixel 7-sized | 512 | 256 |
|---|---|---|
| Greengrocer | 5.17 / 8.71 | 5.90 / 9.44 |
| Bakery | 5.59 / 6.14 | 6.71 / 7.28 |
| Café | 4.31 / 5.23 | 4.18 / 5.22 |
| Restaurant | 3.21 / 3.18 | 7.03 / 6.93 |
| Hardware & Feed | 2.35 / 2.54 | 3.78 / 4.18 |
| Pharmacy | 5.04 / 5.93 | 8.74 / 10.71 |

So the size follows the picture, not the kind of device.
`photoSizeFor(rows)` gives 0.71 texels a row of the picture (512 × 0.9
over 647, one texel to the pixel for the Pharmacy from its doorstep), in
steps of 64, from 128 to 512:
- **A desktop at 1280 by 800** gets 512.
- **A Pixel 7-sized phone** gets 512.
- **A phone at one pixel a point**, 390 by 844, has a picture 393 rows
  tall and gets 320.

At that last phone's own picture size, 320 is as close to the room as
512, at about two-fifths of the memory:

| One pixel a point | 320 | 512 |
|---|---|---|
| Greengrocer | 8.50 / 13.09 | 8.84 / 13.77 |
| Bakery | 11.12 / 12.12 | 11.26 / 12.12 |
| Café | 7.28 / 8.72 | 8.11 / 9.49 |
| Restaurant | 4.97 / 4.51 | 5.12 / 5.00 |
| Hardware & Feed | 4.25 / 4.77 | 4.23 / 4.47 |
| Pharmacy | 7.34 / 9.19 | 6.79 / 8.37 |
| Mean | 7.24 / 8.73 | 7.39 / 8.87 |

These run higher than the desktop's because the picture is small and
edges count for more of it. That is the same for both sizes.

The size is decided when a window's first photograph is taken, from the
picture's height then. A page resized afterwards keeps the photographs
it has.

### The town arriving

On the software renderer, the slowest here and the one CI runs, she was
put at each of the six doors in turn and the time between frames was
recorded. From run to run the street alone took 83 to 150 ms a frame
(median), its slowest frame 117 to 217. In step 4 the first photograph
of each room took 400 to 800 ms. Three things were found in it:

1. **Every shader compiled twice.** A shader is compiled for where it
   draws. On the screen it tone maps and turns its light into sRGB; in a
   photograph it does neither. So the first photograph compiled all of
   the room's shaders again, at 105 to 175 ms of the main thread.
   Compiled ahead with a target of the darkroom's kind bound, that
   became 26 to 37 ms.
2. **The frame after was still 300 to 580 ms.** Drawing the room once
   into a 4-by-4 corner of the darkroom, a frame early, moved the whole
   of that into the early frame (500 to 616), and the photographs' frames
   came back to the street's. The cost is the first draw with each
   shader into that kind of target, where the renderer finishes it,
   not compiling and not pixels.

   The browser's `gl.finish()` returns before the work is done here: a
   frame "finished" in 2 ms. Only the time between frames measures it.
3. **Spread out, that first draw is a frame per shader.** The room is
   now warmed before it is photographed. It is drawn into a corner of
   the darkroom a shader at a time: its materials grouped by shader and
   draw state, leaving out what the darkroom has drawn with already for
   another room.

   | Warming a frame | Slowest frame (ms) | Frames of work, six rooms |
   |---|---|---|
   | Three materials | 433 | not counted |
   | One material | 333 to 367 | 108 |
   | One shader | 317 | 36 |

   Three materials at a time left the costly ones together wherever they
   happened to fall. One material at a time was smoother but slow to
   finish: up to 3.9 s before a window showed its room.

The shaders each room compiled while warming: the Greengrocer 5, the
Bakery 5, the Café 1, Hardware & Feed 2, the Restaurant 6 and the
Pharmacy none. Its photographs compiled none.

Before and after, on this machine:

| | Step 4 | Now |
|---|---|---|
| Desktop: slowest frame of work | 800 ms | 317 ms |
| Desktop: 90th percentile | 583 ms | 233 ms |
| Desktop: the slowest window ready after she arrives | 0.7 s | 1.4 s |
| Pixel 7-sized, CPU slowed 4×: slowest frame of work | 767 ms | 400 ms |
| Pixel 7-sized, CPU slowed 4×: 90th percentile | 650 ms | 367 ms |
| Pixel 7-sized, CPU slowed 4×: the slowest window ready | 1.1 s | 2.9 s |

The price is the frames the warming takes: a window shows its painted
goods for a second or two longer on this renderer.

Where the browser can compile shaders in the background
(`KHR_parallel_shader_compile`), they are compiled with `compileAsync`
first, and the work goes to other windows meanwhile. Chrome on a real
GPU has that extension; the software renderer here does not, so that
path is written but not measured. Nor was a real phone measured. The
"phone" above is a phone's screen and a slowed CPU, drawn by the same
software renderer.

### Both pavements, on a desktop and a phone

All six doors by day, at dusk and after dark, on a desktop at 1280 by
800 and on a Pixel 7-sized screen:
- every window shows its own room;
- the photographs are 512 on both;
- nothing is compiled by a photograph;
- the console is clean.

Two things in those pictures belong to the street's camera, not the
windows, and were there before:
- at the Restaurant's door the camera stands behind the Pharmacy block,
  as section 56 found;
- at the Pharmacy's doorstep the bunting hangs in front of it.

### The tests

- **The windows keep their photographs and nothing else.** Every
  renderbuffer made from `windows.js` is tallied from the GL calls.
  - After the street's photographs, none is left.
  - At their most, they were one darkroom the size of the largest
    photograph.
  - A window holds its photographs and their mipmaps, as its `bytes`
    says.
- **A photograph has a texel for each pixel of its window seen at its
  largest.** The rule gives 512, 320, 128 and 512 for pictures 647, 393,
  100 and 2000 rows tall. A phone at 390 by 844 takes the Greengrocer's
  photograph at 320.
- **A room is warmed a shader a frame before it is photographed:**
  - all its batches drawn, at least three for the Greengrocer;
  - never more than one a frame;
  - shaders compiled while warming;
  - none compiled by its photographs.

Each was checked to fail on the bug it is there for:
- the darkroom never given back: 7.0 MB left held;
- the photographs keeping their own smoothing buffers: 56 MB at the
  most, against 7.0;
- every photograph 512: 512 on the small phone;
- the room warmed in a single frame: one batch;
- no warming at all;
- the copy's shader not compiled ahead: one compiled by a photograph;
- the room's shaders compiled for the screen instead of the darkroom: one
  compiled by a photograph.

### Still open

- **The Pharmacy's side shelves,** seen edge-on from in front (section
  55).
- **The street's camera at the Restaurant's door,** behind the Pharmacy
  block.

## 58. Khoni, step one: the streets, and the road there

A second town, on the street plan of Khoni in Imereti. The plan for all
seven steps, and how the map was read, is in `docs/KHONI_PLAN.md`. This
step is the ground: every street on the map, the drive there and back,
and something to find the way by.

### Somewhere else, rather than further on

The farm's world is 92 units across and full. The piece of Khoni on the
map is 194 by 347 at the scale chosen for it, so the town has a scene of
its own, as the shops' rooms do. A seventh road leaves the market road
where it swings south and runs east off the edge. Within 3.2 units of its
end, and driving at it, she is in Khoni: `travelTo` moves what there is
only one of (the light, the sky, the rain, the car, its load, and her)
into the other scene, and `town` is set.

While it is set, her position and the car's are places in Khoni. The two
places' numbers overlap: the market square, the villa and every plot all
have a spot in Khoni with the same coordinates. Everything that compares
a position with a place on the farm asks first, and a test parks the car
on the market's numbers in Khoni and sells nothing.

The picture is black until the first frame of the new place is drawn, and
the time it took to build is not counted as time the car was moving.

### Pixels, not units

`khonimap.js` holds the trace as map pixels, so that it can be checked
against the map it came from. `buildStreets` scales it, rounds the bends,
and joins it into a network: 72 junctions and ends, 88 stretches, 2,754
units of street. No two streets cross where there is no junction, and
every one can be reached from the road in.

(The plan's table counts 73 and 89. The extra one is a stub half a unit
long at the very top edge, dropped here.)

### The ground

`blocks.js` writes everything that stands still into one mesh for each
forty-unit square and kind of surface, with the colour on the vertices.
Seen from the driving seat at 528 places, both ways along every street,
the town so far costs:

| | Draws |
|---|---|
| Typical | 15 |
| Worst | 28, with 29,464 triangles |

It takes about 125 ms to build here, on the first trip only.

Surfaces lie a hundredth or two of a unit apart: lanes lowest, then
streets, then the main road, so a junction sorts itself out and nobody's
feet leave the ground. Pavements ask what other road is near and stop for
it, in quarters of a length, so that they reach the corner.

### The far end of the picture

Flat ground runs to the horizon, and showed two things the farm's hills
hide.

- **The haze was the wrong colour.** The farm fogs to a blue of its own.
  Here that was a bright stripe along the horizon, 99 out of 255 from the
  sky above it at noon. The haze is now the sky's own colour just over
  the hills, measured from the drawn sky at ten hours and eight compass
  points and averaged. The gap is 12 at noon, 5 at midnight and 3 at
  dusk.
- **The hills started in mid-air.** They are a band that goes where the
  camera goes. Their foot is now at the height where the ground has just
  gone into the haze, whatever height the camera is at.

Behind the hills to the north stands the snow of the Caucasus. Its north
is the map's: to the right of the picture and nine degrees down. The sun
crosses Khoni's south by the same compass.

### Finding the way

The corner of the picture has a small map of the streets round her, and
pressing it opens the whole town. It is a button in the page, 92 pixels
square on a phone, with a name and an Escape key. Turning into a street
the map names shows that name, in Georgian and in English. Streets the
map leaves unnamed show nothing.

### Fixed on the way: grass in the road

The farm's own roads were ribbons two points wide laid over hills, so
wherever the ground humped between their edges it came through: there were
two ragged islands of grass in the carriageway between the villa turning
and the market, one of them on the way to the new road. They are now seven
points across, with a rung every six tenths of a unit instead of 320 for
every road however short.

### Not done yet

There is nothing in Khoni but its streets: no houses, no people, no
lamps, so at midnight it is very dark. Those are the next steps.

## 59. Khoni, step two: the houses

119 homes stand along the streets, each with a yard, a fence, a gate that
is open, and a path to the door. Nobody placed any of them.

### Plots first

`layPlots` in `khonihomes.js` walks both sides of every street and puts
down the widest, deepest plot that touches no road, landmark, green, road
sign or neighbour. It goes round twice: once with the plots people would
rather have (up to 15 by 21), once with smaller ones for the gaps. The
main road from the park down to the turning is left for shops.

The first version asked the road network about every point of every plot
and took ten seconds. The distance to the nearest road is now worked out
once for each half unit of the town and read back from there, and a plot
asks only round its edge. The layout takes about half a second here with
the machine busy.

### The house

Three kinds, in the ways western Georgia builds:

- **oda**: one storey, timber or plaster, a metre off the wet ground on
  stone, a balcony with turned rails across the whole front, a stair up to
  it from the yard;
- **two storeys**, with the balcony upstairs on columns and the stair to it
  outside the house;
- **a cottage** in brick or plaster, with a gable and a porch.

Roofs are painted metal with wide eaves. Colours, sizes, windows, chimneys
and what is in the yard come from each plot's own number, so the town is
the same town every time.

In the yards: grapes over the path, a kitchen garden or maize, a well, a
woodpile, washing, fruit trees, walnuts, cypresses, a palm. Outside the gate,
on half of them, a bench. Along the side streets runs the gas, in a yellow
pipe at fence height that steps up over every gate. Behind the gardens are
520 more trees and beds of tea.

### One number for two hundred windows

A vertex colour has a fourth part, and nothing here is transparent, so it
says what a face is made of (`KIND` in `blocks.js`). `townlook.js` reads it:

- **glass** carries a number from 0 to 1 and is lit when more than that
  share of the town's windows are. None at noon, 78% at eight in the evening,
  6% at three in the morning. One room in seven has the blue of a television.
- **leaves** turn in autumn, each tree its own shade, thin to grey-brown
  in winter, and lean in the wind (not for anyone who has asked for less
  motion). Fruit trees flower in spring.
- everything that faces up gathers snow in winter. On the ground the same
  number says how much: a lane keeps most of it and the highway hardly any.

So there are no extra meshes for lit windows or leaves, and no extra draws.

The shaded side of a wall looked like cellar plaster. The farm's sky light
comes up from below in the green of a field, which is right on a farm.
Here the light from below is the colour of pale road.

### The camera has to share the street

On the farm there is hardly ever anything behind her. Here there always is,
and the first picture taken at a gate, on a phone, was of the inside of a
tree. So in Khoni the camera is on an arm. Where the player has put it is
the arm at full length, and the controls go on owning that. The picture
is taken from as far along it as can see her, past houses, crowns and
arbours. It comes in fast and goes out slowly.

It also swings round after her as she walks across the picture, so a bend
can be walked with one thumb. It never does while the player is holding it,
nor when walking straight away from it or straight at it. It is off for
reduced motion.

### What it costs

Asked at the same 528 places as step one:

| | Draws | Triangles |
|---|---|---|
| Typical | 32 | |
| Worst | 47 | 76,890 |

The whole town is 208,636 triangles in 224 meshes, 13.9 MB. It takes about
0.7 seconds to build here, on the first trip only, while the picture is
black. The farm's own ceilings are 300 draws and 100,000 triangles.

Pickets, balusters, washing and vegetables are in a layer of their own that
is left out beyond 58 units.

### Not done yet

The middle of the town is still empty grass, and there are no lamps. That
is the next step.

## 60. Khoni, step three: the centre, and the lamps

The park with its fountain, St. George's in its garden with a bell tower,
the theatre, the museum, the town hall with the flag out, a covered bazaar
and an open one, a minibus stop, fourteen shops, two blocks of flats, a
guest house. Khoni has all of these. The map does not say where, except for
the park, so the places are chosen (`khonisites.js`) and the buildings are
of the kind and not portraits.

### Roads first, again

Four of the eight were first put down by eye from the plan, and four were
wrong: the market's posts and the guest house stood in the road, and
the theatre and museum each lay across a lane. The distance to the
nearest road, worked out for the plots in step two, was asked over each
footprint and its forecourt, and a search round each spot found the nearest
one that fits, facing a street. The test that nothing solid stands in any
street now covers them.

The shops go down before the houses, by the same walk along both sides of
the road, wherever a front fits against the back of the pavement.

### The buildings

- **The church** is a cross under one roof with a drum and a cone over the
  crossing, narrow windows in carved arches, yellow stone. Each course of the
  drum is wider than the one below, because a gap under an eave shows sky.
- **The flats** are panels, four floors, and balconies that each household
  has finished in its own way: open with washing, boarded, glazed.
- **Signs** say it in Georgian first and in English after. One texture
  holds all 21, and one mesh every sign in town.

### Lamps

157 of them: on arms along the main road and the highway, on the electricity
poles of the side streets with wires between, on iron posts in the park. No
part of any street is more than 16 units from a pool of light.

None is a light. A lamp is a face of its own `KIND` that glows by the hour,
and the light it throws is a disc on the ground, added to the picture. All
157 discs are one mesh and one draw. They lie above the kerbs, because at the
height of the pavement they flickered against it.

They come on as the sun goes, all together, and stay on until it is back.

### What it costs

| | Draws | Triangles |
|---|---|---|
| Typical | 36 | |
| Worst | 52 | 85,829 |

Four more draws than step two from a typical spot: the signs, the wires, the
lamplight and the fountain.

### Not done yet

Nobody is there. The seats, stalls, doors and gates are each filed with a
place to stand, for the people who come next.

## 61. Khoni, step four: the people

Up to 68 of them near her at a time, out of a town of a few hundred. They
come out of doors and gates, have somewhere to be, get there, stop on the way
to talk, and go in again.

### One mesh, one draw

The farmer is some forty meshes on a skeleton. Sixty of her would be 2,400
draws. A townsperson is one shape of 523 triangles with every hat, beard,
skirt and bag already in it, and the whole crowd is that shape drawn once
each: the vertex shader is told which joint each corner hangs from, and bends
it by sixteen numbers that come with the person, along with their height,
girth, five colours and what they are wearing. What they are not wearing is
sent below the ground.

Beyond nineteen units a person is about sixty pixels tall, and there is a
plainer one for that: no eyes, hands or moustache, arms with three sides, 223
triangles. So everybody is three draws: the near, the far, and the soft shade
under their feet.

They are built to the farmer's own measurements (`BUILD`, in `farmer.js`), so
she looks like someone from there.

Only the people a camera can see are sent to it. That was worth finding: the
first portraits were of empty streets, because the crowd had been worked out
for the player's camera and not the one taking the picture.

### Feet

A stride is timed by the ground covered and not by the clock, and the body is
dropped each frame until its lower foot touches, so no foot slides or floats
at any speed.

### Where they walk

`walks.js` lays a web of 2,454 points: down both sides of every street, round
the corners, over the crossings, all over the park and the bazaar, and out to
every gate, front door, shop, bench and stall. Each link is tried against the
town's own solids by a body wider than those that use it. Where a straight
line is not clear it looks for one that is. Nothing was left unreachable.

### What they do

A farm day is ninety seconds, so nobody can live by its clock: the walk to
the shop would take until evening. The hour sets how many are out and which
places are open. How long anybody stays is in ordinary seconds. There are
347 places to stop at: stalls to sell from, benches, gates to sit by, two
backgammon tables, the minibus stop, shop doors, and corners that are good
for talking on.

- They keep right, go round each other, and wait at the kerb for a car.
- They look up as she passes. Some raise a hand. If she walks into them they
  step aside.
- Under a street lamp they are lit by it, and so is she now.
- In winter they wear coats.

### Nobody is hurt

A car coming at someone sends them out of its way, arms up. The car also will
not be driven at them: it goes no faster than it could stop from before the
nearest person ahead, however long a frame takes. Flat out down the main road
twice, five people jumped each time, and nobody came nearer to the bodywork
than 0.7 of a unit.

### Nobody appears

People are made and unmade only where she could not see it: outside the
picture, behind something, far off in the haze, or through a doorway.
Measured over five minutes: some 560 comings and goings. Six were in view, and
every one was a person made at a door and dropped in the same instant for
want of anywhere to go, which nobody could have seen. They are not counted
now.

### What it costs

A fifth of a millisecond a frame to think for sixty, on this machine. The
worst view in town went from 52 draws and 85,829 triangles to 54 and 91,665,
against the farm's own ceiling of 100,000.

## 62. Khoni, step five: the traffic

About a dozen vehicles moving near her in the middle of the day, two at three
in the morning, some fifty parked, a minibus that keeps to a route, and the
cows and dogs that are loose among them.

### Shapes, and no makes

A square saloon, a hatchback, a four-by-four, a minibus and a small truck with
crates on: what such a road has on it, and nobody's badge. Each is one mesh of
264 to 354 triangles drawn once for all of its kind, parked or moving; past 24
units the same body on plain wheels, 108 to 198. The shader is told how far
the wheels have rolled, how they are steered, and which lights are on, so the
hubs turn, the front wheels point into a bend, the brake lights come on when
it slows and the indicators flash before it turns.

### One rule does most of it

A lane is a line down the right-hand half of a street, and a junction is a
curve from each lane in to each lane out. A driver goes no faster than the
street is worth, than the next bend allows, or than would let them stop before
the first thing in the strip of road they are about to use. Queues, stopping
for someone crossing, waiting for a cow and not running into her are all that
one rule. On top of it:

- One lot at a time over paths that cross. A side street waits for the main
  road, but not for ever.
- Behind something that is not going to move, they wait a few seconds, look
  for anything coming, and go round, if there is room to get back in short of
  the next junction and whoever is queuing at it. That much of the other side
  of the road is theirs until they have, and whoever comes along it waits at
  the far end.
- People walk round a car that has stopped, behind it for choice, so that it
  can go.
- They are drawn from their two axles, so they swing through a bend the way a
  car does and do not turn on the spot.

### The minibus

It comes in on one main road, goes round to the bazaar, stands at the shelter
for seven to eleven seconds with its indicator going, and leaves by another.

### Cows and dogs

Khoni's cows walk themselves home. They graze on the verge, lie down, and now
and then stop in the road to think, and the traffic waits. A dog, with the
yellow tag in its ear that says it has been vaccinated, gets out of the way of
cars, sleeps where it is warm, and may come along with her for a while.

### What was measured

Soaks of 75 to 150 seconds from several places and hours, looked at every
twentieth of a second, for the outlines of every vehicle against every other,
every parked car, person and animal. The first run found cows walking through
cars that had stopped for them. Later ones found the minibus missing the
centre altogether, cars staying out round someone as far as into the junction,
and one that clipped a parked car while it was out there.

A minute or two of town was not long enough. Soaks of forty minutes and more
found it seizing up for good about once in ten: two cars met beside her own,
left standing on the highway, each out on the other's side; one going round a
queue stood across the way of whoever was turning in; somebody walked up to the
side of a car that had stopped for them, and there the two of them stayed.
Those are what the rest of the rules above are for. Since then, in just under
three hours of town time from four places, nothing seized up. No car waited
longer than 26 seconds. Two pairs of cars brushed, 10 and 17 centimetres deep,
for less than half a second each, both coming the other way in a tight place.

The full test run found one more, and it had been there since the farm first
had a car: on a frame that stalled for two seconds she went twenty-four metres
in one go, and only what was at the far end could stop her. She went through a
minibus. The car is now driven through a long frame in steps of a twentieth of
a second, here and on the farm.

Then, once it was out, the tests on the slow machines caught what none of this
had: two cars on crossing paths in one junction. Nothing had touched, and
nothing much could have, but one of them should have been waiting. It was in
there unasked, and there were two ways of getting to be. A car could be put on
the road with its nose already over a junction's line, and some streets have
two junctions a metre and a half apart, where one that stopped for a dog had
passed the second line before it could wait at it. About one car a minute did
one or the other, and was nearly always alone. Now a car is put down with
room to stop, and two junctions as close as that are asked for together. In
four hours of town time since, nobody has gone into one unasked, nobody has
waited longer than 26 seconds, and in six hours five pairs of cars have
brushed, the worst by 24 centimetres for half a second.

Two of those rules were first judged on a soak that turned out to be looking at
another copy of the game, one without them in it. The numbers here are from
runs that were checked to have the right one.

Two things on the plan turned out otherwise. Parked cars only stand on the
wide pavement of the main road and on grass: on the narrow pavements there
would be no room left to walk. And a hedge of step three's turned out to be
standing in the road, which the test for that caught.

### What it costs

Everything that moves in Khoni takes about a tenth of a second for each second
of the busiest corner on this machine, which is under 2 ms a frame. With the
plainer shapes the worst views are 101 draws and about 99,000 triangles,
against a ceiling of 100,000. That is close, and was step seven's business
(§64).

## 63. Khoni, step six: living there

Until this step Khoni was somewhere to look at. Now there are five things to
do there on foot, all through the same one button: talk, run an errand, sell,
sit down, and catch the minibus home.

### Talking

Whoever she stops to talk to stops as well, unless they are in the middle of a
road, turns to her and says something. What it is depends on who they are and
what they are doing there, the hour, the weather and the season, and it is not
what the last person said. Everybody opens in Georgian: a good morning, a
hello, a good evening or a good night, by the clock. The rest is in the game's
own language. The Georgian is kept to a handful of greetings and thanks, since
a wrong word on every corner would be worse than a short one.

It is said in the page and not in the picture (`speech.js`), in a bubble that
follows the speaker, never leaves the frame, and is read out for anyone who
cannot see it. The hellos of people she only walks past are shown and not read
out: a street read aloud would be nothing but good mornings.

### Errands

About one in three wants something, and never more than two in a row do not.
Either some of what the farm grows, brought to their gate, for about half as
much again as it would fetch; or something of theirs taken across town, which
pays by the distance. Nobody asks for what this farm cannot make.

Once taken on, there is a slip under the map saying what, for whom and where,
a mark on the map (at its edge, when it is further off than the map shows), a
parcel in her arms if there is one to carry, and somebody standing at the place
who waves when she comes near. If it was the one who asked, it is the same
person in the same clothes: they walk home to wait. One errand at a time, kept
with the save, and it can be given back.

The town chooses the words and the place; `script.js` alone moves coins and
goods, and reads a saved errand as suspiciously as it reads the rest of a save.

### The bazaar

It pays what the market does, except for the one thing everyone is after that
day, which goes for half as much again. All seven take a turn in a week. The
stallholders will say which, and so does the button.

### Benches, and the minibus

She sits the way the townspeople do, next to them if that is where there is
room, and the seat is hers until she gets up. At the shelter she can wave: a
minibus comes at any hour, waits for her as long as she is there, and puts her
down at the farm, where a neighbour has brought the car.

### What only the pictures showed

It worked, and half of it could not be seen. Every seat
in town has something at its back, so the camera behind her was inside the
wall: now, as she sits, it comes round to wherever there is room to see her
from, in front for choice, unless the player has hold of it. Between two
stalls the picture was mostly the back of somebody's head, so nobody is drawn
who is within arm's length of the lens, nor a car that it is inside. The jar
floated under hands that were held up for a farm crate; small things have a
way of being carried of their own. And on a phone the bubble slid under the map
and the longer buttons under the stick.

### What only the tests showed

Somebody walking past was in reach for about as long as it takes to press the
button, so now and then it spoke to nobody. Whoever it last named stays in
reach a second and a half longer, or until they are out of earshot. And the
person waiting at the gate for five carrots, when she turned up with three,
said good morning and talked about the park. The button now says how many are
still wanted, and so do they.

## 64. Khoni, step seven: phones, and what it costs

The last step built nothing new. It measured the town on a phone-sized screen,
walked the whole of it by day, in the evening and in the snow, and put right
what that showed. Most of what it showed was on the farm.

### The town

| On a 390 x 844 screen, with everybody about | Before | After |
| --- | --- | --- |
| Draws, middling view / worst | 76 / 90 | 83 / 97 |
| Triangles, middling view / worst | 64,638 / 82,857 | 52,580 / 72,814 |

- **The ground** was one sheet of 23,000 triangles, drawn whole from anywhere.
  It is now the same sheet cut in squares (`squares.js`), and those out of the
  picture are not drawn. Smaller squares save more triangles and cost more
  draws; sixteen lattice steps gets nearly all of the first for seven of the
  second. Leaving out squares that were merely far away was tried and dropped:
  the sky showed through below the horizon.
- **What it holds:** 15.8 MB of shapes for the graphics card, built in 0.9 s.
  They used to stay there after she had driven home. Now they are let go, and
  put back on the next visit.
- **Its thinking** (people, traffic, animals) is 1 ms of a frame at sixty
  frames a second here, and just under 5 on a machine four times as slow, out
  of the 16 there are.

This machine has no graphics card, so what is given here is what is asked of
one, not how fast a real phone answers.

### The farm

The farm's ceiling is 100,000 triangles, and the test that holds it there was
passing. It asked on day 56, because that is when the rain is heaviest. Day 56
is in winter, when there is no grass. For the other three quarters of the year
the same view cost 124,000, and 201,000 on a machine that gets all of the
grass rather than two fifths of it, which is any with a graphics card. That
was so long before there was a Khoni. Four things were behind it, and all four
were being drawn without being seen:

| On a phone, in summer, from her own camera | Before | After |
| --- | --- | --- |
| Without a graphics card | 119,164 | 59,691 |
| With one | 196,222 | 81,452 |

- **The grass** (44,000, or 109,000 with a graphics card) was one mesh a
  species, so all of it or none. Now each tuft is sorted before each picture
  (`meadow.js`): near ones are drawn as they are, those past thirteen metres
  with each blade cut from three triangles instead of a dozen or more, and
  those out of sight not at all. The sorting takes a hundredth of a
  millisecond.
- **The stores** (22,500) kept 42 crates and barrels in the barn at all times,
  the ones that were not needed shrunk to nothing. Nothing still has to be
  drawn. Now there are as many as there is harvest for.
- **The land** (18,500) is in squares, like Khoni's.
- **The crops** had the same fault as the crates: each plot's crop sat at the
  plot's own number in its mesh, so a pumpkin on the last plot was sixteen
  pumpkins, fifteen of them too small to see. This one CI had noticed, as a
  test that failed now and then when the crops happened to change.

The test now asks in spring, summer and autumn as well, from forty places.

### What else the last look found

- **She stood six centimetres down in the street.** Khoni's roads are laid on
  its ground, and her feet were on the ground. She was also the only one in
  town with no soft shade under her, and her car the only car.
- **A crop could vanish at her feet.** three.js works out once, at the first
  picture, where to look for a set of things drawn together, and for the crops
  that was usually before there were any. With the middle of the field out of
  the picture, whatever grew at its edge was not drawn. That is older than
  Khoni too.
- **She could walk through her own car on the farm,** if it was not where the
  game had first put it. It is solid now wherever it stands, and if it is in
  the way of a job she is sent to, she goes round it.
- **A car could be put down on a cow.** New cars start out of her sight, clear
  of other cars and of people. Nobody had told them about cows. It happened
  about once in half an hour of the town.

## 65. St. Nino Street 7, step one: the clock

The first of eight steps (`docs/NINO7_PLAN.md`), and the one the others stand
on. A day was ninety seconds and turned over at noon. It is twenty-four hours
now, midnight to midnight, and it says what time it is.

### One hour hand, two speeds

The save holds an hour, 0 to 24, and which clock it is on. On the quick one an
hour is a minute. On the other it is an hour, and the hand is wherever it is in
Khoni, which is four hours ahead of Greenwich all the year round. Everything
on the farm is written in hours, and one function turns hours into
milliseconds. Changing clocks multiplies every time the save has written down
by sixty, or by a sixtieth, so a pumpkin half grown is half grown on either.

Which of the two "as real as possible" means is asked, not decided: on the
first screen of a new farm, and once, on a card, of an old one.

### What each rule became

Sixteen times as long a day would have made most of the old rules things
nobody lives to see. Each was put where it does the same job as before.

| | Was | Is | In real minutes, was | Is, on the quick clock |
| --- | --- | --- | --- | --- |
| Wheat, corn, carrot, pumpkin | 15, 30, 50, 70 s | 1/2, 1, 1 1/2, 2 h | 0.25 to 1.2 | 0.5 to 2 |
| Hen, cow, sheep | 15, 25, 35 s | 1/2, 3/4, 1 h | 0.25 to 0.6 | 0.5 to 1 |
| A ripe crop keeps | 2 days | 1 day | 3 | 24 |
| An animal starves in | 4 days | 2 days | 6 | 48 |
| A meal lasts | 3 days | 1 day | 4.5 | 24 |
| And then, to collapse | 4 days | 2 days | 6 | 48 |
| Subsidy | weekly | daily | 10.5 | 24 |
| Hurricane | every 56 days | every 14 | 84 | 336 |
| Season | 7 days | 7 days, or the real one | 10.5 | 168 |
| Raids, a guardian's watch | 90 to 320 s | 1 1/2 to 5 1/2 h | 1.5 to 5.3 | 1.5 to 5.5 |

Crops take about twice as long as they did. They could not have stayed as they
were: a pumpkin ripe in seventy seconds beside a clock reading 12:06 and then
12:07 is the first thing anybody would see. It makes the way to a dream home
longer; how much, and what to do about it, is step seven's, when what is sold
and where has changed as well.

### Coming back

On the quick clock an absence is no time at all, as before. On Khoni's it is as
long as it was, and the farm has to survive the night. What would have died or
rotted is given a quarter of its time back: the farm is found hungry, at its
last warning, with nothing lost. One day's subsidy is waiting, and not one for
each. A storm strikes only a farm that had been warned of it and has somebody
on it that day.

### Old farms

A save with no clock in it is from the ninety-second day. It is brought to the
same hour, with every crop, animal and hunger the same fraction of the way
along. The old day turned over at noon, so a farm in the second half of one was
in the morning of the next, and is moved on a day.

### What the pictures caught

The longer label pushed the top bar 52 pixels past the edge of a 360-pixel phone, which
the picture showed first and `tests/mobile.spec.js` would have. The time now
stands over the day there.

**What the tests caught.** Nine of the 484 failed the first time through. Eight
had the old growing and feeding times written into them (a wheat plot planted
twenty seconds ago was ripe, and now takes thirty) and were given the new ones;
the ninth, walking in at each shop's door, had only run out of time on a machine
doing four things at once. Twelve deliberate breakages of the clock were each
noticed. The play-tester, which had not been run since the barn moved to the
market and the houses had to be visited first, was still trying to buy both the
old way; it was put right and finds nothing wrong on any difficulty.

## 66. St. Nino Street 7, step two: the sky

The sun went round in a circle that was the same every day of the year, night
was as long as day, and the moon was a white dot on the page and nowhere else.
Now both are where they stand over Khoni, 42.323° north and 42.42° east, at that
minute of that date.

### Where things are

`almanac.js` is given a time and says what is overhead. It has no idea there is a
game. The sums are the Astronomical Almanac's short ones, checked against
PyEphem at four thousand moments between 2026 and 2030:

| | middling error | worst |
| --- | --- | --- |
| The sun, when it is up | 0.005° | 0.8° (touching the horizon) |
| The moon, when it is up | 0.09° | 0.51° |
| How much of the moon is lit | 0.000 | 0.002 |
| Sunrise and sunset, five dates | | 2 minutes |

The clocks there are set to a meridian eighteen degrees further east, so noon by
the sun is past one, and in December it is not light until half past eight.

On Khoni's own clock the date is the date. On the quick one the year goes by in
four weeks, so the sun is taken through its whole year in those twenty-eight
days, starting on the first of March as the farm does: the longest day is the
ninth or tenth and the shortest the twenty-third. The moon is not hurried along
with it. It keeps its own month of twenty-nine and a half nights, and starts so
that every new farm has a full one.

### One light

There is one light that casts shadows, and it is whichever of the two is up. The
sun's is out by the time it has set and the moon's does not start until it is
three degrees down, so they change places while neither is on. A full moon is
0.3 of the noon sun, which is about a hundred thousand times too much and is
what lets her see the beds; with no moon there is only the sky.

The farm is square to the compass and Khoni's map is drawn with north to the
right, so each has its own east. The old sun set in the farm's east. Nobody had
noticed.

### Evening

Everything that used to go by a cosine of the hour goes by the height of the
sun: how dark it is, the light's colour, the clouds, the haze, the hills, the
strip of sky above the panels, the lamps. The model of the air the dome is
painted with stops when the sun does, and has the sky black two degrees after
sunset, so:

- below the horizon it is told the sun goes down a quarter as fast, which draws
  the afterglow out to the hour and a quarter a real one takes;
- the fire along the horizon, the pink opposite it, the blue hour and the night's
  own blue are put in after it, each by the sun's height;
- clouds go on being lit until the sun is eight degrees down, and get redder,
  because they are high enough to see it.

Khoni's street lamps come on just after sunset. Its windows are lit by how many
people are up behind them *and* by whether it is dark enough to want a lamp: at
half past seven on a June evening none, and in December a third of the town is
getting ready for work by lamplight.

The haze the far end of a street fades into was measured again, off the drawn
sky, at fourteen heights of the sun, all round the compass.

### The stars and the moon (`heavens.js`)

A hundred and twenty bright stars are the real ones, by their catalogue places,
and eleven hundred faint ones are nobody's in particular but thicken toward the
Milky Way. They turn with the sky. They come out brightest first as it gets dark,
a full moon drowns the faint ones, and the ones low down flicker. The moon is a
ball with its seas on it, and which part is lit is not looked up: the shader is
told where the sun is, and the phase and the tilt of it follow. Both are behind
the clouds, because they are asked how thick the painted cloud is in front of
them. Two draw calls at most, and none by day with no moon.

The moon and the sun are drawn three and a half times as wide as they are, which
is how big people remember them being.

### What the pictures caught

- Fading the page's sky from the blue of day to the orange of dusk went through a
  brown no sky has ever been. It had gone by too fast to see. It has six stops
  now.
- The moon's halo was drawn round it and not over it, so behind thin cloud the
  moon was a dark hole in its own light.
- The night came out grey, which is the colour the air model has for it.
- A moonless night on the farm was too dark to work in once it lasted ten
  minutes. The sky's own light was brought up by a fifth, and the veil the panels
  put over the picture at night was cut from 0.42 to 0.24.

Fourteen deliberate breakages, from the wrong time zone to a moon lit from the
wrong side, were each noticed by a test.

## 67. St. Nino Street 7, step three: a day in town

The clock and the sky were real by now and nobody took any notice of them. The
Restaurant served at four in the morning, the bazaar sold through a midwinter
evening in the dark, and a load of wheat driven to an empty square at midnight
was bought on the spot.

### Opening hours

One table, `OPENING` in `script.js`, and everything that opens asks it:

| | From | To |
| --- | --- | --- |
| The bazaar in Khoni | 7 | 18 |
| The market | 7 | 20 |
| Greengrocer | 7 | 21 |
| Bakery | 7 | 20 |
| Hardware & Feed | 8 | 20 |
| Pharmacy | 8 | 22 |
| Café | 8 | 23 |
| Restaurant | 11 | 24 |

A door that is locked says when it will not be, on the button and when it is
walked into. Whoever is inside when the hour comes is served and leaves when
they like: only the door locks. Its lamps go off, and then its window shows what
the street lamps send in and no more. The room behind the glass is still the
same two photographs (section 57); a third number in the shader takes the light
out of them.

The market's buttons give the hour in place of the price's reason, and a load
that gets there at night stays in the car until seven, when it is sold. Selling
from the farm's own Market tab goes by no clock, as it always has: a buyer comes
to you.

In Khoni the sellers keep the same table's hours. They come from seven and pack
up at six, a few seconds apart, and a stall with nobody behind it says when there
will be.

### Out and home again

How many people are walking about was already a matter of the hour. It is now
also a matter of whether there is any light left, down to 0.55 of what the hour
would have by the time the sun is nine degrees under. Half past six is a busy
hour on a June evening and a thin one in December.

On the farm the hens lie down once the sun is three degrees gone, and the sheep
and cows after them, one at a time. The animals came with no such clip, so it is
their idle one with the legs folded and the belly let down on to the straw. The
ones waiting to be fed stay on their feet, because that is how she tells which
they are; and the dog and the cat are at work.

### What there is to hear

`ambience.js`, a few notes at a time and no recordings, like every other sound in
the game. What it knows is when:

| | |
| --- | --- |
| The cock | from twelve degrees before sunrise until eight after, and now and then until one |
| Birds | by day, most in the first two hours of it, few in winter |
| Crickets | after dark in summer and autumn |
| Frogs | after dark in spring |
| An owl | once it is properly dark |
| A dog | at any hour, oftener at night |
| The church bell | at nine and at five |

Rain stops the birds, the crickets and the frogs. The bell is loud under the
church, there all over Khoni and only just there from the farm. Through a shop's
walls next to none of it comes. Measured as rendered at the volume the game
starts on, a cock-crow peaks at 0.054, a bird at 0.040, a cricket at 0.021 and
the bell, under the tower, at 0.098. A harvest is 0.07. How it *sounds* has not
been judged by anybody: there are no ears where it was made.

It has a switch of its own, beside the music's.

### Going to bed

On the quick clock a night is eleven minutes long, with nearly everything shut.
From eight in the evening until five there is a **Sleep** button beside Eat, if
she is at home. She gets up with the sun, but not before six nor after seven,
and the farm is older by as many hours as she slept.

It is a skip and not a price. Whatever would have died, rotted or collapsed by
the morning is found with a quarter of its time left, by the same neighbour who
looks in when Khoni's own clock runs on without anybody there. Raids are not
brought any nearer by it.

Khoni's own clock cannot be put on, so there is no button there. The night is
the night.

### Found on the way

- **The moon's test went wrong two times in five**, with the same figures every
  time. It moves the calendar on by three weeks, so for up to a second there is a
  storm overdue and the sky is overcast. The moon was right in both pictures. The
  test now says the storms in between have been.
- **Three hundred and twenty pixels.** With a clock of four figures in the bar
  the mute button had been half off the edge of the smallest phones since step
  one, and a Sleep button beside the Eat button left the farmer's words three
  pixels wide. The one lost its tractor; the other has two rows.
- "7 animals finished producing", said the good-morning message, and one of them
  was the dog.
- **Winter had as many people out as summer**, once in a dozen runs of the test
  that says it has not. How many are sent out walking is the same every time; a
  minute later the count also has in it whoever has just got up from a bench. They
  are counted now as she comes into the town.

Fifteen things were broken on purpose, one at a time, and the tests noticed all
of them.

## 68. St. Nino Street 7, step four: the place in the photograph

One picture from the road is all there is to go by, so what is built is what can
be seen in it (`nino7.js`):

| In the photograph | Here |
| --- | --- |
| A low wall of field stones, mossy, with grass outside it | Six-sided stones on the street side of a wall 1.08 high, moss in patches and more of it near the top, capped with rough slabs |
| A white iron gate for a car and a narrow one beside it, on posts with knobs | Two leaves and a wicket, close bars at the bottom, scrolls and spears above |
| Set back from the wall, on a short asphalt drive that widens to the road | The same, with its two low kerbs |
| One floor over a low one, plastered, the plaster going | 8.8 by 6.6, with the damp drawn on it |
| A rusted red tin roof | In sheets, no two gone the same way |
| A small carved gable of its own over a pair of pink doors | Fretwork, five rings, a finial, two thin posts |
| A stair up the outside between white railings with scrolls in them | Nine steps and two railings |
| A great broad-leaved tree on the left, most of the way across the house | 9.4 high |
| A tall palm on the right in a skirt of its own dead leaves | 8.6 high, 118 rags and 36 leaves |
| Fruit trees and hazels behind the wall | Six and eight |
| Two wires over it all | The street's own, from pole to pole |

The number on the plate is the address asked for; nobody's name is anywhere and
nor is anything else that was in the picture and not part of the place.

What is behind the house cannot be seen from the road. It is grass for now, 26
units by 11, and it is where the farm goes.

### Where it stands

St. Nino Street is 65 units long and goes east from the main road (the map has
north to the right). The plot is on the south side of it near the main road, 26
along the street and 28 deep, which is all the depth there is before the next
street over. So the front of the house looks north and is in its own shade for
most of the day, as it is in the photograph.

The street had pavements, from when it was only a line on a map. In the
photograph there is a grass verge, so now there is one here. The plots of the
rest of the street were laid out again round hers.

### Gates

They open for whoever is coming: the wide pair for a car, and the narrow one for
somebody on foot. What is shut is in the way. The wide pair stays open as long as
the car is standing between them.

### Leaves

Khoni's trees are heaps of twenty-sided balls, which is right for a tree across
the street and looks like a pile of green boulders on a tree one is standing
under. Hers have scales of leaf over the balls: 1,600 triangles for all of them,
on the layer that is not drawn past 58 units. They were wound inside out to
begin with, and showed only as a fringe.

### What it costs

Number 7 is 12,000 triangles. The first go was 15,400, and on a phone it put the
corner down the road at 74,883 in one picture, against 72,814 for the worst place
in Khoni before it. The stones on the garden side of the wall are larger now and
have two triangles each, and the scrolls have fewer pieces. The worst is 72,619.

It is on the map of the town, as No. 7.

## 69. St. Nino Street 7, step five: the move

The game begins behind the house now. The beds, the stable with whoever is in it,
the barn with what is in that, the car and she herself are at number 7, and every
save arrives with everything it had: nothing about the move is in a save at all.

### One frame moved, and not thirty things

Everything of the farm's was placed about a nought in the middle of the beds: the
tiles, the crops, the walls she is stopped by, the stalls, where a hen may walk,
how far she reaches. All that is as it was. It hangs from one group, `yard`, that
stands at (-0.8, -8.2) on number 7's ground plan and is turned to its street, and
two functions go between the one set of numbers and the other. She is in the
town's numbers wherever she goes, like everybody else there; `me()` is where that
is in the yard's.

The barn's five walls and the stable's three are filed with the town's own solid
things, so whatever asks what is in the way gets the same answer for them as for
a garden fence.

### Room for it

| | Across | Deep |
| --- | --- | --- |
| What there is behind the house | 26 | 12.5 |
| The stable | 6 | 8.6 |
| The beds | 5.6 | 5.6 |
| The barn | 6.3 | 8.4 |

The stable is beside the beds on the left and the barn on the right, as they
were, with three units to walk in on one side and four on the other. Between the
stable and the house there is just room to go. Two trees of the front garden were
in her way round the side of the house, and have moved.

### Errands from the front gate

A job goes in a straight line. From the front garden that line is through the
house, so she goes round it first, by the side with the worn path, and then as
before. Out in the street or the country a job waits until she is home, and says
so.

### What is where

- **At home:** beds, animals, stores, bed. The car is loaded there and nowhere
  else; anywhere else it has what it was loaded with.
- **In Khoni:** the bazaar, and everything step seven will do with it.
- **Out of town by the highway:** the market, Farm City, the two houses to dream
  of. Where the farm was is grass, with the pond and the orchard still there.

The board out there that said *Farm* says *Orchard*, and the one on the way out
of Khoni says *Farm City*.

### What it cost, and what it saved

The yard was built out of boxes, each with its own colour and its own draw: 54 of
them, for 1,800 triangles, all in the picture from the street. They are put
together now, one draw for each part that is ever hidden by itself. From the
worst place in the road outside it is 114 draws and 87,000 triangles on a desktop,
where the street alone was 100 and 87,000.

The town is built before the first picture now, and not on the way there. Finding
room for 123 plots was the slow part: it asked for a new list for every pair of
rectangles it compared. The same plots, to the last corner, now take 217 ms and
not 471.

It still has to be waited for: the first picture is there after 2.9 seconds on
this machine, which has no graphics card, and it was there after 1.9. Step eight
is where most of that is got back (section 72).

### What the tests had to be told

Twenty of the 515 failed the first time. Nineteen took it that she starts in the
country: they used the country's compass, or pushed forwards to get to the beds,
which are behind her now, or asked for the pond. The other had made up an errand
to a bakery that is not there, and Khoni, which used to be told of an errand when
she drove in, struck it off. The game was right each time.

## 70. St. Nino Street 7, step six: the kitchen garden

What was behind the house was still the old farm's: sixteen square tiles, a red
American barn, a stable to match, and crops out of a kit. It is a kitchen garden
of Khoni's now, and all of it is drawn here, in the same two dozen shapes as the
house.

### The beds

Four long raised beds, a plank high, four plots to each and a path between one and
the next that she can walk down. A plot is 1.42 along the bed and 1 across it. A
plot she has not bought is a stretch of the same bed with turf still on it, so it
is plain what is to be had. She steps up onto the soil and down off it.

In winter there are hoops over them and film over the hoops, which is how anything
is grown there in January, and is the answer to where a tomato comes from in the
snow.

### Eight things to grow

| | Seed | Hours | Sells at | A plot of it earns, an hour |
| --- | --- | --- | --- | --- |
| Wheat | 5 | 0.5 | 3 | 8 |
| **Greens** | 10 | 0.75 | 5 | 6.7 |
| Corn | 12 | 1 | 6 | 6 |
| **Cucumber** | 16 | 1.25 | 8 | 6.4 |
| Carrot | 20 | 1.5 | 10 | 6.7 |
| **Tomato** | 27 | 1.75 | 13 | 6.9 |
| Pumpkin | 35 | 2 | 16 | 6.5 |
| **Aubergine** | 44 | 2.5 | 20 | 6.4 |

The four new ones are put between the old four, whose numbers have not moved, so a
farm that was making a living goes on making it. By the hour they are all much of
a muchness, apart from wheat for whoever stands over it. By the picking they are
not: a plot of wheat makes 4 each time she bends down to it and one of aubergines
16, which is what to sow before going off to the bazaar.

Every one of them is a plot's length of plants and not one big one: a row of
stakes with tomatoes tied to them, a frame for the cucumbers, wheat by the
handful. All eight share one material, and a stage of a crop is one draw however
many plots of it there are. The kit's ten models are gone, and their 240 KB.

### What stands about

- **The byre** where the stable was: rough stone to the knee, boards above it, a
  rusted roof carried out over the open side on posts. Four stalls. It had five,
  and the hens were in the fifth.
- **The hen run**, with a hen house at the back of it and a gate she goes in by.
  They have never been outdoors before.
- **The maize crib** on its four legs with a stone under each. It is as full as
  there is maize: thirty of it is up to the roof.
- **Two haystacks** round their poles. They are made in the summer, go down over
  the winter, and by spring are a third of what they were.
- **An arbour** of vines against the house with a table under it.
- **The storehouse** where the barn was, in planks gone grey. Everything she has is
  in there in what it would be kept in: sacks, crates, a basket of eggs, cans of
  milk, bales of wool.
- **Three light bulbs**, over the table and at the two doors, which come on with
  the lamps in the street. They light the ground in the same draw as those.

### What the year does

`color.a` says what a thing is made of, in this town (§56), and it can now also say
when it is there. Blossom, fruit, leaves that fall and the twigs that are left
have values of their own, and the shader folds up into nothing what is out of
season. So the orchard is pink in March, green with cherries on it in June,
orange in October and bare in January, with no second model of anything and
nothing changed but one number a season.

There are six trees: apple, cherry, plum, pear, persimmon and quince. The
persimmon keeps its fruit after its leaves, as it does.

### Ways in and out

A job used to be a straight line. There are now two rooms with one way into each,
a corner of the storehouse to cut, and a crib, two stacks and a table to walk
into. So a walk has points to go by, and what stands by itself is gone round. She
was put down in sixteen places, in doorways and behind the crib and by the fence,
and sent from each to three plots, two animals and two hens: 112 walks. The first
time fifteen of them never got there. All of them do now, and the longest takes 7.5
seconds.

### In reach

The offer on the button goes by how far she is from the middle of a plot. A plot is
half as long again as it was, so on the path there was a place between every two of
them where there was nothing to do. A plot is now reached for anywhere along its
middle.

### Her face

The farm's sky lights what is under a thing with the green of a field. That was
right in a field. In the yard, in the shade of the house, it put the lower half of
her face in the dark, and she looked as if she had a beard. The town's own people
were given what a pale road throws back when they were made. She, her animals and
her car now get the same, in the town and nowhere else.

### Four and four

Eight seeds would not go in a row on a phone: *Aubergine* came out over both sides
of its button. They are four and four, in the height the one row took, each with
its name along the top and its picture beside its price. It holds at 320 across.

### What it cost

With a full farm, everything ripe and every crate in the storehouse taken, from the
dearest of sixty looks round from five places:

| | Draws | Triangles |
| --- | --- | --- |
| Before | 205 | 113,000 |
| When it was all built | 209 | 129,000 |
| As it is | 198 | 117,000 |

What went was the inside of the storehouse. Its crates were two fifths of
everything in the yard, drawn for people in the street with four walls between.
They are there when she is inside, or when the camera is where it could see in at
the door.

From the street in front it is some 12,000 triangles more than it was, 7,800 of them
in the yard and 4,800 in the trees. The test that keeps count there said 99,000 at the
most, and that was not true: it counted in the first moments of being there, before
anybody had had time to come by. With the street as full as it gets, the worst of four
places is 113,000 now and was 102,000 before the kitchen garden, both of them over the
farm's own ceiling of 100,000. The test fills the street first now, and holds it under
120,000 until step eight has brought it down (section 72).

### What another machine's letters did, and somebody who would not move on

Two things came to light once this was pushed. In the letters the test machine has,
"Aubergine" is a seventh wider than in the ones here, and on a screen 320 across it
came out of its button. What letters a phone has is up to the phone, so on the
narrowest the names are a size smaller, and the test tries them in wide ones too.

The other was in Khoni from the start. Somebody she had spoken to, with a wall on one
side and her on the other, trembled where they stood for as long as she stayed: pushed
round her into the wall and back off it a step each frame. They were moving, by the
speed they went at, so nothing ever counted them as stuck. Eleven of 180 had not got
three paces away in sixteen seconds. Headway is how far they are now from where they
were half a second ago, and whoever makes none tries the other side of her: of 180,
all of them were gone in forty seconds.

## 71. St. Nino Street 7, step seven: to market

Until now the harvest was sold wherever she stood. A tab sold it, a stall bought all
of it out of a storehouse on the other side of town, and the car had crates in it
for the look of the thing. Now what she sells at the bazaar is what she has brought.

### What is with her

A good is in one of three places: on a shelf at home, in her arms, or in the car.
The game still keeps one number for each good, the one it always kept, and the load
is a note of how many of them have gone with her. Nothing can be lost or doubled by
that. If some of it is sold at the gate or blown away meanwhile the note is cut down
to what there is, and it is not saved: a game opens at home, with everything back on
its shelf.

An armful is two crates, twenty-four things: first whatever somebody has asked for,
then the dearest, by what the bazaar pays that day. The car takes the lot, up to six
crates of it on a rack on its roof. The shelves in the storehouse show what is left.

At a stall the button says what it will come to, or why it will not: that she has
nothing with her, that the car is too far off to unload (24 paces), that the bazaar
opens at seven. An errand that is for something from the farm is handed over out of
her arms or the car like everything else, and until it is with her the button at the
gate says it is still at home.

### Carrying it

Two clips, one walking and one standing, both her walk and her stand from the waist
down with her arms round a crate. A crate in front of her put her waist in the
picture for the first time, and there was a gap at it, a finger wide, with daylight
in it. It had been there since she was built, under the belt. The trousers go up
into the shirt now.

She cannot dig with her arms full. Asked to, she puts the crates back on their
shelves first and says so. On a bench they stand on the ground by her knee.

On the roof of the car they were all that could be seen as she set off, with the
camera still close behind. They are not drawn from nearer than five paces while she
is driving.

### Finding the way

A green mark on the map is where the bazaar is, for as long as she has something to
sell. The Market tab says what the bazaar pays, which is a line on each card under
the gate's price, and a button on it sends her to load up; she walks there and does
it, like any other job.

That was the first time she had been *sent* to the storehouse, and there were two
places she did not get there from. The rule that takes her round its corner on the
way out took her back out as she was going in. And from inside the hens' run she went
out at its gate and, being then nearest in a straight line through the wire, back in
again. Both are walked by the test now.

### What a day's work comes to

Played, and not worked out: three farms, the same day from six to six by the quick
clock, sixteen beds of aubergines picked and sown again as they ripened. One sold at
the gate. One carried an armful to the bazaar in the afternoon. One took the car
there with all there was.

| | Picked | There and back | The day came to |
| --- | --- | --- | --- |
| At the gate | 192 | | **1,024** |
| An armful, on foot | 168 | 2 min 30 s | **1,016** |
| By car, once | 177 | 1 min 10 s | **1,544** |

What each picked was counted at what it was sold for, what was left at the gate's
price, less the seed. Before this step the day came to the first line whichever way
it was spent, since a stall gave the gate's price for what was at home, and more
only for the one thing in favour.

Selling at the gate is as good a living as it was. The walk earns what the time it
takes would have earned, so it is for whoever likes the walk, or for the day when
what is in favour is what she has: then an armful is worth 360 more and not 120. The
car is worth half as much again, once a day. A quarter more on the price is nearly
twice the profit, because the seed costs the same.

At a stall with nobody behind it the button used to say nothing. Nine to eleven of
the fifteen have somebody at any one time, so it was not rare, and it is no way to
greet two crates carried across a town. It says that there is nobody at this one.

## 72. St. Nino Street 7, step eight: phones, and what it costs

The last step takes nothing away and adds nothing to do. It is the time it takes to
start, the number of triangles in the street outside, and what the game looks like on
a screen that is not the one it was made on.

### What is too thin to see

The dearest picture in the game is the one from the road in front of number 7, with
the street as full as it gets: 113,000 triangles after the kitchen garden, and
116,000 once there were crates to carry through it. The ceiling the farm has always
been held to is 100,000.

Fences, railings, glazing bars and the edges of roofs are most of a town like this,
and forty paces off they are thinner than a point of the picture. A face that would
come to less than a five hundred and twelfth of the picture's height, at the distance
its square is from the camera, is left out now. The faces of each square are kept
thickest first, so leaving some out is only stopping sooner; nothing is sorted or
sent again while it plays.

It takes a sixth off the dearest picture. In that picture one point in 230 is
different at all, and six in ten thousand by enough to be noticed (more than an
eighth of the range from black to white). From in front of the gate and either way
up the street the worst is 90,000 to 95,600 now. The test holds it under 100,000,
where it had said 120,000 until this step.

On a telephone held upright, whose picture is narrower, it was 96,000 and is 79,000.
Held sideways, whose picture is the widest there is, it is 98,900. The plan had said
that the farm should not take the street past 72,814 on a telephone, which was the
dearest corner of the town at the time. It does, by 6,000.

### The first picture

The farm moved into a town in step five, the town is built before the first picture,
and the wait went up by half. These are from the page being asked for to something
to look at, on this machine, which has no graphics card, and then over a network as
slow as a telephone's:

| | Here | On a telephone's network |
| --- | --- | --- |
| Before the farm moved | 1.45 s | 2.65 s |
| After it moved | 2.3 s | 3.45 s |
| Now | **1.55 s** | **2.95 s** |

Where it went:

- **The country was being built first**, High Street and city hall and all, for a
  game that opens in a garden in the town. It is built just after the first picture,
  a piece at a time, or at once if she is so quick as to drive out before it is.
- **So were a dozen kinds of surface that are not in the first picture:** the people
  in the street behind the house, the cars, the lettering, the lamps' light. A
  graphics card has to get something ready the first time it meets each kind, 20 to
  30 ms of it here. They come in one kind a picture straight afterwards.
- **The first picture was drawn twice**, once at the size a canvas has before
  anybody has given it one, and thrown away.
- **The gaps between houses** were measured with a function that is careful about
  numbers far larger than a town. The same town, to the last house, is found in less.
- **The browser found out what to fetch a file at a time**, each file naming the
  next. The page names all fifty now, and a test holds that list to what the files
  say. It is worth less than it sounds: a twentieth of a second.

It is not all got back. What is left over what it was is mostly those surfaces: the
town has more kinds of them than a field had.

Two of these broke something, and neither was seen by the tests written for it. With
fifty files asked for first, the three plain scripts that work the buttons came last:
there was a page to look at after a third of a second and nothing on it did anything
until a second had gone. They are asked for before the fifty now, and are there at 0.39
s. What gave it away was a test of something else, which opens two farms in one browser
and had always got away with it.

And the rooms seen through the shop windows in Farm City are hung in the
street's window frames, and they were hung as the game started, when there was now no
street. All six were gone and nothing said so. They go up after the street does, and
the test of the first picture counts them.

### Every size of screen

Fourteen of them, 320 across to 2560, upright and on their sides, with an errand on
and a load to sell, so that everything there is over the picture was over it at once.

On its side a telephone was the worst of them, and it is how anybody would hold one
to drive. The farm was below the bottom of the screen; when scrolled to, the map
covered the button, and the street's name the stick. It has a layout of its own now:
her on the left, the farm in the middle, the seeds on the right, all of it there as
the game opens. The farm used to be kept to less than half the height of the screen,
and has more than half of it now.

Upright, the errand's note went under the map and on to the stick on anything 360
across or less. It takes the place of the street's name there. The seeds are a row of
eight or two rows of four and never seven and one.

One test goes round thirteen of the sizes with the longest things that can be said, and
says which two are on top of each other. It found one more on its first morning, on
the machine that runs the tests, whose letters are wider than the ones here: the
errand's note was five lines long on a telephone held sideways, and on the stick. It is
as wide as it can be there now, and four lines at the most, and the test goes round
twice, the second time in wide letters. Those showed that the page itself was four and
eight points wider than two of the screens, and slid sideways under a thumb. It
measures where things lie without drawing the farm meanwhile, which is nine seconds
and not some minutes on a machine with no graphics card.

### The last walk round

Eight places at eight hours of the day in each of the four seasons. One of them was
wrong, and it was the first that anybody sees on leaving home: outside the gate, a
third of the picture was the corner of her own roof.

The camera comes in along its arm until there is a clear line from it to her, and
there was one, past the roof. What has to be clear is a cone now, six centimetres
wider for every pace of the way. Over 331 places in the streets, eight ways round
from each, something close by took up a fifth of the picture or more in 6.3 of every
hundred, and takes it in 1.9. The camera stands four parts in a hundred nearer for it.

And it came after her by a share of the way for each picture drawn. That is right on
a machine that draws thirty a second. On one that draws eight it was four times as
slow, and it was why a test of the camera ran out of time on the machine the tests
are run on: it was waiting for the camera to arrive. On foot and in the car they
go by the time now.

### The cow

A test that a car stops for a cow in the road had failed once, a good many pushes ago,
and never again. Six hundred goes at it found one. The minibus had stopped for
somebody crossing, set off again, and for a tenth of a second was as slow as
something standing still with a cow in front of it. The test took that for the stop
it was waiting for. The minibus had done nothing wrong.

### The eight steps

What was asked for was a real day of twenty-four hours, the farm at number 7 on St.
Nino Street, looking like the place in the photograph, with the game still what it
was: grow vegetables, bring them in, keep animals, sell at Khoni's bazaar. Sections 65
to 72 are what that came to.

The photograph is one side of one house, from the road. The wall, the gates, the
house front, the roof and the big trees are from it. The street plan is from a map.
What is behind the house is not a copy of anybody's garden: it is what a yard in that
part of the country has in it, laid out so that the game can be played there.

## 73. The picture, step one: light and lens

The first step of [the graphics plan](GRAPHICS_PLAN.md). Until now every colour in
the game was the colour somebody had picked, a little darker away from the sun, with
effects laid over it afterwards. Now the light is worked out, everything is lit by
it, and a camera takes the picture.

### The light

`air.js` is the arithmetic: sunlight going through a hundred kilometres of air that
scatters blue more than red, with some haze low down and ozone high up. It knows
nothing about drawing. Given the height of the sun it says what colour the sun is by
the time it gets here, and what colour the sky is in every direction. From the one
sum come

- the sun, which goes from white to orange and is out when it sets;
- the sky and the haze down the street, which are the same colour because one fades
  into the other;
- the light in the shade, which is what that sky sheds: bluer from above, brighter
  on the side the sun is, and warm from below where the ground sends some back;
- what a smooth thing mirrors.

It takes 10 ms when the game starts and 3 ms for a new height of the sun, done a few
rows a picture. Four sizes of the tables it keeps were compared: at the size they are
usually made they took 90 ms, and at the one in use the worst place in the worst sky
is two and a half per cent out.

`daylight.js` puts it where everything can reach it. Four of three.js's own pieces of
shader are rewritten before any material has been made from them, so that a hen, a
bus and a church are lit alike and nobody had to go round and tell them.

### Shadows

A shadow used to be as soft at one end as at the other, and all of them stopped
thirty metres off. In life the shadow of a post is sharp at its foot and soft
at the top. The new ones look for what is in the way first, and soften by how far off
that is: a hundredth of the distance, which is how wide the sun is.

There are two pictures of them. One is of the 48 metres round her and is drawn every
time. The other is of the 260 metres round that, and is drawn again only when she has
gone 24 metres, the sun has moved half a degree or a few seconds have gone by.

Three things went wrong on the way and are worth knowing about:

- **Dots along every edge.** Each point asks in a few places of its own, and one that
  asked in a poor set of places got a poor answer. The four points of a square now
  put their answers together, which costs nothing and is worth four times the asking.
- **Light under the garden beds.** three.js draws the far side of things into the
  shadow picture, so that nothing shades itself by accident, and light then gets in
  under whatever stands on the ground. Here each point knows how the ground slopes
  and allows for exactly that, and the near side can be drawn.
- **One dark line right across the picture**, a fiftieth from the bottom. The dark in
  corners is worked out at half size, and was reading the depth exactly half way
  between two points; in one row the rounding went the other way.

### The lens

`picture.js`. Light is drawn as light, as many times brighter than white as it likes.
Then the dark that gathers in corners and under things, which is worked out from
depth; the glow round what is too bright; and the curve film has. The first curve
tried was AgX as three.js has it, and everything looked as if it had been left in a
window: it is made for a scene with far more range in it than a street. The one in
use is straight through the middle, so that paint is the colour it was mixed.

An edge is smoothed by looking at it four times and taking the average, and the
average of a white gate in the sun and a dark road is nearly the gate, so the edge
came out in steps. The light is written down squeezed into nought to one, averaged
like that, and let out again.

How bright the picture is goes by how high the sun is, as an eye would have it. Not
by the light on the ground alone, which is what was tried first: an hour before
sunset there is hardly any, and the wall across the road that faces the sun came out
four times too bright. It is judged by both. And dusk came out darker than midnight
until a test compared the two.

### Four levels

| | For | Shadows | Corners | Sight |
| --- | --- | --- | --- | --- |
| Simple | no graphics card | none | none | 122 m |
| Medium | telephones and tablets | 1536 + 1024 across | looked for one way | 150 m |
| High | computers | 2048 twice, softening | two ways | 210 m |
| Ultra | asked for | 4096 + 2048, softening | three ways | 300 m |

Simple is, to the point, what the game drew before; it is what these tests are drawn
with. The machine picks and a player may pick instead, under Market → The picture,
which is kept beside the save and not in it. `?graphics=high` in the address wins over
both.

A machine that falls behind draws the picture smaller and stretches it, in five
steps, and gives the size back when it has kept up for nine seconds; then
twenty-seven, if it turns out not to be able to hold it. One long stall is not
falling behind. When it is as small as it goes the dark in corners goes, and after
that the next lower level is used for a week.

### What it costs

Walking down the street, a picture was 44,000 triangles in the middle and 70,000 at
most, with its shadows. It is 36,000 and 124,000: the most is when the wide shadow is
drawn again. three.js's own effects are gone from the page, twelve files of them, and
the four that replace them are the same size to within a thirtieth: 61 KB for 59.

What it costs a real graphics card is not known here. This machine has none, and draws
the high level in 365 ms where it drew the old one in 138. That says how much more
arithmetic there is in a point of the picture and nothing about how long it takes a
card, which is why it can give way.

Of the tests that were there already one failed, once: *one pumpkin costs one
pumpkin*. It planted one 110 seconds old and waited for it to be ripe, and a pumpkin
takes 120. It had only ever passed because the page took ten seconds to load.

## 74. The picture, step two: surfaces

A face of the town had a colour and nothing else: a wall was one flat beige from the
ground to the eaves. `surfaces.js` is what things are made of. Plaster has a trowel's
marks in it, cracks, and places where it has come away; a brick is not the colour of
the next brick; sheet iron has ridges, laps, screws, and rust that starts at the laps.

### Drawn, not fetched

There are 23 of them, and not one is a photograph. The graphics card draws each once,
when the game starts, out of a sheet of random numbers. That costs the page 38 KB of
text where 23 sets of photographs would have been several megabytes, and each is made
at the size the machine is for: 256 dots across at medium, 512 at high, 1024 at ultra
(16, 64 and 256 MB of the card's memory).

Each is two pictures. One is what to multiply the face's own colour by, with how high
that point stands; the other is which way the surface leans there, how rough it is and
how well covered. *Multiply* matters: the town's colours were chosen one at a time and
are still what they were chosen to be. Every picture averages to once, and a test says
so.

### Which way round

A picture on a wall is no use if the bricks run uphill. A face is cut from its sheet
by what it is made of: level along a wall, down the slope on a roof, and along the
longest side of anything that has a grain, so a picket's runs up it and a rail's runs
along it. What a face *is* made of goes by the colour it was painted. The town's palettes
were made that way to begin with (this is roof red, that is gate green), so saying it
took a line for each palette and not a visit to each of several hundred walls.

Streets are cut along themselves. The middle of the sheet is the middle of the road,
and so there can be a darker line where engines drip and two smoother ones where wheels
go, all the way round a bend.

### Weather

A new wall repeats every three metres and looks like wallpaper. What stops it is what
happens to it, and that goes by where the wall is and not by where on the sheet:
damp coming up out of the ground, streaks under the eaves, moss on what faces up,
paint gone in patches, more from some houses than from others. The first try had a
third of every house peeling. Now most are sound and a few are not.

Grass has no edge in life, and had one here. Where turf meets a road or a path there
is now a strip that thins out blade by blade.

### Not holding the game up

The first version drew everything before the first picture, which took 0.4 s here. But
the card has to be told *how* to draw each of them first, and on some machines the
telling is the slow part. So all of them are asked for at once, each is drawn when the
card says it is ready, and a face is the plain colour it was painted until then. On
this machine, which has no card, that is ten seconds of plain walls in a game that is
already running. On one with a card it should be too short to see.

A card can also be taken away, by a phone that wants its memory back. What was drawn
once and kept is gone then, and is drawn again. The test for that found something
older: a machine slow enough to have given up the dark in corners (§73) came back from
it with a black picture, because the white sheet that stands in for them had gone too.
It is laid out again now.

### What it costs

| Walking down the street | Before | Now |
| --- | --- | --- |
| Triangles in a picture, middle | 35,000 | 36,000 |
| Most | 120,000 | 123,000 |
| Calls | 127 | 125 |

What it adds is reading: a point of a wall reads five pictures where it read none. This
machine does that in software and takes 414 ms a picture at medium where it took 269,
which again says nothing about a machine with a card. With no card there is nothing of
this at all, down to the numbers that say where a face was cut from, which are not sent.

The tests cover whether the sheets are as bright as they should be and have no seam (each
is drawn twice, the second time starting from the middle, and the two compared);
whether bricks lie level and a ridge runs down its roof, whichever way the house
stands; and the lost card. Nine things were broken on purpose to see if they would
notice. Two got past, a flat surface and a brick wall that did not meet itself, and
the tests that let them past were rewritten.

What it does not do yet: the trees are still boulders, now with leaves printed on them.
That is step three.

## 75. The picture, step three: what grows

A tree was a boulder on a post. It has boughs now, and twigs on those, and leaves on
those, and one can see the sky through it.

### Twigs, not leaves

A walnut has some tens of thousands of leaves, and there are several hundred trees. So
what is drawn is a twig with its leaves on, printed on a card and cut out round the
edge: between one and a few hundred to a tree. `sprigs.js` draws the twigs, 24 kinds
of them, leaf by leaf as the game starts: walnut, vine, hazel, fir, mulberry, a fan of
palm, a bare one for winter, one in blossom, an ear of wheat, a daisy.

`trees.js` grows a tree to hang them on. It is given a crown, which is where the leaves
are to be, and works back: a trunk, boughs towards each part of the crown, twigs facing
outwards all over it. Each kind has two or three forms, turned and sized and coloured
differently each time one is planted. All the leaves in town are one drawing and all
the wood is another, whatever they belong to: one bunch of 32 twigs, drawn as many
times as there are bunches in the picture.

### Fewer, not smaller

A tree at the end of the street has a twentieth of its twigs, each much bigger. Which
ones go was settled when it was grown, evenly all over, so the crown keeps its shape and
only loses its detail. They come and go singly as she walks, never the whole tree at
once.

### What a leaf does

Light comes through one: it is brighter and yellower with the sun behind it than with
the sun on it. It turns, falls, or comes out after the flowers. That goes by kind:
cypresses and the hedge do none of it. The town has never had a year like it. In
April the plums at number 7 are white, in October her walnut is yellow, in January
there is a persimmon with nothing on it but persimmons.

### Turf

`turf.js` takes one photograph of the town, from straight above, when the game starts,
with everything that stands in it painted out. Grass grows where the photograph is of
grass, in the colour that it has there: not on a road, or in a house, or in her beds;
short where people mow and walk, long against walls where they don't. It is in single
blades near her and in fewer, wider ones further off, and lies down where she stands.

### Her beds

The eight crops have leaves of the same kind. Fruit is round, where it had corners.
Looking at that turned up a fault in the pictures themselves: every one taken for steps
one and two had been of a garden sown that second, because the age of a plant is kept
in seconds and the tool that takes the pictures had been counting in thousandths.

### Out of town

The country had the kit's trees, which are blue. The same are grown there now, in the
same places, to the same height, and as much in the way as they were.

### What it costs

| Walking down the street, medium | Step two | Step three |
| --- | --- | --- |
| Triangles in a picture, middle | 36,000 | 127,000 |
| Most | 123,000 | 275,000 |
| Calls | 125 | 132 |

This is the dear one. The first try had 161,000 and 361,000, and a third of that was
trees behind her, drawn whole for the sake of a shadow nobody would look at; those have
a third of their twigs now. In software a picture takes 651 ms where it took 414, and
the start 15 s where it took 11, most of it the card being told how to draw five new
things. A phone with a card does both a great deal faster, but how much faster cannot be
known from here. If a machine falls behind, §73's rule still makes the picture coarser
until it does not. One with no card at all has none of this: it keeps the old trees.

The tests cover the twigs (each is something to see through, has a foot to hang it by
and no dark rim), the thinning, what turf grows on, and the four seasons of a cherry.
One compares the town with the town on a machine that cannot draw any of this, and found
it was not the same town. What came after a vine in the making of it had moved, because
a vine that is grown throws fewer dice than one that is built; nine things stood
somewhere else. Both throw the same number now.

What it does not do yet: the people walking under the trees are still dolls, and at
night the lamps light the ground and nothing on it. The second is step four.

## 76. The picture, step four: sky, air and weather

It was always a fine day with a lid of flat cloud on it, and after dark every lamp had
a disc of yellow paint on the road beneath it. It rains now, and the lamps are lamps.

### Lamps

There are 174 of them, and a card asked to add up 174 lamps for every dot would do
nothing else. So `lamps.js` cuts the town into squares of five metres and writes down
for each the few that light it best (three at medium, four above). A dot looks up its
square. Shop windows light the pavement, and somebody standing under a lamp throws a
shadow, worked out from where they are and how tall, not drawn from the lamp: a town
has too many lamps for that. Headlamps are the nearest few cars'; the rest keep a
painted glow, too far off to tell.

### Clouds, and what is behind them

A cloud has a body now: `clouds.js` goes through it a step at a time towards the sun
and finds how much light gets that far. Doing that for each dot of each picture is out
of the question, so the whole sky is done once, 64 strips of it, one to a picture, and
the next one is faded in when it is done. It takes about two seconds to go round.

`mountains.js` has the real ones, where they are: the hills behind the town, Askhi, and
on a clear day the snow of the Caucasus. They are looked at once, when the game starts,
and only lit after that, so they go pink in the evening. The snow comes down in winter
and goes back up. Between them and the town is the plain: fields in perspective, and
rows of trees.

### Weather

`weather.js` says what a day has in mind, and it is nothing but the number of the day:
the same day has the same weather however often it is come back to, and there is nothing
in the save. It rains on 39 days in a hundred, which is what a wet town is like. The
first three days are fine. None of it touches the rules of the farm: what flattens
crops is still the hurricane.

Rain falls where there is no roof. `rain.js` takes the height of everything from
straight above, once, and a drop, the wet on the ground, and snow all ask it. Two faults
came of that. The arm of a street lamp kept a neat oval dry beneath it, so nothing
counts as a roof now that is not over a metre across. And the map stopped at the last
street, with nine houses beyond it, on whose porches it would have rained: a test found
that.

A wet road is darker and shines, and water stands where the ground is low. What is in it
is found in the picture itself: the ground says how much of a mirror it is, and
`picture.js` follows the way up from there until it goes behind something. A thing that
is not in the picture is not in the puddle either.

In winter it snows instead. It lies a few hours on the roads, with ruts in it where the
wheels go, and for good everywhere else.

### Air

The haze is thicker in rain. On a still damp morning there is mist, thick at the ankles
and gone over the roofs, and the sun comes through it in shafts, with the shadows of
trees in them: the same shadows as on the ground. After dark it is the lamps' light
that hangs in it.

### Two things that were wrong before

Looking into a fault in the drops turned up another kind altogether. A shader may be
asked for a power of a number below nothing, or for a smooth step from high to low,
and what it answers is not laid down. It was right on every machine this was tried on,
and the tarmac of step two depended on it. All that a search could find are gone.

And days were never really clear: a rule meant for storms held the sky at 45 % cloud or
more. About one day in six has hardly any now.

### One that was wrong for an hour after it went out

A machine that cannot keep up gives up the dark in corners last of all. The sheet that
says where there is any is then wiped to say there is none: white, and nothing in the
fourth channel, which since this step is how much light there is in the air. But a
colour that is wiped with is first multiplied by its fourth channel, so white and
nothing is black, and black is a corner everywhere. On a phone that was slow enough,
a wall by day lost a good part of its light and a street by night most of it: under
one lamp, 105 of 255 became 20.

Here it passed all 566 tests. The test of the lamps failed on the project's own test
machine, which is slower, and gave up the corners between one measurement and the
next. Two guesses at why (a car's headlamps, a passer-by in the way) were tried and
were wrong; writing down everything that lights the scene from one picture to the next
showed the corners going at the very picture the light did. Now nothing is wiped: when
there are no corners they are not asked about, which is also less to do. A grey wall
is looked at with them and without in `tests/graphics.spec.js`.

### What it costs

| At medium, in software | Step three | Step four |
| --- | --- | --- |
| A dry noon, a picture | 646 ms | 719 ms |
| Night | 723 ms | 872 ms |
| Rain | | 822 ms |
| Rain at night | | 1,064 ms |
| To the first picture | 15.6 s | 20.8 s |

Triangles and calls are what they were. The start is the part to watch: five seconds
more on a machine with no card, for the clouds and the mountains to be made and the new
shaders prepared. On a phone with a card that is a small part of it, and how small
cannot be known from here.

## 77. The picture, step five: people

With the light, the ground, the trees and the weather of a real place, what gave the
game away was who was in it: dolls with pins for hands and a cap of hair. They are
people now.

### Where they come from

There are sixteen: the farmer, the other farmer, four women, three men, a grandmother,
a grandfather, the priest, a girl, a boy, a child in a coat of either sort, and
whoever keeps a shop. Their bodies, faces, clothes and hair are MakeHuman's, which it
gives away (CC0); `tools/people/` puts them together. What makes them of one town was
done here: noses with a bridge to them, dark brows, moustaches, headscarves tied under
the chin, flat caps, a black skirt to the ankle, dull and sensible colours. The colours
are still the ones each of them always had, only no shirt is as red as red paint.

Nobody in the file is undressed. Skin that is under cloth is not merely hidden but
taken away before the file is written, so there is a face, a neck, a pair of hands and
what a sleeve or a hem shows, and nothing else. The tests count it.

They come to 1.7 MB, sent for when the town is already up. Until they arrive, or if they
never do, or if the machine is not up to them, everybody is who they were before.

### How they move

`gait.js` begins with the feet. Where a foot comes down is worked out first and it stays
there; then the hips go where two legs of that length allow; then the knees bend to
suit. The rest is the counter-swing of shoulders against hips. So nobody skates: a foot
that is down drifts two to six centimetres in a second in which its owner goes 135. The
same sum sits them on a bench of any height with their feet on the ground.

What they do with their arms is still said by `people.js`, as before, in a few more
numbers: hands turn over, a jaw moves in talk, shoulders shrug.

A crate or a parcel is no longer hung in front of her at a height that looked right. It
is between her hands, wherever those are, so it dips as she walks and is in her lap when
she sits.

### Fifty at once

Everybody is in one small picture on the graphics card, a row each: where their twenty
bones are, their five colours, and what they have on. All who share a figure are drawn
in one go, whatever each is wearing: what is not being worn folds up to a point. There
are three of each figure, about 7,000 triangles within eight metres, 2,500 to
twenty-two, and 800 beyond that.

Skin has a little shine and goes warm where the light turns away from it, because light
goes a short way in and comes out red. A brow is drawn thinner at its edges than at its
middle; everything else with holes in it is cut out.

### What was wrong on the way

- **Armpits.** The clothes were cut for somebody with their arms held out. Bringing the
  arms down tied a knot in every jacket, torn at the back. It is smoothed out before
  anything else is done.
- **Holes in bare arms.** Skin was taken away if there was cloth in front of it, and the
  inside of an arm has the side of a shirt in front of it, a hand's breadth off. Cloth
  over skin faces the way the skin does; that one faces it.
- **Skirts.** A stride put a knee through the front. A leg now goes no further up than
  just inside the hem. And in snow they had bare legs, so there are tights when it is
  cold.
- **Everyone was cross**, then, a moment later, everyone was sorry. It was three
  millimetres of eyebrow.
- **A lost card.** When a phone takes the graphics card away and gives it back, three.js
  sends everything over again, and the two sheets here had been let go of once sent. A
  test about roads caught it. There is a grey dot in their place until they have been
  opened again.

### What it costs

| At medium, in software | Step four | Step five |
| --- | --- | --- |
| Walking down the street, a picture | 736 ms | 718 ms |
| Triangles, usually and at worst | 123 k, 270 k | 149 k, 277 k |
| Calls, usually | 132 | 66 |
| To the first picture | 21.3 s | 22.3 s |

The two times are the same as near as this machine can tell. At "simple" nothing is sent
for and nothing is different.

**Found on the way.** Her car was missing from the yard. It is one of the kit's
models and comes when it comes, and if that was after the town had opened it was
put down where the farm used to be, and stayed there until she got into it. It is
put where it belongs as it arrives now, and a test holds the model back to see.
And the people's materials are got ready beside the game only on a card that can
do that (`KHR_parallel_shader_compile`); on one that cannot, three.js would have
done it anyway, with a warning in the console, which a test did not allow.

### What is not good

They have one face each: two women in green who meet are twins. There is nothing in the
eyes, close to. Skirts and hair do not swing. A shop is still seen from the ceiling,
which is the worst place to see a person from. And next to them the cars and the
animals are plainly toys, which is the next step.

## 78. The picture, step six: cars and animals

Next to people with faces, the cars were soap and the cows were boxes with a leg at each
corner. Both are what they are now.

### The size of a car

They were too small to get into: a saloon came up to her chest. That was true at every
level, and is put right at every level, "simple" too, where they are the same shapes as
before let out to 3.9 metres. Nothing that drives or parks had to be told; it goes by the
length and width in the table, and now those are a car's.

### Beaten, not stacked

`coachwork.js` makes five: a saloon of the seventies, a hatchback, a jeep, the yellow
minibus and a small truck with sacks and crates on it. They are nobody's make. Each is a
few curves on a page — how the nose falls, how the side bulges, where the roof goes over —
and the panels are laid along them: arches with lips, doors shut on a four-millimetre gap,
gutters, handles, wipers, a grille you can count the bars of, seats and a wheel inside,
and glass with something behind it.

- **Paint** is the hard part. It is not a shine laid on a colour but two things: the
  colour, and a clear coat over it that has the street in it, roofs and trees low down
  and the sky above.
- **Dirt** comes up off the road: thickest behind the wheels and along the sills, a film
  over the rest, and each car is kept as its owner keeps it.
- **Rain** takes the dust off and leaves them shining; **snow** lies on the ones that
  stand and not on the ones that go.
- **Lamps** are a bulb in a bowl behind ribbed glass, and all four kinds light when they
  should. Number plates have letters nobody can read.
- **Somebody is driving.** Until now there was nobody in them. `riders.js` puts one of the
  town's people at each wheel with both hands on it, looking where the road goes, and
  others beside and behind. It is the same people in the same car as long as it is about.

Hers is a saloon too, with her in it and the load on its roof.

### Five animals out of clay

There is no model of a cow in the packages the rest came from, so they are sculpted:
`tools/beasts/` has each written down as lumps along the bones, run together under one
skin. A cow is hips, a barrel, a dewlap and a wet nose; a sheep is wool with legs; the
dogs are town dogs, ears half up, with the yellow tag of one that has been seen to; there
is a tabby and a hen. All five are 473 KB, sent for last, when everybody else is in. If
the file does not come the old ones stay.

**Their coats are not pictures.** `beasts.js` works out the hair as it draws: which way it
lies, how long it is, how it parts, where the wool clumps, where one feather goes over the
next. So the patches can be anywhere, and no two cows in Khoni match.

**They walk.** `paces.js` begins with the feet, as `gait.js` does for people. Four legs
have an order: near hind, near fore, off hind, off fore, always one down; faster, and the
diagonal pairs go together and it is a trot. A foot that is down drifts one to six
centimetres in a second, whatever the pace. A cow gets down front knees first and up hind end first. Their
heads go down to the grass itself, wherever it is.

### In the byre

They used to stand in rows and turn on the spot. `pens.js` gives each kind its bay and
lets them get on with it: the cows side by side at the manger, the sheep and the hens
wherever they like in their own part, not through one another nor through her. The rules
are as they were: a hungry one stops, waits, and looks at whoever comes in, which is how
you see it; at dusk they lie down, each in its own time, and a hungry one does not.

She goes up to the shoulder of the one she has been sent to and not to the middle of it.

### What was wrong on the way

- **Trotting on ice.** The first trot slid at over a metre a second: the stride was as long
  as the speed asked for, and longer than the leg. The leg says how long it is now.
- **Wool like crumpled paper.** Every bump in the clay had its own light. What is under
  the wool is smoothed seven times over before the wool goes on.
- **No tail lamps.** The truck had none, which nobody would have seen until dark. The test
  that counts what a car is made of was written wrong twice before it said so.
- **The street emptied.** A test puts her car across somebody's path, and the first place
  it tried is too small for a car of a proper size. It went on trying with her sitting at
  the edge of town, and nobody is about in a street she is not near. It gets her into the
  middle first now.

### What it costs

Three places, at medium, in software, with fourteen animals at home:

| | Step five | Step six |
| --- | --- | --- |
| Down the street: a picture, calls, triangles | 628 ms, 85, 207 k | 625 ms, 89, 283 k |
| The middle of town | 640 ms, 142, 234 k | 743 ms, 157, 361 k |
| In the byre | 873 ms, 299, 280 k | 862 ms, 165, 391 k |
| To the first picture | 20.7 s, 21.1 s | 20.7 s, 22.0 s |

A car is about 16,000 triangles within eleven metres, 6,500 to twenty-seven and 1,900
beyond. A cow is 8,100, 2,500 and 700. The middle of town is dearer, by a sixth of a
picture here; the byre is no dearer, for its animals used to be a dozen things each and
are one draw to a kind.

### What is not good

Doors do not open: she is outside, and then she is in. Nobody gets out of a car either.
In the shade the wool goes a flat grey. The haystacks beside the byre are now the
crudest thing in the yard, and the two police cars in Farm City are the kit's own. Behind every window there is still a wall painted dark,
and that is the next step.

## 79. The picture, step seven: houses and shops, close to

Every window in Khoni was a wall painted dark, and at night a wall painted yellow. On the
stalls were six coloured lumps to a crate. From across the street neither mattered; from
the pavement they were what gave the town away.

### There is somebody living there

`behind.js` puts a room behind each of the town's fifteen hundred windows, and there is no
room there. The glass is still one flat face. For every dot of it, the shader follows the
line of sight on through and works out what it would meet: a floor with a rug, wallpaper, a
door, a picture, a table, a sofa, a lamp. From beside a window one sees other things
through it than from in front, as one should, and it costs the same however much is in
there.

- **No two are alike.** Each window has a number of its own, and its paper, furniture, nets,
  heavy curtains and flower pots come out of that.
- **By day** they are dim, lit from the window they are seen through, with the sun in a
  patch on the floor when it is on that side. **By night** a lamp is on for as long as
  somebody is up, and one window in seven has the blue of a television in it.
- **Shops** have what the shop sells: loaves, cakes, shoe boxes, a chemist's white shelves,
  a barber's mirrors, and their lights on while they are open.
- **The street is in the glass**: sky, roofs and the fronts opposite, faint from straight on
  and strong from the side. It is a street and not *the* street; see below.

### Tomatoes

`wares.js` makes twenty-two kinds of thing to sell, one at a time, and heaps them: tomatoes
with their green stars, ridged cucumbers, aubergines, peaches with a blush, grapes, walnuts,
herbs in bunches, sulguni, churchkhela on its strings. What there is follows the season, and
nobody has peaches in January. A crate near enough to touch is up to twenty thousand
triangles; six metres off it is a third of that and beyond nineteen a hundred. No picture
waits for more than two of them to be made.

### What is screwed to a house

`fittings.js` hangs gutters under the eaves and brings pipes down from them, a kick at the
foot. Doors have frames, panels and handles. The yellow gas pipe is round and has elbows. A
cable comes to every house from the nearest pole, there is a meter by the door, coolers and
dishes on the flats, washing on the balconies and in the yards. Every dish in the town looks
south, because they do.

Bunches of grapes hang through the vines from late summer. The haystacks beside the byre are
combed, seventeen hundred wisps to each, and lit as something round. Farm City's shops have
had their floors varnished and their counters used.

Not one house moved for any of it. The dice are thrown in the same order as before, so the
town with a graphics card is house for house and wall for wall the town without; a test
holds the two side by side. Without a card none of this is made, and nothing there changed.

### What was wrong on the way

- **Grass in the market.** Once there was something on the stalls worth looking at, there
  was grass growing up through the concrete under the covered ones. It had been since step
  three.
- **Sacking.** Cloth had a weave you could have put a finger through, on every awning. It
  has creases now.
- **Worms.** The pits in the concrete had run together into something like them.
- **A cloth floating over the cherries**, ninety centimetres up: the lining of the
  crate, laid with dice that had been told always to say nine tenths.
- **Night under an awning.** At eleven in the morning cucumbers were black. The light that
  reaches a stall comes mostly off its own cloth and the pavement, and there was none.

### What it costs

Three places, at medium, in software, with fourteen animals at home:

| | Step six | Step seven |
| --- | --- | --- |
| Down the street: a picture, calls, triangles | 824 ms, 92, 289 k | 777 ms, 90, 303 k |
| The middle of town | 826 ms, 156, 327 k | 803 ms, 171, 397 k |
| In the byre | 1,082 ms, 165, 399 k | 1,062 ms, 170, 431 k |
| To the first picture | 23.5 s, 23.7 s | 26.1 s, 25.7 s |

The machine was slower on the day than it was for step six, so only the two columns are to
be compared and not this table with the last. A picture filled with a shop's window is no
dearer than it was (0.49 s against 0.61), one of the bazaar a little (0.73 against 0.68),
and one of nothing but flats a third (0.66 against 0.51). **The start is a tenth
later.** Part of that is a shader more to make ready and part the town's extra faces. The
last step has to look at it.

### What is not good

What is mirrored in a window is a likeness of a street and not what is across the road, so
nobody walks past in it. Rooms are empty: a lamp is on and nobody is under it. The writing on
a café's board is not writing. Goods do not go down as the day goes on. The two police cars
in Farm City are still the kit's own. And all of this is for somebody who stops and looks,
while the camera hangs up at the height of a first floor, which is the last step.

## 80. The picture, step eight: the camera, and the reckoning

For seven steps faces, wares, rooms and rust were made, and looked at from the height of a
first floor, a dozen metres off. That is the place for looking over a farm. Nobody has a
face from there.

### Behind her shoulder

`shoulder.js` is the sums of it. Where there is a graphics card, a visit still opens on the
whole of the garden, and as soon as she walks anywhere the camera comes down after her:
4.2 m behind and a little to one side in the street, 5.6 m and higher in her own yard, where
it is not only where she is going that has to be seen but what wants doing.

- **Somebody is holding it.** It is never quite still, by a tenth of a degree, and it goes
  with her step, more when she runs. Anyone who has asked their machine for less movement
  gets none of that.
- **It looks at one thing.** She is sharp, and what is by her. The mountains are soft, by a
  hundredth of the picture's height, and nothing sharp is smeared over them. Less so by
  night, or there would be no stars. From far off nothing is out of focus.
- **It ducks.** Under the arbour it had its head in the leaves. Now it goes as low as what
  she has walked under, and leaves on the glass, or between it and her, are put aside.
- **It is the player's.** Pinched out, it is the old view, and stays it.

### The whole of the screen

On a phone the farm was a third of the page and the rest was wood. The button in the corner
of the picture, or F, gives it everything: coins and clock in one corner, the map in the
other, seeds down the side while she is at home and on foot, her dinner and her bed when
they are wanted. It remembers. Six sizes of screen are tested, from 320 across, that nothing
lies over anything else.

### What was wrong on the way

- **The traffic stopped, for good.** Out in the live game, since the town had cars. Two
  short streets between three junctions: somebody waited in the middle of one junction for
  the next, whoever held that was waiting for the first, and behind them the whole town.
  Nobody now goes into a junction without somewhere to stand beyond it, a run of close
  ones is taken all together or not at all, and a car that has sat at a side street for
  twenty-five seconds is let out. The old rule was broken up to 549 times in seven minutes
  of the game and the new one never. In fourteen hours of traffic the longest anybody
  waited was 143 seconds.
- **A dog under a car.** Found by GitHub's machine, on the last morning, by a test that had
  been there since there were dogs. One new to the town was put down without asking whether
  there was a car, and a car came in having asked after cows and not after dogs: 219 times
  in seven hours of it within two metres, and as many as four of those on top. Each asks
  now, and it is none.
- **Everything was made ready twice.** A shader is made for the kind of picture it is to be
  drawn on. Since step one the ones asked for in advance were for the wrong kind, and all
  were made again, one after another, over an empty field. 96 have become 82, and what can
  be seen is there when it is wanted.
- **On the roof of the car.** Where the car is kept there is a house at its back bumper, and
  getting in meant looking at the planks of the roof rack. It goes up now, and looks over.
- **Mountains paler than the rain.** They went away into a clear sky, with a cloud behind.
- **Soot.** The dark that gathers in corners reached 0.9 m and hung round people near
  walls like smoke. It reaches 0.55 now.

### The reckoning

A phone held upright, the picture on the whole of its screen, at her shoulder, at medium, in
software. Each thing taken out on its own, and what a picture cost without it:

| Taken out | The middle of town | The garden |
| --- | --- | --- |
| Nothing | 660 ms | 1,012 ms |
| Focus | 651 | 1,001 |
| The dark in corners | 589 | 966 |
| Smooth edges | 621 | 929 |
| All of the glow but the smallest | 646 | 1,053 |
| Shadows, read once and not five times | 640 | 999 |
| Sunbeams, looked for once and not eight times | 630 | 1,012 |

Nothing in that table is a bargain waiting to be had. The dearest is a tenth, and is what
puts the feet of things on the ground. What costs is what there is: in the garden, leaves. So
nothing was taken out. When a phone can't keep up the picture gives way by itself, as it has
since step one: fewer dots first and only then the rest.

Against step seven, in the page as it was, at the three usual places, medium:

| | Step seven | Step eight |
| --- | --- | --- |
| Down the street: a picture, calls, triangles | 674 ms, 91, 303 k | 685 ms, 95, 312 k |
| The middle of town | 723 ms, 171, 411 k | 686 ms, 154, 305 k |
| In the byre | 902 ms, 171, 429 k | 878 ms, 169, 430 k |
| To the first picture | 25.3 s, 26.1 s, 27.7 s | 23.5 s, 23.9 s, 24.2 s |

(The middle of town had fewer people in it at that moment. Counted by name once everybody
has come it is the same in both, 413 k and 411 k.) **The start has got back the tenth that
step seven cost it.** Two thirds of what is left is
making shaders, which this machine does one at a time in software and a phone does several
at once, on its card.

### What is not good

None of this has been timed on a real phone by whoever made it. There is a card in every one
of them and none here, and the pictures are right and the milliseconds are not. The ground
between the tufts looks torn from straight above. The arbour's stems go up in zigzags. Nobody
has an umbrella, and nobody leaves footprints in the snow. Three times in
eleven hours of traffic the flank of a turning car went by somebody closer than ten
centimetres, and they stepped back. In puddles, what is reflected
from the edge of the picture is grainy.

And it is not what was asked for as a comparison, which is made by thousands of people for
machines the size of a suitcase. It is a small town in Imereti, in a web page, on a
telephone, that one can walk about in and look in at the windows of.

## 81. A second look, step one: she is always to be seen

[SECOND_LOOK.md](SECOND_LOOK.md) is what was found by playing it as a stranger on a
telephone, and this is the worst of it. Behind the byre, in her own yard, the whole of the
screen was a tin roof.

**It was one look in eight.** Rays were cast from the camera to her head, her chest, her hips
and both her shoulders, past every triangle in the town that stands still, from every place in
the yard she can stand and eight ways round from each. Four of the five blocked is lost.

| | Looks | Lost before | At rest now | On her way |
|---|---|---|---|---|
| Her yard | 10,760 | 1,308 (12.2 %) | 30 (0.3 %) | 94 (0.9 %) |
| The town | 49,712 | 1,612 (3.2 %) | 70 (0.1 %) | 233 (0.5 %) |

Nothing had found it because everything had asked the camera. It has a list of what is in the
way and steers by that, and by the list it was never wrong. The test asks the triangles.

**What was wrong with the list.** A building was in it as one box, as wide as its roof. Whoever
stood under the eaves was inside the box, and since a camera cannot get out from under what
somebody is in, the box was let off: roof, walls and all. A building is two things now, walls
that go as high as they go and a roof with an underside, and only what is really over her is
let off. The byre and the storehouse were in it as boxes with no walls; shop awnings, the roofs
over the wells, railings and the bus shelter were not in it.

**And it would not come nearer than 1.7 m**, wall or no wall. It comes as near as it must, and
as it runs out of room goes up, and looks over her head at where she is going. When she stands
still and there is still no room, it goes round to the nearest side where there is some, as it
does for a bench; and round a post, if there is one between them. It does not go round posts
while she walks, or it would never be still in a street.

In the byre and the storehouse the roof used to be taken off, and is now left on when the
camera is in there with her.

**Two tests went by luck.** One wanted more cars in the distance than near by, and GitHub's
machine counted nine and nine. The other asked whether somebody was out of reach after a second
and a half, and picked somebody who was walking towards her.

## 82. A second look, step two: the front door

The first thing the game ever showed anybody was a form: a paragraph, two emoji, three buttons
for how hard and two for how long, on a sheet of parchment over a blurred page. After it came
the page, with the picture in 22 % of a telephone's screen, and to be playing took finding a
button in the corner of that.

**The garden is there first.** A picture of it is on the screen as soon as there is a page:
taken in the game, from where the camera is going to be, one for a screen held upright and one
for the rest, 38 and 48 KB, and only somebody new is sent it. When the garden itself can be
drawn it fades in over its own picture, from the same place, and goes slowly to and fro.

**One thing is asked**, with the two faces instead of two emoji. How hard it is and how long a
day lasts have an answer already and can be changed on any day, so they are one line below it.
Whoever answers before there is anything to walk about in is kept at the door until there is,
for twelve seconds at the most.

**Then somebody is standing in it.** The game used to begin under the arbour, seen from the far
end of the beds, and came down behind her when she walked. A newcomer comes in at the near end
of the path with the beds at her left hand and her back to whoever is looking, and the camera
goes in after her. The door waits for her as well, so that nobody comes in as the kit's figure
and is changed for a person on the way.

**The picture has the screen**, on any machine with a graphics card and unless somebody has
said otherwise. The page is behind a button with three lines on it, and *Escape* or the button
in the corner still gives it back for good. Three things are said over the picture, each until
it is done: walk, pick a seed, put it in a bed. An address with `?graphics=` in it is somebody
trying things out, and is left alone.

## 83. A second look, step three: crows are crows

Whatever came for the crops used to come over the glass and not over the garden: three blue 🐦
across the picture, a 🐺, and for a hurricane 🌽 and 🪵. What each of them costs is settled in
`script.js` before anything is seen, as it always was. What is seen of it is now in the garden.

**The crows** are hooded crows, grey with a black head, wings and tail, as they are in Khoni.
One is 553 triangles, and all six are drawn in one go; the wings are bent where they are drawn, the hand a
little behind the arm. They come in over the roofs from beyond whichever bed it is, as it is
being looked at, put their feet out and land round it, hop, and put their heads down.
They are off the moment she is within 1.7 m or the cat within 2.3, or after five
seconds with what they came for. What they are eating has gone from the books already, and
stays drawn until they have gone too.

**The wolf** is the dog's figure, a quarter bigger, grey, with its tail down. It comes across
the field, over the back fence, and stands to one side of the open byre, or of the hens' door.
If it is to have an animal, that animal bolts: between the beds and the vines, up the side of
the house and out at the gate, with the wolf where it has just been and never within a length
of it. That is as much as is ever seen.

**The cat and the dog are hers.** With the real animals there, the one that is on duty gets up,
goes out at whatever has come, stops at the back fence, and goes home. At the plain level,
where the animals are the old ones and stay in their places, the crows and the wolf turn back
by themselves and only the words say who saw them off.

**The storm** has two hundred leaves, straw, the long dry leaves of the maize, five boards and two
sheets off somebody's roof in it, going by her wherever she is out of doors. The forecast begins
on the next storm the moment this one lands, and so the sky used to clear in the same second
as it struck; it now stays as it is until the last of it has gone over.

Nothing is shown where nobody is there to see it: in a shop, away from home, or to whoever has
asked for less motion. At another tab, where there is no garden to look at, the cut-out figures
still go by. The numbers that go up from a bed when something is picked keep their little
pictures: they are words, and not things in the garden.

*Found by the tests, and not by looking:* the sheep at first ran out through the wolf, and the
wolf, being told where the gate was, got there first. It is now only told where the sheep has
been. Seven hundred and twenty chases as sums alone, at from five to sixty pictures a second:
none caught, none stuck.

## 84. A second look, step four: something to hear

There was a cock at dawn and an owl at night, and between them a silence in which she walked
without feet and drove without an engine. `sounds.js` is the rest. None of it is a recording:
it is noise, cut to shape, and a few plain notes, made when they are wanted, so that it weighs
nothing to send.

**Her feet.** Eleven floors: tarmac, paving, tile, boards, gravel, beaten earth, dug soil, grass,
straw, carpet and snow. Each is a thud, a body and so many small grains, and again a little less
of it as the foot rolls over. They come down when they come down in the picture. What is under
them is asked of the ground itself, `blocks.under()`: the faces that are drawn there know already
what they are made of, so there is no second map to fall out of step with the first. In winter
there is snow on whatever is not driven over, and after rain there is water in every step.

**Engines** are two notes, a filter that opens as they work, and tyres. Hers changes gear. Of
everybody else's the nearest four are heard one by one, from the side they are on, higher coming
and lower going, a lorry lower than a saloon; the rest are a hum over the roofs.

**The air** is wind, and what it goes through; rain, which hisses in the open, drums on the tin of
the byre and on the roof of the car, and is a long way off in a shop; the bazaar, which is
seven voices that never say a word; and the walls of a street or of a room, which give a step back
where a garden does not. Crows, hens, sheep and cows are heard from where they are, and the dog at
a wolf.

It is on the switch that says Outdoors, waits as everything here does until the page has been
touched, and stops by itself a second and a half after nobody has told it how things are: at
another tab, or with the telephone put away, it is unplugged and costs nothing.

| | |
|---|---|
| Which floor, by one footstep, from what a telephone's loudspeaker gives of it | 129 right of 132; by guessing, 12 |
| Where leaves are, above 5,000 Hz: anywhere in the town against anywhere in the yard, five places and three, four times each | 10 to 22 dB less |
| Where voices are, 350 to 3,000 Hz: the bazaar against the yard | 8 to 17 dB more |
| The same in the square | 2 to 5 dB more |
| The same in a lane with no car in it | no more than the yard |
| The most that comes out, with everything at once and six lorries | 0.54 of what there is room for |
| To make, once | 12 ms, and 13 ms more the first time near the bazaar |
| To play | 2.6% of one core in a quiet yard; 9% with everything there is at once |

*What the measuring found, and trying it had not:* at first eight places, four of them in the yard and
four in the town, were within 4 dB of one another in every band. The feet could be told
apart, but between one step and the next everywhere was the same wind in the same leaves.
The wind is now less between houses, leaves are only where there are leaves, the house
and the fence stand between her and the road, and the town has its own noise.

*What GitHub found after it had gone up,* on machines slower than this one: a car that covers four
metres in each picture came to the edge of the map and was stopped by it within one of them, and
the road only took on a car that was moving, so she stood there with her foot down for as long as she
liked. It had been so since the road to Khoni was laid. Foot down at the end of the road is now enough.

*What has not been done:* nobody has listened to it. It was made by somebody with no ears, from what is known of what
these things are made of, and measured. Whether gravel sounds like gravel is for whoever plays
it to say.

## 85. A second look, step five: one game

Past the sign that says Khoni everything was still the old toy kit: houses with one face
painted on each side, a lawn with a road laid on it like a ribbon, and nothing at all where the lawn
stopped. It is now one country, out of the same two pots as the town: `blocks.js` for what is built,
`turf.js` and `trees.js` for what grows.

**What people have put there** is `country.js`. The High Street's five upper storeys, to the
measure of the shops that were under them already; an old wooden house on legs and a two-storey one at
the market; the cottage and the villa that the game is played for; three stalls out of the
bazaar; two police cars, which are the town's saloon in white with a lamp on it; and every crate,
barrel, chest, signpost, stump, log and stone. What is in the way is found from what has been
drawn, below the height of a head, so there is no second set of numbers to keep right. A house on a
slope stands on stone that goes down to wherever the ground is, and a stall has its feet packed up.

**What it stands on** is `land.js`. A road is tarmac with a crumbled edge, mended here and
there, and a verge that goes down to the grass; it has a line down the middle if it goes from one place to another,
and none if it goes to somebody's gate, and none where two of them meet. Round the
map the hills run out into the plain, in fields of so many colours by the season, with hedgerow trees between
them, as far as the haze; and behind that are the same mountains as over the town, turned so that
north is north. The road to Khoni goes on into them.

**What it weighs.** Twenty-nine files of the kit are not sent for by anybody any more, and are gone:
1.38 MB of the 2.63 MB of models.

*Calls and triangles, at a telephone's level, before and after:*

| | before | after |
|---|---|---|
| Khoni's sign | 67 / 121,800 | 58 / 191,300 |
| the road | 42 / 195,600 | 46 / 230,600 |
| into the market | 22 / 88,000 | 37 / 159,500 |
| the market | 83 / 267,000 | 59 / 326,400 |
| the old farm | 74 / 147,900 | 55 / 190,600 |
| the pond | 56 / 143,100 | 53 / 185,800 |
| the road to town | 66 / 105,500 | 68 / 154,000 |
| into town | 31 / 56,400 | 47 / 116,900 |
| High Street, east | 44 / 53,100 | 59 / 117,700 |
| High Street, west | 54 / 99,200 | 62 / 144,200 |
| City Hall | 14 / 27,900 | 32 / 83,200 |
| the villa | 49 / 90,900 | 56 / 144,700 |

It is inside what the town takes, which is what it was to be held to; and it is not less than it
was. Without a card nothing here is over the farm's own ceiling of 300 calls and 100,000
triangles; the most is 157 and 82,100.

It is made after the first picture, and took 232 ms in one go to make, which on a telephone would have
been the garden standing still for half a second. It is made in pieces now, with a picture between
one and the next; the longest is 20 ms. The lawn, which is last, takes 21.

*What was found on the way, and was not what was being looked for:*

- **A wet hill was red.** What is seen in a puddle is worked out as if the water lay level, and
  takes out the sky that would have been in it. On a road that slopes there was less sky in it than
  that, and what is left of a grey road with too much blue taken out is dark red. In the town,
  which is flat, it could not be seen. Water now stands only where it is level, and no more
  is taken out than went in.
- **The car met the hill it was on.** The ground is a grid and the road is not, so a road laid as a
  plank from edge to edge went under wherever the ground rose between them. It is laid in
  strips now, every one on the ground that is under it.
- **Big stones could be walked through**, as small ones may be. Anything over six tenths is in the way.
- **Her feet** made the sound of grass on the pavements of Farm City.
- **The trees at the plain level** were teal, and their trunks orange. They have the greens of the town's.
- **Two things stood too close**, and it was the oldest tests that said so. The house on the corner
  of the square came to 1.86 m of the middle of the High Street, where nothing may come nearer than
  2.5; and the police cars were backed to 30 cm of the station, which is a gap that she does not fit
  through. The house has moved 90 cm and the cars 25.

*What has not been done:* there is nobody out there. The stalls have nobody behind them, Farm City
is a street of shops without a passer-by in it, and the road to it is hers alone: that is step
seven now. The crates at the plain level are plain boxes.

## 86. A second look, step six: how fast it is

Everything in this book has been measured on a machine with no graphics card, and nobody has said
what a telephone makes of it. There were two things to do about that: to ask for less before there is
anything to see, and to let whoever has the telephone find out.

**What is sent for, and when.** Everything there is used to be asked for at once, and the
service worker asked for all of it again, to put by, while the first picture was being made. Now:

1. *For the picture*: the page, the code that draws the garden and the street, the three
   pictures at the door.
2. *While it is being made*: her and him, and the two sheets that skin and clothes are on. They
   were in one file with the fourteen who live in the town (`people.bin`, 1,465 KB); they have one of
   their own now (`hers.bin`, 195 KB, and `theirs.bin`, 1,306).
3. *When it is up*: `outthere.js`, which is Farm City, its shops, the signs and houses on the way
   there, and the cars, drivers and pens; the animals; the town's people. (And since §112
   `sounds.js`, 9 KB: nothing is to be heard before somebody has touched something.)
4. *When she has been let in*: the service worker, which puts by what is left. It puts by
   the people and the animals as well, on a machine that draws them. It never used to, and a farm
   opened on an aeroplane had the old ones.

And at the levels that have a better one, the kit's car, its five animals, and what reads them,
are not sent for at all, unless the better ones cannot be had.

*At a telephone's level, for somebody who has not been before. KB as they are sent, each file
counted once:*

| | before the second look | after step five | now |
|---|---|---|---|
| for the first picture | 1,649 | 1,563 | 957 |
| and for her, meanwhile | | | 452 |
| before the door can be opened | | 3,761 | about 1,540 |

*And in seconds, down a line of 4 megabits, twice each. It is a machine with no graphics card,
so most of it is that; what there is to go by is the difference:*

| | before the second look | after step five | now |
|---|---|---|---|
| something to see | 18.8, 17.3 | 12.1, 13.9 | 12.1, 13.5 |
| let in | | 32.5, 35.5 | 21.1, 22.2 |

**It was to be half, and it is 42 % less.** What is left is nearly all code, and 236 KB of that is what
is written in it for whoever reads it next. To take that out before it is sent would want something between what is
written and what is served, and that there is nothing between them is worth more than the half a second it takes down such a line.

**The door** waits for her and for nobody else. It waited for everybody: she was in the same file, and came after the
cars. Then come her own car, what is in her pens, the traffic, and last the people, for whom there are others standing in till then.
Her car is there to be walked into from the first, and is not to be seen until it has been beaten out.

**When the line drops** what is out there is asked for again, four times in a quarter of a
minute. If it never comes there is the garden and the town, the kit's car on the drive, and a road out to where there is
nothing.

**How is it running?** is on the Market tab, under how the picture is drawn: how many pictures a second, by the middle one of the
last half minute and not by the average; how long the slowest one in a hundred takes, which is what is
felt; at what size, and whether that is smaller than was asked for; by what; and how long it was till there was something to see,
and till the door. It can be copied, and it can be kept in a line at the foot of the picture. It is not sent to anybody
(`pace.js`).

*What was found on the way:* the front door's own test gave it five seconds, and it is allowed twelve; on GitHub it once took
more than five. Two more went by luck on a machine with too much to do: her footsteps were counted against the metres she went,
though there is only one to be heard in a picture, however long it took; and what is put by was to wait for the door, which it does for half a minute.

*What has not been done:* it has still not been seen on a telephone. But now whoever has one can say.

## 87. A second look, step seven: somebody in Farm City

When Farm City was built again in Khoni's hand (§85) it looked like a town, and there was nobody
in it: tables outside the café, and nobody sitting at them.

**They are the same people.** `people.js` was written for Khoni, and what it asks of a place is
only this: roads, and where they meet; what is in the way; doors; seats; stalls. `citizens.js` puts
the country in those words. The six lanes become a network by being cut wherever another one ends on them; the
walls are the ones she walks round herself; a house has no door marked on it out here, so it is wherever the front of
it comes to. What Khoni had not got, and has now if it wants it, is

- *crossings*: a street may say where it is crossed, and then it is crossed there and nowhere else, not
  even to get to a door on the other side;
- *how much of a town it is*, from nothing to one, at any point. On High Street it is one, at the market a little over a half
  and between two fields a tenth, and by that goes how many are out, and whether anybody stands about to talk;
- *a table*, which two sit down to, and are more likely to if one has.

There are never more than 40 (Khoni has 68). By the hour, within thirty units of the café: 1 or 2 at three
in the morning, 14 at seven, 30 from nine till six, 20 at nine in the evening and 1 at eleven.

**One crowd.** The bodies are the graphics card's, and she is in one place at a time: so there is
one lot of them, and it goes through the sign with her. Out here it has the lamps of High Street to stand under.

**A stall in the old square.** It was the west end that was empty after all that: a tree, a house, two
crates. There is a stall under the tree now with somebody behind it, and two benches, one of them looking down the whole of High Street.

*How often there is somebody in the picture, at nine, eleven, one, four and six o'clock, looking eight ways from each place: 1,280 looks
from each. Somebody means nearer than 45 units with nothing in front of their face:*

| | telephone on its side | held upright |
|---|---|---|
| the old square | 98 % | 77 % |
| High Street | 100 % | 86 % |
| the plaza | 90 % | 84 % |
| the market | 79 % | 39 % |

It was to be always. From the square it is all but always with the telephone on its side, and three times in four with it upright,
where the picture is 28 degrees across. What fails is looking straight at the police station or the shop behind
her; from the plaza, looking out of town; and at the market, which is two stalls on a lane, looking at the fields.

*What it costs.* With no graphics card, two or three calls and at most 6,700 triangles; at a telephone's level, up to
16 calls and 45,000 triangles, shadows and all; the most in the five places it was measured from is 171,000, and Khoni
is 300,000. To work out where everybody may walk takes 44 ms, once, and is done in three goes with a picture between them.

*What was found on the way:*

- **A wall in the café.** A course of stone knee high ran along the pavement in front of the tables for ten units. It was the
  terrace's own, put as far from the middle of the building as the building is wide and not as it is deep. It
  has been there since §85, and nobody saw it until somebody walked through it.
- **She stood in the road.** The tarmac and the paving are laid six centimetres up from the grass, and her feet were on the grass.
  Beside people whose feet were not, one could see it. She steps up now.
- **A car that could not leave the market.** At the market the Market tab opens; and with any other tab open she and her car go on,
  and nobody else does. So the car stopped for somebody in the lane who was not going to move again until the tab was shut. Whoever is
  not being drawn is not in the way.
- **Standing for somebody who stood talking.** People got out of the way of a car only if it was moving, and one that is stopped
  because of them is not. They let by a car now that is standing only for them, here and in Khoni.
- **Inside a parked car.** Between a car in the road and a parked one, they were pushed out of the first and so into the second. It was
  once in some hundreds of thousands of looks, in Khoni, and GitHub's machine had found it. What does not move has the last word now.
- The tests of a shop's lamps, and of the glass over its window, measured whoever was walking by in front of it: along the glass
  64 % of it is the street with nobody there, and with somebody it was from 42 to 98. They are asked to stand aside for those.
- The way to the café's door was straight over the road, since the nearest point with nothing in between was on the
  other pavement.

*What has not been done:* she cannot sit down on a bench out here, as she can in Khoni. Nobody out here asks
for anything. And no car comes by but hers.

## 88. The yard as it was drawn, step one: the ground plan

There is a drawing of the place now, in ballpoint: the farm across the whole of the back, a yard of hanging
grapes behind the house and a large garage beside it, a building in four parts down the right-hand side, the house, and the
yard in front. `docs/HOME_PLAN.md` has it measured. This step puts everything where the drawing has it.

**One place for the numbers.** `plot.js` has the ground plan and nothing else, in the plot's own numbers, with the street at the
bottom as on the drawing. The house, the fences, the lamps, the animals, the wolf, the car and the tests ask it. Before, each
of them had its own.

- *The grapes* are the way in, as drawn: under them, and through a gate at their right-hand end into the farm. There is no other.
- *The garage* (`garage.js`) is the storehouse. Plaster, brick at the corners, a pair of green doors standing open, and what she has
  is stacked in it.
- *The long house* (`longhouse.js`) has the toilet by the farm, then the pig, the cows and the hens, as drawn. The toilet's door is
  shut and the sty is empty until the next step.
- *What is not on the drawing:* the sheep have a fold with a hut in the far corner of the farm, the dog a kennel by the gate, and the cat
  the shade of the grapes.

**She finds her own way.** She used to be told how to get into each building, one rule to a building. There are now two gates, a
doorway and a corner between the cows and the beds, so `ways.js` looks for the way instead: over a grid of the plot, round
whatever is solid, a little off the walls where there is room for it, and pulled straight afterwards. The dog and the cat use it as well.

*What it measures to:*

| | |
|---|---|
| finding a way, between any two of 13 places in the yard | 3 ms |
| the longest walk to any job, from anywhere tried | 34 units, 8½ seconds |
| how near she stands to what she has come for | 0.66 |
| she cannot be seen for something in front of her, standing | 12 looks of 10,384, or one in 860 (it was one in 359) |

*What was found on the way:*

- **Hidden by posts.** It was one in 64 at first. She was in the sheep's hut, which was too low to see into, or behind the posts of the low
  partitions, which the camera had not been told of. The hut is higher now, and it has been.
- **The wolf went through a parked car.** It had a list of places to run to that somebody had written down for the old yard. It goes by the
  gates now, in and out, and waits for whatever it is after to be out of its door first.
- **Brushing the walls.** The shortest way round a corner is along it, and she went with her shoulder in the plaster.
- **A shade with no car.** Her car is the last thing to come, and the dark patch it stands on lay on the drive from the first picture. It was
  so before, where nobody was looking; the opening view looks straight at it now.
- **"Walk up to an empty bed"** is no use to somebody who cannot see one. A new game says where the beds are until she is among them.
- **A dog as tall as a person.** On a machine with no card, a dog or a cat on duty was set to a height of one instead of its own, which is
  less than half of that: it looked like something standing on its tail. It has been so for as long as they have been that model, and it
  took a photograph of something else to see it.
- **A test that had never tested anything.** That no grass grows on the storehouse's floor was asked of the wrong place, and there was
  none there either. It asks in the garage now, and in the long house, of the grass itself.

**The opening view** is up the drive from the gate now, house on the left, garage before one, the long house on the right; and so are the two
stills that stand in for it until it is there.

*What has not been done:* the yard is not yet full of trees and roses, the pig has not come, and the garage's doors do not shut. Those
are the next three steps.

## 89. The yard as it was drawn, step two: the pig, and the toilet

**The pig** is the sixth animal in `beasts/`, sculpted as the other five were (`tools/beasts/pig.py`): a long back with an arch
in it, a snout that ends flat, ears that stand up, legs too short for the rest, a curled tail. Four coats: pale with the skin showing
through, the same with black patches, nearly black, and ginger. On a machine with no card it is the kit's own pig.

- *All day* it roots about in the straw, goes to its trough by the gate, or lies down, which it does more than any of the others.
- *What it is for.* Another animal that turns a crop into slightly more money would have been the same thing a fourth time. A pig gives
  compost, and nobody buys that: a bucket goes into each bed as it is sown, and the bed is ready in three quarters of the time.
  The button says so before it is pressed (*Plant 🌾 Wheat with 🪣*), and so does the message when the bucket is filled.
- *What it does not touch.* The badge for one of each animal is still for a cow, a hen and a sheep, so nobody loses one they had half
  earned. A dog is not fed on pigs.

**The toilet** (`privy.js`). The door swings in, she goes in, it shuts, and the bolt is heard. The camera stays in the yard in front of the
door. She comes out when asked to, when somebody takes hold of the stick, or when there is a job to do. There is no meter for it and
nothing in the game makes her go. In there, for as long as the door is open: a boxed-in seat with its lid down, and paper on a nail.

*What it costs:* the animals' file is 571 KB with the pig in it and was 473. It is still sent for last, when everybody else is in. The simple
level fetches 127 KB more for its own.

## 90. The yard as it was drawn, step three: the garage

- *The doors* are two leaves of ribbed sheet on hinges, each half as wide as the doorway. By day, with somebody at home, they are folded
  back against the wall, as they are all down such a street. After dark they are shut, and open for whoever is three metres off on foot or
  nine at the wheel. A bolt is heard, then iron; and iron and a bolt when they shut. They do not shut on a car.
- *The doorway* is half a metre wider than it was, because a car went in with a hand's breadth on each side and a camera behind it.
- *Room for the car.* The stores are along the back and down the sides, as they were, and there is a beam across the floor in front of them.
  The wheels stop at that, so nothing is driven into the eggs, and it can always be backed away from.
- *To be seen in there.* Whoever is looking at a car being put away is above it and behind it, which is above a roof. The roof is off for
  that long, as it is for somebody looking down on her.
- *Shut in front of a camera.* The camera had not been told about the doors, and at night it came round behind her through them: standing
  four or five steps out in front of the garage in the dark, she was hidden in 7 looks of 112. It is told now, and it is 2.
  By day nothing has changed: 29 looks of 2,672 on her way past, as before there was anything to open.
- *Put away.* Nose first or tail first, it is there in the morning the way it was left, and it is said once: *The car is in the garage.*
  Out on the drive it is on the drive in the morning, as before.

It costs two more things to draw, which are the two leaves, and nothing to fetch.

## 91. The yard as it was drawn, step four: trees and roses

"Yard is full of trees and roses flowers." It has eighteen trees and thirty-two roses, and `plot.js` has where each of them stands.

- *Trees.* Nine that fruit (a pomegranate, a peach and a fig are new), seven hazels, the great oak and the palm.
- *Roses.* Bushes behind the street wall, high enough to be seen over it; down the side of the drive; under the windows; by the hen run;
  and four in a round bed. Two on stems by the path to the door. Three that climb: the side of the house, the post by the grapes, and the end
  of the long house. Red, pink, white and yellow, and no two of a colour next to each other.
- *When they are out.* They are not blossom, which is a week in spring. Of what the camera sees over one red bush: in spring 84 points of
  flower, in summer 137, in autumn 140, in winter none, and by then no leaves either, only wood with snow on it.
- *How they are made.* As the other plants are (`trees.js`): a photograph's worth of leaf and flower on cards, on a frame of stems, of which
  there are four of each kind. The four colours are four drawings of the same shoot (`sprigs.js`). On the simple level a rose is a heap of leaves
  with cut stones for flowers.
- *They are in the way,* as a bush is: she walks round one, and so do the dog and the car. None is nearer the drive than 1.6 metres, or in
  front of a gate, a window or a door; a test asks that of each of them.

*Against the photograph:* the yard was drawn again in spring from where the photograph of the gate was taken, and the two put side by side.
The gate, its pillars, the wall, the steps, the lacework under the red roof and the bush at the corner are where they are in it.

*What it costs:* on the simple level 4,800 triangles more in the opening view (it was 11,000 before what the next paragraphs tell), and not one
thing more to draw. With a card, some 30,000 more from half way up the drive.

**What the other tests had to say about it.** The new tests all passed. Seven old ones, about other things, did not.

- *A bush in the way of the wolf.* What runs from it came out of the long house and down the drive, and the red bush by the drive now stood in
  the middle of that: a cow, a pig and a hen each went through it with the wolf behind them. They go over the lawn now, between the apple tree
  and the roses, with half a metre to spare on either side.
- *Too much to draw.* From down the road the lot took the picture to 100,654 triangles on the simple level, where the most that is allowed is
  100,000. The limit was left where it is. Two thirds of a rose was its flowers, eight triangles to each of them, and four of the eight lay in
  the leaves with their backs to everybody: those are gone, and there are fewer flowers, each a little bigger. The same for the fruit, and half
  of the twigs that nobody sees until winter. Six times over, with whoever happened to be going by, the dearest look is now 97,374.
- *Two places to stand* that a test had chosen have a rose on them now. The test stands a step to the side.
- *What comes into reach is said aloud:* the test held a key down and waited for the next bed to be announced. Since she wakes up at the near end
  of the beds (section 88) that key took her past one bed and away from all of them, within a second, and one long frame in that second was
  enough for there to be nothing to say. It passed forty times out of forty by itself and failed twice running among the others. She starts from
  the corner of the beds in it now, and walks through them.

Of the changes made on purpose to see whether a test would notice, one was not noticed: as many roses in spring as in summer. The test asked for
more in summer, and the light alone gives a tenth more of that red in June. It asks for a third more now.

## 92. The bus station

*Where.* It is marked on a second picture of the map, a little smaller than the first and turned by 32 degrees. Laid over each other by the
crossings that are in both, the pin comes down at (-114, -122): off the left-hand edge of the town there was, on the far side of the corner
where P. Kakabadze Street is crossed. So the town has one more corner to it, 45 units wide: that street and its name, which the second map
prints; the street that crosses it; and the junction of the main road and the highway, which were two ends that went out into the fields.
Two small lanes on that side of the second map are left out.

*Nobody has moved.* Plots, trees and tea are set down by dice, each from where the last one left them, and one more street would have dealt
the whole town again. So it is laid out by the streets as they were (`streets.before`), then whatever is in the way of the new ones is left
out, and then the new corner is laid with dice of its own. One house of 117 was in the way. A test holds a sum over all the others.

*What is there* is made up from the shape of the ground and from what a station of this kind has, with the little picture beside the map for
its character: asphalt that has been mended and mended again, a platform with a yellow line and a tin roof, four kiosks in four colours, a
ticket office, dark conifers in the corner, a block of flats over the road. No sign in it is copied from one. The clock is right, and the
board under it has the next five to leave, worked out from a timetable (`station.js`), painted again every five minutes while she is near.

*The minibuses.* The way through the yard is a road that only they turn in at. Every other one goes that way: off the highway, down the
street, along the platform for a quarter of a minute, back out, and on to the bazaar. Ten of ten were followed from one end to the other;
none went into a junction out of its turn. When she waves for one at the platform it comes to the platform.

*What the other tests had to say about it.* Five of them failed when the whole lot was run, and two of those had found something.

- One minute in many a car stood at a junction with another junction in its pocket, which is how the town once came to a stop. It was not the
  station's doing. A junction was given back by whoever was clear of it *and had it ahead of them no more*, and one that goes round and round
  the three lanes at the corner of the park has all three ahead of it again before it is out of the first. It is given back now by whoever has
  been over it since they asked for it. 320 minutes of traffic had five such waits before and none after; the test that found it had only been
  lucky, so there is another now, which sends a car round that corner twice.
- A lamp had been stood three quarters of a metre in front of a bench outside the new flats. Lamps keep clear of doors and gates; now of knees too.
- The other three had counted houses: the fortieth is not the same one any more, the public buildings are ten and not eight, and of the eight
  gates where the camera is looked at only one happens to have a house behind it. (Of all of them it is 48 in 123, and it was 43 in 117.)

*And standing still.* A test that is all dice was then thrown forty times instead of once, and the town stood still in one throw of ten, station
or no station: it had always done so, and one go at it seldom showed. There were three causes, and each was caught by stopping the town the
moment somebody had waited a minute and a half and asking everybody what for.

- Two cars cannot pass in the narrow lanes. They were to pull over, on to the grass; but there are poles and fences there, and at 16 of the 36
  places where one can meet another at the mouth of a lane they stood nose to nose for good. The lanes are one way now, all but the one that is
  the only way out of the far end of St. Nino Street, and there whoever comes out is let out first. She may still go as she likes.
- A dog got out of the way of a car that was moving, and not of one that had stopped for it. If its own way went on underneath, it pushed, sat
  down, and pushed again. It gets up and lets it by now, and leaves her for a while if it was at her heels.
- And at the corner of one it walked into the side and was put out again, and in, which counted as walking.

Since then, 25 hours of traffic from 220 beginnings without one wait of a minute and a half.

*What it costs:* 74 draws and 24,000 triangles on the simple level, where the bazaar has 85 and 44,000; with a card 81 and 206,000, where
the bazaar has 120 and 281,000.

## 93. The story

*Where it begins.* Whoever has just been chosen is standing on the platform with a bag on their back, beside the minibus that brought them,
looking along it to the church and the mountains, which is the way into the town. A moment later there is a letter: yellow ruled paper, blue
ink, and the drawing of the place that the farm was built from, redrawn in the page as lines and words, with the way in to the beds in red.
That was a mistake twice over in the first version: it went in by the garage, where there is no way in.

*Finding it.* After that a slip stays on the screen with where, how far and who has the key, and the map has a red mark. The distance is as
the crow flies, 310 metres, and by the streets it is 350. There is no arrow on the ground: anybody can be asked, and they answer with the way
from where they are, worked out along the streets that have names (`wayTo` and `directions` in `arrival.js`), by the first thing anybody would
know that it goes past. It was asked from twenty-two places and read through. Two of the answers were wrong in the wording and none in the
turning. Until the gate is open nobody asks for anything themselves: somebody with a suitcase is not sent for eggs.

*The gate* is shut, and is a wall like any other until the neighbour gives the key. There is a neighbour called Tsiala, and only the one: a
stranger at the bus station had the same name in the first pictures, which made nonsense of the letter. The way there was walked with the
stick held down along the right-hand side: a minute and a half, nothing in the way but two parked cars. The minibus goes there as well, and
the letter has a button on it that goes straight there.

*The first day* is what the garden is for, a thing at a time: in under the grapes, sow a bed, pick what is ripe, out of the garage and to the
bazaar with it, straw in the long house, and the first hen. It is not a script. Each of them is a question about how things stand, asked three
times in a second, so what has been done already is passed over and nothing has to be done where the slip is looking. Two things are given so
that nobody has to wait: a bed that the neighbour kept going, which is ripe, and on the back of the letter, after the first sale, what the
long house costs.

*Who is not made to.* A game from before is asked once, on a card, and has it later on the Market tab. It keeps its coins, stores, animals and
beds, and whatever errand it was in the middle of waits until the gate is open again. For somebody who does it a second time it ends at the
beds. If the town cannot be drawn there is the letter still, and the day's work, without the walk. The first version knew an old game by its
farmer, and the oldest saves there are were written before there was one to choose: such a farm was put down at the bus station with a suitcase,
its wheat standing ripe behind a gate it had no key to. The whole suite found that, on a test much older than the story. Now a farm is old if
anything at all has been done on it.

*Beside it on a telephone.* The slip lay over the button that fills the screen, as the errand's had done since it was made, and with the
whole screen filled it lay under the coins and the clock at 360 across. Now it is under the map upright and beside it on its side, on every
size that was tried, and the letter on its side has the drawing next to the words.

## 94. The front door, every telephone, and what it costs

*What the door shows.* The game begins at the bus station, so that is what whoever has never been here sees while they choose: over the yard to
the platform, the kiosks in their colours, the church and the mountains. Until it can be drawn there is a picture of it, one upright and one
wide, taken in the game from where the camera will be. When they have chosen, the camera goes in behind them where they stand; nobody on the
benches changes places meanwhile, which they did at first. A farm from before there was anybody to choose still has its own garden there, with
its own words.

*Every size.* The slip, and the letter on both sides, were measured on fourteen screens, in the page and over the whole of the screen, in the
letters this machine has and in wide ones that some telephones have. That is fifty-six times, and three things were wrong, all of them on a
telephone held sideways:

- with wide letters the slip lay over the clock and the menu, 568 and 667 across. It is under them now;
- in the page the slip lay over the button that fills the screen, on everything narrower than 700. The button is under the map there, which
  is a size smaller;
- on the low ones, 360 high and less, the longest name of a street did the same, and always had. No test had asked about that button.

*What it costs to begin.* No time that can be told from chance. Where this is built there is no graphics card, and there the first picture of a new
farm is up after 8.4 and 8.0 seconds, where it was 8.2 and 8.6; and that of one from before after 8.7 and 8.5, where it was 8.6 and 8.3. Before
the first picture 900 KB are sent for, 29 KB more than before the story and all that was built for it. The first picture is a cheaper one: 87 draws and 185,000 triangles with a card, where the garden took 180 and 357,000.

*The walk,* once more from the start, on a telephone of 390 by 780 with the picture at medium: from the platform to the gate is 360 units and
ninety seconds with the stick held down, three times round something that was in the way, and never held up for as long as a second. Then the
key, the ripe bed, the crate to the bazaar, and the back of the letter. Nothing on the screen lay over anything else in any of it.

Of the 700 tests 699 passed the first time. The other one had found something old: a hurricane within four seconds of the last was cleared away
by the last one's timer. No calendar does that, and now the timer does not either.

## 95. In the hand, step one: the thumbs

The plan for all of this is [MOBILE_PLAN.md](MOBILE_PLAN.md). This is how she is moved.

*The ring* (`thumbs.js`). Any finger that comes down in the lower left of the picture is a thumb for the stick, and the ring comes to it. It
stays where it came up until the thumb is 150 px off, and then goes after it. As far as its edge, 44 px, is from standing to a walk; from
60 px on she runs, half as fast again, and the ring turns yellow. A mark comes up 112 px above it: on to that and let go, and she keeps on by
herself, along the street if there is one and round its corners, or the way that is looked if somebody looks aside. A finger anywhere else is
for looking round, and two that come down within 150 ms of each other are for looking closer, wherever they are. With crates in her arms she
does not run. A mouse still has the ring where it always was.

*A touch* is a finger that was there for less than 260 ms and went less than 9 px. On the ground, she goes there. On a bed, an animal, somebody,
a bench, a stall, the car, the garage, the toilet or a shop's door, she goes and does it. Beds and animals are done in the order they are
touched. What costs something is never done by a touch: at a stall, or a bed that has not been opened, she goes there and the button has it.
On herself, she stops. A finger is taken to be 22 px wide, and what is under it comes before what is near it. With beds, whatever stands in
them counts as high as it is, because a finger on the wheat was a finger on the bed two rows behind it.

*The way there* (`going.js`). Up to 26 m it is looked for on the spot, over what is in the way there now. Further than that it is by the same
web of pavements that everybody in the town walks by, on and off it where that can be done. A cow or a lorry that was not there is gone
round; if she gets nowhere five times over, she stops. It takes 4 ms to find the way from number 7 to the bazaar. Touching the open map goes to
that place, and so does the slip that says what there is to do; the letter is behind the envelope on it.

What was wrong, that this found:

- **The garden with the fountain was shut.** The gaps in its hedge were measured from the outline and the hedge is set in from that, so every
  one of them was closed. Nobody could get in, and 63 joins of the web were cut by it. It is open where the paths come in now, and there are
  4. Of the 648 gates, seats, stalls and places to stand in the town all but two can be walked to, and those are for standing and talking at.
- *She went for the wide gate*, which opens for the car and for nobody on foot. It is in the way now, unless it is open.
- *Two fingers at once were one thumb.* The first was handed back to the camera and taken for the stick again on the way.
- *In Farm City nothing was near enough to touch.* What she may walk on there is told from where she stands, a step at a time; for a way it is
  told from all of it that joins on.

| Ways picked by chance | arrived |
|---|---|
| across Khoni, everybody about | 83 of 84 (a dog lay down in the last) |
| about the yard | 120 of 120 |
| in the country | 40 of 40 |
| keeping on from anywhere, for 25 s | 30 of 30 went on; half of them for over 85 m |

*What a telephone does not do:* a tap to be felt is sent when a mark is reached. Safari on an iPhone has no such thing, and there it is only seen.

All 711 tests passed, the first time each. Of twelve faults put in on purpose to see whether the new ones notice, they noticed eight: four of
them asked too little, and do not any more.

## 96. In the hand, step two: what lies over the picture

A telephone gives all of itself to the farm now, whatever it can draw, and what lies over that has a layout for two thumbs (`hand.css`,
`body.hand`). It is there where the picture fills the screen and what points at it is a finger. A mouse has the one it always had.

*One large button* in the right-hand corner, with a drawing on it of what it is about, and the words beside it. There are 30 drawings and one
for each of the eight crops (`icons.js`): lines, 24 by 24, the same on every telephone, where an emoji is whatever its maker thought of. To sow,
it is the crop that is drawn. If all there is to it is something to be told, that a shop is shut or that she is too far off, it is small and
dark and nothing to press.

*About it*, for the same thumb: the menu, and by the beds the seed that is in her hand with what it costs. Touched, that opens the eight, three
across, with the furthest place left empty. Behind the menu is everything else, the map and the letter and the sound with it, so the envelope,
the question mark and the button to leave the full screen are gone from the picture.

*Only to be read*, and so at the top and small: coins and clock in one pill, the map round, the slip under it. By what it speaks of the slip
is no more than paper, and a finger goes through it to the ground.

*It answers.* What is pressed goes in and is lit round the finger, there is a small sound, and a tap to be felt, 14 ms for the large button and 8 for
the rest. Whoever has asked for less movement has none of it. An iPhone has no such tap to give.

| | before | now |
|---|---|---|
| Covered, 390 × 780 | 15.6 % | 7.5 % |
| 360 × 640 | 20.6 % | 9.3 % |
| 844 × 390 | 14.7 % | 6.7 % |
| The menu, from the nearer thumb | 499–774 px | 127–145 px |
| A seed | 181–659 px | 163–180 px, and the furthest of the eight 227 |
| The smallest letters | 9.9 px | 12.2 px |
| Controls, at most | 14 | 5 |

The letters are not the same on every telephone, and with wide ones it is up to 0.7 more. In CI they are wide, and there 360 × 640 was over the ten that
were promised, by a quarter; so the ring at rest, the map and the pill are each a little smaller than they first went out, and the test holds both kinds of
letters to it.

On the two smallest there are, 320 × 568 and 568 × 320, it is 11 to 13 %: a button cannot be less than 44 px on them either.

*What it found:* Escape did two things at once. With the map up it put that away and left the full screen with it. It is one thing at a time
now, the topmost.

*And one from step one.* A touch was timed by when the page got round to it. On a telephone that is busy for a third of a second a quick touch took too long, and
nothing came of it. Now it goes by the time that is written on it, which is when the finger was there.

Of 717 tests three failed at first: `icons.js` was not in the list of what is sent for early, and two asked for the letter where it no longer is. Of twelve faults put in on purpose the tests noticed
ten: the price on the seed in hand, and the menu going away when one touches beside it, were looked at by none. Now they are.

## 97. In the hand, step three: sheets, not pages

Where the picture is all there is on the screen, the market and the rest were pages of their own: the farm went, and there was a cartoon sun
over them. They come up over it now (`sheets.css`, `body.sheet`, laid out by `layTab` in `script.js`), with 26 % of the picture left above
them upright, and on its side, or on a wide screen, from the right with at least 44 % left. The farm goes on behind. What one has is still at
the top, where one can see it go. The six names are along the bottom, so any other is one touch from there.

*She is in what is left.* The lens is moved over by half of what is covered (`moveOver` in `scene.js`), and a little back where that is low
and wide. It goes by where the sheet really is, so it follows the finger that pulls it. Everything that works a place out from how far off a dot
is, which is the corners' shade, the light in the air and what is seen in a wet street, has to be told of it: `aside`, in `picture.js`.

*Put away* by a stroke the way it came, from its top, or from anywhere on it when there is nothing above to be scrolled to; by its cross; by
touching the farm, which does only that; and by the telephone's own way back, which does the same for the menu, the map, the letter and the
seeds, one at a time from the top. Only when there is nothing up does it leave the farm. If the browser takes its own bars back, that is all it does.

*Trade and settings are two.* The difficulty, the clock, the picture, the sound and the saves were under the prices, some 2,600 px down. They have a
name of their own in the menu, and a button at the end of the market. In the page they are where they were.

- **Two solid things over the farm took it off the screen.** With the sheet and its row of names both fixed and quite opaque, Chrome does not
  draw the picture for as far down from the top of the screen as they are high. It is not the picture's doing, and taking away how they
  move did nothing. They are 98.5 % solid instead, and it is there. Whether a telephone has the same fault cannot be told from here; it would not show now.
- *With any other tab open, the arrow keys still drove her,* behind the page, and could not be used to read it. They are the page's now, and the
  space bar no longer does what the button on the farm would.

Eight faults were put in on purpose. The tests noticed seven, and since then that the farm goes on behind too.

## 98. In the hand, step four: the work

The button does the one she stands at, as it always did. **Held down until its ring is full, half a second, it does all there are of it** (`roundOf` in
`script.js`, `goRound` in `scene.js`): the picking, and what has rotted cleared with it; the sowing; the feeding; what the animals have given. How
many that is is on the button from the start, and while the ring fills the words say what it would be: "Sow all 16 · 560💰". Let go of before
that, it is for the one, and with the finger slid off it, for none. She then goes from each to the nearest that is left, by herself.

What there is of it is asked again after every one, so what ripens meanwhile is in it, and it ends where the money or the feed does. "Sow 5 of 9 · 175💰"
is said beforehand, and that four beds are still empty is said after. It never opens a bed that has to be paid for. While it is going the button is to
stop it; so does a thumb on the stick, or a touch on anything else. Nothing is told of every bed, and at the end there is one line with all of it.

The space bar does it too: the one as it goes down, as it always has, and held on to the rest. Whoever presses twice in a row for the same thing, with
more of it to do, is told once that there is this.

| Sixteen beds | before | now |
|---|---|---|
| Presses, to pick and sow them | 32 | 2 |
| Walks from one to the next, by hand | 15 | 0 |
| To pick them all | | 13 s |
| To sow them all | | 14 s |

*When the finger came up is what counts, and not when it was heard of.* The ring was full on a slow machine though the finger had been there for a
tenth of a second: the picture was being drawn, and the news of it waited. What was begun by that is put back, and the one is done.

*A mouse clicked on nothing.* The words on the button change as it goes down, and a browser counts it as a click only if what was under the mouse is still
there when it comes up. So with a mouse on the words, and not beside them, "Harvest" did nothing. It was found by a test from long before, of the
kitchen garden. What is on the button is not what is pressed any more; the button is.

Eleven faults were put in on purpose. One of them makes no difference to anybody. The tests noticed seven of the ten, and the rest after some were added: that what is
rotten goes with the picking, that nothing is told of every bed, and that it is the nearest she goes to.

## 99. In the hand, step five: the wheel

One thumb did all of it: the stick that walks her was the wheel and the pedals too, and it had to be held over at just the right angle from number 7 to
the bazaar. **Now the left thumb steers and the right one goes and stops.** The wheel comes up where the thumb lands and turns with it. Go and Stop are where
the large button is on foot, so near to each other that a thumb rolls from one to the other without coming up; pushed on up off Go it stays down.
Stood still, Stop is for going back, and says so.

**And the car runs true by itself** (`wheel.js`). Left alone it keeps to its own side of the road it is on, whichever way that bends, slows for what it could
not get round at that speed, goes round what stands in the way if there is room to, lifts its foot before a wall, and stops at the end of a road. A turn of
the wheel *there or a little before* is that corner: it slows, waits until it is time, and goes round in one arc on to its own side. One turn is one corner,
however long it is held. Turned a little it only goes a little over; turned right over where there is no corner it is off the road, as one wants to be now
and then. Backwards it keeps to the way it came by. The gate of number 7 is a corner too: one turn, and the car goes in along the tracks that are worn there
and into the garage as far as it goes. The stick of the page and the keys are what they were; the help is only for two thumbs.

`wheel.js` knows neither the picture nor the town. It has the middles of the roads and is arithmetic, so that it can be tried out by the thousand in seconds,
which is how the numbers in it were found.

| | one stick | two thumbs |
|---|---|---|
| Number 7 to the bazaar or back, in traffic, by a hand that is out by as much as a hand is | 18 trips | 25 trips |
| arrived | 17 | 25 |
| with a wheel off the road at any time | 17 | 1 |
| how long, in the middle of them | 45 s | 30 s |
| of that with a thumb at the wheel | 80 % | 27 % |

Every corner in Khoni from every way in, asked for up to nine metres too soon or as she was in it, is 879; 850 of them are gone round into the right road with no wheel
over the edge. The rest were nearly all asked for with the corner already behind. And along every street both ways, 164 of them, with the wheel left alone,
turned a little with every bend, and turned well over for it: never off it.

What it took to find that out:

- *A bend is not a corner.* A thumb goes with a bend, as anybody's does. That was added to what the car did by itself, and in the lanes, which have
  three metres and twenty, it went over the inside. The same wish is not counted twice now.
- *Eased past what it only just touches.* There is no feeling a gatepost through glass, so the car gives way to the side by a hand's breadth. It did it for
  other cars as well, and slid round one at two metres a second, off the road. Now that is only for what stands still, and no quicker to the side than on.
- *Stood at the end of a road with Go held down* it did nothing and said nothing. It says that the road ends there; the wheel is which way, and Go once more
  is on over the edge. Half round a corner already, the least turn of the wheel is enough.
- *In the country* the first thing it touched would have stopped the game: it asked after the traffic of a town that was not there.

Nineteen faults were put in on purpose. The tests noticed twelve, and all of them after being made stricter.

*Twenty pictures a second, and not thirty.* This was so from the beginning, and nothing said so. A picture was drawn if it was 33.33 ms since the last; but two turns of a
screen that goes sixty times a second are 33.33 ms or 33.31, and then it was the third turn, after 50. The machines this is made on never get as far as two turns, so it never
showed. With a screen's time made up for it the game drew 20 a second at sixty turns, 24 at a hundred and twenty, and now and then it was long enough late to be taken for a machine that cannot keep up:
the picture was made smaller, to 74 % after nine seconds, and at the end of that road a telephone is given the next plainer level for a week. It is
thirty now, at sixty turns, ninety and a hundred and twenty (`isDue` in `pace.js`), and what was remembered of anybody's telephone is not believed any more.

*Two in CI that had nothing to do with it.* The same tests take from 0.7 to 2.8 times as long there as here, whichever machine they get, and those that came near to
sixty seconds here and there went over. In CI a test has twice the time now.

## 100. In the hand, step six: the picture

The picture was made for a screen on a desk and shown on one a sixth of that. She was a tenth of its height. So this step is about what is in it.

**Nearer to her.** On whatever is held in a hand the lens is behind her shoulder from the first moment, at every level and not only the richer ones.

| | was | is |
|---|---|---|
| held upright, as it opens, *medium* | 9 % of the picture's height | 22 % |
| the same, *simple* | 13 % | 22 % |
| in the street, *simple* | 13 % | 29 % |
| on its side | 13 % | 30 %, and 38 % in the street |

**What is that close has to be kept clear.** Four paces behind her is where people walk and where vans stop.
- *Whoever is between her and the lens steps aside*, in the picture and not in the street, all of one at once in a quarter of a second. Whoever is within a pace of her does not, nor whoever she is
  talking to, nor anybody she can be seen over.
- *A van that has stopped behind her* is one more thing the lens comes in front of, as it does with a wall. What can be seen over, a car, is left alone, or it would move for every one that went by.

**Which thing it is** (`marks.js`). The button says *Harvest*, and three beds are in reach. Four corners lie on the edge of the one it is about; over an animal, a door, a bench, somebody, there is a
small arrow. While she goes round by herself it is on the next of them. And one is where she is wanted, with how far that is; out of the picture it goes round the edge, on the side
she would have to turn to, and keeps off what the thumbs are for. They are in the page and not in the picture, so they are sharp at any size and cost nothing to draw. The corners are a square of the
page's laid on the ground by the same sums the picture is made with.

**No more than there are dots for.** A bough that is two dots thick had six sides, and nobody can count them. Now it has six from nine dots on, four from three, and else three, and is that
much thicker that it covers the same. What is thinner than 0.6 of a dot is not drawn. There are two shadows, a fine one near her and a wide one of all the rest, and both were made with every
leaf; the wide one has half of them now. How large the picture is decides it, so a sharper screen gets more. At *medium*, 390 × 780, looked at from the same 189 places along every street:

| triangles in a picture | was | is |
|---|---|---|
| the middle one | | 10 % less |
| the ten worst, on average | 407,000 | 338,000 |

Side by side nobody who was asked, which was only me, could say which was which. The very worst came down from 526,000 to 369,000, but who and what was driving past is some of that.

**How smoothly it moves** is under Settings, below how rich the picture is. *Easy on the battery* is twenty pictures a second with little more than half the dots, and ten when nobody has touched it for
twenty seconds; *Even* is thirty, as it was meant to be; *Smooth* is sixty, for a telephone that can. It goes by at once and is remembered. With the battery at a fifth and nothing charging it, it is said once that there is such a thing.
**What it saves has not been measured.** There is no battery here. What is known is that there is a third less of the pictures, with little more than half of the dots in each. And Safari tells no page about the battery, so on an iPhone nothing is said.

What it took to find that out:

- *Dotted people.* Who stood in between was first made to go dot by dot, by how much of them was in the way: half of somebody's arm, a boot, a face at the edge of the picture like an old newspaper. Each of them is there or not there, now.
- *Beside a van.* It counts as in the way from 30 cm off. She was walking along one closer than that, so it was in the way from the first step, and the picture was of its roof from 75 cm.
- *Two tests that could not fail.* One asked how high the lens was of something that did not say, and nothing is less than nothing. The other was over before the finer figures had come, and looked at the plain ones twice.

**Three things found by playing the first day with one thumb,** which is what step seven is for, and mended here since they were out already:

- *She could not leave her own yard by being told where to go.* A way across the town is made of streets, and from most of the yard the nearest was more than nine metres off, which is as far as it was looked for. So the slip was touched, the bazaar was 170 m away, and she stood there. It was tested from in front of the house, where it is near enough. Now, whoever is in the yard goes by the gate, both ways; from 130 places in it there is a way from all but three, which are the hand's breadth between the long house and its fence.
- *Stuck, with the next corner far off, the page stood still.* She looks for a way round what stops her; if that was in a long street the search was as far as the street, over half the town, again and again. Now it is fourteen metres.
- *Pale words on paper.* What is said about the animals stands on grass in the page, and is nearly white for it. On a sheet that is cream on cream. The test there was of how large letters are. There is one now that reads every word on all six against what it stands on.

Eighteen faults were put in on purpose; three were not noticed until those tests were made stricter.

## 101. In the hand, step seven: the front door, and the whole walk

The other six steps were each tried by going to the place where the new thing was and using it. This one begins where somebody begins, and is played through. That found more than it was meant to.

**Three lessons, each where the thumb goes.** What there was to learn was written along the bottom: *walk with the ring, drag to look round*. Now there is a dot like a fingertip that does it, on the ring, then at the right where one looks round, then on the slip, with the few words by it. Each is over when it has been done; those that nobody has to do are over by themselves after nine seconds, or twelve. Then the seeds and the button, in the same way. With a mouse it is said as it was.

**The slip takes her all the way.** It said *Pick what's ripe* and took her to the gate. It is for the bed now, or the garage, or a stall; and where what there is to do is on a sheet, it opens that. *Here* is said within two metres and not twelve, since at twelve there was no button yet and nothing to be done.

| Said | It took her | It takes her |
|---|---|---|
| Sow a bed, Pick what's ripe | nowhere: "Here", from the gate on | to the nearest empty one, or ripe one |
| Fetch it from the garage | the same | to where the button is |
| Sell it at the bazaar | to the minibus stop there | to a stall with somebody at it, and nobody before it |
| Make up the long house, Get a hen | nowhere | the sheet it is on |

**Home to bed.** From eight in the evening there is a button to sleep, and away from home it said that she sleeps at home. It is *Home to bed* there now: she walks, and when she is at her own front steps it is morning. From nowhere that was tried in the town was that more than 53 seconds.

**On the home screen** it opens held either way, with nothing of the browser round it: on an iPhone there is no other way to that, for Safari has no full screen to give. How to get it there is under Settings, as one button where the telephone lets a page ask and in words where it does not, and it is mentioned once, to somebody who has come back. An iPhone keeps what a page has put by apart from what is on the home screen, so the farm is not there when it is opened from there. It says so, and how to carry it over.

**Six telephones.** `tests/firstday.spec.js` plays the whole of the first day on each: 320 × 568, 360 × 640, 390 × 844 with a notch, 412 × 915, 844 × 390 with the notch at the side, and 667 × 375. It touches what says what to do and nothing else, 22 times from the first question to the second morning. Fourteen times on the way everything over the picture is measured: out of reach, too small, over something else, under the notch.

What that found, all of it there for anybody to walk into:

- *She could not leave the yard*, and *the page could stand still*: both mended with step six (§100).
- *At the garage there was no button.* She was sent to a place half a metre too far off for it.
- *On the smallest one the letter could not be put away*: its button was 19 px under the edge of the glass, and there was nothing to say so.
- *The words on the large button lay over the ring* if somebody at the bus station had a long name.
- *Tsiala's name was behind the clock.* What is said went up to the edge of the picture, and that is where the coins are. It also went on being said, in the middle of the glass, to somebody who had long since walked off: from eight metres away it is over, unless whoever is speaking can still be seen.
- *What has just happened was told over the slip*, with the telephone on its side. It is under it now.
- *Behind the picture a sky was being painted.* The page has a sky of its own, that goes by degrees, and a sun. With the farm on the whole screen nobody can see it, and it was painted for nearly every picture all the same: 196 pieces in eight seconds, and 24 without. It is the right colour at once there now.
- *A stall with somebody buying at it* is where she was sent, and stopped three metres short of. Now it is one with nobody before it, and she looks again when she gets there.

Then the same day failed once in twenty times, on her way to bed, and that was two more. They were found by having her walk about the centre some two thousand times, from anywhere to anywhere, with everybody about; twelve times she did not get there.

- *A cow in an alley.* They go about loose here, and one between the hedge and the wall behind the bazaar is as wide as the alley, for somebody who keeps clear of it. She stood before it for four seconds and that was as far as she got, and home to bed with it. Now whoever goes on walking into one gets by. With a cow put in her way on purpose it was 107 of 4,877 that stopped, and in 8,004 it is none.
- *Along the western edge of the town one could be thrown to the other end of it.* The town is two rectangles, and whoever was pushed a hand's breadth out of the one, by a hedge will do, was put back into the other: 13 m off mostly, and as much as 232. It is the nearest place that is in the town now. That has been so since there was a bus station.

Of 4,667 such walks all but seven get there, and those seven to within a metre, since a car was standing where they were to go.

And of the test's own making: it ran her clock on and nobody else's, so that everyone in the street stood still for six seconds at a time, and she could not get past them.

**What it came to** is in [MOBILE_PLAN.md](MOBILE_PLAN.md), next to what it was. No real telephone has been held for any of it.

## 102. Into the house

The house at Number 7 had been a front since the day it was put up. [HOUSE_PLAN.md](HOUSE_PLAN.md) has the plan that was drawn for the inside of it: a half cellar no more than 50 cm in the ground, a floor over it, and three rooms and two halls on each, with a door to the street and one to the grapes.

**One plan, and everything asks it.** `HOUSE` in `plot.js` has the walls, the doorways, the four doors outside and both stairs. The house outside (`nino7.js`), the rooms (`indoors.js`), the furniture (`furnish.js`), where she can walk and what the tests expect all come from there. A door outside is where the door inside is because it is the same number.

**It had a low floor already,** as the house in the photograph has, with a plank door in it and slits, and a stair up to the front door. So the cellar was half there. For somebody to stand up in it, with half a metre of it in the ground, the floor over it went up by a hand, to 1.95 m. The stair in front goes with that, and there is a second one along the wall behind. To everybody else a stair is something in the way. For her it is ground that rises (`stairAt`), with a rail down each side that is in the way.

**Each floor is a doll's house.** The walls towards the camera are cut off at the knee and those behind stand. The camera is on the street's side, about 53 degrees up, and on a narrow screen it goes along with her, since there is no room for all of it. By day light comes in, by night there are lamps, and in the cellar there is a lamp at noon as well.

**The stick means the same on both sides of a door.** The camera is somewhere else once she is in, so *up* would have been another way from one step to the next, and she would have gone out again at once. As long as the thumb stays where it was, so does what it means.

**What went wrong on the way:**

- *My own furniture shut three doors.* She was told to go from one room to another and stopped after a step or two. It looked like a fault in how she finds her way. A map of where she can stand, printed as letters, showed what it was: the foot of the bed closed the front room, the worktop reached into the kitchen door, the shelves did the same downstairs, and between the press and the table there were 70 cm. The bed has its head to the other wall now. The test goes from every room to every other, forty ways, and minds that it is by the doors.
- *Her way was looked for with too wide a net.* In the yard it has a knot every 20 cm. A doorway leaves her 30 cm to be in, and at a slant there may be no knot in that. Indoors there is one every 10.
- *A door was hidden by the wall it is in.* What can be touched has to be in sight, and that is asked with some room to spare. The wall used up the room. For a door it is asked now whether one looks at the side it opens to.
- *The front door caught what was meant for the floor.* Seen from above, a door as high as a door lies over the hall behind it, though the wall it is in has been cut off. There it is as high as what is left.
- *It was too tight behind the house.* Between the new stair and the posts of the grapes there were 70 cm, on the way to the beds. The grapes begin 25 cm further back now, and it is a good metre.
- *From some places in the yard she could not be sent out of it.* Told to go into town, she stopped behind the house: the net a way is looked for with lies along the town's axes, the plot does not, and between the new stair and the garage there was no knot. It was ten places out of 434, and from two more it had been so before there was a stair. The yard has had a net of its own for the work in it, which lies as the plot does. She uses that at home now, for wherever she is sent.
- *The wolf and the sheep ran through the stair.* Their way out was put down by hand, round a house with nothing behind it. It goes between the stair and the garage now.

**Her own bed.** *Home to bed* ends in it: up the stair, through the hall, and she lies down, with her head on the pillow, before it goes dark. In the morning she is beside it.

**What it does not do.** Nobody else comes in. The drawers do not open. There is no stair inside, as there was none on the drawing. While she is indoors the town outside stands still, as it does while she is in a shop. *Sleep*, pressed in the yard, is still done where she stands.

Seventeen faults were put in on purpose, and the tests noticed all of them.

## 103. How she walks

The one who plays said that the farmer walks *a bit strange*, and to make it smooth. So she was filmed from the side, thirty pictures to a second, and where her feet were on the ground was measured in each.

| | before | now |
|---|---|---|
| getting to her pace | in one picture, 126 m/s² | in a third of a second, 13 m/s² |
| the first picture of a walk | the foot she stands on slides 21 cm | it stays |
| letting go of the stick | stops dead, her legs go on for half a second | a step to come to a stand in, and the other foot after it |
| turning by 90 degrees | slides sideways, up to 71 degrees off the way she faces | goes where she faces |
| steps at her usual pace | 3.4 a second, short ones | 2.9 a second, long ones |

**Four things were wrong, and none of them in the legs.** The figure was as good as anybody's in town; what it was told was not.

*Speed* (`legs.js`, `buildLegs`). She gathers it and loses it, quickly enough that nobody waits for her: 0.35 s to be at it, 0.25 s and half a metre to be rid of it. It is reckoned in sixtieths of a second whatever the machine manages, so at 12 pictures a second she takes the same way as at 60.

*Direction.* The body used to go the new way at once and the figure came round after it. Now she goes where she faces, and turns like a door on a good closer: it starts gently and does not bang. For a bend she keeps her pace; to go back the way she came she nearly stops.

*Corners.* Sent somewhere, she sees one coming, slows for it and has begun to turn before she is there. She stops on the spot, and faces the bed she stoops to and not the way she happened to come.

*Feet* (`buildFeet`). A walk that is drawn from how fast somebody goes has its feet on the ground only as long as that does not change. So the ground keeps hold of them: a foot that has come down stays there until the walk takes it up. Whoever has stopped, or turns where they stand, brings their feet under them one at a time. Over three seconds of setting off, walking and stopping they slip two centimetres between them.

On top of that she leans into a bend and forwards as she sets off, and her head has turned before the rest of her has.

**Everybody runs in longer steps now.** `strideOf` had only been right for walking, and whoever else runs has it from there too.

**On simple graphics** she is moved by a clip, which has no feet to hold on to. It goes as fast as she really does now. With the stick pushed half way her legs used to go as if it were pushed all the way.

**What went wrong on the way:** for one angle in two she crept along at 30 cm a second once she had turned. How much there was left to turn had not been brought back into one round, so 2 degrees could be 358. The test turns her from every side, and asks for it once and twice round as well.

**On a slow machine** her legs were behind her. How fast they go is eased, and it was eased by no more than a tenth of a second for each picture, however long that had taken. At three pictures a second she ran for a second and a half at the steps of a stroll. It goes by the whole time now, and they are there in the second picture. A test on GitHub's own machines found it, which draw about that many.

**What it does not do.** A foot is turned with her and not held against turning, so in a sharp bend it swivels. When she turns right round at full pace one foot scuffs, about 12 cm of it. The others in the street, the car and the animals are as they were.

## 104. A dot that is no number

After dark a bright square was seen round what was moving, on a telephone: eighty dots across, and six times lighter than the picture round it. In the middle of it there was one black dot.

**The dot.** A car's beam on the road fades with the power 1.3 of how much of it is left, and at its far end that is nought. A card that smooths edges asks for a dot on the edge at the middle of the dot, which may lie half a dot outside, and there it was a little less than nought. A power of less than nought has no answer, and what is written down is not a number.

**The square.** The glow is made of the picture at a half, a quarter and an eighth of its size, each dot of it from thirteen others, and whatever has something in it that is no number is none either. So one dot became a square. What blurs the distance then asked how much lighter the picture was than before, no more than six times, and between that and no number the telephone chose six.

**Why it was not seen here.** The machine all this is made on draws without a card, and never asks for anything outside a shape: across a beam the most it ever got was 0.993. Nor would it have been the same square. No number, and something else, whichever is more: that is left to each card, and here the square was black.

**What was done.** The beam ends where it ends. Light that is no number, or less than none, is dark when it is read, before it is spread: one dot. And to find such sums there is a test now that makes every shader look half a dot past its edges, and tell when it is asked for a power or a root of less than nought, or for the direction of nothing at all. Before, that was one picture in four of a car after dark. Since, it was none in 800: by day, at night, at dawn, in rain and snow, in the town, the country and five of the rooms, at all three levels that have a glow.

## 105. Four houses that are somebody's

Every house in Khoni throws dice for its colour, its roof and what is in the yard, and so no house was anyone's. The four round number 7 are
somebody's now (`nextdoor.js`), where a sketch by hand has them; and all four plots were there already, because the town was traced from the
map. What tells one from another at a distance is the yard, and not the house:

- *across the street, the soldier's:* whitewashed, a white picket fence, white stones along the path, two old tyres painted and planted, a
  washing line, and an olive-green jeep of no make standing nose to the road. A swing, a ball and a small bicycle are not where they belong. No badge and no
  number on anything;
- *beside it, the one with the table:* an old wooden house, and in front of it vines over a table for ten with a cloth on it, barrels, demijohns,
  and a gate off its hinge;
- *next door, the one who mends cars:* a yard of concrete with stains on it, an open shed with a bench, a car up on ramps, a hoist, another
  car under a sheet, and a lamp in the front of the shed;
- *over the side street, hers:* two storeys behind a fence that cannot be seen over, and a gate that is shut. From the balcony she sees all of it.

*One house has moved.* The one next door looked the other way, to the street behind, so his plot was laid again and opens on St. Nino Street. The
other 115 are where they were to the last hundredth: the sum of all their places is the same before and after, and a test holds it there.

*Three things were wrong in pictures* and right in numbers: a sheet over a car whose faces looked inwards, so that it was a tent; oil stains as round
as plates; and a cypress in front of the one balcony that there is something to see on. And one in a test: strangers were coming out of these doors,
because anybody may come out of any. Nobody does now who does not live there, nor sits on their bench, nor asks for anything to be brought to them.

*What it costs.* From forty places and ways to look in the street round number 7, the middle one draws 71 things as it did, and 68,000 triangles for
67,000, and the worst 97,500 for 102,700; with a graphics card 162,000 for 153,000 in the middle one. It was more, until a test that nobody had thought of
said so: at the end of the street, on a wide screen, it was over the 100,000 there may be. And it had been before, now and then: by who happens to be about it
came to between 98,000 and 102,000 there, and the test had looked at one moment of it. The budget was not changed, but what it went on was. The light of the
street lamps lay on the ground at noon, 2,500 triangles of it and as dark as nothing. The arbour at number 7 had 1,150 leaves, where 760 larger ones cannot be
told from them. Everybody's head had eight triangles underneath with nothing to them, and somebody eighty metres off had a neck. And on the plainest picture
what is too thin to see is left out a little sooner: the bars of a fence forty metres away. Sixteen moments of it are between 93,900 and 97,600 now.

## 106. The people in them

*Always the same ones.* Whoever is met in Khoni is made when they come into sight and gone round the next corner. The eight round number 7 are not
(`neighbours.js`): each has a look of their own, a home, and a timetable. The soldier is away from nine to five in the week and looking into his jeep on
a Sunday; his children are on their swings when school is out; his mother is on the bench by the gate; the washing is hung out in the morning, unless it rains;
she over the side street is on her balcony, and in the afternoon looking in over the farm's own fence; and the one next door is at his cars, whatever day it is.
They come out at their own doors and go in at them again, and somebody who is looked at does not appear or vanish.

*They remember.* What is said the first time is a question, and there are two or three things to say to it. The answer is kept in the save, one word of it, and
comes up again days later. Until there has been an answer they have not met; to walk away is to have said nothing. What they talk of otherwise is what there
is to see: the hour, the weather, the season, and the farm, over the fence.

*The answers* are on buttons where the prompt is, or the keys 1 to 3. They were measured on eight screens, in the page and over the whole of the screen. On five of the
small ones they lay on the map or the stick; the map waits for an answer there now. The bubble over somebody's head went up behind the
clock and the menu, and always had: it keeps clear of both, and of the map.

*Tsiala* was somebody called Tsiala with a key, whom nobody ever saw again. She is the soldier's mother now, and goes from the gate of number 7 home over the road.

*What a picture showed and no test had:* all eight were grown men, Tsiala with a bald head. What sort of person somebody is had been left out of how they look,
and whoever is of no sort is a man. There is a test now that says which figure each of them is.

## 107. What comes of knowing them

*A story is a list, and a question is what moves it on* (`tales.js`). Each house has its parts in order: who asks, how many days after the last one, what there
is to say, and what is said to that. Beside every answer stands what it does, as data: a want, a gift, a week of fence, three days away. The words are in one
file and nothing in it does anything; `script.js` does, and knows nine things to do. Besides the parts there is what comes round again: an offer, a complaint.

*Nothing is in the way.* An answer can always be no, and then it is asked another day. What somebody is waiting for is in the note where an errand is, and on
the map, and goes into the crate first; ✕ puts it off. Nobody has to be answered at all, but for one: who gives it five days and then tells the bazaar, which
pays a tenth less for the rest of that day. She says so after three.

*Merab comes over.* When he is told yes he walks across, in at the narrow gate, which opens for him, down the drive, under the grapes and to the end of each row
that has something ripe in it, and there is less in the bed every time he has bent down to it. Whoever goes away meanwhile finds it done. To get there he had
to be let through: the way-finder had never taken anybody across a yard that was somebody's, and now does where that is where they are going, or have been.

*Measured by breaking it.* Sixteen things were broken on purpose, and fifteen were noticed. The sixteenth was the narrow gate, which could stay shut with him
walking through it, and nothing said so. The test asks how far it is open now, as he goes by.

## 108. Next door, and further on

*Gela is heard before he is met.* A hammer on sheet metal, three or four strokes and a pause, from his yard and from no nearer: over the fence it is loud
and at the corner it is gone. On Sundays, and on three nights of the week. Whoever goes to bed next to that sleeps an hour and a half longer for it, and is told
why; asked to stop, he stops, for that night. The three things he wants for the car under the sheet are three small errands to people who have them, and one
has to be bought in Farm City. It starts on a Sunday, at six in the morning, and that is said too.

*Shalva is never refused anything, and minds nothing.* There are always three answers: a glass, a lemonade, not tonight. The first two are the same evening at the same
table, which is over at eleven, on the clock too; only the glass is a slow morning after and no driving until then, and the car's own button says so.
No child's figure is ever given a glass, and there is a test that asks each of them.

*A bend in the way he goes in by.* The house was raised over its cellar after his way through the yard had been laid, and its back stair stood across it. Nobody noticed,
for he simply was not there of a morning. There is a list of everybody who could not get where they were going, and it has to be empty.

## 109. The table under the grapes

*One evening, and it is the whole street's.* A cloth over four metres and a half of table, two benches, a chair at either end, what there is to eat here when somebody comes, and
bulbs on a wire between the posts of the vines. `feast.js` makes it and is not sent for until there is to be one. It stands between two rows of posts,
which is the only place under there that is long enough, and leaves the way to the back stair free.

*Nine of them sit at it* and one place is empty, and that one has the best of it: beside the grandmother, with the lamps behind her and everybody else in view.
All of them have something else to say that evening than on any other day, twice over, and nobody asks for anything. But for one question.

*What the picture showed:* she sat down, and in the middle of it stood a post. Sitting down had always looked for a view with no wall in it, and had
been told that nobody goes round a post for the sake of a camera. From a seat it does now; and it judges by where it will come to rest, and no longer by
where it happened to be held just then, which in a yard is half as far off.

*And nobody is late.* If not everybody has been told she sends a card instead, and it is next Sunday; if nobody comes to the table they sit there until eleven with one place free,
and it is next Sunday again. Afterwards the table stays where it is without its cloth, somebody or other is sitting at it, and she takes the minibus when she likes.

## 110. What the neighbours cost

*It may not get slower*, the plan said of that stretch of St. Nino Street, since it is what is looked at most. At four places along it, at the end of an afternoon and with
the finer of the two ways of drawing, what stands there took 289, 188, 271 and 298 thousand triangles before anybody lived next door, and 307, 197, 288 and 313 thousand after.
A picture took four in a hundred longer, on a machine without a card, which is less than one can be sure of there; but four in a hundred is not nothing.

*Ten thousand of them were grapes.* A bunch is nine berries, a berry had twenty sides, and there are vines over Shalva's table, over the farm's own and over a good many paths besides.
They are there in the autumn. For the rest of the year they were sent to be drawn all the same, and folded away one at a time by the card. Now they are on a sheet of their own that is
left out until there is something on it; and being on their own, it is known how far off they are, so that from the street in the autumn nearly all of them are too thin to be seen, as a
fence's pickets are. Over somebody else's fence a berry has eight sides; over one's own head it has twenty, because with eight, looked at from a chair, it was a small green diamond.

*After that* it is 292, 183, 272 and 300 thousand, and in the autumn 309, 194, 287 and 296 against 305, 200, 285 and 292. What moves comes on top, and is as it falls: who is
walking by just then, and what is coming down the road.

## 111. Over the counter

*A price list, under the awning of the shop it is in.* Every shop that sells has the same list: paper, dashed lines, and over it the stripes that hang over that shop's window, in its own colour.
What it is, what it costs, and in one line what it does. No picture of the thing is painted for it, since the thing itself is on the shelf behind.

*It stands where there is nothing to be seen.* On a desk it is at the right of the picture, on a phone held upright along the bottom, held sideways the right half; and the camera moves
over by as much as is covered, so that she and whoever serves her stand in the middle of what is left. With a page round the picture, the page is pushed up until they do.

*It is not a page.* The street goes on, the clock goes on, and whoever walks away from the counter has put it down. While it is up there is nothing else to press: the first time it was looked at
on a phone, the menu lay across a price.

*What is grey says why.* "You could not eat another thing." "Nobody at home is hungry." A price that cannot be paid is red, and pressed all the same it says by how much. Nothing is taken for what would do nothing.

## 112. Seven rooms along the main road

*Wide, because the houses are.* A shop in Farm City is as deep as it is wide. In Khoni they are the ground floors of long houses, seven to nine metres by five, and so are their rooms:
the counter is at the back, the tables are at the side, and what the shop is for is the one large thing one sees first. An oven to look down into. Six clay jars up to the neck in the floor. A piano nobody plays.

*Each has a floor of its own.* Red tiles and a white line at the bread, hexagons at the khachapuri, boards in the café, pink and white at the cakes, grey and white at the butcher's, flagstones at the wine. The walls go with it
and not the other way round, since from above a room is mostly floor.

*Square to the map, whatever the street does.* No two houses on that road stand quite straight. From inside that is not to be seen, and a counter at eleven degrees is one that is bumped into. Which way the door looks is a matter for the street.

*On a telephone the picture goes along.* All nine metres of it on a screen held upright would be a room for dolls. It is looked at from eleven and a half metres at the most, and moves with whoever is walked about in it.

*What is written is written in Georgian,* on the doormat and on the board, and underneath it small in English. Prices are on the list and nowhere else.

*A torch is a round light.* It is held at the height of a chest and pointed at the road some steps ahead, warm in the middle with a faint edge. The two of a car are flat and low, and were tried for it first: on foot one saw nothing of them at all.

## 113. People who look like people, and walk like them

*What was said:* the heads are rectangular, and nobody walks as one does, she least of all. Both were true, and neither was to be seen on the machine this is made on.

**Where the box heads were.** There have been sixteen real figures since the fifth step of the graphics, and on every level but the simplest that is who one meets. But a telephone that cannot keep up is put down a level for a week (`tooMuch`), and the simplest level still had the dolls of `folk.js`, whose heads were cut like stones. And on all levels the dolls stood about until the real people had come, which was last, after the car, the animals and the coaches.

*It is not the people a telephone could not draw.* It is the light, the shadows and the air. So who the people are no longer goes with the level (`peopleFor` in `graphics.js`): there are real ones wherever there is a card. Only a machine without one has dolls, and those have round heads now, with a jaw, a nose, ears and a mouth, and shoulders that are not a box.

*Nobody stands in.* They come straight after her, and until they are there the street is empty; then they come up out of nothing. If they never do, or not for 25 seconds, the dolls are let in after all.

**What was wrong with them close to.** A headscarf that stood off the face, with a tie that floated under the chin: it goes in under the skin now, and is knotted. Hair that came through the priest's hat in patches. Collars with ragged edges and daylight inside them. And boys with ponytails, in the cold nearly every second one, because one figure is both a boy and a girl and nobody asked which.

*Bare shoulders and bald places, a little way off.* Each figure is made three times, with fewer and fewer triangles. A shirt of few lies closer to the body than one of many, and hair the same, so skin came through both: up to 3 in a hundred of the cloth, and up to 31 in a hundred of the hair (the shopkeeper's). What nobody sees from there is not in the lesser two at all now, and the least has hair enough. It is 2 in a hundred and 5. A test takes a picture of each of the sixteen from four sides and counts.

*What it costs a slow telephone.* The street in the middle of the town, on the simplest level, was 60,000 triangles with 18,000 more for dolls. With real people it was 62,000 more, and is 54,000 since they are made of less from 3½ metres on there and of least from 9, where the other levels say 8 and 22. She herself is always whole.

*Light specks in her hair, on the simplest level only.* There people are drawn straight on to the page, and where the edge of a lock is half there the page is seen through it, and the page is light. A lock is there or it is not, on that level.

**The walk.** It was held against how people have been measured to walk: the bend of knee and hip and the slope of the foot, twenty times in two steps.

| | off by, before | now |
|---|---|---|
| walking, knee | 12.9° | 6.9° |
| walking, hip | 8.0° | 4.4° |
| running, knee | 23.9° | 8.2° |
| running, hip | 22° | 3.4° |
| the knee of the leg that is stood on, walking | 16° | 5° |
| the same, standing still | 17–23° | 5–7° |

They went about on bent knees, all of them, as one does under a low ceiling. Now a heel comes down on a straight leg, the body goes up over it, and the foot leaves from the toe. Running went up and down the wrong way round, highest over the foot that was on the ground: it is lowest there now, on a knee that gives, and highest in the air with neither foot down.

*Two gears.* A stick pushed by half was half a run, which nobody does: too fast to walk and too slow to run. Two thirds of the way out is a walk (`gear` in `legs.js`), then quickly into a jog, and past the ring a run as before. Sent somewhere less than five metres off she walks.

*Everybody's feet stay down.* Only hers did. A foot in the street stays where it was put, too, until it is lifted.

**What it does not do.** Up a stair they walk as on the flat, only higher. Hair is one piece and does not swing. The thigh of the leg behind goes back by eight degrees where sixteen were measured. Fourteen figures do for the whole town, and none of them is very fat, very thin or very tall.

## 114. Seven more, where one has something done

*What was said:* every building is to be gone into, each with a room that is like it, and what is done there is to be paid for. The first seven sold something to eat (§112). In these one has something done, and the difference is that it is not over at the door.

**The rooms** are put together as those in §112 are, and what the two have in common has a file of its own now (`roomkit.js`). Each has one thing that could stand nowhere else in the town, and that is what one sees from the door: seventy-six small drawers with a brass knob on each and only one person who knows what is in which; three hoods in a row with somebody under two of them; a machine that was his father's; thirty-six buckets on steps, one colour at a time; books up to the ceiling and a cat on the new ones; a hole in the wall for every street; and a round door as thick as an arm is long, ajar, so that one sees that it is.

**A face is not to be behind anything.** The bank had a beam over the bars and the post office one over its windows, as they do. Both keepers were a pair of hands under it: the camera is above, and looks down. The bars stop now where he sits and the middle window has no top. The signs that hung there are on the counter and on the beam beside it.

**What it does** is kept in one place (`deeds.js`), day by day, and comes with the first counter, or with the game if there is any of it in the save, since a bank does not wait to be gone into.

- *Hair.* Three ways of having it and five colours, his beard besides. It is the same figure and another of the heads of hair that the townspeople have (§113), chosen by the number that says which is worn, so that a cut costs nothing to draw. On the simplest figure, which is of wood, it is the paint.
- *Boots* are the same legs. How far up the leg is boot is one number for the whole figure, and the shaft is shaped in the shader: hers go over the trousers and his are under them, which is what trousers as wide as his do.
- *The rose.* There are four beds along the path at number 7 that are dug and empty. What is bought is there the next moment, a third of its size, and in flower on the seventh day. In the grove (§75) it was planted when the town was built, and is only not drawn until it is paid for: nothing is built when it comes. **It is a sort that has never heard of winter.** By the clock in Khoni the season is the one outside, and whoever bought a rose in December would have looked at five sticks until April.
- *Money* was measured before it was given out: a bed is worth some forty coins a day, and the bank gives twenty at the most, for two thousand that then buy nothing else. What is borrowed costs forty for the week. Whoever does not bring it back is left twenty in the purse.
- *The almanac* does not guess. It asks the same function that makes the weather, and the test asks for a hundred and twenty days in four seasons whether it was right.

**What it costs to draw:** six to thirty-two thousand triangles for a room, with the flowers the dearest, against some ninety-seven thousand for the street outside, which is not drawn while one is in there. Nothing of it is fetched with the first picture.

## 115. The kitchen goes downstairs

*What was asked for:* a half basement with the same rooms as the floor over it; the kitchen there and nowhere else; and upstairs a bedroom where the kitchen was.

There was a floor under the house already (§102), with the same walls, since both are built from the one plan. But it was a cellar: jars, a press, shelves, a bench, and nothing to sit down on. It read as a place one keeps things in, and the house as a house with one floor. Now it is lived in. **The kitchen went down as it stood**, piece by piece to the same places, since the room is the same. In the long room there is a table of every day with four chairs that were never one lot, a hearth of the same stone as the walls, a wide bench with a rug over it, and the three wine jars are still in the floor behind the table, which is where they are in houses there. The third room has a bed in it.

**What is different is what it is made of,** so that one knows at a glance which floor one is on: rough stone with lime over it, old brick underfoot, slits with bars up under a low ceiling; and tiles only where there is cooking and boards where there is sleeping. More of its light comes from lamps, at noon as well.

**The room over it** has two beds for one, in an L, with a table between their heads; a suitcase under the window; a sewing machine; and a shelf of books along the wall to the front, low, because it stands between the room and whoever looks in.

**A bed is a bed.** She could sleep in one, which was written down as *the* bed. Now they are a list, each with where one stands, where the crown of her head is and which way she lies from there, and she lies down in the one she is standing at. *Home to bed* is still her own. The test asks of each that there is bed under her from crown to heels, in the room she lay down in.

**Books upstairs, and the television down.** Asked for with a finger on the picture: the top left corner of the long room upstairs is for books, with nothing to watch in there. The bookcase that stands there is no higher than her chest, because behind that wall is the back hall, and whoever goes along it is seen over the top of it from the belt up. The television went to the same corner of the room below, on a chest. It is on when the lamps are and not otherwise, and what is on is the news: a blue room, a map, somebody's head and shoulders, and nothing written, since a picture that small could only pretend to letters. It keeps still. A set that lights up a room by fits and starts is what one expects of it and is also the one thing that was being hunted in this house at the time (§116).

**A fire is a fire.** In the hearth and behind the window of the stove there was a red board. There are tongues now, and embers under them, and they are the only light in the house that moves.

## 116. Nothing blinks that ought to keep still

*What was asked for:* when everything else was done, to try whether anything glitters: the asphalt had shone, or blinked, or something of the sort; and to see that the light is right by day and by night.

**What a blink is** had to be settled first, or one repairs what one happens to have seen. The camera goes along Saint Nino Street as she would, eight millimetres to a picture. Whatever dot gets lighter by more than three hundredths and darker again in the next picture, or the other way about, blinks; nothing in a street does that. And whatever dot is unlike all eight round it stands alone, which is a blink that waits for her to move. Both are given in a hundred dots.

| | it blinked | now | stood alone | now |
| --- | --- | --- | --- | --- |
| asphalt, noon | 0.5 | 0.11 | 4.0 | 2.5 |
| asphalt, low sun | 1.0 | 0.36 | 4.8 | 2.6 |
| wet, at night | not measured | 0.17 | 0.78 | 0.26 |
| snow, tree shade | 0.11 | 0.029 | 2.0 | 0.27 |

There was not one cause, there were nine.

- *Stones smaller than a dot.* The road has them painted and has them in relief, and both were looked up as sharply as they come. A stone in one dot now is in the next one after the least step. They are asked for a little softer, the relief twice as much as the paint: the asphalt looks the same from where she is and holds still.
- *Grain that ran.* Something was done to every dot by chance, so that a sky has no steps in it, and the chance was drawn anew sixty times a second, as film does it. On a road that is a swarm. It is the same chance each time now, and while she stands, the picture is dot for dot the one before.
- *The hand that holds the camera* breathed while she stood. It does when she walks.
- *Lamps without a size.* Worked out as points, they were a pin of no end of brightness in a puddle, and on a road that is only wet a white field with ragged edges (one dot in a hundred of it was plain white). A lamp is as wide as it is, and there is an end to it.
- *What a wet road shows of a house far off* was looked for by every dot from a place of its own. One finds the house and its neighbour misses it, and that is a grid of dots across the street. Far off they all start alike.
- *The shade of a bare tree* is a sharp edge, and was being softened in the way that wide soft ones are, each dot looking in another direction. On something a dot wide that is a comb. Sharp ones are left alone. And the four dots of a square, which help each other out with this, look in four directions a quarter turn apart, so that whichever two are compared come to the same.
- *Snow glittered* by flakes too small to be seen. Those that can be, still do.
- *It got darker when the sun came up.* The first of the sun is ten times the light of the sky, and it lies on the tops of things: an eye that shut on that left the street darker at sunrise than the minute before. It shuts as fast as light comes now, and no faster. In the snow it is a little less open than it was.
- *Dots along the edges of things in the rooms.* The walls between the rooms are cut off above the knee and dark on top, and there were pale dots all along: one in twenty. Every box in a room was drawn from both sides, so the side of the wall that is turned away was there as well, exactly under the edge, and won a dot here and there. **Of what is closed only the outside is drawn, and what is open, a lampshade, a basket, a sheet, is there twice, once for each side** (`outsides` in `signs.js`). Which is which is worked out and not written down: the faces of a closed thing taken together point nowhere, and it holds as much whether one reckons by width, height or depth. The street furniture of Farm City is made the same way now. A strip that had hung in the air under every awning there turned out to be the underside of its hem, seen through the scallops, and went with it.

**What was tried and thrown out.** To make a road duller the more uneven it is, which is what one does: it blinked more, not less (1.85 in a hundred of an evening, against 1.69 without it). To set the sides of the walls back a little by the depth they are given: that cleaned the walls, and made the hoops of the barrels thin and broken in the wine shop. And one that was not the game at all: the test that a tractor makes her quicker failed one time in fourteen, because it counted her steps while she was still falling into the new pace. She was right, and it waits for her now.

**What is left** at the simplest of the four levels is as good as nothing, and was before: there the road is all but one colour. On the others some two in a hundred dots of the road still stand alone. That is asphalt.

To make room for this in what is fetched before the first picture, what the neighbours say (§105 to §109) went out of the file that says who they are and where they live, into one that comes with the town (`sayings.js`): eight thousand bytes that nobody needed yet.


## 117. Four doors that are nobody's shop

*What was said:* every building is to be gone into, each with a room that is like it, and what is done there is to be paid for. The shops were the easy part (§112, §114). The church, the museum, the theatre and the town hall belong to the town, nobody in them lives by selling, and so there had to be something else that one goes in for.

**To look at something** is that. There are thirteen things in the four rooms that one can stand before: the button says what it is, and there is a card with what one does not see by looking. It is two short paragraphs and no more, since whoever wants to read goes home and reads. It is put away when she walks on.

**St. George's** (`khonitown.js`, as all four are) is the only one of them with its light from above: it comes down from the drum in two shafts, and they are gone by evening. Between those who pray and what is behind it stands the screen, with six paintings. There are two places for candles, the round stand for the living and the low table under the cross for the dead, and at any hour there are others' there. **Hers are the long ones**, three of each at the most, and they burn until the day is over. What one pays is what one puts in the box, and whoever has nothing puts in nothing. That is all that is for sale in there. The priest, who used to stand before the door, stands beside it now that it is one, and at nine and at five he has three men singing with him.

**The museum** has a ticket, good for ever, and it is sold where one stands: whoever comes to the axe first is asked for it at the axe. On the table is the town itself, a hundred and twenty-seven times smaller, out of the same numbers that it is built from (`khonimap.js`), with a red pin in number 7. What is told about the other five things is so, and was looked up: that Mose Khoneli was by tradition from here and is said to have written *Amiran-Darejaniani* in the twelfth century ([1](https://en.wikipedia.org/wiki/Mose_Khoneli)); the engraved axes, and that they are found many together ([2](https://golden-fleece.fitzmuseum.cam.ac.uk/explore/metal-working), [3](https://en.wikipedia.org/wiki/Colchian_culture)); eight thousand years of wine, and beeswax in the jars ([4](https://www.smithsonianmag.com/smart-news/oldest-evidence-wine-making-found-georgia-180967199/), [5](https://www.npr.org/sections/thesalt/2017/11/13/563281665/georgian-jars-hold-8-000-year-old-winemaking-clues)); silk ([6](https://georgia.travel/khoni-historical-museum)); the chonguri ([7](https://omeka-s.grinnell.edu/s/MusicalInstruments/item/1840)); singing in three voices ([8](https://en.unesco.org/silkroad/silk-road-themes/intangible-cultural-heritage/georgian-polyphonic-singing)); three alphabets ([9](https://en.wikipedia.org/wiki/Georgian_scripts)). Where they do not agree with each other, on how old the cathedral is, nothing is said. What Eteri thinks about all of it is made up, and so is she.

**The theatre** has three plays, one after the other from day to day, and they were written for it. A seat is in the second row. The picture goes dark, it is seven, the light goes from the hall to the stage, the curtain opens, and what they say is over whoever says it. A line stays as long as it takes to read it in peace, and **a touch on the picture is the next one**: whoever reads fast is through in half a minute. It is half past nine when one comes out, and one sleeps well on it. By the clock in Khoni nobody can have the evening come, so there they are always just about to go through the whole of it; that takes as long as it takes to read. From three to five they rehearse, and somebody in the first row knows better.

**The town hall** gives two things, and both are to be seen from the street.

- *A stall of one's own*, for 650. A tenth more for whatever is sold at the bazaar, and for good: that is the dearest thing in the town and is meant to be, being a good week in the beds. It is the one nearest to the bus that has no other stall before it. The first try chose the nearest, which stands in the second row, and the board hung where nobody will ever go.
- *What the farm is called.* It is written with whatever keys one has, in any alphabet, twenty-two letters of it, and what cannot be painted on a board is left out before it is kept. The board hangs over the car's gate from a frame of its own, with a vine leaf at each end, 2.4 metres clear for a van, and over the stall it hangs as well. Whoever cannot think of anything finds a name in the field already.

**What was wrong with it, and who found it.**

- The button to *slip out* of the theatre did nothing. It asked who was in the street first, and inside there is no street. The stick got her out, so nobody had noticed; the test that presses it did.
- On a telephone held sideways the list lies over the right half of the picture, and the picture made way for it by half of that, wherever she stood. In a shop that is right. In a hall seventeen steps wide she stood at the notices and was under the list. It goes over now as far as it takes for her to be in what is left, from head to foot.
- The theatre was black. A camera had been told to look at something that was the numbers of a place and not a place, and looked nowhere.
- "Nobody can get behind the counter" is a rule for shops. In a hall the counter is in a corner of it, and behind it is the hall: there the rule is that one cannot stand where somebody is standing.

**What it costs to draw:** the church some 6,600 triangles, the town hall 7,600, the theatre 9,400 and the museum 16,600, against 97,000 for the street outside, which is not drawn meanwhile. The rooms are fetched when somebody comes near a door, the evening with the first seat and the board with the first name. A farm without a name fetches nothing.

And one for whoever tests this next: the browser that GitHub has is not the one that was being used here. It is the smaller build of the same version, and refuses to change the size of a window that is in full screen. A test of §116 failed there twice and passed here every time. What runs here is the same build now.

**And what a slow machine found.** The twenty machines at GitHub are not alike, and this time two of them were slow enough to say so. Three tests did not get through there, and each had been counting on how many pictures there are in a second.

- How far a crop had come was read, the clock was changed, and it was read again: two seconds later, and a cow is done in forty. The time stands still now while that is looked at.
- Her legs were looked at before there was a picture with her legs in it. That one was half right, though. Tried here with four games on one processor, two seconds to a picture, *her legs stood still while she ran*: more than three metres between two pictures was taken for having been put somewhere else, and at a run with the tractor that is less than half a second. It is now more than anybody could have run in the time there was. The test makes its own pictures, from sixty in a second to less than two, and the old rule does not pass it.
- Steered at the cow once in each picture, she went past it, and past it again coming back. She is steered twenty times to a second of her own.

## 118. The half basement, drawn again

*What was asked for,* with a drawing of the kitchen: a cupboard with dishes and cups at the left, the gas at the bottom left, the fire in the bottom right corner, a small window at the top. The preserves to go where the wood was, no wall at the way in from the back, and in the middle a living room: the television on the right with a small window right of it, a round table, and a couch along the wall over against it. And: *there is no fireplace on the second floor.*

So the two floors are not one plan any more. `plot.js` has the walls and the rooms of each, and everything else asks for those of the floor it is on: what is built, what stands in the way, what the floor is made of, how it sounds to walk on, and in which room she is. **The windows are in one list as well,** and it is used twice, by the wall outside and by the wall inside. They were in two, and agreed by luck.

**It was drawn from above, and it is looked at from the front and above.** That is not the same thing. Whatever stands against the wall to the front hides what is behind it, whatever is flat against the wall at the side is seen edgeways, and the first try got both wrong: the shelf with the jam stood before the fire, and the cupboard had eighteen plates in it of which there was not one to be seen.

- The shelves with the preserves are a board lower than they were, and stop short of the fire.
- The rack over the cupboard goes back as it goes up, as they do, and the plates lean in it. Each is seen as a plate.
- The fire is a hand higher than one would build it. Otherwise it is behind the wall.
- Of the four lamps down there, two hung where she stands. On a telephone held upright that was a lamp with legs.

**There is room to walk, and that was measured.** The floor is looked at every ten centimetres for whether she could stand there. The table went ten centimetres to the right and is four narrower than it was, the couch has lost four, and the door to the kitchen is fifteen further to the front; for each of those there was a place where she could be sent and would not arrive. One was found by the test that sends her from every room to every other.

**Upstairs the stove is out**, with its pipe. What is over the roof is still there: it goes down to the kitchen.

And something about a test. One of them counts pale dots along the top of a dark wall (§116), and it failed when the stove was gone. The wall was as clean as before. Along its edge there are always some dots that are half wall and half floor, and while a black stove stood on that floor they had been dark. It leaves the outermost dots out now, finds none where there were none, and nine with the old fault put back.

## 119. Not like a robot

*What was said:* she walks like a robot. Make it human and smooth. That was after §113, where every joint had been held against people who had been measured, and none was off by much.

**So it was not where the joints are. It is when.** Everything in her moved at the same instant: hips, shoulders, arms and hands all turned round together, twice in two steps, like something on one axle. And whatever she changed, she changed at once. That can be measured: how much the pace of a joint is another one from one sixtieth of a second to the next. Going along evenly it is 0.2 metres a second for her hips.

| the most, setting off, stopping, turning, at a walk and at a run | before | now |
|---|---|---|
| hips and chest | 2.7 m/s | 0.8 |
| head | 4.6 | 0.9 |
| hands | 6.4 | 1.3 |
| knees | 14.5 | 4.9 |
| feet | 11.0 | 4.5 |
| a foot that is down slides, in one picture | 11 cm | 1.2 cm |

*One after the other.* The hip comes forward with its leg; the shoulders go against it, but a little late; the elbow comes after the shoulder and the hand after the elbow. The hip over the leg in the air drops, since there is nothing under it. It used to go up, and that alone does it: that is how a doll walks that is held by its waist. The shoulder over the leg that is stood on comes down, the weight goes over that foot, and the head has none of it.

*A knee gives.* A heel came down on a leg like a stick, and the body rode over it. It is all but straight as it gets there, and takes the weight a moment after.

*Under way* (`legs.js`). She gathers pace over the first step and a half, leans into it, and her arms are left behind and catch up. She loses it the same way: over a third of a second and thirty centimetres from a walk, and three quarters of one and two metres from as fast as she can run, however many pictures there are. She looks round a corner before she is in it, and turns with steps. Slowing down is done with steps that get shorter; hers got slower and slower, and for a quarter of a second she hung in the air between two of them. And she knows how far it is from the last corner to where she is going. She used to know the corner and nothing more: to one bed out of ten, where it is twenty centimetres before the end, she came at two metres a second, and stood.

**Coming to a stand.** She used to stop like a shop window: the pace was nothing, and so was the walk. The step she is in is finished now, and if it ends with a foot out in front the other is brought up beside it. For that she was let go of at twenty-four moments of a step, him as well, at three paces, and her feet were followed:

| | before that was looked at | now |
|---|---|---|
| a foot takes a step back by more than 10 cm | 46 of 144 | none |
| stopping from a run, the foot behind is dragged on its toes by more than 10 cm | 24 of 48, up to 59 cm | none, 2 cm at most |

The first was because they always stood with the same foot ahead, whichever had come to be there. The second is a thing that only happens in between: a walk has a foot on the ground for longer than a run, so one that had just left it was on it again. One in the air stays there now until it lands, and one that a leg cannot reach any more is picked up.

**Turning.** A foot that is down does not go round with her: the leg turns over it, as far as one does, and then it is picked up and put down the new way.

**Standing.** From one leg to the other every few seconds. After eleven seconds she puts her hands on her hips, and later folds her arms. If somebody is near she looks at them, and stood by herself at this and that.

**Down to a bed and up again.** That was a toy with a spring: down, and up, in the same time. She goes down on her knees with her hands in front of her, and is on her way to the next one before she is quite up.

**In a room** she walks, and past the edge of the ring she hurries. At the pace she has in the street she was across a shop in a second.

**Where few pictures are drawn.** All of the above was measured at sixty pictures a second, and a telephone with a town to draw may do ten. A picture of the bazaar with one a second in it had a man at its edge with a leg stretched out flat behind him. A foot that is down stays where it is; but it can have been up and down again since the last picture, and then it is another place that it stays in. Taken for the one from before, it was left behind by most of a stride:

| pictures a second | 1.5 | 2.5 | 4 | 6 | 10 | 15 | 60 |
|---|---|---|---|---|---|---|---|
| a foot from under him, at a walk, at the most, before | 71 cm | 69 | 68 | 67 | 59 | 53 | 52 |
| now | 37 | 50 | 40 | 41 | 45 | 40 | 41 |

It had been so for as long as feet have stayed where they are put. Now each of them knows how far round it was in the last picture, and one that has come down since is where the walk has put it.

*Everybody else in town* goes by the same sums. *The camera* goes along with her step and not with what is left of it.

**What it does not do.** Hair is still one piece. A stair is still walked as on the flat. If she turns right about at a walk she goes round on one foot, and that one gives by up to 14 cm. On simple graphics she is moved by a clip, as before.

`tests/stride.spec.js` holds all of this to its measures, with her on an empty page, where it takes seconds.

*Found on the way:* on the first day, stood at a stall with her tomatoes, she could be sent on to the next one, because somebody else had set out for hers. Once she is there it is that one, whoever else would like to be (`tests/story.spec.js`).

## 120. The newest one, the first time

The picture that came with a question showed a version three behind. That was not the telephone's fault. Whatever one had was shown first, the new one was fetched behind it, and it took two more visits to see it; and a browser may keep a file for ten minutes without asking, so that a new page could be given last week's walk.

**Now the page comes from the net, and everything in it is of the same version.** The page says which one it is (`data-version`). If that is newer than what is kept, all it asks for is fetched anew, whatever the browser thinks it still has. With no net, or with one that says nothing for six seconds, it is what was kept, and that is whole as well.

**Nobody is pushed off a farm.** Whoever is playing when a new one comes out goes on with theirs, all of it. There is a small note at the top, *A newer version is here. Take it*, and it goes away by itself. At the front door, or after ten minutes away, it is taken without asking, and the farm is saved first. Under *Settings*, *This Version* has the number.

*The first try took over at once,* as such things usually do. In the middle of a game the next room she went into was then from the new version and the street from the old one. A second one lost the hours she had been away. Both are in `tests/newer.spec.js` now, which serves one version and then the next from a place of its own, with a browser that keeps its files for ten minutes, and tears out the cable half way.

**The number goes up in two places,** in `sw.js` and in `index.html`, and a test holds them to being the same.

**What GitHub's machines made of it.** They are slower than the one this was written on, and two things came to light there that are nobody's slowness.

*A browser has a memory of its own,* besides the files it keeps. For ten minutes it gives a page what it gave the one before, in the same tab, and does not ask the worker. Somebody who had looked in at a counter with one version, and came back to the next one five minutes later, had the old counter in the new game. Now everything goes out with a word on it that it is to be asked for each time.

*It looks for a newer worker only when the page has been quiet for a second.* That is four seconds here, thirty on one core, and more than ninety there. Until then the new page does without its own worker, and with no net it would not be there again. The page asks for it itself now, as soon as the door is open: three seconds, on one core.

And one that is only the tests': a worker takes over when the one before it has nothing to do, and one with a debugger on it is never found to have nothing to do. In a browser with none it was in charge in one second 28 times out of 31, and in thirty-two the other three.

*What comes before the first picture* had got to 1,033,789 bytes with all this, and 1,030,000 is what there is. The crows, the wolf and the storm are not in the first picture. They come after it now.

## 121. For whoever is only passing through

*What was still to do of the town's own (§117):* the covered bazaar, the ticket office, the kiosks at the bus station and the guest house. Two of those are rooms. The other two never were: a kiosk is something one stands before, and in the hall one walks about among tables. So there had to be a list that can be had in the open.

**A list in the open.** She stands before a table or a hatch, the button says whose it is, and the camera comes round beside the two of them, so that on the one half of the picture is whoever is speaking and on the other what there is. It goes round the side on which nothing is in the way, and back when she walks on.

**The hall** (`khonisites.js` says who, `khonicentre.js` where) has four tables: Neli's cheese, Bondo's honey, Nargiza's spices, Eldar's walnuts. They come on foot in the morning, each to the one that is theirs and round behind it, and go when the bazaar shuts. It is a shade darker under the roof than out in the sun, and it does not rain in. Three of the things that they have are more than something to eat:

- *Cheese for one's own milk*, four for two. Nothing is paid, and the milk is gone.
- *Nargiza's mixture*, for a week. What is cooked at home is good for a quarter longer.
- *A hive*, for 140. Bondo brings it after dark, and from then on it stands under the plum tree at number 7 (`hive.js`): they are out by day, and there is a jar every four days, but for the winter. A jar can be eaten, given to any of the eight neighbours, or taken back to Bondo, who puts it at the front.

**The kiosks** (`kiosks.js`) are Rezo's drinks, Shorena's oven, Zaur's papers and Mzia's flowers. They are hollow now, with somebody in each, open from seven until eight in the evening, and after that the shutters are down. Zaur's paper says what everybody will be after tomorrow.

**The ticket office** (`khoniway.js`) sells a day out. The bus to Kutaisi takes what she has with her, in her arms and in the car if that stands by, and there it fetches a third more than at the bazaar: that is what the plan had said and what it does. She is back in the afternoon, with a picture of where she has been.

- **It is a postcard and not a town** (`journey.js`). There are four, one after another: the Green Bazaar, the Colchis Fountain, the White Bridge, Bagrati. They are painted when they are looked at, in 15 to 28 milliseconds, and nothing is fetched for them but the code. What is said on them was looked up: twenty-seven kilometres by road ([1](https://georgia.travel/en/cities-towns/khoni)); the fountain, its thirty golden beasts, and that they are after small finds out of the ground ([2](https://madloba.info/en/blog/sights-of-georgia/colchis-fountain-kutaisi/), [3](https://www.worldhistory.org/image/18234/colchis-fountain-in-kutaisi/)); the relief on the bazaar's wall ([4](https://madloba.info/en/blog/sights-of-georgia/colchis-relief-kutaisi/), [5](https://publicdelivery.org/kutaisi-market-relief/)); the bridge, and the boy with two hats on its rail ([6](https://georgia.travel/the-white-bridge)); the year 1003 in the floor of the cathedral, and 1692 ([7](https://en.wikipedia.org/wiki/Bagrati_Cathedral)). That Kutaisi was the capital until some year or other is said in many places and not in the same way, and so it is not said here.
- **All of it is settled before the card is there to be read.** Whoever puts the game away over it has had their day, and has been paid for it.
- *A crate, with the driver*, is for whoever has no day to spare: what is in her arms goes without her, a tenth goes to him, and the money is there in the morning.
- *The lost property* is something else every day, for eight days, and it is all good for something.

**The guest house** is Tamriko's: a long table with whoever is staying, a room, a bath behind a door. A night there is one that nobody hammers in, with breakfast, and one gets up beside that bed and not at home. What is on the table goes by the hour. Outside the windows is a garden, and when it is dark, it is dark.

**What was wrong with it, and who found it.**

- *Goods that had been handed over were still there.* `script.js` is one long file, and there were two functions in it called `handOver`. Of two that are called the same the later one counts, and nothing says so. Hers was the one for what one finds on the neighbours' ground, and so there were two cheeses for the milk, and the milk as well. The one for goods is called something else now, and there is a test that no two in there are called the same.
- *There was no way behind the tables.* Somebody with their arms by their sides is 68 centimetres wide to whatever works out the ways, and between two tables there were 65. Neli could not get to her own cheese. It is 110 now.
- *The trip was not written down* until something else was: whoever shut the game over the postcard had their coins of the morning, and their tomatoes. The test had said that it is all settled by then, and had looked at what the game knew and not at what was kept.
- *A night could be paid for twice,* by whoever pressed twice, in the two seconds before it got dark.
- *It was noon outside the bedroom at nine in the evening.* No test had asked. Somebody looked at a picture.
- *Whoever was new got off the minibus at the wrong place.* The same thing again, in the scene this time: the function that sets somebody down after the trip was called what the one is called that sets a newcomer down on the first morning, and so they stood in front of a house that they had not yet been told of. The test for that looked only at the plain scripts. It looks at every file now, and at every depth of it; and it was the whole of the tests that found this one, and none of those that had been written for the step.
- *One evening in ten somebody set up a table after six.* Whoever has a table of their own is sent to it whenever it is empty, and they came to it and unpacked, although it had shut while they were on the way. They turn round now.
- *With plain pictures there was no pail outside the flower kiosk, and with fine ones one walked into it.* It is the same town in both, and there is a test that says so.

**What it costs to draw:** the ticket office some 4,800 triangles, the guest house 11,400; all four kiosks with what is in them 12,400, which are only there for whoever is near. The rooms, the postcards, the hive and what a neighbour says to a jar of honey are fetched when they are wanted, and a game in which nobody goes there fetches none of them.

## 122. The four round number 7, at home

*Step 5 of the houses:* Merab's, Zhuzhuna's, Gela's and Shalva's. They had been standing round number 7 since §105 with their doors shut, and everybody in them had to be met in the street.

**One knocks.** A shop has hours. A house has somebody who opens, or not: it is always the same one (`OPENS` in `athome.js`), and if they are somewhere else it is said where. On the evening of the feast nobody in the street opens, because they are all at number 7, and there is a place free. Whoever else is in the room is whoever is not out of doors just then. The street asks `where` in `neighbours.js` for that and the room asks the same, so that nobody can be in both. The children are at school until two, and when Merab is up in the hills his chair is empty.

**A room is made out of what they are like,** and it is as big as the house is outside, less the walls.

- *Merab's* has five of everything: five chairs, five pairs of boots by size, a plan of who does what this week, on which Vato has put himself down for the ice cream. How tall everybody was is on the edge of a door.
- *Zhuzhuna's* has twelve of everything, and all of it is behind glass. One walks on newspaper. The covers are still on the sofa, and there is a card on it. At the window that looks out on number 7 are a hard chair and volume fourteen.
- *Gela's* has no line between the kitchen and the garage. What is being washed up is a carburettor, and the sofa was the back seat of something. The one tidy thing in the house is the wall with the spanners on it.
- *Shalva's* is one table with eleven chairs round it. On the wall is what he drinks to, and in what order. That was looked up: a horn has no foot, and so one cannot put it down before it is empty ([1](https://www.atlasobscura.com/foods/khantsi-georgian-wine-drinking-horn)); whoever leads the table says what is drunk to, and when ([2](https://en.wikipedia.org/wiki/Tamada)). What comes after what is told differently wherever one asks, and so the list on the wall is his, and says so.

**It is not a shop, and nobody in any of the four would call it one.** The money goes into a jar for the sea, or under the jug because the jug does not stand straight. What there is, there is once a day, and it is cheaper than over a counter. Some of it is not to be had anywhere else:

- *Socks*, for three of one's own wool. They are a present, and each of the neighbours has something to say to them.
- *What is in the cup.* Zhuzhuna turns it over and reads it, and it is so: she gives what the bazaar will be the day after and what the sky does tomorrow, and both come out of the same place as the thing itself does.
- *Tako and Vato see to the animals.* At six in the morning whoever is hungry has been fed, and it does not come out of the store.
- *She has seen nothing.* What Zhuzhuna has said about one today she takes back, for a candle.
- *One of the balls.* It has the day on it on which it came over her fence. Whoever takes it over the street hears whose it was.

**What was wrong with it, and who found it.**

- *Of four lists three could not be opened with a thumb.* These rooms are small, and one is always near the door in them: the button said that one could go out, and went on saying it at the table. Whichever of the two is nearer has it now.
- *Whoever had had Zhuzhuna's coffee got none from Gela.* What has been had today is kept by its name, and there were two called the same. A test goes through all four lists now, at three hours of the day.
- *There was a lamp in front of one face and a plant in front of another.* No test looks for that; it was seen in a picture.
- *It was always day outside the windows.* The panes are painted, and nothing had told them. They go dark with the street now.

- *What is in the rooms was fetched from across the street.* A shop's door counts from fourteen metres off, and with the neighbours' doors among them there was one within fourteen metres of number 7 itself. A door at which one knocks counts from five now.
- *The whole of the tests, 986 of them, found four that failed.* That was one. Two went by how fast the machine is, and are measured now once she has turned and once the wind has died away. And one was wrong: it had the same ball asked about twice in one house on one day. A third of that first kind, a touch that was over too late, had come up in step 4b's check.

**What it costs to draw:** Merab's 7,800 triangles, Gela's 10,000, Zhuzhuna's 10,800, Shalva's 11,900, against the thirty-five thousand that a room may have. Nothing of it is fetched before somebody is near a door in Khoni. What the furniture is made with is a file of its own (`homekit.js`), because the next step is everybody else's.

## 123. Everybody else's

*Step 6 of the houses:* a hundred and nineteen of them, and six flats at the bus station. Till now a wall with windows in it; now one knocks, and somebody opens or is said to be out.

**Nobody drew a hundred and twenty-five rooms.** Who lives in one comes out of its number (`households.js`), and is the same every time: one of ten kinds of family, from an old lady by herself to three generations; a name that no other door in the town has; a way of opening; a photograph, and what is told about it; and the one thing that is made there. There are twenty of those, from honey to radios, each in five to seven of the homes. None is made next door as well: whoever wants a churchkhela has to walk for it, and learn where.

**How a room is laid out** (`layOut` in `everybody.js`). It is as big as the house is outside: from 5.9 by 3.8 metres to 9.2 by 5.1. First the table, with who opens behind it; then whatever this family needs along the walls, the largest first, where there is room for it; and then it is walked through, on a grid of ten centimetres and by somebody as wide as she is. If a chair cannot be got to, or there is a corner nobody can reach, it is laid out again. Nearly all of them are right the first time, and it takes ten to twenty milliseconds. How old the people are says what the furniture is like: wood on the walls and lace on the armchair, or a refrigerator and stripes.

**Who is in.** Whoever works is out from half past eight until half past five on weekdays, the children are at school, and whoever is old is on a bench until lunch if it is dry. If it is the one who opens, it says so at the door, and when they will be back; if not, there is a chair empty.

**What there is to buy** is there once a day, for the whole town and not for each house that has it: otherwise there would be seven jars of honey a day. It costs less than in a shop, or does something that no shop does: a shoemaker who sews boots for two more weeks, a teacher who lends a novel, a woman who writes down what the wholesalers say to one another on short wave.

**What of it is so.** What a home tells about its trade was looked up where it says that something *is* so, and is given as somebody's opinion where it is one. The chonguri's fourth string is half as long as the others and always sounds the same ([1](https://en.wikipedia.org/wiki/Choghur), [2](https://emuseum.nmmusd.org/objects/63421/chonguri)); in the west of the country there are three voices, and none is only there to accompany ([3](https://en.unesco.org/silkroad/silk-road-themes/intangible-cultural-heritage/georgian-polyphonic-singing)); maize bread is baked between clay pans that heat one another ([4](https://madloba.info/en/blog/georgian-cuisine/mchadi/), [5](https://en.wikipedia.org/wiki/Mchadi)); a silkworm eats for about a month, and its thread is some three hundred metres to one and a half thousand ([6](https://www.wikipedia.org/wiki/Sericulture), [7](https://earthsky.org/earth/lifeform-of-the-week-a-silkworms-work-is-never-done/)). Two things were wrong, and were changed: Imeretian saffron and marigold had been two plants, and are one ([8](https://boisdejasmin.com/2017/10/yellow-marigolds-and-blue-fenugreek-georgian-spices.html)); and on the blue tablecloth there was a tree, for which nothing was to be found, unlike for the fish, the deer and the cutlery ([9](https://www.hali.com/editorial/travellers-tales-declarations-of-independence), [10](https://georgia.travel/georgian-goods)). The soldiers with their churchkhela are only what is said, and it says so.

**What was wrong with it, and who found it.**

- *Every home that one had been in stayed on the graphics card.* A room can be thrown away, but the people in it had tables of their own, and nobody had ever needed to throw away people. Found by a test that goes into twelve one after the other and counts. Now no more than three rooms are kept, and the rest is given back.
- *Old ladies had their skirts inside out.* In the street one saw the far side of a black skirt and took it for the near one. Sat down in an armchair there was no lap to be seen, only the cushion. It was so for every one of them in the town since §77, and is now the right way round in the file itself; and a test asks it of everything that everybody wears.
- *White specks on black sleeves*, wherever an arm was bent: the blouse under the jacket had sleeves too. It has none now.
- *“My husband says so,” said a man.* What is told by whoever opens goes by who that is.
- *Two old men in suits, and one of them was a lady.* At home people were dressed by a list of their own. They are the ones of the street now, without hat, coat and bag; and whoever is in black out there has a cardigan for the house.
- *The furniture came too early.* A neighbour's door counted like a shop's, at fourteen metres, and there is hardly a place in the town without a house within fourteen. A home's door counts from five.

**What it costs.** Between 7,700 and 11,100 triangles a room, against the thirty-five thousand that one may have. All of it together is two files, which are not fetched before somebody is at a door.

## 124. The two that are not shops

*Step 7 of the houses:* Farm City's City Hall and its Police Station. Both have stood there since the town did, as fronts; now they are gone in at, up their own steps.

**The City Hall** is one high room, with a floor of slate and marble. In the middle of the left side the works of the clock in the tower stand behind glass, and go: the pendulum is a metre and a half long and swings as long as one of that length has to, about two and a half seconds there and back, and the wheel moves on by a tooth when it lets it. Beside that a spiral stair with a rope across it. A model of the town under glass, five mayors on the wall, and at the counter Venera, who gives out numbers to nobody. **The Police Station** is a low room with a desk, a gate and one cell. The cell is open, and a cat has it. Tristan never shuts.

**What there is to be had** does something that no shop does.

| | | |
|---|---|---|
| City Hall | the beds, against the next storm | what it flattens is still flat, but the seed is paid for to the last coin; not in the last three days, when it has been on the radio |
| | a form for the farmers' fund | answered on the third morning: money, or six beds of seed and regrets, in turn |
| | a bench on the square | with the farm's name on it, and whatever is sold is worth a twentieth more, for good |
| | up to the clock, and out on the roof | all the way round, and a table of brass that says what one is looking at |
| Police | a look in at the farm, three nights | no wolf stays for a car with its light on |
| | an old uniform | a scarecrow has it on, by the beds, and for a week no crow comes; on the eighth day it is gone |
| | Major, who is retired | a dog, once |
| | what comes out of the machine | a little quicker on one's feet, for four hours |

The plan had other things for them: papers for the two houses in the country, and lost property. The houses are bought where they stand, and lost property has gone to the bus station, where it was funnier.

**The roof** is the first place in the game that is high up. One comes out of a door in the foot of the tower, there is a rail all round, and the country goes on as far as the mountains. For that there had to be a roof: the building had been hollow on top since it was made, for nobody could see it.

**What was wrong, and who found it.**

- *The City Hall had a door that nobody had ever seen.* It was painted on the wall five millimetres behind the stone, and so was the notice board. Found by going up to it. It stands out of the wall now, with a frame, and a test shoots a ray at both.
- *There were no steps to be walked on.* Whoever went up to it went into the plinth to her knees. Now either flight carries her, and there are rails beside it.
- *Merab's dog was never hungry again.* What he had eaten was written down in thousandths of a second where everything else is in seconds, and that would have lasted him until about the year fifty-nine thousand. Dogs are all made in one place now, and one out of an older save is put right as it is read.
- *There was an edge in the evening.* On the dark floor of the roof one saw a ragged line with stripes in it, as if a shadow stopped there. It was not a shadow: it was the light that is in the air itself (§76), which is written down in 256 steps, and the first of them, from none at all to a little, is one that one sees where it is dark. Its root is written down now, and the first step is two hundred and fifty times smaller. It was so in every street, morning and evening, on whatever lay in the shade.
- *On the roof she was behind the tower.* The camera of the country does not turn by itself. Up there it goes round the tower with her, by the least that will do.
- *Up there nothing answered to a touch*, for a finger on the floor of it was taken for one on the ground, seven and a half metres further down. Found by the test that taps on the table.

**What it costs.** 16,900 triangles in the City Hall and 6,400 at the police's, against the thirty-five thousand that a room may have. Both are in a file that is fetched before one of the two doors, and the scarecrow in one that is fetched when there is one.

Outside there was no room for it. The farm at its fullest may cost 90,000 triangles from wherever one looks, and before any of this it was at 89,841: two flights of steps, two doors and a railing made it 91,687. The limit has stayed where it was. Panels, rails and door knobs are drawn only for those who are within forty metres of them, as the benches in the square are; and what is too thin to be seen from where one stands, a gutter or a window sill sixty metres away, is left out in the country as it has been in Khoni since it was built. Nobody had thought of the country then, where it takes off 4,600. It is 86,563 now, with one passer-by more in it than there was before. Six pictures from before and after were laid side by side: there is nothing to be seen of it.

## 125. Every door

*Step 8 of the houses, and the last.* There are 157 doors in the game that are gone in at: eight in Farm City, twenty-four in Khoni with something written over them, and 125 with somebody's name on them. Until now a test went to a few of each kind and took the others for the same. Now it goes to all of them, and does it as somebody with a phone does, with nothing but a finger: touches the door, touches the counter, touches what is there to be had, shuts the list, touches the way out. At each it asks whether something was bought and money went for it, whether what one has to touch is as big as a thumb (44 points), whether anything hangs out over the side, and whether she is in front of the same door again afterwards.

**What it found.**

- *One was caught at a chair.* In the café she set off for the counter and now and then stood still on the way. Asked from every place in the room, half a metre apart, she was caught from seven of 68; and it was so in other rooms too. There were two causes. Indoors the way was planned to exactly her width, and in walking one is not as exact as that; it has a centimetre to spare now. The other was as old as the walls. Whoever stood right against something, to the last bit of a number, and wanted to go straight away from it, was held back as if they were walking into it, for one touches a wall as one leaves it, too. That was `>` where it should have been `>=`. Of 3,577 places in 53 rooms one was caught from 32, and is from none. A test asks it again in 43 of them.
- *Whoever sells was not to be seen.* The museum, the theatre, the town hall, the café and the City Hall are wider than a phone held upright, and from the door there was nobody there. At the edge of the picture there is an arrow now, with how many metres it is.
- *In front of a door there may be somebody.* A finger on it says hello to them, which is right; there is room beside them.

**What is held.** A room was built when one first went in, and then it stood there for good. That is quick the second time, and after a round of the twenty-four shops there were 585 megabytes on the graphics card, where in the street there are 149. A phone that has no more to give does not say so: it takes the picture away. Now the last four rooms that one has been in are left standing, for one goes back to where one has just been, and the others are put away. It is 225 megabytes after one round, and the same after three. (The shops of Farm City that are looked into through their windows stay; they are photographed for that.)

**How long it takes.** To put up a room again takes 27 thousandths of a second as a rule and 57 at the most, on the machine this was made on, and on one held to a quarter of its speed 141 and 314. One that is still standing takes two. For so long the last picture of the street stays; then it is black, and the room comes out of that in four tenths of a second. On a quick phone it is one or two pictures, and eight or nine on a slow one, which is noticed by whoever looks for it. These are the sums alone. What the graphics card needs for the first picture of a room, which is drawn behind the black, could not be measured here, where there is none.

**On what.** Looked at on screens of 320 by 568, 360 by 640, 390 by 780, 667 by 375, 844 by 390 and 768 by 1024. In all of them the whole list can be got to, nothing is cut off at the side, and she is beside it and not under it.

## 126. A foot to a tread

The new walk had one thing left out of it, and it was at her own front door. A stair was a slope: she walked up it as she walks down a street, with a metre to a step, her shins went into the treads and the foot behind her stood in the air.

**How people do it.** Up a stair of ten steps in a hurry it is two at a time, and one at a time for whoever is in none. The foot is put down flat, the body leans over it, and it is the leg in front that lifts. Down it is one at a time and none is left out; the toes come first, the knee that stays behind gives, and the eyes are on the steps. And nobody runs: 1.6 metres a second up and 1.15 down is as fast as she goes there, whatever the stick says.

**How it is done** (`flight` in `legs.js`). The way she goes is still a slope, for a body is not lifted by a step at a time; it is as high as each tread is over the middle of that tread. What goes from step to step is the feet. A foot that leaves the ground is told which tread it is going to, by where it would have come down on the flat, and gets there over the edge of the one before. A stride is made as long as one tread or two, or as long as legs are if somebody goes up a wide one aslant, and the last of them before a stair is made to fit, so that the first step is not missed. The hips come down as far as the lower foot needs. The slope is rounded off at both ends: there was a corner in it before, and her head went round it with a jerk of 1.3 metres a second. It is less than 0.75 now.

**What was wrong with the stairs themselves.** Every foot was asked where it was put down, and a ray from above what is drawn there.

- *They were not even.* The slab on top of the landing had been forgotten when the height was shared out among the steps: nine of 19 centimetres, and a last one of 24.
- *She was over them.* The streets of Khoni lie six centimetres above the ground, and so does everybody's walk. A stair began at the ground and she was lifted by those six on top of it, up to the door. Now it begins where she walks.
- *And before the City Hall and the police* the same: there the pavement and the tarmac come right up to the lowest step, and that step was only half as high as the others. All of them are alike now, and drawn from what lies before them.

On a tread she is within two centimetres of what is drawn, at number 7 before the house and behind it, on the three steps down into the cellar, and before both of the houses in Farm City. Which treads she uses is the same at ten pictures a second as at a hundred and twenty.

**Found on the way.** One of the tests at GitHub went wrong once and then not again, and it said 531 times over that something was nothing. A neighbour had come to their place, had not quite taken it yet, and that very moment their hour was over: they went off, but the last half step to a place that they had no more went with them, and each picture stopped at it. In a game that would have been for good. It takes less than half a second in which nobody ever looks, and it had been there since there were neighbours. That is mended; and should there be anything else wrong with one of them some day, they are gone from the street, it is written down where the tests look, and everybody else goes on.

**What it cost.** What is loaded before the first picture may not be more than 1,030,000 bytes, and there were four hundred left. So eight long comments of `scene.js` which tell how something came to be, and are told in here as well, now only say why it is as it is.

## 127. What the streets are called

*Step 1 of docs/STREETS_PLAN.md, which says how the town was measured against the open street map and what is to follow from it.* On the pictures that the town was traced from there are four names, and every other street had none, because one with a name would have been one that somebody had made up. The open street map knows eight more of them, and three of the roads out: Solomon Meori Street, which is the main road from the park down, Ilia Chavchavadze Street, Akhalgazrdoba, Gorgasali, Tamar Mepe, Gegia and Bagrationi Street. It was laid over the picture first, half of the trace within 2.4 metres of it, so that it is known which is which.

**The rest are lanes.** Twenty-four streets have no name on either map. In Khoni a small street is called after the one that it leaves, with a number: Chanturia 1st Lane, Mose Khoneli 3rd Lane. So these are too, and one that goes nowhere is a dead end. The one behind number 7 is St. Nino 1st Lane. They are this game's names until somebody who lives there says better; `streetName` marks each of them `ours`, and one word in `khonimap.js` puts any of them right.

**Where one sees it.** On the screen on coming into a street, in Georgian and in Latin letters. On a post at the corner, with a blue plate for each of the streets that meet there, which points the way it goes; there are forty-nine for fifty-two crossings, for two that are a few steps apart have one between them. A post looks for its own place: off the road and the pavement, where nothing stands, and not where anybody walks. And on the map, where a name is written along its street wherever it finds room for itself: nothing is written over anything else, and a street too short for its name goes without. The spikes round the letters are gone as well, which had been there from the first day.

**A tenth fewer people.** Counted within sixty steps of her in seven streets at noon, before and after: 419 and 373. Those who are at home round number 7 are as many as ever, so the others are one in seven fewer, and that comes to one in nine altogether. In Farm City too.

**What it cost.** Nothing: the map in the corner is not in the first picture any more and comes a moment after it, so what is loaded before that is 2,600 bytes less than it was.

## 128. As far apart as it is

*Step 2 of docs/STREETS_PLAN.md.* There was a street right behind the farm, and in life there is not. The trace of the map was good and the size of it was not: a fifth of life, with houses, people and cars at the whole of it. It is a half now, in every direction, and one number in `khonimap.js` says so (`MAP.life`).

**Checked against something it was not made from.** The church, the football pitch, the park, the bus station and the corner of St. Nino Street have their degrees north and east in the open street map. Between any two of them that are over 300 m apart it is from 0.45 to 0.51 of as far in the game (`tests/distances.spec.js`).

| | In life | It was | It is |
| --- | --- | --- | --- |
| From the back fence of number 7 to the street behind | | 11 | 80 |
| From its gate to the main road | 97 m | 19 | 49 |
| From the platform of the bus station to its gate | 1,630 m | 315 | 837 |
| From the stalls of the bazaar to its gate | 1,180 m | 230 | 557 |
| Streets, all told | 15.4 km | 3.0 | 7.7 |
| Houses | | 123 | 260 |

**What is round number 7.** A hazel grove behind it, and a hay meadow behind that; maize behind Gela's, an orchard behind Zhuzhuna's. The four neighbours stand as they were drawn and all of them on St. Nino Street: Shalva and Merab over the road, Gela to the left with a gap, Zhuzhuna to the right.

**What is in the middle of a block.** In Khoni a block is not full of houses. They stand along its streets, each with a deep garden, and behind the gardens there is a field. So a plot is up to thirty metres deep now, behind one in two of them there is a garden of its own, of hazels, maize, vines, fruit or hay, and what is still empty after that has tea, a patch of something, or a tree by itself.

**Where things are.** St. George's is where the map has it, with a yard round it and a path to the street, and north of it is the ground that is a stadium in life: a pitch, two goals, a rail, and three steps of concrete to sit on. The bazaar has its own square on the main road, with a road round behind it, as on the map, and those who sell there have come in vans.

**It is only drawn where somebody is.** That was the dear part. A house is three thousand triangles, and 260 of them with all of their gardens came to 1.3 million, 127 MB, where a phone had 26. But nobody sees more than a few dozen at once. So where everything stands, every wall and gate, is known from the start for all of the town (`yards.js` builds each place once as a plan, with nobody drawing); and what it looks like is built a square of 48 m at a time, by the same hand throwing the same dice, before it can be seen through the haze, and thrown away again behind her.

| | It was | All at once | It is |
| --- | --- | --- | --- |
| Kept for the plain picture | 18.5 MB | 59.8 MB | 17.8 MB |
| Kept for the high one | 48.7 MB | 127 MB | 39.5 MB |

The grass and the rain had the same thing to learn. Which ground is grass was one picture of all of the town from above, and now it is one of 80 m each way from her, taken again when she comes near the edge of it; and what there is a roof over, 130 m each way. And the trees have room set aside for as many as can be seen from anywhere, not for as many as there are.

**Whoever comes from somewhere.** A car, a cow, a dog and somebody on their way out of a door were each put down at any place in the town, and if that was too far from her there was another throw, ten or fourteen of them. That did in a town that was all within sight. In this one there were 5 cars at the bazaar for the 11 that there should be, and no cows. They are chosen from what is round about her now, and there are as many as there were. And a minibus that is waved for does not set out from the edge of town any more, which took a minute and more: it comes round the next corner but one, where she did not see it.

**Going somewhere by herself.** A touch on the map sent her there from wherever she stood within 9 m of a path, and there was nowhere that she was not. Now two thirds of the open ground is further from one than that. So she looks for the nearest path across the ground (`going.js`), and what she is sent to that is shut in all round, a garden behind a garden, is as good as the path that is nearest to it. Looking that far laid bare an old mistake: what a way costs is kept in half as many digits as it is reckoned in, and beyond 32 m the difference passed for a shorter way, so that the same places were looked into again and again, twice as often with every step. Nothing had ever been looked for that far off.

**Who lives there.** 259 doors open, where it was 125, and there were 147 names: from the tail of the list on everybody was called *undefined*, which the test that no two are called the same found before anybody else could. There are 307 now, and four more sorts of household, in which it is a man who opens, so that the names of both last.

**What came to light because there is more of it.** A car that waits at a junction and has somebody on foot before it swings out round them, and to get it going it had a push: that carried it over the line it was waiting at, and once its nose is over that nobody asks any more. It was seen once in a day and a night of the old town, and in three runs of fourteen of this one; now it is not pushed over a line, and in 160 minutes of 4,800 cars nobody went out of turn. The shops along the main road had got plots by the dice, and the baker one that is narrower than the oven is long: each has the size now that its room was drawn for. And between the kiosks of the bus station and the platform there was not one point of the net that people walk by, which has meshes of 2.4 m, so whoever wanted a paper went through a bench.

**And the dark end of it.** Which lamps reach which square of five metres is written down in a table (§76), and that table was 128 squares by 128. The town is 184 long now. What did not fit was left out without a word, so the southern third of Khoni, number 7 in it, had lamps that shone and lit nothing. It went out like that (v122): the tests looked at one lamp, and it was in the north. It was seen in a picture of a petrol station at night, and put right the same day (v123). The table is 144 by 208 now and says so when that is too little, and a test stands under the lamps at all four ends of the town, and under hers.

## 129. What is really there

*Step 3 of docs/STREETS_PLAN.md.* The streets are the real ones, and what stood along them was houses and shops. The open street map has more to say about the middle of Khoni: where the schools are, the hospital, the police, a petrol station at the corner of St. Nino Street, and a cemetery a street away from it.

**Where, and what of it is ours.** Each stands within 28 m of its pin; that is checked by laying the one map over the other by five places which had nothing to do with it (`tests/landmarks.spec.js`). What they look like is not known. They are of a kind: a school of two storeys with a front that goes up past the eaves; a hospital painted when somebody important was coming; a police station all of glass, as they are in that country, so that anybody can look in. Nobody's name is on any of them. The schools are No. 1 and No. 2, as they are on the map, and whom they are named after is left out; the petrol is no make of petrol, and there is no red cross.

| | What is in front of it | Who is in there | What there is |
| --- | --- | --- | --- |
| School No. 1 | trees, a flag, two benches | Lia, and five of the class until two | the weather book, leaves for the beds, a place in the dining room |
| School No. 2 | a yard with one hoop | Tamaz, in the hall with the wall bars | twenty minutes on those, a hot shower, a ball |
| Hospital | a drive, and an ambulance | Dr. Natela | vitamins, something to sleep on; and one can give blood |
| Police | a car with a blue light | Tengiz, and a dog on the mat | that they drive past, and what they have heard |
| Petrol station | four pumps under a roof, a drive to either street | Jumber | a full tank, coffee, a sausage in a roll |

**Two things that nothing did before.** With the good petrol the car goes a tenth better for four days. (It did not, with two thumbs: there is a sensible speed for every road, 11 on the main one, and what had been done to the car was not counted in it, Gela's tuning neither (§107). The first test that timed it came out at exactly as fast. Now the road's own speed goes up with it, and what a bend allows does not.) And whoever gives blood pays nothing, is given chocolate, and is thought well of at the bazaar, today and tomorrow; not again for eight weeks.

**The old cemetery.** It has the outline that the map gives it, some 130 m from end to end: an iron rail, a gate at either end, a path between them under cypresses and pines, and families' plots to both sides of it, each with a kerb, a stone or two, and now and then a rail and a bench of its own, since one stays for a while. There is no name on any stone. It is on the way from the hospital to number 7, and one can go through. Nothing happens there.

**What must be left free.** A pole stood on the path to the school, and somebody's pear tree on the drive of the hospital: whoever plants the gaps and puts up the poles did not know what a drive is. Now each place says how far its ground goes, and where one turns in (`KEPT` and `ends` in `khonisites.js`), and a test walks a body from the street to every door, and drives something as wide as a car to the pumps.

**What it cost.** Seven thousand bytes more before the first picture, where there was room for five. So the hand that helps at the wheel (`wheel.js`, §99) comes after it now, with everything else that is out there: until then a car goes as it is steered, and nobody is at the wheel that soon.

**At night.** The first pictures of them after dark had red curtains at the police station and lights on all over a school at half past nine: they had been given the windows of houses. There is no wallpaper and no curtain behind them now (`ROOM.office`), an office has a whiter lamp than a kitchen, and what is lit goes by what is done there: a school is dark but for a window or two, half a hospital is awake, and the police and the petrol station never put their light out. The petrol station has lamps under its roof that light the ground. One look at the kerbs came out of it as well: cars had been left where there was room, and with the dice shifted by an ambulance one of them stood before the gate of number 7. Nobody leaves one there any more, nor where a path comes out to the street; and the hospital, whose door is fifteen metres from the pavement, had been out of reach for everybody on foot but her.

## 130. Getting about

*Step 4 of docs/STREETS_PLAN.md.* Everything is two and a half times as far from everything as it was, and that was wanted. What was not, is that the game should be a walk. So first the ways were timed, from her gate and at a run, which is how most people play it:

| Petrol station | Guest house | Hospital | Flats | Bazaar | Police | Church, town hall | School No. 1 | Bus station |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 19 s | 29 s | 77 s | 80 s | 92 s | 93 s | 113 s | 120 s | 147 s |

A day is 24 minutes. To market and back at a run is three of them, and by car, at what the main road allows, under two. On the quick clock a minute is an hour, so that is three hours of her day, or two: much for a kilometre, and still a morning's errand, with the bazaar open until the evening. So the clock was left alone. (On the other clock, where an hour is an hour, it is three minutes.)

**The minibus** did two things, and one of them badly: it came to the bazaar when she waved for it, and it took her home. On the way there it was no use to anybody, since the nearest place it stopped at was the one she was going to. Now there is a second shelter on the main road, a few steps short of the corner of St. Nino Street and twenty seconds from her gate; it stops at the bus station, at the bazaar and at the corner, and whoever gets on says where to. The answers are the ones she gives people (§96), under the thumb: *To the bazaar, To the bus station, Home, please*; never the place where she is standing. What she has in her arms comes along. The car stays where she left it, unless she goes home: then it is in the drive in the morning, as before.

**Nobody waits.** From the edge of town to the bazaar the minibus takes two minutes now, and nobody stands at a stop in a game for two minutes. So one that is only just coming into town is not counted as on its way: if she waves, and it cannot be seen from where she is, another is let start a street away. And it stays while she is asked. Timed eight times at each of the three, wherever the last one was: the middle one under forty-five seconds and none over seventy-five, and as a rule it is ten to twenty (`tests/about.spec.js`). The one time it was ninety it had been sent round to the bus station first, for somebody who was waving at the corner.

**One garden the fewer.** The first shelter at the corner moved fifteen houses, up to the other end of the town: every garden is laid by dice that count the gardens before it. So the shelter is looked at last, whose garden it stands in has none, and nobody else notices.

**The map** in the corner showed sixty-six metres, which used to be three streets and was now somebody's fence. It shows a hundred and twenty. On the opened one there were five new places round the park and one lay over the other, *School No. 2* over the *Theatre*. A place is written above itself, or below, or beside, wherever there is most room, and it goes for every size of telephone; her own street and the main road are written before any of them, or on a small one there was no room left for the name of the main road.

**What it cost.** Nothing before the first picture: what people say, and the bubble it is said in (`speech.js`), comes after that now, since nobody has anything to say before it. That is some eighteen hundred bytes less than step 3, with the second shelter in it.

## 131. What it costs, and the whole walk

*Step 5 of docs/STREETS_PLAN.md.* Twice as many houses as there were (238 for 123) and two and a half times the way between them. What a picture costs was counted from her gate, her back yard, the bazaar, the bus station, the church and the town hall, looking four ways from each, on the middling setting and on a telephone held up:

| The dearest of the four, in thousands of triangles | Gate | Back yard | Bazaar | Bus station | Church | Town hall |
| --- | --- | --- | --- | --- | --- | --- |
| Before the town grew | 313 | 322 | 368 | 244 | 201 | 248 |
| Now | 252 | 296 | 347 | 281 | 247 | 203 |

As much as before, then. More houses, and fewer of them in sight. The shapes of the town take 49 megabytes when one comes in, where it was 62, since most of a yard is only made when somebody is near it, and 83 for 67 when one has been all over it. And it takes a little longer to put up, on the same machine by turns: 2.1 seconds for 1.9 on the plainest setting until there is a picture, 11.7 for 11.0 on the middling one, with no graphics card in it at all.

**What was not worth its price.** Each tomato on a stall threw its own shade as far as nineteen metres off, and at the bazaar that was seventy thousand triangles of three hundred. From ten metres on one sees the shade of the crate, so now that is all there is.

**A tenth fewer, again.** Counted once more, at three places and four hours of the day, each left to settle for eight minutes first. Those who walk are a tenth fewer everywhere, at the bazaar everybody is an eighth fewer, and on her own quiet street a third, which was meant (§128). But by the bus station there were a few *more* than there had been: groups that stop to talk stood thirteen metres apart at the least, and there is more pavement there now to stop on. It is sixteen, and there are a few less.

**On the walk** itself, on a telephone, at eight, one, twenty to eight and half past ten:

- *Two women in her purple* at one bus stop, on either side of her. The purple she wears was one of the twelve colours a top can have in summer, and so was the green of the other farmer. Nobody else has either now: one looks for oneself by that.
- *A slit between her jumper and her trousers*, when she stands on one leg, with the street showing through it. What people have on had no inside. Hers has, and so has everybody's who is made one by one and is looked at from close to; in a crowd it would cost for nothing.
- *A row of bright dots* down her sleeve, and on her lips and ears, with the sun low behind her. What the sun still gets to of somebody it is behind is thinner than a dot of the picture, and so some dots had it and some had not, and which ones changed as she moved. It is let go of the more, the more straight behind her the sun is; from the side and from before her it is what it was, and hair, which light goes through, has it still. (Two things were tried first which were not the reason: that the shade was looked up too generously, and that it was looked up beside her.)

**And the crows** ate the first bed somebody had ever sowed, ten minutes after they had been shown how. Neither they nor the wolves come on the first day now, as long as its story is not told.

**And who was asked the way gave no answer**, on a slow line. What people speak in comes after the first picture, and somebody who was asked before it had come had spoken into nothing: the first thing that anybody does at the bus station. What is said waits for it now. One test in a thousand failed of this once, on a busy machine, and passed sixteen times out of sixteen when it was asked again; it was the game, and not the test.

**What tests found.** The two that drive at people and park beside them had too few people to do it to once on GitHub, there being fewer; they go on now until there have been enough, and so does the one that does it in Farm City, where a quarter of the time it found nobody at all. And the one that has the minibus take her home did not know that it asks where to.

## 132. What a press is for

GitHub's check of v126 was green, and two of its tests had passed only the second time. Both were looked into, by having two at once on one core, which is as slow as that gets.

**The button could sell her a bed.** What is on it changes as she walks, and what counted was what it said when the finger came *up*. Whoever pressed *Harvest* while still going by could have *Unlock* under the thumb by then, and 55 coins were gone, of the hundred that one begins with, and the wheat was not picked. A press is for what was on the button when the finger came down. And a bed is only bought if the button had said so for a quarter of a second before that: a press that comes sooner was meant for what stood there before. A key, or a screen reader, is there at once, and does what it says.

**And the test of every door in Farm City touched doors that were not in the picture.** It put her down before the next one with the camera still at the last, forty metres off and along the row of shops, where every door has another before it. That it mostly came in at the right one was luck. The camera is put behind her now, as it was in Khoni.

*Two to a core, before and after:* the whole loop on a telephone two of four, and twelve of twelve; every door none of four, and ten of ten.

## 133. Nobody stands there for ever

GitHub's check of v127 was red, by two tests that have nothing to do with the button. One is the drive from number 7 to the bazaar and back: a trip had taken 83 seconds instead of 55, and the one before that had begun the wrong way round. The second was the test's own doing. The first was not: driven again and again, with whoever is stuck left standing, **her car got stuck on 12 of 160 trips, mostly for good**. A town car that is stuck is taken away after a while, if nobody is looking. But she is looking.

- **Somebody on foot between her car and a parked one** got out of the way towards the parked one, and pushed at it for four minutes. After a second of that they try the other side.
- **A cow** has never seen why it should move for a car, and nobody had told it that hers was waiting, because hers never said so. It says so now, as all the others do, and a cow that has been waited for five seconds goes, on the side where there is room. So does a dog, after two, and does not stop half way because she has begun to move.
- **Nose to nose with a car of the town**, both waited for the other. If she keeps the pedal down that one backs away for four metres and lets her by, and whoever is close behind it does as well. If there is no room behind it, it is hers that goes back a little by itself, and on again.
- **And two of the town's own**, with her behind the one: out over the middle past a parked car, and the other already standing where it had meant to go. The other goes back.

*What was tried and left out,* because it made no difference in as many trips: holding back at the line for her, reckoning with her when somebody pulls out, keeping a longer queue, and not minding who is already beside the car.

| | stuck for over a minute | longest wait |
|---|---|---|
| before, 160 trips | 12 | 231 s |
| now, 640 trips | none | 12 s |

One trip in fifty takes longer than 72 seconds, 114 at the most, where 55 is usual: behind other cars, as one does.

**The lamps** were the other test. It had taken as long as it was given on a machine that was that much slower than usual. It and the one about the rain have twice the time now; no other of the 1,076 was above three quarters of its own.

## 134. A slow machine is not a fault

v128 was right and its check was red. One test of 1,075, the one of the grapes,
was stopped at its hundred and twentieth second, twice, on a machine that took
1.7 times as long over everything it was given. The push before it had been
stopped the same way at the lamps.

The times of 280 parts of fourteen pushes say what there is to expect. Against
the usual one of GitHub's machines the quickest takes 0.6 of the time and the
slowest 1.7. On the slowest, thirteen tests would have needed more than three
quarters of what they were given, and six of those more than nine tenths. So:

- every limit is now about twice what the slowest machine needs. A limit is for
  what hangs, and what hangs does so whatever the number is;
- `tests/near.js` says, in the log and beside the line on GitHub, which tests
  used more than 0.6 of their time. That is to be read before it is red;
- the twenty parts are cut so that they take equally long and not so that they
  hold equally many (`tools/parts.mjs`, `PWTEST_SHARD_WEIGHTS`). The third part
  was usually sixteen minutes and the fourth not five, and once the third was
  twelve seconds short of being cancelled. By the same times the longest is now
  eight and a half. That every test is in one part and in no more was counted.

Nothing of the game is changed by this, and no test asks for less than it did.

## 135. A house that grows keeps its nought

The house at number 7 was to be ten to fifteen square metres larger. Everything in it, two floors of furniture, every
wall, both stairs and most of a dozen tests, was measured from the middle of it; and a house that grows to one side has
another middle.

- **The nought stays where the furniture has it.** `SIDE` in `plot.js` says how far each wall is from it, `HOUSE.mid` where the middle
  is now. The outside is built from its middle, as before, and takes the difference off (`on()` in `nino7.js`). What stands in
  the middle of a room has not been touched; what stands at a wall that moved is put down inside `moved(x, z, …)`
  (`furnish.js`), by the numbers it always had.
- **Where it could grow was measured first**: to the left there is a metre to the fence, behind there are 90 cm between the
  stair and the garage. So it went to the street and to the right, and the drive was led round it: the middle of the car
  passes 1.2 m from the stair at the least, and is 0.85 m wide to each side.
- **The windows upstairs are one list** (`HOUSE.panes`), which the outside and the rooms are both built from, as the slits
  of the half cellar were already. There cannot be one inside that is not there outside.
- **A place that one can stand in is not yet one that one can be sent to.** The lane between the table and the couch was
  62 cm wide, and that is less than her way is looked for in (`ways.js`: cells of 20 cm, and 27 to each side of her). Touching
  the floor beyond it sent her to the nearest place there was a way to, and that was behind the wall, in the
  other hall. It had been so before the piano was put there. The two are 80 cm apart now, and a test sends her
  to every place on both floors with a hand's breadth to spare round it.
- **What is black needs something to shine.** Drawn flat, as all the furniture is, a black piano is a hole in the
  picture. It has a material of its own (`lacquer`), smooth enough for the lamp and the windows to be in it, and costs one
  more draw.
- **The number is on what it is on.** The 7 hung in the air before the narrow gate and stayed there when that opened. It
  is part of the left half of the wide gate now, and goes with it.

## 136. The streets as they are

Asked for: go on with houses, yards and gardens along the streets, and see in the street pictures how they look there.

- **What was wrong was counted before anything was drawn.** Both sides of every ordinary street, walked along in the plan:
  a house on 29 % of it, a garden with nobody living there on 29 %, and on 42 % nothing. Nobody had seen that, for from any one spot
  there was always something behind the emptiness. It came of a smallest size: nothing narrower than 10.8 metres or shallower than 13.2 was ever
  laid, so every bend, corner and short lane stayed grass. Now there are rounds for small plots and for strips down to 3.6 by 2.3 metres, and
  under 6 % is left. The town has some 350 homes instead of 247.
- **The commonest house was the one that was missing.** Two floors, render below and small red bricks above, white stones up the
  corners, a row of tall windows, a low roof of grey slate with a chimney in the middle, the stair outside. One sees it
  again and again in the street pictures. What had been built instead, all from descriptions, was what a book says is typical.
- **What makes a street look like a certain place is at its edge.** Between the tarmac and the fence there was a smooth green
  stripe, and one did not know what was wrong. There it is grit, then an open gutter of concrete with a slab before
  every gate, then grass, then a fence; a pole; a yellow gas pipe that steps over the gate. The gutter is ten kilometres, both sides
  counted, of two flat strips, a pale one and in it a dark one: nobody can tell that it has no depth. It breaks off before anything solid.
- **No two fences alike, out of six sorts**: river stones with a cap of cement, white iron on a low wall, sheet, pickets,
  concrete panels, a wall with a rail. A sort is a line in a table (`FENCES` in `khonihomes.js`); its gate goes with it.
- **Whitewash is not a thing but a height.** The trunks of the fruit trees are painted white as high as a brush goes, whatever the size
  of the tree. So it is not drawn on: the material of the wood is told that this one is limed, in a number that a colour
  never has (red + 2), and paints it white up to a metre over the ground.
- **The stripes on the road further off were the smoothing that did not smooth.** The dark that gathers in corners is worked out with a
  scatter, which is spread over sixteen dots after, of those on the same thing. The same thing was: nearly as far away. On a road
  seen from eye level the next row of dots is a metre further off, so nothing counted as the same and the scatter stayed, as
  bands eight dots apart that came along as one walked. Now what is asked is whether a dot is where the ground would be
  there: one over the depth goes evenly along anything flat, so its slope on both sides says where to expect it. Unevenness from row to
  row: 2.2 to 2.7 in a hundred before, 0.8 after; `steady.spec.js` measures it on five streets.
- **Room for the park** was made by moving the long comments of `scene.js` to `docs/SCENE_NOTES.md`, word for word, with a line and a number left where each
  of them was. They are sent to every telephone, and 71 KB of them were stories. The code is the same: compared with the comments taken out of both.
- **What fills every gap also fills those that are there for a reason.** Beans had been planted before the only door of two blocks of flats, and
  a fence stood across the gate of the old cemetery. Such places are now spoken for before the small rounds begin. And with a gate every
  few steps the camera came to stand inside gate posts; it now goes nearer until it is out of them.
- **Two that were older.** Whoever had said that they would wait for her at the gate was not there about one time in ten, for up to 45 seconds: when the
  people were made fewer by a tenth, they were counted among those of whom there may be fewer. And if the line dropped while the list of a shop was on its way,
  that shop had no list until the game was loaded again.

## 137. Khoni park

Asked for: Khoni park as it really is, to walk in, meet people, and enjoy birds and trees in summer.

- **From three sources, each for what it knows.** The open map knows where the walks run, where the basin is and the playground; the street
  pictures what the wall is made of and how the gate stands to the corner; the photographs that people have put online how it is to stand in it.
  No picture is in the game, nor a piece of one. Where they did not agree, the place a picture was taken from was put on the plan, and that settled it: the
  columned gate stood in our notes at the wrong end of the main road.
- **What makes it that park is five things**: twice four white columns with an arch between them, the tall block of dark stone with a bust, paving of
  large pale flags with sand between, a low wall of grey blocks with a railing, and trunks that are white as far up as one can reach.
  Everything else could be any park.
- **The height does it.** With the trees of the yards, six metres, it was a garden. The planes, spruces and limes are ten to fourteen; one stands among
  trunks, and what is green is overhead. And bare earth round the big ones, for under trees like that no grass grows.
- **The fence is a line, not eight sides of something.** Drawn once round (195 metres), and wherever a gate stands it is left open. A test floods the park from
  the monument, a foot at a time, with all gates but one shut in turn: so each of the eight lets one in by itself, and nothing else does.
- **People keep to the walks because there is nowhere else for them.** The web they walk on has points only on what is trodden, every 1.2 metres. To a bench or
  a game they cut across, as people do.
- **Birds are not decoration, they are a reason to walk slowly.** All of them are one mesh, some sixty at most: pigeons on the round and by the basin, sparrows
  under the benches, swallows over it from spring until autumn. A pigeon lets one come to within two and a half metres if one walks and to within four if one runs; if somebody
  only passes, it takes three steps aside. Then they all go up, once round, and come down where one is not. At dusk they are gone, in heavy rain too.
- **And something to do with them.** By the gate somebody sells sunflower seeds: to eat, or a glass of them to throw. They come from the
  whole park and walk round one's shoes, for as long as there are any.
- **What was wrong on the way.** The swings stood across a walk. The first bust had lapels that looked like a mask. Pigeons stood in one another
  and walked in under the steps, until they were told to make room and to go round. Paving looked like plain concrete in every first picture, for they had been taken before the surfaces were ready.
- **What it costs.** With simple graphics 69 draws and 59,000 triangles at most in the middle of it; with the ones in between 126 and 154,000, about what the bazaar
  costs. 11 KB more before the first picture.
- **Left out on purpose:** there is a real person's grave in that park. And the bust is of nobody in particular.

## 138. Where she stands, and where the car is

Asked for: to see where one stands and which way one is going while playing, and a point on the small map over the spot where the car is parked.

- **There had been an arrow, and nobody had seen it.** It was fourteen dots high, there was no name to any of it, and the car was a dot of seven,
  shown only for as long as it was within sixty metres: when one does not need it. What is there and not noticed is not there.
- **Three things say which way.** The arrow is half as large again; there is a light in front of it, as wide as one sees; and behind it are the
  dots of where she has been, forty metres back, so that it shows not only where she looks but that she is getting somewhere. Under
  the map it is said in words: the street, and one of eight ways. That does not waver on the line between two.
- **North is to the right, and an N says so.** The map lies as the picture lay that the town was traced from. To turn it
  with her was thought about: then the arrow would always point up, and it is by turning that it says anything.
- **The pin has its point on the spot** and a car in its head. Off the small map it leans out over the edge, on the side to go to, and under the
  map is how far. On the large one it is written on it, and so are you. At the wheel there is none, and none before one has been let
  in at one's own gate and knows that there is a car. On a telephone the map is round, and whatever waited in a corner of it could
  not be seen, since it has no corners: that goes for what the marks of the story and the bazaar did as well.
- **And out of town there is a map too**, of the country round Farm City: the same button, another sheet. The roads are called after where they go, and the
  houses are what one walks into (`SOLIDS`), so that there is no second list to keep right.
- **What it brought to light.** To touch the farm puts a sheet away, and with the sheet gone the map is there again, under the same finger: and was opened by it. The
  smaller map had it too, in fewer places. A touch that puts something away does only that now (`tests/sheets.spec.js`).
- **What it costs.** Two in a hundred of a telephone's picture, which is more than was given to it before (`tests/hand.spec.js`): thirteen at the most now, and not
  ten, and that only on the smallest and in the widest letters. With a slip under the map there as well, only which way and how far is written, and not the street: GitHub's
  letters are a little wider than ours, and there it was half of one in a hundred too much. Nothing before the first picture. The words under it are looked at four times a second and written only when they change.

## 139. A dog's head

Seen on the first picture of the park that was sharp enough: a dog came by with the muzzle of an anteater and a hook on its head.

- **From the eye to the end of the nose it was fourteen centimetres**, on a dog of fifty-six and thin at that. It is eleven now, and the muzzle is deeper where it leaves
  the skull (`tools/beasts/dog.py`; the other five in the file are the same to the last byte).
- **The hook was an ear.** It had been made as a strip facing straight forward and folded over its edge, so from the side it was
  a line with a bend in it. Now it faces forward and out, is hollow, and is folded over its own face, close to it. `tests/beasts.spec.js` measures both.
- **Two who said hello at once did so over each other** (`speech.js`). Whoever is second keeps it to themselves.
- **Pigeons that had been fed stood at the gate for good.** With the seeds gone, whoever of them was away from its own round had nowhere it was
  allowed to walk to, and stood there until somebody walked in among them: twenty-three of them, in one run of three for four minutes. The nine at the church, too far off to have been
  called, set out for the seeds on foot, and got stuck on the way. Now only those that saw it come down come for it (`birds.js`), and when there is none left they are
  home inside half a minute. The test for it had passed because usually somebody did walk in among them; now nobody does in it.

## 140. A picture a second

GitHub's check of v133 failed in one place, twice running: `tests/shoulder.spec.js`, where the camera is to come down behind her when she first walks. Here it never failed.

- **More than three metres between two pictures was taken for a jump**, off a bus or out at a door, and not for walking. On a machine that draws one picture a second she goes four and
  more, so by that rule she never walked at all, and the camera stayed up over the garden for good. How far may be on foot is now worked out from how long ago the last picture was
  (`comeDown` in `scene.js`). With pictures 1.1 seconds apart it failed four times out of four before, and does not now.
- The same slowness had a test of the stick measure nought metres in eight tenths of a second, in which there had been no picture. It waits for two.
- What a failed part of GitHub's check leaves behind (the page as it was, and a trace of the second try) is kept now. It had been looked for in a folder that is never made.

## 141. Two doors more, and two marks on the map

Three things asked for with a coloured finger on a picture: a door and the compotes in the half basement, a door, a couch and books upstairs, and on the map where the house and the bazaar are.

- **A door is drawn where something stands.** Both were: in the kitchen's wall behind the shelves, and upstairs behind the sideboard with the radio. So the plan is the wall first
  (`HOUSE.walls` in `plot.js`, which the walls, what she walks into, the way she finds and the tests are all made from) and then the furniture, piece by piece, with room for somebody
  before each door measured and not guessed (`docs/HOUSE_PLAN.md` has the whole list).
- **The couch is shorter than it was.** Along the wall it was asked for there are 2.2 metres between the bedroom's door and the wall to the front hall, and the way in from there comes in right behind it.
  At its old length she would have had forty centimetres to get by. At 1.52 metres she has sixty.
- **One bookcase had been built by hand, plank by plank.** Now it is something that can be put up anywhere, as wide and as high as there is room, and no two have the same books (`bookcase` in `furnish.js`).
- **The two marks are drawn, and not written.** An orange disc with a house on it, a green one with a stall. The little map is ninety pixels across, and a word would cover what it is about.
  Opened out there is room, and it says "Farm house" and "Bazaar". What was written there before, "No. 7" and "Bazaar", is gone.
- **At the edge there is a crowd.** From the station the house, the bazaar and the car are all the same way, one behind the other. Each mark goes round the rim until it is clear of the pin of the car, the letter for
  north and the other one. The first try gave up after 16 steps of a tenth of a radian, and at the station the bazaar was under the car. It has 28.
- **Where an errand is at one of the two it is not marked twice**: there is a ring in the errand's red round the disc.

## 142. What the streets are called

"Add real street names instead of lane one, two, three." Seven streets had a number for a name because neither the first pictures of the map nor the open street map has one for them. Google's has.
Where each name is from is in `docs/STREETS_PLAN.md`.

- **A name on a map is a point.** The nearest street to it is not always the one that is meant: Pushkin Street, which this town does not have, is nearest to a cross road that has no name. So the points were
  laid on the open street map, by the number of the way there, and only then on this town's.
- **More names, and the signs got in their way.** The one street that nobody would want to miss, the one behind the farm house, was the one that did not get its name on the map: "Farm house" was written
  across it. What is said of the house, the car and the bazaar now is over what it is about, one over the other when the car is at home, and the names keep clear of all three
  (`signs` in `townmap.js`). Hers is written first, then the one behind it, then the main road, and then everything else.
- **Eighteen are ours still**, and are called after the street that they leave.

## 143. Gegia Street

"Noticed that there are no houses on Gegia Street." There were six, among maize. The plots of the town are laid by a rule, and the rule says that on three plots in ten nobody lives. On most streets
that is right, and on this one it fell so that four of the ten large ones were fields, two of them side by side just past the first house. What it is like there is in `docs/PARK_PLAN.md`.

- **By hand, and last.** Its houses are written down one by one, what they are built of, what fence and which trees (`GEGIA` in `khonisites.js`). They are put in after everything else has been laid. The rule
  throws dice, and one plot more on this street would have moved every garden that is laid after it, all over the town.
- **Inside of a bend gardens meet at the back.** Square plots side by side along a curve overlap behind. They were made less deep where it bends most, and the houses there stand nearer to the middle of theirs.
- **The edge of the town cuts the last ones.** At the far end the street runs out at a slant, and behind the last house on the left there are two and a half metres. It is the smallest plot, and its door
  is still on this side of the edge.
- **The boys came in through the fence.** And whoever sat down on the bench there came through the back of it. A place belongs to the nearest point of the walks, and from there one goes straight to it.
  That is right for a bench by a pavement. The ground here has a fence round it and one narrow gate, so it has a way of its own now, in at the gate and as far as the middle (`ways`, laid in `walks.js`
  as the one through the covered bazaar is). A test about the bazaar found it, because it asks for every place in town whether the way to it is free.
- **A stranger's car before her wall.** Cars at the kerb are left there by dice too, and with other gardens the dice fell so that a red one stood in the middle of the view of number 7. Along her own wall
  nobody leaves one now (`free` in `khoni.js`). The dice are thrown all the same, and all the others stand where they stood.

Three tests had asked for the wrong thing. One counted red dots for the roof, and a red car is red. One took a wall for spotted because the couch that stands along it now shades it (§116): it asks for dots
as pale as the sides are. And one counted the roses in a picture of 80 dots by 60, where the wind alone made 122 of them or 147. It counts in the whole picture.

And a fourth lived on that luck. The test of who is in the way of her car (§133) wants one parked in St. Nino Street, and took whichever the dice had left there. Now they leave none, and it had nothing
to stand her beside. It brings its own. With that, every fault it is there for was put back once more, and one of the twelve went by unseen: a dog that gets out on the side where the parked car is. It had
been put so close to that car that it could not go there if it wanted to. It stands nearer the middle now, and all twelve are noticed.

## 144. A dog in the street, petted

"Add possibilities to pet dogs in the street." There are always one or two of them loose (`strays.js`). Going up to one brings the button *🐕 Pet the dog*, and a touch on the dog itself is as good:
she goes to it, and after it, if it has not waited.

- **It is two of them doing something.** She gets down on one knee. It turns to her where it stands and comes as near as her hand is long. Every other dog sits down for it. It looks up, and its tail goes. After
  4.6 seconds she gets up again, and it goes along with her for a while, from 14 seconds to half a minute, and then has something else to do.
- **The hand goes to the dog.** Both of them move, neither is the same size as the next, and the ground of a street is not a stage. An arm that was only played went through its muzzle or stroked the air over
  it. So the dog says where the hand is to be, between its ears and its neck and back again, and the arm is steered there, shoulder, roll and elbow, by what is still missing (`REACH` in `bodies.js`). It is
  within 6 cm nearly always. She does not face the dog but a third of a radian past it. That way it is at her right hand and not at her chest.
- **One wants to see it.** The camera behind her sees a back. It comes round to the side as it does when she talks to somebody (`besideThem` in `scene.js`), and keeps a little off, so that both of them are in the picture.
- **Everything else goes on.** The stick gets her up at once. A car coming gets the dog out of the way, petted or not: what is held to be petted does not hold up the traffic. What she carries is put down
  beside her for as long. A cow is not a dog.
- **On simple graphics** there is a doll of one piece, and no arm to steer. It bends down as it does for picking something up.

What was wrong on the way there: a dog left over from the last case of a test was counted as the next one's. And of thirteen faults put in on purpose two went by unseen. One was that the camera stays where it is:
the test had put the dog so far to the left that the camera was beside her already. The other was that she does not go after a dog that has walked on: the test's dog had not. Both are asked properly now.

## 145. Half a balcony, two steps down

"The basement area, entrance below the entrance of the second floor has to be half balcony. With 1-2 steps, below ground." In front and behind the landing goes on as a balcony, and under it is another, half in the
ground: a stone floor 37 cm down, a low wall with geraniums on it, white posts, a bench in front and a barrel behind, a lamp under each, and the plank door.

- **The ground had to be dug.** Everything in the town lies on one flat meadow with the yards laid over it a hand higher, and nothing in it had ever been below nought. `pits` in `plot.js` says what is dug out.
  Whatever is laid on the ground is cut round that as it is laid (`around` in `blocks.js`), and the meadow under it once, when it is made (`dugOut` in `squares.js`). It costs nothing after that.
- **Two floors in one place.** So far there was one height for each spot of the ground. Under a balcony there are two, and which of them is hers cannot be told from where she is, only from how she came. So that
  is kept (`trod` in `nino7.js`): out from under it she is up if she is on the stair, and there it stays as it was. What is in the way is asked for whoever is above or for whoever is below. The rail goes
  on over the steps for the one, and the side of the stair is a wall for the other.
- **She finds the way.** Sent from one to the other she goes out, round, and by the stair, in two legs with the stair's foot between them. A touch on a door goes to the floor that door is on.
- **She is to be seen there.** The camera had been let through the stairs, because nobody could ever stand behind them. They are in its way now, three treads at a time. The great tree by the path has been
  cut back where its lowest boughs hung over the steps and into the balcony, and two roses on stems have moved to the side.

What was wrong on the way there: the camera stood on the far side of the stair with her hidden behind it. With the stairs in its way it turned to the one side where there was room, and that was the inside of the
tree. And the first test of the floor behind the house measured sixty metres down: what is not in the picture is not drawn, and a floor that is not drawn is not there.

## 146. The soldier's and Zurab's, after two photographs

Two photographs, and: "Rebuild their houses, make it possible to enter their houses and add stories." The photographs were looked at for how the two places are laid out and are not in the game. Nor is
anybody's number plate, and the people are the same made-up ones as before. The neighbour with the long table is called Zurab since then, because that is what he was asked to be called. Further up in this book he is
still Shalva, and in a saved game he goes on under his old key, so that nobody has to get to know him again.

- **Outside** (`across.js`). The soldier's: brick over white blocks with a slate hip roof, a yard paved in pale slabs, a white iron stair up to a white balcony and the front door on it, the small yellow house at the
  back, an arch of vine between the two, and beside the bed of box and roses the white car with its boot open and a crate in it, away from the gate. Zurab's: a concrete drive with a car on it, a house on a
  garage, a stair along the wall to a landing with a small tin gable over the door, a tall palm, and what one would expect under the vines.
- **One gets in upstairs.** The stair is walked, tread by tread, and there is nothing to knock at from under it. What was built for the half balconies did for that: which of two heights is hers depends on how she
  came. She finds the way herself when she is sent.
- **Inside** (`athome.js`). Both rooms are half as large again as they were, with windows on two sides. At Merab's there are the box from the army, a map with a red thread on it, a list of who does what, the heights of
  two children on the wall, and boots by size, toes to the wall. At Zurab's, a table for as many as come, horns, jugs, a list of toasts, and a hatch in the floor. What can be looked at says something, and all of it can be got to.
- **What they tell** (`yarns.js`). Ten tales of the army, in none of which is anybody hurt or anybody against anybody: they are about rain, fog, boots, soup and a goat. And eight toasts. A tale comes in three bits, and
  after each whoever is listening says something, as one does; then there is another, or there is not. Indoors, where one sits, it is on a card in one piece. Nobody hears one twice who has not heard them all.
- **Zurab asks, and does not press.** From eleven till six, when it is dry, once a day: a glass, a lemonade, or not now, and he is as pleased with each. The first two cost an hour. After a glass nobody drives for
  three. In the evening there is a chair at his table as before.
- **They call out** to whoever goes past on foot, once a day each, and not to somebody who has been asked already. As far as the other side of the street: from one o'clock on Zurab sits at his table, and that is fifteen metres from it, where nine were as far as he was heard at first. And only when he is in the picture and there is a bubble free for it. Three can be said at once, and with three saying good day his call was lost, and gone for the day.

What was wrong on the way there: the curtains hung over the map and the list of duties, and Zurab's table had an eleventh chair at the end nobody could get past, so that the horns, the clock and the hatch were
out of reach. A test that puts her in front of a thing does not notice that she could never have walked there; it walks now. And the screen went dark for the hour with him in the middle of a toast. It waits until one has read it. And the bars of Zurab's stair and of both gates were as thin as such bars are, 2.2 cm, and so were gone from the picture of a plain telephone before one had got across the road. They are 3.4 now. The bed under the soldier's windows was three lumps of leaf on every machine, and beside roses that have twigs one saw it: where there are twigs to be had it is planted now, as the rest of the street is.

The two houses are in the first picture, and with them what has to come before it was over its limit of 1,030,000 bytes by four thousand. How animals go about on four legs was in there as well (`beasts.js`,
`paces.js`), though the animals themselves only ever came afterwards. That is fetched with them now, and it is 1,017,520.

## 147. In at a door, however few pictures there are

GitHub's machines are of several speeds, and on the slowest of them she did not get into the
Bakery, nor the second time into the Pharmacy. Both were so for whoever plays as well.

- **The bend.** She goes where she faces (§103), so whoever is sent back the way they came walks a
  small bend. It was reckoned out for as long as a picture took, and only then was it seen what was
  in the way. At a second and a half to a picture she came out of the bend 41 cm to the side of a
  door that is 40 to either side, and stood against the wall for as long as anybody pushed. With the
  stick she goes in pieces of a tenth of a second now, as she did already when sent somewhere.
- **The way in stays the way in.** The Pharmacy is across the street and its room is seen from the
  other side, so what was towards the door outside is towards the door again inside: in, round, and
  out into the road, with the stick never moved. Her own house has had an answer to that since it could be
  gone into (what the stick meant at the door it means until it is let go of or turned). It is
  every door's now, in and out. What is kept is the way with regard to the door: a street in Khoni runs
  as it likes and its rooms all lie one way, and the first go at this had her walk into the Bread Oven
  askew and lean on the wall beside the way out. Five tests said so.

Tried at six doors, from seven ways of facing, at five lengths of picture from a twentieth of a second
to three, and held on to for twelve seconds: 47 of the 210 went wrong, and none does.

Three tests counted pictures where they meant time: how many steps of a stair she was seen on, how often
a hand was measured on a dog's head, and how long it takes to walk up to twice two hundred and forty places. They ask for as many as a slow machine has, or go by her steps and not by the pictures of them, and from square in front of a door: with a picture or two in between the camera swings, and she comes out again half a metre beside it.

## 148. A little beside the door

With a thumb on a telephone nobody stands exactly before a door. Whoever was further along than its post stood
against the wall for as long as they pushed. Now she goes the last bit by herself: along the wall, as anybody
would, and in.

- **When.** The stick is towards the door, something stops her, and she is no more than half a metre from its
  post. Not where the stick is turned away from the door, for then she is going past it; and not from further
  along, for that is a shop's window, and there is something to see in it.
- **Out of a room** it is nine tenths. There is nothing else to go to on that wall, it is behind whoever looks,
  and turning round to it takes her up to a third of a metre along it. What stands next to the door counts as
  the wall: a coat stand, a crate, a sack of feed.
- **The camera** does not come round after her for that: half a second along a wall is less than it takes notice
  of (measured: not by a hundredth of a radian, in and at a door that is shut), so the stick goes on meaning what it did.
- **Where.** The shops of Farm City, every door in Khoni, the four of her own house, and the doorways between
  its rooms. At Zhuzhuna's the wall is a hand's breadth further in than what one knocks at, and from there
  one did not get in at all.

Where there are steps up to a door with a rail or a wall down each side, one has to go to the foot of them: who
stands beside a stair is not beside a door. And at the Pharmacy in Farm City the light of the crossing stands before
one of the posts, and is to be gone round.

The list of the doorways was called `ways` at first, and that is what the house keeps its own map under, which is
made when it is first asked for: with something there already it was never made, and nobody could be sent anywhere
in the house with a finger. Seventeen tests of the house and of whole days found that before it was let out. The
new ones had not: they only push.

## 149. The minibus is let in

One wait in some thousands at the bus station was eighty seconds long, and a test said so. Nearly all of the long ones
were the same: the minibus is there, one sees it, and it stands at the last junction before the station for half a
minute, letting one car after another go by. Whoever has stood at a junction for twenty-five seconds is let in by the
next one that comes; a minibus is now let in after ten, as people do.

Measured at the station, side by side, 755 waits before and 760 after: longer than three quarters of a minute it was
17 times, and is 6 times; half of all waits are sixteen seconds or less, as they were. The longest of those
left, 62 seconds, was a cow in the road, and she is not asked to hurry. There is no test of the rule by itself, for whether a minibus meets a
queue there is chance; the one of the waits no longer counts the time somebody, or something, stands before it.

## 150. Sent somewhere, she gets there

The first walk of the game is from the bus station to number 7, by a touch on the slip. About once in seventy-five
she stopped for good at the corner of St. Nino Street, forty metres short of it, and nothing was said. GitHub's check had
it once, as a day on a telephone that did not go on, and it looked like a slow machine. It was not one.

- **Between a car and a lamp.** A car had stopped beside her there for a cow, and the lamp was on her other side. What
  was free to stand on was as wide as a hand, and the way round was looked for from there and ended there. It is now
  looked for again from the next place that is free, if that is not behind something. With the car put where it
  was, she stood there for good before, and is past it now.
- **She waits.** After three and a half seconds of something in her way she gave up. For what will go on again, or
  get up, she now stands, on both feet, looks again for a way round every second or so, and gives it half a minute.
- **A gate that is shut is come up to.** The mark was in the middle of the small gate, for which she has no key yet, and
  she leant on it for six tenths of a second, every time. Now she stops in front of it, as at anybody's.

Since then: over the crossing with the traffic there is, 1,043 times, and all the way from the station, 114 times, and
she was at the gate each time. It was three in 226 before, so the last number by itself would not say much; the car put
by the lamp does.

## 151. Hair that hangs

Her ponytail was a piece of her head: it stood out behind her like a handle whether she ran or stood, and so did the long
hair of people in the street. Now it hangs from where it is tied, and comes along after.

- **One weight on a thread** to each head (`hair.js`). It knows nothing of walking: where it would hang is asked of the
  bones as they are in this picture, and it is late getting there, goes past, and comes back. Out of that come, without
  being written anywhere: five centimetres from side to side as she walks, ten behind her as she runs, out on a turn,
  up as she gets down to a bed of carrots, and a swing or two after she has stopped.
- **Three ways to hang**, told apart by how far down it comes: a ponytail, hair cut at the chin, which hardly
  moves, and long hair, which lies on a back. A man's ends at his ears, and does not.
- **It does not go into her**: it is held where her neck and her back are, and never gets longer.
- **The wind is in it** out of doors, and not in a room.
- **Everybody's**, within nine metres; further off it cannot be seen. It goes in three numbers that were lying
  empty beside the colours, so nothing more is drawn for it, and the doll that is there without a graphics card has the same
  on its one stick. That stick had been half in her neck all along.
- On a slow machine her hair thought her three times as fast as she was: her legs are never moved by more than a tenth of a
  second at once. It is told how long it really was. And with one picture in a second she is further on in each than hair
  that is put down somewhere else with her would go along with: it knows now how fast anybody can run.

## 152. The piano is played

One goes up to it, sits down, and there are keys along the bottom of the picture: ten on a telephone, twenty on a
table. They are touched with as many fingers as one likes, or played with the letters where a piano's keys would be.

- **Seven tunes.** One listens to them, and then it is she who plays; or learns them, and then the key that comes
  next is lit, and the left hand waits for whoever is looking for it. No wrong note is counted, and there is no clock. What
  has been learnt has a tick, and is kept.
- **Whose they are.** One is a French song from before 1761; Petzold, Beethoven and Satie have been dead for more than a
  hundred years; and two were made for here, a waltz and a slow one in three voices. A well-known song from here is
  missing: its notes could not be looked up, and they were not guessed at.
- **Nothing is a recording.** A string is added up out of its overtones, each a little sharper than it should be and each
  gone sooner than the one below, with the knock of the hammer before it; once for every third key, in two to thirty
  thousandths of a second, before it is needed. Measured, since nobody here could listen to it: less than four
  hundredths of a half tone out between the E of the big octave and the one two above the middle, and no tune louder than three quarters of what there is room for.
- **Her hands are where the notes are**, within a few centimetres, and go down on them; the key goes dark in the room as well.
  The doll's arms are two lengths and a bend, and that has one answer.
- **The camera** comes down over her left shoulder. Over the right one it was in the wardrobe.
- **It is heard.** Whoever is spoken to that day, or the day after, has something to say about it.
- None of it is in the first picture: it comes when somebody is first within a metre of the stool, and where it cannot, she sits
  there and is told.

## 153. A step, and not a click

She clicked along the street, and it was said to us. Measured, it was so: each step was a knock of a hundred and thirty hertz and a
hiss at thirteen hundred over in a thirtieth of a second, more than a quarter of all there was of it lay above two thousand hertz, and a
room gave back four times as much as she had made in it.

- **What a step is** (`steps.js`). A heel on a sole that gives, short and low and with hardly a note to it; the rest of the
  sole a tenth of a second later, softer; the rub along the ground between the two; and, where the ground is loose, so many
  stones, stalks or crumbs giving way as the weight comes on them, most too small to hear by themselves. The tenth of a second
  is from a study of steps in buildings. The rest is measured against what it ought to be, octave by octave, and not by ear:
  nobody here could listen to it.
- **Eleven grounds**, each with its own numbers. On asphalt two hundredths of it are now above two thousand hertz, and on gravel a quarter, for
  there it is the stones. What is left for a telephone, which has nothing below four hundred, is enough to tell them apart by.
- **Walking, running, stairs.** At a run the rest of the foot is there almost with the heel; on a stair it is the ball
  of the foot that comes first. Put down softly it is not only less, it is duller. Six of each are worked out, one at a time
  while she walks, and never the same one twice running.
- **When.** It was heard with the picture after the foot was down, which at fifteen pictures a second is anything up to seven
  hundredths of a second late, and never equally so: an even walk limped. Now it is looked ahead as far as the next picture,
  and said how soon it will be. In the street, at sixteen pictures a second, one step followed the other to within a hundredth of a second of its time.
- **What comes back** is a good deal less: in a room between half as much and as much again, and in a street a quarter of what it was.
- Ten faults were put in on purpose. Nine were noticed at once, and the tenth, the echo of a church, after its test had been made stricter.

## 154. Something in the pan

There had been a kitchen for weeks, with flour on the table and a gas oven, and all she could do there was to look at it. Now what she has grown
is cooked in it: seven dishes, each with three or four things to do. What it is to become is in `docs/COOKING_PLAN.md`.

- **One button.** Cut, knead, hold to stir, and take it off in time. It is as wide as the screen and the space bar does as well. There is a
  light part on the bar for when it is right, and the button turns green; but it can be seen in the pan as well, and heard.
- **Nothing to lose.** What goes in is gone when the dish is done, and not before. Golden makes three, all right makes two, black makes one.
- **Two places.** The table and the ring that was free, a metre from each other. She goes over on her own feet, and the
  picture only has to turn: over her left shoulder at the table, and over the right one at the gas, for on the other side there is a wall.
- **Her arm was before the pan**, just where one had to look whether it was done. What fries she now stands beside, with the spoon in her hand,
  and reaches over only to turn it.
- **The simple figure knelt.** It had only ever had a place to sit down at. Its hands are worked out as those at the piano are, and
  that is in a module of its own now (`reach.js`).
- **Heard**: a knife, dough, fat and water, worked out as all the rest is, and measured: each within three decibels of a step on the tiles, but for what fries, which is
  a little above it, as it is the one thing that has to be listened to.
- **And then it is given, or sold.** Each of the five who ask about what is in her bag has a word of their own about each of the seven, and a way of
  saying thank you: a fence looked after, two evenings without a hammer, a week in which nothing was seen. Nestan's are about how it is
  done, and she is right. The day after, the whole road has smelt it. At the bazaar it goes after the harvest, the dearest first, and six a day,
  for then they have all eaten. Done well it brings half as much again as what went into it would have, done badly about half of it.
- Twenty-four faults were put in on purpose. Twenty-one were noticed at once, and the other three when their tests had been made stricter: a camera on the wrong
  side of her, a pan that could not be heard, and the simple figure on its knees again.
- None of it is in the first picture but the seven lines of what may be in the bag, and what it takes to sell it.

## 155. For the winter

There were nine fruit trees in the yard whose fruit could be seen and not had, and a shelf of preserves that nobody had made. Now the one goes on to the other.

- **Picking is done with the arm.** Up into the tree three times, with a bowl in the other hand that fills, and it is over in three seconds. Each tree
  once a day, and only when there is something on it to be seen: cherries and plums in summer, quinces in autumn, persimmons into the snow.
- **The tree stood before her**, between her and the lens. So the picture comes round to her side, as it does for a dog.
- **Six things in jars**, at the same table and the same gas: stoned, stirred, taken off in time, and then filled, jar by jar, with a
  lid on. What is dried is packed and not poured, and sounds like it.
- **The shelf had been full of other people’s jars.** Of its four boards the upper two are hers now: thirty-six places, each sort its own two columns, and
  there is as much on them as she has put there.
- **A place to go back to.** At the shelf there is a list, by the sort: down with one into the bag, or all of them back up. With nothing there it
  says what grows when. In winter the bazaar pays three fifths more for a jar, and the neighbours each have a word about each.
- **Trees could not be touched.** A finger on one did nothing, or sent her to a bed of cucumbers: whether a thing is in sight was asked as
  it is for the camera, with room to spare, and a crown hid its own trunk. For a tree it is the line by itself now, past leaves and posts, up to a house or a wall.
- **The dog was petted from behind** on a machine with one picture every two seconds (GitHub’s, and it failed the check of v148). The camera came
  round by so much a picture; now it is by the clock, and it has come round after one.
- The button had a speech bubble on it at the stove. There is a pot on it now, and two cherries at a tree.
- Comments are sent to the telephone as well. The long ones out of the two largest files are in `docs/SCENE_NOTES.md` and `docs/SCRIPT_NOTES.md` now, twelve
  kilobytes of them, which is more than all of this has cost the first picture.

## 156. New Year, in the street

On Khoni’s own clock the game has the date that there is outside, and on the second of January nobody in it had heard of New Year. What is up
now is up from the twentieth of December to the nineteenth of January, and on the quick clock in the week that is winter (`docs/NEWYEAR_PLAN.md`, `newyear.js`).

- **A fir in the park**, seven and a half metres of it, in a red box with parcels round it. Where it stands nothing stood: it was looked for among the trees that there
  are, two and a half metres from every path. The rest of the year there is grass there, and one walks over it.
- **Three thousand lamps, and one thing to draw.** Each is a point that is as large as a bead would be from there; lit, there is as much again of glow round it, and
  from far off, where it is smaller than a dot of the picture, it is fainter and not smaller. So they do not flicker as one walks, and a string of them over a dark road is one still
  from the far end of it. By day they are glass: one sees what colour they are, and that they are off.
- **Over the main road from lamp to lamp**, and a star under every arm. None of it lower than four metres, which is what a bus is asking. In the centre the lamps belong to five
  different stretches of road, and the strings stopped at the end of each, which was just where the shops are; they go on now where there is nothing but road between.
- **The shaved tree**, the *chichilaki*. Each round of shavings hangs by its upper end, goes out, over and down, and is curled up at the last third.
  Eldar has them for sale by his walnuts. Hers stands in the long room between the piano and the cupboard, and one goes round it.
- **A string for the balcony**, from Nunu. It is taken down with the rest and is there again the next winter: it was bought once.
- **Everybody says it.** გილოცავთ ახალ წელს on the eve from five o’clock and for two days, შობას on the seventh, and ძველით ახალ წელს on the thirteenth and the day after.
- In simple graphics the fir had a bare trunk up to where its boughs began, like those in the woods. It has four skirts now, the lowest at the height of her knees; and the glow is half of
  what it is in the good one, as there is nothing there that keeps it from running to white.
- It costs four draws and five thousand triangles at the most, all of it, and the first picture nothing.

## 157. Midnight

Step 2 of `docs/NEWYEAR_PLAN.md`: `midnight.js`, which is when they go up, from where, and the ones that are hers; and `fireworks.js`, which is what they look like.

- **When.** From six on New Year’s Eve there is one now and then out of somebody’s yard, and oftener towards twelve. At twelve everybody at once; then a steady show, a finale of it in which they
  come three times as thick, and until three somebody who has found another one. The same on the night of the thirteenth of January, by the old calendar. On Khoni’s clock the show is twelve minutes
  long, on the quick one a minute and a half.
- **From where.** From behind houses thirty to a hundred and twenty metres off, and from four places on the grass of the park where no path goes. Four in five of them are where the picture is looking.
- **What one is.** Settled the moment that it is lit: where it bursts, and where each spark is at any time after that, which is a sum the card does. There are five sorts of them: round, weeping, a ring, a palm,
  and the one that crackles. All of them that are up at once are one thing to draw, and 0.007 milliseconds of work in a picture.
- **Seen, and then heard:** a third of a second for every hundred metres. A dog that is near it has its opinion.
- **The snow is lit by it**, and the houses, in its colour. At the end of the show there are three of them in a second and now and then five, and a whole picture that goes light and dark as often as that is dangerous for
  some people. So whatever goes up, the light on the ground changes no oftener than twice in a second; and where the device has been asked for less movement there is none of it, and the camera stays where it is.
- **Nobody goes home.** On the eve the streets stay as full as at half past eight until the show is over, the windows stay lit, and whoever is near her at twelve puts a hand up.
- **Hers.** Three in a box from Zaur’s kiosk for thirty. After dark and with nothing else in reach there is *Light a rocket*. She stands it up, gets down to it, lights it at arm’s length, and then she goes:
  three and a half metres back, turns round, and the picture goes up with it. Not in the road, not under a roof or a tree, not with somebody standing there, and not where there is no way back from it;
  and it is said which it was. Until the match is at it she can walk off, and has it still.
- **What was wrong first.** They were put into the farm’s picture instead of the town’s: the snow was red and green, and there was nothing in the sky. Of several lit between two pictures the card was told of the last.
  The sparks were smaller than a dot of the screen and fell between the dots. She had the thing going up while she was still turning round, so the fuse is a second longer. And in simple graphics she was down and up
  again in half a second, as she is for a carrot.
- It costs the first picture nothing: both files are sent for on the evening that they are wanted, or when she has one in her bag.
- **Not done:** whether it sounds right has been worked out and not listened to. And what there really is over Khoni at twelve was nowhere to be read: that there are fireworks at New Year, and again at the old one, was.

## Verified, not assumed

Everything above was checked before it was written:

- Every named asset was downloaded and its glTF JSON parsed for meshes, nodes,
  skins and animation clips.
- Nature Kit props, Cube Pets animals and a character were rendered together in
  one scene to confirm the kits read as a single visual language. They do.
- The character was rendered in bind pose, `idle` and `walk`, beside a
  known-good control, which is how `mini-characters` was caught and
  `blocky-characters` chosen.
- Sizes are measured bounding boxes, not estimates. The shortlist total is
  measured `content-length`, not a guess.
- Sky.js's need for tone mapping, and tone mapping's effect on the existing
  lighting, were both found by screenshot before being written down here —
  the first from a render that was visibly wrong, the second from an exposure
  sweep (0.5 to 2.4) that showed night staying black regardless, which is what
  ruled out "just raise the exposure" as a fix.
- The full test suite (237 tests, including every walk-queue and interaction
  test) passes unchanged with the new terrain and sky in place, and a 4-worker
  contention stress run was compared against a clean pre-step-3 baseline
  rather than assumed safe — both show the same pre-existing flakiness in the
  same two tests, not a new one.
- Step 4's claim that the composer leaves the existing image alone is a pixel
  comparison against a step-3 baseline at midday, dusk and midnight, not an
  argument from how the passes are wired.
- The 21%-versus-59% figures that rule the camera out are projected from the
  live camera through `Vector3.project`, and the 44px floor they run into is
  the measured button size at a 390px viewport — neither is an estimate.
- The AO tuning was found by rendering `SSAOPass`'s own AO buffer rather than
  inferring it from the composited frame, which is what showed the first
  attempt producing no occlusion at all.
- Every screenshot comparing one setting against another pins
  `state.dayElapsedMs` immediately before the shutter. An earlier round did
  not, and the in-game clock moving a few seconds between shots read
  convincingly as "this effect darkened everything".
- `InstancedMesh.computeBoundingSphere()` was confirmed to exist on this
  build's vendored three.js — not assumed present from a version number —
  by constructing one in the running page and checking the method directly,
  before any code was written to depend on it.
- The multi-primitive transform risk in step 8's foliage (a tree's trunk and
  canopy each needing their own `InstancedMesh`, and so a fresh random
  rotation per primitive instead of per point would have drawn them coming
  apart) was caught by reading the code while writing it, before it was ever
  run broken — there is no before-screenshot of a farm full of split trees,
  because the fix went in ahead of the first render. What was checked by
  screenshot afterward is that the fringe renders correctly at all, not that
  a bug it never shipped with used to be visible.
- Every claim in §17 about how the pond looks is a render, not an intention.
  The sunk bowl being invisible behind the terrain sheet, the farmhouse
  covering the north-west site, the dusk banding, the night glow and the
  missing glint were each found by looking at a screenshot of the thing, at
  midday, dusk and midnight, with `state.dayElapsedMs` pinned before each
  shutter. Every one of them was a design that read fine in the code.
- The pond's neighbours — the path spine, the branch out to the pasture gate,
  her spawn point, and each prop within reach of the water — were checked as
  arithmetic against the pond's own edge function, not judged from the
  screenshot, because a prop half in the water at one camera angle is out of
  frame at another.
- The step 8 CI failure was checked against a clean pre-step-8 tree before it
  was attributed to step 8 — the same failure there ruled step 8 out as the
  cause before any fix was written. The fix was then measured, not assumed
  effective: the targeted pair at 2 of 12, then 12 of 12; the full suite at
  4-worker contention before and after, not just after.
- Every Cube Pets model's material structure — one shared "colormap" per
  model, not one per mesh — was read out of the glTF JSON directly rather
  than assumed from how the kit's other models (props, the terrain) happened
  to be authored, before the per-instance cloning in §18 was written to rely
  on it.
- The `animalIntent` bug in §18 was traced to the exact commit that
  introduced it with `git log -S` against the offending line, rather than
  assumed to belong to whichever step happened to be shipping when it was
  found — it predates step 10 by four steps, and the record above says so.
- The animal-roaming tests were not trusted at their first green run. Each
  new test in §18 was repeated 8-12 times, at the default two workers, before
  being called reliable — which is what caught both the moving-target chase
  overshooting its target and the Node-side round-trip gap that occasionally
  let a still-roaming cow drift back out of reach between one check and the
  next, neither of which showed up on a single pass.
- `fantasy-town/stall` and `stall-green` were both fetched and their glTF
  JSON read for a real bounding box before either was judged — `stall` at
  0.365 units tall is table-height, not a stall, and `stall-green` at 1.24
  units is — rather than assuming a plausible-sounding filename meant a
  complete model the way `windmill` turned out not to.
- §19's own crop-stage test found a real timing bug in itself before it ever
  reached this document: fixtures written with secondsAgo, resolved at page
  boot, put wheat's 5.25-second seedling window up against this sandbox's
  own page-load and asset-fetch overhead, and lost a plot to the next stage
  over on the very first run. Fixed by writing state.plots directly, in the
  page's own clock, immediately before each check, rather than by widening
  the margin and hoping — confirmed with five repeats, not one green run.

- Step 12 changed nothing until the thing it was sent to fix had been
  measured: the tile face drawn in the sky is a screenshot, the twenty-one
  focusable controls are a count off the live page, and the 2.87 units of
  walking under a held arrow with a plot button focused is a reading, not an
  estimate. The same probe re-run afterwards is what says they are fixed —
  0.000 units, one Tab into the grid and one Tab out of it.
- The selection marker's two dead ends in §20 were established the same way,
  and the second one only by drawing it in hot magenta at full opacity: a
  flat marker that could not be seen might have been a marker that was never
  drawn, and those two have entirely different fixes. It was being drawn.

- §5's "seasons come free" claim was checked against the pinned Kenney
  mirror before step 13 built anything on it, not after: every candidate
  tree variant URL was fetched directly, which is what found the pines
  shipping neither `_dark` nor `_fall` nor `_snow` while `tree_default` and
  `tree_detailed` shipped both of the first two. The orchard's scope in §21
  follows from that fetch, not from the table it corrects.
- Screenshots at midday, for spring, summer, autumn, winter, and a storm two
  days out, with `state.day` set directly and `state.dayElapsedMs` pinned
  before each shutter — the same discipline every earlier lighting claim in
  this document was held to. Autumn showed the orchard's two species in
  fall colour against the still-green pine fringe; winter showed the ground
  and pond bank pass genuinely white and the grass tufts gone; the storm
  shot showed visible falling streaks over a sky perceptibly greyer than
  the same day without one.
- The rain system's `computeBoundingSphere` call was reasoned through
  rather than left to chance: every seeded drop's x and z are fixed for the
  life of the page and only y moves, wrapped inside a known range, so a
  sphere computed once from the initial scatter — before any drop has ever
  fallen — already bounds everywhere a drop can ever be. The alternative,
  recomputing it every frame the way §16's moving parts sometimes must, was
  checked and found unnecessary rather than assumed unnecessary.
- The first pass at testing the season/orchard/grass hooks was itself wrong,
  and caught before being trusted: polling `season()` — a live, un-lagged
  read of script.js's own calendar — and then asserting `orchardAutumn()`
  or `grassShowing()` with a plain read right after looked reasonable and
  flaked under four-worker contention, because the thing worth waiting for
  was the 3D scene's own next animation frame, not the calendar. Fixed by
  polling the lagged, rAF-driven value directly; confirmed with five
  repeated runs at four workers, 20 of 20, after the fix.
- The day-label touch-target regression above was pinned to step 13, not
  assumed to be it, by running the failing test against a `git stash`ed
  clean pre-step-13 tree first — it passed there — before writing the fix.
  The full suite was then run twice more in full: once at 268 tests to
  confirm the fix with nothing else broken, matching 264 from step 12 plus
  the four new season/weather tests exactly.

- Step 14 measured before it changed anything, and measured again to check
  that what it changed did what it claimed. The saving was predicted from
  the vendored `.glb` files' own accessor counts — 1,924 triangles across 19
  primitives per crop-stage set, times sixteen instances — and the frame
  afterwards gave back exactly 30,784 triangles and exactly 19 calls. Two
  independent instruments were used and cross-checked against each other
  before either was believed: GL context prototypes patched from outside the
  page, and `renderer.info` from inside it. They agree exactly.
- The one thing step 14 could not verify, it says so about rather than
  claiming: **this sandbox has no GPU**, so "holds 30fps on a phone" is
  untested. Every frame time measurable here is swiftshader's. The
  hardware-path *counts* were obtained by spoofing the renderer string the
  scene itself reads, which is honest about being a configuration change
  rather than a hardware one — the timings under it are meaningless and are
  not quoted.
- Texture compression was declined against a measurement rather than a
  feeling: 76 KB of PNG across the entire game, against a transcoder several
  times that size.
- Step 14's own four-worker failures were checked against a clean
  pre-step-14 tree before any of them were called flakes — the same
  discipline step 8 used on the walk-timing bug and step 13 used on the
  touch-target regression, and the same discipline that would have caught
  the opposite answer had the clean tree come back green.

- Step 15 did not take the plan's word for the playtest bot being stale, nor
  its own reading of the CSS for the bot being broken: it ran the bot, and
  the zeroes in every column of its own summary line are the evidence. The
  fix was then confirmed the same way — the same command, the same three
  tiers, harvests and earnings in every row — rather than by arguing from
  the diff. Both halves of the new liveness check were exercised too: it
  fires against the broken bot and stays quiet against the fixed one, which
  is the only way to know a watchdog is wired to anything.
- The step 15 flake fix was measured at every stage rather than declared:
  the failure rate at four workers went 4-in-12, then 2-in-12, then 0-in-36
  across three runs, with each of the three faults fixed in turn. The
  pre-fix number was taken by stashing the fix and re-running the same
  command, not remembered from earlier. Both worker counts were checked,
  because the one that matters is the one CI uses and the one that shows
  the bug is not it.
- That flake was also, honestly, known and left: it had been failing on a
  clean tree since step 13 and was written off as contention at the time.
  It is recorded here as debt that came due rather than as a discovery.

- Step 16 checked the README's claims against the code rather than reading
  them for plausibility, which is the only reason the four stale ones were
  found — the tap mechanic, the harvest instruction, the focus ring and the
  phone column counts. The last of those looked entirely reasonable and was
  simply false: `.plots-grid` is `repeat(4, 1fr)` with no landscape override,
  read out of the stylesheet before a word was changed.
- The day-badge fix was chosen between two working versions by screenshot at
  360px, not by argument, and the losing one is recorded above with why. The
  touch-target test was re-run after it, because the last change to that
  badge's width is what broke the 44px floor in §21.
- "Pages deployed" is stated as what was actually verified — the deployment
  workflow ran and succeeded on every push — and explicitly not as "the live
  page was loaded", which this sandbox's egress policy makes impossible.
- The post-ship bug hunt's seven false positives were each individually
  disproved rather than waved off as "probably the test" — every one was
  re-run clean after fixing the actual script bug, with the fix identified
  from reading the game's own code (units, dialog handling, the walk-to-work
  queue) rather than from pattern-matching against earlier flakes.
- The two real flakes were pinned to pre-existing code, not claimed to be,
  by running the identical repeat count against the step-12 tree and finding
  comparable failure rates on both. The `driveUntilReachable` diagnosis in
  particular was reached by instrumenting the actual failure (reach, prompt
  text, frame tier, budget EMA) rather than by reasoning from the code alone
  — the first theory tried (a stale prompt-label cache) did not match what
  the numbers showed once captured, and was dropped for one that did.
- The road and car kits in §26 were found by probing the pinned mirror with
  real HTTP requests before either was written into `tools/vendor.mjs`, the
  same discipline §5 and §13 already established for this project — a
  plausible-sounding kit name (`city-suburban`, `fantasy-town`) was checked
  and ruled out before the one that actually exists was. The car's rotation
  is a screenshot decision, not a guess written down as if it were one: six
  candidates rendered, compared, and the losing five discarded.
- §27's scale complaint was measured before anything was changed in response
  to it, by loading each model through `assets.js` in a real page and reading
  its `Box3` — which is how "the farmer is much larger than the house" turned
  into "the farmhouse is 1.6 times her, and the constraint that made it so is
  written down three sections up".
- The trunk radius the collider uses is sampled from each tree's own geometry
  rather than picked to look right: the vertices below knee height were walked
  and their maximum distance from the centre line taken.
- The farmhouse's orientation was *not* changed, and that is a checked result
  rather than an oversight. All four quarter-turns were rendered side by side,
  and then the shipped one from due east, which showed the door already facing
  the field — what reads as a blank wall in the follow-camera shot is the
  raking angle plus the farmer standing in front of the door.
- Both §27 collider bugs were reproduced and instrumented before being fixed:
  the ejection through the barn's back wall was read off the failing
  assertion's own numbers, and the farmer pinned to a trunk was reproduced
  four times in a row locally with her position sampled every 250ms, which is
  what showed her stationary to the centimetre rather than merely slow.
- The three §27 draw-cost figures are three separate measured runs, not one
  measurement and two extrapolations. The full-density and full-quality rows
  were taken by forcing `rendererIsSoftware()` and the frame budget's
  step-down off in a local copy — triangle and call counts do not depend on
  the rasteriser, only on what is submitted, which is what makes a software
  box a valid place to measure them.
- The new driving failures that appeared alongside §27's work were checked
  against the untouched tree at the same contention (4 workers, 3 repeats)
  before being attributed: the baseline fails the same two tests with the
  same "nothing came into reach" error at the same rate, so they are the
  pre-existing flakiness recorded above and not this pass's doing.

- §28's three material defects were each read out of the glTF JSON before
  anything was changed in response to them — `metallicFactor`, the
  `baseColorFactor` values against their own material names, and
  `KHR_materials_unlit` in `extensionsUsed`. The metalness fix was then
  confirmed by rendering the same models at 1 and at 0 side by side, which
  is also how the first attempt at that probe was caught being worthless:
  `Object3D.clone()` shares materials, so all three columns had quietly
  shown the same state.
- The sky blowout was isolated by elimination rather than guessed at:
  bloom off, SSAO off, gamma pass off and the composer bypassed entirely,
  four runs, sampling the same pixel each time. Only bypassing the composer
  fixed it, which is what pointed at the render-target rule rather than at
  any one pass. Both the before and after figures in §28's table are
  measured pixels, not impressions.
- §28's wind is verified as actual movement: day phase pinned, wind forced
  to 0 and then to 9, 37.4% of the pixels in a foliage-only band changed.
  The band excludes the pond on purpose — its shader animates on its own
  clock and a whole-frame diff would have "passed" with the wind disabled.
- §28's three draw-cost rows are three measured runs on the same worst-case
  save, and the two cost findings behind them (the doubled shadow pass, the
  grass casting) were each isolated by disabling one thing at a time and
  re-measuring, not by reasoning about which ought to be expensive.
- The claim that the graphics pass left the direct path's sky alone is a
  pixel comparison against a pre-change screenshot, not an assumption from
  the shape of the change: (210, 222, 227) before, (219, 228, 233) after.

- §29's phone measurements are element bounding boxes read from a real
  layout at three viewport profiles, before and after, not estimates from
  the CSS. The footer being what blocked the fill was found the same way —
  by printing every child of `#app` with its height — after the fill was in
  place and the scene stubbornly refused to grow.
- §29's stuck spot was found by sweeping the walkable farm and asking which
  points are inside two exclusions at once, not by trying to reproduce "every
  now and then" by hand. The 249 points and their extent are what that sweep
  printed.
- The walk-to-work queue was cleared by measurement rather than by argument:
  40 errands from random positions, none of which failed to drain.
- One probe here is reported as inconclusive rather than dressed up: an
  attempt to demonstrate the wedge dynamically, by walking her into the seam
  on the pre-fix build, hung instead of returning. That is consistent with
  her being unable to move — the probe's inner wait had no deadline — but it
  was not instrumented to distinguish "wedged" from "very slow", so it
  proves nothing on its own. The static sweep is the evidence.

- §30's list of what was still wrong was written from the previous pass's own
  screenshots before anything was changed in response to it, and two of its
  six items are recorded above as deliberately not done rather than quietly
  dropped.
- §30's first cloud implementation was invisible in the game and looked
  correct in the screenshot taken to check it, because that screenshot had
  the camera orbited skyward. The default camera's top-of-frame elevation was
  then worked out from CAM_HEIGHT, CAM_BACK, CAM_LOOK_Y and the fov — about
  six degrees — which is what identified the projection as the fault rather
  than the tuning.
- The night-cloud brightness figures are the 99th percentile of the whole sky
  band, not one pixel, because the clouds drift and one pixel compared across
  two renders is comparing two different parts of the sky. That the first
  comparisons were per-pixel is why they came out incoherent — brightness
  appearing to *rise* when the shader's dark end was lowered.
- Bloom was identified as the amplifier by rendering the identical shader on
  the un-post-processed software path: 72 there against 113 through the FULL
  tier. The night tuning is against the post-bloom number, which is the one a
  player sees.
- §30's "86% of the pond is at full depth" is counted on the water surface's
  own vertices through the bank profile, and agrees with the area figure the
  radii give independently. It is in this list because the first draft of that
  sentence said 96% across the last 4% of the radius, which was eyeballed off
  a ring count rather than computed — the real numbers are 86% and 7%. The
  shallow fraction after the reshape is asserted by a test, so the shape
  cannot go flat again without something failing.
- The claim that every kit material is matte is the `pbrMetallicRoughness` of
  every material in every `.glb` the game loads, dumped from the glTF JSON.
  The finish table written from that dump was then checked by a test that
  enumerates the live scene instead of reading the table back — which found a
  material the hand-written table had missed.
- The CI timeout above was diagnosed from the workflow file and the two runs'
  timestamps, not assumed from "CI went red": the conclusion was `cancelled`
  rather than `failure`, the cancel landed exactly on the `timeout-minutes`
  boundary, and the previous run's own 19 minutes is what showed the budget
  was already spent before this pass touched it.
- One measurement in this pass was thrown out after being made: the pond was
  twice judged by eye to be glowing at night and at dusk, and twice the
  sampled pixels said otherwise — 37 against grass at 27 on the *pre-change*
  build. It is a contrast illusion in a dark frame and it is pre-existing, so
  nothing was changed for it.

- §31 was diagnosed from the reporter's screenshot before any code was read:
  the blank area is `.farm-scene`'s CSS gradient exactly, and the controls
  still drawn on top of it are DOM siblings of the canvas rather than pixels
  in it. The browser's own notice in the same screenshot — Edge saying it had
  removed page content to save storage — named the cause.
- The reproduction is the real event via `WEBGL_lose_context`, not a
  simulation of the theory: draw calls 154 to 0, the canvas screenshot
  matching the reporter's, and the farmer still walking from z 2.44 to −1.41
  while nothing was drawn. That last number is what proved the game was
  invisible rather than hung.
- That three.js recovers completely on restore was measured, not assumed:
  123 draw calls and 74,284 triangles on both sides of a lose/restore cycle.
  The claim in §31 that the two remaining gaps are "saying anything" and "a
  restore that never comes" rests on that — the renderer's own half is fine.
- One early suspicion was dropped after measuring: the pond looked black in
  the first restored screenshot, which read as damage. Sampling the same
  pixel with the day phase pinned gave (19, 51, 70) before and (19, 49, 67)
  after. The first screenshot was simply taken at a later hour.
- The `[hidden]` bug in §31 was found by screenshotting the restore. Three
  separate readings of `el.hidden` said `true` while the panel was on screen,
  so no amount of asking the DOM would have caught it. The test that guards
  it now asks the layout.
- The CI failure that arrived with §31 was checked against the previous commit
  before being attributed to anything: 8 failures in 12 there against 5 in 12
  on the new build, at the same `--workers=4`. Pre-existing, and worse without
  the change than with it. The separate defect the investigation did turn up —
  the prompt going unsynced during an outage — was fixed on its own merits
  rather than being allowed to stand in as the explanation.
- Three versions of the restore test's "is the scene loaded yet" helper are
  recorded in that test's own comment rather than quietly replaced. Two of
  them watched the draw-call count go quiet and both returned early — 119,
  then 121, for a scene that settles at 123 — because a pause between two
  models arriving looks exactly like the end of loading. The helper now
  awaits the scene's three readiness promises, and the comparison is an
  inequality pointing the way real damage would move it.

- §32's claim that no kit in the mirror has a human-proportioned character is
  a probe of the mirror, not an impression of it: `mini-characters` was found
  by probing, downloaded, and rejected on measurements — 1.10 wide against
  0.78 tall in its own bind pose, with the glTF's weights, joint indices and
  attribute sets all checked as valid first. A dozen other plausible kit names
  were probed; the ones that exist (`mini-market`, `food`, `castle` and the
  rest) have no characters in them.
- The farmer's proportions were fixed against printed world extents rather
  than against the screen. That is how the boots were found 8.6cm under the
  field — the grass hid it in every screenshot, and the total height being
  1.665 instead of 1.6 was the only visible symptom.
- §32's road bugs were each fixed at the cause rather than papered over: the
  black patches by deriving normals from the terrain gradient instead of from
  triangle winding, and the grass-through-tarmac by interpolating on the
  terrain's actual triangle. Raising the road's clearance would have hidden
  both and was not done.
- The drive was measured end to end before it was called working: 63.6 units
  of road, twelve units a second on tarmac, arriving in about six seconds, and
  the inventory emptied into coins on arrival.
- One suspicious number was chased and found innocent: the test fixture's
  coins read 1100 against a save that says 900. Checked against the previous
  commit with this work stashed — same 1100, same two achievements unlocking
  on load. Pre-existing achievement rewards, nothing to do with this pass.
- The market's collision boxes were spaced by measuring them, after the
  overlap test rejected a layout placed by eye: `building-type-a`'s footprint
  is 8 by 9 units, about twice what it was guessed at.
- Three existing tests had to be restated for §32, and each is recorded rather
  than quietly widened. The orchard's height ratio was calibrated against a
  shorter farmer (above). The foliage species list grew because the roadside
  scatter uses the same instancer, so a new ordering assertion was added with
  it rather than the list merely being extended. And the check that the farmer
  is not perfectly matte was asserted through `texture-a`, a kit texture that
  no longer exists now she is built here — it is asked of every material she
  is made of instead, which is a stronger form of the same claim.
- One process mistake, recorded because it produced numbers that were nearly
  believed: a targeted test run was started while the full suite was already
  running in the background, and both were read as results. They were
  contending for four cores and neither meant anything. Both were discarded
  and a single clean run taken.

- §33's three wiring bugs were each found by printing the live state rather
  than by reading the code: the shop reported open while its buttons rendered
  shut, which is what pointed at the render-skip signature; and `marketOpen`
  read true in the page while the barn card still said otherwise, which is
  what separated "the value is wrong" from "the value never reached the DOM".
- §33's boundary bug is in this list rather than in the section alone because
  it is the kind that reads as test flake and is not: a walk to the edge of
  the market square really did shut the shop with her standing in it, and the
  only symptom was an assertion failing by two parts in a quadrillion.
- One test in §33 was fixed rather than its subject: "leaving shuts it again"
  reversed for a fixed four seconds and failed one run in three, because how
  long it takes to back out of the square depends on what is in the way. It
  waits for her to be out instead.
- The open-by-default is asserted by argument rather than by test, and that is
  said plainly here because it is the one claim in §33 without one: a build
  with no scene at all is not something this suite can stand up. What is
  tested is that the value only ever changes through the bridge, which is the
  property the argument rests on.

- §34's lamp positions are the car body's measured local bounding box (x ±0.75,
  y 0–1.15, z ±1.275), printed from the loaded geometry. The first placement
  was estimated and put all four lamps inside the shell.
- §34's turning defect was found by a test failing, not by playing: the ease
  looks and feels correct at 60fps and is an assignment below 14fps, and this
  machine is slow enough to show it. The value that gave it away was a turn of
  exactly π.
- The rate cap's test was run against the code it replaced and confirmed to
  fail there. A regression test that passes on the regression proves nothing,
  and the only way to know which kind you have written is to try it.
- §34's camera-relative walk was confirmed by driving the stick at two
  different camera yaws and comparing where she went: at yaw 0 she walked
  dz −4.13, and at yaw −158° the same push sent her dx 1.37, dz 3.9 — a
  different world direction, the same screen direction.
- The two failed approaches to testing the turn are written up in §34 rather
  than quietly deleted, because each produced a confident number that was
  true and useless: a turn of exactly π, and a half turn measured at 2.7ms.
- The chase camera's supposed eighteen-unit lag is in §34 as a **non**-result.
  The arithmetic was sound and the conclusion was wrong, because it was
  applied to a lerp that corrects an offset rather than one that chases a
  position. Measured worst case: 10.8 units against a target of 8.5. Had it
  been "fixed" on the strength of the formula, the change would have been
  written up here as an improvement and nobody would have been the wiser.
- Two tests in §34 time out on the default thirty seconds when the rest of the
  suite is running beside them, and pass in nineteen and twenty-six seconds
  alone. They are marked slow rather than trimmed: the time is in loading the
  scene and driving sixty metres, not in anything that could be asserted less
  carefully.
- A third — the turn test — was marked slow *and* fixed, because its cost was
  waste rather than work. It sampled until it had collected six frames of
  movement or run forty frames, and she finishes the turn in two or three:
  the remaining thirty-odd frames were spent watching a heading that had
  stopped changing. It now stops when she arrives, and went from 17.4s to
  4.1s. This shipped and failed CI, having passed locally every time — the
  waste fitted inside the budget on this machine and did not on the runner.
  The tell was in the timing all along: seventeen seconds is an absurd price
  for one half-turn, and a green suite is not a reason to stop reading the
  numbers beside the ticks. Rewriting the loop also meant the earlier
  "confirmed it fails on the old code" no longer covered the test that
  shipped, so that check was run again against the rewrite.

- §35's three defects were each caught by a screenshot and none by reading
  the code: a roof splayed open by a sign error, grass growing across the
  barn floor, and a white trim rectangle hanging in the air with its wall
  hidden. The pattern is worth naming — geometry built from numbers is
  exactly the kind of code that reads correctly and draws wrongly.
- §35's crate cache bug was found by looking at the barn with eighteen wheat
  in the save and seeing nothing in it, not by suspecting the signature. The
  fix is one line; the lesson is that a render-skip cache keyed on data that
  is ready before the meshes are will always skip the first real draw.
- The pasture migration is asserted in both directions — a pre-existing save
  with a herd keeps its pen, one without animals does not get a free one.
  One direction passing proves nothing about the other, and this is a rule
  that is as easy to write backwards as forwards.
- §35's barn placement was corrected by a test finding 806 blocked points
  inside the rectangle the job queue assumes is clear — not by anything
  visible on screen. The barn looked perfect where it first stood.
- §35 exempts same-id pairs from the solid-overlap check, which is the kind
  of change that can quietly gut a suite. It is recorded here so it can be
  argued with: the property that matters is the escape test beside it, which
  was not touched, runs over the barn's corners and passes. If that ever
  starts failing, the exemption is the first thing to look at.
- One assertion in §35 was corrected rather than the code: the refused-purchase
  test compared coins against the fixture's 9000 and measured 9100, because a
  save is reconciled on open. It reads the balance after loading and asserts
  the refusal changed nothing, which is the claim that was meant.

- §36's building placements were both corrected by measurement, not by eye.
  The villa's collision box is 13.5 by 10.2 at the scale it is placed —
  about twice what it reads as from the road — and the cottage lane's last
  metres were inside the cottage's own box until that was measured.
- §36's road layout was checked on a plan view rendered from the scene's own
  route samples, not from a screenshot. Three attempts at an in-game
  overhead shot all ended with the camera at ground level, because dragging
  the orbit vertically lowers it; plotting the polylines answered the
  question in one go and answered it exactly.
- A comment in §36 claimed the fountain used the pond's water shader. It did
  not. The claim was removed and replaced with the reason not to, which is
  the only honest repair for a comment that describes code that was never
  written.
- §36 broke seven existing tests and every one was repaired by stating a
  fact rather than by relaxing an assertion: six `dream homes` fixtures now
  say both properties have been viewed (those tests are about the purchase
  and the ending, not the gate), and the "nothing is adrift" check had the
  two new places added to its list of places. That check's own comment says
  adrift means "in none of the places" — so the repair for a new somewhere
  is to name it, never to widen the margin until the hills count as the farm.
- The villa's grounds are 13 units where the cottage's are 9, and that
  asymmetry was forced by measurement: the villa block's middle sits 10.06
  from where its lane puts you down, so at radius 10 the villa stood outside
  its own grounds. Found by the adrift test, which is exactly the job it was
  written for.
- §36's purchase gate has no migration, and that is a deliberate asymmetry
  with §35's pasture rather than an oversight — recorded because the two
  sit next to each other in the save and the inconsistency would otherwise
  look like one of them was forgotten.

- §37's city layout was measured into place, not composed by eye. A probe
  reported every city prop's collision box and its clearance from both
  streets in one table, and four iterations of that table are what moved the
  buildings off the road, the stalls off the kerb and the count from seven
  to four.
- §37's "longest drive" claim was asserted before it was measured and was
  false as first written — the branch is shorter than the market road; the
  journey is longer. Both the test and the code comment now carry the
  measured figures.
- The pines growing in the city square were caught by looking at a
  screenshot, not by reasoning about scatter bounds. The bounds were obvious
  once the trees were there and invisible beforehand.

- One process mistake in §37, and the third of its kind in this document:
  the help panel was edited while a full suite run was in flight, so some
  tests ran against the old page and some against the new one. The run was
  killed rather than read. The rule that keeps being relearned is simply
  *finish every edit before starting the run*, and the reason it keeps
  being broken is that a documentation-shaped change does not feel like a
  code change until it turns out the help text has a test.

- CI was cancelled at the thirty-minute job timeout for the second time,
  at 29m41s of a 30-minute budget with nothing failing. The workflow's own
  comment, written the first time this happened, said what to do about a
  third occurrence: *"the answer is to make the suite cheaper, not to raise
  this a third time."* It was not raised. The run is sharded across three
  runners instead, which is the lever that scales — each shard carries
  about a third of the tests and the ceiling went **down** to twenty. The
  partition was verified locally (114 + 114 + 113 = 341) before pushing,
  and one shard was run end to end to confirm sharding does not break
  tests that assume they own the page.
- Five tests were carried by `test.slow()`, each marked as it crossed the
  line, and the note here predicted a sixth would arrive with the next
  feature that added props. It arrived immediately — the crops test, which
  measures 14.2s alone and blew thirty on a contended runner.
  
  It was not marked. Marking it would have been the sixth exception to a
  rule that had stopped describing the suite: almost every test here boots
  a full 3D scene, which costs twelve to fifteen seconds on a software
  rasteriser before a single assertion runs, and two-worker contention
  roughly doubles what is left of a thirty-second budget. The baseline was
  wrong, not the tests. The global timeout is sixty now, and the safety net
  moved to the shard ceiling: a hung test costs sixty seconds instead of
  thirty, and a systemic hang still trips twenty minutes.
  
  The existing five marks stay — those are genuinely long drives — but the
  drip of adding one per feature should stop.

- A flaky car test turned out to be a real ordering wart, found by
  measuring rather than by re-reading the test. `animateCar` ran at the top
  of `advanceCar`, before the speed was integrated, so every moving part on
  the car lagged a frame behind it. At sixty frames a second that is
  sixteen milliseconds and invisible; on a software rasteriser managing
  three, the car goes from standing to five units a second in one step with
  its wheels still showing zero — a third of a second of a car sliding on
  locked wheels. The probe printed speed and wheel angle per frame and the
  first sample was (2.63, 0.0000), which is the whole diagnosis on one
  line. The animation now runs last.
- The same two car tests were also betting on fixed 700–900ms holds to get
  the car up to speed, which is the fixed-sleep mistake the walk tests
  learned about earlier in this document. They wait on the speedometer now.
  Both numbers they check — wheel spin and body roll — are proportional to
  speed, so a hold that is long enough on a quiet machine measures a
  stationary car on a busy one and reads as a welded wheel and a rigid
  shell.

- The mobile "whole loop" flake is **not** this feature's fault, and that
  was settled by running the test on the previous commit in a worktree
  rather than by reasoning about it: two failures in four there, same
  symptom, same coordinates. The city made the suite slower, which raises
  the rate; the flake is older.
- Its cause, once measured, is that `driveOnto` steered only in z. The
  tiles it aims at are north or south of her, but the *pond* sits between
  the spawn and the south of the field and slides her sideways along its
  rim on the way — so she arrives at the right latitude a unit west, and a
  helper that only knows about z nudges her back and forth forever. It
  steers both axes now, and goes round once when a long push gets nowhere.
- Two wrong turns on the way, both worth keeping:
  
  The first explanation was that the camera's yaw drifts as it follows her,
  so a "straight up" push acquires a sideways component. A probe printed
  the yaw and the resulting world delta for four pushes: **0.000** every
  time, down maps to +z and right to +x exactly. The theory was wrong and
  the comment written from it never shipped.
  
  The first fix also added a sidestep that fired whenever a push failed to
  close the gap by a threshold — including the deliberately tiny pushes
  used near the tile — so it walked her away from tiles she had nearly
  reached and finished eleven units west. It went from two failures in four
  to four in four. It was reverted before being diagnosed, which was the
  right order: a fix that makes things worse and cannot be explained should
  come out, not get another patch on top.

- §39's stable was measured before being looked at and then looked at, and
  the looking changed four things — troughs lost in the bedding, partitions
  running the full depth, blank gable ends, and two of five moved plants
  landing where the orchard's own scatter hides them. Each is recorded in
  §39 with what the screenshot showed.

- The one thing the screenshots did **not** catch is the one that mattered
  most: the stalls were 3.00 across, exactly the width of the pen they
  replaced, so the move bought nothing on its headline measure. A
  screenshot could not catch it because every test save holds two or three
  animals and `PEN_CAP` is 3 on the software rasteriser the shots were
  taken on — six cows never appeared. It was found by doing the arithmetic
  to write §39 down, which is an argument for writing the section before
  shipping rather than after.

- The real figure, printed rather than reasoned about: with a 0.96 walkway
  and a one-sided 0.35 inset the stalls are 4.39 across and six cows stand
  0.82 apart, against 3.00 and 0.54 in the pen. A table of six
  walkway/inset combinations was printed and the best one taken; the
  alternative that reaches a genuine unit apart needs the building 0.8
  wider, which was costed against the path spine and declined.

- The opening shot's frame is about 24 units wide at the camera's target
  distance in landscape (48°, 15.2 units back) against a 25.3-unit farm, so
  recentring `VIEW_CX` on the farm needed no pull-back. The same arithmetic
  in portrait gives 6.2 units, which means the comment this replaced —
  "both fences still fit the frame" — had been false on a phone for some
  time. Nothing was done about that; it is recorded so it is not
  re-derived.

- A non-result about the same change: it matters much less than any of the
  above suggests, because the chase camera takes hold within a second of
  load. Three of the seven screenshots taken to check the opening framing
  were actually pictures of wherever the farmer happened to be standing.

- The walk-to-work queue's detour through the stable's opening was checked
  by sweeping three rectangles for blocked ground — the field, the stable's
  floor, and the aisle outside the opening — rather than the single
  rectangle the suite had swept since the pen existed. The case the detour
  does not cover (a job landing while she is behind the building) is stated
  in §39 rather than left for someone to find.

- One process mistake, and the fourth of its kind in this document: the
  suite was started and then the spec edited under it, twice in one pass,
  and both runs were killed and restarted. The second time was worse
  because it was a source file rather than a test, which changes what the
  later tests exercise without any sign that it happened.

- The stable's first build cost 285 draw calls against a 260 ceiling, caught
  by the test that exists to catch it. Merged per material it is 14 calls
  and the worst case is 258; the ceiling was then re-measured to 300 rather
  than left at a value it cleared by two. Both figures were printed from a
  probe using the failing test's own save, not inferred from the failure
  message.

- Three of the four failures in the first full run after the stable went in
  were the building telling the truth about itself, and each was fixed at
  the question rather than the tolerance:

  Holding north-west from spawn now walks her *into* the stable and wedges
  her in the interior corner at z -2.35 — her body radius off the inside of
  the north wall. The farmhouse was a closed box and she slid round it. The
  test that asked whether the farm has an edge was rerouted to go north past
  the building first, because an open-fronted building is a room, which is
  the whole point of it.

  A new sweep of mine used a 0.2 margin against a `BODY_RADIUS` of 0.25 and
  reported 82 blocked points against the west wall. The strip within a body
  radius of any wall is blocked by construction and nothing ever aims her
  there; the sweep now covers what the job queue can actually target, which
  is what its name claimed all along.

- The fourth failure was **not** this feature's, and the diagnosis is worth
  keeping because the number looked like a tolerance problem: she finished
  5.05 from a parked car against a 5.0 limit. The clamp had held her at 4.5,
  correctly. The car had rolled the other 0.55 — `driveAt` stops steering
  but does not stop the car, and the test sampled the car's position one
  round trip before `alight()` zeroed its speed. Widening the radius would
  have hidden a race. Reading the position after alighting removes it.

- §40's count is measured, not estimated: `foliageCounts` and `solids()` were
  read from a running scene. Ten trunk colliders against a drawn tree
  population of about a hundred and fifteen, on a machine where the software
  rasteriser already thins the scatter to two-fifths.

- Every prop's height was measured off its own loaded model rather than read
  from the kit's documentation or guessed from its name — the table in §40 is
  that measurement sorted. It is what moved the signpost from "clutter" to
  "taller than the farmer".

- The four tests that assert the fix were run against the pre-fix `scene.js`
  and three of them failed; a fourth was rewritten when it did not. That one
  had walked her at "the nearest tree", which on this map is always an
  orchard tree and those were always solid. The rewrite found a real fact
  worth keeping: **she can never touch a scattered tree on foot**, because
  `onHillside` requires ground that has started to rise and `ROAM` stops her
  inside the flat. The scatter is scenery only the car can hit, so the walk
  test now asserts what the walk can actually reach — a dooryard barrel.

- The parked car was checked for being hemmed in after the dooryard became
  solid, by casting 36 rays with the car's own radius: twelve units clear in
  twenty-one directions, 0.4 at the tightest. Not trapped, but the tightest
  one was a barrel directly behind it, which moved.

- The claim "open country is still drivable" is a measured one and is in the
  suite as an assertion, not a hope: `carBlockedAt(0, 20)` is false while
  every trunk position returns true.

- One pre-existing oddity found by the path sweep and deliberately left
  alone: the orchard path spine runs through two orchard trees, whose
  collision halos are wider than the path is. They were already solid before
  this pass, so it is not a regression, and the path is a painted texture
  rather than a corridor — but a player walking the spine has to step around
  a tree standing on it.

- A process note worth more than the bugs it caught: three of §40's four
  follow-up failures came from fixing prop placement by **nudging each prop
  until the symptom went away**, one at a time. Every nudge solved the test
  in front of it and created the next one — out of the pond and onto the
  line she leaves it by, off that line and onto the lane west. What worked
  was stating the two invariants (a clear ring round the water, an open line
  west along the dooryard) and solving every prop against both at once. Four
  moves instead of nine, and nothing left to chase.

- The prop moves were checked by **footprint**, not by centre, after the
  first round used centres and put two crates on the pond's rim. `inPond` of
  a crate's middle says nothing about where its corners are, and the corners
  are what she collides with.

- The parked car's room to manoeuvre is part of the constraint set and was
  the thing §40 kept forgetting. Measured as a ray cast with CAR_RADIUS over
  36 headings: twelve units clear in twenty-one of them originally, under
  one in the whole western arc after the props were re-placed for walking,
  and back to twelve once the car was given four and a half units of its
  own. Three test failures that looked unrelated — a walk, a shop opening,
  a drive to the cottage — were all that one fact, because all three start
  by driving off the pull-in.

- "No straight line from the pull-in reaches the east or west edge" is a ray
  cast over 72 headings, not an impression. Two headings still reach the
  south edge, and the ground just inside three of the four edges is drivable,
  which is what makes the edge rule testable at all.

Probe scripts live outside the repo, in the session scratchpad. They were
throwaway; this document is what they were for.
