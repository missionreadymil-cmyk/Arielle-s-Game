# First Tide

A realistic sea turtle life game, made for Arielle.

Start as a hatchling on one of six real nesting beaches (Tortuguero, Archie Carr Refuge, Raine Island, Ostional, Rancho Nuevo, Grande Riviere), by night or by day. Dodge ghost crabs, birds and mammals on the run to the sea, then grow up in a real-world open ocean: currents, reefs, wrecks, trenches, volcanoes, and the sea life that actually lives in each region.

## Play

- **Easiest:** download `first-tide-single.html` and open it in a browser. One file, no install, no internet.
- **From the source:** the modular version uses ES modules, which browsers only load over http. Serve the folder, e.g. `python3 -m http.server` then open http://localhost:8000, or turn on GitHub Pages for this repo.

Controls: drag (or WASD / arrow keys) to steer · **Dash** for a burst · **Eat** (E) · **Drift** (F) · **Sleep** under a ledge (R) · **Listen** with the hydrophone (L) · **Journal** (J) · **Turtle eyes / Human eyes** (T) · **Style** (C) · camera **Eyes / Behind / Orbit** (V), zoom with + / − / wheel / pinch · **Map** (M).

## Saves

Played on its own, the game saves on the device. Inside the Mission Ready Arcade it also syncs the save to the player's Mission Ready account through Base44 (`js/cloud-save.js`), so a turtle follows its player to any phone or computer. Setup for the Base44 side: `docs/base44-saves.md`.

## VR

Play and test VR at **https://missionreadymil-cmyk.github.io/Arielle-s-Game/** (GitHub Pages, updated on every push to `main`). WebXR needs https, which Pages provides: open the link in the headset's browser (Meta Quest Browser, for example) and press **Enter VR**.

First Tide runs in VR through WebXR, the browser's built-in VR support (Meta Quest Browser, Apple Vision Pro Safari, PC VR in Chrome/Edge), with no install. Tap **VR** on the beach or in the ocean.

- You are turtle-sized: head movement and eye spacing are scaled to the turtle's head, so a hatchling's world looms 5-8x larger than yours.
- Comfort: the view only turns when you turn your head. The turtle swims toward where you look; the thumbsticks snap-turn 30°.
- Controls: right trigger = dash (or crawl on the beach), A = eat, B = drift, right grip = sleep, X = listen, Y = turtle/human eyes, left trigger = camera. Left stick forward also crawls on the beach.
- A floating status panel below your view shows food, air, health, energy, depth and tips.
- WebXR needs a secure (https) page. When embedding the game in another site (e.g. the Mission Ready Arcade), the iframe needs `allow="xr-spatial-tracking"`, or the VR button stays hidden.
- Not yet in VR: the short-sighted blur in air, and the 2D map, journal and style screens.

## Life in the ocean

