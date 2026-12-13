# First Tide saves on Mission Ready (Base44)

The game runs inside the Mission Ready Arcade as an embedded frame. The Arcade page signs the player in and stores the save in Base44, so the game never holds Base44 keys. The game already speaks this protocol (`js/cloud-save.js`). Base44 needs one data table and one page.

## 1. Data table (entity) `GameSave`

| Field | Type | Notes |
|---|---|---|
| `game` | text | always `first-tide` for this game (reuse the table for future Arcade games) |
| `bundle` | object (JSON) | the whole save: `{ savedAt, keys: { ... } }` |
| `saved_at` | number | copy of `bundle.savedAt` (milliseconds), used for sorting |

Security rule: **only the creator can read, create, update or delete their own rows.** Players never see each other's saves.

## 2. Arcade game page (for example `/arcade/first-tide`)

Embed the game:

```jsx
<iframe
  ref={frameRef}
  src="https://missionreadymil-cmyk.github.io/Arielle-s-Game/"
  title="First Tide"
  allow="xr-spatial-tracking; fullscreen; autoplay; gamepad"
  allowFullScreen
  style={{ width: "100%", height: "100vh", border: 0 }}
/>
```

Add this bridge in the same page component:

```jsx
import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";

const GAME_ORIGIN = "https://missionreadymil-cmyk.github.io";
const GAME_ID = "first-tide";

export default function FirstTidePage() {
  const frameRef = useRef(null);

  useEffect(() => {
    let rowId = null;
    let user = null;

    async function getUser() {
      if (user) return user;
      try { user = await base44.auth.me(); } catch { user = null; }
      return user;
    }

    async function onMessage(e) {
      if (e.origin !== GAME_ORIGIN) return;
      if (!frameRef.current || e.source !== frameRef.current.contentWindow) return;
      const m = e.data;
      if (!m || m.source !== "first-tide") return;
      const u = await getUser();

      if (m.type === "hello") {
        let bundle = null;
        if (u) {
          const rows = await base44.entities.GameSave.filter(
            { game: GAME_ID, created_by: u.email }, "-saved_at", 1
          );
          if (rows.length) { rowId = rows[0].id; bundle = rows[0].bundle; }
        }
        e.source.postMessage({ source: "mission-ready", type: "load", bundle }, GAME_ORIGIN);
      }

      if (m.type === "save" && u && m.bundle && m.bundle.keys) {
        const data = { game: GAME_ID, bundle: m.bundle, saved_at: m.bundle.savedAt };
        if (rowId) await base44.entities.GameSave.update(rowId, data);
        else rowId = (await base44.entities.GameSave.create(data)).id;
        e.source.postMessage({ source: "mission-ready", type: "saved", savedAt: m.bundle.savedAt }, GAME_ORIGIN);
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (/* the iframe above */);
}
```

## How it behaves

- **Signed in:** the turtle, journal and settings sync about every 20 seconds and when the player leaves the page. On a new phone or computer, the game loads the newest save and restarts once to apply it.
- **Not signed in:** the game still saves on that device only. You can show a "Sign in to keep your turtle on every device" banner.
- **Newest save wins.** If the same account plays on two devices at once, the one that saved last is kept.
- **Size:** a long life with a full journal is roughly 50–200 KB per player.
- The game only accepts messages from `mission-ready.io`, `*.base44.app` and `base44.com`. Messages from any other page are ignored.
