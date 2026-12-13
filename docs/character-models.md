# Character models (real faces for the people in First Tide)

The game draws its people from code. Bodies, clothes and hair hold up well that way. Believable faces do not: they need a sculpted 3D head with painted skin textures. The engine can now load one per character. Without one, it uses its built-in head, as before.

## How to add a head

1. Save the head as a `.glb` file (glTF binary) in the `models/` folder.
2. Edit `models/manifest.json` (it starts empty, `{}`) to name your file, as in `models/manifest.example.json`:
   ```json
   { "arielle": { "head": "dr-arielle-head.glb", "scale": 1, "offset": [0, 0, 0], "turn": 0, "ponytail": "simulate" } }
   ```
3. Push. The head appears in the rescue cut scene. In the single-file build, a host page can pass one in with `window.firstTideModel('arielle', 'head', arrayBuffer, options)`.

| Option | Meaning |
|---|---|
| `scale` | multiplies the file's own size (1 = as modelled) |
| `offset` | nudge in cm: `[forward, up, right]` |
| `turn` | rotation about the vertical axis, radians |
| `ponytail` | `"simulate"` keeps the game's swinging strand ponytail; `"model"` uses only the hair in the file |

Character ids: `arielle` (Dr. Arielle). The others (`tech`, `driver`, `rescuer`) work the same way.

`tools/make-test-head.mjs` builds `models/test-head.glb`, a deliberately plain stand-in used to test loading, scale, facing, textures and cut-out hair.

## What to ask an artist or generator for (the spec)

- **Format:** `.glb` (glTF 2.0 binary) with textures embedded.
- **What:** head and neck down to the collar line only. The game draws the body, scrubs and badge.
- **Scale and placement:** real size in metres (an adult head is about 0.23 m chin to crown), Y up, facing +Z. The origin is the centre of the head, between the ears.
- **Detail:** about 10,000 to 20,000 triangles. Pieces larger than 65,535 vertices are split automatically.
- **Textures:** 1024 or 2048 px base colour (albedo) with lighting not baked in. Normal and roughness maps are ignored for now.
- **Hair:** hair cards (strips with an alpha texture, `alphaMode` MASK) or a solid hair mesh. Name the material `Hair` so it gets hair shading. Name skin `Skin` and eyes `Eye` for the same reason.
- **Look for Dr. Arielle:** a white woman, brown eyes, long brown hair in a low ponytail falling below the shoulders, natural adult proportions, a neutral friendly expression. Match the reference images in this repo.
- **No rig needed:** the game turns and nods the head as one piece.

## Where to get one

- **MakeHuman / MPFB (free Blender add-on):** a full human generator. Content created with it is released under CC0, so it can be used commercially, including in closed-source games. Export the head as glTF from Blender.
- **MetaHuman (Epic Games):** the most realistic faces. Since Unreal Engine 5.6, MetaHumans can be used with any engine or creative software. They are free under the standard Unreal licence below US $1 million revenue. Exports are very heavy, so the head will need decimating to the triangle budget above.
- **Reallusion Character Creator / Headshot:** builds a head from a photo. It is paid and has its own export licence; check it before any commercial (aquarium) use.
- **A hired character artist** (ArtStation, Fiverr and similar): hand them the spec above. Get written commercial rights for the game and for aquarium licensing.

**Licensing:** First Tide may be licensed to aquariums. Keep the licence of every model with the file, and never use a real person's likeness without their written permission.
