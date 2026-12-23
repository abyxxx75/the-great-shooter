# Handoff: The Great Shooter

Last updated 2026-12-23.

- **2D site:** the pages in the root folder. Finished for now: cinema, gallery console, Orange scale, our own sound for every gallery.
- **Treasure hunt (2D):** `js/fireflies.js`. Fireflies lead to what is hidden, without words; finds light holes in the film edge. The console (`js/gallery-console.js`) always stands open under the film; there is no drawer or bar. Everything on it starts at rest: real colours, no weather, no music.
- **3D site:** `alt/index.html`, one journey in WebGL2 without a library: the camera, the lake with all 86 photographs, the cinema. `?at=lake|house|cinema` and `&light=daybreak|noon|waterfront|night` open a place directly. The other pages in `alt/` only lead there from their old addresses. Its cinema plays the same piece of music per gallery as the 2D cinema (`alt/js/song.js`).
- **The camera (3D start page):** the door between 2D and 3D. It turns all the way round; the screen on its back leads to the lake, the lens leads to the 2D site, the sun at the top right switches between both (`js/sun-switch.js`). Switching always opens the other side's start page: this camera, or the 2D home page. There is no switch inside either cinema.
- **Its mechanics:** the ring round the lens turns with the sun and can be taken anywhere (`alt/js/studio.js`, `stepAngle` in `main.js`). The shutter is drawn by a shader, ten curved blades on pins (`IRIS` in `shaders.js`, timing in `lens.js`). The number of photographs stands on two rolling drums, at the back and in the front window, on narrow pages in the small window (`counter.js`).
- **The room behind it:** darkroom or photo studio; the visitor swaps them with one icon without words (`room-switch.js`) in the round window at the front of the camera (`PORT` in `studio.js`), and the choice is remembered. After a change of a room's shapes or lamps its stored light must be calculated again with `bake.mjs`.
- **The 3D button** steps aside while the film menu is open and at the footer.
- **Branch:** `main` is the live site and holds everything (rain-controls was last merged into it on 2026-12-23); a push to it goes live by itself on Vercel. `rain-controls` is the working branch; a push to it gives a Preview. `.vercelignore` keeps `previews/` and this note off the site.
- **Sounds:** `assets/sounds/<gallery>-piece.m4a` (music, both cinemas and the Music knob) and `<gallery>-place.m4a` (gallery pages and the lake), all made by us and wired through `js/pieces.js`. No found music is left. Their source is `../sound-candidates/tools/gallery-sounds.mjs`. Files in `assets/` are cached for a year, so a changed sound needs a new file name.

## Round of 23 December 2026, approved by the owner and live on `main` since that day

Asked for by the owner after using the live site on a phone:
- **Galleries:** the bar under the film is gone, the controls show at once.
- **Cinema starts film and sound at once.** A browser allows sound on a new page only after another touch, so the 2D cinema opens inside the page it was entered from, in a frame (`js/way-in.js`, `host` in `js/visit.js`), and plays through that page's sound engine (`lend`, `hush`, `wake` in `js/sound.js`). The address and Back work as if it were a page. Opened by its own address or after a reload it is a normal page and needs one touch; its button then says "Turn sound on".
- **Mute, as the owner asked for it (23 December, their words):** "in both of the cinemas, for the machine that is playing the cinema, that's the whole the projector here, there should be a button to mute the projector sound next to it. There shouldn't be a central mute button for all of them because that's what you did. I don't want a central mute button. The music should be controlled by that control knob. If you take it to the extreme end, then it goes off. Leave it how it is. But there should be a mute button next to the projector itself that mutes the projector sound." And: "once you remove the mute button in the cinema view, we arrange the button so that everything is aligned so that it doesn't look skewed or unbalanced."
  - Built: `createProjectorButton` in `js/sound.js`, beside the projector in both cinemas, silences that machine alone (its own gain, `PROJECTOR`; kept for the visit as `projector`). Pressing it on also ends a mute of the whole site. The Music knob does not touch the projector, and the projector button does not touch the music. The central mute is gone.
  - In 3D the button follows the projector in the picture (`beside` in `house.js`, `besideProjector` in `theatre.js`, called in `paint`). When the projector is not in view it is hidden, so it can never stand in the top left corner as an older one did.
  - Consoles: tins on the left and one plate (Speed, Real colour, Music) on the right, two equal halves; on phones four tins over three controls on one grid.
