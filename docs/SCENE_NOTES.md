# Notes to scene.js

The longer explanations of `scene.js`: what was tried, what was measured, and why a
thing is as it is. They used to stand in the code itself, where they were half of
what a phone had to fetch before the first picture. In the code there is the gist of
each, and its number here.

## 1. `const GRID = 4;`

The beds, in the plot array's own order: plots 0-3 are the back one, plot 0 the far
left. The field then reads top-left to bottom-right on screen exactly as the flat grid
did, so tabbing through the DOM buttons still walks it the way it looks. The camera sits
to the south (+z), so later beds are the nearer ones. They are four long beds and not
sixteen squares: a bed's four plots are end to end with nothing between them, and
between one bed and the next is a path as wide as she needs.

## 2. `const yard = new THREE.Group();`

The yard: the beds, the long house and the animals in it, the garage and what is in
that. It is the plot at number 7, St. Nino Street (nino7.js), laid out as plot.js has it
and square to itself, with the beds in the middle at nought and the street to the south
of them, which is +z. So everything about it is in the yard's own numbers, here and
below, and the group it all hangs from is what puts it in its place in the town. She is
in the town's numbers, like everybody else there. me() is where that is in the yard's;
out in the country it is nowhere near.

## 3. `const shadowsAfforded = !rendererIsSoftware();`

Shadows, on the third attempt, and this time by conceding the argument the first two
lost rather than trying to win it again. Both earlier attempts asked the same question —
can this scene afford a shadow map? — and answered it for the machine that could least
afford one. Pared down to a single 512px caster with nothing set to receive it, a stress
run against three other Chromium instances still cost an unrelated test its timing
window, and throttling the map's redraws did not rescue it. All true, and all measured
on the software rasteriser, which is what CI runs and what nobody plays on. The scene
already knows how to answer that question separately for the two kinds of machine.
rendererIsSoftware() gates the picture chain, the foliage density, the stalls' head
count and the rain; a shadow map is the same sort of cost and belongs behind the same
gate. On hardware it is the single biggest thing this scene was missing — without it
every building, tree and animal floats a little, because nothing in the frame says where
the ground is relative to anything standing on it. On the software path nothing changes
at all: the map is never enabled, never rendered, never sampled, and the two earlier
measurements stand untouched. How it is drawn and softened out of doors is
daylight.js's. The shops have lamps of their own and three.js's soft edges, which is
what this type is.

## 4. `/* Wind.`

Which meshes take part, set at each place something is added to the scene rather than
swept up in one pass afterwards — half of what stands in this yard arrives from the
network minutes after the scene does, so there is no "afterwards" to sweep. Three
answers, and the interesting one is the middle. `casts` is everything that stands up:
buildings, trees, fences, crops, animals, the farmer. `catches` is the ground and the
things that are ground — the terrain, the worn paths, the pond's bank — which receive a
shadow but have nothing above them to cast one. Everything standing does both, because a
garage should shade its own north wall. What is deliberately absent: the water (a custom
ShaderMaterial, which would need the shadow chunks threaded through it by hand for a
surface that is already doing its own lighting), the rain (500 falling boxes, each of
which would cost a shadow nobody would ever identify), the sky dome, and the selection
marker, which is UI wearing a mesh.

## 5. `const WIND_MATERIALS = new Set([`

Wind. The farm was, until this, completely still: a photograph of a field rather than a
field. Nothing costs so little and buys so much life — it is one uniform, a dozen lines
of GLSL folded into materials the scene already walks past, and no extra draw call
anywhere. Displacement is proportional to the vertex's own height above its model's
origin, which is what makes it look like bending rather than sliding. A tuft of grass
pivots on its roots; a tree's trunk barely moves at the base and carries its canopy over
with it, because the canopy's lowest vertices and the trunk's highest ones are at the
same local height and therefore move by the same amount — the two meshes stay joined
without knowing about each other. That is also why the trunk materials are on the list:
bending only the leaves would slide a canopy off its own tree. The phase is sampled from
world position, so neighbouring plants lean together and distant ones do not, which is
what a gust looks like crossing a field. World position has to be reconstructed here
rather than read from a varying, because this runs before three.js has computed one —
and it must go through instanceMatrix, or all 540 grass tufts would share one phase and
beat in unison. Strength is driven by the same storm forecast the rain reads, so the air
gets restless in the days before a hurricane and drops back afterwards. Nothing else in
the scene had to be told about that.

## 6. `function syncWind(now) {`

One update a frame for every windified material at once, because they all share these
two uniform objects rather than each holding a copy. The gust is a slow sine over the
steady breeze, so the field breathes instead of vibrating; the storm term is the same
forecast syncWeather reads to thicken the rain, which means the air picks up over the
three days before a hurricane lands and settles again after it passes.

## 7. `function cloudFactor(now, proximity) {`

1 for a clear sky, dimmer as a hurricane closes in — the same stormProximity ramp the 2D
sky and the day label already key off, so the 3D yard never disagrees with the forecast
above it. The wobble on top is valueNoise sampled by clock time instead of position, the
same function the terrain and the foliage scatter already use for their own texture, so
the cloud cover drifts across the three warning days instead of snapping to one flat
darkness for all of them.

## 8. `hemi.intensity = HEMI_PEAK * (0.46 + 0.54 * (1 - nightFactor)) * cloud;`

The day-to-night ramp, re-expressed against HEMI_PEAK so the two cannot drift apart when
one is retuned — and with its floor chosen so midnight lands on 0.22, exactly where it
sat before the fill was turned down. Turning the ambient down is a *daylight* decision:
it is what lets the sun do the modelling now that it casts. At night there is no sun to
speak of, so the same cut would only have made the farm harder to see, which is a
different thing from making it look like night.

## 9. `aloft(heaven.sun, skySunDir);`

Where the sun and the moon are is worked out in almanac.js from the date and the minute,
for the town the farm is outside of; all that is done here is to point at them. North is
up the field on the farm and along the map in Khoni, so each has its own idea of east.
There is one light, and it is whichever of the two is up. They never change places in
sight: the sun's is out by the time it has set, and the moon's does not begin until some
way into dusk. Its height is held to three degrees for the shadows' sake. The last of a
real sunset throws them clean across the farm and out of the box they are drawn in,
which looks like the shadows failing and not like evening.

## 10. `skyUniforms.farmCloudTime.value = drift;`

The dome's own clouds, on the same signals everything else in this function already runs
on — nothing new had to be invented to tell the sky about the weather or the hour. The
drift is the game's clock's, in seconds: a cloud's width in a minute and a half, which
reads as a weather system moving through rather than a texture scrolling. That it runs
on the game's clock at all is the point — `now` used to drive it, so the same farm on
the same morning drew a different sky depending on how long the tab had been open. On
this, reload at the same hour of the same day and you get the same sky back. Cover is
the hurricane forecast that already dims the sun above, and the floor under it is fair
weather: the shader reads this as how low a bar a patch of noise has to clear to be
cloud, and a sky with none in it at all reads as a missing texture rather than as a
clear day.

## 11. `skyUniforms.farmCloudLight.value = THREE.MathUtils.smoothstep(heaven.sun.alt, -8, 7);`

Clouds are high enough to go on catching the sun when nobody on the ground can, and
redder for it, so they are lit until it is eight degrees down. No floor under it,
deliberately: this is how much *sun* is on the clouds, and at midnight the honest answer
is none. What keeps them visible then is the moonlight at the other end of the mix the
shader does with this, which is the one place that decision belongs. An earlier version
floored this as well and so had two moonlights, which is a thing that cannot be tuned —
lowering either one leaves the other holding the brightness up.

## 12. `const SELECTION_TOP = 2.1; // clears ripe corn, the tallest crop`

Where the keyboard is looking: a caret hanging over that tile. Two things were tried
before this one, and both failed for reasons worth keeping. A tint on the soil is
invisible — at this distance tinted soil against soil disappears into the lighting. A
bright patch laid flat over the tile is invisible for a better reason: this camera sits
about twenty degrees above the ground, so a one-unit square lying on it foreshortens to
a bar around eighty pixels wide and eight tall. Drawn in hot magenta at full opacity to
find out whether it was being drawn at all, it was still only a sliver. The same
geometry that cost step 4 its horizon costs any flat marker its legibility. So the
marker stands up instead of lying down. A caret above the tile keeps its height whatever
the camera's pitch, reads at once as "this one", and sits clear of whatever is growing
rather than over it. MeshBasicMaterial, so it takes no light: a focus indicator that
dims at dusk with everything else stops doing its job for half of every day.

## 13. `const cropDrawTop = {};`

How many plots are showing each crop-stage model this frame, which is what its
InstancedMesh.count is set to at the end of syncPlots. Step 14 measured why this exists:
hiding an instance by scaling it to nothing leaves it in the draw, so all eight stage
models were submitting all sixteen instances every frame whether or not a single seed
was in the ground — 1,924 triangles a set at sixteen apiece, 30,784 triangles and
nineteen draw calls, on a farm with nothing planted. Planting the whole field cost
exactly nothing on top of that, which is what gave the game away: a cost that does not
move when the thing it is drawing changes is a cost being paid for nothing. They are
packed: the first plot to show a model is its instance 0, and so on. For a while each
kept its plot's own number and the count was the highest number reached, so three ripe
pumpkins on the last row were drawn as sixteen, thirteen of them nothing, and while a
mixed field was going from one stage to the next it paid for most of the field several
times over: 100,508 triangles for about three seconds, on a ceiling of 100,000.

## 14. `const jobQueue = [];`

The jobs the farmer has been given but not yet done, oldest first, and the one she is on
now. Declared up here only so a tile or a pen slot can show that it has been spoken for;
everything that fills and drains them is in "The farmer, and the walk to work" below. A
job is one of: { type: 'plot', plot, kind } { type: 'animal', kind, id, action, extra }
kind means two different things across those — a plot's harvest/plant/ clear/unlock
versus an animal's stateKey — because both are just whatever plotIntent or the tap
handler already decided the job was.

## 15. `const LONG_AT = inYard(PLAN.long);`

The livestock is in a building, because that is a place and a fenced rectangle never
was: walking in and seeing eighteen wheat stacked against the back wall is a different
kind of knowing from reading "18" on a tab, and the animals had no equivalent. Each kind
has its own floor and keeps to it (BAYS in plot.js): the cows and the hens each a part
of the long house, the sheep the fold at the end of the farm, the dog the yard inside
the gate, and the cat the shade under the grapes. The oldest animal comes first in each,
so buying and selling shuffles them up rather than making the one you were looking at
jump somewhere new.

## 16. `/* The farm has gone since, to number 7 in Khoni, and what it was built up on`

These were 15.2 by 16.2 units, and that was the size of the mistake. A farm that small
forced every building in it to be built as a model of a building: the farmhouse was
capped at 2.3 units tall because anything honest would not fit between the field and the
edge of the world, which left a 1.45-unit farmer standing two-thirds the height of her
own front door. The ground had to grow before the scale could be fixed, so it did —
roughly 25 by 25, about two and a half times the area — and the buildings, the orchard
and the pen grew into it. See the scale table in docs/ART_BIBLE.md for what each thing
is now measured against. Everything downstream is derived rather than restated: the flat
region, the walk bounds, the foliage scatter box and the rain box are all computed from
these four numbers, so this is the only place the farm's size is written down.

## 17. `const VIEW_CX = FLAT_CENTER_X;`

The middle of what the player is looking at, which the opening shot, the sun's shadow
target and the rain box all want. It used to be the midpoint between the field's west
fence and the pen's east one — the two places she had to be — and that expression died
with the pen: the animals live at the far west end of the farm now, so the old formula
would have framed the field and the stable and pushed the barn a long way out of shot.
The farm's own centre is the honest replacement, and it is a better shot than the one it
replaces rather than a concession. Three things had to be true for that: the frame is
about 24 units wide at the target's distance in landscape (48 degrees, 15.2 units back,
measured rather than assumed), the farm is 25.3 wide, and the chase camera takes over
the moment she moves, so this is the composition the game opens on rather than one it
has to hold all session. Opening on the whole farm — stable, field, barn, all three — is
exactly what a game that just gave the player three buildings should open on. Declared
here, with the four numbers it is derived from, rather than down in the camera section
that is its main customer.

## 18. `const TOWN_LEVEL = { minX: -14, maxX: 42.8, minZ: -46, maxZ: -21 };`

The ground Farm City stands on, levelled the way the farm's is: every prop is set down
at y = 0, and a row of shopfronts on a slope shows each one buried or floating. Level at
zero, and blended into the hills over the same TRANSITION_WIDTH. The edges are set by
what has to stand on it: west -14 the old city's westernmost house reaches -12.0 east
42.8 the City Hall, which reaches x 42.3 south -21 the old city's southern house reaches
-21.9 north -46 past the world's edge, so the town does not sit in a bowl The southern
edge is chosen rather than forced. The farm's own level ground stops at -15, and a
plateau down to there would have joined the two into one plain. At -21 there is a
shallow hollow between them.

## 19. `const WORLD_EDGE = TERRAIN_HALF - 2;`

The last ground there is. Nothing that moves may go past it — not the car, and not her
feet — because two units beyond this there is no mesh, and what the player sees is a
vehicle hanging in an empty blue sky. Measured, not feared: driving due east off every
road runs to x 172 with nothing to stop it, and the walk circles at the market and the
villa reach z 47.3 and x 49.3 respectively, both past the edge. The car's version of the
rule is an invisible wall, which is a poor thing in open country and a much better thing
than the void.

## 20. `function terrainGridHeight(x, z) {`

The height of the terrain *mesh*, as opposed to the height of the function it was built
from: the mesh samples terrainHeight at its own grid vertices, 1.28 units apart, with
flat triangles between them. A road laid by the function is under the hill it lies on.
On the cell's own triangle, not bilinearly across its four corners, which is centimetres
off: buildTerrain splits every cell into (a, c, b) and (b, c, d), which puts the seam on
the anti-diagonal, and which side of it a point falls on decides which plane it is
standing on.

## 21. `overrideKitColor('grass', GRASS_BLADE);`

Registered before any model is *parsed*, so no placement can miss it — the tufts the
scatter puts down, the bushes and reeds placed by hand, the flower stems and the
pumpkin's own leaves all share the kit's one `grass` material, and all come out the same
green. "Before" is a guarantee rather than a hope, and it is worth saying which one: a
few models are requested further up this file, but a request is an XHR and
conditionMaterials runs in its callback. This module body runs to completion before any
callback does, so the override is always in place by the time the first file is parsed.

