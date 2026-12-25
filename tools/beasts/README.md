# The animals

`beasts/` is made here, seldom: nothing in the game or its tests runs this.

They are not made from anybody's model or photograph. Each is written down as lumps of
clay, so thick here and so thick there, along the bones `paces.js` moves; the lumps are
run together, a skin is laid over them, and what comes out is thinned to three levels.
Their coats are not here at all: `beasts.js` paints those as it draws them.

    npm pack meshoptimizer@0.22.0     # MIT; its simplifier. Unpack it in a folder of its own
    python3 tools/beasts/bake.py <meshoptimizer> work beasts [cow,sheep,dog,cat,hen,pig]

It needs Python with numpy, and node. A minute, on four cores. `FINE=1.3` in the
environment is coarser and quicker, for trying a shape.

- `clay.py` — the lumps, how they run together, the skin over them, and which bone each
  bit of it goes with
- `four.py` — what everything on four legs has: a trunk, a neck, legs of five parts
- `cow.py`, `sheep.py`, `dog.py`, `cat.py`, `hen.py`, `pig.py` — how thick, how long, and where
- `bake.py` — sculpts them, thins them (with `../people/thin.mjs`), writes the one file

`tests/beasts.spec.js` asks of the file that all six are whole, stand on their feet and
get lighter further off.
