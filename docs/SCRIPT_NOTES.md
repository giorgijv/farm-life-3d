# Notes to script.js

The longer explanations of `script.js`, as SCENE_NOTES.md has those of `scene.js`: what was
tried, what was measured, and why a thing is as it is. In the code there is the gist of each,
and its number here.

## 1. `const PASTURE_COST = 120;`

Stocking the long house: the farm's second working space, and the one you have to buy.

The crop field comes with the farm because a farm game that opens with nothing to do is
not a farm game. Somewhere to keep animals does not, which turns "should I keep animals
at all?" into a decision with a price on it rather than a tab that is simply there from
the first minute. 120 is a little over two plot unlocks and well under a small barn, so
it lands as the thing you save for after the first proper harvest — which is also the
point at which feeding animals stops being a gamble.

The state key is still `pasture`, and it is staying that way. It named a fenced
rectangle east of the field; the livestock lives in the long house now and the fence is
gone, but every save in the wild has this field in it under this name, and renaming it
would mean a migration that buys nothing — the flag means the same thing it always did:
you have somewhere to keep animals. What the player is sold is named in the UI, which is
where names are for reading.

## 2. `const DIFFICULTIES = {`

Three tiers, tuned to the levers the economy actually turns on: what produce fetches,
how long the farm waits before punishing neglect, how often raids land, and how big the
state's hand-out is. The dream homes stay at 20,000 and 40,000 on every tier, so the
difficulty shows up as how long the run takes rather than as a different finish line.

## 3. `const WEEK_LENGTH_DAYS = 7;`

Every day the farm keeps going, the state chips in. It is a small, dependable trickle
next to what a worked field earns — enough to keep a struggling farm from stalling out
entirely, nowhere near enough to make farming optional.

It came once a week when a week was ten minutes. A farm with an empty purse and nothing
in the ground has only this to start again on, and cannot be asked to wait seven real
days for it.

## 4. `const SEASON_LENGTH_DAYS = WEEK_LENGTH_DAYS;`

Seasons. On the quick clock a season is a week, so a year — spring, summer, autumn,
winter — is four; on Khoni's it is the season it is. Nothing here touches rules: no crop
grows faster or slower for the season it lands in. It is the 3D yard's own clock — see
syncSeason in scene.js — and, for the storm about to be added below it, the strip above
the UI too.

## 5. `const FARMER_COLLAPSE_DAYS = 2;`

Exhaustion is the warning, not the end. Keep working through it without eating for this
long and the farmer collapses and the run is over. Two days is the same grace an animal
gets, and comfortably longer than it takes to plant a pumpkin, grow it and harvest it —
even on halved harvests, so the way out is always open right up to the last moment.

## 6. `const CROP_SPOIL_DAYS = 1;`

Spoilage. A ripe crop keeps for a day before it rots. That is long enough that ordinary
play — feeding animals, selling, browsing upgrades — never costs a harvest by accident,
and short enough that planting the whole field and wandering off does. What happens to
this clock while the game is shut depends on which clock it is: see shiftPlayClocks.
Either way nobody comes back to a rotten farm.

## 7. `const BAG = {`

What is bought over a counter and not used there (counters.js says what there is and
what it costs, and DOES, further down, what comes of it). It goes in her bag. `feeds` is
in whole meals, of which two pumpkins are one. What feeds nobody is a present, and one
of the neighbours will ask about it (tales.js).

## 8. `tractor: {`

Two the city added, and they are the reason it is worth the drive rather than a
relabelled tab. Both hook into a number the game already had rather than inventing a
system: the tractor scales the speed the scene walks her at, and the pesticide scales
the window a ripe crop has before it spoils. Priced above the four older ones because
they are what you go to town for.

## 9. `const LOOKED_IN_FRACTION = 0.25;`

What an absence does to every deadline that can cost something. Takes a whole save
rather than one list, since they all wait for the same reason.

On the quick clock the day stops when the game is shut, so the deadlines do too: each is
put later by however long that was.

Khoni's clock does not stop, so they have not either, and going to bed must still not
kill the farm. A neighbour looks in. Whatever would have died or rotted in the meantime
is found at its last warning instead, with a quarter of its time left: something to see
to first thing, and nothing gone.

## 10. `const NINETY = {`

A farm from when a day was ninety seconds, brought to the same hour of the new one with
everything on it as far along as it was. What the old numbers were is written here and
nowhere else.

The old day turned over at noon, so its second half was the small hours and the morning
of the day after.

## 11. `merged.errand = cleanErrand(parsed.errand);`