## 22. `overrideKitFinish('_defaultMat', 0.85); // the exporter's unnamed default`

Surface finish, registered here for the same reason and with the same "before anything
is parsed" guarantee as the colour above. Dumping the pbrMetallicRoughness of every
material in every .glb the game loads turned up the same number in all of them:
roughness 1 where it is stated, and omitted — which glTF defines as 1 — on the seventeen
textured files. Roughness 1 at metalness 0 is Lambertian. Nothing in the farm had a
specular response to lose, which is why the yard looked like felt however well it was
lit, and why nine steps of lighting work never shifted it. These are deliberately timid.
0.55 on painted metal is still a duller finish than real paint; the point is that a
barrel and a bark trunk stop being the same material. Left at 1: dirt, which genuinely
is. `_defaultMat` is the exporter's unnamed default and carries a handful of small
props. It is in the list because the test that checks this one found it missing — which
is the whole reason that test asks the question by enumerating the scene rather than by
reading this list back.

## 23. `function terrainVertexColor(target, x, z, normalY, season) {`

Even on the flat yard, a single flat green would still read as a green rectangle up
close — the thing step 3 existed to stop being true. So every vertex, flat ground
included, mixes in a little of a second grass tone from the same noise function at a
different frequency; slopes further out mix toward bare dirt, standing in for the
"blended textures" ask without needing a photographic tileable texture the low-poly kit
assets were never going to match anyway. season, added in step 13, blends one more tint
on top of that same base — never a replacement for it, so the ground under snow or
fallen leaves still reads as the same field. rockAmount already answers "how bare is
this ground", computed a line above, and both seasonal tints reuse it rather than asking
the question twice: autumn leaves do not collect on scree, and neither does snow. Winter
goes further and reuses slope directly too — flatter ground holds more of what falls on
it, which is the same physical fact snow and scree already agree on.

## 24. `const terrainMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 `

The ground's fine grain, added in the fragment shader rather than in the mesh.
buildTerrain already mottles the vertex colours, and at 1.28 units between vertices that
is the right tool for the broad patchiness of a field seen from across it — but it is
the *only* variation there was, so anywhere closer than about eight metres the ground
went smooth and read as painted card. Putting the detail in the mesh instead would mean
a denser grid: at half a metre between vertices the terrain grows from 10,368 triangles
to about 68,000, for information that only ever modulates colour. So: two octaves of the
same value noise buildTerrain uses, evaluated per pixel against world position,
modulating brightness by about a tenth either way. It costs a handful of ALU per ground
pixel, no memory, and no triangles, and it is what stops the farm from having a linoleum
floor. World position comes through a varying of its own rather than three.js's
vWorldPosition, which only exists when something else — shadows, fog, an environment map
— has already asked for it, and would therefore vanish on exactly the software path that
cannot afford shadows.

## 25. `float broad = farmGrainNoise( farmGroundPos.xz * 0.10 + vec2( 11.0, 4.0 ) );`

A third octave, thirty times broader than the other two, and the only one of the three
that touches hue. The two above are worth keeping and were never going to fix what they
kept being blamed for: they scale all three channels by the same number, so a uniform
green comes out a noisier uniform green. Every screenshot still showed the yard as one
flat colour, because at arm's length a brightness grain is texture, and what a field
reads by from across the farm is patches — where it has dried in the sun, where it has
stayed lush in a hollow. Those are hue differences, and they are metres wide, not
centimetres. So: one low-frequency field, with its two ends pulled in opposite
directions — up toward straw, down toward a cooler deeper green — leaving the middle of
the range as whatever colour the terrain was already painted. Both act on the vertex
colours rather than replacing them, which is what keeps the worn paths reading as worn
paths where a patch crosses one.

## 26. `/* The dooryard, south-west of the field, near the camera: in the north-west`

Water is the one surface in this scene that cannot be a flat colour and still read as
itself. A green rectangle is a field; a blue rectangle is not a pond, it is a hole in
the ground with paint in it. What makes water look wet is that it disagrees with itself
across the frame: nearly a mirror where you see it edge-on, nearly its own colour where
you look straight down into it, with the boundary between the two moving. That is
Fresnel plus ripples, and it is what the shader below does. Not three's own
Water.js/Water2.js, which were the obvious answer and are the wrong one here: they get
their reflection from a second render of the whole scene through a mirrored camera every
frame. This project has already dropped shadows twice, gated the whole post-processing
chain behind rendererIsSoftware(), and thinned the foliage on the same signal, for
exactly the reason a second scene render is unaffordable — and a ninety-centimetre pond
seen at a glancing angle would spend that budget reflecting a sky it can get from
scene.background for free. Not a photographic normal map either, for the same reason the
terrain never got a tileable ground texture (see buildTerrain above): it would fight the
flat-shaded kit models standing around it, and it is another file to vendor and cache.
The ripples below are three crossing sine wavelets differentiated analytically — the
normal is the exact slope of the height field, not a sampled approximation of one —
which is a dozen lines of arithmetic per pixel and no bytes at all.

## 27. `const POND = { x: -0.65, z: 6.3, rx: 1.95, rz: 1.75 };`

The dooryard, south-west of the field, near the camera: in the north-west corner the
farmhouse covered it from here. And near is where water wants to be, because the Fresnel
term below is an angle and not a distance: across a few metres of it the view runs from
sky-mirror at the far lip to see-through at the near one. Its neighbours: the path spine
stops at x = -3.15 and the pond's widest point at -2.81; the branch out to the pasture
gate ends at z = 3.95 against its northern lip at 4.37; she spawns at z = 2.44, in front
of it. It is inside the flat farm, so terrainHeight is 0 under all of it, and the bowl
is a mesh laid on top rather than a dent in a terrain that has a vertex every 1.28
units.

## 28. `const POND_RINGS = 18;`

Eighteen rings, up from fourteen. The shoreline work below reads the bank profile
through these vertices, and the profile's interesting part is now the outer quarter —
where the dish shelves up and the surface thins out. Four more rings is under four
hundred triangles across both the water and the bank, which is nothing next to the
foliage, and it is what keeps the fade a gradient rather than a staircase.

## 29. `const FLOOR_Y = -0.075; // the deepest point, a hair above the terrain sheet`

An embanked pond — a ring of earth thrown up around a shallow pool — rather than a hole
dug into the ground, and the reason is the terrain mesh rather than agriculture. The
first version was the obvious one: a bowl sunk half a metre into the ground. It rendered
as a faint scratch on the grass, because the terrain is a single unbroken sheet at y =
-0.08 across the whole farm, and every part of the bowl below that line was simply
behind it. Only the couple of centimetres of rim above the sheet ever showed. Cutting a
hole in the terrain to see through is the other way, and it is not affordable here: at
1.25 units between terrain vertices this pond is two cells across, so the hole would be
a ragged square nothing like the outline of the pond, and making it fit means an order
of magnitude more terrain vertices — on a project that has already had to drop shadows,
gate post-processing and thin its foliage to keep the software rasteriser in CI inside
its budget. Building upward costs nothing and needs no terrain change at all, and it is
the better read from a camera twenty degrees above the ground: a raised bank catches the
light and casts its own shading, where a depression at this angle mostly shows you the
grass on its far side. Farms do build them this way — a stock pond banked out of its own
spoil — so it is not a compromise anyone has to be told about.

## 30. `const SHELF_Y = 0.055;`

The rim of the pool floor, where it hands over to the bank's inner face. The floor used
to be flat at FLOOR_Y all the way out to here, and that flatness is what made the pond
read as a disc of paint. With the bottom level and the face steep, 86% of the surface
stood in water at full depth and the whole run from full depth to nothing happened
across the outer 7% of the radius — about ten centimetres, a handful of pixels. There
was no shallow end for the colour to pale through or for the surface to thin out over,
so every one of them stopped dead on the same hard line. Shelving the floor up to here
instead gives the outer quarter of the pond genuinely shallow water, which is where all
of the shoreline work below actually happens. Ponds are dug this way regardless — a
dish, not a tank — so this is the shape being made right rather than bent for the
shader. It sits below WATER_Y by three centimetres, so the floor never breaks the
surface.

## 31. `const colors = new Float32Array(ts.length * 3);`

Coloured by the terrain's own function at the outer edge, so where the bank's skirt
meets the ground it is literally the same green as the grass it interrupts and the seam
between the two meshes disappears without anything being matched by hand. The normalY
passed is 1, i.e. "flat", rather than the bank's real slope: the terrain mixes dirt into
steep ground, and the wet part of this mesh is being painted mud on purpose two lines
later, so letting slope do it as well would darken the waterline twice over. The dry/wet
crossover is put a little above the waterline because a pond's bank is muddy for a
hand's width above the water, not exactly to it.

## 32. `const deepest = WATER_Y - FLOOR_Y;`

How much water is actually standing over this vertex, as a fraction of the deepest part:
the surface's height minus the bank profile's, evaluated at the same t the vertex was
placed at. This is the number the first version of this shader was missing, and missing
it is why the pond had a cut-out edge. `shore` is a radial position, and radial position
is not depth. The bank's inner face climbs through the outer thirteenth of the disc, so
the last stretch of water is a few centimetres deep while `shore` is still reporting a
leisurely slide from 0.93 to 1 — nothing in that number says "you can see the bottom
here". Keyed to depth instead, the surface thins out exactly where the ground comes up
to meet it, which is what a shoreline is.

## 33. `p += vec2( sin( p.y * 3.1 + uTime * 0.40 ), sin( p.x * 2.7 - uTime * 0.33 ) ) * 0.13;`

Three straight wave trains crossing still read as stripes at this screen size — the
render showed the pond ruled in soft diagonal bars, because straight crests stay
straight however many of them you add. Bending the plane they live on before sampling
them is what curves the crests, and the two sines here are an octave apart from the
waves themselves so the bend is a long lazy one rather than more ripple. The gradient
below is the un-warped one. Differentiating through the warp properly costs a 2x2
Jacobian per pixel for a correction of at most a quarter of the slope, on a surface
whose whole job is to shimmer — so this is deliberately the approximation, not an
oversight. It is the warped field's shading, not the warped field's exact normal.

## 34. `float edge = smoothstep( 0.0, 0.30, vDepth ) * ( 1.0 - smoothstep( 0.98, 1.0, vShore ) );`

The shoreline, and the single change that stopped this looking like a disc of paint
dropped on the grass. Opacity is depth: thin water lets the mud through and water a
centimetre deep is not there at all, so the surface dissolves into the wet bank over the
last few centimetres rather than ending on a cut line. The bank underneath is painted
mud for a wider margin than the water covers, which is what the fade reveals — a damp
ring, not a gap. vShore still trims the very outermost vertices: the water disc and the
bank's inner face are the same surface at that radius, and two coincident surfaces at a
glancing angle fight over the depth buffer. Fading the last two percent to nothing
settles it without a polygonOffset.

## 35. `/* Where the tall things go is a camera question before it is a farm one.`

Placed by hand, one entry per object, because this is the step where the farm stops
being a diagram and becomes somewhere — and a scatter function with a seed would give
the even, sourceless spread that makes procedural set dressing read as procedural. The
rules for where things went: the dooryard faces the path she comes out onto, the orchard
thins toward the hills so the edge of the flat ground is never a visible line, and
nothing stands where she has to walk between the field and the animals. What collides is
marked `blocks` below and collected into SOLIDS; see keepOutOfSolids. Where that line
falls used to be "ankle-high clutter does not, because it would be an invisible kerb
everywhere she goes", which is a sound rule that had been applied by eye and drawn in
the wrong place. Every prop was measured against the 1.6-unit farmer, and the list
sorted by height says plainly where the line belongs: signpost 1.70 taller than she is
barrel 0.75 hip chest 0.55 knee box 0.50 knee
-------------------------------------------- things stop you above flower 0.29 ankle
rock_largeA 0.26 a flat slab, 1.2 across — you step on it grass_large 0.25 plant_bush
0.24 stump_round 0.21 flower_yellow 0.19 rock_smallA 0.19 log 0.17 So a signpost a head
taller than the farmer used to be something she walked through, and so did every barrel
and crate in the dooryard. They stop her now. Everything at or under a third of a unit
still does not, and that is the original rule kept rather than overturned — the two
wide-but-flat cases, the large rock and the log, are called by height on purpose,
because what decides whether a thing is clutter is whether you would step over it, not
how much ground it covers.

## 36. `/* -------------------------------------------------------------- */`

Where the tall things go is a camera question before it is a farm one. The camera sits
behind her, which for a farmer facing up the field is in the dooryard: so the buildings
flank the field, west and east, where they are seen past her rather than through, and
what is left in the dooryard is knee-high. Sizes are target heights, set from the
buildings themselves: 3.3 and 3.9 times her, which is what a person next to a house
looks like. Both are rotated a quarter turn, so that their long axis runs north-south.

## 37. `const ROAD_WIDTH = 4.4;`

Until this the Market was a flat tab with no seat in the world, and the strip of tarmac
by the stall was set dressing that led nowhere — the art bible said as much, twice. Now
it goes somewhere. It is a line on a spline, and what lies along it — the tarmac, its
worn edge, its paint and its verge — is laid by land.js. It is deliberately not flat.
The road takes its height from terrainHeight, the same function the hills are built
from, so it rolls over them — and the car below reads its own height from that same
function rather than from what is laid, which is what keeps the two in agreement without
the car having to raycast anything.

## 38. `const HOUSE_WAYPOINTS = [`

Two more lanes, and they are branches rather than separate roads: each one starts on a
waypoint the market road already passes through, so the three meet as T-junctions and
the whole network is reachable from the pull-in by the stall. Starting them anywhere
else would have drawn two ribbons that begin in a field. They go somewhere the game has
always talked about and never shown. The country house and the villa are the two endings
the whole farm saves towards, and until now they existed only as cards on the Market tab
— you bought one sight unseen. Now each is a place at the end of a lane you can drive
out to and look at. The cottage lane leaves the road just south of the farm and climbs
north-west up the meadow, passing the farm's western edge; the villa's runs east off the
long bend and out across the open ground. Both are deliberately longer than the run to
market: these are the far ends of the map, and the drive out to one is meant to feel
like going to see something rather than running an errand.

## 39. `const CITY_WAYPOINTS = [`

