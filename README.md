# First Tide

A realistic sea turtle life game, made for Arielle.

Start as a hatchling on one of six real nesting beaches (Tortuguero, Archie Carr Refuge, Raine Island, Ostional, Rancho Nuevo, Grande Riviere), by night or by day. Dodge ghost crabs, birds and mammals on the run to the sea, then grow up in a real-world open ocean: currents, reefs, wrecks, trenches, volcanoes, and the sea life that actually lives in each region.

## Play

- **Easiest:** download `first-tide-single.html` and open it in a browser. One file, no install, no internet.
- **From the source:** the modular version uses ES modules, which browsers only load over http. Serve the folder, e.g. `python3 -m http.server` then open http://localhost:8000, or turn on GitHub Pages for this repo.

Controls: drag (or WASD / arrow keys) to steer · **Dash** for a burst · **Eat** (E) · **Drift** (F) · **Map** for the world map.

## Code layout

```
index.html            HUD, menus, beach cards, briefing, pause, results, world map markup
css/styles.css        all styling (desktop + mobile controls)
js/main.js            entry point: menus, input, view switching, chapter 1 -> 2 transitions, tips, rAF loop
js/state.js           the few mutable values several modules reassign ($s.phase, $s.B, $s.S, $s.OP ...)
js/config.js          constants, helpers, beaches, hatchling/juvenile colours, local fauna,
                      world geography (coastlines, banks, shelves, ridges, trenches, hotspots, NAMED sites),
                      regions, SPECIES and LIFE tables
js/engine-webgl.js    G3 WebGL renderer: shaders, shadow FBO, mesh toolkit (deform, loft, smooth, batch, bake), matrices
js/meshes.js          every procedural model: turtles, crabs, mammals, birds, fish patterns, sharks, rays,
                      jellies, marine mammals, coral, rocks, wrecks, arches, vents
js/audio-vox.js       WebAudio engine: real-world level model, air/water acoustics, ambient beds, all voices
js/beach.js           chapter 1 simulation: beach shape, waves, sand tracks, hatchlings, crabs, birds, mammals
js/beach-render.js    chapter 1 rendering: 2D overhead view, 3D beach scene and turtle's-eye renderer
js/world-ocean.js     chapter 2 world: geography raster, depth/currents/biomes, streaming chunks + features,
                      spawning, home ranges, schools/bait balls, leaps/breaches/glides, splash FX, creature AI
js/turtle-biology.js  the player turtle: save/load, start, swimming, breath, hunger, energy, growth, eating, injury
js/render-ocean.js    ocean frame, cameras, creature + player drawing, ocean HUD, world map
tools/build-single.mjs  rebuilds first-tide-single.html from the modules (node tools/build-single.mjs)
```

Each module imports exactly the names it uses. Anything that more than one module reassigns lives on `$s` in `js/state.js`, because ES module imports are read-only.

After changing any module, run `node tools/build-single.mjs` to refresh the single-file version.
