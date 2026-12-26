# The people of Khoni

`people/` is made here, by hand and seldom: nothing in the game or its tests runs this.

What it is made from is not kept in this repository. Both come from the npm registry,
and the licences were read in the packages:

| Package | What is used of it | Licence |
|---|---|---|
| `ara3d-data` 1.4.0 | MakeHuman's body, its shapes, clothes, hair and skins | CC0-1.0 |
| `meshoptimizer` 0.22.0 | its simplifier, for the figures further off | MIT |

It also has recorded movement in it, from Carnegie Mellon. None of that is used: how they
move is `gait.js`.

    npm pack ara3d-data@1.4.0 meshoptimizer@0.22.0     # and unpack each in a folder of its own
    python3 -I tools/people/bake.py tools/people <ara3d-data>/assets <meshoptimizer> work people

It needs Python with numpy and Pillow, and node. Half a minute.

- `forms.py` — who there is: how old, what build, which face, what they wear
- `mhp.py` — opens the package's own kind of file
- `body.py` — reads the body and its shapes, and fits clothes to it
- `pose.py` — stands it up with its arms down, on the twenty bones `gait.js` moves
- `bake.py` — puts them together, takes away what is under the clothes, paints the two
  sheets, writes the file
- `thin.mjs` — the same figure in fewer triangles, twice over

Nobody in the file is undressed. A body goes no further under its clothes than an open
collar, a cuff or a hem shows, and `tests/people.spec.js` counts it.