Which properties have been visited. A plain object of booleans, sieved rather than
trusted, because it comes out of localStorage like everything else here.

No amnesty for old saves, and that is a deliberate difference from the livestock's
bedding below. That migration exists because shipping it naively would have *taken
something away* — a herd with nowhere to live. This takes nothing away: the properties
are still for sale at the same prices, and what is new is a drive that did not exist
before, to a place that did not exist before. Asking a player who was about to buy to go
and look at it first is the feature, not a regression.

## 12. `if (typeof parsed.pasture === 'boolean') merged.pasture = parsed.pasture;`

Somewhere to keep animals, and the one migration rule that matters: anybody who already
has an animal already has somewhere to keep it.

This field did not exist before the build that added it, so saves in the wild are
missing it, and a missing field reads as false — which would take the place away from a
player mid-game and leave a herd standing somewhere they no longer own. Nothing else in
the save would be wrong; the cows would simply have nowhere to be. So it is granted to
anyone whose save shows they were using it, which is the same judgement the plot
migration above makes when it decides a short grid means an old save rather than a
broken one. New farms, which have no animals, start without it and buy it — which is the
point of the change.

## 13. `const View = {`

The rules say *where* in the language of the farm — plot 7, that cow, the whole field —
and never in the language of the DOM. Everything that draws sits behind these four
methods, so replacing the flat field with a 3D scene means writing another object with
the same shape rather than hunting element lookups back out of the simulation.

## 14. `const sig = '${status}:${price}:${marketOpen}:${isOpen('market')}';`

marketOpen is part of the signature because the button's own text and disabled state now
depend on it. Left out, the card kept whatever it was first drawn as: arriving at the
market changed nothing she could see, because the only thing that would have redrawn the
card was a change of status or price, and driving there changes neither.

## 15. `const FROM_HOME = navigator.standalone === true || ['standalone', 'fullscr`

On the home screen. Opened from there it has the whole of the glass, and on an iPhone
that is the only way to it. An iPhone also keeps what a page has put by apart from what
is on its home screen: a farm begun here is not there, unless it is carried over, and
whoever is told the one thing has to be told the other.

## 16. `let selectedPlot = 0;`

Sixteen tiles, one tab stop, and the highlight in the right place.

Both halves of that are step 12 repairs. Before it, every tile was its own tab stop —
sixteen of the Farm tab's twenty-one, all between the seed bar and anything else — and
each one, when focused, painted its flat 2D face back over the 3D scene wherever the CSS
grid happened to sit. Since step 6 that box lines up with nothing: focusing plot 1 lit a
tile up in the sky above the farmhouse roof, several metres from the plot it claimed to
be. A screenshot of exactly that is what this section was written from.

The roving tabindex below is the standard answer to the first half. The second is
answered in the scene rather than here: the selected plot is published through the
bridge and syncPlots tints that tile where it actually stands, so the highlight is the
real one and the 2D face never comes back. Left deliberately as a grid of real buttons
rather than replaced with free movement, which was the other option on the table: for a
player who cannot see the field, sixteen labelled plots in a stable order is a better
instrument than a character to steer blind, and swapping one for the other would have
been a regression wearing this step's name.

## 17. `function plotIntent(idx) {`

What tapping this plot would do as things stand, or null for a tap with nothing behind
it — a plot still growing, or one locked too far in. Naming the intent, rather than
immediately acting on it, is what lets the 3D farmer carry a tap across the yard and
still check on arrival that it is the same job she set out to do.

## 18. `let plotActionHandler = null;`

The 3D scene installs a handler here to take a tap and act on it later, once the farmer
has walked to the plot. It returns true when it has taken the tap; anything else — no
scene, no farmer, a player who asked for reduced motion — and the action happens here
and now, exactly as it did before there was a farmer to walk anywhere.

## 19. `function animalIntent(kind, id) {`

Since step 6 the field is driven rather than tapped, so the question the interface has
to answer changed: not "what does each of these sixteen tiles mean" but "what does the
one she is standing next to mean". The scene works out what is in reach; what that is
worth doing, and what to call it, is decided here — it is the same judgement plotIntent
already makes, and it should not be made twice in two places.

Guardians are deliberately absent from it. Feeding a dog costs a live animal and asks
for confirmation first, which is a conversation rather than a button press, so it stays
on its card in the Animals tab.

## 20. `let promptTarget = null;`

The scene hands this whatever is in reach on every drawn frame, so the guard against
needless repainting lives here rather than there: what the button should say is the only
thing that decides whether it has to be rewritten, and only this side knows it. The
scene tried keying on the target and its intent instead, and got it wrong — picking a
different seed changes the label without changing either.

