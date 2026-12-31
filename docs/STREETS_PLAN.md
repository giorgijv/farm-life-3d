# Khoni at its own distances

What was asked for: there is a street right behind the farm, and in life there is
not. Look at how it really is, rebuild the distances and the streets of the part
that was on the map pictures, give the streets their names, and have a tenth fewer
people about.

## What is wrong, measured

The town was traced from the first map picture, and the trace was good. What was
not good was the size of it. One dot of the picture was made 0.18 units, by eye,
"a third of life or thereabouts". Houses, people, cars, and number 7 with
everything on it, are as big as in life: a unit is a metre there. Between them the
streets were drawn together, and by more than was thought.

To know by how much, the picture was laid over the open street map
(OpenStreetMap), by turning, moving and resizing it until its streets fell on the
streets there:

| Check | Result |
| --- | --- |
| Half of all the points of the trace are nearer to a real street than | 2.4 m |
| Points within 12 m of one | 98 % |
| One dot of the picture is | 0.928 m |
| So the town stands at | **a fifth** of life, and not a third |

And that is what is seen from the farm:

| | In life | Until now | Now to be |
| --- | --- | --- | --- |
| From the gate of number 7 to the middle of the street behind | 190 m | 37 | 95 |
| From the back fence to that street | | 11 | 80 |
| Along St. Nino Street to the main road | 97 m | 19 | 48 |
| From the gate to the bazaar | 1,180 m | 230 | 590 |
| From the bus station to the gate | 1,630 m | 315 | 815 |
| The town, one side by the other | 1,002 by 1,791 m | 194 by 347 | 501 by 896 |
| Streets, all told | 15.4 km | 3.0 | 7.7 |

## The size, and why it is that

**Half of life, everywhere and in every direction.** At all of life the first thing
the game asks of anybody, to go from the bus station to number 7, is over four
minutes at a run and six and a half on foot, and every way to market three. At a
half it is two and three, and one and a half to market; and behind the back fence
there are eighty metres of other people's gardens before there is a street.

It is one number (`MAP.life` in `khonimap.js`), and everything in the town is laid
out by it. Should it one day be all of life after all, that is where it is changed.

What is *not* halved is whatever has a size of its own: a road is as wide as it was,
a house as big, a person as tall, and number 7 is what it is, tree by tree.

## The names

Where the map pictures print a name, that. Where they print none and the open
street map knows one, that. Where that has none either, Google Maps does for seven,
which were looked up in December 2026. Where none of them does, the street is called as such a street
is in Georgia: after the one that it leaves, with a number, a *lane* (შესახვევი) if it
goes on to somewhere and a *dead end* (ჩიხი) if it does not. Those are this game's
until somebody who lives there says better, and they are marked as such in the data.

| Street | Where the name is from |
| --- | --- |
| St. Nino Street, Al. Japaridze Street, P. Kakabadze Street | printed on the pictures |
| Solomon Meori Street: the main road from the park down | the open map; the hospital on it is number 17 |
| Ilia Chavchavadze Street, Akhalgazrdoba Street, Gorgasali Street, Tamar Mepe Street, Gegia Street, Bagrationi Street | the open map |
| The roads to Senaki and to Samtredia | the open map |
| I. Gogebashvili Street, the one behind number 7; Akaki Tsereteli, N. Dumbadze, Sh. Rustaveli, V. Bakhtadze, Ip. Khvichia and Jorjiashvili Street | Google Maps, December 2026 |
| Eleven lanes and seven dead ends | ours: no map has a name for them |

Those seven were called lanes here for a while, "St. Nino 1st Lane" and the like. A name on
Google's map is a point in degrees and not a line, so each was laid on the open map first and
then on this one, and it had to lie on the street and not beside it: they are within five metres
(`tests/names.spec.js` has the points). What the open map has and the picture of the town had not is
gone as well: a stretch between Akhalgazrdoba Street and Bakhtadze Street that was drawn in where the
phone's own buttons covered the map, and that is on neither. Some of the houses along the streets that it joined
have moved up a few steps since.

The eighteen that no map has a name for, and where they are, as long as they are in life. Whoever knows
what one is called: a line in `STREETS` in `khonimap.js`, and its key where the road is drawn.