And the longest of the four: the road to the city. It leaves the market road at the bend
before the villa's turning, runs up the east side of the farm — outside the flat ground,
so it never crosses anything the walk-to-work queue needs clear — and carries on north
past the orchard into open country. The branch is 59 units on its own and it leaves the
market road a third of the way along, so the drive into town is about 75 against the
market's 64 — the longest in the game, which is the point: the city sells the things
that make the farm better, and they should cost a journey as well as coins.

## 40. `/* It starts where the old street started, at x -2, and that is measured`

High Street — Farm City's main street, and the first thing that turns the four houses
round a square into a town. It used to be a nine-unit cross street that crossed the
square and stopped, which was the right size for a square and the wrong size for a town.
It now carries straight on east across the levelled ground to where Step 3 puts the
civic square, and the shops of Step 2 line it. The western half keeps the old cross
street's exact line, and that is a constraint rather than nostalgia: the two stalls, the
barrels and the chest in the square were placed against it, and a street moved a unit
and a half north would have put its kerb against the stalls. East of the square it runs
level at -28.4, which is the one line across the block that clears both the stalls to
the north and the square's own dressing to the south by the 2.5 the lane test holds
every road to.

## 41. `const TOWN_ROAD_WAYPOINTS = [`

A second road into town, and the reason the town has two ends. The city road arrives at
the old square from the south-west, which is the town's back door now that High Street
runs away from it. This one forks off the city road a third of the way up the farm's
east side, dips through the shallow hollow between farm and town (0.57 below level at
its lowest, measured) and climbs onto the plateau to meet High Street at its east end,
where the town hall will stand. Two roads in make the town a place you can drive through
rather than into and back out of, and they make the junction at the fork the one place
on the map where a sign has a real choice to offer.

## 42. `const MARKET_WALK_RADIUS = MARKET_RADIUS - 0.5;`

How far out she may walk, which is deliberately *inside* the radius the shop is tested
at rather than equal to it. Equal was the first version and it put her exactly on the
circle, since that is what a clamp to a radius does. The distance back then came out at
10.000000000000002 — two ulp over — and `<= MARKET_RADIUS` is false for that, so walking
to the edge of the square closed the shop while she was standing in it. Half a unit of
slack is not a tolerance bolted onto a comparison; it is a fence set inside the
boundary, so no float can land on the wrong side of it.

## 43. `const ROAD_STEPS = 320;`

Sampled densely enough that the bends read as curves rather than as a polyline. Every
sample is a rung of the ladder a ribbon is built from, so this is also what decides how
closely a road hugs the hills. Held at a fixed count per route rather than per unit of
length: the two lanes are longer than the market road but they are also straighter, so
the same budget buys the same smoothness where it is actually needed.

## 44. `function nearestOnRoute(route, x, z) {`

How far along a route a point is, and how far off it — answered by walking the samples.
A linear scan of 321 points is not clever and does not need to be: the scatter asks a
few thousand times at load, and the drive asks once a frame. Anything smarter here would
be a grid index to save a tenth of a millisecond nobody is waiting on. Three routes
makes it three times that, which is still a tenth of a millisecond nobody is waiting on.

## 45. `const TRUNK_ROAD_SETBACK = ROAD_WIDTH / 2 + CAR_RADIUS + TRUNK_MAX_R + 0.5;`

The closest a trunk may stand to the middle of a road and still leave the car a lane:
half the carriageway, the car's own radius, the trunk's, and half a unit so that
drifting wide on a bend is a wobble rather than the end of the drive. This number exists
because the trees became solid. Before that the margins were a question of how the drive
*looked* — a pine in the carriageway spoiled a screenshot. Now one of them ends the
journey, so it is derived from the car rather than chosen by eye. ROAD_CLEARANCE above,
which the hillside fringe used to be held to, works out at 3.8 and leaves a trunk edge
at 3.24 against a car edge at 3.3: six centimetres of overlap, and a drive that stops
for no visible reason.

## 46. `const HIGH_STREET_FACE = -33.2;`

Where the street's two sides were measured to have room. North: every column from x -6
to 36 is clear of every road by the 2.7 the lanes are held to once the shop walls stand
at z -33.2 or further back. The west end is closed by the cottage on the square's
north-west corner, whose box reaches x -1.7; the east end is left for the civic square
Step 3 builds where High Street meets the town road. Packed from the west with a hand's
breadth between blocks, four buildings fill it. South: the city road and the town road
both come up through it, and the one stretch between them that a block fits is x 16.4 to
22.3, with its front on z -25. One shop.

## 47. `const SHOPFRONTS = (() => {`

The shopfronts, for highstreet.js. Each sits on its block's wall, a little narrower than
the block so the fascia's end brackets stay on its own brickwork. The wide two-storey
block is two businesses — the café in its single-storey wing, the restaurant in the
taller half — because the widest low building is the one shape on the street that reads
as two shops side by side, and two cafés and a restaurant were what the street was asked
for. The bakery's tea room is the second café. Colours are the heritage palette a real
high street's conservation guidance would ask for — deep greens, navy, oxblood — so each
shop is distinct from its neighbours and none of them is a brand.

## 48. `const CIVIC = {`

Where the two public buildings and the square go, solved against the same constraints
the shops were. The City Hall closes the east end of High Street, where the street ends
and the town road arrives: the one plot left on the north side, x 29.7 to 42.3 between
Hardware & Feed and the edge of the world. Its steps stop 2.8 from the middle of the
road, its back a little under a unit inside the world's edge. Its front faces south,
across the street, onto the civic square — paved, with the fountain, on the south side
of the street's east end, where the town's level ground is extended to make the room.
The Police Station takes the plot the cottage on the square's north-west corner had,
facing the square, with a forecourt in front for its two cars. It is deliberately not at
the civic end: a police station belongs where people come and go, and the square is
where the town's two roads meet.

## 49. `const ORCHARD_TREE_IDS = new Set(['nature/tree_default', 'nature/tree_detailed']);`

The six hand-placed orchard trees, plus the fall companion each one gets loaded
alongside — see the PROPS comment above and syncSeason, below, for why the whole orchard
turns together rather than each tree keeping its own clock. Only tree_default and
tree_detailed are orchard entries; grep confirmed it before this leaned on that fact —
the hillside fringe scattered by scatterInstanced is a different population and keeps
its summer green year-round, a scope cut recorded in docs/ART_BIBLE.md.

## 50. `const TRUNK_FRACTION = 0.085;`

What the farmer cannot walk through, and what grass may not grow in. Filled as the props
land rather than written out by hand beside PROPS, because a hand-written footprint is a
second copy of a number that is already in the model file, and the first time somebody
nudges a building or changes its height the copy is wrong and nothing says so. Measured
off the object that was actually added to the scene, it cannot drift. Two shapes,
because two things are being asked. A building, a stall or a car is a box: its bounding
box is its footprint, near enough, and walking into one should feel like a wall. A tree
is a post — the trunk stops her, the canopy does not, because a farmer who cannot stand
under her own apple tree is a farmer in a maze. The trunk radius is a measured fraction
of the tree's height, not its bounding box: sampled across the three kit species,
everything below knee height sits within 0.085 of the model's own height of the centre
line (0.086 for tree_default, 0.069 for the pine), which is the figure TRUNK_FRACTION
carries.

## 51. `function addSolid(prop, object) {`

minY/maxY are carried on the boxes although nothing about walking into a wall consults
them: they are how a test can ask whether the farmhouse is actually a farmhouse-sized
object, which is the thing this pass set out to fix and therefore the thing most worth
holding. Measuring it anywhere else would mean re-deriving a height from a model file
the scene has already loaded and scaled. The id rides along for the same reason — a
failure that says which building is wrong is worth the eight characters.

## 52. `const JUNCTIONS = [`

Every junction on the map, and what its arms say. An arm names a place and the road it
leaves by, and which way along that road — the direction it actually points is worked
out from the road itself below, so nothing here is an angle somebody typed. Some arms
point the same way as each other, and that is the network, not an accident: from the
cottage turning, the market and Farm City are both south, because the city road leaves
the market road further down. A fingerpost stacks those, which is what the real ones do.

## 53. `function signCorner([jx, jz], taken) {`

A corner to stand a fingerpost on, found rather than chosen. Rings out from the
junction, first spot that is clear of every road by the setback, clear of anything
solid, out of the pond, off the farm itself and on the map. The nearest such spot wins,
so the sign stands at its junction and not somewhere a little way off. Placing these by
hand is the method §40 recorded as the mistake: every one of nineteen nudged props
solved the test in front of it and caused the next.

## 54. `const SIGN_CLEARINGS = [];`

Where a tree may not grow because a sign stands there. Not the sign's collision box,
which keeps a trunk's *centre* a third of a unit off the post — enough to stop bark
growing through it, nowhere near enough to keep a canopy off arms that reach nearly
three units out. The first look at the fork found exactly that: a hillside tree a unit
from the post with the arms coming out of its leaves. These are circles round each sign
that the tree scatter respects; grass is left alone, because grass round the foot of a
signpost is what a signpost stands in.

## 55. `const STREET_LAMP_OUT = 2.85;`

Where the pavements, the lamps and the crossings go, worked out from High Street's own
samples rather than typed in, so a lamp is a fixed distance from the middle of the road
wherever the road bends. The pavement runs from the kerb — the carriageway's edge — out
to the shop walls on the north side and two metres of paving on the south, narrowing
where it has to: at the City Hall's steps, the pharmacy's front and the civic square's
edge. It stops wherever another road comes in, which is twice, both on the south side —
the city road and the town road, neither of which carries on past High Street's centre
line: a kerb across the mouth of a road is a kerb nobody can drive over. The north side
runs unbroken from the old square to the City Hall.

## 56. `const lamp = (x, side, group) => {`

Where a lamp can stand on the north pavement was measured, not chosen: the same flood
the High Street test walks, run with a lamp added at every fifth of a unit along the
kerb. Between x 8 and 20 the cafés' and the restaurant's tables leave exactly one way
along the pavement — the lane between the tables and the kerb — and a lamp anywhere
there closes it. The first layout put lamps at the party walls, which is where they look
right, and two of them stood in that lane. So the north lamps are where the pavement has
room for them, the terraces are lit by their own windows and by lamps on the south
pavement opposite, and the crossing is at x 20.4, the nearest point past the terraces
where its beacon leaves the way open.

## 57. `/* Everything here stands still, so each entry's box is measured once. */`

The town's small things — café chairs, parasols, planters, benches, flower beds — drawn
only when the camera is close enough to see them. From the farm the town is forty to
fifty-five units off, behind fog that has eaten a third to two thirds of it, and a chair
there is a few pixels the software rasteriser on CI still paid full price for: with the
City Hall built, the worst-case frame reached 104,000 triangles against the 100,000 it
is held to. At forty units the fog is a third of the way in, which is where a table
stops being a table.

## 58. `/* On the forecourt, in the five units of gap between where the tarmac`

Built rather than loaded, for the plainest possible reason: no kit in the mirror has a
fountain, and the villa's card has promised one since long before there was anywhere to
stand and look for it. A basin, a plinth, an upper bowl and a disc of water — which at
the distance this is seen from is a fountain. The water is a plain standard material,
not the pond's shader. The pond's is a ShaderMaterial whose uniforms are bound to that
mesh's own radial geometry and centre, so reusing it here would mean a second set of
uniforms and a second centre to keep in step, for ripples on a disc two and a half
metres across that is only ever seen from the far side of a turning circle. A still,
slightly reflective surface is the honest trade, and it is recorded here rather than
left to look like the pond shader failing to reach it.

## 59. `const FOUNTAIN = { x: 37.0, z: 1.2 };`

On the forecourt, in the five units of gap between where the tarmac stops and where the
villa's own collision box begins — and both of those had to be measured rather than
eyeballed. The block is 13.5 across by 10.2 deep at this scale, about twice what it
looks, so the first placement had the fountain either inside the house or standing in
the carriageway. The lane was shortened to make the room.

## 60. `/* Written against any building with a shell rather than against the garage,`

The roof and the near walls, hidden while she is under them. This is the part of an
enterable building that is actually hard, and it is a camera problem rather than a
geometry one: the shot is the player's to orbit, so which wall is in the way changes
from frame to frame and cannot be decided once at build time. Each shell piece knows the
direction its outward face points, so the test is one dot product — a wall whose outward
normal points back towards the camera is a wall the camera is looking at the outside of,
and therefore the one between the camera and the room. Hiding exactly those leaves the
far walls standing, which is what keeps the inside reading as a room rather than as a
floor with furniture on it. Only ever visibility. The walls stay in SOLIDS the whole
time, so a hidden wall still stops her — being able to walk out through a wall you
cannot see would be a worse bug than not being able to see in.

## 61. `const PER_CONTAINER = 3;`

The stores, as objects on the floor rather than as a number on a panel. This is the
whole reason the building is enterable: the Market tab can already tell you that you
have eleven wheat, and a tab that tells you that is not a storehouse. Walking in and
seeing the crop stacked against the back wall — and seeing the stacks shrink the week
you sell up — is a different kind of knowing, and it is the one a farm game is for. How
many go in a container, and how many containers a commodity may stack to, are
presentation rather than simulation — the save's number is the truth and nothing here
rounds it — but the ratio is what decides whether the garage reads as full or as empty
at the point in the game where most players are standing. Three to a crate and six
crates means a bay fills at eighteen, which a decent wheat run reaches and a first
harvest does not.

## 62. `const FOLIAGE_CLEARANCE = 0.3; // how far back a tuft stands from a wall or a trunk`

Where grass may not stand: the towns, and the footprint of anything solid. The farm's
own yard was here once, and had its beds, paths and floors on this list. It is behind
number 7 in Khoni now, and grass has grown over where it was. The building clearings
used to be two hand-written circles — r = 1.7 at the farmhouse, r = 1.9 at the barn —
which were roughly right for two buildings a third of their present size and wrong the
moment those changed. They are SOLIDS now, the same measured footprints the farmer
collides with, so a building that moves takes its clearing with it. That is only true if
the props have landed before the scatter runs, which is what the `dressed` await below
is for.

## 63. `/* shadowing is a per-species choice, not a global one, and the numbers`

One species, scattered and built. `accept` decides where it may stand; everything else —
the random height within heightRange, the random spin, the shared transform across a
multi-mesh model's parts — is the same regardless of what or where. Async because the
model has to be fetched, and fire-and-forget for the same reason dress() is: nothing
here should hold up a scene that is otherwise ready to play.

## 64. `/* tint and tintSpread are what stop a scatter reading as a scatter.`

