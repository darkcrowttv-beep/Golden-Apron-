# Team Kitchen (online co-op, 2 to 8 chefs)

Opened by the TEAM KITCHEN button of the lobby, or by a friend's link (`?party=CODE`). Nothing here is fetched before that.

| File | What it does |
| --- | --- |
| `levels.js` | the three rooms as small text maps, the dishes, the crew, the ready-made phrases |
| `sim.js` | the rules of the kitchen; no page and no pictures, so it also runs in node |
| `bots.js` | computer chefs: the helpers in the lobby, and the players of the tests |
| `net.js` | rooms (from the site's `/net.json`), the room server and direct lines (WebRTC) |
| `view.js` | the 3D picture; borrows people and food from the story through `window.GA_KIT` |
| `ui.js` | lobby, controls, sounds, and who tells what to whom: the host's page runs the kitchen |

Without a `/net.json` on the same site there is no online play. `?net=local` lets tabs of one browser play together.

Tests: `node tools/coop-play.cjs` plays every room with crews of 1 to 8 computer chefs;
`node tools/coop-browser.mjs <page> <room server> <level> <players> <seconds> [relay]` does it with real pages.
