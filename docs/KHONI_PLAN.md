# Khoni: the plan

*All seven steps are built. What each came to, with its measurements and what
went wrong on the way, is in `ART_BIBLE.md`, sections 58 to 64.*

A second town for the farm, built on the street plan of Khoni in Imereti,
Georgia. She drives there from the farm, walks and drives round it, and it is
lived in: people on the pavements, cars on the roads, a park, a church, a
bazaar, houses with yards.

The size is fixed by one thing: the map screenshot the request came with.
What is on it gets built. What is off it does not.

## What the map gave us

Traced by hand from the screenshot (1080 x 2340), each point then moved to the
middle of the road pixels it sat on, and the result scored against the image:

| Check | Result |
| --- | --- |
| Trace lying on road-coloured pixels, where the map is visible | 98.9% |
| Road-coloured pixels the trace accounts for | 96.4% |
| Junctions and road ends | 73 |
| Stretches of road | 89 |

- **Left out:** driveway-length stubs, and scraps of road cut off by the
  screen's edge that connect to nothing else in the picture.
- **Guessed:** about a fifth of the trace (19%) runs under the phone's own
  buttons and search bar. Most of that is a street that goes in one side and
  comes out the other. Three stretches do not come out, and are joined to the
  nearest street along the line they were on, and marked as guesses in the
  data. The last bend of the lane along the bottom is a guess too.
- **Names:** only the names printed on the map are used: Khoni Park (ხონის
  ბაღი), the Khoni-Matkhoji-Martvili road, Al. Japaridze Street, St. Nino
  Street. Streets the map leaves unnamed stay unnamed in the game. *(Until
  version 121: see docs/STREETS_PLAN.md for what they are called now, and
  which of those names are the game's own.)*
- **Not on the map:** what stands where. The map shows streets and two green
  areas, not buildings. St. George's stands beside the central park in life,
  so it goes in the green area next to it; the town hall, theatre, bazaar,
  flats, shops and every house are placed by eye. None is a likeness of a
  real building, and no person in the town is a real person.

## Size

One map pixel is 0.18 units, so the town is 194 x 346 units with 2,760 units of
road. That was put down here as roughly a third of life size, by eye; measured
against the open street map it is a fifth (docs/STREETS_PLAN.md). About half a
minute end to end by car, and a minute and a half on foot. *(Since version 122 it
is half of life: 501 x 896 units with 7,700 units of road, and a minute and a
quarter by car.)*

## How it fits the game

- **Its own ground.** The farm's world is full, edge to edge. Khoni is a
  separate scene, the way the shop rooms are, so the farm's draw budget and
  its tests are untouched.
- **A road there.** A new road leaves the market road at its eastern bend and
  runs east off the map. Driving out along it arrives on Khoni's highway at
  the top of the screenshot, a short way above the park; driving back out
  that way returns to the farm.
- **Flat.** The town sits on the plain, so there are no hills under the
  streets, only on the horizon.
- **Merged by block.** Everything still is merged into a few meshes per
  block of ground, so a street costs a handful of draws, not hundreds.
- **The crowd is instanced.** Every person is drawn from the same few shared
  parts, so thirty people cost about as many draws as one.

## The steps

Each step ships on its own: tests that fail when the thing is broken, a
section in the art bible, and green CI.

1. **The streets.** The road from the farm, the journey there and back, every
   street on the map, walking and driving on them, the edge of town, street
   names on screen, and a small map in the corner.
2. **The houses.** Western Georgian houses (raised, with a balcony across the
   front and an outside stair), yards, fences, gates, trees and vines. The
   camera learns not to stand inside buildings.
3. **The centre.** Khoni Park, St. George's, the town hall, the theatre, the
   bazaar and minibus stand, shops, flats, the guest house, and street lamps
   after dark.
4. **The people.** Walkers with somewhere to go, who keep to the pavement,
   cross at corners, sit in the park, stop to talk, go in at night, turn to
   look at her and get out of the way of a car.
5. **The traffic.** Cars and minibuses that keep right, slow for bends, queue,
   give way and stop for people. Parked cars, dogs, and a cow or two in the
   road, as there would be.
6. **Living there.** Talking to people, selling at the bazaar, small errands
   for townspeople, sitting on a bench, and the minibus home.
7. **Phones, and what it costs.** Frame time, draws and memory on a phone-sized
   screen, then a pass over the whole town for what earlier steps missed.

## What it will not be

Lively streets are the aim: people and cars with lives of their own. It is
this farm's own town in this farm's own style, with nothing taken from any
other game. There is no violence in it: cars stop for people, and people step
out of the way.