`shadowing` is a per-species choice, not a global one, and the numbers behind it are
worth writing down. A grass tuft is 132 triangles and there are 540 of them; grass_large
is 224 and there are 170. Letting them into the shadow map costs 109,360 triangles a
frame to draw shadows the size of a thumbnail, under blades that are themselves a
thumbnail — the one place in this scene where a shadow genuinely does not read. The
hillside fringe is the opposite case: 48 trees, 8,024 triangles between them, each one
big enough that a missing shadow would be noticed on the slope. So grass receives and
does not cast; the trees do both.

## 65. `/* Trunks the scatter has planted, held here rather than pushed straight`

`tint` and `tintSpread` are what stop a scatter reading as a scatter. A field of ground
cover in which every blade is the same colour is the giveaway that a computer put it
there — real ground cover varies blade to blade, and at 540 of them the eye reads the
variation long before it reads any single tuft. `tint` recolours the species for this
scatter only, on a clone, so the same model placed by hand elsewhere keeps the colour
its file gives it; `tintSpread` then jitters each instance around that on the same
deterministic rng everything else here uses, so today's screenshot still matches
tomorrow's. Grass needs the tint as well as the spread. Corrected to the colour its own
file asks for (see assets.js), the Nature Kit's grass is a light mint — a fine colour
for a plant, a strange one for the ground of a farm, and it sat on the terrain looking
like a different material entirely. This brings it into the same family as the ground it
grows out of, which is a decision about this scene rather than a correction to the kit,
and is why it lives here and not in assets.js.

## 66. `const scatteredTrunks = [];`

Trunks the scatter has planted, held here rather than pushed straight onto SOLIDS, and
the reason is determinism. The scatters run concurrently under one Promise.all, and some
of their `accept` predicates read SOLIDS — inFarmClearing is where grass decides it may
not grow through a wall. Register a tree the moment it is placed and the farm's whole
layout starts depending on which of eight async scatters happened to resolve first,
which is the one thing a seeded scatter exists to rule out. So they are collected as
they are drawn and published in one go below, once every scatter has finished asking.

## 67. `mesh.computeBoundingSphere();`

The default bounding sphere is the geometry's own — sized for one blade of grass at the
origin, not the scatter of a few hundred across the whole farm. Left alone, that is not
a smaller optimisation, it is wrong: the renderer culls the whole InstancedMesh against
a sphere that never moves with the instances, so it either never culls (the tiny sphere
still overlaps the frustum near the origin) or vanishes outright the moment the camera
looks anywhere else. computeBoundingSphere on an InstancedMesh knows about every
instance's matrix and fixes both.

## 68. `const CAMERA_CLEARANCE = 5;`

Nothing on the hillside may stand where the camera does. This was not a rule before and
did not need to be: the camera used to sit 1.6 units past the southern fence, barely
into the transition band, where the ground has not risen enough for onHillside's own
height test to let a tree through at all. Enlarging the farm pulled the camera back to
about five units out — the full width of the ramp — and the first render after that had
a pine growing up the middle of the frame a unit in front of the lens, with half the
farm behind it. Read off camera.position rather than recomputed from CAM_BACK, so it is
the answer for wherever the shot actually ends up rather than for where this file last
said it should be. Safe to read here because the scatter is gated behind `dressed` and
so runs well after the camera section below has aimed it. The radius is the orbit
controls' own minDistance, which is the closest a player can pull in: inside that, a
tree is not scenery, it is a blindfold.

## 69. `const foliageReady = signed.then(() => Promise.all([`

Collected so a test can wait on all of it finishing rather than on a fixed delay, and so
a page that never got a network reply still resolves rather than leaving a caller
waiting on a promise that was never going to settle — every call is already caught
above. Gated behind `dressed` because inFarmClearing now asks SOLIDS where the buildings
are, and SOLIDS is filled by the props landing. Scattering first would sow the grass
against an empty list and grow it through the farmhouse; the props have to be standing
before the ground around them can be read. The cost is that grass arrives a beat after
the buildings rather than alongside them, which is the same order it would arrive in
anyway on a cold cache. The counts went up with the ground. They are absolute numbers,
not a density, so leaving them alone while the farm grew two and a half times would have
thinned the grass to two-fifths of what step 7 tuned by eye; these are the old numbers
scaled by the new area, which keeps the farm looking as planted as it did.

## 70. `scatterInstanced('nature/tree_default', 30, {`

Countryside along the road. The hillside fringe above stops thirteen units past the
farm, which was the whole world until this step; from the driving seat the far half of
the route crossed a bare green table, and nothing says "you are moving" less than an
empty plane. Scattered in a corridor either side of the route rather than over the whole
map: these are what the drive is seen against, so they are only worth placing where the
drive can see them. Kept out of the carriageway by the same offRoad the fringe uses,
with a wider margin — a tree at the kerb of a road you take at twelve units a second is
a tree you hit.

## 71. `SOLIDS.posts.push(...scatteredTrunks);`

Every trunk the scatter planted, handed to the collision system in one go now that no
scatter is still asking SOLIDS where it may stand. This is where a hundred-odd trees
stopped being scenery. They were drawn and never registered, so the hillside and both
verges were walk-through and drive-through from the day they were sown — the setbacks
above were already written as though a trunk would stop the car, which is how long the
gap had been there in intent before it was closed in fact. Pushed rather than assigned,
because the hand-placed trunks are already on this list and both kinds are the same
thing to everything downstream.

## 72. `const RAIN_HALF = 11;`

Not the whole farm any more. Rain is the one scattered thing that has no business
covering ground the camera cannot see: a drop seeded twelve units behind the barn is
paid for on every frame and never appears in one. Before the enlargement the farm and
the view were close enough in size that the distinction did not arise; now the farm is
twenty-five units across and the default shot holds about ten of them, so the box is
drawn around the camera's own subject instead. Same drop count over a smaller area,
which is also the only reason the rain did not thin out to drizzle when the ground grew.

## 73. `const rainGeo = new THREE.BoxGeometry(0.02, 0.35, 0.02);`

A stretched box, not a sprite: no texture to load, and it reads as a falling streak from
any angle this camera reaches, where a flat quad turned edge-on to the camera would
vanish the way the selection marker's first, flat attempt did. Unlit and additive-ish
translucency, the same toneMapped opt-out every other unlit material here uses, so rain
never dims with the storm's own light drop — the drop already reads in how much of it
there is.

## 74. `const sky = new Sky();`

Preetham's scattering model, the same one most engines reach for — given nothing but
where the sun is, it produces the warm horizon band at dusk and the deep blue overhead
at noon on its own, which is the whole reason to use it instead of hand-tuning a third
gradient to sit alongside BG_STOPS and HEMI_SKY_STOPS above. Scaled to sit well inside
the camera's far plane (200) and outside anywhere the orbit camera can reach (its own
maxDistance tops out at 26 from a target near the origin), so it always fills the
background with no visible edge. Grown from 80 along with everything else: at that size
the dome's own wall would have stood inside the terrain, which now reaches 46 units out.

## 75. `/* Clouds, in the sky's own shader.`

The sky tone-maps itself now, rather than asking the renderer to do it, and the bug that
forced this is a good illustration of why "it looked fine when I checked" is not the
same as "it is right". Sky.js ends its fragment shader with `#include
<tonemapping_fragment>`, and that chunk compiles to nothing unless three.js has defined
TONE_MAPPING for the program. three.js defines it only when rendering to the canvas:
render into a *render target* and tone mapping is switched off. So wherever the sky was
drawn into one it was not tone-mapped at all, and Sky.js's unclamped radiance clipped to
flat white. Measured rather than guessed — the same sky pixel read (208, 220, 226) drawn
straight to the canvas and (255, 255, 255) through one. Doing it here means the answer
stops depending on where it is drawn. The curve is three.js's own ACES — the Hill fit it
uses for ACESFilmicToneMapping, its 0.6 exposure normalisation included — under private
names, so that the renderer's own copy, which it still prepends on the direct path,
cannot collide with it. toneMapped goes off for the same reason: this material has now
done the job once and three.js must not do it again.

## 76. `const SKY_EXPOSURE = renderer.toneMappingExposure;`

Clouds, in the sky's own shader. Until this, the 3D dome was the one part of the frame
with nothing in it: a clean Preetham gradient across the top quarter of the picture,
under a 2D sky strip that has had drifting clouds since the first version. That is the
largest single area of the screen and it was the emptiest. Projected, not marched and
not modelled. The view direction is already in scope here, so bending it onto a shell
overhead (see farmClouds for which bend, and why the obvious one is wrong for this
camera) gives coordinates that fbm turns into a cloudscape with the right perspective
for free — the shell crowds toward the horizon exactly as real cover does. Two fbm
samples, the second offset toward the sun, give the shading: where the cloud is thicker
in the sun's direction than it is here, here is underneath it. That is not a physical
model of scattering, but it is the thing scattering looks like, and it costs one extra
noise lookup rather than a march. Mixed in *after* the tone map, in display space, which
is the whole reason the tone mapping moved into this shader. Sky.js outputs unclamped
radiance: a cloud painted at 1.0 into a sky sitting at 9.0 would have come out as a dark
smudge. Cover is driven by the same hurricane forecast that dims the sun and thickens
the rain, so the sky fills in over the three days before a storm and clears after it.
Nothing new had to be invented to tell it about the weather.

## 77. `vec3 farmEvening( vec3 sky, vec3 dir, vec3 sunDir ) {`

What the dome's model of the air leaves out, once the sun is low. Going down, it lights
the dust along the horizon: gold, then orange, then a dull red, most of it under the sun
itself and a little pink opposite. After that the light that is left comes from high up,
so the sky is blue again and deepest overhead, which is the blue hour. And then it is
night, which is not black and not the grey the model has for it either; a full moon
lifts it by about as much again.

## 78. `vec2 plane = dir.xz / ( dir.y + 0.22 );`

The textbook projection for a cloud slab is dir.xz / dir.y, and it is the wrong one for
this game. It diverges at the horizon: a ray a hair above level lands kilometres out, so
the low band of sky either smears a single noise cell across the screen or, once
clamped, goes flat. That band is the *only* sky the game's own camera frames — it sits
near head height looking level, so the top of the frame is barely six degrees up. Clouds
on a flat slab were invisible in the view the game is played in and showed up only if
you orbited the camera skyward, which was how the first attempt at this passed its own
screenshot and failed the game. Softening the divisor bends the slab into a dome. It is
bounded — at the horizon the divisor is still 0.22, so the coordinate tops out near 4.5
instead of running away — which leaves real, resolvable structure in the few degrees
above the treeline and compresses it toward the horizon the way distance does.

## 79. `vec3 unlit = vec3( 0.018, 0.022, 0.036 ) * ( 0.8 + 1.5 * farmMoonlit )`

The unlit end of the ramp is moonlight, and every attempt to pick it by eye came out too
bright — the first one put the midnight sky at 142/255 against a cloudless baseline of
35, a bank of cloud blazing over a farm lit by nothing. Sampling it needed two things
the obvious method got wrong. The clouds drift, so one pixel compared between two
renders is comparing two different parts of the sky; the number below is the 99th
percentile of the whole sky band, which survives that. And the value that matters is
post-bloom: the same shader measures 72 with no post-processing and 113 through the FULL
tier's bloom pass, because a wide soft bright region is exactly what bloom is built to
find. Tuned against the number the player sees, so the software path comes out a little
darker still — which is the right way round for a path that has no shadows either.

## 80. `/* The camera the constructor left unaimed: centred on the midpoint between`

What this deliberately doesn't do: generate a PMREM environment map from the dome for
image-based lighting, the other half of what this step's plan asked for. Tried and
backed out of, for two reasons found before it shipped rather than after. First, a
captured environment would need to track day/night the way everything else here does,
and doing that by re-rendering a cubemap on any real cadence is exactly the class of
per-frame cost steps 4-6 and step 9 both found this scene's software-rendered CI path
has no patience for — a single capture at load wouldn't cost that, but it also wouldn't
update, so materials would carry a fixed noon-bright sheen straight through midnight.
Second, it would be fighting the hemisphere light already tuned in step 9 for the same
job — both are ambient fill colour tied to the sky, and stacking a second one risks a
wash rather than a visible improvement. The dome still does real work without it: fog
already ties every distant surface to its horizon colour, which is most of what
"something to reflect" was asking for.

## 81. `/* Step 4 measured why this could not be lowered: framing the horizon needs`

The camera the constructor left unaimed: centred on the midpoint between the field's
west fence and the pen's east fence, pulled back and widened (48° rather than steps
4-7's tighter 40°) just far enough that both fences still fit the frame with room to
spare. Everything in it reads a little smaller than the field-only shot did — the trade
for a farmer who visibly has two places to be, not one. VIEW_CX itself is declared up
beside the two fences it is derived from, because the rain box wants the same centre.

## 82. `const CAM_HEIGHT = 5.8; // above her feet`

Step 4 measured why this could not be lowered: framing the horizon needs the pitch under
about 24 degrees, and at that pitch the sixteen tiles foreshorten into a band 21% of the
frame tall, against a grid of invisible plot buttons that had to stay about 59% tall to
keep sixteen touch targets above the 44px floor. You would have tapped a tile you could
see and planted in a different row. Step 6 removes the reason: the field is no longer
tapped through that grid at all (see .plots-grid in styles.css, now keyboard-only), so
the pitch is free. About 21 degrees now, which finally puts step 3's terrain and sky,
and step 4's bloom, in the picture the game opens on. Raised and pulled back when the
farm grew, by the two things that forced it: the pen got wider, so the frame that has to
hold both fences did too, and the buildings went from 2.3 units tall to 5.6, which at
the old height put the barn's roof out of the top of the shot. Roughly the same
21-degree pitch, from further away.

## 83. `const controls = new OrbitControls(camera, renderer.domElement);`

Free-look on top of that same framing: one finger orbits, two fingers pinch-zoom or pan
— OrbitControls' default touch mapping already, with nothing to customise there. Clamped
so a player can't drag the camera under the ground or all the way to a flat top-down
view, and damped for everyone except a player who has asked for reduced motion, for whom
the coast-after-release drift is exactly the kind of motion they turned off.

## 84. `function stepLivestock(slot, kind, animal, dt, now, night) {`