- **Both cinemas** keep their own looks and work the same. Their Music knobs share `cinema-music` in sessionStorage.
- **Real colour** takes Orange scale off in the 3D cinema as well. The camera page has its own Orange scale button (`.gate .orange-scale`), the same setting as everywhere.
- **Between 2D and 3D:** the lens of the 3D opening, small and clean (`js/sunlight.js`), the same for both directions. Its scale spins fast (640 ms a turn, left or right by direction) while the other site loads; then it bursts open past you in 480 ms with fine lines around it, and you are in. With reduced motion it only fades. There are no lights in the glass, here or in the 3D opening: the owner said "those little light flares inside, come out now. Let it look clean", and "it loads slowly... It should turn quite fast... it's spinning quite fast with like burst or something" (23 Dec). The owner called the lens "way more better"; the owner approved the clean, fast version ("Okay, this works. So deploy everything"). Measured on the live site in Chrome on a Mac, from press to lens gone: usually 1.4 to 2.0 s, and up to 3.7 to 6.1 s in the first runs right after the deployment; not measured on a real phone or in Safari. **Speed:** the switch fetches the other site before you press (`fetchAhead` in `js/sun-switch.js`), the 2D page opens when its scripts have run and does not wait for photographs, and the 3D page draws the lake for the first time after the lens has opened. The signs of the 3D page also come after the lens, because laying them out made the burst stutter. Keep the `modulepreload` lists in `index.html` and `alt/index.html` complete, because the fetch ahead reads them. Each wait has a time limit. Rejected before: the sun flight, a film strip, a focus pull, camera bellows, a sand clock.
- `css/film-ui.css` opts in to page view transitions and the 3D page does not, so the browser logs a harmless "ViewTransition opt-in disabled" when switching.
- With reduced motion the galleries show no cinema button (as before, `js/games.js`).
- Checked with real clicks in Chrome and measured sound: all four galleries' cinemas on both sides, at 1280 and 375 wide; layouts also at 360, 768 and 812x375. The 2D cinema also in the iPhone 16 simulator. Not on a real phone.

## The critique plan (approved and built 2026-12-22, live since 2026-12-23)

The critique: https://claude.ai/artifact/QcNAYDqQztEezYzWGmoYUJ. Three steps, all on `rain-controls`, committed after his review and merged into `main` on 2026-12-23 at his request:

1. **Faster loading: built 2026-12-22.** See below.
2. **Smooth on slow internet and weak devices: built 2026-12-22.** See "How the site adapts".
3. **Sleeker design: built 2026-12-22.** See "What the design step changed".

### What the design step changed
- Lake: on wide screens the photographs stand further left (`main.js`), so the cinema is in clear view. The names on the sun path are plain text on a soft shade, no pills.
- 3D cinema: channelled seats with a rolled top, and round-windowed reels on a copper projector (`house.js`, `tube()` in `shapes.js`). The projector has its own mute button again since 23 December, see above.
- Home: the walk is 684svh long, and the first words come at `EARLY = 0.36` (`home-walk.js`).
- Control names are 12px in sentence case. The film edge says "Menu". The logo and the cinema's close button have a 44px press area on touch screens. The film arrows already had one; the critique was wrong there.
- **Animation timings:** 160, 280 and 480 ms from the design system, plus `--duration-long` 640 ms (a large thing that travels) and `--duration-scene` 960 ms (a scene that changes). They are set in `css/style.css` and again in `alt/journey.css`, because the 3D page does not load `style.css`. Scripts carry the same numbers. Two pairs must match: `CLOSES` in `js/cinema.js` with the curtain in `css/cinema.css`, and the wait in `js/games.js` with `unlock` in `css/gallery-effects.css`. Loops (reels, light sweep) and the opening flash keep their own times.

