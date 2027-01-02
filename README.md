# 🚜 Farm Life 3D

A browser farming game. Plant and harvest crops, raise cows, chickens and
sheep, and sell what you produce at the market to expand the farm — until you
can afford a country house, or hold out for the villa.

Play it at **https://giorgijv.github.io/farm-life-3d/**

## About this fork

This started as a copy of [Farm Life](https://giorgijv.github.io/farm-game/)
([source](https://github.com/giorgijv/farm-game)) and was rebuilt around a 3D
farm: a farmer you steer to the work, animals in a long house she crosses the yard to
milk, seasons and weather over the top, and the day/night cycle driving real
light.

Everything below describes the game as it plays today. The 3D work is layered on
top of these rules rather than replacing them — the simulation, the economy and
the save format are shared with the original.

**Where it is:** number 7, St. Nino Street, in Khoni, in the west of Georgia. The
house with the rusted red roof stands behind a low stone wall with a great tree
on one side of it and a palm on the other. In front of it and beside it is the yard, full of
fruit trees and roses; up the drive a garage, which is the storehouse; behind the house a yard of
hanging grapes, and through under them, across the whole of the back, the farm. One long
building goes down the right-hand side, in four parts. The town is all round, and it is a real one (see
below): the game opens in the yard, and the gate is open.

**The house can be gone into.** Up the stair and in at the front door, or by the one behind: a
long room with a table for guests, a couch and a black piano, her bedroom, another for whoever stays with a door from the one to the
other, and a hall at each end, the one behind with a bed under its window and shelves of books by the door. Under it is
a half basement, 50 cm in the ground, with a door of its own at the front and one at the back: the kitchen,
which is the only one and has the only fire in the house; a room to sit in with a television, straight in from the
garden; what is put by for the winter, and the wine in the floor before it; and the firewood in the hall. There is
no stair inside; the way from one to the other is outside. At the oven down there she cooks what she has grown: corn bread,
khachapuri, soup, ajapsandali, pkhali, aubergine rolls and a pumpkin pie, to eat, to give to a neighbour, or to sell at the bazaar after the harvest;
and what comes off the nine fruit trees in the yard, each in its season, goes into jars for the winter, on to a shelf of her own (`docs/COOKING_PLAN.md`). When it is late, *Home to bed* takes her to her own bed, and any other is slept in by going
up to it. `docs/HOUSE_PLAN.md` has the plan.

**What's 3D:** the yard is, and you walk the farmer around it —
on a telephone the stick comes up wherever your left thumb lands: a little is a
stroll, all of it a walk, past the edge a run, and up on to the mark and let go she
keeps going by herself. Or touch where you want to go and she finds the way there; touch a
bed, an animal, a bench, a door or somebody and she goes and sees to it; touch a place on
the map and she goes there across the town. With a keyboard, the arrow keys or WASD. Up on the
stick is away from the camera whichever way you have orbited the shot, so
the controls stay pointed at the screen rather than at the compass, and she
turns to a new heading rather than pivoting on the spot. Walk up to
something and the game offers what it is for ("Plant 🌾 Wheat", "Harvest",
"Collect 🥛"); press that button, or the space bar, and she does it. Hold it until its ring is
full and she does all of them: picks every ripe bed, or sows every empty one, or feeds
whatever is hungry, and it says beforehand how many and what it costs. Clearing
a ripe field is a round she walks rather than four instant taps.

It is a kitchen garden, as they are there: four long raised beds, with film over
them in the winter, a crib for the maize, two haystacks and a fold for the sheep; an
arbour of vines with a table under it; and an orchard that is in blossom in spring, in
fruit in summer, in colour in autumn and bare in winter: apples, pears, plums, cherries, a peach,
a quince, a fig, a pomegranate and a persimmon, whose fruit hangs on into the snow. The roses are red, pink,
white and yellow: behind the wall, down the side of the drive, under the windows, in a round bed of
their own and up three walls. They come out in spring, are at their best in summer and go on
until it is winter. Each of the eight crops comes up as
itself: tomatoes tied to stakes, cucumbers on a frame, pumpkins between their leaves. The
crib is as full as you have maize, and the hay goes down as the winter does. After
dark there is a bulb over the table, one before the garage, one before the cows and one at the
gate to the farm to work by.

The long house has hens at the end by the street, then the cows, then the sty, and a toilet by
the farm. Its door opens for the farmer and shuts behind them; you stay outside, and they come out
when you ask, or when there is something to do. Nothing in the game makes them go. The animals
keep to their own places: the cows stand side by side at the manger, the pig roots about in its
straw or lies in it, the hens go about their run, the sheep graze the fold, the dog has its
kennel by the gate and the cat the shade of the grapes, and a guardian on duty goes the rounds. The
whole of the long house's side towards the yard is open, so you can see who is in there from
across it. Out of town,
by the road, where the farm was before it moved, there is
a pond that shallows into a muddy bank rather than stopping on a line, with
its own breeze crossing it in patches, an orchard that turns to autumn colour
and back, grass that disappears under winter, and rain that builds in across
the three days before a hurricane lands, greying the sky as it comes. Cloud
drifts overhead on the same forecast — fair-weather scraps most days, a sky
filling in over the three before a storm, gold at dusk and a dim overcast at
midnight — and it drifts on the game's own clock, so the same day at the same
hour gives you the same sky back. The car on
the drive is the one you take to market (below), and the gates open for it. The sun
and the moon are where they stand over Khoni on that date at that minute
(`almanac.js`), so June evenings are long and in December it is light at half
past eight; dusk goes from gold through red to blue, the bright stars are the
real ones and come out first, and the moon has the face it should. On a machine with a GPU
both cast shadows: the long house lays one across the yard,
the trees dapple the ground they stand on, and the farmer has a shadow of
her own. A steady wind leans the grass and bends the trees, and picks up in
the days before a hurricane. The ground is grass in patches rather than one
flat green — dried where the sun has been on it, deeper in the hollows — and
the surfaces have finishes now: planed timber and painted metal take a soft
sheen off the low sun that bark and dirt do not. The camera follows her and is yours
to move — drag to orbit, pinch to zoom, two fingers to pan, clamped so it
can't go underground or flip upside down. Where there is a graphics card it comes
down behind her shoulder as soon as she walks anywhere, a little further off in her
own yard than in the street, and is held by somebody: it breathes, goes with her
step, ducks under the vines, and has her in focus and not the mountains. Pinch it
back out to look over the whole farm and it stays there.

A new farm begins in its garden, with one question over it: who is running it. On a
machine with a graphics card the picture then has the whole screen, and everything else
(animals, market, dream home) is behind the button with three lines on it, or **M**.
**F**, *Escape* or the button in the corner gives the page back, and it stays as you left it.

The farmer is a person rather than a toy — six and a half heads tall, with a
neck, shoulders, a waist and limbs that bend at the elbow and knee, built from
scratch because no kit in the library has a human in it. She has a belt, a
collar, cuffs at the sleeve, soles under her boots and brows over her eyes.
She runs with her arms swinging at the stride she is actually covering ground
at, bends at the knees to pick a crop, and carries a load in front of her.

**The garage has an inside.** It is what is kept that is in it, more than a car: a big plain
building with brick at its corners and a pair of green doors, and the doorway is a gap you walk
through rather than a painting on a wall. Go in and the roof and whichever
walls are between you and the camera step aside, so you can see the room; the
walls still stop you, so you leave the way you came. What is in there is your
stores, as things rather than numbers: wheat in sacks, tomatoes in crates, eggs in
a basket and milk in cans, growing as you harvest and emptying the week you sell up.

Its doors stand open while it is light and you are at home, are shut at night, and open at any
hour for whoever comes to them. There is room for the car as well: drive in until a beam on the
floor stops the wheels, or back in, and it is there in the morning where you left it.

**The long house has to be stocked; the beds do not.** The beds come with the
house. The long house is swept and empty until you pay to bed it down, and until
you do there is nowhere to keep an animal — so the first herd is a decision
you save for rather than something the Animals tab hands you on the first
morning. Stock it once and it is yours for good. (A farm from before this
change keeps the herd it already had.)

**And it has an inside too, without asking.** The garage makes you walk
in; the long house does not, because the point of buying a cow is watching it be
there. One side of it is a row of posts under the eave rather than a wall, so
from the drive you are looking straight in: straw on the floor, a manger along the
back, and whoever you have bought standing at it. Walk in and the roof steps aside the
same way the garage's does. The hens are behind wire, with a gate in it that opens for you.

**She finds her own way.** From the cows to the beds is round the garage, in under the grapes
and through the gate of the farm. Ask for something from anywhere on the plot and she works out the
way there (`ways.js`), opens what is shut, and shuts it behind her.

**And there is somewhere to take that load: the bazaar in Khoni,** up the street
and round the corner, open from seven to six. In the garage she loads up two
crates, twenty-four things, the dearest first and whatever somebody has asked for
before that, and carries them out of the gate and along the pavement; it is a
little over a minute's walk. Or she takes the car, and everything there is goes
with it, in crates on the roof. What she has with her is what she can sell, and
the car has to be parked near enough to unload. The bazaar pays a quarter more
than the buyer who comes to the gate, and three quarters more for the one thing
everybody is after that day. The map shows the way, a bench is a good place to put
the crates down, and there is no digging with both arms full: ask her to, and they
go back on their shelves.

Out of town by the highway a country road winds over the hills to a market
village as well — stalls, a couple of houses, a signpost — where barns are sold.
The camera drops in behind the bumper and you drive. The steering only bites once you are moving and the
tightest bend is tighter than the car's turning circle at full speed, so you
have to lift off for the corners, and the grass is less than half as fast as
the tarmac. The wheels turn with the road and the front pair steer where you
point them, the shell leans into a corner and dips on the brakes, the tail
lights come on when you slow, and after dark it runs with its headlights lit.
The camera stays yours while you drive — drag to look at where you are going
and it eases back behind the car a moment after you let go. Arrive at the
market and the load sells itself.

You can stop anywhere along the way, get out and walk a few paces round the
car — to look at something, or just to stand in a field. The car waits, and
you can always get back in. The fields go on as far as the haze and the
mountains stand behind them, the same ones as over Khoni; but the car goes no
farther than a little way past the last of the roads.

**There are two more lanes, and two places to want.** The country house and
the grand villa are the two ways the game ends, and each now stands at the end
of a road of its own. One branch leaves the market road west of the old farm and
climbs the meadow to a stone cottage with a bush garden; the other runs east
off the long bend to a villa with a cypress avenue and a fountain on the
forecourt. Drive out, park, get out and walk the grounds — but the doors do
not open. They are not yours yet.

That is the point of the drive: **you cannot buy a house you have never been
to see.** Until you have driven out, the Dream tab tells you where the lane
goes and its button says so instead of offering a price; once you have been,
the card says what you found there and will sell it to you.

**There is a town, Farm City, and it sells different things from the
market.** North past the old orchard, at the end of the longest drive in the game,
is a town on its own level ground — a square, and a High Street running
forty units east out of it. Two roads go there, and they make a loop: the
city road arrives at the square, and a second road forks off it beside where the
farm was and climbs into town at High Street's east end. Fingerposts at every
junction on the map say where each road leads, and a "Welcome to Farm City"
board stands on each road at the edge of town.

High Street is a terrace of shops: a Greengrocer with fruit out on the
pavement, a Bakery with a tea-room table, a Café and a Restaurant with
tables under parasols, Hardware & Feed with sacks and barrels at the door,
and a Pharmacy across the road. Each has its name signwritten over a
painted shopfront, a striped awning, a hanging sign with a picture of its
trade, and lit windows with the goods drawn inside. **The Greengrocer can
be walked into:** go up to its door and press on, or use the "Go into the
Greengrocer" prompt. A little beside the door will do: she goes the last bit
along the wall by herself, in and out, here and at every door in Khoni. Inside is a room seen from above with its street wall
cut away, like a dollhouse. Crates of fruit and vegetables are stepped up
behind the window, and a stand of the farm's own crops runs down the side
wall. There are baskets on a table, garlic and herbs on a rail, sacks of
potatoes, and a counter with a brass scale, a till and the shopkeeper
behind it. The chalkboard over the counter shows what the market pays for
each crop. The lamps light the room after dark, and walking back out
through the door puts her on the pavement outside.

**Hardware & Feed is where the tools are sold, over its counter.** Walk in
the same way and up to the long dark counter at the back. Standing there
opens the shop, and the "See the tools for sale" prompt brings up the Farm
City tab; step away and it is shut again. Parking outside is no longer
shopping. Down the middle of the shop, the six things only it sells are on
show: a sprinkler, a sack of rich feed, a can of fertiliser, an order book
of market contacts, a model tractor and a pesticide sprayer. Each has a
card with a gold pip for every level the farm has bought, and SOLD OUT
across it once all three are. There is a pegboard of tools down one wall,
feed sacks and hay bales down the other, a wheelbarrow and watering cans in
the window, and the stock on shelves behind the counter under the shop's
board.

**The Bakery & Tea Room opens too.** Its floor is tiled navy and cream in
the shop's own blue, under floral paper. A glass counter of cakes runs
across the back on the door's side, with the baker behind it, loaves on
sloping racks, and the bakehouse through a doorway with its oven alight.
On the other side, where the table outside is, is the tea room: two tables
with lace cloths, teapots and cups, one with a stand of cakes and scones,
and a dresser of blue-and-white china between them. A three-tier cake sits
in the window.

**So does the Café**, in its half of the building it shares with the
Restaurant: teal boarding under cream walls, marble-topped tables at the
windows either side of the door as its tables outside are, and a third by
a leather banquette. The barista works the espresso machine behind the
counter, with a cake under a glass dome and bags of beans on the shelf
below a chalked menu priced in coins. There are newspapers on a rack, a
tall fig in the corner, and bare bulbs on long cords.

**And the Restaurant**, the other side of the Café's party wall: burgundy
and gold over dark panelling, on a patterned carpet, with four tables for
two in white cloths down either side of the aisle. The candles on them
are lit at dusk and flicker. A chandelier hangs by the door, paintings of
the town line the walls, and there's a rack of wine in the corner. A
waiter stands behind the little bar, and through the hatch behind him a
pot is on in the kitchen, its steam climbing out over the wall. The
bookings are open on a stand by the door.

**And the Pharmacy, across the street** — the one shop facing north, so
the camera looks in from the north. Inside, mint and white tiles, shelves
of boxes and bottles floor to ceiling down both walls, and the
pharmacist in a white coat at a long counter. Behind her, a hatch opens
onto the dispensary's bottles under PRESCRIPTIONS and the green cross.
Three big glass carboys of red, green and blue stand in the window. A
red weighing machine waits in the corner, beside a spinner of plasters
and a shelf of soap and toiletries. It's lit bright and cool by tubes
along the tops of the walls.

**Every shop on High Street can be walked into now.** Coming back out,
the street's camera stands on the street side of the door looking at the
shopfront, so she steps out with the shop behind her, and walking on
takes her away from it.

**And every shop's room can be seen from the street.** The windows and
the panes in the doors no longer show painted goods. They show the real
rooms:
- the Greengrocer's crates stepped up behind the glass;
- the Bakery's cake stand and bread on its tiled floor;
- the Café's tables at the window;
- the Restaurant's laid tables on its red carpet;
- Hardware & Feed's wheelbarrow and barrel of handles;
- the Pharmacy's carboys.

Each lamp comes on at dusk. Each room is photographed off screen from
where the street's camera stands: across the road, or from the doorstep
for the Restaurant and the Pharmacy, which the camera cannot see from
across it. The glass follows each line of sight into the room's real
walls and floor and looks that point up in the photograph, so the room
moves behind the glass as the camera goes past. Each window costs the
street one draw call. A window is photographed only when the camera can
see it from the street; until then the painted window shows.

The six windows hold 13.7 MB of photographs on a desktop and nothing
else. They used to hold 106 MB, most of it buffers each photograph kept
from being smoothed at its edges. Now every photograph is taken in one
shared darkroom, which is given back between photographs. A photograph
has about one texel for each pixel of the screen it is seen on: 512
across on a desktop and on a modern phone, whose picture is just as tall,
and less on a small, low-resolution screen. Before a room is
photographed it is drawn in pieces, a shader a frame, so arriving in
town no longer stops on the frame that first draws each room. On the
software renderer that frame was up to 800 ms; the slowest frame now is
317.

What stands right behind the glass, the window display, is photographed
on its own and drawn in front of the room. From the side or from below,
the display stands where it does in the room instead of smearing across
its floor. The Restaurant's candles now light with its lamps, which lets
two photographs show the room at every hour.

The glass is glass. It reflects the sky and the pavement, a little
looking straight in and more towards a glancing angle, and the underside
of the awning to anyone standing below it. At a slant you see the sides
of the opening it is set in. By day from the pavement there is a veil of
sky over the room; at night the room's own lamps are the light in the
window, from dusk on as they come up.

High Street ends at the **City Hall**: a stone building on a podium, six
columns under a pediment with the town's wheat-sheaf in it, and a clock
tower whose hands show the farm's own time of day. One can go in: the works
of the clock are there behind glass, the beds can be insured against the next
storm, and for four coins one gets up on the roof. Across the street is the
civic square, with a fountain, benches, flower beds and the town's flag.
On the old square's north-west corner is the red-brick **Police Station**,
with its blue lamp over the door and two police cars on its forecourt. It
never shuts; there a patrol can be had against the wolf, a uniform for a
scarecrow, and once a dog.

**There is somebody in it.** They come out of the shops and go into them, sit
at the tables outside the café and on the benches by the fountain, sell from a
stall in the old square and from both at the market, cross at the zebras, and
stop to talk if the farmer does. By eleven at night there is hardly one.

The streets have stone pavements and kerbs, Victorian street lamps with
hanging baskets, bunting along the shops, and two zebra crossings with
blinking amber beacons. **At dusk the lamps come on**, each throwing a pool
of light on the paving, and the shop windows and the City Hall's brighten
with them. The two shops are deliberately not the same shop:

- **The market village**, south, trades farming goods. It buys your harvest
  and it sells the barns you keep it in.
- **Farm City**, north, sells the equipment that makes the farm better, on
  its own tab and over Hardware & Feed's counter —
  sprinklers, feed, fertiliser, contacts, and two things you can only get in
  town: a **tractor** that takes 15% a level off the time it takes to cross
  the farm, and **pesticide** that keeps a ripe crop standing 25% a level
  longer before it spoils. The other five shops of its High Street have a list each: a
  loaf or a dinner, there or in the bag, a coffee for quicker feet, wax for the
  ears, a drench for the animals, seed by the bag. Nothing is sold that would be for
  nothing just then.

**And home is a town too: Khoni.** It is on its real street plan: every street
on a map of the middle of the town, traced, from the highway down past Khoni Park
to St. Nino Street, where number 7 is, and half as far from one to the other as in
life. You can drive or walk all of it. The highway goes out to the country road, a little way past the villa's
turning. A map in the corner
shows where you stand and which way you are going, where you have just been, and a pin where
your car is parked, with the street and the distance written under it. The farm house has a mark on it and so has the bazaar,
and when they are too far off for it, at the edge on the side to go to. It
opens to show the whole town with its streets by name, and turning into a street
shows what it is called, in Georgian and English, as the plate at the corner does.
The names are the real ones where a map has one, part of them ©
[OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, seven looked up on Google Maps;
eleven small lanes and seven dead ends that no map names are called after the street they leave (docs/STREETS_PLAN.md). Gegia Street,
round the corner from number 7, is laid out house by house as it is in life, from the ground where the boys play to the last garden. The snow of the Caucasus stands
along the north. Along the streets are some three hundred and fifty houses of the
kinds that stand there: brick over a rendered ground floor, with white stones up the
corners and a roof of grey slate; the same in white; low ones; and wooden ones with a
balcony across the front. Each has a yard with whitewashed fruit trees and a gate you can walk in at, in a
fence of river stones, white iron, sheet, pickets or concrete, and before the gate a slab over the open gutter; and behind them gardens and fields: hazels,
maize, vines, tea and hay. Their windows light up in the evening,
and the whole town turns with the seasons. In the middle is
**Khoni park** as it stands there: the gate of white columns, walks paved with large pale
flags, a tall block of stone with a bust on it, a basin under a willow, benches, a
playground, and planes, limes, spruces and cedars twice as high as a house, their
trunks painted white. One can walk in by eight gates, sit down, watch a game of
backgammon, buy a glass of sunflower seeds and have the pigeons round one's shoes;
they fly up if one runs at them, and in summer there are swallows. Round about it are St. George's church, a football pitch, the theatre, the museum, the
town hall, two schools, the hospital, the police, the old cemetery under its trees, a bazaar, a street of shops with Georgian signs, and lamps that come on at dusk.
People walk to the shops, sell from the stalls, play backgammon in the park,
sit by their gates, stop to talk, look up as the farmer goes by, and get out
of the way of her car. There is traffic, which keeps right, queues, stops for
people and has its lights on at night, a yellow minibus that calls at the
bazaar, and now and then a cow in the road that everybody waits for. The dogs
that are loose there can be petted: one of them goes along with her for a while then.
The **bus station** is where the map has it, on P. Kakabadze Street: a yard of
old asphalt with a platform under a tin roof, a row of painted kiosks, and a
ticket office with a clock that is right and a board of what leaves next. Every
other minibus comes through it.
And there are things to do there. Stop to talk to anybody and they stop too,
say hello in Georgian and pass the time of day; some have an errand to ask,
eggs for a grandmother's gate or a jar of something across town, and pay for
it. The bazaar buys the harvest off her arms or out of her car. The benches can be sat on, and the minibus will
take you home.
All fourteen shops on the main road can be gone into: the baker with a round oven in the
floor, khachapuri, a café with a piano, cakes, the butcher, a wine cellar and the general
shop, where there is something to eat or to take along; and the pharmacy, the hairdresser, the
shoemaker, the flowers, the books, the post office and the bank, where one has something done.
Whoever is behind the counter has a list: coffee that makes for quicker feet, bones for the
dogs, a torch for the way home at night, a box of cakes or a jug of wine for the neighbours,
who remember it; boots, a haircut that is to be seen from then on, a rose for the path.
So can the four that belong to the town, and the five that belong to everybody: two schools, the hospital, the police and the petrol station. In St. George's one lights a candle; in the museum are
six things and what there is to be said about them; the theatre has a play every evening at
seven, and a seat in the second row; and at the town hall there is a stall of one's own to be had,
and somebody who writes down what the farm is called: it is on a board over the gate from then on.
**And there is something for whoever is only passing through.** Under the roof of the bazaar are cheese, honey, spices
and walnuts, and a hive to take home; at the bus station four kiosks, and a ticket office with a day in Kutaisi, where the
harvest fetches a third more and one comes back with a postcard; and there is a guest house for a night that nobody hammers in.
**And one can knock at the neighbours'.** At Merab's somebody is always just about to eat, at Zhuzhuna's one walks on newspaper,
at Gela's there is an engine on the table, and at Zurab's there is one chair too many, on purpose. Who is in is whoever is not
out in the street; and what they have there is not to be had in any shop.
**And at everybody else's**: some three hundred and fifty houses and six flats, each with somebody else's name on the door, a photograph on the wall that
there is something to be said about, and the one thing that is made there: honey, stockings, a handle for one's spade, tea to sleep on.
Whoever works is out until half past five.
That makes 388 doors, and at every one of them a finger is all it takes: in, over to whoever sells, something bought, and out.
`docs/KHONI_PLAN.md` is the plan it was built to, one step at a time.

**The farm is there**, at number 7 on St. Nino Street, and its day is a real one.

**A new game begins at the bus station**, off the minibus, with a bag and a letter
from a grandmother. In it is a drawing of the place, and the first thing to do:
find number 7, and Tsiala from over the road, who has the key. Walk there, ask anybody the
way, or wave for the minibus. Then comes the first day, one thing at a time, from
the first bed to the first hen. A game that was going already is offered it once,
keeps everything it has, and can have it later from the Market tab.

**The four houses round it are somebody's**: a soldier's over the road, with a white car in the yard, its boot open, and a stair up to the balcony;
beside it Zurab's, over a garage, with a long table under the vines; next door on the left a yard full of cars; and over the side street a gate that is shut.
Eight people live in them, always the same ones, each where they would be at that hour of that day. They ask, you choose what to say, and they remember it.
**And they have stories.** The soldier sees to the fence, goes away for three days and leaves his
wife saying that they need nothing, and comes over to pick when there is plenty ripe; she over the
side street finds fault, and what is not seen to is all over the bazaar by noon, at a tenth less
that day. What somebody could do with is in the note and on the map, and can be put off (`tales.js`).
**Or they just tell something.** Merab has ten tales of the army, one bit at a time, none of them about anything worse than rain;
and Zurab has a small one for whoever goes past, wine or lemonade, and something to drink to with it. Up their stairs they go on with it indoors (`yarns.js`).

`docs/STORY.md` is the story of the game looked at from end to end, and `docs/NEIGHBOURS_PLAN.md` what the neighbours are for, one step at a time.
`docs/NINO7_PLAN.md` is the plan it was moved to, one step at a time.
`docs/SECOND_LOOK.md` is what was wrong when it was all done, and what is being done about it.

Going is optional. You can farm the whole game without ever driving north —
the tools just make it easier, and each one costs a trip as well as coins.

**Selling still works from home; buying does not.** A buyer comes to the gate,
at the same prices as ever, for whoever would rather not carry anything. Barns are the market's and tools are Farm City's, and both show what they
would cost while staying greyed out until she is standing in the right place —
the market square, or outside Hardware & Feed —
which means the car and the road. Everything else on the Market tab —
difficulty, farmer, sound, save data — is a setting rather than a purchase and
is reachable wherever she is.

It is a farm at human scale. The long house and the garage are buildings she walks in at the door of, the orchard is grown trees rather than
saplings, and the ground is about twenty-six metres by twenty-eight — big enough
that the buildings standing on it can be building-sized. She cannot walk
through any of them: the car, every tree on the map, and every wall, post,
partition and fence of the garage, the long house and the fold stop her and slide her along
themselves. So does anything standing at knee height or above — the
signposts, the barrels, the crates and the chests. What stays passable is
measured rather than guessed: grass, flowers, bushes, stumps, logs and the
flat rocks are all under a third of a unit, and an invisible kerb at every
tuft of grass would be worse than walking through one. The canopies do not
stop her either, so standing under an apple tree is still allowed — and
neither do the gaps that are meant to be walked through: the garage's
doorway, and the open front of the cows' part.

The same goes for the car, with its own wider body: a trunk stops it dead
rather than sliding it along, so the trees along the roads are kept back far
enough that drifting wide on a bend is a wobble and not the end of the
drive.

If your browser ever takes the 3D view away — phones short on memory do this,
and some of them never give it back — the farm no longer just goes blank. The
scene says what happened, comes back on its own the moment the browser lets it,
and offers a reload if it never does. Your farm is saved either way.

How much of that you see depends on what you are playing on. Where there is a
graphics card the light is worked out from the air it comes through: a sun that
reddens as it goes down, shade lit by the sky that is there at that hour, shadows
that are sharp at the foot of a thing and soft at the far end, and haze. Walls are
plaster, brick or boards, with the damp and rust they would have. It rains some days,
and snows in winter: the street gets wet, puddles have the houses in them, and it is
dry under a roof. That is only to look at, and does nothing to the crops. There are
four levels of it. The game picks one for the machine and draws less finely if it
falls behind; you can pick for yourself under Market → The picture, and below it how
smoothly it is to move: as often as the screen can, or easy on the battery. *How is it
running?*, below that, says how many pictures a second there are, how long the slow
ones take, and how long it was till there was something to see. A machine
without a card gets the same farm drawn plainly.

On a phone the yard gets the screen. The tab row and the top bar each fold to
a single line, and the scene takes whatever is left rather than sitting in a
fixed 4:3 box — on a 393x852 phone that took the farm from a quarter of the
viewport, starting below the fold, to about half of it, starting above.

And the button in the corner of the picture — or **F** — gives it the whole of the
screen: only the farm, with the coins and the clock in one corner, the map in the
other, the seeds down the side while she is at home, and her dinner and her bed when
she wants them. The same button, or Escape, puts the page back. It remembers which
you like.

None of that is required to play. The whole game is still reachable from the
keyboard alone, and from a screen reader — see [Accessibility](#accessibility).

### Its save is its own

Both games are served from `giorgijv.github.io`, and `localStorage` is scoped to
the **origin**, not the path — so a shared save key would mean the two farms
silently overwriting one another. This game stores under `farmLife3dSave_v1` and
its legacy list deliberately contains none of the 2D game's keys. Playing one
cannot touch the other.

## Play

It's a static site with no build step. Either open `index.html` directly in a
browser, or serve the folder:

```bash
npm run serve     # http://localhost:4173
```

The **❓ button** in the top bar opens a full rundown of every system in the
game. It is generated from the same constants the game runs on, so the rules on
screen can never drift from the rules being enforced.

## How it works

- **Difficulty** — three tiers, chosen on the first screen and changeable any
  time under Market → Difficulty:

  | | Prices | Spoil/hunger clocks | Raids | Subsidy | Start |
  |---|---|---|---|---|---|
  | 🌻 **Relaxed** | +25% | ×2 | rarer | 150 | 200 |
  | 🚜 **Farmer** | standard | standard | standard | 100 | 100 |
  | 🌪️ **Hard** | −20% | ×0.5 | ~2× as often | 50 | 50 |

  Both dream homes cost 20,000 and 40,000 on every tier, so the difficulty
  shows up as how long the run takes rather than as a different finish line.
  The in-game guide always quotes the numbers your current tier is enforcing.

- **The farmer** — the first thing a new game asks is who is running the place:
  a female or male farmer. They do every job here, and they eat too. A meal of
  **2 pumpkins** keeps them going for a day.
  Going hungry happens in two steps. First they are **exhausted**: every
  harvest is halved, and the bar switches from energy to a countdown. Keep
  working through that without eating for two more days and they
  **collapse — that is game over**, with the run summed up and the option to
  start a new farm or load a save. A tired harvest never yields nothing, so
  the way out stays open right up to the last moment. The choice of farmer can
  be changed later under Market → Farmer. The game refers to your farmer by the
  gender you picked — he/him or she/her.
- **Farm** — pick a seed (wheat, greens, corn, cucumber, carrot, tomato, pumpkin or
  aubergine, from the quickest to the dearest), walk her to an empty
  plot and take the prompt. Crops grow through seed → sprout → ripe; walk her
  back to a ripe one and the prompt offers to harvest it. Eight of the sixteen
  plots start locked and are bought one at a time with coins.
- **Spoilage** — a ripe crop keeps for a day. The plot's bar
  switches from growth to shelf life the moment it ripens, turning red with an
  hourglass for the last third of the window; leave it past that and the crop
  rots and has to be cleared for nothing. Closing the game never costs a
  harvest: crops that ripen while you are away are still waiting when you come
  back.
- **Animals** — buy cows, chickens, sheep and pigs. Each eats its own food, and the
  bill scales with what it produces: a chicken cycle costs 3 coins of wheat
  and returns 5, a cow costs 12 of corn and returns 18, a sheep costs 20 of
  carrot and returns 28. Feed one to start production, then collect milk,
  eggs or wool when the timer finishes. Animals can be sold back for half
  their base price — selling asks for confirmation first, since the Sell
  button sits under Feed and buying a replacement costs more than the refund.
- **Compost** — a pig eats two greens and gives two buckets of it. Nobody buys
  it. One bucket goes into each bed you sow for as long as there is any, and
  what is sown there is ready a quarter sooner. A dog is not fed on pigs, but a
  wolf will take one.
- **Hunger** — an animal left hungry for two days starves and is
  gone. Its bar counts down to that instead of up to produce, and the card
  turns red with a pulsing **Starving!** and a one-off warning for the last half
  day. Selling a starving animal still recovers half its price, and — as with
  crops — nothing dies while you are away.
- **Guardians** — a **dog** chases off the wolves that otherwise carry away
  livestock, and a **cat** (fed on milk) keeps crows from eating planted
  crops. A dog will not touch produce: feeding one means **slaughtering an
  animal**, and the bigger the animal the longer the watch — a chicken buys
  an hour and a half, a sheep three and a half, a cow five and a half. Giving up a cow or a sheep asks for
  confirmation; a chicken, the intended staple, does not. Both guardians
  protect only while fed: one works a shift, then goes hungry and needs
  feeding again. Each one on duty covers
  **four** of its charges, so the guard has to grow with the farm — a dozen
  animals need three dogs, a full sixteen-plot field needs four cats. Cover
  only part of the farm and you turn away only that share of raids, so a lone
  dog watching eight animals is in the right place half the time. The Animals
  tab shows the coverage and warns when it falls short. Raids are infrequent
  and jittered, and any that fall due while the game is closed are skipped
  rather than resolved, so a farm is never wiped out overnight.
  Raids are played out rather than merely reported: crows come in over the
  roofs and down round the bed, a wolf comes over the back fence to the byre, and
  a guardian on duty runs out at them and goes home after. Walk up to the crows
  and they are off. At another tab cut-out figures cross the screen instead, and
  away from home there is only the message. All of it is skipped under
  `prefers-reduced-motion`, which still leaves the message.
- **Subsidy** — a farm starts with **100 coins**, and every day it keeps going
  the state pays a **government subsidy of 100 coins** (the first on day 2).
  You cannot leave the game shut for a month and come back to a fortune: on one
  clock those days have not happened, and on the other there is one day's
  waiting, however many it was. It is deliberately a trickle next to what a
  worked field earns: enough to stop a struggling farm stalling out, nowhere
  near enough to make farming optional.
- **Hurricanes** — every **2 weeks** a hurricane crosses the farm: the first on
  day 15, then every 14 days. **Every crop in the ground is flattened** and
  nothing protects a field — no barn, no upgrade, no guardian. What a **barn**
  saves is the herd, and the larger one your stores as well:

  | | Animals | Harvested goods | Price |
  |---|---|---|---|
  | 🛖 **Small Barn** | 10 sheltered | ✗ blow away | 10,000💰 |
  | 🏘️ **Large Barn** | 30 sheltered | ✓ kept | 30,000💰 |

  With no barn you lose the herd and everything in your stores. Owning the
  small one counts towards the large, so upgrading costs only the 20,000
  difference. Animals that do not fit are lost, dearest sheltered first. The
  Market shows a forecast counting down to the next storm and warns three days
  out.

  **Coins are the one thing a storm can never take**, so there is always money
  for seed and never a dead end — and the day's subsidy still comes, so the
  relief cheque arrives with the wind.

  **The economics, honestly:** a thirty-animal herd costs a little under 9,000
  to replace, so on livestock alone the 30,000 Large Barn does not pay for
  itself until the fourth storm. What tips it is the loft — a full store of
  unsold produce is worth hundreds by itself, and not having to clear it out
  before every storm is worth more again. The 10,000 Small Barn is half a
  Country House and buys you only the animals. The free defence is still to
  sell everything and empty the field before the day arrives; a barn is what
  you buy to stop having to.
- **Market** — sell produce for coins, review your holdings, adjust sound, and
  export or import your save. It also sells four permanent **upgrades** —
  faster crops, faster animals, larger harvests and better prices — each with
  three increasingly expensive levels, so late-game coins always have
  somewhere to go.
- **Awards** — twelve achievements covering harvesting, livestock, expansion
  and wealth, each paying a one-off coin reward.
- **Dream** — the two grand goals everything else builds towards: a **Country
  House** for 20,000 coins or a **Grand Villa** for 40,000. They are strictly
  either/or — buying one takes the other off the market for good, so the run
  ends on a choice between cashing out early and holding out for twice the
  price. Both cards show live progress towards their price, and the purchase
  asks for confirmation because it cannot be undone. Buying one rolls the
  ending: your new home from the inside — a beamed cottage or a marble villa —
  with fireworks over the fields through the window and the run summed up. It
  can be replayed any time from the owned card.

Sound effects and the background music loop are synthesised with the Web Audio
API — there are no audio files. Music, volume and a master mute live under
Market → Sound.

**The clock.** A day has twenty-four hours, midnight to midnight, and the time
is at the top of the screen. Everything on the farm is counted in hours on it:
wheat grows in half an hour, a pumpkin in two, a hen lays in half an hour. How
long an hour takes is asked on the first screen, and can be changed at any time
under Market → The clock without anything on the farm noticing:

- ⏱️ **An hour a minute** — a day in 24 minutes, to sit down and play through.
  It stops when the game is closed. Crops and animals carry on by themselves,
  so coming back greets you with a summary of what ripened; everything that can
  cost you (spoilage, hunger, raids) and everything that pays you (the
  subsidy) waits.
- 🕰️ **Khoni's own time** — the time and the date in Khoni at that moment, and
  its season, wherever you are. It does not stop. Going to bed still never
  costs you the farm: a neighbour looks in, and whatever would have died or
  rotted is waiting at its last warning instead, with a quarter of its time
  left.

**The neighbours.** Round number 7 live the same people every day. Merab, a soldier,
across the street, with his family; Zhuzhuna over the side street, who does not like it;
Gela next door, who mends cars, on Sundays and at night too; and Zurab, whose table is
never empty. They remember what is said to them. Each has a story of a few parts, and each
is of some use on the farm, or in the way. A glass of wine is always asked and never
assumed, a lemonade will do, and nobody drives after one. When all four know the farmer
well enough there is another letter.

**The night.** The bazaar in Khoni trades from seven until six, the market until
eight, and the shops of Farm City keep hours of their own: a locked door says
when it will be open. When it gets dark people go home and the animals lie down.
On the quick clock the farmer can go to bed from eight in the evening, if she is
at home, and gets up in the morning with the farm as many hours older. What
there is to hear goes by the hour as well — the cock before sunrise, crickets on
a summer night, the church bell at nine and at five — and has its own switch
under Market → Sound.

Progress saves automatically to `localStorage`. Because that is per-browser,
the Market tab also offers **Download Save** / **Load Save** to back progress
up or move it between devices.

**Market → Start Over** clears the farm and begins again with nothing but the
opening purse, keeping the difficulty tier you were playing. It sits at the
bottom of the tab, styled apart from the routine controls, and the confirmation
lists exactly what is about to be lost — day, coins, plots, awards and any
dream home — because there is no undo.

## On a phone

The game is built to be played on a phone. In the menu, under **Settings**, it says how
to put it on your home screen: on Android that is one button there, on an iPhone **Share**
and then **Add to Home Screen**. From there it opens held either way, with nothing of the
browser round it, and runs with no network connection once it has been there. When there
is a newer version you have it the next time you open the game; if one comes out while you
are playing a small note says so, and nothing changes until you take it. *This Version*, under
**Settings**, has its number. An iPhone keeps a farm of its own on the home screen: to take yours along,
**Download Save** in the browser and **Load Save** where you have opened it from there.

The farm has the whole screen there, held either way. What there is to do is one large
button under your right thumb, with a drawing on it of what it is about; beside it are the
menu and, by the beds, the seed that is in her hand. Everything else is behind the menu, in
the same corner. The coins, the clock and the map are at the top, where they are only to be
read. In the car the left thumb has the wheel and the right one the pedals, and left alone
the car keeps to its own side of the road. The market, the animals and the rest come up over the farm, from below or, held
sideways, from the right; pull them back down, touch the farm, or go back, and they are gone.
What is about the game itself, how hard it is and the sound and the saves, is under **Settings**. **Leave full screen**, in the menu, gives you the page instead.

Every control is sized to Material's 48dp touch target. In the page, held sideways, the phone
has a layout of its own: the farmer on the left, the farm in the middle, the
seeds on the right, all of it on the screen as the game opens, with the driving
stick and the action prompt where a thumb can reach them. Hover effects are suppressed on touch so they cannot stick after a
tap, and padding respects display cutouts and the gesture bar when running
full-screen.

## Accessibility

Driving a character around a field is no use to a player who cannot see it, so
the game keeps two complete ways to play and neither is a lesser one.

Every control is a real button, and the sixteen plots are a real grid of them
with descriptive labels ("Plot 3, Wheat ready to harvest"). The grid takes
**one tab stop, not sixteen**: the arrow keys move between plots while it has
focus, Home and End jump to the ends, and Enter or Space sends her to the plot
you are on. Away from the grid those same arrows drive her, so they always
mean "move whatever I am paying attention to". Which plot the keyboard is on is
drawn in the scene itself, on the tile where it actually is, rather than as a
flat marker over the canvas.

Because the game is played by walking, what is **within reach** is announced
through a polite live region as it changes — otherwise the prompt button's text
would change silently to anyone not looking at it, which is exactly what free
movement broke and what this puts back. Growth and production are exposed as
progress bars, toasts are announced, and animation is disabled under
`prefers-reduced-motion`.

## Development

Everything is hand-written HTML, CSS and JavaScript — no framework, no build
step, and no external assets. All artwork is CSS-generated, so the game works
offline once loaded.

- `index.html` — markup and the scenery layers
- `styles.css` — the whole visual system
- `script.js` — game state, systems, rendering and audio
- `almanac.js` — where the sun, the moon and the stars are over Khoni, given
  the time
- `heavens.js` — the stars and the moon, drawn
- `graphics.js` — how much picture a machine is asked for, in four levels
- `air.js` — what sunlight does on its way through the air: the colour of the sun
  and of the sky at any height of it
- `daylight.js` — the light that makes, the shadows and the haze, given to every
  material there is
- `picture.js` — from light to a picture: corners, glow, film, and how finely it is
  drawn
- `surfaces.js` — what everything is made of: plaster, brick, sheet iron, tarmac,
  turf and eighteen more, drawn by the graphics card as the game starts
- `sprigs.js` — twigs with their leaves on: two dozen kinds, drawn as the game starts
- `trees.js` — trees, hedges, vines and flowers, grown from those
- `turf.js` — grass in blades, where there is ground for it
- `clouds.js` — clouds with bodies, a strip of the sky at a time
- `mountains.js` — the hills round Khoni and the Caucasus behind them, where they are
- `weather.js` — what the sky is up to on any day at any hour
- `rain.js` — rain and snow coming down, and which places are under a roof
- `lamps.js` — street lamps, shop windows and headlamps that light what is round them
- `bodies.js` — people with faces, clothes and hands: sixteen figures, dressed out of
  `people/`
- `gait.js` — how they stand, walk, run, sit, crouch and carry, feet first
- `legs.js` — how the farmer gets under way, comes round and stops, and feet that stay where they are put
- `coachwork.js` — cars with curved panels, paint, glass, lamps and dirt: five of them,
  and hers
- `riders.js` — who is in them, and both the driver's hands on the wheel
- `beasts.js` — cows, sheep, pigs, hens, dogs and cats, and the coats on them, out of `beasts/`
- `paces.js` — how those stand, walk, trot, graze, sit and lie down, feet first
- `pens.js` — what they do all day in the long house, the fold and about the yard
- `raiders.js` — the crows and the wolf: how a crow is made, how it flies, and what each does
- `gale.js` — what a hurricane has in the air with it
- `sounds.js` — what there is to hear of where she is: steps, engines, wind, rain, the bazaar, and what the animals say
- `steps.js` — one foot coming down, on each kind of ground, and when
- `shoulder.js` — how the camera follows her: how near, how high, how steady, how focused
- `behind.js` — the rooms behind Khoni's windows, worked out as they are looked into
- `wares.js` — what is on the bazaar's stalls and outside the grocers', by the season
- `fittings.js` — gutters, downpipes, gas pipes, dishes, coolers, doors and washing
- `ambience.js` — what calls out of doors, and at what hour: the cock, the owl, the bell
- `scene.js` — the 3D farm scene (three.js), talking to `script.js` through
  `window.Farm3DBridge`
- `signs.js` — the fingerposts and welcome boards, lettered from one canvas
  atlas and merged into a single mesh
- `highstreet.js` — Farm City's shopfronts, awnings, hanging signs and café
  terraces, built the same way: one atlas, one mesh
- `civic.js` — the City Hall with its working clock, the Police Station, and
  the civic square, in three materials: tiled stone, tiled brick, one atlas
- `streetscape.js` — Farm City's pavements and kerbs, street lamps, zebra
  crossings and bunting, and the town's lights after dark
- `interiors.js` — the inside of the shops that open, each a room of its
  own with its own lights, built where the shop stands and drawn instead
  of the world while she is inside
- `windows.js` — the shops' windows: photographs of the rooms behind them,
  and the glass that looks them up
- `khonimap.js` — Khoni's street plan, in the pixels of the map it was traced
  from, and the network of streets built from it
- `khoni.js` — Khoni itself: the ground, the streets, what is solid in it
  and what is on the horizon
- `khonihomes.js` — Khoni's plots, houses, yards, gardens, fences and trees
- `yards.js` — which of those are drawn: the ones that can be seen, a square of the
  town at a time
- `nextdoor.js` — the four houses round number 7, and what is in their yards; `across.js` is the soldier's and Zurab's, with their stairs
- `neighbours.js` — whoever lives in them: how they look and where they are when
- `sayings.js` — and what they say
- `tales.js` — what comes of knowing them: the parts of each story, what comes round again, and
  what each answer does, for `script.js` to do
- `yarns.js` — what the soldier tells about the army, and what Zurab drinks to
- `howfar.js` — and how far each house has got, without a word of it, for the map and for who is where
- `feast.js` — the long table under the grapes, for the evening they are all at it
- `nino7.js` — number 7, St. Nino Street: its wall, gates, house, grapes and trees
- `plot.js` — the ground plan of it: where everything stands, in one place, and the plan of the house
- `indoors.js` — the inside of the house: a floor of it, with its walls, doors, windows and light
- `furnish.js` — and what stands in its rooms, up there and down below
- `garage.js` — the garage, which is the storehouse
- `longhouse.js` — the long house: toilet, sty, cows and hens
- `privy.js` — the toilet's door, and going in and out at it
- `farmyard.js` — the beds, the crib, the hay, the fold and its hut, the fences and the lamps
- `ways.js` — how she finds her way round all that
- `khonisites.js` — where its public buildings stand
- `khonicentre.js` — those buildings, the park, the bazaar, the shops and
  their signs, and the street lamps
- `khonipark.js` — the park: its walks, wall, gates, monument, basin and trees
- `birds.js` — the pigeons, sparrows and swallows in it
- `station.js` — the bus station: its yard, platform, kiosks and ticket office,
  the clock, and the board of what leaves when
- `arrival.js` — getting there: the way by the streets, how somebody says it, what
  the neighbour says, and the bag
- `walks.js` — the web of ways to walk about it
- `people.js` — its people: who they are and what they do
- `folk.js` — how a crowd of them is drawn in one go where there is no graphics card
- `traffic.js` — its cars and minibuses, moving and parked, and how they drive
- `vehicles.js` — what those look like, drawn in one go as the people are
- `strays.js` — the cows and dogs that are loose in its streets
- `talk.js` — what its people are called, what they say and what they ask for
- `speech.js` — the bubbles that is said in, and the slip an errand is on
- `khonirooms.js` — the rooms behind the shop doors of Khoni, fetched when somebody comes
  near one: what is in each of them, and what is painted on its walls
- `khonishops.js` — seven of those rooms: pharmacy, hairdresser, shoemaker, flowers, books,
  post office and bank; `roomkit.js` is what all of them are put together out of
- `khoniway.js` — the ticket office and the guest house; `journey.js` the postcards of the day in Kutaisi,
  `kiosks.js` the four at the bus station, `hive.js` the bees at number 7, and `presents.js` what the neighbours
  say to whatever one brings them
- `athome.js` — the four neighbours at home, and who opens; `homekit.js` is what people have in their houses
- `households.js` — who lives in all the other houses, what they make and what they tell; `everybody.js` lays out and
  furnishes their rooms
- `offices.js` — the City Hall and the Police Station inside, and `scarecrow.js` what comes of the uniform
- `landmarks.js`, `khonipublic.js` — what the open map has besides: two schools, the hospital, the police, the petrol station and the old cemetery, from outside and from inside;
- `khonitown.js` — the four that belong to the town: church, museum, theatre and town hall;
  `evening.js` is an evening at the play
- `piano.js`, `piano.css`, `tunes.js` — the black piano upstairs, which can be played: the strings
  (worked out, not recorded), the keys along the bottom of the picture, where her hands go, and
  seven tunes written down as notes. They come when somebody is first by it
- `cook.js`, `cook.css`, `recipes.js` — cooking in the half basement out of what has been grown: the dishes and their steps, the
  table, the pan and the pot, and what they sound like. They come when somebody is first by the oven. `reach.js`
  puts the simpler figure's hands where they belong, there and at the piano
- `newyear.js`, `chichilaki.js` — New Year in Khoni: the fir in the park, the lights over the main road, and the shaved tree in her room
- `midnight.js`, `fireworks.js` — what goes up at New Year: when, from where and what it looks like, and the rockets that she lights herself
- `orchard.js`, `larder.js` — picking fruit off the trees in the yard, and the shelf with the jars that were made of it
- `hair.js` — what of anybody's hair hangs free, and how it swings
- `deeds.js` — what comes of having something done there, from one day to the next: hair,
  boots, roses, the bank, the post, a candle, a name for the farm
- `nameplate.js` — the board that name is on, over the gate and over the stall
- `counters.js` — what there is over the counters: who stands behind it, what it costs, what
  it does; `counter.js` and `counter.css` are the list it is read from
- `townlook.js` — how the town looks at an hour and in a season: lit windows,
  turning leaves, snow
- `blocks.js` — writes a town's worth of small shapes into a few meshes
- `country.js` — everything built between Khoni and Farm City: the houses, the
  High Street's upper storeys, the market, the barrels and signposts
- `citizens.js` — who there is in Farm City, at the market and on the lanes: the
  place, put the way `people.js` asks for one
- `land.js` — what it stands on: the roads as they are laid, the fields beyond
  the last of them, and the hedgerows
- `townmap.js` — the map in the corner, of Khoni and of the country round Farm City: where she
  is, which way she is going, where the car, the farm house and the bazaar are, and the name of the street
- `plates.js` — the posts at the corners, with what the streets are called
- `thumbs.js` — what fingers do: the ring that walks her, the wheel and the pedals,
  the camera, and a touch on something
- `going.js` — how she gets by herself to where a finger was put
- `wheel.js` — how a car keeps to its side of a road and gets round a corner, for
  whoever drives with two thumbs
- `marks.js` — the corners round the bed the button is about, the arrow over anything
  else, and the one where she is wanted
- `icons.js` — what is drawn on the large button, and the crops
- `hand.css` / `sheets.css` — how it is laid out in a hand, and what comes up over it
- `squares.js` — cuts a sheet of ground up, so only what is in the picture is
  drawn
- `meadow.js` — the farm's grass: near tufts in full, far ones plainly, and
  the rest not at all
- `assets.js` — loads the 3D models, and normalises them to a world scale
- `assets/` — the models themselves (CC0, from Kenney), and a manifest the
  service worker precaches from
- `outthere.js` — what is not in the first picture, sent for in one go when that is up:
  Farm City, the road there, the cars and the pens, the crows, the wolf and the storm
- `pace.js` — how fast it is going, for *How is it running?* on the Market tab
- `people/` — the figures and what is painted on them, made by `tools/people/` from
  MakeHuman's bodies and clothes (CC0): the two farmers in one file, which comes first,
  and everybody else in another
- `beasts/` — the animals, sculpted by `tools/beasts/`
- `vendor/` — three.js itself, kept local so the game stays offline and
  dependency-free
- `tools/vendor.mjs` — fetches everything in `vendor/` and `assets/`; run it
  rather than editing those by hand
- `sw.js` / `manifest.webmanifest` — offline caching and installability, and how a newer
  version comes to be played. For each new one the number goes up twice: `CACHE_VERSION`
  in `sw.js`, and `data-version` in `index.html`
- `tests/` — Playwright end-to-end suite

### Tests

```bash
npm install
npx playwright install chromium   # first run only
npm test
```

`tests/game.spec.js` covers the core loop, the farmer and their meals, animal
production, guardians and raids, guard coverage scaling with the farm, feeding
a dog on livestock, crop spoilage, animal starvation, the market, upgrades,
achievements, the two dream homes, hurricanes and barns, the daily subsidy, the difficulty
tiers, the day cycle, the two clocks and changing between them, a farm brought
over from the ninety-second day, save loading/migration, the
welcome-back summary, the help panel, the farmer's collapse and game over,
the ending celebration, keyboard operability, and offline play. It also asserts that the
once-a-second render reuses DOM nodes, since rebuilding them would silently
restart every CSS animation.

The 3D half is tested by asking the scene questions rather than by looking at
pixels: that the pond's water is moving rather than painted, which crop model
a plot is actually showing, where a roaming animal really is, that the season
turns the orchard and hides the grass, that rain thickens as a hurricane
nears, and that a keyboard-only player can plant and harvest without touching
the plot grid at all. **How the farm is lit** is held to the same standard:
that nothing in the yard is accidentally made of metal, that the farmer is
lit rather than unlit, that the ground cover is the farm's own green, that
the sky tone-maps itself rather than trusting a renderer that switches tone
mapping off inside a render target, that the wind keeps moving and answers a
hurricane, that the clouds are a function of the save rather than of how long
the tab has been open and that no sunlight falls on them at midnight, that
the sun and moon are where an astronomy library puts them, that the light
comes from the one by day and the other by night, that lamps follow the sun
and not the hour, that the stars and the moon's phase are the right ones, that
the pond's water really does shallow out instead of ending on a cliff, that
nothing in the farm is left at the fully matte roughness every kit ships, that
the farmer is built to human proportions rather than a minifigure's and has
every joint a bend needs, that the road actually runs from the farm gate to the
market with nothing growing in the carriageway, that loading the car and
driving there sells the load while a drive that turns back costs nothing, that
the car is stopped by a building rather than driven through it, that the Market
tab still sells from the farm while upgrades and barns refuse until she has
driven there — below the button as well as on it — that parking at the market
and getting out leaves her standing in the square rather than back at the farm,
that the garage is walls with a gap in one of them rather than one solid
block — she walks in through the door, the roof and the near walls get out of
the camera's way, and the walls she can no longer see still stop her — that
what is stacked inside it follows what is actually in the save, that no grass
grows on its floor, that the long house is four parts in a row and open towards
the yard, that every animal the save holds is in its own place and stays in it while it
roams, that the gates open for her and shut behind her, that she finds a way to every job from
anywhere on the plot and through nothing solid, that a new farm has a field and an empty long house while buying it beds it
down and opens the herd, that the refusal holds when the disabled button is
gone round, and that a save from before that purchase existed keeps the herd it
already had while one with no animals does not get a free one, that there
are six ribbons rather than one — the market road, three lanes branching off
it, High Street and the town road — that each lane starts on the road it
branches from and finishes at the place it is named after, that nothing solid
stands in any of them, that Farm City stands on level ground and its three
roads join into a loop, that every arm on every fingerpost points down the
road a shortest-path search of the network says to take, that no sign stands
in a carriageway or under a tree, that every arm's lettering is one size and
at least a fifth of a unit tall, that both welcome boards face the traffic
arriving, that she can walk the length of High Street, that the street has
its six shops with their names over their doors in letters a fifth of a
unit tall, that every shopfront faces High Street across a pavement, that
every shop stands on level ground and none of them can be walked through, that
the north pavement stays passable past every table and that nothing she
walks under is lower than her head, that she can walk up to every shop's
door from the street, that the tools are sold inside Hardware &
Feed and not in the square, that the City Hall and the Police Station stand
on level ground and cannot be walked through, that the City Hall's clock hands
show the farm's time, that it closes the east end of High Street and faces
its square and is the tallest thing in town, that the Police Station faces
the old square with its lamp over the door and both cars on its forecourt,
that the civic square is level with a solid fountain she can walk all
the way round and that she can walk to every part of it, that High Street
has pavements, lamps and crossings with none of them in the road, that the
north pavement runs unbroken from the old square to the City Hall, that the lamps are off by day and on at night
with the windows brightening alongside, that the crossings' beacons blink,
that the shop blocks and the police cars are merged into one mesh each,
and that the town holds to the farm's draw budget from inside it, that a
car parked just short of the town or the farm can be walked back to, that
every shop on High Street — the Greengrocer, the Bakery, the Café, the
Restaurant, the Pharmacy and Hardware & Feed — is offered
from the pavement and takes her in by the prompt or by walking on into its
door, that every part of each one's floor can be reached from the door with
nothing solid walked through, that the camera inside frames the whole room
on a desktop and on a phone, that walking out of the door brings her back
onto High Street and walking on does not take her back in, that inside
only the room is drawn, that the farm's
errands wait while she is in a shop, that each one's lamps light it after
dark and its shopkeeper knows the time of day, that the tools are sold over
Hardware & Feed's counter and not on the pavement outside or anywhere else
in the shop, that its six cards show the levels the farm has bought, that
the Bakery's tea room is on the side of the door its table outside is on,
that the Café's room stops at its party wall with the Restaurant, with its
window tables either side of the door as its tables outside are, that the
Restaurant takes the other side of that wall, that its candles are lit at
dusk and flicker, and that the Pharmacy is built facing north and seen from
the north, that the Greengrocer's window shows its own room by day, at dusk
and after dark, several times closer to it than the painted goods it
replaced, that nothing is photographed for it from the farm and its glass
covers exactly the panes it replaced, that it costs the street one draw
call, and that a lost WebGL context takes its photographs and they are
taken again when it comes back, that the two photographs are the room
at every hour from noon to midnight with the Restaurant's candles and
all, that the glass reflects the street and more of it towards a
glancing angle, that seen from below the top of the window reflects the
awning, that at a slant the sides of the opening show on the side away
from the camera, that buying a tool takes Hardware & Feed's window
again and no other without going back to paint, that the window display
is a layer of its own, photographed apart and still part of the room
inside, and that from the side and from below the display stands where
it does in the room, that every shop on High Street shows its own room
through its window by day and after dark, that the Café and the
Restaurant each show their own side of the wall between them, that a
window is photographed only when the camera can see it from the street,
and that the north side of the street pays a draw call a window, that
the windows keep their photographs and nothing else, with one darkroom
given back between photographs, that a photograph has a texel for each
pixel of its window seen at its largest on a phone as on a desktop, and
that a room is warmed a shader a frame before it is photographed and
its photographs compile nothing, that
she can drive the whole way out to each
property, walk its grounds without being snapped home and still not get
through its front door, and that neither can be bought until she has been —
below the button as well as on it, that the market and the city are two
separate shops so standing in one square never opens the other's counter,
that the tools are shut from the farm below the button as well as on it, that
the tractor really does change how fast she walks and the pesticide really
does change how long a crop keeps, that a save from before the city defaults
the two new tools to zero without disturbing the levels it already had, that
neither the car nor the farmer can leave the modelled ground, that stopping
the car out in the country lets her walk round it and get back in rather
than snapping her home and stranding it, that the tractor makes her
measurably quicker without her legs turning into a windmill,
that the car's wheels turn with the ground while only the front pair steer and
its lamps answer the brake and the hour, that up on the stick is away from the
camera however the shot has been orbited, that no single frame turns her
further than her turning rate allows — the claim being a rate, it is checked
against the time the frame was actually given rather than against a stopwatch
outside the page — that a browser taking the WebGL context away
is explained rather than leaving a blank box, that the farm comes back whole when the context is restored, and
that the reload offered when it never is keeps the player's coins — and that
shadows stay switched off on a machine with no GPU, which is the whole point
of gating them. **Scale and collision** are tested
the same way, as
numbers rather than as screenshots: that the long house and the garage are
buildings beside the farmer's measured height, that trunks stop her while
canopies do not, that every tree the scatter plants carries a collider and
none of them stands close enough to a road to end a drive, that a knee-high
prop stops her while ankle-high clutter does not, that nothing is left standing in the pond, that driving
her at a wall puts her against it rather than inside or beyond it, and that
no wall stands anywhere a queued job could send her — which is the
assumption the walk-to-work queue rests on — that no two exclusion zones
overlap, since a seam between two of them is exactly where the game gets
stuck, and that of all the points she can stand on there is not one she
cannot get out of again. There is also a **draw budget** —
the worst state the game can reach must stay inside a stated ceiling of draw
calls and triangles, in every season, and a farm behind another tab must draw nothing
whatever, which is the difference between a phone spending its battery on a
scene nobody is looking at and not.

`tests/nino7.spec.js` covers number 7, St. Nino Street: that nobody else has any
of its ground and nothing is put down in front of its gates, that the narrow gate
opens for somebody on foot and the wide one for the car and not on to it, that she
can walk all round the house and through no part of it, that it has the red roof,
the pink doors and the tall trees of the photograph, and what it costs to draw.
And that the farm is there: that a game begins in the yard with everything a save
from before the move had in it, that the beds, the long house and the garage are inside
the wall and clear of the house and each other, that the first picture has her and
the beds in it, that the car is loaded there and nowhere else, and that where the
farm was is a meadow with nothing left of it to walk into. Of the kitchen garden:
that there is a plot in reach from anywhere on the paths, that all eight crops come
up as themselves and can be picked, that the hens stay in their run and she gets to
every job through gates and doorways, that crib, hay and shelves show what is in
them, that the orchard has its blossom, cherries, colour and bare branches in their
seasons, and that there is light to work by after dark. And of going to market: that
an armful is the dearest there is and comes off the shelves, that she puts it down
to dig, that the Market tab sends her for it, that only what she has with her is
sold and only in opening hours, that the car carries the lot on its roof and has to
be near, and that the map marks the way. And of what it costs: that what is too thin
to see from far off is not drawn and not missed, that the first picture does not wait
for the country, which is there however soon she drives out to it, and that the page
asks for every file the game is made of.

`tests/piano.spec.js` plays the piano: that every bar of every tune is as long as a bar
is, that each string is in tune, that she sits at it with her hands on the keys, and that what was learnt is kept.
`tests/kitchen.spec.js` cooks: that every dish is made of what there is, that it is golden in time, black when it is forgotten and
nothing is gone when it is put back, and that she stands to it with her hands on the board.
`tests/newyear.spec.js` has New Year up when it is and down when it is over, by both clocks; one walks round the fir, and a bus goes under the lights.
`tests/midnight.spec.js` has the rockets on the two evenings that there are any, seen before they are heard, never more than two flashes in a second, and hers lit, walked away from and looked at.

`tests/jars.spec.js` picks fruit, each in its season, and puts it by: that it is on the shelf afterwards and nowhere else, and what the winter pays for it.
`tests/hair.spec.js` has people walk, run, turn and stop, and looks where the ends of their hair are.

`tests/graphics.spec.js` covers the picture: that the sun reddens and the sky is
blue for the reasons they are, that each machine gets the level it can draw and a
player the one they choose, that a picture that falls behind gives way and gets it
back, and that sun and shade, noon, dusk and night come out in the right order.
`tests/dots.spec.js` looks for light that is no number: every shader is made to look half a
dot past the edges of a thing, as a real card does and this one does not, and one bad dot
put into a picture on purpose has to stay one dot. `tests/steady.spec.js` looks for whatever
blinks: a camera creeps along the street by millimetres, on asphalt at noon and with the sun
low, in the wet at night and in the snow, and what jumps up and back is counted. While she
stands the picture stands, dot for dot; it does not get darker when the sun comes up; the walls
in the house have clean edges; and of whatever is closed only the outside is drawn.

`tests/surfaces.spec.js` covers what things are made of: that each surface is as
bright as the paint it goes on and has no seam in it, that bricks lie level whichever
way a house stands, and that it is all still there when a graphics card has been taken
away and given back.
`tests/cars.spec.js` covers the cars: that each is the size of one, stands on its wheels,
has lamps at both ends, somebody in it and both hands on the wheel, and that she can still
get into hers. `tests/beasts.spec.js` covers the animals: that a foot that is down stays
down, that they reach the grass and lie on the ground and not in it, that each keeps to
its bay and a hungry one waits, and that she goes up to one and not into it.
`tests/closeup.spec.js` covers houses and shops from near: that every window has a room
behind it with a lamp in it when somebody is up, that the stalls have what is ripe, in its
crate, and less of it to draw from further off, that every dish looks south, and that the
town with all of it is house for house the town without. `tests/shoulder.spec.js` covers the
camera: that it settles behind her on any machine, stays out of the ground and where the
player puts it, that what is far off is out of focus and she is not, that it ducks and that
leaves in front of her are put aside; and the whole-screen picture at six sizes of screen,
that nothing lies over anything else and every button can be pressed. `tests/door.spec.js`
covers the front door: that the garden is there before anything is asked, that whoever is
chosen is standing in it afterwards with the camera behind them, that nobody is kept waiting
for ever, and that everything else can be got at over the picture.

`tests/pace.spec.js` covers how fast it is: what is sent for before there is a picture and how
much that comes to, that the door waits for the farmer and for nobody else, that a line
which drops is tried again, and that what the player reads about it is so.
`tests/newer.spec.js` puts out one version and then the next, for a browser that keeps its
files for ten minutes: that a newer one is there on the first visit and all of it, that
whoever is playing goes on with theirs until they take it, and that with no net there is a
whole one too.

`tests/stride.spec.js` covers how the farmer moves: that nothing in them jerks as they set
off, turn and stop, that hips, shoulders, elbows and hands come one after the other, that
they come to a stand over both feet whenever they are let go of, with none dragged and none
going back, and that whoever stands is not a statue. `tests/legs.spec.js` covers the ground
they cover: how soon they are at their pace, and that it is the same on a slow machine.

`tests/stairs.spec.js` covers going up and down: on an empty page, that there is a foot to every
tread, up by twos and down by ones, over the edges and not through them, without a jerk, and at any
number of pictures a second; and in the game, on every stair there is, that what she stands on is
what is drawn.

`tests/counter.spec.js` covers what the shops sell: that there is somebody behind every
counter, that whatever is on a list does something and is not sold to those it would do nothing
for, that what is in the bag is there when it is needed, and that all of it can be read and
pressed on the smallest phone.

`tests/khonirooms.spec.js` covers the rooms behind the shop doors in Khoni: that each is gone in
at and out of again, with a touch and by walking on, that it fits into its house and all of its
floor can be walked on, that the one behind the counter is within reach, who sits there and when,
that nobody stands and talks in front of a door, that whoever is sent home to bed from beside a
counter goes out first, and that a torch lights the road at night and not by day.

`tests/townrooms.spec.js` covers the four that belong to the town: that whatever there is to be
looked at is gone up to with a touch and has something to be read, the ticket and the six cases, the
candles, an evening at the theatre by either clock and slipping out of it, that both of them on the
stage are in the picture of any phone, and so is she beside a list; and what the farm is called, on
its board.

`tests/everybody.spec.js` covers all the other houses and the flats: that somebody lives in each and
no two are called the same, that every room is walked through to its corners and every door is got to
on foot, who is in at what hour, and what is made there.

`tests/everydoor.spec.js` goes in at every one of the 157 doors with nothing but a finger, over to
whoever sells there, by an arrow if they are not in the picture, buys something, and comes out in
front of the same door; and it asks from half a metre to half a metre of the rooms whether there is a
way to the counter, and nothing on it that one is caught at.

`tests/offices.spec.js` covers Farm City's City Hall and Police Station: the way up to both doors, and
that one sees them; everything there is to be looked at or bought in there, and what comes of it, the
storm that is paid for, the form, the bench, the patrol, the scarecrow and the dog; and the roof, that
one gets to every side of it and over none, that the camera goes round the tower, and that the evening
lies on its floor without an edge.

`tests/deeds.spec.js` covers what comes of having something done there: that each cut and colour
is to be seen on whoever is playing, and the boots; that a rose by the path grows and is in
flower in a week; what the bank gives and what it comes for; that a parcel is answered; that the
almanac is right about the sky; and that a save with nonsense in it is put right.

`tests/day.spec.js` covers a day of it: that every shop is locked until it opens
and once it has shut, says when it will be open, and turns its lamps off; that a
load taken to the market at night waits for the morning; that the bazaar packs up
at six and fewer people are about once it is dark, whatever the time is; that the
animals lie down, except for the hungry ones; that she can sleep only at home, in
the evening and by the quick clock, and that the farm is as much older in the
morning and nothing has died; and that the cock, the crickets and the bell keep
to their hours.

`tests/citizens.spec.js` covers who there is in Farm City: that from the square, by day,
there is somebody in the picture whichever way the farmer looks, and nobody comes or goes in plain sight;
that every stall has somebody behind it while there is a market and hardly anybody
is about at night; that they keep out of the walls and the road and cross where it is
painted; that they can be talked to; that her car stops for them, that they let it by
if it is only standing for them, and that it is held up by nobody while the farm is not
being drawn; and that they are the same crowd as Khoni's.

`tests/distances.spec.js` covers how far apart things are in Khoni: half as far as in
life, checked against the open street map, with gardens and no street behind number 7;
and that what is not near is not drawn. `tests/names.spec.js` covers what its streets are called: that every one has a name, all
along it, and which of the names are on a map; the posts at the corners; the names on the
map, none over another; and how many people there are about.

`tests/map.spec.js` covers the map in the corner: that it says which way she is going and shows it, where she has been,
and her car by a pin with its point on the spot or, from further off, at the edge on the side to go to;
the same of the farm house and the bazaar, and that none of these covers another; and that there is one of the country as well. `tests/park.spec.js` covers Khoni Park: what stands in it, that
everybody in it can be reached and nobody walks into anybody, the birds, and what is sold at the gate.

`tests/khoni.spec.js` covers the second town: that it is the size of the map it
was traced from, that every street can
be reached from the road in and none crosses another without a junction, that
nothing solid stands in any of them, that driving off the end of the farm's
road east arrives there on the right-hand side of the highway with the load
still in the back and driving back out comes home, that a place on the farm is
never in reach from the same numbers in Khoni, that a road out of town stops
the car at the edge and says why, that she walks round the parked car rather
than through it and no further than the edge of town, that a job left on the
farm waits, that the farm costs nothing while she is away, that the ground
meets the sky without a stripe at noon, sunset, dusk or midnight, and that the corner
map opens, closes and names the street. Of the houses: that there are over a
hundred, each on its own street and none in a road or in another, that every
gate can be walked through as far as the door while the fence and the wall stop
her, that the windows are dark by day, lit in the evening and mostly out by
three, and that autumn and winter show. And of the camera there: that nothing
comes between it and her, wherever she stands and whichever way she faces, that
it goes back to where the player put it, and
that it comes round after her as she walks. Of the centre: that every public
building and shop has a door that can be reached from the street, that there is
room to stand at every bench and stall, that the lamps are off at noon, light
the ground at night and leave no street dark, and that the town draws within
its budget from anywhere in it. Of the people: that there is a way on foot to
every gate and door and none of it goes through anything, that the bazaar is
busy by day and empty at night, that they sit on seats and stand behind stalls
and keep off the main road, that none of them appears or vanishes where she
could see, that they look at her and let her by, that a car driven at them flat
out touches nobody, that between a car and a wall none of them is put into the wall,
and that all of them together are three draws. Of the
traffic: that it keeps right at a town's pace with nothing touching
anything, that nobody waits in one junction for the next and nobody waits all day,
that nothing comes into the town on top of what is there,
that nobody goes into a junction that is somebody else's,
that a car stops for her and goes on when she is out of the way, that it stops
behind her own car and then goes round it, that she cannot drive through one,
standing or parked, even when the page has stalled, and can always back away,
that a car left in somebody's way is walked round, that no car appears or
vanishes where she could see, that the minibus comes in, stops at the bazaar
and leaves, that few are out at three in the morning and those have their
lights on, that it waits for a cow, and that the busiest corners are still
within the budget. Of living there: that whoever she speaks to stops, turns to
her and goes on afterwards, that before long somebody asks for something and it
can be taken on, left or given back, that what they asked for is waited for at
the right gate and paid for once and only in full, that an errand outlives a
reload and a tampered one does not, that the bazaar pays more for one thing a
day and each has its turn, that she can sit down and nobody takes her place,
that the minibus comes when waved for and takes her home, and that on a phone
what is said fits inside the picture. And of what it costs: that of the ground
only what is in the picture is drawn, and that once she is home nothing of the
town is left on the graphics card.

`tests/station.spec.js` covers the bus station: that it is where the pin is on the
map and every old house but one is where it was, that she can walk from the street to
the platform, the ticket office and the benches and no further than the edge of
town, that the board says what leaves next and the clock over it is right, that a
minibus stops along the platform, goes on to the bazaar and leaves, that nobody
else drives in there, that people wait on its benches, and that one waved for from
the platform comes to the platform and takes her home.

`tests/story.spec.js` covers the story: that a new farmer gets off the minibus with a
bag and a letter, that the slip and the map say where to go, that anybody asked says
the way by streets there are and asks for nothing, that the gate is shut until the
neighbour has given the key, that the first day goes from one thing to the next and
passes over what is done, that a game from before is asked once and loses nothing,
that it holds without a town to do it in, and that the letter and the slip fit a
phone both ways up.

`tests/neighbours.spec.js` covers the four houses round number 7 and who lives in them: that
everybody is where they would be at that hour and can get there on foot, that they remember
what was said to them, that the soldier's and Zurab's are gone in at up their stairs, and that what they say fits on a phone. `tests/tales.spec.js` plays the
story of each of them, and what it does to the farm and to the night, and has every tale and toast told; `tests/feast.spec.js` the
other letter, telling all four of them, and the evening under the grapes, missed and not missed.

`tests/dogs.spec.js` pets a dog in the street: that her hand is on its head and not in it, that
she is seen from the side meanwhile, that the stick gets her up and a car gets the dog away.

`tests/hand.spec.js` holds what lies over the picture on a telephone to its measures, on
seven sizes of screen and in wide letters: nothing one plays with further than 200 px
from a thumb, nothing under 44 px, no letter under 12, never more than five controls, under
a tenth of the picture covered, and nothing over anything else. Also that the seeds and all
the rest are behind the two small buttons, and that what is pressed can be felt.

`tests/firstday.spec.js` plays the first day on six telephones with nothing but a finger,
from off the minibus to the next morning, by touching what says what to do; and at every
turn of it has `tests/layout.js` look at what is over the picture, on glass with a notch
where that telephone has one.

`tests/homescreen.spec.js` holds the game to opening from a home screen either way up, and to
saying how it gets there in the words for the telephone it is on, and only once.

`tests/wheel.spec.js` drives with two thumbs, by a hand that is late and out by some: from
number 7 to the bazaar and back in traffic, every corner in the town asked for too soon or
too late, every street of it both ways, in at the gate and into the garage and backwards out
again, and through the country.

`tests/marks.spec.js` looks at the picture held in a hand: that she is a fifth of it, that the
mark is on the very bed, animal, door or person the button is about, that the one where she is
wanted goes round the edge on the side to turn to, that neither somebody behind her nor a van
is what the picture is of, and that it moves as often as was asked for.

`tests/round.spec.js` holds the button down: sixteen beds picked and sown with two
presses, only as many as the money or the feed goes to, that it ends with a thumb on the
stick, that let go of early it is for the one, and on a slow telephone too.

`tests/sheets.spec.js` holds the other tabs to coming up over the farm there and not
instead of it: that she is to be seen in what is left of it, that nothing on any of them is
too small to press or to read on four sizes of screen, and that a stroke, a touch on the
farm and the telephone's own way back all put them away, and nothing else with them.

`tests/mobile.spec.js` runs the page at phone sizes — 360px, 393px and
landscape — checking that nothing scrolls sideways, that no control falls below
the 44px touch floor, that in landscape the whole farm is on the screen as the
game opens with all there is to do beside it, that on thirteen sizes of screen
nothing over the picture lies on top of anything else, and that the whole loop can be played by touch alone:
driving her there with the stick and taking the prompt when she arrives.

If you are running in a sandbox that already ships a Chromium whose build
number does not match this Playwright version, point the tests at it:

```bash
CHROMIUM_PATH=/path/to/chrome npm test
```

CI runs the same suite on every push and pull request.

### Play-testing

`tools/playtest.js` drives the real UI on every difficulty and checks the save
after every action. Two phases: a real-time bot that plants, harvests, feeds,
buys and sells, and a stress phase that forces the events a short run cannot
reach — the daily subsidy, spoilage, starvation, raids with and without a
guardian, the farmer's collapse, the ending, and a tier switch on top of each.

```bash
npm run playtest              # 60s x 2 runs per tier, then the stress phase
node tools/playtest.js 120 3  # longer runs, more of them
```

Every scenario asserts what it expected to happen, not merely that nothing
threw: a structural check alone will happily pass a subsidy that quietly
forgets to record itself. The harness is verified by injecting known faults and
confirming it reports them.

It also holds one invariant about **itself**. A fuzzer that has quietly stopped
reaching the game finds no problems either, which looks exactly like good news
— and that is not hypothetical: the bot spent several rounds of work clicking a
plot grid that had stopped taking pointer input, planting nothing and reporting
a clean bill of health every time. So a run that ends without a single crop in
the ground now says so instead of printing a row of zeroes nobody reads.