Livestock: walk to a spot in their own lane, pause to look up, graze a while, then pick
another spot — three clips, three modes, and the loop between them is the whole of the
steering. Not seeded: nothing here is asserted by a test the way the foliage scatter's
counts are, so there is nothing a fixed seed would buy that Math.random doesn't do more
simply. A hungry animal is left exactly where it stands, playing idle rather than eat.
It has nothing to graze until it is fed, so it has no business wandering off looking for
something that is not there — and freezing it is also the only place in this pass where
a player can see which of the herd needs feeding without opening the Animals tab.

## 85. `function stepGuardian(slot, kind, animal, dt, now) {`

Guardians already had a state to key off before this step existed: on duty they patrol,
hungry they wait to be fed. This keeps exactly that shape and only replaces what
patrolling and waiting look like — a real walk cycle back and forth along the lane
instead of a sine wave, and a real idle pose lowered onto its haunches instead of a
squashed box, because the squash was standing in for a resting pose no model existed to
give it yet.

## 86. `const walkAction = slot.actions.walk;`

No equivalent of the farmer's CLIP_WALK_SPEED here — matching a clip's own foot-fall to
the ground it is meant to cover needs watching it play, not the single frames a
screenshot gives this pass to check by. Left at 1:1 with ANIMAL_SPEED, on the working
assumption that the kit authors a walk clip at close to one world unit per second,
roughly what the farmer's own clip turned out to keep. If a played build ever shows a
visible foot-slide, this is the number to correct, the same way CLIP_WALK_SPEED was.

## 87. `const WALK_SPEED = 4.2; // world units per second on foot`

This is the one place the scene is allowed to stand between a tap and the rules, and the
order it does that in is the whole design: queue -> walk -> fire on arrival Until she
reaches the tile, nothing about the farm has changed. That is what makes a reload
mid-walk harmless: the queue lives here, in the scene, never in the save, so refreshing
the page drops it and the crop is still standing. The save never heard about the tap,
and never needs to. The tempting alternative — run the rules on tap and animate the walk
afterwards — is the broken one: the crop would vanish before she reached it, and a
reload halfway would leave the farm in a state no tap explains. The cost of the delay is
that the world can move while she walks. A crop can ripen or rot, a hurricane can
flatten the field, the player can pick a different seed. So a job carries the intent it
was created with, and on arrival we ask the rules what that same tile would mean *now*:
same answer, do it; different answer, drop it. That way a walk can be wasted, but a
player is never charged for something they did not ask for.

## 88. `const TRACTOR_STEP = 0.15;`

What she actually covers ground at, which is no longer a constant: the city sells a
tractor, and a tractor that did not change how fast the farm gets crossed would be a
number on a card. Read fresh rather than cached, because the upgrade can be bought while
the scene is running — she drives to the city, buys it, and the walk home is the first
thing that should feel different. Three levels at 15% each tops out a little over half
again, which is noticeable without turning the yard into a corridor she overshoots.
Everything that moves her on foot goes through this, and so does the walk cycle's
playback rate — those two agreeing is what keeps her feet planted instead of skating, so
a tractor that sped up one and not the other would look worse than no tractor at all.

## 89. `const CLIP_WALK_SPEED = 2.6;`

How much ground the cycle covers at 1x, in the same units as WALK_SPEED. A clip carries
no ground speed of its own — the legs move, the character does not — so this is the
contract between the two, and getting it wrong is what makes feet skate or windmill. 2.6
rather than the 1.5 inherited from the kit's walk. She moves at 4.2, which is a run for
someone 1.6 tall, and against 1.5 the clip was playing at 2.8x: five and a half steps a
second, which is a cartoon. farmer.js's cycle is now authored as a running stride to
match, and this is what it covers.

## 90. `const MODEL_FACING_OFFSET = 0;`

Which way the model faces at rotation 0. facing is atan2(dx, dz), so the scene's forward
is +Z — towards the camera — and the kit's characters are authored looking that way
already, so there is nothing to correct. Kept as a named zero rather than dropped: it is
the first thing to reach for if a future model turns out to have been authored facing
the other way, and a wrong guess here reads as a farmer who moonwalks to work.

## 91. `function ensureBody(gender) {`

The rules never wait for this. A tap queues a job, the job walks and fires, and all of
that runs whether or not there is anything on screen to see doing it — which is the same
separation that lets the queue live outside the save. So the model is fetched in the
background and dropped in when it arrives; until then she is simply not drawn. A failed
fetch leaves the farm playable and the farmer invisible, which is worth a complaint in
the console but not a fallback rig: every model here is precached by the service worker
(see sw.js), so an absent one means a broken install rather than a slow network.

## 92. `bridge.setPlotActionHandler((idx, kind) => {`

The handler script.js calls on a tap. Returning true means this scene has taken the job
on and will run the rules itself, later. Returning false leaves the tap to fire
immediately, exactly as it did before there was a farmer to walk anywhere — which is
what happens with no farmer chosen yet, and for a player who has asked for reduced
motion, for whom a journey across the yard is precisely the thing they turned off.

## 93. `let known = null;`

How she gets there. The farm is behind the garage, the way into it is under the grapes,
and the animals are each behind a gate of their own: a straight line from one job to the
next is a wall as often as not. So the way is looked for (ways.js), over what the town
has filed as being in the way inside her wall. The gates are not in that, because they
open. That is all there is of what used to be one rule for each building with a door in
it: how to come out of the storehouse, how to go into the hen run, which side of the
house to go round.

## 94. `const drive = { x: 0, z: 0, run: false, hand: false };`

Two ways to move her, on purpose, and the reason is not indecision. Driving is the
better game — it is what the reference tier does, and it is what step 6 is for. But the
queue underneath it is the path a keyboard and a screen reader take, and deleting it
before step 12 has built the replacement would be shipping a regression dressed as a
feature. So the stick moves her, and anything that queues a job still works; taking hold
of the stick simply drops whatever round she was on, because a player steering is a
player who has changed their mind.

## 95. `function keepOutOfPond(x, z, out) {`

Pushed straight out to the bank along the ray from the pond's middle, rather than
refusing the step outright. The difference is what it feels like to walk the shore: a
refused step means walking into an invisible wall and stopping dead, while projecting
the step onto the rim lets the component of her movement that runs *along* the bank
survive, so she slides round the water instead of sticking to it. Only steering is
blocked by the *water*, deliberately — not walkToJob, which the job queue walks in a
straight line to a plot or a pen. A queue that could be given a target it can never
reach because something is in the way is a farmer stuck forever, and there is nothing to
reach across the pond anyway: every plot, gate and animal is east of the path spine. The
solid props below are held against both, which is a different judgement for a different
reason — see keepOutOfSolids.

## 96. `const whatStops = () => (inside ?? onRoof ?? SOLIDS).solids ?? SOLIDS;`

The same trick keepOutOfPond plays, for solid props: put her back on the surface she ran
into rather than refusing the step, so a wall slides her along itself. A box is resolved
against the face she came in through; a trunk is a radial push. Everything in SOLIDS is
convex, so there is no concave pocket to catch in. This takes the step to be shorter
than the things it walks into, which a starved frame's is not: moveWithCollision below
cuts it into pieces no longer than MAX_SUBSTEP first, and every caller goes through
that. (Out through the nearest face, a long step once put her down behind the barn; and
swept against the whole of it, a trunk held her for good.) Applied to walkToJob as well
as to steering: that she does not walk through walls is true on an errand too.

## 97. `if (hitAxis === 'x') out.x = dx > 0 ? minX - FACE_EPSILON : maxX + FACE_EPSILON;`

Against the face she arrived at, a hair clear of it rather than exactly on it; the other
axis keeps everything it asked for, which is the component of the step that runs along
the wall. The hair is belt and braces with the `>=` above: a position strictly outside
the box gives the next frame's entry fraction a sign to read, so the knife-edge case
cannot come back through some other path.

## 98. `const midStep = { x: 0, z: 0 };`

Walks her from where she is to where she wants to be, in pieces short enough for the
resolvers above to be right, applying them to each piece in turn. Every move she makes
goes through here — the stick, the keys and the job queue alike. `avoidPond` is the one
difference between them. The queue is held to the solid props but not to the water, for
the reason keepOutOfPond records: nothing it walks to is anywhere near the pond, and it
is better for a queue to walk a wet line than to be given a target it might not reach.
Each piece aims at the next point on the *original* straight line rather than re-aiming
from wherever the last piece was deflected to. That is what makes a wall slide rather
than a wall deflect: she keeps being pushed back against the same face while the
along-the-wall part of her movement accumulates, which is the behaviour a player expects
from walking into the side of a building.

## 99. `const trapped = insideSolid(out.x, out.z) || (avoidPond && inPondFootprint(out.x, out.z));`

The safety net, and the reason it exists is worth stating plainly: each exclusion is
individually correct and convex, but they know nothing about each other. Where two of
them overlap, one resolver's answer lands inside the other's, and the point that comes
out the end of this satisfies neither. The player feels that as the game getting stuck —
she stops responding to the stick in one particular spot and there is no way to see why.
It has happened, between the market stall and the pond. A test holds those two apart
now; this stays because the next one should cost a refused step rather than a stuck
farmer. Refusing means keeping where she was, which is always somewhere she legitimately
stood. The exception is the farmer who is *already* somewhere invalid — a save restored
next to a building that has since been resized, say. For her, moving is the only way
out, so she is let through.

## 100. `/* Everywhere she may get out of the car and stand. The farm is a`

Where she is allowed to be on foot: the farm, or the market square. Two regions rather
than one box, and they do not touch — the farm ends at z 10.2 and the square starts at
27.8. She cannot walk between them; the only way into the second is to drive, which is
the whole point of it. The region is chosen by where she *is*, not where she is going,
so there is no edge to cross that could teleport her: whichever one she is in, she stays
in until she drives out of it — or walks into one that overlaps it, which clampToRegion
below explains.

## 101. `/* Farm City is the one place that is not a circle, being laid along a`

Everywhere she may get out of the car and stand. The farm is a rectangle; the three
places at the far ends of the roads are circles, and they are listed together because
they are the same rule — one region chosen by where she already is, so parking somewhere
and getting out never snaps her back to the farm she drove from. The dream homes get the
same treatment as the market and for the same reason, even though there is nothing to do
at either: she is meant to be able to walk round the outside and look at it. Being
teleported home the moment her feet touch the gravel would be the whole feature, undone.

## 102. `const inset = (r) => ({ minX: r.minX + 0.5, maxX: r.maxX - 0.5, minZ: r.minZ + 0.5, maxZ: `

Farm City is the one place that is not a circle, being laid along a street. The walkable
town is the levelled ground itself, held half a unit in from its edges for the same
float reason the circles are. And the civic square's own level ground with it, which
reaches three and a half units further south. The two have to overlap, or there is a
seam between them that she cannot step across: so the square's walk keeps its other
three edges in from the ground's and runs its north edge on into the town's.

## 103. `const parkedOff = carAt.x < ROAM.minX || carAt.x > ROAM.maxX`

Wherever else she has left the car, so long as that is not on the farm — where the
farm's own box is the right answer. Without this, getting out anywhere but a named place
was a trap. She steps down beside the car, takes one step, and the clamp put her back in
the farm: measured at ten and a half units of teleport in a single stride, from halfway
down the market road back to the top of the field. The car stays where it was, eleven
units outside anywhere she can walk, and on foot she can never reach it again. Parking
to look at something is a thing players do, and it should not lose them the car.

## 104. `const yaw = heldOn ? heldOn.yaw : cameraYaw();`

The stick, read as the player sees it rather than as the world does. Until this, pushing
up walked her toward -Z whatever the camera was doing — and the camera is the player's
to orbit. Half a turn of the shot and up walked her toward the bottom of the screen; a
quarter turn and it walked her sideways. Nothing was broken, and it was exactly as
uncomfortable as broken would have been, because the only model anyone brings to a
third-person view is "that way on the stick is that way on the screen". Rotating the
input by the camera's own yaw is the whole fix. At the default shot the yaw is zero and
this is the identity, which is why every test that drives her without touching the
camera still describes the same walk.

## 105. `let inCar = false;`

The car was set dressing for three steps and is now the second half of the game's
economy. Walk to it with something sellable in the garage, load it, and drive the road
out of the yard to the market at the other end. Nothing about the Market tab changed. It
sells at the same prices over the same counter it always did; this is a longer way round
to the same coins, for a player who would rather drive than tap. The sale itself runs
the tab's own sellAll over the live inventory on arrival, which is what makes the two
impossible to double up: the crates in the back are a picture of what she set off with,
not a second copy of it.

## 106. `const CAR_TOP = 12;`

Handling. These are the numbers the whole thing is judged on, so they are named rather
than buried: a top speed a little over a brisk run, a stopping distance you have to plan
for, and a steering rate that is useless standing still. The last one is the difference
between a car and a tank. A vehicle that turns on the spot is a turret with wheels; a
real one only changes direction because it is moving, so the steering is scaled by speed
and falls to nothing as the car stops. Reverse steers the other way for the same reason
it does in life — the back wheels are leading.

## 107. `/* null rather than false, so the first frame always counts as a change and`

Is the market open to her? Only if she is standing in it — which, since her feet cannot
carry her out of the farm, means only if she drove. Stated as "the car is in the square
and she is in it or beside it" rather than just "the car is in the square", so parking
there and driving home again closes the shop behind her. It is a market, not a licence.
Pushed to script.js on change rather than polled by it: the tab re-renders once a second
anyway, but a second of a dead Buy button after arriving is a second of the player
thinking it did not work.

## 108. `function atPlace(place, radius) {`

Two shops now, in two different places, asked the same question: is the car here and is
she here with it? Both are needed — the car alone means she walked off and left it, and
her alone means she got out somewhere and the car is elsewhere, which cannot happen but
is cheap to hold. Written once and called twice rather than copied, because the two
gates have to answer identically or the difference will be a bug nobody finds until a
player is standing in one of them wondering why the buttons are grey.

## 109. `for (const key of Object.keys(DREAM_SITES)) {`

And the two viewings. Same shape as the market arrival above — driven into, announced
once, re-armed on leaving — but what it does is record rather than sell: the save
remembers that she has been, and the Market tab stops asking her to go. Announced every
time she comes back, since driving out to look at it again is a thing a player does and
being told nothing would read as the game not noticing.

## 110. `animateCar(dt);`

And the animation last, after the speed has been integrated and the car has moved, so
the wheels turn at the speed the car has *now*. It used to run first, which gave every
moving part a one-frame lag. At sixty frames a second that is sixteen milliseconds and
invisible. On a software rasteriser managing three, the car can go from standing to five
units a second in a single step while its wheels still show zero — which is a third of a
second of a car sliding on locked wheels, and it is what made the test for this flake.

