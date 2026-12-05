# First Tide

A realistic sea turtle life game, made for Arielle.

Start as a hatchling on one of six real nesting beaches (Tortuguero, Archie Carr Refuge, Raine Island, Ostional, Rancho Nuevo, Grande Riviere), by night or by day. Dodge ghost crabs, birds and mammals on the run to the sea, then grow up in a real-world open ocean: currents, reefs, wrecks, trenches, volcanoes, and the sea life that actually lives in each region.

## Play

Open the hosted game over HTTPS. To develop locally, serve this directory over HTTP (for example, `python -m http.server`) and open `http://localhost:8000/`. Chapter 2 loads the survey grids in `assets/`.

- Drag (or WASD / arrow keys) to steer
- **Dash** for a burst of speed
- **Eat** (or E) to snap at jellyfish and shrimp, or graze on sargassum, seagrass and reef
- **Drift** (or F) to ride the currents
- **Map** to see where you are in the world


## Ocean data

- NOAA NCEI [ETOPO 2022](https://www.ncei.noaa.gov/products/etopo-global-relief-model) supplies the elevations and ocean depths. The global layer selects every fifteenth sample from the 60-arc-second product (0.25° spacing). Seven regional windows use the 15-arc-second product: the Florida Keys and the six launch beaches. The bundled values retain the source Float32 precision. The renderer interpolates between sampled points.
- NOAA AOML [Global Drifter Program annual climatology](https://www.aoml.noaa.gov/phod/gdp/mean_velocity.php) supplies near-surface eastward and northward current velocities. The bundled grid samples the quarter-degree product at 1° spacing. Gaps in the record produce no drift, and the game scales movement for play. This is a climatology, not present-day conditions.
- The Benwood and Looe Key map cards show NOAA underwater photographs. Benwood also links to the original NOAA/Indiana University survey model. These photographs are map reference visuals. The underwater navigation scene currently renders measured terrain, with animated wildlife as game entities.
- Coordinates on ocean records use latitude and longitude, with elevation in meters and depth positive down. This convention can support a shared world for future multiplayer. Migration packs, cooperative safety, and nesting will need server-owned turtle state, proximity, and save persistence.
