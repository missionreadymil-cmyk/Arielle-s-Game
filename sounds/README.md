# Real recordings (optional)

The game makes every animal sound itself, tuned to published measurements (pitch, pulse rate, duration and loudness from DOSITS, NOAA and research papers). If you add real recordings here, the game plays them instead.

1. Put audio files (mp3, ogg or wav) in this folder.
2. Make a `manifest.json` here that lists the clips for each sound, for example:

```json
{
  "humpSong": ["humpback-song-1.mp3", "humpback-song-2.mp3"],
  "whistle": ["bottlenose-whistle.mp3"],
  "boatwhistle": ["oyster-toadfish.mp3"]
}
```

A sound with no clips keeps using the synthesized version.

Sound names you can replace: `whistle`, `clicks`, `squawk`, `orca`, `humpSong`, `humpCall`, `bark`, `dugong`, `grunt`, `boom`, `crunch`, `pops`, `drum`, `boatwhistle`, `rumble`, `knock`, `frt`, `shipNoise`, `fishBoat`, `outboard`, `gull`, `howl`.

## Where to get clips you can use

- **NOAA Fisheries, "Sounds in the Ocean"** (fish, invertebrates, mammals, ships). These are US government recordings and are public domain. Credit NOAA as the page asks.
- **NOAA PMEL Acoustics Program.** Whale, ship and ice recordings, released as public information.
- **NOAA SanctSound / NCEI Passive Acoustic Archive.** Long soundscape recordings from national marine sanctuaries.
- **National Park Service sound gallery.** Public domain.
- **DOSITS Audio Gallery.** Many clips belong to individual researchers, so check each clip's credit before using it in a product you sell.
- **Watkins Marine Mammal Sound Database (WHOI).** Free for personal and academic use only. Commercial use, such as aquarium licences, needs permission.

Trim each clip to a single call, 0.5 to 8 seconds, with the background hiss faded out.