### Still open
- Not tried on a real phone. The live website was checked on 2026-12-23 in Chrome on the Mac at desktop and phone size: every page opens and no file is missing. The live 3D cinema settled at about 50 to 60 pictures a second or at an even 30. In one of seven visits it stayed at full sharpness with about 28 instead of stepping down, right after the camera page; that did not come back in four more tries. If it is seen again, look at `slowDisplay` in `pace.js`. Weak devices were only imitated on the Mac. The 3D cinema held about 26 frames per second there before the round of 23 December (see "How the site adapts"), the rest about 30. The frame rate was not measured again after it, only the work per picture.
- The last unused files (`assets/video/hero-poster.jpg`, `assets/logo/symbols.html`, `previews/rain-controls/`) were deleted on 2026-12-23. `scripts/` and `Start Preview.cmd` stay: they start the site on a computer.
- `?bench` and `journey.cost/bench/room/inHall` are measuring aids and can stay or go.

### How the 3D site loads now
- The page preloads its modules, the shaders compile side by side (`gl.js`), and the camera shows before the lake is prepared. The thin ring in the opening shutter follows `--loaded`.
- At the lake each photograph comes small first (`assets/thumbs/`), then sharp (`fetchSharp` in `main.js`), nearest first.
- `alt/js/later.js` holds what can wait: posters, dial pictures and the moon start only after `nowCalm()`. If they stay empty, check that `nowCalm()` is reached.
- Function names in `main.js` must be unique: a second one with the same name silently replaces the first.

### How the site adapts
Two separate questions, never mixed: how fast is the line, and how strong is the device.
- **The line, `js/line.js`:** `slowLine()` is true below 2.4 megabits a second, measured from the page's own files (kept for the visit in sessionStorage), or when the browser asks to save data. Then: the lighter copy of every wide photograph, one sharp photograph at a time and only the nearest three stops at the lake, lighter copies in the viewer and further down the 2D pages.
- **The device, `alt/js/pace.js`:** measures what each picture costs the graphics chip. A weak device steps down a ladder: fewer pixels, then lighter effects, then a steady 30 frames per second. Motion runs on the clock, so its speed never changes. The lake and the cinema have their own ladders. A display that only does 30 (a phone saving power) is recognised and keeps full sharpness. `journey.pace` in the console shows the level.
- **The 3D cinema** has its own lighter light program (`HALL_SOLID` in `shaders.js`), for less work; a comparison with the full program showed no difference beyond what two runs of the same code show.
- The 2D pages held 60 frames per second even with four times the drawing, so they need no ladder.
- **Less work in the 3D cinema (2026-12-23), same look.** What stands behind the console is not drawn (the scissor in the hall part of `paint`, `floorLine` in `house.js`), with 48 px to spare for the glow. The film is worked out only as large as its screen is in the picture (`wanted` in `main.js`, at most `FILM` = 720 in `theatre.js`), and its shake, scratches and dust are worked out once per picture (`VERTEX` in `js/cinema-screen.js`, shared with the 2D cinema). `madeFor` keeps grain and scratches the same size when the film is smaller. Work per picture at 1440x900, before and now: 37 and 32 ms at full sharpness, 28 and 21 at step 0.36, 24 and 17 at step 0.2.

Measured on this Mac, desktop 1440x900 at double sharpness, before and now: cinema 43 and 60 frames per second, lake 53 and 60. With three times the drawing (an imitated weak device): cinema 19 and 25, phone-size cinema an uneven 43 and a steady 30. The slow-line lake loads 2.4 MB before and 1.5 MB now in its first 20 seconds.