- **A turtle for life:** turtle time runs at 1.5× real time on the real calendar, so your turtle keeps growing between visits (its needs pause while the game is closed). Growth follows real size-at-age data: a green turtle is ~30 cm at 2-3 years and matures around 30 years; ridleys and leatherbacks mature faster. A full life can last decades.
- **Rescues:** if your turtle runs out of health, a short cut scene plays (skippable): a rescue crew in life vests lifts it into their rigid inflatable rescue boat, vets in scrubs treat it on the table of a sea turtle hospital (exam light, counters, plumbed rehab tanks) and it recovers in a rehab tank, then it is released back where it was found. This can happen up to 3 times. After that, the next time is final. Old age ends a life peacefully. Your Field Journal carries over to your next turtle.
- **Style:** give your turtle a shell design (sunburst, speckles, growth rings, racing stripe, marbled, starry, tiger bars, hearts) in colours from its own species' palette, and a lighter or darker shell. Each look has a short code so other players can see it.
- **Other sea life:** regional reef, kelp and open-ocean fish, and other sea turtles (leatherbacks, olive and Kemp's ridleys, flatbacks, juvenile greens and loggerheads, hawksbills) where they really live.
- **Growing up:** hatchling → juvenile → sub-adult → adult, using each species' real adult shell length. Your diet changes with your stage (green turtles turn to seagrass, leatherbacks stick to jellyfish).
- **Swimming:** figure-eight power strokes give a burst of thrust on each downstroke, then a glide against quadratic drag. You bank into turns, and the air in your lungs sets your buoyancy (it squeezes smaller as you dive).
- **Body temperature:** turtles are ectotherms. Your body follows the water temperature (warm mixed layer, cold below the thermocline, colder towards the poles). Cold slows your strokes, breathing and growth. Below about 10 °C you get cold-stunned. Bask at the sunny surface to warm up.
- **Living shell:** algae and barnacles build up and add drag. Rub against rocks, or hold still at a reef cleaning station (wrasse, gobies or tangs depending on the region) to get cleaned.
- **Sleep:** tuck under a large rock or ledge near the bottom to sleep. You use very little air while asleep.
- **Hydrophone and Field Journal:** Listen mode shows sounds as expanding rings in 3D, with arrows for sounds off screen. Every animal you see or hear is logged with where and when you found it, plus a fact card.
- **Turtle eyes:** the eye view shows the world the way a sea turtle sees it. In daylight its cones and coloured oil droplets peak around 580 nm, so yellow-greens look brighter, deep blues darker and colours more distinct. Loggerheads, ridleys and leatherbacks miss the deepest violets, and leatherbacks also see less red. In dim light (night on the beach, or deep water) vision shifts toward blue-violet with little colour, like real hatchlings. The rigid round lens focuses underwater but leaves turtles short-sighted in air, so on the beach and with the head out of the water, things more than a few metres away are blurred. Tap **Turtle eyes** (or T) to switch to **Human eyes** and compare: human colours, like a diver with a mask, and sharp in air. Turtle colours also apply in the Behind camera; the short-sighted blur is only in the turtle's own Eyes view.
- **Depth limits:** each species has its real routine depth and its deepest recorded dive (leatherback 1,344 m; loggerhead ~313 m; green and olive ridley ~290 m; Kemp's ridley ~300 m, usually < 50 m). Hatchlings stay within a few metres and can reach about 15 m. Both limits grow with your turtle's size. Past the routine depth your air runs out faster; past the record, pressure and lack of oxygen hurt fast. The Depth gauge and readout show real metres, and the journal records your deepest dive.
- **The human ocean** (real-world data in `js/human-data.js`):
  - *Shipping lanes:* container ships, tankers, bulk carriers, car carriers and cruise ships on the real routes and chokepoints (Suez, Malacca, Panama, Hormuz, Dover, the Cape, transpacific and more), at true size and speed. They are loud (about 186 dB underwater) and dangerous: hull and propeller strikes are real turtle killers, so dive when you hear one.
  - *Fishing:* shrimp and bottom trawlers dragging nets (US and Mexican shrimp trawls carry turtle excluder devices that let you out), longlines with baited hooks (circle hooks in the Hawaii and US Atlantic fisheries), gillnets on coasts, ghost nets in the Arafura Sea and North Pacific, tuna purse seiners, and small fast boats along tropical coasts.
  - *Offshore energy:* oil and gas platforms in the real fields (Gulf of Mexico, North Sea, Campos/Santos, Persian Gulf, Niger Delta, Angola, Bass Strait and more), with steel legs covered in marine growth and fish crowding around them like reefs; deepwater spars and FPSOs; seabed pipelines; and operating offshore wind farms (Hornsea, Dogger Bank, Block Island, Hywind floating turbines and more).
  - *Bridges and tunnels:* 20 famous sea crossings (positions, spans, clearances, tower designs and colours checked against references) — Chesapeake Bay Bridge–Tunnel, Øresund, Great Belt, Hong Kong–Zhuhai–Macau, Golden Gate, Akashi Kaikyō, 1915 Çanakkale, the old and new Seven Mile Bridges and more — with cable-stayed fans or suspension cables and hangers, ice-breaking cones on Confederation Bridge, immersed-tube tunnels under rock-armoured berms, and bored tunnels like the Channel Tunnel noted far below the seabed. Narrow real straits that the coarse world grid had closed (Øresund, Great Belt, Golden Gate, Bosphorus, Akashi and others) are carved back with their real width and depth.
  - *Subsea cables and pipelines* lie along the seabed on approximate real routes.
  - The world map shows lanes, fields, wind farms, bridges and tunnels.
  - Hulls, legs, piers and towers are true size; like the rest of the world, the distances between them are squeezed to fit the compressed map.
- **Seabed habitats where they really are** (`js/habitat-data.js`): eastern oyster reefs (Chesapeake, Gulf coast, Georgia/Carolina estuaries), blue mussel beds (Wadden Sea, Gulf of Maine, western Baltic), Posidonia seagrass meadows across the Mediterranean, sponge and sea-fan hard bottom (Florida and the Gulf), cold-water coral reefs (Norway, Rockall/Porcupine, Blake Plateau, Viosca Knoll), glass sponge reefs (British Columbia only), and mangrove prop-root forests on tropical coasts. Everywhere else: sea stars, urchins (long-spined Diadema in the Caribbean), sea cucumbers, sand dollars, anemones (plumose anemones on cold shelves), garden eel colonies on tropical sand and sea pen fields on cold mud. New regional fish include sheepshead, red drum, snook, grey snapper, lemon sharks, gag, hogfish, salema and golden redfish.
- **Bubbles where they belong:** flipper strokes when dashing near the surface, plunging into a dive, breathing, hard knocks, leaping animals splashing back in, and dolphins blowing bubble streams. Bubbles rise at a speed set by their size (about 20-40 cm/s), wobble more the bigger they are, and grow as the water pressure drops on the way up.
- **Animal movement:** animals look ahead and steer around rock, coral, wrecks, rigs and the seafloor instead of passing through them, turn at a rate that fits their size, and bank into turns. They have stamina: bursts and leaps cost energy, a tired animal slows down and recovers, and dolphins build up speed on a run-up before leaping, then chain leaps only while they have energy left.
- **Sounds from real measurements:** every voice is tuned to published recordings (DOSITS, NOAA, research papers): dolphin whistles around 7-14 kHz, orca pulsed calls with a high second voice, humpback song made mostly of long tonal moans, sea lion barks at the real underwater rate, dugong chirps and trills, 60 Hz goliath grouper booms, damselfish pops, parrotfish crunches, red drum knocks at dusk, oyster toadfish "boatwhistles" that rise in pitch with water temperature, and mantis shrimp rumbles. Real recordings can replace any of them: see `sounds/README.md`.
- **Reefs, meadows and kelp built from the real things:** every coral, sponge, plant and alga is modelled on its real form. Corals include table and branching Acropora, elkhorn, brain corals with meandering ridges, boulder corals covered in cups and pillar corals. There are sea fans grown as real branching nets, sea rods, leather and tree soft corals, anemones, giant clams, and barrel, tube, vase, rope and encrusting sponges. Algae include Halimeda, shaving-brush, Padina, Dictyota, sea lettuce, red Gracilaria and Sargassum, plus turtle grass, manatee grass, paddle grass, Posidonia, and giant kelp with gas floats. Caribbean and Indo-Pacific reefs get their own species, zoned by depth, on patch reefs separated by sand channels. Anything flexible sways with the swell and flutters in the current; stony corals stay still. Everything turtles really eat is food, and each species gets what its real diet gives it: seagrass and algae for greens; shellfish, urchins, sea pens and sponges for loggerheads and ridleys; nothing but jellies for leatherbacks. Grazed spots grow back.
- **Animals that live there:** every coral head, rock, burrow, seagrass bed and kelp plant is a home, and the right residents for that ocean move in around you. In the Caribbean you'll find blue chromis, territorial damselfish, fairy basslets, French grunts, squirrelfish, spiny lobsters, moray eels, octopuses, jawfish, flounders, stingrays, conchs, seahorses and pufferfish. Indo-Pacific reefs have chromis and anthias clouds, humbug dascyllus, cardinalfish, clownfish in anemones, painted lobsters and shrimp gobies. Kelp forests have kelp rockfish, kelp bass, señoritas, garibaldi and sheephead. Each behaves like the real animal: clouds drop into the coral when you come close, lobsters and morays pull back into their dens, jawfish sink into their burrows, flounders burst off the sand, and damselfish charge you to defend their algae gardens. Every one of them goes into your Field Journal.
- **Day and night under water, and nothing swims through anything:** the ocean has its own clock (one game hour per real minute, shown in the status line). At night only blue moonlight is left, plankton sparkle, the day fish sleep inside the coral, and squirrelfish, lobsters, morays, octopuses and grunts come out to roam. Corals, rocks, sponges, sea fans, sea rods, soft corals and every kelp stalk are solid. Animals feel ahead and turn along them before touching, and only go inside on purpose (hiding, dens, burrows, anemones, sleeping). Your turtle eases its heading around obstacles in its path and slides along anything it pushes into.
- **Wildlife that hunts, hides, sleeps and nests:** moray eels squeeze into the reef at night after sleeping fish, lionfish hunt at dawn and dusk, and kelp bass and rockfish ambush señoritas. Prey scatter and hide when struck, and fish move back in over time. Reef fish also dive for cover when a shark, barracuda, jack or dolphin swims near, and big hunters can pick off residents caught in the open. Nurse, whitetip and leopard sharks and stingrays rest on the bottom by day; sea turtles sleep wedged under ledges at night; they wake and move off if you swim right up. Damselfish, sergeant majors and garibaldi guard egg patches, clownfish lay eggs at the foot of their anemone, octopus mothers stay in the den with their eggs, and titan triggerfish defend crater nests. Parrotfish crunch coral and goatfish dig the sand, leaving puffs behind, and more of the reef can be heard on the hydrophone.
- **Looks like real footage:** the game now opens in human eyes (Turtle eyes is one tap away). Under water has the soft, slightly desaturated aqua-teal of clear shallow water, with the open water fading smoothly into the distance instead of ending in a hard line. There are many fine sunbeams, and the surface seen from below ripples with a wide sun glow. The seabed is white-balanced the way a camera would see it. Green turtle hatchlings are near-black with faint pale scute edges, a thin white rim, white-edged flippers and pale-edged head scales, with a soft wet sheen instead of glitter. A daytime beach is a low, warm golden morning.
- **Sand you could touch:** shallow seabeds roll in low dunes with wave ripples a hand-span apart and visible grains up close. Rocky outcrops are lumpy and crowned with boulders furred in brown-olive turf and tufts of swaying seaweed (green turtles graze them). On the beach the sand shows individual grains and faint wind ripples, hatchlings come out of the nest dusted with sand that the first waves wash off, and a low, lens-like depth of field melts the background into a soft golden blur.
- **Real faces when you have them:** the engine loads standard `.glb` 3D models with textures. A sculpted head from an artist or a character generator replaces a character's built-in head (see `docs/character-models.md`). Dr. Arielle's ponytail is a bundle of tapered strand clumps with a strand shader, simulated so it swings when she walks and turns.
- **Light with depth:** clear and blue through the top few tens of metres, dusky by ~200 m (the end of the sunlit zone), near black past ~600 m, with flashes of bioluminescent plankton in the deep. Murky coastal water darkens sooner.
- **Light:** Beer-Lambert colour absorption (red fades first), dual-layer caustics on the seafloor and your shell, volumetric light shafts, exp² haze, plus bubbles and sand or silt puffs. On the beach, wet sand stays glassy after each wave and then dries.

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
                      spawning, home ranges, schools/bait balls, leaps/breaches/glides, splash FX, creature AI,
                      water temperature, cleaning stations, particles, hydrophone pings
js/turtle-biology.js  the player turtle: save/load, start, stroke physics, buoyancy, life stages + diet, body temperature,
                      shell fouling + cleaning, sleep, breath, hunger, energy, eating, injury
js/journal.js         Field Journal: species seen/heard, places, turtle record
js/style.js           turtle styling: shell designs, species palettes, look codes, style screen
js/human-data.js      real-world human ocean: shipping lanes, fisheries, oil and wind fields, bridges, tunnels, cables, straits
js/human.js           ships and fishing boats, nets and hooks, platforms, turbines, bridges, tunnels, cables, map layer
js/rescue.js          the rescue cut scene: boat crew, sea turtle hospital, release
js/cloud-save.js      syncs saves to the Mission Ready Arcade (Base44) when the game is embedded there
js/habitat-data.js    where real seabed habitats are (oyster, mussel, seagrass, sponge, cold-water coral, glass sponge, mangrove)
js/habitats.js        builds the habitats and everyday seabed life into each chunk
sounds/               optional real recordings (manifest.json + clips) that replace the synthesized voices
js/seafloor.js        reef, plant and alga builders, seabed layout, food spots and homes
js/residents.js       resident fish and animals tied to those homes, and how they behave
models/               optional character models (.glb heads + manifest.json); see docs/character-models.md
js/xr.js              VR: WebXR session, per-eye cameras at turtle scale, gaze steering, controllers, floating status panel
js/render-ocean.js    ocean frame, cameras, creature + player drawing, ocean HUD, world map
tools/build-single.mjs  rebuilds first-tide-single.html from the modules (node tools/build-single.mjs)
```

Each module imports exactly the names it uses, and top-level names must be unique across modules (the single-file build joins them into one scope). Anything that more than one module reassigns lives on `$s` in `js/state.js`, because ES module imports are read-only.

After changing any module, run `node tools/build-single.mjs` to refresh the single-file version.