## 21. `const DOWN = { of: null, before: null, since: 0 };`

While she walks, what is on the button changes, and a finger is a while in coming down
on it and going up again. It is for what was there when it came down. And what costs a
bed has to have been there a moment before that, or it was meant for what it took the
place of: 55 coins went that way, on a slow telephone, for wheat that was not picked.

## 22. `window.Farm3DBridge = {`

scene.js is a module, loaded for the import map three.js needs, and a module's top level
cannot see this script's top-level `const`s and `let`s — those live in the
classic-script global lexical scope, which modules don't share. So this is the one
deliberate handle the 3D scene gets: read-only access to state and the crop table on the
way in, the same handlePlotTap the 2D grid uses on the way out. Nothing else. `getState`
returns the live binding rather than a snapshot, since `state` is reassigned wholesale
on restart (see freshState/migrateSave).

## 23. `commitSave() {`

Write the save out now. The scene calls this on exactly one path: the player tapping
"Reload the farm" after the browser dropped the WebGL context and failed to give it
back. A reload fires pagehide, which already saves — this is here so that the one
recovery route in the game does not depend on that being true, on the day it stops being
true, on a phone that is by then demonstrably low on resources.

## 24. `load: {`

What she can take to market, and what happens when she gets there.

Nothing leaves the inventory until it is paid for, so a load that never arrives costs
nothing and a load that arrives cannot be sold twice; see "What she has with her" above.
The Market tab is untouched and sells exactly as it did, to a buyer who comes to the
gate.

## 25. `let marketOpen = true;`

Whether the market will sell her anything, which is a question about where she is
standing rather than about what she can afford. Goods are sold from the farm as they
always were — a buyer comes to you — but buying means going to the market, which means
the car and the road.

Starts open, and that default is load-bearing rather than tidy. The scene owns this
value and sets it false on its first frame, so on any build where there is no scene to
own it — WebGL refused, the module failed to load, a browser that cannot run it at all —
the shop stays open and the game stays playable. A gate whose closed state is the
failure mode is a gate that eventually locks someone out of their own save.

Not persisted, for the same reason it is not a purchase: it is where she is standing
this second, and a reloaded farm starts her at the gate.

## 26. `let cityOpen = true;`

The city's gate, which is the market's gate again for a different place.

The two shops sell different things and stand twenty-five units apart: the market
village trades farming goods — it buys your harvest, and it sells the barns you keep it
in — and the city sells the tools and chemicals that make the farm better. Splitting
them is what makes either worth driving to; one counter selling everything is a menu
with a distance in front of it.

Same default as marketOpen, and load-bearing for the same reason: a build where the
scene never starts leaves both shops open rather than locking the player out of half the
game.

## 27. `const SHUT_SHORT = '🚗 At the market';`

What the player is told when one is shut, in one place per shop: the buttons say it
short, the toast says it whole, and both would otherwise drift. Two pairs rather than
one parameterised pair, because the second halves say genuinely different things — the
market's mentions that selling still works from the farm, which is not true of anything
the city sells.

## 28. `const ARMFUL = 24;`

What she has with her: what is in her arms, and what is on the roof of the car. It is a
note of which of the goods in `state.inventory` have gone with her, and not a second
count of them. They stay in that until somebody has paid for them, so nothing can be
lost on the way or sold twice, whatever is eaten, sold at the gate or blown away
meanwhile. Nor is it saved: a game opens at home, with everything back on its shelf.

## 29. `const BAZAAR_PAYS = 1.25;`

The bazaar pays a quarter more than whoever comes to the gate, because it is she who has
brought it; and for the one thing everybody happens to be after that day, three quarters
more. A new one every day and everything in its turn. Going there once a day with all
there is should be worth the time it takes, and staying at home should still be a
living.

## 30. `function cleanErrand(e) {`

An errand is something somebody in Khoni has asked for: so many of something the farm
makes, brought to their gate, or a jar of something of their own taken across town. Who
asks, what they say and where it goes are the town's business (talk.js); what it pays,
and that it is only ever paid once and only for goods that were really there, is this
file's.

Sieved like the rest of a save, since the names in it are put on screen.

## 31. `const NEIGHBOUR = { name: ['Tsiala', 'ციალა'] }; // the rest of her is in `

Somebody gets off the minibus at Khoni's bus station with a bag and a letter: their
grandmother has left them number 7, St. Nino Street. They find it, the neighbour gives
them the key, and then there is a first day's work, one thing at a time, until there is
a hen in the yard. After that it is the game there has always been.

