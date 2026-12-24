# The graphics plan: from a model village to a place

*Working, step by step. What each step found and measured is in
[ART_BIBLE.md](ART_BIBLE.md), §73 on.*

## What was asked for

> Make a comprehensive plan to improve graphics, I was talking of smth
> comparable with gta 6. So start with graphics improvement and work step by
> step

## What that can mean here

A game like that is made by thousands of people over most of ten years, and
runs from a hundred-odd gigabytes on a machine built for it. This is a page
that has to open on a phone. It will not be that, and this plan does not
pretend so.

What makes such a game look the way it does is not mostly quantity, though. It
is a handful of things that can be had, each to its own degree, by anything
with a graphics card in it:

1. **Light that behaves**: a sun many times brighter than the shade, shade lit
   by the sky, and a picture exposed as a camera would expose it.
2. **Surfaces that are made of something**: asphalt with stones in it, plaster
   with stains down it, a tin roof that has been there forty years.
3. **Things that grow as they grow**, not green stones on sticks.
4. **Air**: haze with the sun in it, clouds that are bodies, a wet road.
5. **People with faces, clothes and weight.**
6. **Cars and beasts** that hold a reflection, or a coat.
7. **Depth behind every surface**: rooms behind the windows, gutters under the
   eaves.
8. **A camera** that looks through a lens.

So the aim is a realistic picture of a small Georgian town, in the manner of a
present-day open-world game, as far as a browser will go. None of it copies
that game's places, people, art or names: this is Khoni.

## What it is today

Twelve pictures, the same places at the same hours, taken as a machine with a
graphics card draws them. They are taken again after every step.

- Every surface in the town is one flat colour. There is not one texture on a
  wall, a road or a roof.
- The materials answer to light from one side and to nothing else: nothing
  shines, nothing is rough.
- The light is a sun 1.75 bright over shade at 0.58, and the shade is the same
  from every side. Shadows stop thirty metres off.
- The picture is not exposed: what is brighter than white is cut off, and to
  avoid that everything is kept dark. Noon looks like a dull afternoon.
- Trees are twenty-sided balls. Grass is a green sheet.
- People are jointed dolls, 300 to 500 triangles each, with painted faces.

## Four levels

The picture is chosen by the machine, and can be chosen by hand in the menu.

| Level | For | What it draws |
|---|---|---|
| **Simple** | a machine with no graphics card, and the tests | what it draws today |
| **Medium** | most phones | the new light, surfaces, plants and people; one shadow picture, half-size textures |
| **High** | good phones, most laptops | the lot, at ordinary distances |
| **Ultra** | a desktop's card | the lot, further and finer |

Whatever the level, the picture's *resolution* gives way first when a machine
falls behind, a little at a time, and comes back when it catches up. Today a
machine that falls behind loses whole effects, for good.

*Simple* stays exactly as it is. It is what 543 tests look at, and it is what a
machine without a card can manage.

## Where things come from

The licences were read in the packages themselves.

| What | From | Licence |
|---|---|---|
| Bodies, faces, clothes, hair | MakeHuman, by way of the `ara3d-data` package | CC0 |
| Bark, leaves, and how a tree branches | `@dgreenheck/ez-tree`; its bark is Poly Haven's and TextureCan's | MIT, with CC0 pictures |
| Ground, walls, roofs | drawn by the graphics card itself when the game starts, from `surfaces.js` | ours |
| Everything else | made here, as it has been | ours |

Nothing is fetched from anywhere but the game's own page, as ever, and it still
plays with the network off.

## The steps

Each one is finished before the next: built, looked at in the twelve pictures,
measured, tested, written up, and live.

### 1. Light and lens — done (§73)
The whole picture drawn in real light values and exposed at the end.
- A sun as many times brighter than the shade as it is outdoors, and shade lit
  by the sky that is there at that hour, bluer from above and warm from the
  ground, with reflections of it on whatever is smooth.
- Shadows sharp at the foot of a thing and soft at the far end, to the end of
  the street.
- The darkness in corners and under things.
- Glow round what is really bright. Film's way with colour. No jagged edges.
- The four levels, the choice in the menu, and resolution that gives way.

### 2. Surfaces — done (§74)
What everything is made of.
- Asphalt, gravel, pavement, soil, trodden earth, grass; plaster, stone, brick,
  concrete; sheet iron, tiles, painted wood, bare wood, iron, glass.
- Each with its own relief and its own shine, going the right way round on
  every face: boards along their length, ridges down the slope of a roof.
- Weather on it: damp at the foot of a wall, streaks under a sill, rust, moss,
  tyre tracks, mended road.

### 3. What grows — done (§75)
- Trees with trunks, boughs and leaves, by kind: walnut, plum, persimmon,
  poplar, cypress, fir; hedges, vines on their frames.
- Grass in blades near her, thinning into the sheet further off. Weeds along
  walls, flowers in yards.
- The beds' crops, leaf by leaf, at each stage.
- Light through a leaf when the sun is behind it.

### 4. Sky, air and weather — done (§76)
- Clouds with bodies, lit through. The Caucasus as mountains.
- Haze that is thicker low down and bright towards the sun; shafts of light.
- Rain that falls, wets, gathers and mirrors. Snow with depth.
- Night with lamps that light what is round them.

### 5. People — done (§77)
- Bodies, faces, hair and clothes in place of the dolls: the farmer, and the
  town's people of every age, dressed for the season and for Khoni.
- Walking, standing, sitting, carrying and talking as people do.
- Fewer triangles the further off they are.

### 6. Cars and animals — done (§78)
- Cars with curved bodies, paint, glass, chrome, lamps and dirt; the marshrutka
  too.
- Cows, hens, sheep, dogs and cats with the right shape and a coat.

### 7. Houses and shops, close to — done (§79)
- Rooms behind the windows, curtains, a lamp on. Glass that mirrors the street.
- Gutters, pipes, wires, cracked steps, laundry, satellite dishes, grapes.
- The shops' insides lit and made of the same stuff.
- The bazaar's stalls with real heaps on them.

### 8. The camera, and the reckoning — done (§80)
- A camera nearer her shoulder, that breathes, and holds focus.
- The picture on the whole of the screen, for whoever wants it.
- The whole of it measured again on a phone's screen; what costs more than it
  shows is taken out.
- A last walk round, by day and night, in every season.

## What will be watched

- **How long until the first picture.** 1.55 s here today. What is new is made
  after it, not before.
- **What there is to download.** 5.5 MB today. The people are the heavy part;
  they come after the first picture, the nearest first.
- **How much there is to draw.** Counted at the twelve places, at each level.
- **That it plays the same.** Not one rule changes. All the tests stay.

## What can't be known from here

There is no graphics card on the machine this is made on. Every picture is
drawn by the processor, correctly but slowly, so what it *looks* like can be
judged and how *fast* it is on a real phone cannot. That is why the resolution
gives way by itself, why the level can be chosen by hand, and why it matters to
hear how it runs.
