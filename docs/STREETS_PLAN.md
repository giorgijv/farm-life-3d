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
street map knows one, that. Where neither does, the street is called as such a street
is in Georgia: after the one that it leaves, with a number, a *lane* (შესახვევი) if it
goes on to somewhere and a *dead end* (ჩიხი) if it does not. Those are this game's
until somebody who lives there says better, and they are marked as such in the data.

| Street | Where the name is from |
| --- | --- |
| St. Nino Street, Al. Japaridze Street, P. Kakabadze Street | printed on the pictures |
| Solomon Meori Street: the main road from the park down | the open map; the hospital on it is number 17 |
| Ilia Chavchavadze Street, Akhalgazrdoba Street, Gorgasali Street, Tamar Mepe Street, Gegia Street, Bagrationi Street | the open map |
| The roads to Senaki and to Samtredia | the open map |
| All the lanes and dead ends, the one behind number 7 among them | ours |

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