## 111. `const WHEEL_RADIUS = 0.3; // the wheel nodes sit exactly this far up`

Four things, in the order they matter from the chase camera. Wheels that turn. A vehicle
whose wheels are welded is a sled, and at twelve units a second the eye catches it
immediately even though each wheel is a dozen pixels across. The kit gives them as named
nodes, so this is arithmetic rather than modelling. Front wheels that steer. The same
point one step further: the car already turns, and until now nothing about it pointed
where it was going. A body that leans on its springs. Rolled into a corner, pitched
under the brakes. Applied to the `body` node alone rather than to the whole model, which
is the physical truth — the shell moves on its suspension and the contact patches do not
— and also the thing that stops the wheels lifting off the road when it rolls. Lamps.
Two red at the back that come on under braking and in reverse, two white at the front
that light after dusk.

## 112. `const stickBack = inCar && drive.z > 0.05;`

Brake lights on when she is asking the car to slow or go backwards — not merely when the
car is slowing, which would light them every time she lifted off. The two conditions
have to *tile*, and the first version's did not: braking wanted `carSpeed > -0.1` and
reversing wanted `carSpeed < -0.2`, leaving a tenth of a unit a second between them
where the stick is hard back and the lamps are dark. Narrow enough to be invisible at
sixty frames a second and wide enough for a car decelerating through it to be sampled
there on a slow one, which is how a test caught it. The stick being back is now enough
on its own.

## 113. `let easings = 1;`

Every easing the cameras do is a share of what is left, thirty times a second. It used
to be that share of it every picture drawn, which is the same thing on a machine that
draws thirty. On a telephone that managed twelve the camera was two and a half times as
slow to come after her, and walking, she was that much nearer the edge of the picture.
No more than ten at once, or a picture that was a second in coming would be a jump.

## 114. `function followCar() {`

The chase camera, which now lets go when the player takes hold of it. The first version
simply disabled the orbit controls for the whole drive and drove the camera by hand.
That is the easy way to stop the two fighting, and it costs the player the ability to
look at anything — glance at the market coming up on the left, check what is behind, see
where the road goes before committing to the bend. On a drive that lasts a minute each
way, being unable to turn your head is the single least comfortable thing about it. So
the controls stay live and this only moves what they orbit *around*: the target follows
the car always, and the camera's own angle is eased back to behind the car only while
nobody is holding it. Drag and it is yours; let go and it comes back on its own.
setAzimuthalAngle rather than moving camera.position, because the angle is the controls'
own state — writing the position instead would put the two out of step and the next drag
would jump.

## 115. `const holding = draggingCamera || performance.now() - lastDragAt < LOOK_ASIDE_MS;`

Moved as a position rather than as an angle, because this version of OrbitControls has
getAzimuthalAngle but no setter for it — checked in the vendored file rather than
assumed from the docs, after the setter version threw on every frame of the first drive.
Writing the position works because update() derives its spherical from wherever the
camera actually is, every call: it reads object.position against target, converts,
applies whatever the player's drag has queued, and writes back. So the two compose
instead of fighting — this nudges the camera home, the drag turns it, and update() is
the only thing that finally sets the position.

## 116. `let about = null; // the last of those`

Reported to the UI rather than drawn here: the prompt is a real button in the DOM, so it
is reachable by tab, announced by a screen reader and styled with the rest of the
interface, none of which a label painted into the canvas would be. Sent every drawn
frame, unconditionally. An earlier version only sent changes, keyed on the target and
its intent, and that key was wrong in a way worth remembering: picking a different seed
changes what the button should say without changing either, so the prompt went on
offering to plant a crop the player had stopped choosing. Whether anything needs
repainting is a question about the label, so it is answered where the label is written —
see showPrompt in script.js.

## 117. `const FOLLOW_EASE = 0.12;`

The camera keeps her in the middle of the picture without taking the look of the place
away from the player: OrbitControls still owns the angle and the distance, and all this
does is slide its target — and the camera with it, by the same vector — to wherever she
is. Drag still orbits, pinch still zooms, and neither fights the follow, because the
follow never touches the offset between the two. Eased rather than snapped. At a walking
pace a hard lock reads as the world sliding under a fixed farmer, which is both uglier
and, on a scene with a horizon in it, faintly seasick.

## 118. `const ARM_IN = 12;`

In Khoni there is always something behind her: a house, a walnut, a neighbour's grapes.
So the camera there is on an arm. Where the player has put it is the arm at its full
length, which the controls go on owning; what is drawn from is as far along that arm as
can see her. It comes in quickly, since the other side of a wall is no place to be
looking from, and goes back out slowly, so that a row of trees is not a row of jumps.

## 119. `const WINDOWED = {`

Every shop's room is seen through its glass, photographed from across the road
(windows.js) — from where the street's camera stands with her at the door, or, for the
two shops that spot cannot see, from where it comes out of the shop. Measured per shop
over the cameras round her at its door (ART_BIBLE section 56): where a shop can be seen
from 14.7 out its own door view is best photographed from there, and where it cannot its
doorstep view is best photographed from 7.8.

## 120. `function syncShopWindows() {`

Each frame: the glass's lamps set by the same clock as the room's, and at most one piece
of work towards a photograph — building a room, warming one of its shaders, or taking
one of its pairs of pictures — so the town coming into view is never one long frame. The
work goes to the nearest window the camera can see that still wants it, and to no other:
a window off the edge of the picture, or past the town's detail range, waits until it is
in it. A page that never leaves the farm never pays for a room it cannot see, and a walk
up High Street builds the rooms it passes, not all six at once. Nothing is done while
she is in a shop either, when the street is not being drawn and the room is hers.
Returns whether it did any work.

## 121. `function windowViews(id, {`

For the test surface: the three renders windowAgreement compares, at one camera, into a
target of their own — the street with the glass drawn flat magenta, which marks the
glass that can be seen; the street with the glass as it is, less the fog the room is not
drawn in; and the room itself, without its street wall, at the same hour. Bytes as the
picture has them, bottom row first. Everything is put back. With `painted`, the second
is the street with the painted window the glass replaced, as a measure of how far off a
window can be; `glassMode` draws the glass in another of its modes (windows.js) — 0 as
seen, 3 the sides of the opening, 4 what it reflects.

## 122. `/* And no further off than 7.5. At the street's usual distance, turned`

The street's camera as it was — its height and its distance — but turned to stand on the
street side of this shop's door, looking at the shopfront: the same way the camera
inside was looking. Put back exactly as it was, it was wrong for the Pharmacy, the one
shop that faces north. A stick held "out" inside, towards the camera, became held
"south" outside, and she walked straight back in through the door she had come out of.
Turned this way, out stays out, and she is seen stepping out of the shop with its front
behind her. For the five shops on the north side it is the camera the street had anyway.

## 123. `const INTERIOR_ELEVATION = 0.98; // about 56 degrees above the floor`

The camera in a shop: out over the pavement and up, looking down into the room through
where its street wall was, as far back as it has to be for the whole room — floor and
walls to their tops — to fit the picture. Found by trying, rather than worked out from
the field of view, because the picture's shape is whatever the page has made it: 4:3 on
a desktop, tall and narrow on a phone. Held still while she walks: a room five units
across does not need following, and a camera that drifted would be the only thing in
there that moved without reason.

## 124. `let khoni = null;`

The town at the far end of the road east. It is built by khoni.js into a scene of its
own the first time she drives out there, and kept. What this part does is the journey:
which scene is drawn, and carrying across the things there is only one of — the light,
the sky, the rain, the car, the load in the back of it, and her. Nothing about where she
is is saved: a reload puts her in her own yard and the car on the drive.

## 125. `const HELD_BACK = [`

What there is in the town that is not in the first picture, which is of a garden behind
a house and a wall: everybody and everything that moves, the lettering, the lamps'
light. Each kind of surface makes a graphics card get something ready the first time it
is drawn, and a picture with all of them in it was a third of a second later than one
without. So they are left out of that one, on a layer no camera looks at, and come in
after it one kind a frame. The wires over the street come first, being the only ones of
them that can be seen from there.

## 126. `if (inCar) {`

Not drawn at the wheel. The sedan is a solid low-poly body with a painted-on windscreen
and no cabin to sit in — measured the direct way, by seating her in it and looking: her
head came out through the roof and her left arm through the door. There is nowhere in
that model for a person to be. So the car is the thing you are driving, which is what a
chase camera behind a vehicle shows anyway. Returning early also skips the whole pose
pass while driving, which is a mixer update and a dozen matrix writes a frame for a
figure nobody can see.

## 127. `const speed = moving && since > 0 ? Math.min(7, gone / since) : 0;`

The walk cycle is played at the speed she is actually covering ground, so her feet stay
planted instead of skating: the clip is authored for CLIP_WALK_SPEED, and anything else
is that much faster or slower. What she is covering, and not what she could: with the
stick pushed half way her legs used to go as if it were pushed all the way. Above her
own two feet's pace that stops being the right trade. A real runner going faster
lengthens the stride as well as quickening it, and this rig cannot lengthen anything —
so matching the ground exactly at tractor speed means 2.34x playback, which on a
one-second two-step cycle is 4.7 steps a second. §34 of the art bible measured 5.5 and
called it a cartoon, and it was right. So past the base pace the rate follows the square
root of the ratio: unchanged on foot, and at the fastest tractor 1.95x — just under four
steps a second — with about a fifth of the ground going under her feet as slide. A
little slide at a sprint is what every locomotion system in the business accepts;
windmilling legs is not.

## 128. `function textureAnisotropy() {`

How hard to filter the town's lettered textures — the signs, the shopfronts, the civic
buildings. On a GPU, anisotropic filtering is close to free and keeps lettering sharp
seen at a slant, so it gets the most the hardware offers. On a software rasteriser it is
anything but: measured on this machine, the High Street's shopfronts cost 58 ms of a 400
ms frame at full anisotropy and 14 ms without it, and the road signs 41 ms and 5. A farm
scene that draws at four frames a second there can not afford the difference, and
lettering seen by a software renderer is seen by a test.

## 129. `let intervalEma = 0;`

What is measured is how far apart the draws actually land, not how long the draw call
takes to return. Timing the call was tried first and is worthless here: GL queues the
work and returns, so everything measured one to two milliseconds and the most expensive
thing came out *fastest*. The gap between frames, by contrast, is the thing the player
and the test runner both actually feel, and it counts GPU time, driver time and the rest
of the page's main thread along with it. A moving average rather than a bucket that
empties: a bucket has no answer at all for most of its life, which makes it useless to
anything asking what this scene is costing.

## 130. `const arrowsBelongToUi = (el) => !!el && (`

Who the arrows belong to. Typing in a field was always excluded; step 12 added the plot
grid, which navigates itself with them, and a select, which opens itself with them.
Everything else — a seed button, the prompt, a tab — keeps driving her, on purpose:
clicking a seed and then walking off to plant it is one gesture, and making the player
click the background first to "give the keys back" would be a tax on the common case to
fix an uncommon one. What was wrong before this step was narrower than "buttons": the
arrows drove her from *inside the grid*, where they were also supposed to be moving
between tiles — measured at 2.87 units of walking while a plot button held focus, in a
probe written for this step.

## 131. `sky: () => ({`

The sky dome's clouds, read off the uniforms the shader actually samples rather than
re-derived from the formula — the same bargain wind() strikes. `time` is the one worth a
test on its own: it is a function of the save now, not of how long the page has been
open, and that is what makes a screenshot of the sky comparable to another one. `light`
is how much sun is on them, which must reach 0 at midnight; a lit cloud over an unlit
farm was the first version's actual bug.

## 132. `let fitted = null;`

#plotsGrid stays a plain CSS grid (see styles.css) rather than being positioned from
this camera — deliberately. An earlier version of this file projected each tile's
corners to lay the accessibility buttons out pixel-for-pixel under the perspective view,
and it was wrong in a way that only showed up under real touch input: at this grid's
on-screen size a tile's natural spacing is smaller than the 44px touch-target floor, so
neighbouring buttons' hit areas overlapped, and which one won depended on a hit-test
race between the compositor and the DOM — a tap square in the middle of one tile could
resolve to its neighbour. A CSS grid's cells can't overlap each other, so that failure
mode is gone entirely; what's lost is pixel-perfect alignment between an invisible
button and its receding tile, which costs nothing since neither is ever seen at the same
time (see the opacity rule on .plot).

## 133. `document.addEventListener('visibilitychange', () => {`

A backgrounded tab is where rAF genuinely stops — the browser simply never calls frame()
again until the tab is visible, at which point the one call that does land carries a
real-world gap that can be minutes long. Catching that here, at the instant it closes,
means the walk step below can credit real elapsed time unconditionally: this is the only
place a gap needs discounting, so it is the only place that does it, rather than a
per-frame cap that cannot tell why a gap happened. A version of this used to live as
Math.min(dt, 0.1) inside frame() — capping every tick's step, not just the one after a
real background gap. That is wrong for a tab that is merely slow rather than hidden:
under four-worker CI contention on this box's four cores, rAF itself starves to a
handful of ticks a second while the tab stays fully visible the whole time, and each of
those rare ticks was still only allowed to credit 100ms — so a walk that should finish
in under a second was measured taking upwards of five, well past what "planting a seed
costs coins and fills the plot" and its neighbours were waiting on, and that pair failed
10 of 12 runs at --workers=4 with the cap in place. Removing the cap and discounting
only the one real gap fixed it: the same stress run held 12 of 12.

## 134. `lastDrawAt = 0;`

Both of these are per-frame flags that the frame which would have set them never
reached, because it returned early while the context was gone. Clearing lastDrawAt also
keeps the interval that spans the outage from being charged to the frame budget as one
catastrophically slow frame, which would step the quality tier down for a stall that was
not the scene's doing — the same reason the hidden-tab path zeroes it.

## 135. `syncPrompt();`

The one piece of the draw pass that is not drawing. syncPrompt only writes to a DOM
button, and that button is the sole way a player using a screen reader is told what is
within reach — the visual panel above tells them nothing. Skipping it here would also
have left reachable() and the prompt contradicting each other for as long as the outage
lasted, which is a disagreement no caller should have to know about.

## 136. `if (document.hidden || !farmTabVisible()) {`

