# Handoff: The Great Shooter

Read this first, say the state back in a line or two, then ask what to do next.
Last updated 2026-12-15.

## Where things stand

We are refining the 2D site (the pages in the root folder). The 3D site is in `alt/`.
The toggle on the page labels them 2D and 3D.

Branch `rain-controls` holds everything, on top of `main`:

1. The refinements made with Codex in December 2026, which were never committed before.
   They change the four collection pages, the home page, the film navigation and the gallery
   controls, and add `js/film-switch.js` and `js/photo-fold.js`.
2. Three previews of a new rain control, in `previews/rain-controls/`.

The previews are not wired into the real pages. **Next step: pick A, B or C.**

## The three options

- **A, glass dial** (`option-a.html`): tap the knob to start or stop the rain, drag it for more.
  Ticks light up around it. A speaker button sits beside it.
- **B, film ruler** (`option-b.html`): a switch that stretches into a strip of film holes.
  The holes light up as the rain gets heavier. The speaker is inside the strip.
- **C, weather mixer** (`option-c.html`): a cloud button opens a glass panel with separate
  Rain and Sound sliders. On a phone the panel covers a corner of the photo.

Shared files: `rain.js` (the canvas rain, the sound, the icons and the drag and keyboard
behaviour), `frame.js` and `base.css` (the gallery frame around each option).

The rain has three depth layers, a light wind, splashes on the bottom edge, and a flow level
from 0 to 1. Sound is off until the visitor turns it on. With reduced motion on, the rain is a
still image.

Checked: drag or tap at 375px wide in each option, no sideways scroll, arrow keys in B.
Not checked: how the sound actually sounds, a real phone, the 768px and wider layout, Safari.

## After the pick

- Build exactly the pick into the real site, for all four collections. Each keeps its own
  weather: Daybreak lava, Noon sunlight, Night sand, Water Front rain. The new engine only
  draws rain so far, so the other three need their own particles.
- The current weather is `js/gallery-effects.js` and `css/gallery-effects.css`.
- Codex removed the sound button. `js/rain-audio.js` is still there but unused.
- Delete the other two previews.
- Move the site's motion to the S curve, `cubic-bezier(.65, 0, .35, 1)`, as the previews use.

## Problems found in the critique, still open on the real pages

- The rain is 30 thin particles (15 on a phone) and reads as dust.
- The squeeze switch and the weather switch look alike and have no visible name.
- Both show a power symbol, which says "turn off", not "make it rain".
- The previous and next arrows have no button shape, and are stroke icons.
- Daybreak's lava reads as orange dashes. Slower, drifting embers would suit it better.
- On a phone there are empty black bands above and below the photo, and the title sits about
  8px from the screen edge.
- Before scrolling, the "Collection" line on Water Front runs into the top of the hero photo.

## Design rules to follow

- Show two or three different ideas as live previews first, then build the pick.
- Phone first, at 375 and 360.
- Filled icons. Outline only for the off state.
- Every action is a real button shape. Even numbers for sizes.
- Glass rather than heavy, shiny depth. No filler labels.

## Running it

It is plain HTML, CSS and JavaScript with no build step, but it needs a local server.

On a Mac: `python3 -m http.server 5180`, or the `site-mac` entry in `.claude/launch.json`.
Then open:

- http://localhost:5180/ for the site
- http://localhost:5180/previews/rain-controls/option-a.html (or `option-b`, `option-c`)

`Start Preview.cmd`, `scripts/serve.ps1` and the other two launch entries are for Windows.