### Lighter pictures
- `alt/photos/<name>.webp` (3D) and `assets/photos/middle/<name>.webp` (2D pages, viewer) are 1200 px wide for portraits, 1600 for landscapes, WebP quality 0.84, Display P3 kept. The original JPEGs in `assets/photos/` are untouched. A new photograph needs both copies.
- The old JPEG copies in `alt/photos/` and `alt/moon.png` (9.4 MB, used by no page) were deleted on 2026-12-23. They are still in git's history.
- `vercel.json` lets browsers keep `assets/`, `alt/photos/` and `alt/sounds/` for a year, so a changed file there needs a new name. `alt/rooms/` and `alt/dial/` are left out because their files are remade under the same names.

### Measured on a slow line (1.6 Mbps), 1440x900, middle of three runs
| | Before | Now |
|---|---|---|
| Camera ready | 5.8 s | 4.9 s |
| Lake ready | 4.6 s | 3.7 s |
| First three photographs up | 13.5 s | 8.1 s |

Not tested on a real phone or on the live site.

## Review of 23 December 2026

He reviewed the build: "Everything is okay", and asked for a commit. Two last changes, made before it:
- **Loading animation.** He loves it, but it still had traces of the egg. In the lens, the one solid glow became a row of seven far lights, and on 23 Dec those went too at the owner's wish: the glass is dark and clean. In the 2D to 3D switch, the sun has no white disc any more: a small bright point with fine star rays (`WHITE` and `paintStar` in `js/sunlight.js`). Rule: light is points, rings and rays, never one solid ball.
- **Button words.** The second state of the full resolution button now says "View in optimized resolution".
- Filmed on the Mac: opening on desktop, phone size and reduced motion; the switch from the 2D home page on desktop.
- **Local preview:** start it with `python3 .preview/serve.py 5180` (not in git), not with `python3 -m http.server`. The plain server let the browser keep old scripts for hours, so he still saw the old button words after a refresh. The new one always serves the newest files.
- He then asked to finish everything, clear redundant files and push. "Push to GitHub" was read as `rain-controls` only; the same day he approved deleting the last leftovers and merging into `main`.

## Review rounds of 22 December 2026 (reviewed and accepted 23 December)

First round, done: the 2D to 3D sunrise without the egg, new table wood, a sharp camera, "View in full resolution" in the 2D footers (`js/full-resolution.js`), the projector's mute button removed.

Second round:
- **Sounds.** He loves the new family. Water Front has a little fewer paddle strokes (7 instead of 9 in the music, 10 instead of 13 outdoors; he said "a little and not too much"). Daybreak is new and he has not heard it yet. All four are in both cinemas, the gallery pages and the lake. The old recordings, `js/cinema-music.js` and `alt/sounds/jazz.mp3` are deleted (still in git).
- **Cinema windows.** He turned down all three ideas (film strip, windows onto other lakes, turning name boards): too much. Now one simple design: a tall framed window on each side of the door with one whole photograph, and the gallery's name with an arrow below (`fronts.js`: `photoSheet`, `nameStrip`; `paneCards` in `main.js`; `POSTERS` holds the four photographs). A press goes to that gallery. The small noon awnings over the windows were taken away and the rope posts moved in, so nothing covers a photograph.
- **Opening.** Option A, livelier: a lens focus ring turns and pulls the camera into focus (`alt/js/opening.js`, `.lens` in `alt/index.html`, `alt/journey.css`). No shutter blades, he dislikes those. With reduced motion it only fades.
- `alt/js/ideas.js` and the `?windows=` and `?opening=` links are gone.
- Checked in the browser on the Mac: windows in all four lights and at 390, 375 and 360 wide, pressing a window, opening on desktop, phone and reduced motion, sound on and off on the gallery pages and at the lake. Not checked: a real phone, the live website, the photographs in the windows' reflection in the water.
- Not answered: access to the `sound-candidates` folder.