Backgrounded tab, or a different in-game tab open: nothing to draw, so skip the GPU work
entirely rather than render an invisible scene. Forgetting when we last drew is what
keeps the gap spent on the Market from being charged to the budget below as a very slow
frame — the first draw after coming back has nothing to be measured against. This is
deliberately not a "ignore any gap longer than X" rule, which is what it was first
written as. That version could not tell a slow frame from a tab that wasn't drawing, so
it went blind at exactly the frame times the budget exists to catch: on the software
rasteriser here every interval sat above the threshold and the average never moved off
zero, quietly disabling the step-down on the machines that need it.

## 137. `if (shadowsAfforded) renderer.shadowMap.needsUpdate = true;`

One shadow map per frame, asked for by hand. Left on autoUpdate, three.js rebuilds the
map at the start of *every* renderer.render() call — and on the composer tiers there are
several a frame, because RenderPass renders the scene and SSAOPass renders it again for
depth and normals. The map was being drawn twice a frame for one frame's worth of use,
which step 14's instrument caught as an exactly doubled count: 234,768 triangles charged
to shadow casters whose geometry adds up to 117,384. Costs nothing when shadows are off,
where needsUpdate is never read.

## 138. `wakeAtHome();`

Every shader the scene already has, compiled now, as part of loading. Three.js otherwise
compiles a material's program the first frame something drawn with it is in view, and
Farm City brought half a dozen new ones — stone, brick, two atlases, water, the flag,
the clock's hands. On a software rasteriser each costs a noticeable fraction of a
second, and all of them landed on the first frames of play, which the walk credits in
full: the phone test that steers her onto a plot with the stick went from four runs in
four to two in three. Models that arrive later still compile when they first draw, as
they always have. Khoni's, that is, since that is where she is by then. The country's
are compiled in the dark as she drives out into it.

## 139. `renderer.toneMapping = THREE.ACESFilmicToneMapping;`

This is here because the plain sky below does not work without it. Sky.js's atmospheric
model outputs unclamped HDR radiance by design; with the default NoToneMapping every
pixel above 1.0 just clips to flat white — hills in silhouette against a blown-out
sheet, not a sky. three.js's own Sky.js example pairs it with this same tone mapping and
exposure for that reason, not as a style choice. Nothing else in the scene asks for it,
and picture.js has a curve of its own.

## 140. `const setting = heaven.sun.alt > 0 ? heaven.sun.alt : heaven.sun.alt * 0.2`

The dome's own model of the air stops when the sun does: by two degrees below the
horizon it has the whole sky black, where in life it is another hour before the last of
the light has gone out of the west. So below the horizon it is told the sun is going
down a quarter as fast, which draws the afterglow out to the length a real one has, and
farmEvening puts in the rest.

## 141. `const cropPaint = windify(rich?.plants`

Every crop starts as the same two sprouts regardless of what it will become — the same
beat the 2D grid's 🌱/🌿 swap keeps. From there on it is itself, first green and then
ripe, and what has gone off no longer needs to say which crop it was. See crops.js,
which draws them all: a plot's length of each, sown in rows along the bed.

## 142. `has to reach all of them: the crop field and the pasture where they`

Now that the field's and the pen's footprints both exist, here is where "flat" stops: a
rectangle enclosing both fences plus enough margin that a post never sits in the
transition band. Outside it the ground is free to rise — the tile grid, the pen floor
and the farmer's walk all assume y=0, so nothing gameplay touches may tilt.

## 143. `that small forced every building in it to be built as a model of a buildin`

The farm is four rooms now, not one field and a pen, so the flat ground has to reach all
of them: the crop field and the pasture where they already were, an orchard to the north
and the dooryard she comes out into to the south. These bounds are the whole of the
working farm — what stays level, what she may walk on, and what the hills start beyond.

## 144. `const TERRAIN_SEGMENTS = 72;`

Kept at roughly 1.25 units between vertices, which is what it was before the farm grew:
raising TERRAIN_HALF alone would have stretched the same 48 segments over half again the
distance and flattened the hills into ramps. The cost is 72² × 2 triangles against 48² ×
2 — about 5,800 more — which the draw-cost test's ceiling has room for (measured, see
that test).

## 145. `const GRASS_BLADE = 0x87b356;`

What a blade of the scattered ground cover is painted, as opposed to what the Nature
Kit's file says it is. Deliberately a shade lighter and a touch yellower than GRASS_A,
which is the relationship a real tuft has to the turf around it: it catches more sky, so
it reads brighter, and it is the same plant, so it reads the same hue. Sampled against
the terrain rather than chosen in the abstract — see scatterInstanced.

## 146. `function pondEdge(theta) {`

A perfect ellipse reads as a swimming pool. This is the same trick the terrain's noise
plays, in one dimension and without the lattice: two low harmonics on the radius, so the
outline bulges and pinches by about a tenth of its width. Deterministic and closed-form
because the walk exclusion below has to agree with the geometry exactly — a seeded
random edge would mean storing it.

## 147. `function radialDisc(tMax, yFn) {`

One centre vertex and POND_RINGS rings of POND_SEGMENTS around it, out to tMax of the
bank's outer foot. Both the bank and the water surface are this shape at different radii
and heights, so it is built once and handed back with each vertex's own t — the caller
needs that to colour mud against grass, or to fade the water from deep to shallow,
without working out a second time where the vertex came from.

## 148. `const WET_MARGIN = 0.16;`

How far past the waterline the bank stays muddy, as a distance along the radial profile.
Widened from the 0.09 it was first built with once the water above it learned to fade
out at the edge: with an opaque disc sitting on top, all this band could ever be was a
thin brown line drawn outside the water, and a thin line is what it looked like. Now the
surface thins to nothing over the shallows, most of the damp ring is seen through* water
rather than beside it, and it has to be wide enough to still read as a bank once the
water has taken the inner half of it.

## 149. `const pondBankMaterial = new THREE.MeshStandardMaterial({ vertexColors: tr`

The bank borrows the terrain's compile hook rather than declaring its own material
outright. It is painted by terrainVertexColor and butted straight up against the terrain
sheet, so without this it was the one patch of ground in the farm with no grain and no
patchwork on it — a smooth ring sitting inside a field that has both, which the broad
octave above would only have made more obvious. Two materials producing identical shader
source share a compiled program, so this costs nothing beyond the material object.

## 150. `function syncWater(now) {`

Everything the shader cannot know for itself, refreshed per drawn frame. The sky colour
and the sun are taken from the same scene objects syncSky just set rather than
re-derived from the clock, so the pond reflects the sky that is actually behind it at
dusk instead of a second guess at it.

## 151. `const KHONI_WAYPOINTS = [`

The road to Khoni, and the only one that does not end anywhere on this map. It carries
straight on where the market road swings south, and runs east off the edge of the world;
what is over that edge is a town with a scene of its own — see the section on Khoni,
below. The last point is as far as a car is let go, and driving up to it is what gets
her there.

## 152. `house: { x: -27.2, z: -22.4, radius: 9 },`

Not the same size, because the two places are not. The cottage is a house and a garden
and nine units holds all of it; the villa is a forecourt, a fountain and a block
thirteen and a half across, whose own middle sits 10.06 from where the lane puts you
down. A radius of 10 left the villa itself outside its own grounds — caught by the test
that every prop must be *somewhere*, which is exactly the job that test was written for.

## 153. `function nearestOnRoad(x, z) {`

Progress along the road to market, which is what "how far along" means to the errand and
to the tests that drive it. Deliberately not the nearest of the three: a car sitting on
the junction would otherwise report an `along` belonging to whichever branch happened to
be a centimetre closer, and the steering that reads it would swing onto the wrong lane.

## 154. `const CAR_RADIUS = 1.1;`

How wide the car is taken to be, in the one sense anything outside the driving code
cares about: how much road it needs. Declared up here with the other clearances rather
than down with the handling, because the foliage scatter has to know it — a trunk is a
solid the car stops dead against, so where a tree may stand is decided against the width
of the thing that would hit it.

## 155. `const HOUSE = {`

The five houses the shops are under: how wide each is, how high, how deep, and how far
in front of the middle of it its wall stands. They were a kit's once, and measured; now
they are drawn to these (country.js), and the shops' own rooms are made to fit inside
them. Two storeys to four, and no more: a town, and not a city.

## 156. `{ id: 'nature/plant_bush', x: -10.4, z: -3.9 },`

--- where the farm was --- A farmhouse stood to the west here once, then a stable; the
beds were in the middle and the barn to the east. They are behind number 7 in Khoni now
(see the yard, at the top). What was planted round them has been left, and so has the
stall by the road. All of it knee-high, and clear of the pond: there is a test that
nothing stands in the water.

## 157. `{ id: 'nature/tree_pineDefaultA', x: 30.5, z: 9.3, h: 5.6, blocks: 'trunk'`

--- the grand villa, out east past the long bend --- "Cypress avenue, fountain, the lot"
is what the card has always promised. The avenue is placed by hand, in pairs, because an
avenue is the one planting in this game that must not look natural; and each of them
clear of the lane by TRUNK_ROAD_SETBACK, since a trunk stops a car.

## 158. `{ id: 'nature/tree_default', x: -4.6, z: -6.5, ry: 0.3, h: 4.7, blocks: 't`

--- the orchard, north: rows that loosen toward the hills --- Turning the whole of it
together, all six trees at once, reads as a season changing: see syncSeason and
orchardTrees. A fruit tree she picks from is three times her height and the pines behind
four, and no two of them are nearer than three and a half units.

## 159. `loaded alongside — see the PROPS comment above and syncSeason, below, for `

Loaded after the scene is standing, like the farmer, so nothing waits on the network to
start playing. Failures are per-prop and silent beyond a warning: a farm missing its
windmill is still a farm, and a rejected promise here must not take the rest of the
dressing down with it.

## 160. `let town = null;`

The town she has driven to, or null while she is anywhere on this map. It is the same
kind of thing as `inside`, one size up: a place with a scene, a ground and solids of its
own. While it is set, `at` and `carAt` are places in that town, so anything here that
compares them with a place on the farm has to ask first.

## 161. `const HER_CAR = 'car/sedan';`

Resolves once every prop has either landed or failed, so the foliage scatter below can
wait for the footprints above to exist instead of racing them and sowing grass through a
wall. The per-prop `catch` is what keeps one model that 404s from stranding the scatter;
allSettled is belt and braces over it, and says the intent — this is a barrier, not a
promise that everything arrived.

## 162. `let drawnSize = null;`

The day starts in the garden behind number 7, and nothing out in the country can be seen
from there. So only what is in the first picture is made before it: her car, which is on
the drive. Everything else out here waits until that picture is up, and then comes a
piece at a time.

## 163. `const routeById = (id) => ROUTES.find((r) => r.id === id);`

Where the roads go, by name — the places a sign can point at. Each is the end of a
route, because a sign's claim is "this road takes you there", and the end of the road is
where there is. The same table is what the test searches the road network for, so a
label and the place it is tested against cannot drift apart.

## 164. `const SIGN_SETBACK = ROAD_WIDTH / 2 + CAR_RADIUS + 0.4 + 0.3;`

How far a sign's post stands from the middle of any road: half the carriageway, the
car's radius, the post's collision half-width, and a margin. Derived the way
TRUNK_ROAD_SETBACK is, and for the reason §40 recorded the hard way — a signpost is
solid, and one placed by eye at the roadside stood in the market carriageway.

## 165. `swings hard west at the plateau's edge to come into the square, and`

`near` is on the levelled ground, just inside its edge, which is where a town begins.
The first targets were a few units short of it, and the search walked back towards the
farm until it found a clear verge: the city road's board ended up one unit outside the
farm's own north fence, welcoming the orchard to Farm City.

## 166. `piece(drum(FOUNTAIN_R, FOUNTAIN_R + 0.1, 0.68), 0.34);   // the basin wall`

Tiered, and the tiers have to be told apart at a glance or it is a drum with a lid. The
first proportions gave it an upper bowl half the width of the basin on a short plinth,
which from the drive read as a parasol; the bowl is a third of the basin now and stands
clear above it.

## 167. `SOLIDS.boxes.push({`

And a collider, because the first build had none and the car parked inside* the basin —
straight through the stonework and out the far side. A fountain is masonry; it stops
things. Registered as one box on the same list the buildings use, so the walk, the drive
and the foliage all learn about it at once.

## 168. `function scatterPoints(rng, count, xMin, xMax, zMin, zMax, accept) {`

Rejection sampling over a box, kept to whatever the caller decides counts as open ground
— grass wants the flat farm itself, the tree fringe below wants the hillside just past
it. Capped by attempts rather than trusting the count to land: a farm this cluttered can
reject a lot of candidates before finding open ground, and an unlucky seed must still
terminate.

## 169. `if (blocks === 'trunk') {`

A collider per trunk, for the species that asked for one. Same shape addSolid gives a
hand-placed tree, and the same TRUNK_FRACTION of the drawn height — a scattered pine and
a planted one are the same tree, and the player has no way of telling which is which.

Only trees ask. Grass, bushes and the small rocks stay passable on purpose; see the note
by the scatter calls for the measurements that decided where that line falls.

## 170. `const onHillside = (x, z) =>`

...and nothing may stand in the road, which is the same rule one step further out. The
hillside fringe's own bounds stop short of the market, but they cover the first dozen
metres the road climbs through, and a pine in the carriageway is worse than a pine in
front of the lens: one spoils a screenshot, the other is a tree the car drives into.

## 171. `const grassMeshes = [];`

The two grass populations' own InstancedMeshes, collected as they land — syncSeason
hides them under snow rather than styling grass blades that have no winter texture to
switch to. Trees stay off this list on purpose: bare branches read as winter well enough
on their own, and the kit has no snow variant for them either (checked, not assumed —
see docs/ART_BIBLE.md).

## 172. `const ANIMAL_MODEL = {`

Real, animated Kenney models rather than a box or an icosahedron — the same Cube Pets
kit assets.js already has a target height for. Sheep stands in for
cube-pets/animal-polar: the kit ships no sheep, and a polar bear is the closest
four-legged silhouette it has at this scale. Already recorded as a gap in the art bible;
not new to this step, just finally on screen instead of only in the 2D tab.

## 173. `function penGridSlot(kind, index) {`

Where an animal is drawn when it has not taken a step of its own yet — the same grid the
old boxes stood in permanently. Roaming, below, moves an animal away from this point and
never puts it back; it exists only as everyone's first frame, so buying a fresh cow
still has it appear where the pen's own layout would put it rather than at the origin.