| Ours | In Georgian | Where | Length |
| --- | --- | --- | --- |
| Akhalgazrdoba 2nd Lane | ახალგაზრდობის II შესახვევი | from Akhalgazrdoba Street to V. Bakhtadze Street | 200 m |
| Al. Japaridze 1st Lane | ალ. ჯაფარიძის I შესახვევი | from Al. Japaridze Street to Gorgasali Street | 330 m |
| Gorgasali 1st Lane | გორგასლის I შესახვევი | from Gorgasali Street to Akaki Tsereteli Street | 400 m |
| N. Dumbadze 1st Lane | ნ. დუმბაძის I შესახვევი | from N. Dumbadze Street to N. Dumbadze 2nd Lane and St. Nino Street, and on out of the town | 740 m |
| N. Dumbadze 2nd Lane | ნ. დუმბაძის II შესახვევი | from N. Dumbadze 1st Lane, and on out of the town | 50 m |
| P. Kakabadze 1st Lane | პ. კაკაბაძის I შესახვევი | from P. Kakabadze Street to V. Bakhtadze Street and Ip. Khvichia Street | 260 m |
| P. Kakabadze 2nd Lane | პ. კაკაბაძის II შესახვევი | from P. Kakabadze Street to V. Bakhtadze Street | 70 m |
| Solomon Meori 1st Lane | სოლომონ მეორის I შესახვევი | from Solomon Meori Street and back to it | 200 m |
| Tamar Mepe 1st Lane | თამარ მეფის I შესახვევი | from Tamar Mepe Street to Akaki Tsereteli Street | 90 m |
| V. Bakhtadze 1st Lane | ვ. ბახტაძის I შესახვევი | from V. Bakhtadze Street and back to it | 240 m |
| V. Bakhtadze 2nd Lane | ვ. ბახტაძის II შესახვევი | from V. Bakhtadze Street to Jorjiashvili Street | 140 m |
| Al. Japaridze 1st Dead End | ალ. ჯაფარიძის I ჩიხი | off Al. Japaridze Street | 50 m |
| Gorgasali 1st Dead End | გორგასლის I ჩიხი | off Gorgasali 1st Lane | 40 m |
| N. Dumbadze 1st Dead End | ნ. დუმბაძის I ჩიხი | off N. Dumbadze Street | 410 m |
| Solomon Meori 1st Dead End | სოლომონ მეორის I ჩიხი | off Solomon Meori Street | 110 m |
| Tamar Mepe 1st Dead End | თამარ მეფის I ჩიხი | off Tamar Mepe Street | 90 m |
| Tamar Mepe 2nd Dead End | თამარ მეფის II ჩიხი | off Tamar Mepe Street | 70 m |
| V. Bakhtadze 1st Dead End | ვ. ბახტაძის I ჩიხი | off V. Bakhtadze Street | 50 m |

Two that are on Google's map are *not* used. Pushkin Street leaves the cross road in the south-west,
and the game does not have it: only the road that it leaves, which stays unnamed. And Akhalgazrdoba
Street has a 1st Lane in life too, a few steps beyond the edge of the town as it is here; ours is the next one.

The open street map is © OpenStreetMap contributors, under the Open Database
License, and the game says so where it says what it is made of. No shop, bank or
petrol station gets the name that it has in life.

## The people

A tenth fewer, counted and not guessed: as many as were about in the same places at
the same hours, times 0.9. And there is a second thing to it. There used to be six
or seven streets within sight of her and now there are two or three, so the same
number of people on them would be a crowd. So on the quiet streets there are as many
as there is street for.

## The steps

Each is finished, tested and live before the next is begun.

1. **Names, and fewer people.** Every street gets its name: on the screen as she
   comes into it, on the map, on a plate at the corner, and in what people say when
   they are asked the way. A tenth fewer people, in Khoni and in Farm City.
2. **The distances.** The town at half of life. Number 7 where it is on its street,
   its four neighbours round it as they were drawn, gardens and fields behind it as
   far as the next street. Everything else that stands in the town in the place that
   the map gives it. *(Done: `docs/ART_BIBLE.md`, 128. The pitch, St. George's and the
   bazaar's own square came with it, since they are where they are.)*
3. **What is really there.** The green beside the park is the central stadium, and
   gets a pitch; St. George's stands between that and the park; a school, the hospital,
   the petrol station at the corner of St. Nino Street.
   *Done (v124): the pitch and the church came with step 2; now two schools, the hospital,
   the police, the petrol station and the old cemetery, each within 28 m of where the open
   map has it, each with a door that opens, somebody behind it, and something to be had.*
4. **Getting about.** The ways are two and a half times as long: how long the first
   walk, a day's work and the way to market take, on foot, by car and by minibus, and
   what has to be put right about the clock, the story and the minibus for that.
   *Done (v125): a minute and a half to the bazaar at a run, and there is a second bus stop,
   twenty seconds from her gate; whoever gets on says where to; nobody waits longer than it
   takes to look round. The clock is as it was: there and back is three minutes of a day of 24.*
5. **Phones, and what it costs.** Three times the houses' distances and more of them:
   how long it takes to build, how much memory, what a picture costs at the worst corner;
   every door; the whole walk.
   *Done (v126): a picture costs what it did, and the shapes of the town a quarter more memory
   once one has been all over it; what was found on the walk is in `docs/ART_BIBLE.md`, 131.*

## What to be careful of

- **Saves.** Whoever was standing somewhere, or had left the car somewhere, must not
  be in a wall or in the wrong street afterwards.
- **What is laid out by dice.** Every house gets its plot from the streets, so all of
  them move. The four neighbours and number 7 are not left to the dice.
- **An empty town.** Longer streets want more houses, and more houses cost memory. So
  what stands between them has to be worth looking at as well: hazels, maize, vines,
  hay meadows, and those cost next to nothing.
- **It is a real place.** Streets have their real names; people, shops and what stands
  in a yard are made up.
