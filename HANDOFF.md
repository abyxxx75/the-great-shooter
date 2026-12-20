# Handoff: The Great Shooter

Last updated 2026-12-20.

- **2D site:** the pages in the root folder. Finished for now: cinema, gallery console, Orange scale, recorded sounds, one calm piece of music per series.
- **Treasure hunt (2D):** `js/fireflies.js`. Fireflies lead to what is hidden, without words; finds light holes in the film edge. The console waits as a closed drawer under the film (`js/gallery-console.js`).
- **3D site:** `alt/index.html`, one journey in WebGL2 without a library: the camera, the lake with all 86 photographs, the cinema. `?at=lake|house|cinema` and `&light=daybreak|noon|waterfront|night` open a place directly. The other pages in `alt/` only lead there from their old addresses. Its cinema plays `alt/sounds/jazz.mp3` (CC0, Alex McCulloch, OpenGameArt).
- **The camera (3D start page):** the door between 2D and 3D. It turns all the way round; the screen on its back leads to the lake, the lens leads to the 2D site, the sun at the top right switches between both (`js/sun-switch.js`).
- **Its mechanics:** the ring round the lens turns with the sun and can be taken anywhere (`alt/js/studio.js`, `stepAngle` in `main.js`). The shutter is drawn by a shader, ten curved blades on pins (`IRIS` in `shaders.js`, timing in `lens.js`). The number of photographs stands on two rolling drums, at the back and in the front window, on narrow pages in the small window (`counter.js`).
- **The room behind it:** darkroom or photo studio; the visitor swaps them with one icon without words (`room-switch.js`) in the round window at the front of the camera (`PORT` in `studio.js`), and the choice is remembered. After a change of a room's shapes or lamps its stored light must be calculated again with `bake.mjs`.
- **The 3D button** steps aside while the film menu is open and at the footer.
- **Branch:** `main` is the live site and holds everything (since 2026-12-20); a push to it goes live by itself on Vercel. `rain-controls` is the working branch; a push to it gives a Preview. `.vercelignore` keeps `previews/` and this note off the site.
- **Sounds:** `assets/sounds/`. Free recordings (CC0, OpenGameArt) and, for Night, our own sand under a CC0 wind.