## 174. `const animalPool = {};`

One independently animated model per pen slot, loaded once and reused — not the
InstancedMesh the boxes used, which shares a single clip clock across every instance.
That is fine for a bob that can never fall out of step with itself, and wrong for
idle/walk/eat blending, where every animal in the pen needs to be free to be on a
different clip at a different point in it from its neighbours.

## 175. `const BEDDED_AT = -3; // degrees, for the sun`

When it is dark they lie down: the hens as soon as they cannot see, and then the rest,
one at a time. The hungry ones stay up, because that is how she knows them; and so do
the dog and the cat, who are at work.

No such clip came with them, so it is the idle one with the legs folded under and the
belly let down on to the grass.

## 176. `const ready = Promise.resolve(built);`

Resolved rather than returned bare, because the caller awaits this. It used to await a
network fetch of a glTF; there is nothing to fetch now — she is built from arithmetic in
under a millisecond — but a promise here keeps poseFarmer's swap path, and the tests
that watch her appear, working exactly as they did.

## 177. `moveWithCollision(at.x, at.z, at.x + Math.sin(to) * on.far, at.z + Math.co`

What is solid is taken out of it; not the pond, deliberately, for the reason recorded
there. Whether she is there goes by the step she asked for and not the one she got: a
job must finish when she has walked far enough, not when collision agrees she is at it.
Those are the same thing here, because the way was looked for where nothing stands.

## 178. `let worldRef = bridge.getState();`

Starting over, and picking up a newer save from another tab, both swap the whole world
for a different one. A job queued against the old farm means nothing against the new one
— plot 3 is a different plot now — so the round is dropped rather than carried over. The
object identity is the signal: the rules replace `state` wholesale in both cases.

## 179. `const BODY_RADIUS = 0.25;`

How much room she takes up, for the purpose of not being inside things. Not half her
bounding box, which is 0.86 across and mostly arm: her body is about half a metre
through the shoulders, so the walls are held a quarter of a unit off her centre line.
Too generous a figure reads as an invisible fence standing off the real one; too mean
lets her nose through a wall before she stops.

## 180. `let enter = 0;`

The slab method, one axis at a time: the step enters the box at the latest of the two
axes' entry fractions and leaves at the earliest of their exit fractions. Entering after
leaving means it missed. An axis with no movement is a pass or a miss outright,
depending on whether the start is already between that axis's two faces.

## 181. `for (const p of solids.posts) {`

Trunks are the pond's push exactly: where she is trying to end up, moved straight out to
the rim. Only the destination is consulted, never the step that got there — a step that
ends clear of a trunk is never touched, which is the property that stops a farmer
standing on a rim from having her next step cancelled for grazing the tree she is
already leaning on. Short steps are what make that safe, and moveWithCollision
guarantees them.

## 182. `const MAX_SUBSTEP = 0.25;`

The longest piece of a step any collision test is ever shown. Comfortably under the
smallest thing in SOLIDS — the narrowest trunk holds her off at 0.61, so 1.22 through —
so nothing can be jumped over, and well above an ordinary frame's 0.07, so in the
ordinary case the loop below runs exactly once and costs a divide.

## 183. `const CLIMBS = 'stair'; // which is in everybody's way but hers`

A cow in an alley fills it, from wall to wall as it seems to somebody keeping clear of
it. Who goes on walking into one all the same gets by: from then on, and until it is
left behind, it is as narrow as it is; and if that will not do, for there are alleys no
wider than a cow, it makes room.

## 184. `function clampToWalkable(fromX, fromZ, x, z, out) {`

...and then the world, over the top of all of it. The regions are hand placed and two of
them overhang the ground: the market square's walk circle reaches z 47.3 and the villa's
x 49.3 against a terrain that stops at 46. Clamping here rather than shrinking those two
radii keeps the rule in one place and makes it true of the next place added as well.

## 185. `let heldOn = null;`

Behind the house she goes in at a door towards the camera, and it is not where it was;
and so she does at the Pharmacy. What was the way in stays it until the stick is let go
of or turned: she would be out again before anybody had seen that she was in. `turned`
is by how much out is another way there: a street in Khoni runs as it likes, and its
rooms all lie one way.

## 186. `const BESIDE = 0.5;`

Pressed on towards a door and stopped by the wall a little beside it, she goes the last
bit along the wall by herself, and in: with a thumb on a telephone nobody stands half a
metre further along on purpose, or behind what stands next to it. Not where the stick
says away from it, and not from in front of the rest of a shop's window, which there is
something to see in. Out of a room it is from further: that wall is behind whoever
looks, and turning round has carried her along it.

## 187. `let shopOpen = null;`

null rather than false, so the first frame always counts as a change and pushes the
answer across. Starting it at false would have matched the real state at the farm gate
and therefore pushed nothing — leaving script.js on its own open-by-default, with the
shop trading happily until she drove to the market and back. The default there exists
for builds with no scene at all; this is the scene taking ownership of it.

## 188. `if (bridge.counter.open()) { const about = bridge.counter.spot(); if (abou`

The tools are sold over Hardware & Feed's counter: she has to be standing at it, inside.
It used to be a circle 6.5 across on the pavement out front, which made stopping the car
outside the shop the same thing as shopping in it — and made the counter in there, once
there was one, a piece of furniture.

## 189. `const CAR_STEP = 0.05;`

However long a frame took, the car is driven through it in steps short enough that
nothing on the way is jumped over. A frame is never cut short here (see lastStepAt), and
one that had stalled for two seconds used to move her twenty-four metres at once and
only then ask what was there: through a wall, or a minibus. Walking has been taken in
pieces all along.

## 190. `turn. A vehicle whose wheels are welded is a sled, and at twelve units a`

Sits the car on the ground and leans it into the slope it is crossing. The pitch and
roll are read from terrainHeight a wheelbase apart rather than from any surface normal,
which is the same trick a physics engine would use with four raycasts and costs four
arithmetic calls here.

## 191. `carLamps = {`

Placed off the body's measured box rather than by eye: it runs x ±0.75, y 0 to 1.15, z
±1.275 in its own space. The first attempt put them at z ±1.02 and x ±0.30, which buried
all four inside the bodywork — four lamps lighting the inside of a car. A hair proud of
the panel is where a lamp goes.

## 192. `const TO_A_CRATE = 12;`

What she has with her, to be seen: in crates, like those in the storehouse and drawn by
the same hand. Two in her arms are all she can carry. Six go on the roof of the car, on
a rack, which is how anything gets to a bazaar there; everything she is taking is in one
of them, and what there is most of is in more than one.

## 193. `const CHASE_BACK = rich ? 6.9 : 8.5;`

The chase camera. Behind and above, easing rather than rigid, and aimed a little ahead
of the car — the three things that separate a camera that follows a car from one bolted
to its roof. The easing is also what makes a turn read as a turn: the shot swings in
after the car rather than with it, which is the whole look of driving in a game seen
from outside.

## 194. `const hands = { want: rich || small ? { ...AT_HOME } : null, theirs: false`

Behind her shoulder, on a machine that can draw what is to be seen from there
(shoulder.js). It comes down when she first walks anywhere, so that a visit still begins
with the whole of the garden; in a hand it begins there too, and comes down of itself.
After that it is wherever the player last put it.

## 195. `const inPlan = (x, y, z) => { const q = inYard({ x, z }); const [a, b] = y`

Until somebody lives here there is nobody to follow, and it goes to and fro across the
end of the beds, looking at the house. Held upright a picture is all sky and question,
so there it looks lower. The seconds are for a test, and for the picture that stands in
for this one (door/).

## 196. `const SWING = 1.15;`

And it swings round after her as she walks, so that a street with a bend in it can be
walked with one thumb. Only by how far across the picture she is going: straight up the
screen it does not turn, and straight down it, which is somebody coming back towards the
camera, it does not either. Never while the player is holding it, nor for a moment
after.

## 197. `function seatView(spot) {`

A bench has its back to something as a rule, a wall or a fence, which is just where a
camera following her would be. So as she sits down it comes round to where there is room
to see her from: in front for choice, and no further than it need. Anyone who takes hold
of it keeps it.

## 198. `let upgradesSeen = null;`

What a room shows can change while the photograph of it stands: the cards at Hardware &
Feed's counter show the levels the farm has bought, and buying one is done at that
counter. So when the farm's upgrades change, every built room is restocked, and a window
whose room now shows something else is taken again. Nothing else a room shows changes
after it is built.

## 199. `const floors = new Map();`

Two floors, and neither has a way to the other but by the stairs outside, as it was
drawn. Each is a scene of its own as a shop's room is, and stands where the house
stands: she is at home while she is in it, and where she comes out is where she would.
The town stands still in the meantime, the clock does not.

## 200. `const orElse = (what, instead) => (err) => { console.warn('farm: ${what}',`

What there is a better kind of where there is a card, one lot after another, in the
order it is missed in. First her, and then the door is opened; then her car, which until
it is there is not there at all, and what is in her pens; and then the traffic and the
town, which have others standing in for them.

## 201. `let talk = null;`

What there is to do there on foot: talk to somebody, run an errand for them, sell at the
bazaar, sit on a bench, and go home on the minibus. Who is where belongs to people.js,
what is said to talk.js, how it is shown to speech.js and what it is worth to script.js.
This is only what is in reach, and what the button then does.

## 202. `let gone = Math.hypot(at.x - wasAt.x, at.z - wasAt.z); if (gone > Math.max`

How far the ground says she has come since the last picture, and so how fast: by the
whole of the time there was between them. What is more than anybody runs in that time
she was put there. (It was more than three metres, and so with half a second to a
picture her legs stood still while she ran.)

## 203. `for (const built of [scene, yard]) built.traverse((obj) => {`

Every material but the sky's opts out of the tone mapping the renderer turned on above.
That mapping exists because Sky.js's HDR output clips to white without it — nothing else
in this scene has that problem, and everything else was tuned, carefully, entirely
without it (the day/night lighting curve is step 9's, and ACES's toe crushes toward
black hard enough at low intensity that reaching for it there would mean re-deriving
that whole curve rather than trusting what already shipped and was already verified).
One pass over everything already built, instead of setting the flag at each material's
own construction, is what keeps this true as the farmer and the herd — built above but
never named here — join the scene without each one having to remember to opt out.

## 204. `carParts: () => {`

The moving parts of the car, which are what separate driving a vehicle from sliding a
vehicle-shaped object across the ground. A test can watch the wheels turn with the
speed, the front pair follow the stick, the shell lean on its springs, and the lamps
answer the brake and the hour.

## 205. `penAnimals: () => {`

Where each kind's livestock is standing, so a test can ask the one question the whole
feature turns on: is the herd you bought inside the building it is meant to be inside?
Positions are live — roaming moves them — which is the point; a row that reads as
indoors only on its first frame would not be worth much.

## 206. `onRoute: (id, x, z) => {`

The per-route pair of the two above, so a test can follow any lane the way the market
errand already follows its own: ask where you are along it, then ask where it goes next.
Without these, driving the branches would mean steering at the destination in a straight
line, which is not what the road is for and would prove nothing about whether the lane
actually goes there.

## 207. `actually placed — see SOLIDS. A test can ask whether a point is`

Step 14. What the last drawn frame actually asked the driver for. The frame budget above
measures how long frames take, which is a property of the machine as much as of the
scene; this is the part that is purely the scene's own doing and means the same thing on
every machine, which is what makes it something a test can hold to a ceiling. `calls` is
zero when the farm is not on screen, because a frame that is not drawn is not charged
for — see frame().

## 208. `solids: () => ({`

The farm's solid footprints, measured off the models that were actually placed — see
SOLIDS. A test can ask whether a point is inside one without having to know which
building it is, and can check the assumption the job queue rests on: that nothing solid
stands within reach of a plot, a gate or an animal. `solidsReady` is the props having
landed, since an empty SOLIDS would let every one of those questions answer "no" for the
wrong reason.

## 209. `walkClamp: (fromX, fromZ, x, z) => {`

Where one step on foot from (fromX, fromZ) towards (x, z) is allowed to land, by the
region rule alone — before any solid gets a say. The town's walk region is a rectangle
laid along a street, and the way to know a player can walk the length of it is to ask
the rule that holds her, not to time a stroll on a three-frame-a-second rasteriser.

## 210. `lighting: () => ({`

How the scene is actually lit, which is the honest question to ask of a graphics pass.
`shadows` says whether this machine earned a shadow map at all — false on every software
rasteriser, which is what CI runs — and the rest is the shadow camera's own footprint,
so a test can check it still covers the farm after somebody moves a fence.

## 211. `pondProfile: () => {`

The pond's vertical profile, which is what the shoreline is built on. A test can check
that the water actually shallows out — that there is a spread of depths across the
surface and not one flat slab with a cliff at the rim, which is the shape that made it
read as a disc of paint — without knowing anything about the shader that draws it.

## 212. `let frameDt = 0;`

The seconds the last frame handed the movement code, kept so a test can ask questions in
the units the movement actually works in. Wall clock from outside the page cannot answer
them: this scene runs at a handful of frames a second on a software rasteriser, so an
observation taken between two animation frames is quantised to a sixth of a second and a
rate and a teleport look alike.

## 213. `let contextLost = false;`

A phone short of memory can drop a page's WebGL context at any moment, and some of them
never give it back. The canvas is then transparent, and .farm-scene's own background
shows through it under controls that look perfectly operable.

three.js does its part: it calls preventDefault, which is what permits a restore at all,
and rebuilds every buffer and texture when one comes. What it cannot do is say anything,
or cope with a restore that never arrives; and the game would go on behind a blank
rectangle.

## 214. `const RESTORE_GRACE_MS = 6000;`

How long to let the browser try before handing the player the reload button. Long enough
not to flash it at a loss the browser was always going to undo in a moment — on a
desktop that recovery is usually immediate — and short enough that nobody sits looking
at a dead farm wondering whether it is their turn to do something.

## 215. `bridge.commitSave?.();`

Committed by hand before going, rather than trusting the pagehide handler a reload also
fires. It costs one write and it is the difference between a recovery and a recovery
that eats the last few minutes of play, on the one path in this game whose whole reason
for existing is that something already went wrong.

## 216. `renderer.info.reset();`

Zeroed on the way past, so drawCost() reports what this frame cost — nothing — rather
than holding up the last frame drawn before the player switched tabs. Without this the
instrument reads as though the scene were still drawing a farm nobody is looking at,
which is precisely the claim it exists to be able to check.