How far it has got is `state.story.at`, one of STORY_ORDER. What each of them wants, and
whether it has been done, is here; whatever way it was done counts, and what has been
done already is passed over. Who is at the gate, the bag, the mark on the map and the
way there are the town's (scene.js, arrival.js).

## 32. `function cleanFeast(f, today) {`

When all four houses have got far enough with theirs, there is another letter. Their
grandmother is coming on Sunday, to see what has become of her house. Each of the four
has to be told, and does something about it; and then it is a Sunday, and there is a
long table there that nobody has ever seen before.

`at` is 'letter', which has come and not been read; 'coming'; 'laid', which is that
Sunday, `day`, from the morning on; and 'over', when she has been told whose house it
is. Nobody is late for it: if they are not there, or somebody has not been told, it is
the Sunday after.

## 33. `const night = () => state.day - (state.hour < BED_TO ? 1 : 0); // by the d`

Everything that something bought in a shop can do. What there is where, and what it
costs, is in counters.js, and each line there is one or more of these; the list itself
is drawn by counter.js. `now` does it, and says so if there is anything to say; `idle`
is why it would be for nothing just now, and then nobody is let pay for it.

## 34. `const SKY_STOPS = [`

The strip of sky behind the panels, by how high the sun is, in degrees: its top, where
it meets the hills, and the hills. Broad day until the sun is well down; gold and then
red along the bottom as it goes; a blue hour; and night. Fading straight from the blue
of day to the orange of dusk goes through a brown that no sky has ever been, which is
why there are this many.

## 35. `const YEAR_DAYS = SEASON_ORDER.length * SEASON_LENGTH_DAYS;`

What is overhead, for the date it is on the farm. On Khoni's own clock that is simply
now. On the quick one the year goes by in four weeks, one to a season, so the sun goes
through its year in twenty-eight days, starting on the first of March as the farm does;
and the moon keeps its own month of twenty-nine and a half, counted from the second of
March 2026, so that every new farm has a full moon over its first nights.

## 36. `const drift = ((state.day % 7) + state.hour / DAY_HOURS) * (dayMs() / 1000`

How far the clouds have drifted, in seconds. They used to drift on performance.now(),
which meant the sky looked different on every reload at the same in-game hour and made
one screenshot of it impossible to compare against another. Tied to the clock instead,
the same day at the same hour is the same sky. And they drift at the pace clouds do on
either clock, which is why this is in seconds; a week of them, so that the number stays
one a phone's graphics card can still tell from the next.

## 37. `const MAX_DAY_STEP_MS = 2000;`

On the quick clock the day is banked a tick at a time while the game is open, never read
off the wall. Coming back to find nine hundred days gone and a purse full of subsidy was
free money for doing nothing; those days have to be played through.

The cap matters: a backgrounded tab has its timers throttled, so the first tick after a
long absence can be minutes late. Crediting that gap would put the wall clock straight
back in charge.

## 38. `const BED_FROM = 20;`

The quick clock's night is eleven minutes long, with nearly everything shut for nearly
all of it, so she can do what everybody else does. It is offered from eight in the
evening, and she gets up with the sun: or at six in the summer, when it is up before
anybody has a use for it, or at seven in the winter, when the bazaar opens whether it is
light or not.

The farm does not sleep. Everything on it gets as many hours older as she was in bed.
But a night's sleep is not a thing to be punished for either, so the neighbour who looks
in when Khoni's own clock runs on looks in here: whatever would have died or rotted by
morning is found with a quarter of its time left.

Khoni's own clock cannot be put on. There, the night is the night.

## 39. `function stormProximity() {`

0 outside the forecast window, climbing to 1 on the day itself — the same window
updateHurricane already warns across, read as a ramp instead of a threshold so the yard
can darken and the rain can build in rather than snap on. Storms arrive on a clean
calendar boundary, so this never needs the "several came due at once" handling
resolveHurricane does.

## 40. `if (!forfeited) {`

What the card says about the place itself, which changes once she has been. Before:
where the lane is, so "go and look at it" is an instruction rather than a riddle. After:
what she found when she got there, which is the reward for the drive and the thing that
makes the property feel like somewhere rather than a price.

## 41. `const VERSION = document.documentElement.dataset.version;`

A newer version of the game than this. It is asked for when somebody comes back to it,
and every ten minutes while they play, and is put by behind them. Until it is taken they
go on with this one, all of it (see sw.js). It is taken by itself where that is in
nobody's way: with the door still shut, or when they have been gone for a while.
Otherwise it is said, and it is for them to say when.
