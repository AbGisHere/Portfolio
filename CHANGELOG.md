# Changelog

What each release changed, and what it measured, newest first. Versions
follow the lines in `ROADMAP.md` ("Version lines"); how the code works now is
in `CLAUDE.md` and `docs/parts/`. Measurements are production builds on an Apple M4, headless
Chromium unless noted. "GPU ms" is `?bench` (median of interleaved runs,
budget 8.33 ms at 120 Hz); "idle" is main-thread ms per second at rest.

## 0.6.86 — 2026-12-31

The way from the Duo to the house, an empty screen the owner met on their phone, and
a lighter scene on phones and tablets.

- **The Duo's screen no longer stands empty.** At a tap on the status ring, the ring
  and the dock left at once, while Control Centre's code was still on its way: on the
  owner's Redmi, for a couple of seconds. The panels' code now loads with the
  windows', not in idle time, and nothing steps aside until the panel is there: the
  ring dims meanwhile. The same for Notification Centre and Spotlight's results.
- **The house can be reached by a swipe on the Duo itself.** A swipe on its bare
  wallpaper or its dock now moves the page; before, only the narrow strips
  beside the device did. Swipes inside an app stay in the app.
- **It says so.** "Swipe up to the house" shows under the Duo until the
  house has been seen (it's a button too). When a swipe is held because the house isn't
  ready, it says "Getting the house ready…".
- **The day/night switch may draw at a lower resolution** on a GPU that falls behind,
  as the glides do since `0.6.43`; back to full as it ends. The desk's frame is no
  longer freed and built again on every frame of a flight at a lower resolution.
- **Less memory held on phones and tablets.** The house's targets, the glow's and the
  mountains' are freed after 3.5–4 s at rest on the desk or the device, and the house's
  full-size ones wait for the climb. The house's data is unpacked a part at a time, and
  the lightmap after it.
- **At rest,** the pool by day copies only the part of the frame that changed, and a
  touch device whose frames take over 48 ms draws the pool and the meadow at 15 Hz.
- **The apps:** the Browser's posters come at 400 px on touch screens, a project's page
  is put in two frames after the tap, and About picks its layout before its
  first paint.

Checked: the full `qa` on the charger: parity 47/47, perf 6/6 (lowest 118.6 fps scrolling), switch
12/12 (worst step ×2.9, limit ×3), intro 4/4, startup (148.4 KB gz first load),
screen 7/7. `regress` 38/39: the laptop up close by day, where the Welcome note was
closing and stands open in the baseline; the picture differs only there and in the menu bar's
clock and battery. Unit 136/136, adaptive 14/14, hygiene. By emulated touch in Chromium, the
trip from the Duo to the house and back looked the same as on `0.6.85`, with frames no longer than there.
Pushed with that failure on the owner's word. Not checked at the time of the push: real phones
(the same devices are measured before and after it), Safari, a phone on its side for the new hint.

## 0.6.85 — 2026-12-30

Notification Centre, and two things the owner saw on their phone.

- **Notification Centre opens with its cards.** React held the panel's first
  draw back for about 0.3 s even with its code in, so it opened empty and the
  cards came in after. It's now drawn at once, as the apps are, and painted once
  unseen beforehand. The cards slide in one after another, and the wallpaper no
  longer flashes through an open window. Spotlight's results are drawn the same
  way (not timed).
- **No flicker as Control Centre opens over an app** on the laptop (the owner's
  recording, Safari). Its glass showed the bright wallpaper for its first frames,
  then the app behind stayed sharp until the fade ended and its blur snapped on:
  a backdrop filter can't see past a box that is itself fading. Each card
  now fades by itself, in both centres, and Control Centre fades out, where it was
  gone in one frame. Notification Centre keeps its blur as it closes.
- **Clearing is seen.** Clear all sweeps the cards off the side one by one, and
  by touch the centre then shuts. A card can be swiped away with a finger, and those
  under it close up. What's cleared stays cleared until the page is loaded
  again (the puzzle's clues come back). On touch screens the button says "Clear all".
- **The cards on the Duo are darker over a window** (lighter by day), to read
  over a white picture.
- **Windows keep their bodies after a trip to the house.** With apps open, the
  glass was measured on the first frame of the way back, when the device is far
  off, and that could fail for every window: they stood clear, the wallpaper
  showing through. The boxes are read again once the camera rests.
- **No black under the keyboard.** The scene slides up for a phone's keyboard,
  and the page's black showed under it as the two moved apart. A soft
  copy of the desk's last strip now lies there (`sceneFoot.js`).

Measured on a real Moto G71, three fresh visits each, from the tap to the cards:
335–345 ms on `0.6.84`, 37–66 ms now. The longest frame is no shorter (109–120 ms, now
129–136): the browser repainting the OS. In Chromium, 7 of 9 trips to the house
and back lost the windows' bodies before, 0 of 9 after; they also held on a
Moto G71 and an iPhone 15. The strip was seen on the G71; the
keyboard couldn't be opened by script on the iPhone.

Checked: the full `qa`: parity 47/47, perf 6/6 (lowest 119.6 fps; run again on the
charger, after 113.3 in Low Power Mode), switch 12/12, intro 4/4, startup,
screen 7/7. `regress` 37/39, accepted by the owner: the Welcome note was caught
at another moment than in the baseline, and outside its corner the pictures match. The
two centres' fades came after that run, and were checked with unit 136/136, hygiene
and screen 7/7, and filmed in Chromium.

## 0.6.84 — 2026-12-30

Smoother in the hand on phones, and one search field for the whole OS. Most of it
from the owner's recordings on a Redmi and a Galaxy S25.

- **A phone's keyboard moves the view once.** Chrome slid the page while the site
  lifted the scene, so the device left the top of the screen, with a black band
  as the keyboard closed. On Chrome for Android the site now takes the whole move
  (the VirtualKeyboard API): one slide up and one back. From the second time on
  it starts with the tap, guessing the last height. iPhones move the page
  themselves, as before.
- **Control Centre folds away whole.** Closed with its Wi-Fi or Bluetooth page
  open on the Duo, the page stood still and was cut off at the end; it now folds into
  the status ring too. Going back from that page no longer makes the button jump
  as it lands.
- **One black bar on the glides, not two.** The 3D scene sized its bars by the
  full height, browser bar included, and the page by what shows, so on phones a
  strip of the scene's black lay under the page's bar with the speed lines over it.
  A phone's scrollbar, a pale line down the bars, is hidden.
- **A tap that closes a panel only closes it.** On touch screens it also opened
  whatever was underneath. Control Centre, Notification Centre, the menus,
  Spotlight and the island's card.
- **One search field** (`SearchField.jsx`) in Finder, Notes and Settings, with a
  clear button; the Browser's address field matches it. The controls in an app's
  bar share one height and one frosting (`GlassButton`'s `even`): with a pane
  each, every one showed a different bit of wallpaper. Finder's view switch is
  Settings' sliding pick (`Choice.jsx`), and its header on the Duo is no longer cut off.
- **Mail's To** is a contact, with the AbG seal.
- **The welcome note leaves at once** when a panel opens on the laptop; it
  showed through the glass.
- **Checks:** `device-profile` can no longer hang on a call, and saves its
  pictures beside its results.

Measured in Chromium with a phone's browser bar imitated: black under the page's
bar 3 px on `0.6.83`, 0 now. On an Android emulator (Chrome 134, the stills),
eight fields in six apps each gave one move up and one down.

Not tried on a real phone yet: the keyboard, the folding and the bars. Mail's
message field didn't open the keyboard on one try of two on the emulator.

Checked: unit 136/136 (a new one for the film bars), adaptive 14/14, hygiene all
passed, screen 7/7. Pushed without `qa`.

## 0.6.83 — 2026-12-30

The slowest phones and tablets smoother in the apps.

- **A device that struggles holds the view behind the OS for longer.** While
  the OS is used, a slow phone keeps the finished picture of the desk and
  redraws only the device's screen. It now does so for 2.5 s after a touch where
  frames are badly late (4 of 40 over 80 ms), and 250 ms, as before, where
  they're only a little late. The iPad 9th was never told apart properly: always
  slow, it took 110 ms a frame for its own normal pace.
- **The dock clears an iPhone's home bar** when it's held sideways. The bar
  covered the bottom of its icons.
- **The background's kept picture is let go** when the frame it's in is deleted
  or drawn over, so an old one can't show.
- **The OS starts downloading a little earlier.** No gain measured.
- **Checks:** `device-apps`' swipes landed 47–70 px too high on iOS 18 and
  earlier, so nothing scrolled there and the iPhone 13 skipped some steps.

Measured on real devices held sideways, visits from the top of the page, median
fps while opening and using the apps:

| | 0.6.82 | 0.6.83 |
|---|---|---|
| iPad 9th | 8–18 (4 visits) | 44–49 (5) |
| iPhone 13 | 40 (1) | 40–43 (3) |
| iPhone 15 | 47 (1) | 56–57 (3) |
| Pixel 7 | 85 (1) | 83–84 (2) |

What `0.6.82` gained, not known when it shipped, over `0.6.80` (`device-apps`
sideways; typical fps, longest freeze): iPhone 13 24 → 50.5, 1,039 → 179 ms, and
it no longer died at the Browser's first project; Galaxy M32 53.5 → 55, 712 →
414 ms; Tab A9+ 35 → 37, 847 → 535 ms; iPad 9th 19 → 23.5, 489 → 399 ms.

Not fixed: the iPhone 13 lost its 3D scene while the apps were used in 1 of 4
visits, and in 1 of 3 on `0.6.82`; the stills covered and the apps went on. A
page stopped answering once on the iPad 9th, as it had on `0.6.82`.

Checked: unit 135/135, adaptive 14/14, hygiene 33/33, screen 7/7, startup. The
dock looked at on a real iPhone 13. Pushed without `qa`.

## 0.6.82 — 2026-12-30

A lighter laptop on phones and tablets held sideways.

- **Laid out at the size it's shown.** A phone on its side painted the laptop's
  OS at its full 1512 px and showed it at a third of that or so. On phones and
  tablets it's now laid out at the size it's shown, as the Duo's has been
  (not under 0.6 on Apple's, whose system face changes when set small).
  Desktops keep the full size, with or without a touchscreen.
- **No background blur there.** The Duo's OS has none either. Menus and panels
  over a window are more solid instead (88%).
- **The first openings are rehearsed** on the laptop too, as on the Duo:
  Control Centre and a window are painted once, unseen, before the first tap.
- **Turning the phone keeps the windows right.** A window has a place on the Duo
  and one on the laptop. Before, one opened upright came out tiny on the laptop
  once it left full screen.
- **Browser:** the first four posters load first, and start as the pointer or
  finger reaches the Browser in the dock.
- **Checks:** `device-apps` says so when a page stops answering, rather than
  failing itself.

Checked: unit 135/135 (one new, for turning the phone), adaptive 14/14. In
Chromium as a phone: turned sideways and back, menus and Control Centre over
windows by day and night; and as a laptop with a touchscreen, still at full size. Pushed
without `qa`, and before its run on the slowest real devices held sideways was
done, so what it gains isn't measured yet.

## 0.6.81 — 2026-12-30

The real scene for browsers that can't run it, and a lost scene coming back.

- **Stills instead of the 2D scene.** Without WebGL2 (iOS before 15, Lockdown
  Mode), or when the 3D scene fails, the site shows pictures of the 3D scene
  itself: the peaks, the desk, the device and the pool, by day and night, in
  six frame shapes, crossfading as you scroll. A visitor fetches four of the
  48, 0.8–2 MB, the first one alone to begin with. The sun is still the switch.
- **The OS works on them:** the same one, laid on the pictured laptop or Duo.
  Its glass, which WebGL draws, is frosted by CSS there.
- **A lost scene comes back.** Chrome on budget Adreno phones refuses a new
  WebGL context until the page loads again, so the site stayed in 2D. Now the
  stills cover, WebGL is tried three times, and then the page reloads itself
  once, to the same place. Never while a window is open or a field is in use.
- **Glass under enlarged text in older browsers** (Chrome before 128): Mail's
  Send had its gold drawn up in the message. Found on a Galaxy S22 Ultra. Since
  `0.6.80` starts phones at a larger size, it showed there by default.
- **iOS 14 opens the site again.** Every page was "Lost the trail" on it, in
  `0.6.80` and live too. React reads a page's data through `TextDecoder` with
  `ignoreBOM`, and Safari before 14.1 answers that with a stray mark in the
  text. Those browsers now get a decoder of the site's own
  (`components/utf8.js`).
- **Safari before 15.4** had no scroll at all, so the page opened on the pool,
  and the crash page's words sat under the address bar: a CSS line with
  `var()` or `env()` in it can't fall back to the line before. Both now ask
  with `@supports`. The sun's button, which had no size there, has one.
- **Safari before 16.2** has no `color-mix()`, so most of the OS's fills were
  missing. They're worked out in JavaScript there (`oldColours.js`), from the
  same rules: about 155,000 values over seven apps, day and night, came out as
  Chrome's own do.
- **The laptop's screen on a Galaxy S23 or S25 held sideways** was black, with
  only the dock's icons and the windows on it. Those phones' shader compilers
  (Adreno 740, 830) lost the screen's colour when it was written to the
  variable the rest of the laptop uses; it has its own now (`laptopShader.js`).
- **The dock on a phone held sideways.** It sat under the browser's own bar,
  out of sight. The dock and the windows now end above the bar, and drop back
  when it goes away.
- **Text on an iPhone held sideways** keeps its sizes: Safari enlarged some
  lines of a note and not others.
- **Terminal:** a return pressed right behind the last letter runs the whole line.
- **Checks:** `screen` covers the stills and a lost context; `npm run stills`
  retakes the pictures; `npm run device-apps` opens and uses every app on 39
  real phones and tablets.

On real devices: `0.6.80` was run on 39 phones and tablets held upright and 17
on their side. Every app opened on 37 of the 39 (the two on iOS 14 got the crash
page) and on 16 of the 17 (an iPhone 13's page stopped answering at the
Browser's first project), with no lost context on those. What's fixed is above. `0.6.81` was then run on an iPhone 12 and an iPad Pro (iOS 14: the
stills, the switch, the apps, the 404), an iPhone SE (iOS 15), an iPhone 16e
(iOS 18), a Galaxy S22 Ultra and a Moto G71; and sideways on a Pixel 7, an
iPhone 15, an iPhone SE, and a Galaxy S25 and S23, whose screens are right
again. The crash reload was tried only in emulation.

Not fixed: an iPhone SE on iOS 15 sometimes runs out of memory in the first
glide and Safari reloads the page. On the live site (before this release) 2 of
17 fresh visits, both the first of a session, and 0 of 15 with `?house=0`, so
the house's preparation is the suspect.

Full `qa`: perf 119.6 fps at its lowest (floor 118), switch ×2.9 (limit ×3),
parity 47/47, first load 148.1 KB, and intro, startup, screen (7/7), hygiene
and both suites passed. `regress` 35/39: the same four views at rest on the
device as in `0.6.80`, by the same amounts. The owner accepted them, both being
meant (the welcome, the larger dock), and the baseline is retaken with this release.

## 0.6.80 — 2026-12-29

The projects up front, and six fixes from a design critique.

- **Browser:** its start page is the projects as posters, each a picture of its
  site with a line about it. With a mouse or the Tab key the one pointed at
  widens, its words moving from underneath to beside it, and its row makes
  room; from one to the next the row never shuts. The card grows with its words
  at large text sizes. On the Duo they're a plain grid. The pictures are 9
  files, about 265 KB, fetched when the Browser opens
  (`scripts/browser-previews.mjs`).
- **A welcome** slides in once per load and opens About. It leaves by itself
  after 9 s, and stays away in Focus or over an open window.
- **Text starts at the size that suits the screen:** 115% on a 1440×900
  laptop, 150% on a phone. A size picked in Settings is kept.
- **Faint text is darker:** every app passes 4.5:1 by day and night.
- **The Duo's dock** has larger icons and tap areas (29×28 → 43×37 px on a
  390 px phone).
- **Page Down, the arrows and the other scroll keys** work after a click on the
  sun or the lamp; in the OS they scroll the app.
- **`/mac`** (dev only) no longer flashes black in Safari while glass moves.

Measured: moving along a row in Chrome at 1440×900@2, 8.3 ms median and 16.6 ms
at the 95th percentile. Black frames on `/mac` in WebKit as the welcome slides
in: 8 → 0. Not settled: in the owner's Safari the posters doubled for a moment
as they slid. They were rebuilt so nothing changes size, but WebKit recordings
of the tilted laptop still caught leftovers now and then (none on the flat
`/mac`), so it needs a look in real Safari. Not tried on a real phone.
Full `qa`: perf 119.3 fps at its lowest (floor 118), switch ×2.9 (limit ×3),
parity 47/47, and intro, startup, screen, hygiene and both suites passed.
`regress` 35/39: the four views at rest on the device differ from the
22 December baseline where the welcome and the Duo's larger dock are, and in
fewer than 100 pixels anywhere else.

## 0.6.79 — 2026-12-29

Text size, in every app.

- **Settings' pickers** (Text size, Clock, Magnification) are one piece of the
  window's gold glass in a groove, the same gap all round, that slides to the
  one picked (0.38 s; with Reduce Motion it jumps).
- **A label is never crushed by its control.** At 115% the Text size row's
  words ran one to a line; now the control goes under them when both don't fit.
- **The space under the title bar stays the title bar's height** at any text
  size: it was inside the part that zooms, so it grew at 150% and shrank at 85%.
- **Browser:** the GitHub page's cards no longer run off the Duo's window at
  150%, and its button goes under the words; a long address ends in "…".
- **Mail:** the address goes under the name when it doesn't fit beside it.
- **About and Finder** at 200% on the Duo: the mark sits above the name instead
  of over it, and the folder's name keeps its room.

Checked: every app at 85, 100, 115, 150 and 200% on both layouts, and Settings,
About and Mail in WebKit; unit 130/130, adaptive 14/14, hygiene passed, screen 4/4.
On real phones (BrowserStack, on `0.6.78`): the keyboard leaves Mail's field in
view on a Moto G71, a Galaxy S25, an iPhone 15 and an iPad held upright, and
emoji, Hindi and Arabic arrive whole. This release itself wasn't tried on a real phone. Pushed without
`qa` (the owner's call).

## 0.6.78 — 2026-12-29

Lighter downloads. Nothing drawn changes.

- **The desk's shaders are out of the opening's download**: the constants the
  renderer needs moved to `deskConstants.js`. Its chunks go from 126.5 to
  108.8 KB gz.
- **Each OS app is its own chunk** (`components/mac/appLoaders.js`), fetched one
  by one in idle time once the OS is up, or at once when its dock icon is
  pressed. The window's own chunk goes from 32.1 to 3.7 KB gz. A command from
  Spotlight waits for the app to load, however slow the link.
- **Windows open sooner.** A part that has loaded is drawn directly: through
  `dynamic()` React held it back about 300 ms. The first window, with the CPU
  slowed ×4: 346 → 66 ms on the laptop, 379 → 120 ms on the Duo.
- **The house and the lightmap ship as Brotli** (1,396 → 1,186 KB, 279 →
  236 KB), unpacked by the browser itself; the gzipped files stay as the
  fallback. Older Safari, without `DecompressionStream`, can now use them too.
- The connections to the projects' sites wait until the OS is in view.
- Fixed: the lightmap's address carried an old bake's hash; a test keeps the
  two in step.
- **Safari 13 stays the floor**: 15.4 would save 0.8 KB gz on first load.

Checked: unit 130/130, adaptive 14/14, hygiene 33/33, startup (147.2 KB gz on
first load), screen 4/4; each app's first opening timed on both layouts, none
with an empty frame; both Brotli files on a Vercel preview, in Safari: sent as
`br`, unpacked to their full size. Not tried on a real phone. Pushed without
`qa` (the owner's call).

## 0.6.77 — 2026-12-29

Typing in the OS, on phones, iPads and laptops.

- **A phone's keyboard no longer covers the field** (`components/mac/keyboard.js`).
  The scene slides up until the device clears it; what it still covers (an
  iPad's laptop, a small phone) comes off the windows' area; a long note keeps
  the line being written in view. Safari on iPhone is told not to zoom into
  small fields.
- **The Terminal** has a row of keys for touch (tab, ↑, ↓, ^C, `/`, `-`, `~`,
  `.`), takes the focus when opened with a mouse, clears its line with Ctrl+U,
  copies a selection with Ctrl+C, and ↓ brings back an unfinished line.
- **Mail:** Return goes to the next field, and ⌘ or Ctrl+Return sends.
- **Awkward text** (`components/mac/typed.js`): emoji, flags and accents are
  never cut in half; `cat __proto__` no longer crashes the Terminal; curly
  quotes, long dashes, full-width letters and other scripts' digits read as
  plain ones in commands, sums and the PIN; hidden control characters are
  stripped from mail.
- **Notes** open in two tabs no longer overwrite each other, and say when the
  browser can't keep them or they've reached their full length.
- **The Browser's address** keeps a link's capitals. Four CTF keys pasted
  together fill the four fields.
- **Traffic lights and menus for a finger:** the lights grow on the first tap
  and act on the second (always on the Duo; by touch on the laptop), and a
  menu opened by touch has bigger rows. Zoom works in split view, and a
  restored window no longer hangs off the Duo's left edge.

Checked: unit 130/130, adaptive 14/14, hygiene 33/33, screen 4/4; Chrome's
own keyboard in an Android emulator (which can't draw the scene properly); a
simulated keyboard at iPad and small-phone sizes in Chromium, and at iPad size
in Playwright's WebKit. Not tried on a real phone or iPad. Pushed without `qa`
(the owner's call).

## 0.6.76 — 2026-12-29

Notes is built, so Photos is the last placeholder in the dock.

- **The dev log** (`app/devlog.js`), in the owner's voice, opens with "How the
  versions work". Spotlight finds its notes and answers for them, and the
  welcome notification points there.
- **The visitor's own notes** sit beside it: up to 30, kept in their browser
  alone (`abg-notes`) and sent nowhere. Settings › Privacy lists and removes
  them. A deleted note can be put back. In a narrow window (the Duo) the list
  comes first, then the note.
- **Three easter eggs:** a note of exactly 42 words, one that says to hire
  Abhinav, and deleting the dev log, which returns once Notes is reopened. The
  CTF's list holds 37.
- **The résumé's two PDFs** carry abgupta.me in their contact line.

Checked: Notes in both layouts in Chromium and Playwright's WebKit; screen
4/4, unit 122/122, hygiene, and a first load no bigger than `0.6.75`'s. Not
tried on a real phone. Pushed without `qa` (the owner's call).

## 0.6.75 — 2026-12-26

- **Sound to 11 reads 110%.** Pushed against its end twice, the slider read a
  gold "11" beside a plain 100%. The label is gone: the number itself is 110%
  in gold, a light running across it, and so is the Dynamic Island's. Its line
  in the CTF's egg list says so.

Checked: full `qa` passed. Parity 47/47 (42 known gaps), regress 39/39 (worst
mean 0.26), perf 6/6 (lowest 118.4 fps) with no tile dropped, switch 12/12
(worst step ×2.9, limit ×3), intro 4/4, startup (147.2 KB gz on first load),
screen 4/4; unit 118/118 and hygiene. Not tried on a real phone.

## 0.6.74 — 2026-12-26

The Duo's strips scroll sideways, and the freezes between taps are shorter.

- **About's sections and the Browser's bookmarks scroll sideways** by finger,
  trackpad or mouse wheel. The page's scroll layer cancelled every sideways
  swipe on the OS (`findScrollableX`, `SmoothScroll.jsx`), and
  `overscroll-behavior` on every element had newer Chrome stop a swipe that
  began on a name cut off with "…"; it's on the scrolling boxes alone now.
- **The one-off freezes** `0.6.73` left were the house's programs being built
  between two taps. That waits for 2.5 s without a touch on the OS now (0.5 s
  once it has been in use for 15 s, 25 s at most), and builds one program at
  a time while a phone's OS is up (`?osquiet=`, `?osslots=2`).
- **The notifications' glass** showed the lines behind it in coloured
  stair-steps. Panes with a little frost read three samples a colour from a
  finer level.
- **The CTF's egg list** is written for the visitor: 34 eggs, each with a
  title, where it is and what it does, taken from `EasterEggs.md`
  (`scripts/lib/ctf-eggs.mjs`). Spotlight's were missing. A list already
  unlocked is replaced by itself.

Measured, longest frame of each opening, taps 1.2 s apart: Galaxy M32 215, 166
and 398 ms before in the first three; 232, 232 and 133 after, then 133 or
less. Moto G71 134 at most. The price: with the OS in use the house is ready
later (M32 48 → 65 s).

`0.6.73`'s slower scrolling on the M32 was noise in a test that scrolled from
code. By finger: M32 60 fps, iPhone 13 58, Moto G71 36 (one short test).

Checked: both strips by finger on a real iPhone 13, Moto G71 and Galaxy M32,
where the device redrawn alone matches the whole frame with Notification
Centre open; unit 118/118, screen 4/4, hygiene. Pushed without `qa` (the
owner's call).

## 0.6.73 — 2026-12-26

The Duo's OS is smoother on phones. What held it back was mostly the browser
painting the OS, not the 3D scene.

- **Laid out at the size it's shown.** The OS was 626 px wide and shown about
  260 wide on a 390-wide phone, and a browser paints a 3D layer at its
  laid-out size: up to six times the pixels. Its sizes all scale now
  (`--px`, `--mm`); on Apple's browsers not under 0.6, with the system
  face's wider small sizes taken back out. Real touch screens only;
  `?duolay=1` is as before.
- **The glass is measured without lifting the device's transform**, which had
  Safari repaint the whole OS every frame the glass moved.
- **The view behind holds while the OS moves**, on a phone whose own frames
  show it falling behind: the wind and the sky wait, then go on from there.
  Loading in the background waits for the OS's touches too (10 s at most).
  `?oshold=0` turns both off.
- **Control Centre and a window are painted once, unseen,** before the first
  tap, on touch screens (`rehearsal.js`).
- **Finder's and Settings' search fields** drop iPhone Safari's own magnifier,
  which stood beside ours and clipped "Search" in Finder.

Measured on real phones by night, fps over repeated openings and closings and
a scroll in About (the last runs; the iPhone 13 against the live `0.6.72`, the
others against the old layout with the new measuring):

| Phone | Control Centre | An app | Scrolling |
|---|---|---|---|
| iPhone 13 | 8–12 → 47 | 17–20 → 50 | 35 → 58 |
| Moto G71 | 36 → 44–46 | 30 → 38–43 | 46 → 55–60 |
| Galaxy M32 | 46 → 48–49 | 30 → 35–44 | 51 → 43–46 |

The longest frame of a first opening: Control Centre 334 → 84 ms on the Moto
and 663 → 198 on the M32; an app 351 → 84 and 480 → 182.

Not fixed: scrolling on the M32 is slower than before, and one long frame
still comes now and then (563 ms on the M32, 301 on the Moto).

Checked: only the device redrawn matches the whole frame on every pixel, at
rest and with four things open, on the iPhone 13 and Moto G71 (day) and the
Galaxy S26, Pixel 7 and iPhone 15 (night); the laptop's layout and styles are
the live site's in every app compared; unit 117/117, screen 4/4, hygiene.
Pushed without `qa` (the owner's call).

## 0.6.72 — 2026-12-26

The Duo's OS costs less to use, and the performance check finishes again.

- **Only the Duo is redrawn** while its OS is in use, over the last whole
  frame, as the laptop's screen has been since `0.6.70` (`drawScreenOnly`,
  `?screenonly=0` off). The whole Duo, its border too, so steam or a firefly
  near its edge also brings the whole frame back.
- **Measured** (M4, 393×852@3, night, Control Centre opening and closing): 216
  → 182 GPU ms a second, about 16% less. On seven real phones the frame rate
  didn't change (Moto G71 about 35 fps, Galaxy S25 and S26 30, Pixel 7 87, Pixel
  10 59, iPhone 15 about 50, and the iPhone 13 only 10–12, with it or
  without): what's saved is the GPU's work.
- **Checked on those phones:** the Duo drawn alone matches the whole frame on
  every pixel at rest; with Control Centre open too, but for 8 pixels off by
  1–2 of 255 in one of two tries on the S26 and the iPhone 15. No black blobs
  or missing tiles in the screenshots (night only).
- **`perf`'s dropout pass** kept every full-size frame in memory (about 7,000
  a case) and ran out. They go to a temporary folder now, read back in
  chunks, and the frame rates are saved before the pass starts.
- **That pass had been checking a third of the page:** since the glide
  (`0.6.19`) its steady wheel counted as one gesture. It now sends one per
  viewpoint, and says so if it doesn't reach the end. The dropped tiles it
  had been reporting were the glide's film bars, hidden for it now.

Full `qa` passed: parity 47/47, regress 39/39 (worst mean 0.25), perf 6/6 (min
119.5 fps, dropout 6/6 clean), switch 12/12 (worst step ×2.9, limit ×3),
intro 4/4, startup (first load 147.1 KB gz), screen 4/4; unit 115/115,
adaptive 14/14, hygiene 33/33. Not checked in Safari on the Mac.

## 0.6.71 — 2026-12-25

Spotlight, after macOS 27's on the MacBook Pro with a Dynamic Island.

- **The island is the search field.** Pulled down with a mouse or a finger,
  clicked, or on ⌘K / Ctrl K (the Terminal keeps ⌘K to clear; ⌘Space is the
  visitor's own), it grows into a black bar with its results in a sheet of
  dark glass under it, by day too. Every Help menu has "Search or Ask…". On
  touch screens a wider strip round the laptop's island takes the pull; on
  the Duo it's a swipe down from the middle of the bar.
- **What it finds:** the apps, projects, files, résumé entries, skills and
  settings panes, each opening at its place; actions (Dark Mode, Focus, Wi-Fi,
  copy the email, the PDFs, close the windows) with quick keys; what's been
  copied in the OS this visit; sums and unit conversions. ⌘1–⌘4 or `/` pick a
  category, Tab searches within an app, the up arrow recalls a search.
- **Ask** (`spotlightAsk.js`): answers written by hand from the résumé and
  the site's facts, no model behind them; nothing typed leaves the page and
  nothing is stored. Left out, having nothing behind them: a microphone and
  currency rates.
- **Smoother matte glass:** a frosted pane averages its three taps instead of
  splitting colour, which left stairs along the wallpaper's diagonals on a
  large one. The gold and clear glass buttons use it too.
- **Checked:** 120 fps opening, typing and closing (M4, 1440×900@2; one 16.6 ms
  frame on the first open); first load 147.1 KB gz; `__screenCheck` `[0,0]`
  open and shut; unit 115/115 (5 new), adaptive 14/14, screen 4/4 (it now
  opens Spotlight and Settings from it), startup, hygiene 33/33. Touch in
  emulation only (the Duo, a landscape phone, an iPad). In Playwright's
  WebKit it works, but no backdrop blur is drawn on the tilted screen, so
  over a window the sheet is near-solid there. Not on a real phone.

Pushed without `qa` (the owner's call).

## 0.6.70 — 2026-12-25

The laptop's OS costs much less to use, and looks the same.

- **Only the screen is redrawn** (`drawScreenOnly`, `?screenonly=0` off). Any
  change on the laptop's screen used to redraw the grass, flowers, trees and
  shadows behind it, up to 120 times a second. The finished frame is now kept
  while the OS is in use, and the screen drawn over it; the valley keeps its
  30 a second. Steam or a firefly in front of the screen brings the whole
  frame back. Laptop only: the Duo wants testing on real phones first.
- **No hidden footprints.** The pointer over the OS or the desk's top left
  prints on the ground behind them, unseen, and each one kept the whole meadow
  redrawing for 3.4 s. Prints on the grass that shows are as before.
- **Closing a window no longer freezes the page.** A window shrinking into
  the dock blurred the live canvas behind its 95% solid body, and the GPU fell
  behind: 40–230 ms after each close. The blur is off while it closes or
  minimises.
- **The wallpaper stops with the pointer.** It redrew at the full rate for
  3 s of easing worth hundredths of a pixel; it's now drawn when it has moved
  a visible step.
- **Measured** (M4 on battery in Low Power Mode, 1440×900@2, sampled GPU
  timers): moving the pointer 15.3 → 6.2 GPU ms a frame, over the dock
  16.8 → 7.3; slow frames on closing 8 of 8 → 0 of 4. A quick sweep of the
  dock still drops the odd frame (18–24 ms).
- **Checked** in Chromium: the screen drawn alone matches the whole frame on
  every pixel (`?stillcheck=1`, `__screenCheck`), by day and night, after a
  switch, a resize and a trip away and back; no console errors; unit 110/110,
  adaptive 14/14, screen 4/4. Not in Safari.

Pushed without `qa` (the owner's call).

## 0.6.69 — 2026-12-25

Settings is built, and what the site tells search engines and AI crawlers
matches the résumé.

- **Settings** (`SettingsApp.jsx`): Wi-Fi, Bluetooth, Focus, Appearance,
  Dock (laptop only), Display, Date & Time, Battery, Privacy and About This
  Device, with a search box and its own menus. On the Duo it's a list that
  opens into each pane. Every setting does something: light or dark for the
  whole scene, the wallpaper held still, text size in every app, the dock's
  magnification and hiding, a 12 or 24-hour clock.
- **Privacy lists what the site keeps in the visitor's browser**, with a
  Remove button for each item (`machine.js`, `KEPT`).
- **One copy of the OS's settings** (`systemStore.js`), read by Settings,
  Control Centre, the menu bar and the dock. Control Centre used to forget
  Wi-Fi, Bluetooth, Focus and volume each time it closed. The look, clock and
  dock choices last between visits; brightness, Wi-Fi, Bluetooth and Focus
  last one, so nobody returns to a dark screen.
- **Focus keeps the Dynamic Island quiet** and puts a moon in the laptop's
  menu bar. Control Centre and the battery menu link to their panes.
- **Crawler files:** `llms.txt` takes its detail from `app/resume.js`, the
  sitemap lists the résumé's PDF, and the certificates are in the JSON-LD and
  the page's HTML. `hygiene` and the unit tests check them.
- **Checked** in Chromium, on the laptop's and the Duo's layouts, full screen
  and on the desk in a production build: unit 110/110, adaptive 14/14,
  hygiene, screen 4/4. Not on a real phone or in Safari.

Pushed without `qa` (the owner's call).

## 0.6.68 — 2026-12-24

About is built: the owner's résumé, with two PDFs to download. The apps' main
buttons are real glass.

- **The résumé is a sheet of paper** (`AboutApp.jsx`), white by day and cream
  under the lamp, with its sections in the sidebar (a row on top on the Duo).
  Projects open in the OS's Browser from their titles, and the AbG seal is a
  coin (`EasterEggs.md`).
- **Picking a skill lights up everything built with it** and fades the rest.
  What each project is built with comes from its own repo, not from the
  words on the page.
- **Two PDFs from one file.** `app/resume.js` holds the words; the app shows
  all of them, `npm run resume-pdf` prints the full résumé (3 pages) and a
  condensed one (1 page, from each entry's shorter form). The unit tests fail
  when either is stale, or holds a phone number or any address but
  hello@abgupta.me.
- **Real-glass buttons** (`GlassButton.jsx`): About's downloads, Mail's Send,
  the Finder's and the Browser's Open buttons, Control Centre's Join and Pair.
  Each is a pane of the WebGL glass over its window; over another window, on
  a solid sheet or cut by a scroll's edge it falls back to a frosted fill.
- **Site facts** (`app/site.js`, `llms.txt`): the DSA project and Qdrant are
  out, the IPO bot, BusShare and the Wi-Fi agent in, InnoHack 2.0 is 850+
  participants, and EmpowerHer Marketplace goes by its name, Rangaayan.
- **The switch check waits for the 2D scenery** (`scripts/switch.mjs`). It gave
  up after 40 quick tries on a fake clock, while the ridges load in real
  time, so on some runs their arrival read as a jump (2 of 12 cases here, and
  probably the 2 in 0.6.65's run). It now fails by name if they never load.
- **Checked** in Chromium, on the laptop's and the Duo's layouts, day and
  night; not on a real phone or in Safari.

Full `qa`: parity 47/47, regress 39/39, intro 4/4, startup (147.1 KB gz
first load) and screen 4/4 passed; switch 10/12, then 12/12 with the check
fixed. `perf` ran out of memory again, so there are no fps numbers (the
owner's call: fixed later).

## 0.6.67 — 2026-12-23

The Dynamic Island on the Duo closes smoothly, and opens on a tap.

- **It folds away instead of vanishing** (`DynamicIsland.jsx` and its CSS).
  The card did fold back over 0.55 s, but at `opacity: 0` from the first
  frame. It now folds to the pill on the laptop's own curve and, with no
  cutout on the Duo's screen to land on, the pill shrinks into its middle:
  about 0.7 s in all. Live activities (Caps Lock, volume) close the same way.
  It ends with its own fade, not on a timer, which ran out first when frames
  were slow. Reduce Motion gets a short fade.
- **A tap opens the card and it stays.** A finger lifted counts as the
  pointer leaving, so the card closed as it opened. By touch, a tap elsewhere
  closes it, and a swipe that only starts on it doesn't leave it open. The
  laptop's island gets this too, on touch screens; with a mouse it works as
  before.
- **Checked** in Chromium with a mouse and simulated touch, full screen and
  on the desk's Duo; not on a real phone.

Pushed without `qa` (the owner's call).

## 0.6.66 — 2026-12-23

The regression check guards the opening again. No change to the site.

- **`regress` and `npm run baseline` wait for the mountains**
  (`scripts/parity.mjs`). Both draw in software, where the 3D mountains can
  take 8 to 22 s to appear, and took their stills after a fixed 6 s. The
  baseline of 0.6.63 had been saved with only sky and mist at the top, so
  0.6.65's full `qa` failed there (4 of 39) with nothing wrong on the site.
  Each still up to the desk's first stop now waits until the page reports
  the mountains drawn in full (at most 90 s); one that never gets there
  fails and isn't saved.
- **The four opening stills retaken** from a build of 0.6.63 (laptop and
  phone, day and night). 0.6.65 against the baseline: 39 of
  39, worst mean 0.22, p99 1 at most.
- **Measured, no change:** 0.6.65's house in seven programs against one, on
  real phones (BrowserStack, night, two loads each): the climb to the pool
  went from 15.8 to 16.8 fps on the Moto G71, 26.1 to 29.8 on the Galaxy
  M32 (its loads overlap) and 46.8 to 49.9 on the Galaxy S21, so it stays on.
- **Known:** `perf` runs out of memory in its dropout pass, so 0.6.65 has no
  fps numbers. Its `switch` run failed 2 of 12 (night to day at scroll 0.5
  and 1); the 4 layered cases there passed when rerun, cause not found.

Pushed without `qa` (the owner's call); 0.6.65 had its full run the same day.

## 0.6.65 — 2026-12-23

Budget Adreno phones (618, 619): the mountains stay in the frame, the
graphics survive the landing, and the 2–3 s freeze is gone. Found from the
owner's screen recording (Redmi Note 9 Pro Max, 4–5 pictures a second) and
on a Moto G71 (BrowserStack); the drawing faults reproduced on the M4 by
holding every frame to 240 ms.

- **The mountains no longer drop out of the flight** (`drawPeaks`). A step
  of over 200 m between frames was taken for a jump to another part of the
  page, whose shape is drawn in bands over several frames. At 4–5 fps every
  frame of the flight is such a step, so the bands began again each frame
  and never finished. A camera that moved in the last frame too is now a
  flight.
- **Nor shrink into the bottom-left corner.** The moving frame's scale is
  chosen from the last frame's view. The first frame back over the peaks
  took the meadow's (0.55), but the opening is drawn straight onto the
  canvas, so it filled only that much of it. It's drawn at full size now,
  its light alone at the motion scale.
- **The WebGL context is no longer lost after the landing.** The warm-up of
  the grass's and flowers' live pass (`0.6.53`, moved in `0.6.63`), drawn
  over the opening, took the context down on the Moto, and the site stayed
  in 2D: 7 of 7 visits where it ran before the glide, 0.05 s after the
  draw. Keeping its buffers alive changed nothing. It's skipped without
  parallel compiles; the pass's own first run on the desk is safe. Since:
  0 of 3 visits with the same rest.
- **The house's program in seven small ones** (`HOUSE_SPLIT`, `?split=0`
  off), by material, on touch devices without parallel compiles, where one
  link holds every frame: started one at a time, never while the camera
  moves. Longest frame while the house links: 2.8–3.2 s before, 0.65–0.84 s
  now. The same triangles in the same order.
- **The mountains by a small program first** (`LEAN`, `?lean=0` off), on
  GPUs behind vsync: it draws the pixels the baked terrain settles, and
  leaves the rest to the full program behind it, by depth. Two frames
  running over 100 ms now take the lowest motion scale at once.
- **Grass and flowers: the noise summed without an array**: 4–7% quicker a
  draw on the Moto, a Galaxy M32 and an iPhone 13. The same change to the
  desk and trees was 5.5% slower on the Moto and left out.
- **The speed lines show at a low frame rate** (`SpeedLines.jsx`): their
  easing counted frames, so at 5 fps they peaked at 0.12–0.23 of full; by
  elapsed time now, 0.45, as at 120 fps.
- **The renderer preloaded once**: two `dynamic()` calls gave its import two
  wrapper chunks, and the page preloaded the one it didn't use.

Checked: unit (101) and adaptive (14) tests, hygiene, `startup` (first load
147.1 KB gz, unchanged), `intro` 4/4, `screen` 4/4. Stills against 0.6.64,
12 views without grain: the same but for 2 values by 1 level, and two views
where 0.6.64 differs from itself by the same amount from load to load. The
house split against whole, by night and day on a phone frame and by night
on a laptop's: the same but for 1–2 values by 1 level and flickers seen
between runs of one build. Pushed without `qa`, on the owner's call.

Still open: those phones draw slowly (the Moto: 13–21 frames in the first
glide's 3 s, 21–39 in the later ones), with frames of 0.5–0.9 s as the desk's programs link; not yet checked on the owner's
phone, nor on a cold iPhone; and after a lost context Chrome there refuses a
new one, so the site stays in 2D until a reload.

## 0.6.64 — 2026-12-23

A file lost on a weak connection no longer takes the page down.

- **Late parts retried** (`components/loadRetry.js`). The parts loaded after
  the page opens (the renderer, the film bars, the lamp's control, the
  device screen and its OS, analytics) had one try each, and `next/dynamic`
  throws a failed one into the tree, where the nearest boundary is the
  whole page's: one lost 3 KB file (the film bars) put "Lost the trail" in
  place of the site. Each now gets three more tries (after 0.6, 2 and 5 s),
  then the page goes on without it. Without the renderer it falls back to
  the layered scene, as when WebGL fails.
- **Checked** by blocking the late files one at a time (19 of them, phone
  frame, Chromium), then gliding to the desk. Before, four of them ended
  on the error page; now 19/19 reach the desk, both when a file fails twice
  and then arrives and when it never does. The bundler's own runtime can't
  be retried: nothing runs without it.

Unit and adaptive tests, hygiene, `startup` (first load 147.1 KB gz, from
146.9), `intro` and `screen` passed; no drawing code changed. Pushed without
`qa`, on the owner's call. The full `qa` ran on 0.6.63 after its push:
parity, regress (against a baseline saved from the same build), switch,
intro, startup and screen passed; perf failed, on battery in Low Power Mode:
gate 4/6 (115.3 fps at the lowest, for 118) and dropout 1/6, where the
frames looked at show the film bars (`0.6.19`), which that check doesn't
know, and no missing tiles.

Found on the way, still open: on the Adreno 619 (Moto G71, Tab A9+) the
glide is slow to draw, not only to prepare (32–50 frames in 2.9 s on the
Moto, third glide as the first), and the house's program takes 2.4 s to
link there in one uninterruptible piece; without its marble or its pictures
it takes about 0.8 s less.

## 0.6.63 — 2026-12-22

The desk ready sooner on an iPhone's first visit, so a quicker first glide
freezes far less. Real iPhones with a cold graphics cache (BrowserStack,
through a tunnel, 0.6.62 and this side by side; 13, 14, 15, 16 Pro, 17):

| First glide, worst frame | 0.6.62 | 0.6.63 |
|---|---|---|
| 1.2–1.4 s after the landing | 217–288 ms (3 visits) | 68–96 ms (4 visits) |
| 1.4–1.7 s after it | 41–86 ms (3 visits) | 34–102 ms (3 visits) |

- **The grass's and the flowers' live pass, programs of their own**
  (`GRASS_LIVE_VERTEX`, `FLOWER_LIVE_VERTEX`). At rest on the desk one pass
  finds which blades and flowers grow, so only those are drawn. It was a
  switch inside the whole program, and its first run made the iPhone build
  all of that again. Cut off after the culls, from the same text, first run
  on programs never built before:

  | | iPhone 13 | iPhone 16 | iPhone 17 |
  |---|---|---|---|
  | Grass | 114 → 46 ms | 147 → 48 ms | 134 → 45 ms |
  | Flowers | 109 → 49 ms | 151 → 79 ms | 135 → 73 ms |

- **Warmed last.** That pass first runs as the glide lands on the desk, not
  in it. 0.6.62 warmed it before the desk's own programs and held them back
  about 340 ms. Until its programs are in, every blade is drawn: the same
  picture.

The lists are identical to 0.6.61's, blade by blade and flower by flower
(phone and laptop, the desk; phone, the hill). Unit, adaptive and
preparation tests, hygiene, `intro`, `startup` and `screen` passed; stills
of the desk, hill and house against 0.6.62 differ as two loads of 0.6.62 do.
Open: a glide within about a second of landing; the Moto G71, where this
pass was never the cost (2–3 ms) but the grass's and the flowers' programs
take 140–150 ms each to link. Pushed without `qa`, on the owner's call.

## 0.6.62 — 2026-12-22

The iPhone's first glide to the desk, on a first visit. Worst frame of the
glide on real iPhones with a cold graphics cache (BrowserStack, through a
tunnel, 0.6.61 and this side by side):

| Glide starts after the landing | 0.6.61 | 0.6.62 |
|---|---|---|
| 1.6–2.5 s (iPhone 14, 15, 16, 16 Pro, 17) | 135–288 ms (7 visits) | 25–98 ms (12 visits) |
| 1.0–1.3 s (iPhone 16, 16 Pro, 17) | 235–305 ms (5 visits) | 209–225 ms (3 visits) |
| 0.75 s (iPhone 15) | 456 ms (1 visit) | 379 ms (1 visit) |

A glide within a second or so of landing is only a little better: a first
visit builds about 1–1.5 s of programs, and that glide starts before they
are in. With the cache warm, 25–37 ms (iPhone 15, 16 and 16 Pro).

- **Warmed for the wrong surface** (`MistCanvas.jsx`). Metal builds a
  program's pipeline once for each target format. The warm-up drew into a
  scratch target, the glide draws on the canvas, so the desk's programs were
  built again as they came into view (a 130–270 ms frame 1.3 s in). The same
  draws now go to the canvas first (`warmCanvas`), under the real view and
  in the order the glide shows them, as many as fit in 10 ms a frame: one or
  two programs a frame on a cold iPhone, all of them in one on the M4.
- **The rehearsal** (`0.6.53`) follows at once, its views back to back. It
  had waited for every other step and run at the opening's 4 Hz.
- **The frame target waits for its own warm-up** (`deskTargetOk`, GPUs with
  parallel compiles): the still at the end of the glide, or a lower motion
  scale, moved the whole desk to unbuilt pipelines (185–463 ms).
- **The desk's and the trees' shadows** are warmed too (their blending is a
  pipeline of its own).
- **The lawn's two programs** no longer start or are waited on mid-glide
  (60–130 ms, on every phone): the plain paint draws the same picture.
- **The tilt on iOS 16.** Safari there has the parallel-compile extension,
  but asking whether a program has linked waits for it: 18 ran in one frame.
  The iPhone 13's worst tilt frame 936–1016 → 143–178 ms, on every visit.
  One answer over 40 ms and the tilt starts no more programs. Its desk is
  ready later for it: a glide 0.7 s after the landing, 135 → 336 ms (cache
  warm), and on a first visit one about 2 s after it is worse too, 151 ms at
  1.7 s before, 394 ms at 2.0 s on the live site (one visit each).

The cost: the programs are built at rest on the mountains, in frames of
70–280 ms (0.6.61 had them too, to about 250 ms, but fewer). Android, one
or two visits each: the Galaxy S25 33–34 ms on both, the Pixel 10 and the
OnePlus 11R no worse.

Unit, adaptive and preparation tests, hygiene, `intro`, `startup` and
`screen` passed. Stills of the opening, hill, desk, house and pool against
0.6.61 differ as two loads of 0.6.61 do; in 2 of 13 phone stills of the desk
about 0.01% of the values differed more, not seen again in eight runs (cause
not found). Open: quick glides; the iPhone 13's
first glide; the Moto G71, no better on the live site (1.2–1.3 s, 0.6–1.3 s
before). Pushed
without `qa`, on the owner's call.

## 0.6.61 — 2026-12-22

The desk ready sooner after the landing, and no freeze in the iPhone's
tilt. Real phones (BrowserStack, cold loads through a tunnel, 0.6.60 and
this side by side; 1–4 visits a number):

| | Galaxy S25 | Pixel 10 | OnePlus 11R |
|---|---|---|---|
| Desk ready after the landing | 4.6–6.6 → 2.5 s | 4.7–6.1 → 2.5 s | 5.1–5.3 → 2.0–2.6 s |
| First glide 0.8–1.1 s after it, worst frame | 267–306 → 133–170 ms | 483–549 → 266–349 ms | 356–477 → 178–233 ms |
| First glide ~1.6 s after it, worst frame | 100–102 → 33–34 ms | 133–200 → 217 ms (one visit) | 244–266 → 111 ms |

The iPhone 16, on first visits only (its graphics cache cold: the opening's
bake 0.36–0.84 s, against 0.08–0.10 s once cached):

- The tilt's worst frame 28–155 → 18–31 ms (13 and 11 visits).
- The first glide about 1 s after the landing is **not** better: 160–268 ms
  before, 249–330 ms with this (286 ms on the live site). The device draws
  the desk's programs for the first time there. A visit with the cache warm
  is ready in 0.64–0.69 s (2.3 s before) and glides at 29 ms; the first
  figures given for this release were those.

- **No waits between the desk's steps** (`MistCanvas.jsx`,
  `passPreparation.js`). Most of that time the phone was idle: each of
  about twenty warm-up draws went to the back of the queue (2.6 s on the
  iPhone 16), and every link was followed by a pause of up to 100 ms though
  its fence had already passed. Still one step a turn; now the next turn.
- **In order of need:** the lamp, the props and the footprints compile
  before the device's screen, the one thing that may wake late; the trees'
  layout runs in its worker while their program compiles.
- **The iPhone's tilt.** The Duo's mesh and texture were built in it: 26–65
  ms of work, a 38–155 ms freeze on 8 of 10 loads. The tilt now only starts
  compiles.
- **The builds themselves quicker** (cold, M4): the Duo's mesh 12.7 → 6 ms
  (no arrays per vertex), its texture 13.6 → 3.2 ms (one canvas and one
  read-back instead of four), the meadow's texture 29 → 14 ms (43–79 →
  12–20 ms on the iPhone 16, upload included): its inner loops are small
  functions the engine can optimise. Meshes and the meadow identical to the
  bit; the Duo's texture identical in Chromium, within 4/255 on 264 edge
  values in WebKit.

Unit and adaptive tests, hygiene, `intro`, `startup` and `screen` passed;
the opening and the desk against 0.6.60, laptop and phone: worst mean 0.03,
p99 0. Open: the Moto G71, tested on an earlier build of this: over 7 s to
ready the desk, a first desk frame of 0.9–1.35 s (0.6–1.3 s live); the
iPhone's and the other Android phones' frame when the glide starts within
a second or so; the house's compile. Pushed
without `qa`, on the owner's call.

## 0.6.60 — 2026-12-22

A shorter wait on the sky before the mountains, the same pictures. From the
first program's start to the tilt (BrowserStack, cold loads through a
tunnel, download left out; medians of 2–5 visits of 0.6.59 and 2–8 of this):

| Device | 0.6.59 | 0.6.60 |
|---|---|---|
| Galaxy Tab A9+ | 4.5 s | 2.5 s |
| Moto G71 | 3.9 s | 2.2 s |
| Pixel 10 | 2.4 s | 1.8 s |
| OnePlus 11R | 1.4 s | 0.93 s |
| Galaxy S25 | 1.3 s | 0.68 s |
| iPhone 16 | 1.15 s | 1.1–1.2 s |

- **Less to compile for the mountains** (`peaksShader.js`): the march, its
  binary search and the hit's heights are one loop with one terrain call;
  the haze, the meadow's shelf, the composite and the sky are each called
  from one place. Cold, per program: the shape 765–847 → 525 ms on the
  Pixel 10 and 1,051–1,072 → 542 ms on the Moto G71; the light
  728–847 → 671 and 747–831 → 603 ms.
- **The terrain drawn under the compiles.** Without parallel compiles
  Chrome runs draws and compiles in the order they're asked for, so the
  terrain's bake had waited behind all seven programs with the GPU idle. It
  is now sent right behind its own program, all 18 bands, and the shape's
  bands go in one frame instead of 13. `?overlap=0` turns it off.
- **The renderer's files named in the page's HTML** (`RendererPreload`), so
  they download beside the first scripts, not after they've run. First-load
  JS is unchanged by it (146.9 KB gz).
- **The tilt's half size on slow phones** is picked at 1.9 s where the
  terrain is overlapped (that time now counts the compiles). The Moto G71
  starts its tilt at half instead of falling to it a few frames in: 20 → 27
  fps, worst frame 201 → 84–100 ms. The others tilt at full size.
- Tried and dropped: the shape sent ahead of the light's programs as well
  (Moto 0.2 s faster, Pixel 10 0.3 s slower), and the hold polled instead
  of waited on (Pixel 0.25 s slower, the iPhone's tilt at half size).
- **Docs:** `CLAUDE.md` cut from 59 to 35 KB (the release history is here),
  and `qa` before a push is now the owner's call each time.

Stills against 0.6.59: within 5/255, on 22–267 pixels of the mountains'
views; the desk and the house within 1/255. Unit tests, hygiene, `intro`
and `startup` passed. Open: a 40–160 ms stall about 1.1 s into the iPhone's
tilt on some loads, where the desk's programs are prepared (`0.6.54`); the
house's compile; the Moto G71's 1.3 s first desk frame. Pushed without
`qa`, on the owner's call.

## 0.6.59 — 2026-12-20

Less to compile for the first glide down to the desk, the same pictures.
Cold compile per program on two phones (BrowserStack), 0.6.58 → 0.6.59:

| Program | Moto G71 | Pixel 10 |
|---|---|---|
| The Duo | 247 → 147 ms | 120 → 104 ms |
| Props | 222 → 105 ms | 93 → 74 ms |
| Desk | 205 → 166 ms | 143 → 114 ms |
| Trees (both) | 165 → 143 ms | 152 → 110 ms |
| Flowers | ~145 → 126 ms | 101 → 91 ms |

The first glide to the desk, worst frame (a cold load, 1 s at rest after
the landing, through a tunnel; one run each):

| Phone | 0.6.58 | 0.6.59 |
|---|---|---|
| OnePlus 11R | 555 ms | 211 ms |
| Moto G71 | 1,570 ms | 1,337 ms |
| Pixel 10 | 448 ms | 415 ms |
| Galaxy S25 | 238 ms | 267 ms |
| iPhone 16 | 211 ms | 250 ms |

The S25, Pixel and iPhone within their run-to-run noise.

- **The metal's sky once a pixel.** `shine()` (`METAL_GLSL`) is inlined
  whole at each call, and its mirrored sky (`envAt`: a value noise, an
  `atan`, the sun's power chain) was most of it: the Duo called it 8
  times, the laptop 7, the lamp 3. `shineE` (`SHINE_ONCE_GLSL`) takes the
  sky along R from one `envAt(reflect(-V, N))` per pixel (the keycaps,
  with their own normal, keep `shine`); kept out of `METAL_GLSL` so the
  house's text, and its baked lightmap's key, are unchanged. The props set
  each part's roughness, F0 and weight and call `shine` once.
- **Loops kept rolled.** As the mountains' `uTerrZ` (0.6.55): a never-set
  uniform in the bound keeps a loop a loop, one inlined body instead of
  one per pass: noise3's eight corners and the bark's two noises
  (`uTreeZ`), the desk grain's (`uDeskZ`), the nine book casts in
  `tabletShade` (`uDuoZ`), the four flat things in `propsShade` (`uPropZ`,
  each `propRect` its six boxes), `vnoise`'s four corners in the grass and
  flowers (`uGrassZ`, `uFlowerZ`).
- **The desk and the props for the device on the desk.** `uTablet` is a
  constant in each (`forDev`), so the other device's shadows fold away;
  the other device's pair is compiled last, after the house, at rest, for a
  phone turned round (checked: portrait, then landscape, no errors).
- **The desk's things made at rest.** Their buffers, vertex arrays and
  textures (the Duo's and the props' meshes 12–13 ms each on an M4) had
  been made with their programs, in the frame that first drew the desk
  mid-glide; a step before the grass now makes them, one a turn.
- **The copyright line everywhere.** `SITE.copyright` in `llms.txt` (a
  Rights section), `robots.txt` (now `app/robots.txt/route.js`, the same
  rules), the JSON-LD (`copyrightHolder`, `copyrightYear`,
  `copyrightNotice`), a `copyright` meta tag and the page's HTML.
  `ROADMAP.md`'s "Before 1.0.0" gains the repo going private and the
  shaders' own names shortened at build time.

Stills against 0.6.58 (the laptop and the Duo at the desk, both its stops,
the screen and the house, day and night): within 1/255 (up to 2/255 on 61
pixels at the house by night), the rest the OS's clock and a view that
differs between two loads of the same build. Unit tests and hygiene passed.
The house linked during the glide to the screen in one tunnel run: the
scroll held at the desk for its mesh (slow through the tunnel), not a
compile mid-glide; on the live site the five phones never hit it. Open: the
Moto G71's 1.3 s first desk frame, the mountains' compiles (the sky wait),
the house's. Pushed without `qa`, on the owner's call.

## 0.6.58 — 2026-12-20

The Duo opens as one piece, and the glide to the screen no longer waits on
the house. BrowserStack, a cold load, 1 s at rest after the landing, the
glide to the desk, 1 s at rest, the glide to the screen; worst frame (old =
0.6.57 in the same run, through the same tunnel):

| Device | To the desk, old | new | To the screen, old | new |
|---|---|---|---|---|
| Pixel 10 | 714 ms | 383–781 ms | 282–1,312 ms | 83 ms |
| Moto G71 | 1,621 ms | 1,888–1,988 ms | 2,272–2,439 ms | 317 ms |
| Galaxy S25 | 500 ms | 467 ms | 33 ms | 67 ms |
| iPhone 16 | 297 ms | 198 ms | 74 ms | 72 ms |

The Duo's screen is ready before its unfold on every phone (the Pixel's had
stayed black through it). Landing times through the tunnel aren't
comparable (the HTML alone took up to 60 s on some sessions).

- **The Duo's unfold, lit.** Its inner screen shows from the first degree,
  blurred and dimmed by the fold (`uShut`), sharpening as it opens, after
  the real Duo's reveal; it had been black from shut to 20° and only fully
  lit at 80° (the laptop's wake curve, while the Duo is flat at 48.6°).
- **Slower, and three movements.** The Duo's lid runs on its own stretch of
  the glide (`duoLidAt`, `DUO_SPAN` 0.58–0.99 of the desk track), and its
  pose overlaps an unfold (`UNFOLD`), a turn (`TURN`) and a stand (`STAND`)
  in `tabletShape.js`: about 1.1 s of the glide instead of 0.4 s.
- **The cover's camera** a round punch-hole in the top right corner, as the
  real one's; the Dynamic Island at its foot is gone.
- **The house waits for rest.** On GPUs without parallel compiles its code
  (`houseSubsystem`) is set up, and its programs started, only once the
  camera stops (`isGliding()` from `SmoothScroll.jsx`, so a phone drawing a
  frame every 600 ms isn't taken for at rest). Its 47 KB shader had linked
  mid-glide to the screen (Pixel 10 960 ms, Moto G71 2.3 s); its box comes
  into the frame there, the house itself only as a sliver near the end of
  that glide (69 px on the Duo), never at the stop.
- **The screen's programs beside the device's** (`startScreenCompiles`,
  from `kickDeskCompiles`), and their step straight after the device's.
- **No calm after the landing.** The 0.9 s pause in the preparation queue
  after the intro (`INTRO_CALM_MS`) is gone: with parallel compiles it
  kept the laptop's screen dark through a glide begun at once (now ready
  42 ms after the landing on the M4), and without them the desk's programs
  compiled mid-glide instead (Pixel 10 814 → 117 ms in an A/B). The cost:
  the first second at rest takes that work (worst frame 95 → 299 ms on the
  iPhone 16, 33 → 166 ms on the Pixel 10).
- **Notification and Control Centres own their wheel** (`data-owns-scroll`):
  a scroll on them on the Duo had glided the page to the house.
- **A window's body after its open animation.** The glass cached the
  window's box mid-animation, icon-sized, so the Browser on the Duo showed
  the wallpaper through it; `Window.jsx` keeps the glass live through the
  animation and re-measures at its end.
- **VIT Innovations in the Browser, first** (`browserSites.mjs`), with its
  own icon; on VIT's own domain, the one exception to the `abgupta.me`
  rule, and moved out of More work in `app/site.js` (the page's HTML, the
  JSON-LD and `llms.txt` follow from `PROJECTS`).
- **A loading bar** in the Browser's address field while a framed site
  loads (`Progress` in `BrowserApp.jsx`).

Parity 47/47 against 0.6.57 (42 known gaps, the 2D fallback vs the 3D
opening), `screen` 4/4, `intro` 4/4, unit and adaptive tests passed. Open:
the first glide to the desk on Android, where the props, the lamp and the
trees compile as the desk comes into view. Pushed without `qa`, on the
owner's call.

## 0.6.57 — 2026-12-19

The first glide from the desk to the device's screen as smooth as the
second. BrowserStack, a cold load, a rest on the peaks, the glide to the
desk, 2 s at rest, then the glide to the screen; the worst frame of that
glide:

| Device | 0.6.56 first | 0.6.57 first | 0.6.57 second |
|---|---|---|---|
| Galaxy S25 (Duo) | 233 ms | 33 ms | 33 ms |
| Pixel 10 (Duo) | 323–349 ms | 83 ms | 100 ms |
| OnePlus 11R (Duo) | 167–456 ms | 78 ms | 33 ms |
| iPhone 16 (Duo) | 90 ms | 75 ms | 40 ms |
| Moto G71 (Duo) | 434–618 ms | 301 ms | 184 ms |
| iPad Air 13 (laptop) | 56 ms | 50 ms | 34 ms |
| Galaxy Tab A9+ (laptop) | 457 ms | 223–490 ms | 278–512 ms |

The Moto and the Tab are slow on every frame of this glide (GPU-bound),
the second time too; the rest now open the first time as they did the
second.

- **The glass's first draw at rest.** The OS's glass (`glassShader.js`)
  was first drawn mid-glide, in both its paths (one big pane; small panes
  through a blit and scissored draws). `prepareDeviceScreen` now draws
  both once into a 64×64 target, and the full-size glass target and its
  mipmaps are made at rest (`prime()`, only when the target is missing or
  the size changed, so a target in use keeps its wallpaper); on the
  Pixel 10 the first glass frame had cost ~780 ms.
- **The OS's DOM painted once at rest.** Chrome rasters a layer's tiles
  the first time it shows, and the OS's first raster on Android cost
  167–456 ms mid-glide. The last of the desk's preparation steps
  (`prepaintDeviceOs`, after the screen's programs, so it never delays
  them: the Tab A9+'s screen had come only after the glide) samples the
  screen's quad along the glide (`sceneAt`, five of 33) and the OS
  (`LaptopScreen`, `DuoScreen`, through `requestOsPrepaint` in
  `screenSpot.js`) steps through them at opacity 0.001, inert, 150 ms
  each; then once at opacity 1 inside a wrapper at 0.001, for Chrome's
  other path (a layer at full opacity draws its tiles straight through
  the perspective, a fading one through a surface; the S25 stalled on the
  first). Opacity 0 isn't rastered; 0.001 is, and changes no pixel: the
  frozen frame during both steps, 390×844 and 1440×900, 0 pixels changed.
  Local trace, the first glide's longest GPU task: Duo 40 → 17 ms,
  laptop 69 → 18 ms. Main thread, 4× CPU throttle: one 63 ms task.
- **Checks.** `screen` passes on the laptop and the Duo, day and night.
  Parity against 0.6.56 (393×852@2, 320×568@1, 1440×900@2, day and night,
  the descent's end and the desk's stops): 0 pixels changed, except the
  night peaks on the phone sizes now and then, on both builds alike (the
  3D peaks come between 2.5 and 4 s on every load of either build, and
  parity captures at 2.5 s).
- Open: the Moto's glide from the peaks to the desk still links programs
  mid-glide; the Tab A9+'s desk preparation not done by ~23 s.
- Pushed without `qa`, on the owner's call.

## 0.6.56 — 2026-12-19

Less to compile, round two. The same method as 0.6.55 (each program
compiled cold on its own page on BrowserStack phones, then the piece the
compiler copies most found by stubbing functions out one at a time); the
pictures are the same.

- **The footprints in one loop.** The grass and the flowers summed every
  print's push written out 24 times (`printPush` × `MAX_PRINTS`), because
  Adreno's linker under ANGLE fails, with an empty log, on a vertex-shader
  loop over the prints' uniform arrays. It links when the loop reads the
  prints from a texture instead: a 24×2 `RGBA32F` texture on unit 30
  (`PRINT_UNIT`, nothing else uses it), uploaded only while prints are
  live, read with `texelFetch` (`PUSH_SUM`). The meadow's paint keeps its
  uniform arrays.

  | Grass + flowers | Before | After |
  |---|---|---|
  | Moto G71 (Adreno 619) | 1,357 ms | 340 ms |
  | OnePlus 11R (Adreno 730) | 451 ms | 132 ms |
  | Pixel 10 (PowerVR) | 534 ms | 140 ms |

  The push against 0.6.55's, through transform feedback on 2.56 M cases
  (0 to 24 prints, both rebounds): at most 2.4 × 10⁻⁶ apart (float
  rounding, a fraction of a micrometre of bend). A pointer walked over
  the meadow presses the grass on both builds, console clean.
- **The house's lights in one loop.** `lampsAt` ran the room's own lights,
  then (outside, by night) the front rooms' through their glass, in two
  loops, each with its own copy of `lampAt`. One loop now, in two passes,
  the same lights in the same order, so the same sum. Moto G71 house
  2,820 → 2,407 ms, house-mirror 736 → 624 ms; the Pixel 10 and the S25
  unchanged. house-parity: every room, day and night, 0 pixels changed.
- **Tried and dropped:** the normals' four heights and the coarse height
  in one loop in `peaks-shape` (Pixel 10 1,065 → 648 ms). With it, on the
  Mac, the night mountains at the end of the descent weren't drawn by 6 s
  in three runs of three (without it, one in five, the headless fluke
  0.6.55 shows too), and 0.03% of pixels flipped at the snow's edge. Also tried: `fbm5()` kept rolled in the house (slower on the
  Moto, failed on the Pixel); the 57 `noise2()` calls in the house's
  materials, 1.1 s of the Moto's link, sit in some 40 separate branches,
  left as they are.
- **Pixels** against 0.6.55 (`parity`, 393×852@2 and 1440×900@2, day and
  night, the descent's ends and the desk's stops): 0 or within 1 level;
  the phone's night desk differs only on the device screen, as before.
- **The lightmap rebaked** (its key covers the house shader's text). The
  rebake against 0.6.55 is byte for byte the new one, so the lights are
  unchanged; against the file baked on 14 December, 0.5% of texels differ
  by one step of R11G11B10 (at most 0.008 of 1), today's browser rounding
  the bake a little differently.
- Pushed without `qa`, on the owner's call.

## 0.6.55 — 2026-12-19

Less to compile, the same pictures. Android phones build each program one
at a time on the frame's own thread, so their compile time is what the sky
wait and the first glide wait on. Timed per program, cold, on BrowserStack
(a page of its own compiling each one in turn), the work wasn't moved
anywhere: it's gone.

- **Three mountain programs gone.** The far-plane passes were the near ones'
  shaders with a vertex shader that wrote depth 1; the depth is a uniform
  now (`uDepth`), so `peaks-behind` is `peaks-lit` and `peaks-shape-far` is
  `peaks-shape` (Adreno links each program whole: the Moto G71 paid 1.2 and
  1.8 s for the copies). The rest's light (`peaks`, 0.5.13's PEAKS_FS) is
  `peaks-lit` with `uSplit`, writing the two parts the composite moves the
  mist over; the 0.6.54 deferral of the rest pair is gone with it.
- **Heavy functions at one call site.** GPU compilers inline every call:
  - `terrain()` called ridged noise five times, fbm three and noise six,
    each octave unrolled; now one call of each in a loop whose bound adds a
    never-set uniform (`uTerrZ`), so it stays a loop. In four programs
    (shape, coarse, horizon, bake).
  - The march's step and its binary search each inlined the terrain; one
    loop with one height call (`marchH`) now takes the same samples in the
    same order.
  - `ground()` was inlined twice in `lightParts`; once now.
- **The house's six variants off** (`?variants=1` on). 0.4.47 compiled the
  house's shader again per group of materials, for fewer registers; on the
  Moto G71, Galaxy S21, Pixel 10 and iPhone 13 (`device-profile --query
  variants=0`, one run each) frames were the same or better without them
  (climb to the house, fps: 13.8 → 14.0, 38.9 → 42.6, 56.6 → 58.7, 28.4 →
  30.0), and the house was ready as soon or sooner.
- `device-profile` takes `--query` for an A/B with URL flags.
- VIT Innovations (innovations.vit.ac.in, designed and built by the owner)
  heads More work, linked, in the page's HTML, llms.txt and the OS's home
  folder.

Compile time, cold, per phone (ms):

| | Moto G71 | Pixel 10 | Galaxy S25 |
|---|---|---|---|
| The mountains, all | 7,805 → 2,578 | 3,483 → 1,993 | 1,673 → 636 |
| of which the sky's wait | 3,884 → 2,578 | 2,540 → 1,993 | 838 → 636 |
| The house's variants | 2,089 → 0 | 1,200 → 0 | 483 → 0 |
| **In all** | **−7.3 s** | **−2.7 s** | **−1.5 s** |

Pixels against 0.6.54 (`parity`, M4): the phone's views the same; the
desktop opening within 1 level of 255 (mean 0.2), the driver rounding the
merged programs a little differently; the desk's last stop differs as much
between two loads of 0.6.54 as against it (the device screen). One more
thing turned up: in headless Chromium the opening sometimes hasn't drawn its
mountains after parity's 6 s (both builds, at random). The house without
its variants is 0.4.47's own full shader (24/24 path views equal then; not
rerun here).

Open: `peaks-shape` on the Pixel 10 is still 850 ms (`rimD()` is most of
it); the house's full shader (Moto G71 2.9 s, mostly its link); grass and
flowers (Moto 0.5–0.6 s each); the in-site sky wait and first glide not yet
re-measured with these. Unit tests 100/100, the build passes; pushed
without `qa`, on the owner's call.

## 0.6.54 — 2026-12-19

The first glide for a visitor who doesn't wait. 0.6.53 measured the first
glide after 14–25 s on the peaks; nobody waits that long. Measured again 2 s
after the landing, the house was half-built, the device screen's programs
linked mid-glide and the queue kept compiling while the camera moved.

- **Nothing new compiled while the camera moves.** The preparation queue
  paused only for a day/night switch; it now pauses for the scroll too
  (`camMoving()`: a descent change in the last 160 ms).
- **The device screen wakes late instead of stalling.** If its programs
  aren't ready while the camera moves, the screen stays dark and its OS
  hidden, and comes on when the camera stops. The owner's rule: only the
  screen may arrive late, never the desk, the lamp or the device.
- **The house's variants drawn first from a still frame.** A linked variant
  waits (`variantsCold`) until a frame at rest with the house in view draws
  it; until then the full house shader draws those parts, to the same pixels.
- **A head start on GPUs with parallel compiles** (the iPhone): the desk's
  compiles start during the intro's 2.2 s tilt, their warm-up draws still
  after the landing (`?tiltprep=0` off). The first glide's worst frame
  305–311 → 135–179 ms, at the cost of 40–200 ms stalls in the middle of
  the tilt; shipped on the owner's call, to be moved out of the tilt.
- **A shorter sky wait.** The opening's rest pair (`peaks` lights once into
  a kept picture, `peaks-mix` moves the mist over it) compiles after the
  landing; until then `peaks-lit` draws the rest in one pass, as it does
  whenever anything moves (`?peaksrest=0` keeps it). The two paths differ
  by 1 level in 255 at most for 99.98% of pixels (M4, 2880×1800), as at
  every stop already. Pixel 10: the sky's hold 4.0 → 3.1 s, the landing
  7.1 → 6.2 s. The compile work moves after the landing; it isn't removed.

Measured on BrowserStack against a local production build, gliding 2 s
after the landing (worst frame; no 0.6.53 baseline at this rest):

| Phone | First glide | Second | Tilt (worst frame) |
|---|---|---|---|
| iPhone 16 | 135–179 ms | 23–25 ms | 334–415 ms (first frame), 42–198 ms mid-tilt |
| Galaxy S25 | 367 ms | 33 ms | 33 ms |
| OnePlus 13R | 577 ms | 100 ms | 11 ms |
| Pixel 10 | 448 ms (666 before the sky change) | 83–332 ms | 33 ms |
| Moto G71 | 3,059 ms | 869 ms | 267 ms |

Open: the iPhone's first tilt frame (in 4 of 5 runs with or without the head
start, so older than it; not the tilt's target, which is the screen there);
Android's first glide soon after the landing (each program compiles on the
frame thread, 0.1–0.7 s, about 20 for the first glide); the total compile
time itself (fewer or faster-compiling programs). Unit tests 100/100,
adaptive tests pass, the build passes; pushed without `qa`, on the owner's
call.

## 0.6.53 — 2026-12-19

The first glide from the peaks to the desk, as smooth as the second. It
wasn't on any phone: the second was clean, the first linked programs, built
pipelines and mounted the OS on the way down. Measured on real phones
(BrowserStack, a local production build through the tunnel, 14 s at rest
on the peaks), worst frame of the first glide, before → after, against the
second glide's:

| Phone | First glide | Second |
|---|---|---|
| iPhone 16 | 455 → 28–36 ms | 24–32 ms |
| Galaxy S25 | 333 → 33–58 ms | 57–58 ms |
| OnePlus 13R | 189 → 100 ms | 78 ms |
| Pixel 10 | 448 → 83 ms (25 s at rest) | 67 ms |
| Moto G71 | 1,186 → 67 ms | 652 ms |

- **Links polled by a fence, not a guessed wait** (`passPreparation.js`).
  Without `KHR_parallel_shader_compile` (every Android phone tested) each
  link waited out a grace before its status was asked for, and the
  opening's big links had pushed that grace to 2.6 s: about one program a
  second. A fence now follows each link and the pacer takes the program
  once it's through; a GPU where that still blocks (two waits over 120 ms)
  goes back to the grace. Programs ready before the first glide: S25 15 →
  54, OnePlus 13R 31 → 54, Pixel 10 11 → 40–52.
- **The first glide's programs before the house's** (`deskFirst`). The
  house and pool took the queue's slots as soon as the house could load,
  ahead of the lamp, the props and the screen.
- **The device screen prepared at rest**: its wallpaper's and glass's seven
  programs linked in idle slots (`prepareDeviceScreen`), the wallpaper drawn
  once into a scrap target (a linked program still builds its pipeline on
  first use: 190 ms on the iPhone 16).
- **The OS's code and DOM ready before the glide**: fetched and mounted,
  paused and hidden, 3 s after the intro (`AtmosphereField.jsx`,
  `LaptopScreen.jsx`, `DuoScreen.jsx`), not as the descent began.
- **The grass's and flowers' live pass warmed at rest.** Its transform
  feedback built a second pipeline the first time it ran, 1.7 s into the
  first glide (the iPhone 16's 310 ms frame, found by turning parts off).
- **The first glide rehearsed** at rest on the peaks: six of its views
  drawn and drawn over in the same task (the real view is the one shown),
  and again once the house is ready (it's in view on the way down).
  `?rehearse=0` off.
- **The opening:** its programs start after the canvas is sized (sizing
  waited on all eight links, the page frozen 1–4.8 s on Android before the
  intro's hold began; the hold now starts at 0.7–1.2 s), the terrain's bake
  program first, and without parallel compiles they're polled by their
  fences too. The landing itself hasn't moved: the mountains' compile is
  the cost (3.4 s of GPU time on the Pixel 10).
- **The Duo's dock glass** kept live across the dock's slide and measured
  again when it ends (`Dock.jsx`): measured mid-slide, it stayed part way
  out past the screen. Not yet checked on a device.
- **Open:** a house half-built when the glide starts (the Pixel 10 at 14 s
  at rest, 448 ms; the Moto G71 at 25 s, 869 ms) builds its variants
  mid-glide; next, the full house shader in their place while moving. The
  S26's blobs and gold tint stay open.

Unit tests run locally (100 passed). Pushed without `qa`, on the owner's
call.

## 0.6.52 — 2026-12-19

- **Control Centre's sliders, rounded to their ends on the Duo.** The
  Display and Sound fills (`.wash`, `.washEdge`) are their own GPU layers;
  inside the Duo's matrix3d layer Chrome on Android clipped them to the
  box, not the pill's curve, leaving square corners outside it (Galaxy
  S26). A rounded `clip-path` on the slider is drawn as a mask and holds;
  checked on the S26 from a lossless screenshot. Nothing changes on the
  laptop.
- **The glass shader, guarded.** A pane collapsed to under a pixel made its
  bevel and blur feather zero, so `e / bev` and `-d / F` were 0/0, NaN,
  drawn black. Such panes are skipped and both divisions guarded (no change
  to any normal pane).
- **Open: black blobs on the Duo at rest (Galaxy S26, Xclipse 960).** In
  about 35–40% of frames, in two bands (the top, just below the fold).
  Ruled out on the S26: BrowserStack's stream (a still photo of the Duo
  under animated noise shows none), the OS's DOM (hidden, the rate holds),
  NaN in the tablet, wallpaper and glass shaders (a debug build colouring
  them showed none), `invalidateFramebuffer` (`?invalidate=0`, no change).
  Next: other phones, then passes off one at a time.

Unit tests run locally (100 passed; the 0.6.52 entry first said they
weren't, corrected in 0.6.53). Pushed without `qa`, on the owner's call.

## 0.6.51 — 2026-12-19

The laptop's Dynamic Island, closing as one piece of hardware and software.

- **No bump over the grown card.** The lid's own pill (`laptopShader.js`)
  and the DOM island share a top edge (1.85 mm under the screen's), but
  never to the sub-pixel, so the pill's top peeked over the expanded card.
  It isn't drawn while the island is grown (`uPillOff`, from
  `islandPillHidden` in `islandStore.js`) and comes back 0.48 s into the
  fold, when the still-black DOM pill covers it.
- **The fold back.** The content's exit animation had never run: `.leaving`
  lost to each block's own entry animation, declared later at the same
  specificity, so the box closed over text at full opacity. It now shrinks
  toward the camera on the pill's own curve (to 0.25) and fades in 0.32 s,
  gone before the edges reach it. The island's rest style had wiped its
  black-to-glass background the instant it closed (a see-through card
  folding); it now stays until the fold ends, then hands over to the lid's
  pill. The curve went from `0.32, 0.72, 0, 1` (70% of the shrink in the
  first 150 ms) to a balanced `0.45, 0, 0.2, 1`. Checked frame by frame on a
  production build: card, content and black fold together and land on the
  pill with no gap or flash.
- **Open:** one-frame black specks on the Duo's OS while it animates
  (Control Centre, an app opening, Dark Mode) on the Galaxy S26 (Xclipse
  960, Chrome), seen on BrowserStack. Not seen at rest. A half-size raster
  and per-part layers were tried; the frame counter used couldn't tell the
  specks from legitimate blur and morph frames, so neither result stands and
  neither shipped. Next: candidates judged by eye on the S26's transition
  frames.

Unit tests 100/100. Pushed without `qa`, on the owner's call.

## 0.6.50 — 2026-12-19

A speed pass, measured on ten real phones (BrowserStack, `npm run
device-profile`, night, `adapt=0`; live 0.6.49 on abgupta.me against a
production build through the tunnel, so downloads read slower). It folds in
`2f77f41`, pushed without a version.

- **First load:** 154.4 → 146.6 KB gz. The 2D mist scene, only a fallback
  for the 3D opening, moved to its own chunk (`mistFallback.js`); next/link
  and the eager analytics left the first load.
- **No 2D fallback while 3D links:** on any load at the opening (not only
  the intro) the canvas stays hidden over the sky backdrop until its first
  3D frame, and `allow2D()` keeps the 2D scene from being fetched or built
  meanwhile; it loads only with `?peaks=0`, a failed 3D, or after 5 s. The
  first cut of this pass built it on the opening instead: iPhone 15 opening
  rest 60.5 fps (max 36 ms) → 51.9 (330 ms) → **60.1 (40 ms)**, Pixel 10
  58.8 (99 ms) → 44.8 (1,378 ms) → **58.2 (116 ms)**.
- **Workers:** `houseWorker` −75.5%, `treeWorker` −73.7% (the layout in
  `treeLayout.js`, bit-identical), the light data in `houseLightData.js`,
  the lightmap fetched in parallel, `underIndices` precomputed at build.
  Post-download house work −25% on the OnePlus 11R, −8% on the iPhone 13.
- **Idle GPU memory:** the house's targets freed after 6 s resting on the
  peaks, the peaks' after 8 s parked at the pool, on touch devices only and
  never mid-switch. Galaxy M32: whole descent 19.2 → 32.7 fps, climb
  15.4 (max 265 ms) → 21.5 (133 ms); iPhone 13: its lost WebGL context
  (live, at 32 s) gone in three runs. At 2 s grace the rebuild cost the
  OnePlus 11R's flight a 111 ms frame; at 6/8 s, 56 ms (live 44).
- **Mirror probes** frustum-culled with their own camera (`house-parity`:
  104/104, 0 pixels against abgupta.me). The UBO upload skipped when the
  still world hasn't changed; glass scissor and layout-read gating
  (layout reads −27 to −35%); Control Centre's chunk fetched in idle time.
- **Checks:** unit 100/100, adaptive 14/14, startup, screen 4/4, intro 4/4
  (worst tilt frame 9.4 ms), house-parity 104/104. Pushed without `qa`, on
  the owner's call.
- **Still open:** the Tab A9+'s opening stall (89 fps / 45 ms live → 63 /
  613 ms; Adreno 619, another cause in this pass), the Galaxy S21's switch
  (58 → 50 fps), the iPhone 15's whole descent (56 → 52 fps), and the
  Adreno 619 flight (2.8–6 fps, untouched here).

## 0.6.49 — 2026-12-18

The Dynamic Island grown out, on the owner's reference (Droppy).

- **One pill.** The island expands and contracts around the hardware pill, which never goes: the black is pinned to the camera's row, folding back has no overshoot, content stays while the pill closes on it, and the shadow fades with it. On the laptop the WebGL glass sits on a box below the camera's row, so it never draws over the lid's own pill.
- **Live activities** (`islandLive`): Sound (green) and Display (gold) as bars with their number; Wi-Fi, Bluetooth, Focus, Reduce Motion and Dark Mode as they flip; Caps Lock; charging (ignored in the first 4 s, while the Battery API settles). Laid out as a Mac notch HUD: the glyph and name left of the camera, the value right.
- **Now Playing** (`musicStore.js`, one audio element shared with Control Centre's player): compact while something plays (art, bars), a card on hover (art, title, artist, a scrubber, back / play / forward), "Not Playing" when nothing is. Its height fits its content; its foot fades into the OS's clear glass at one ratio of its height. Bars coloured from the cover art (`artTint.js`). An output picker: the device's speakers, and the Tea Mug once paired, which muffles the music (Web Audio). `music.js` is empty: royalty-free tracks are the owner's to add.
- **Two at once:** a capsule while music plays buds the music off as a bubble beside the pill.
- **Fixed:** the island took no pointer (the menu bar is click-through), so its hover never fired; the old hover peek is gone.
- Measured: dev Chromium, each state by screenshot (capsules, compact, card, outputs, bubble, the empty card), the close sampled frame by frame (no frame without a fill), a temporary silent track for the player (removed); `test:unit` 100 pass. Not seen on the 3D laptop or the Duo; the motion judged by the owner. Pushed without `qa`, on the owner's call.

## 0.6.48 — 2026-12-17

- **The glass follows its DOM everywhere.** A WebGL glass pane re-read its box only when told to, so one moved by a container resizing stayed behind (the Reduce Motion button's disc, off-centre once the battery panel gained the CTF's lines; 0.6.47 fixed Control Centre's menus alone). `glassStore.js` now watches each pane's ancestors up to the device's screen with one `ResizeObserver` (counted per element, let go with the last pane), and a resize keeps the glass live for 0.4 s. Nothing fires at rest.
- **Finder:** a locked item takes its four keys in four fields (Space or Return to the next, Return on the last unlocks; an eye shows them; a gap is named). Selection as macOS draws it: a soft plate behind the icon alone and the name in a pill that hugs it. Double-click opens a text file in a reader over the folder (✕ or Esc) and a locked item at its first key. Files drag onto folders, the sidebar's places and the dock's Trash (`dragStore.js`), and every drop ends in an alert: "Only the developer can rearrange this Mac. (Admin access only.)", and in the Trash a line per item (the résumé, a live project, an app, a locked file). Mouse only: HTML drag and drop doesn't run on touch.
- **The CTF:** key 1's line ends "(run ls -a)".
- Measured: dev Chromium, the four fields with Space and Return, a missing key named, the right keys unlocking, a drop on a folder and on the Trash, the reader opening and closing, the battery panel's disc in place; no console errors. Pushed without `qa`, on the owner's call.

## 0.6.47 — 2026-12-17

The CTF's first fixes, from the owner's playthrough.

- Control Centre's WebGL glass (the menu's card and its gold discs) stayed where it was when a password or PIN prompt grew the menu, leaving empty discs and rows outside the card; it now follows the menu live as it resizes (`glassLiveFor` on its height).
- The Tea Mug said "Wrong PIN?" before key 2 was found, even to the right PIN; it now says it doesn't trust you yet.
- The PIN's clue had nowhere to lead: `cal` in the Terminal prints a month, and `cal september` marks the developer's birthday; Firefly Guest's welcome note says "Calendars remember. (try: cal)".
- The last clue names its switches: the whole scene to night three times, Control Centre's Dark Mode included.
- Measured: dev Chromium, the prompt and its error with the glass in place, `cal september`, no console errors. Pushed without `qa`, on the owner's call.

## 0.6.46 — 2026-12-17

The Finder, and a CTF across the OS.

- **Finder** (`components/mac/FinderApp.jsx`): the home folder the Terminal shows, moved to `homeFolder.js` so both read one tree from `app/site.js` and `browserSites.mjs`. Icons or a list, a sidebar (Home, Projects, Applications), a preview of the selection (a file's text, a project's blurb with Open in Browser and a new tab, an app's note), search across every file, folder and app, arrows / Return / ⌘↑ / ⌘[ ⌘], and its own File, Edit, View, Go and Help menus. A project opens in the Browser, an app launches. On a narrow window (the Duo) the places become chips and the preview a sheet; a tap opens, as a phone's Files does.
- **Terminal:** text selected in it is copied as it's let go; `rev`, `base64` and the CTF's `keys` and `unlock`.
- **"The locked file"** (`components/mac/ctfStore.js`, `EasterEggs.md`): `EasterEggs.md` and `secrets/` stay locked until four keys are found: the battery overclocked, `.lamp-was-here` in the Terminal, a guest network's password and a device's PIN in Control Centre, and the lights off three times by any switch. Each stage is AES-GCM ciphertext (`ctfSealed.js`) under a key derived (PBKDF2) from the answer before it; the plaintext is only in the gitignored `scripts/ctf/plain.json` (`npm run ctf-seal`). Each clue also posts a card in Notification Centre (a tap copies it) so it plays on the Duo; the battery's has a Copy. Progress stays in the browser.
- Measured: dev Chromium, a full playthrough from a clean start to the unlock and reward, wrong answers refused at each prompt, no console errors; the production bundle carries no answer the hunt depends on. Not run: `qa`, real phones, Safari. Pushed without `qa`, on the owner's call.

## 0.6.45 — 2026-12-17

Each app zoomed on its own, as an OS's Cmd+ does. While a device's OS is up (`isOsLive()`, `osLive.js`; always on `/mac` and `/duo`), Ctrl or Cmd with `+`, `-` or `0` zooms the focused app's window body instead of the browser zooming the page (`components/mac/zoomStore.js`): CSS `zoom`, so text grows and reflows inside the same window, in steps `0.67 / 0.75 / 0.85 / 1 / 1.15 / 1.3 / 1.5 / 1.75 / 2`, kept per app for the visit. Zoom In, Zoom Out and Actual Size join every View menu (the Browser's, the Terminal's and the shared one); the Terminal's own Bigger/Smaller (`--term-k`) folded into it, so the two never stack. Measured: on `/mac` (dev, Chromium) Ctrl+ ×3 → `1.5`, Ctrl− → `1.3`, Ctrl+0 → `1`, the page unzoomed, no console errors. Not covered: keys pressed inside a framed site (its frame gets them), trackpad pinch and the browser's own menu zoom. Pushed without `qa`, on the owner's call.

## 0.6.44 — 2026-12-15

Zero-raymarch `intro.tilt` homography, GPU-fence hold drain, non-parallel compile grace floor, and far-distance-only indoor house detail LOD (zero pixel change on settled stills; verified across desktop Retina + 4 real BrowserStack devices).

- **Zero-raymarch `intro.tilt` + `gl.fenceSync` GPU drain** (`peaksShader.js`, `MistCanvas.jsx`): during `intro.tilt`, camera position and FOV are constant (pure pitch rotation `52° → 0°`) and every mountain pixel stays strictly inside the landed `0°` frustum. Marched the landed `0°` mountain G-buffer once during `intro.hold` (with `1`-band/frame `outer` bake pacing on touch so Adreno never queues multi-second backlogs), waited asynchronously on a non-blocking `gl.fenceSync` + `clientWaitSync(0)` GPU drain before starting the tilt clock (and disabled `canThrottleRest` during `intro.hold`), then reprojected the landed G-buffer via exact pitch homography (`uGeoTilt` in `readG`) across the 2.2 s tilt — skipping `peaks-coarse`, `peaks-geo`, and `peaks-hor` completely during tilt (with `0.5×` offscreen `peaks-lit` scaling only on ultra-slow GPUs where GPU bake+march time exceeds `2.5 s`). Verified: **Desktop Retina `1440×900@2`** `71.5/70.3 → 120.0 fps` (`0` frames > 20 ms, worst frame `60 → 9.4 ms`); **iPhone 13** `58.1 (max 85 ms) → 60.0 fps` (`0` frames > 20 ms, max `19 ms`); **Pixel 10** `36.9 → 56.1 fps` (+52%, `>20 ms` `30 → 8`); **Tab A9+** `1.8 (p50 629, max 871 ms) → 9.1 fps` (5.1×, `p50 122.5`, max `179 ms`, `-79%`); **Moto G71** `1.5 (p50 618, max 1,771 ms) → 5.9 fps` (4×, `p50 50.2 ms`, max `653 ms`).
- **Non-parallel compile grace floor `500 → 650 ms`** (`passPreparation.js`, `pass-preparation-test.mjs`): raised `createCompilePacer`'s initial/min idle grace while keeping TCP slow-start `1 → 3` slots + `rAF` stall backoff, eliminating **Pixel 10**'s `1,181 ms` opening long task (`1,181 → 0 ms`) while holding **Moto G71** at `52.6 fps / 0 ms LT` and **Tab A9+** at `78.7 fps / 0 ms LT`.
- **Far-distance-only indoor house detail LOD** (`houseLights.js`, `MistCanvas.jsx`): when actively scrolling on struggling GPUs (`motionTier ≥ 1`) **and** more than `40 m` from the house center (`> 25 m` from the front glass wall, where indoor decor is sub-pixel behind glass), `houseRanges` skips wholly-indoor non-lamp clutter runs (books, ceramics, cushions, indoor stems; `~135k–205k` tris/frame across depth+color) while keeping 100% of the exterior shell, glass, terrace, pool, and glowing lamps — and restoring 100% of all runs up close (`≤ 40 m`) and at rest so nothing can pop in near windows.
- **Measured and scrapped**: zero-copy glass overlay FBO (`glass.overFbo` + `bloom.composite`, which regressed iPhone 13 `climbHouse` `27.4 → 26.0 fps` due to doubled full-screen bloom texture bandwidth) and moving grass blade halving (`uStep = 2`, dropped to keep full meadow density with zero pop-in).
- **Checked**: `test:adaptive` 14/14, `test:unit` 100/100, `pass-preparation-test` 19/19, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, 12 scripts), `screen` 4/4, `intro` 4/4 (`120.0 fps`, `0` frames > 20 ms, worst frame `9.4 ms`), 6/6 house/pool stills vs live `abgupta.me` bit-exact (`mean=0.0000, p99=0, max=0, changed=0`), and BrowserStack verification on Moto G71, Tab A9+, iPhone 13, and Pixel 10.

## 0.6.43 — 2026-12-15

Universal GPU-adaptive opening, intro, and scroll performance pass (zero pixel change on settled frames; verified live across 5 BrowserStack phones spanning budget, mid, mid-high, flagship, and iOS including 2 unseen GPUs).

- **GPU-agnostic TCP slow-start shader compile pacer & staggered `peaksFar`** (`passPreparation.js`, `MistCanvas.jsx`, `pass-preparation-test.mjs`): replaced GPU-name-based compile slot/grace branching with `createCompilePacer` (starts `!extParallel` at `1` in-flight slot so slow GPU drivers never jam Chrome's compositor process with 2–3 simultaneous cold shaders, ramps `1 → 2 → 3` slots at `600 ms` grace when links finish cleanly, and immediately backs off to `1` slot + higher grace on either a blocking `LINK_STATUS` query or a `≥ 150 ms` `rAF` stall while compiling) and gated `peaksFar`'s `behind`/`geoFar` launches on `canStartCompile()`. Verified on BrowserStack: **Moto G71** `rest.opening 15.6/2957 (4,164 ms LT) → 52.2 fps / 99%@60Hz / 0 ms LT`, **Galaxy S21** `59.6 fps / 100%@60Hz / 0 ms LT`, **iPhone 13** `46.7 → 55.8 fps`, **OnePlus 12R** (unseen Adreno 740) `77.0–79.8 fps`, **Pixel 8** (unseen Mali-G715) `49.7–53.1 fps`.
- **Hidden `1×1` `peaks-lit` PSO warm-up during `intro.hold`** (`MistCanvas.jsx`): draws one scissored pixel of `P.direct || P.all` while the canvas stays hidden behind the CSS sky backdrop once `peaksShown` is true, eliminating the synchronous frame-1 driver PSO compile stall on `intro.tilt` (**Moto G71** `1.9/1403 → 5.4/267 ms` / `2.8× FPS`, `-81%` worst frame; **Galaxy S21** `max 134 → 33.6 ms` / `-75%`).
- **Letterbox vertical frustum culling** (`deskCamera.js`, `bloom.js`, `MistCanvas.jsx`): added optional `yPad` vertical plane culling to `boxSeen()` and applied it during active letterboxed scrolls across grass, flowers, trees, house depth/solid/leaves, glass (`winSeen`/`railSeen`/`waterVis` + vertically clipped `copyFrame`), pool reflection (`mirrorRect` clamp + `caustics` flag disabled on mirrored above-pool passes), and `bloom-add` scissor (`0` change when settled).
- **Spike-guarded adaptive motion `frameScale` & scroll leaf/mirror/caustics pacing** (`MistCanvas.jsx`): added a moving-only frame-time EMA with spike clamping (`≤ 250 ms`) and 1-tier-at-a-time sustained hysteresis (`1.0 / 0.84 / 0.72 / 0.55` across `aoPass.frame` and `deskFrameTarget`) so fast GPUs stay at native `1.0×` (**OnePlus 12R** `frameScale = 1.0`, `p50 11.1 ms`), mid GPUs step lightly to `0.84×` (**Pixel 8** `frameScale = 0.84`, `p50 16.7 ms`), and struggling GPUs step smoothly to `0.72×`/`0.55×`, snapping straight back to bit-exact `1.0×` at rest; skipped 22k invisible houseplant leaf instances during mirror/struggling-GPU scroll, and paced touch pool reflection & caustics (`15 Hz` on `motionTier ≥ 2`) while moving. Verified on BrowserStack: **Moto G71** `flight 7.6 → 10.1` (+33%), `deskToScreen 16.1 → 23.6` (+47%), `climb 7.5 → 13.2` (+76%), `climbHouse 5.9 → 10.1` (+71%), `climbAlt 8.7 → 15.1` (+74%), `whole 7.0 → 9.8` (+40%); **Galaxy S21** `climb 31.1 → 39.2` (+26%), `climbHouse 38.3 → 47.2` (+23%), `climbAlt 32.7 → 45.7` (+40%), `whole 43.5 → 51.6` (+19%, heat `7.1% → 1.7%`); **iPhone 13** `flight 45.0 → 49.4` (+10%), `climb 23.1 → 32.1` (+39%), `climbHouse 21.1 → 29.2` (+38%), `climbAlt 22.1 → 29.0` (+31%), `whole 39.2 → 43.3` (+10%).
- **Checked**: `test:adaptive` 14/14, `test:unit` 100/100, `pass-preparation-test` 19/19, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, 12 scripts), `screen` 4/4 (`laptop 8.7–9/s`, `duo 3.7/s`), `intro` 4/4 (portrait `119.5 fps`, `0` frames > 20 ms), 6/6 house/pool stills vs live `abgupta.me` bit-exact (`mean=0.0000, p99=0, max=0, changed=0`), and 5 real BrowserStack phones via `browserstack-local`.

## 0.6.42 — 2026-12-15

Surgical real-phone regression fixes from `profile-0.6.41-night.json` (zero pixel change on settled frames). Keeps the `0.6.40` wins (Pixel 10 `rest.opening` `36.1/1511 → 60.3/17`, `1,719 → 0 ms` long tasks; OnePlus 11R `61.2 → 87.4 fps`; S25 `277 → 0 ms` long tasks; off-thread `underIndices` cutting Tab A9+ `meshReady` `10.9 → 2.2 s` and Moto G71 `6.4 → 3.6 s`) while undoing the budget-GPU and Mali-G78 regressions.

- **Tiered `!extParallel` shader compile budget** (`MistCanvas.jsx`): live BrowserStack Moto G71 repro confirmed cold-load `rest.opening` stalls (`2.4 fps / 2,924 ms` long tasks on `0.6.41`, `45.9 fps` warm) when queuing 3 compiles with a `600 ms` grace window on budget driver queues. Kept `3` compile slots + `600 ms` grace on flagship/standard phones (Pixel 10, OnePlus 11R, S25, Pixel 7) and restored `2` slots + `200 ms` grace on `budgetGpu` (`Adreno 619` / `Mali-G5x`: Moto G71, Tab A9+, Galaxy M32).
- **Reverted `copyFrame()` `gl.blitFramebuffer` → `gl.copyTexSubImage2D`** (`MistCanvas.jsx`): removed `glass.copyFbo` and mid-frame `DRAW_FRAMEBUFFER` blits (`0 → 0.8–0.9 blits/draw` in `0.6.41`), which regressed Mali-G78 on Galaxy S21 (`climb 35.8 → 27.1 fps`, `climbHouse 42.7/50 → 38.1/167`, `climbAlt 47.1 → 39.7`) and doubled iPhone 13's `climbHouse` worst frame (`74 → 131 ms`) with no FPS gain.
- **Reverted `budgetGpu` `1`-band `intro.hold` bake cap** (`MistCanvas.jsx`): restored `touchDevice ? 3 : 18` bands/frame during `intro.hold` after `introDebug` showed `bakeStep` dropping `18 → 5` on Galaxy M32 (`intro 26.5/431 → 21.8/762`) and `15 → 11` on Tab A9+, spilling unbaked bands into `rest.opening`.
- **Simplified caustics scroll skip** (`MistCanvas.jsx`): dropped the `15 Hz` touch climb timer (showed no climb gain on any phone) while keeping the pure-win `poolClipped` letterbox `slopeOnly` skip.
- **Checked**: `test:adaptive` 14/14, `test:unit` 98/98, `pass-preparation-test` 17/17, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, 12 scripts), `screen` 4/4 (`laptop 8.3–9.3/s`, `duo 3.7/s`), `intro` 4/4 (hold 420–425 ms, portrait 119.5–120 fps, max 9.4–16.9 ms), and 6/6 house/pool stills vs live `abgupta.me` bit-exact (`mean=0.0000, p99=0, max=0, changed=0`).

## 0.6.41 — 2026-12-15

The Duo's split view and home bar, the Terminal, and fixes to scrolling and switching on the OS. Pushed without `qa`, on the owner's call.

- **Split view on the Duo** (`splitStore.js`, `DuoSplit.jsx`, `MacDesktop.jsx`): opening a second app puts it on the other side of the fold; with two split, a third replaces the side not in use. The divider drags anywhere (each side keeps 28 mm), the windows following it frame by frame; pulled to within 14 mm of an edge, that side's app closes on release, its half darkened while dragged. A tap pairs the two (opening either opens both, the divider where it was left) or unpairs them. ↑/↓ move it from the keyboard, Shift+↑/↓ close a side.
- **The home bar** (`DuoSplit.jsx`): under any open app on the Duo; a swipe up puts every app away.
- **No flash switching apps** (`MacDesktop.jsx`, `Window.jsx`): a window wholly covered by one above is hidden (`visibility`, still mounted, so a framed site or a draft keeps its state). The front window stays on the WebGL glass instead of flipping to CSS, which showed the bare wallpaper for a frame on every switch.
- **Scrolls on the OS stay on the OS** (`Window.jsx`, `Window.module.css`, `osLive.js`): a wheel or trackpad over an app scrolls its content or nothing, never gliding the page to the house (windows are `data-owns-scroll`); a framed site in an app not in use takes no touches, so the first touch lands on the OS; and on a touch screen the page doesn't scroll natively while a device's OS takes touches (`overflow: hidden` on the root; the glide still moves it), as a swipe inside a framed site with nothing left to scroll was handed on to the page. A swipe past the end of a site in the focused app may still reach the page.
- **Control Centre on the Duo** (`ControlCentre.module.css`): toggles that are on stay gold over an app; the Duo's clear stand-ins had outranked the on state.
- **The Duo's clock** (`MenuBar.module.css`): its pill padded clear of the digits.
- **The Terminal** (`TerminalApp.jsx`, `appMenus.js`, `appControls.js`): a home folder built from `app/site.js` and `browserSites.mjs` (about, résumé, skills, contact, a file per project, a locked `secrets/`); `ls`, `cd`, `cat`, `tree`, `grep`, `find`, `open` (apps, projects in the Browser, GitHub and LinkedIn in a new tab), `copy`, `hire`, `links`, `man`, `history`, `!!`/`!n`, `fetch`, `uptime`; Tab completion, ↑/↓ history, ⌘K clears; its own Shell, Edit, View, Window and Help menus. Apps open from inside another through `launchApp` (`appControls.js`), so the Duo's layout and split view apply. Its eggs are in `EasterEggs.md`.
- **Checked**: on `/duo` and `/mac` in Chromium (dev server): split, pair, home, reopen paired, divider drags and closing either side; the Terminal's commands and `open mail`; no console errors. Not checked: `qa`, a production build, real phones.

## 0.6.40 — 2026-12-15

Probe-backed real-phone optimization pass (zero pixel change on settled frames).

- **Android `!extParallel` compile window & concurrency** (`MistCanvas.jsx`): live BrowserStack probes confirmed `KHR_parallel_shader_compile` is absent on Pixel 10 (PowerVR), Galaxy S21 (Mali-G78), and Pixel 7 (Mali-G710), with 9 Pixel 10 `LINK_STATUS` stalls of `82–461 ms` right after `0.6.39`'s `200 ms` grace window. Raised the idle non-parallel `minAgeMs` grace window to `600 ms` and allowed `3` overlapping in-flight compiles (`wait = true` still bypasses immediately on early scroll).
- **Off-thread underwater-tile index filtering** (`houseWorker.js`, `MistCanvas.jsx`): moved the `1.55M`-index underwater pool-tile scan out of `houseProgram()` on the main thread into `houseWorker.js` (`buildUnderIndices`, transferred zero-copy; main-thread fallback retained).
- **Hardware `blitFramebuffer` glass copy & dedicated `mirrorUbo`** (`MistCanvas.jsx`): attached a cached `glass.copyFbo` to `glass.tex` and replaced `gl.copyTexSubImage2D` with `gl.blitFramebuffer` when drawing into `frameInTarget` (with letterbox scissor handled without `gl.isEnabled` queries), and allocated a dedicated `house.mirrorUbo` so `drawPoolReflection` and `drawHouse` never orphan/overwrite the same `UNIFORM_BUFFER` twice per frame.
- **Caustics letterbox skip & `15 Hz` touch climb-scroll pacing** (`poolWater.js`, `MistCanvas.jsx`): added `slopeOnly` mode to `water.caustics()` so the 1-triangle `slopeTex` stays live on every water step while skipping the 448k-triangle caustics refraction pass when the pool sits under active letterbox bars and pacing it to `15 Hz` during active touch climb scrolls (full 30 Hz touch / 60 Hz desktop at rest, `frozen`, and `orbit`).
- **Budget GPU `intro.hold` bake cap** (`MistCanvas.jsx`): capped `peaksBakeStep` `intro.hold` batching from `3` down to `1` band/frame on `budgetGpu` (Adreno 619 / Mali-G52) to prevent `1.4–1.6 s` intro frames on Moto G71 and Tab A9+.
- **Checked**: `test:adaptive` 14/14, `test:unit` 98/98, `pass-preparation-test` 17/17, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, 12 scripts), `screen` 4/4 (`laptop 9/s`, `duo 3.7–4/s`), `intro` 4/4 (worst tilt 42.1 ms, portrait 120 fps, max 9.3–9.4 ms), and 6/6 house/pool stills vs live `v0.6.39` bit-exact (`mean=0.0000, p99=0, max=0, changed=0`).

## 0.6.39 — 2026-12-14

Real-device polish, Adreno 830 terrain fix and OS drag smoothness pass.

- **Apple Metal `invalidateFramebuffer` auto-disable** (`MistCanvas.jsx`, `bloom.js`, `poolWater.js`, `wallpaperShader.js`, `glassShader.js`): disabled `gl.invalidateFramebuffer` when the WebGL renderer matches `/Apple/i` (unless overridden by `?invalidate=1`). Apple Metal / ANGLE tracks TBDR load/store actions natively, and explicit invalidations split Metal render passes (verified on BrowserStack iPhone 15 `climbHouse`: `22.6 → 34.6 fps` / `+53%`, max frame `595 → 58 ms` / `-90%`, `0` changed pixels). Note: `/Apple/i` also matches macOS Chrome's `ANGLE (Apple, ANGLE Metal Renderer…)` string, so this applies to M4 perf baselines as well (`0` pixel diff verified on M4: `inv=0 vs inv=1` = `0` changed pixels).
- **Non-parallel shader compile pacing** (`passPreparation.js`, `MistCanvas.jsx`, `pass-preparation-test.mjs`): live Pixel 7 Android Chrome probing confirmed `KHR_parallel_shader_compile` is absent (`extParallel === null`), causing `countInFlight()` inside `kickDeskCompiles()`/`kickHouseCompiles()` to query `LINK_STATUS` synchronously right after `gl.linkProgram()` and chain every queued shader into `1.2–1.7 s` `rest.opening` long tasks. Recorded `handle.startedAt`, passed `minAgeMs = 200` to `pollPassProgram()` so Chrome's GPU process compiles/links in the background before idle checks, and capped idle non-parallel `LINK_STATUS` queries to at most one per `32 ms` (bypassed immediately when `wait = true` for required draws).
- **Adreno 830 mountain vertical cliff fix** (`peaksShader.js`, `peaks.js`): kept lattice corner offsets in integer `ivec2` arithmetic before float conversion in `noise()` and `rimNoise()`. On Qualcomm Adreno 830 (Galaxy S25), the compiler FMA-distributed `(i + vec2(1, 0)) * vec2(123.34, 456.21)` into `i * 123.34 + 123.34`, whose 1-ULP difference `hash()` amplified into `0.75490` vs `0.83228` and a 132 m vertical cliff down the hero peak at `p.x = 392 m` (verified seamless on S25: `0.83228 === 0.83228`, `0.43977 → 0.43978`, and `0` diff in `PEAKS_BAKE_FS` on M4).
- **Smooth laptop/Duo window & slider dragging** (`glassStore.js`, `Window.jsx`, `Window.module.css`, `ControlCentre.jsx`, `ControlCentre.module.css`, `MacDesktop.jsx`, `MacDesktop.module.css`, `MenuBar.jsx`, `MacStandaloneCanvas.jsx`, `MistCanvas.jsx`):
  - Added pure-JS `setGlassDragOffset` / `setGlassLiveBox` fast-path so active window drags and resizes update cached pane boxes without calling `beginLayoutReads()` (never lifting `.screen`'s `matrix3d` or re-rasterizing the GPU layer per frame; verified `layoutReads: 0` across 25 drag steps).
  - Added `setOsDragging` (with unmount cleanup in both `Window` and `ControlCentre` sliders) to freeze wallpaper pointer tilt during active drags, keeping wallpaper redraws paced (`wpDraws: 8` vs `30–77` before), plus rAF-coalesced drag/resize moves, pre-cached `siblingBoxes` during resize, and `will-change: transform` on `[data-dragging]`.
  - Cached slider `offsetWidth` once on `pointerdown` and switched Control Centre `.wash` from `width` animation to GPU-composited `transform: scaleX(var(--v))` + `.washEdge` `translate3d(...)` hairline (`layoutReads: 0`, `wpDraws: 5`).
  - Replaced root `--os-dim` CSS variable on `.screen::after` with a dedicated leaf `[data-dim-veil]` element mutated via `style.opacity` so dragging Display brightness never triggers root custom-property recalculation across the OS.
- **Instant Duo/laptop window open** (`MacDesktop.jsx`): called `loadWindow()` immediately in `useEffect` on `MacDesktop` mount (which already waits until the device screen wakes) instead of waiting up to 4 s behind `requestIdleCallback`, fixing Duo dock taps updating only the menu bar until scrolling away.
- **Checked**: `test:adaptive` 14/14, `test:unit` 98/98, `pass-preparation-test` 17/17, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, 12 scripts), `screen` 4/4 (`laptop 8.7–9.3/s`, `duo 3.7/s`), `intro` 4/4 (hold 411–419 ms, portrait 119.5–120 fps), `parity` 47/47 (`worst mean 0.00, p99 0`), `switch` 6/6 GL, M4 `inv=0 vs inv=1` bit-exact (`0` changed pixels), and Playwright drag smoothness verification (`0` `layoutReads` during window & slider drags, Duo open `352 ms`).

## 0.6.38 — 2026-12-14

Real-phone GPU, rest-throttling and opening-stall optimization pass (zero pixel change on settled frames).

- **Rest throttling off the desk** (`MistCanvas.jsx`): gated `screenFading` and `screenGlassDirty` in `canThrottleRest`, the draw guard and the rAF keepalive on `deskSeen && !noLaptop`, and cleared them in `releaseDeviceScreen`/`disposeDeviceScreen`. Fixes the bug observed in `profile-0.6.36-night.json` where 5/6 phones had `rest.can = false, nap = 0` at `house` and `pool` rest (verified live on portrait `393×852@2`: `rest.can = true`, `nap = 29–31 ms`).
- **Device screen wallpaper/glass decoupling & scroll pacing** (`MistCanvas.jsx`, `glassShader.js`, `wallpaperShader.js`): tracked `screenWpLast` separately from `screenLast` so glass-only updates (`screenUi` fade, hover, Control Centre) reuse `screenGlass.target` without re-running 4× MSAA HDR ribbons, bloom, tonemap or glass mipmaps (`mipmap = false` once generated); paced glacial wallpaper drift (`uTime * 0.13`) to `restScreenHz` (`4 Hz` Duo / `10 Hz` laptop) during camera scrolls too (verified `deskToScreen` scroll `screenRedraws` dropped to `3.7/s`, -94%); added `gl.invalidateFramebuffer` on offscreen wallpaper/glass FBOs before full overwrites/blits.
- **Touch pool water/caustics scroll pacing & FBO invalidation** (`MistCanvas.jsx`, `poolWater.js`): applied the `30 Hz` `waterRestDt` touch pacing during `climb` / `climbHouse` scrolls (not when `frozen` or mid-switch), halving 448k-triangle caustics work on 60–90 Hz phones; added `gl.invalidateFramebuffer` in `poolWater.js` (`pass()` ping-pong and `caus.fbo`) and `MistCanvas.jsx` (`peaksKept.fbo`).
- **Opening PSO warm-up splitting & compile pipelining** (`MistCanvas.jsx`): split `warmDeskPipelines` and `warmHousePipelines` to 1 shader/VAO PSO per idle turn (breaking multi-PSO Android ANGLE/Vulkan long tasks at `rest.opening`), and added `kickDeskCompiles()` / `kickHouseCompiles()` to keep `canStartCompile()` slots (`2` mobile / `3` desktop) filled in scroll approach order.
- **House draw-call coalescing & light culling** (`MistCanvas.jsx`, `houseShader.js`): coalesced contiguous same-program runs in `drawSolid` (variant path) and early-rejected outdoor front-room lamps against the front glass opening before fetching `L_K`/`L_W` (UBO path only; `HOUSE_LIGHT_GLSL` and `LIGHTMAP_BAKED.glslKey` unchanged).
- **Checked**: `test:adaptive` 14/14, `test:unit` 96/96, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, 12 scripts), `screen` 4/4, `intro` 4/4 (hold 415–744 ms), `parity` 47/47, `switch` 6/6 GL (11/12 overall, 1 untouched `layers` jitter frame), GL vs live `v0.6.37` (`abgupta.me`) 23/23 (`mean 0.00, p99 0`) and 6/6 house/pool stills bit-exact (`0` changed pixels).

## 0.6.37 — 2026-12-14

More for search to read: the résumé's public facts. Pushed without `qa`, on the owner's call.

- `app/site.js` holds the facts from the owner's résumé (September 2026), public ones only (never the phone or the personal address): VIT Vellore, B.Tech CSE (CSE Core), batch of 2029; Mumbai; the Motilal Oswal frontend internship; the DSA platform, the Innohack portal and CashFlow 5.0; hackathon placings and awards; skills; LinkedIn.
- The page's HTML gains About, Experience, More work, Hackathons and awards, and Skills; the JSON-LD's Person gains `homeLocation`, `alumniOf`, `hasCredential`, `knowsAbout`, `award`, `hasOccupation` and LinkedIn in `sameAs` (and a `rel="me"` link); `llms.txt` the same sections.
- The title is "Abhinav Gupta (AbG) — Software engineer · Next.js, React & WebGL"; the description (151 characters) names Mumbai and VIT Vellore. Build and hygiene pass.

## 0.6.36 — 2026-12-14

Zero-pixel-diff optimization pass across the lightmap wire format, opening shader startup, OS screen loading and caching.

- **Lightmap `LMB3` (`R11F_G11F_B10F`) encoding** (`houseBlob.js`, `lightmap-bake.mjs`, `lightmap-cache-test.mjs`, `public/lightmap/lightmap.bin.gz`): encodes the shipped lightmap directly in its 11/11/10-bit GPU upload domain with 2D planar prediction and 1-byte escaped residuals, cutting `lightmap.bin.gz` from 541.9 KB to 278.9 KB (-48.5%, -263 KB) and uncompressed memory from 3.94 MB to 1.97 MB with 0 / 1,048,576 mismatched `Uint32` texels.
- **Opening shader startup & per-frame work** (`MistCanvas.jsx`, `mistShader.js`): the 2D mist fallback shader (`ensureMistProg`, with `layout(location = 0) in vec2 aPos;`) compiles lazily only when 2D actually draws instead of blocking mount on 3D loads; `peaksPrograms()` polls non-blocking via `KHR_parallel_shader_compile` during `intro.hold` and overlaps `peaksBakeStep` once `bake` links, guarded to at most one bake step per frame (`peaksBakeFrame`); removed per-frame `.join()` string allocation in `peaksConstsStep()` and duplicate `walker.live()` calls in `frame()`.
- **Device- and descent-gated OS screen loading** (`AtmosphereField.jsx`, `LaptopScreen.jsx`, `DuoScreen.jsx`): neither screen chunk mounts at scroll 0; once the descent starts, only the active viewport's screen (`LaptopScreen` on landscape, `DuoScreen` on portrait) mounts and immediately prefetches `MacDesktop` ahead of desk arrival.
- **Caching, worker and React wins** (`next.config.mjs`, `app/api/github/route.js`, `houseWorker.js`, `MacDesktop.jsx`, `BrowserApp.jsx`): fixed `:path*` → `:path+` static cache rules so `/house` 404 is no longer cached `immutable` for a year; disabled `X-Powered-By`; added `Cache-Control: public, max-age=300, s-maxage=600, stale-while-revalidate=3600` to `/api/github`; aborted redundant shipped lightmap fetch/decode in `houseWorker.js` on IndexedDB hit; deduplicated `<link rel="preconnect">` in `MacDesktop.jsx` and deferred them until house readiness settles; scoped `BrowserApp.jsx`'s `setControls` effect to `[tabs, active, history, showBar]`.
- **Measured and kept unchanged**: `glassStore.js` transform-lift layout reads measured 0.031–0.033 ms/call with exact sub-pixel boxes vs 0.259–0.275 ms/call (8× slower) and 0.5–46.5 px error for `offsetParent` + `DOMMatrix`; intro/moon JPEGs stayed JPEG (lossless WebP was 2.8–9× larger, lossy changed pixels); `rangaayan.png` stayed PNG for the iOS 13 floor; Brotli static `.br` deferred pending preview-deploy verification against Vercel edge compression.
- **Checked**: `test:adaptive` 14/14, `test:unit` 96/96, production build + `hygiene` 31/31, `startup` passed (154.4 KB gz first-load, desk 0.0 s after intro, house 0.3 s after first scroll), `screen` 4/4, `intro` 4/4 (hold 486–584 ms), `parity` 47/47 (`worst mean 0.00, p99 0`), `switch` 6/6 GL (11/12 overall, 1 untouched `layers` jitter frame).

## 0.6.35 — 2026-12-14

Windows fit the screen, and the dock stops flickering. Pushed without `qa`, on the owner's call.

- A window is drawn inside the screen it's on (`boxIn`, `windowStore.js`): one opened at the laptop's size (Mail, say) no longer runs off the Duo's narrower screen. Too big, it shrinks and moves fully into view; one that fits keeps the drag's limits, so it may still hang off a side. Dragging and resizing start from the box you see.
- The dock's icons are drawn once at their largest and scaled down by `transform` instead of resized (`Dock.module.css`). Resizing redrew each SVG every frame of the swell, and Chrome's redraws flickered between two versions of a tile's gradient, plainest on Photos. Recorded frame by frame on a production build: 16 of 16 frames steady, from flickering before.

## 0.6.34 — 2026-12-14

An app opens with its content. Pushed without `qa`, on the owner's call.

- The windows' code (every app's body ships with it) is fetched in idle
  time once the OS is up, so an app's content no longer appears a beat
  after its glass on the first open.
- The Browser's favicons are decoded as well as fetched, and a connection
  (DNS, TLS) is opened to each framed project, so a site starts loading
  sooner. How long a site then takes is its own host's (a sleeping free
  tier wakes on the first visit).
- Control Centre's Display and Sound sliders and the song's title use the
  OS's ink over an app on the laptop as on the Duo; white was unreadable
  on a light page.
- Checked: production build, no console errors, all eight preconnects
  made after the OS came up.

## 0.6.33 — 2026-12-10

The Browser opens with its icons. Pushed without `qa`, on the owner's call.

- **Icons fetched ahead** (`MacDesktop.jsx`): the start page's and the
  bookmarks bar's nine favicons only started loading when the Browser
  opened, so it showed blank tiles for a beat. Once the OS is up they're
  fetched in idle time (`requestIdleCallback`, a timeout where there's
  none); on a production build all nine load before the Browser is opened,
  with no console errors.
- **Kept a day** (`next.config.mjs`): `/browser/*` was served with
  `max-age=0, must-revalidate`, so every open asked again. It's now cached
  like the moon and the intro's skies (a day, a week stale while it
  revalidates).

## 0.6.32 — 2026-12-10

Swipes on the device's OS stay in it, and the site is set up for search.
Pushed without `qa`, on the owner's call.

- **Touches on the OS are the OS's** (`SmoothScroll.jsx`): on a phone, a
  swipe down from the Duo's top right for Control Centre (or the left, for
  Notification Centre), or a swipe through an app, glided the page on to
  the house. A touch that starts on the device's screen (`[data-screen]`)
  now belongs to the OS, as a framed site's does (`0.6.26`): it scrolls an
  app's own box if that can still scroll that way, and otherwise the page
  holds still; a scroll inside the OS doesn't chain out at a box's end
  (`overscroll-behavior: contain`). Off the device (the grass, the desk),
  swipes glide as before. Checked at the desk in phone emulation with real
  touch events: the swipe down opened Control Centre and the page held
  (4345 before and after), swipes up and down the wallpaper held, a swipe
  up on the grass glided on (4345 → 8419).
- **Search** (`app/site.js`, `layout.jsx`, `page.jsx`, `llms.txt`):
  - The title carries the role ("Abhinav Gupta — Software engineer"); the
    description says what the site is, in 154 characters.
  - Search engines may show the full snippet and a large image
    (`max-snippet:-1`, `max-image-preview:large`).
  - Open Graph's type is `profile` (first and last name, the GitHub
    username); `rel="me"` names the GitHub profile.
  - The JSON-LD adds a `ProfilePage` about the `Person` (now with the
    public email and given and family names) and the projects as an
    `ItemList` of `CreativeWork`s by them.
  - The page's own HTML lists what was only inside the OS: each project,
    linked, with its line; GitHub; the contact address. Visually hidden,
    out of the Tab order (they can't be seen), and the same list the
    Browser shows: `PROJECTS` in `site.js` comes from `browserSites.mjs`,
    and llms.txt and the JSON-LD read it too, so none of them drift.
  - Hygiene passes on the production build.

## 0.6.31 — 2026-12-10

The Duo's OS draws whole on Android, its Control Centre grows out of the
status ring, and the time sits evenly in the corner. Pushed without `qa`,
on the owner's call.

- **Control Centre out of the ring** (`ControlCentre.jsx`, `useDuoMorph`):
  on the Duo it opens as a phone's status bar opens into its Control
  Centre. The Wi-Fi glyph grows into the Wi-Fi card (the card from about
  the glyph's height, its glass with it; the glyph held at the ring's size
  by a counter-scale, so the handoff is seamless), the ring's four dots
  turn into signal bars in a new status row ("5G"), and the ring opens out
  into a battery (a circle in the ring's colour stretching into the pill,
  its charge and percentage filling in). The rest fades in behind, the
  cards' glass held back until their contents arrive. Closing folds it all
  back into the ring: Control Centre stays mounted for the fold
  (`DUO_MORPH_MS`, 420 ms, in `panelStore.js`), worked out in the same
  render as the close so the ring never flashes first, and the dock and the
  app's blur wait for it. Web Animations only, measured in the screen's own
  pixels (`beginLayoutReads`); none with Reduce Motion. The ring's button
  no longer lights up while Control Centre has its parts.
- **The time in the corner** (`MenuBar.module.css`): its digits were 2 mm
  below the top edge and 1.4 mm from the 6.6 mm corner's curve, but 4.4 mm
  in from the side. The column moves down 2.4 mm: the digits' ink now sits
  4.4 mm from the top and about as far from the side (4.0–4.4 mm as the
  digits change; it's centred on the ring), 3.2 mm clear of the curve.

- **The bug:** on Chrome for Android (the owner's phone, and a Galaxy S21
  and Pixel 7 on BrowserStack) half the Duo's OS, or all of it, went blank:
  the time, the status ring and the dock's top icons gone above a sharp line
  near the fold, while the WebGL wallpaper and glass drew. The line sat on
  a raster tile row (about 570 device pixels), and moved or spread over
  time. Desktop Chromium and the laptop's OS were never affected.
- **The cause:** CSS backdrop filters inside the Duo's perspective
  (`matrix3d`) layer, even at opacity 0: the dock's nine hover labels at
  rest, and Control Centre's and Notification Centre's tiles over an app.
  Taking them out brought the layer back whole on both phones; a forced
  repaint, removing the clip, an affine transform or a `perspective`
  parent didn't.
- **The fix** (`MacDesktop.module.css`): no backdrop filters anywhere in
  the Duo's OS (`.screen[data-duo]`). The dock's labels go solid (a phone
  has no hover). Over an app, Control Centre and Notification Centre now
  blur the app itself behind them, as a phone does (`data-behind`, a plain
  `filter`, driven by `panelStore`), under their clear tiles. The laptop
  keeps its backdrop filters.
- Checked on a Galaxy S21 and a Pixel 7 against a production build (the
  home screen at 5 s and 35 s, Mail open, Control Centre over it at once and
  after 25 s, Notification Centre): whole on both. The morph checked frame
  by frame on `/duo` (Chromium, opening and closing), then on both phones
  on the desk's Duo (Control Centre opened and closed: the bars and the
  battery in, the ring back after). Unit (96/96), adaptive (14/14) and
  hygiene pass.

## 0.6.30 — 2026-12-10

The iPhone Duo runs the OS. Pushed without `qa`, on the owner's call.

- **The laptop's OS on the Duo, in its own layout** (`MacDesktop duo`, laid
  on by `components/mac/DuoScreen.jsx` as `LaptopScreen.jsx` lays the
  laptop's; `/duo` in development). The same menu bar, Control and
  Notification Centres, glass dock, windows and apps, in the Duo's own
  millimetres (its inner screen 111 × 157.9 mm, 626 points wide):
  - The right edge is one column, as on the Duo: the time, the status ring
    as wide as the dock, then the dock standing upright (no magnifying; the
    names to its left). Apps open full screen left of it, so the dock stays.
  - The status ring is the Duo's one icon: the battery an arc over the top
    and sides, Wi-Fi inside, four cellular dots closing it at the bottom;
    red when low, yellow with Reduce Motion, green while charging. Seven
    quick taps still overclock it.
  - The menu bar carries only the open app's menus, three inline and the
    rest behind ⋯; nothing at home, which is the wallpaper and the dock.
    A swipe down from its left half opens Notification Centre (on the
    left), from its right half Control Centre; the dock steps aside while
    either is open.
  - No camera cutout: the island shows only for a peek or an activity.
- **The Duo's own wallpaper:** the same five ribbons, recomposed for its tall
  frame (`RIBBONS_TALL` in `wallpaperShader.js`; frames under 0.9:1 keep
  their true aspect) instead of the laptop's squeezed.
- **Real glass on the Duo:** the WebGL glass pass now runs for the Duo's
  screen too (it was the laptop's only). Over a full-screen app, where it
  can't see, Control and Notification Centres use clear CSS glass on the Duo
  (a light tint, the app saturated through it, a lit rim) instead of the
  laptop's frost; the laptop's panels are unchanged.
- **The OS shows once the Duo is open:** its corners come from
  `duoScreenQuad` (`screenSpot.js`), following its turn and its standing up;
  the OS fades in with the screen's wake over the last of the unfolding (the
  fold under 11°), between desk 0.66 and 0.70, and its code is fetched on
  the way down to the desk.
- **The outer screen shows the wallpaper while the Duo is shut** (the owner's
  call; it was dark): the screen's picture is drawn on portrait frames from
  the top view on, and the outer face is lit by its own `uOuter`.
- **The clock follows the visitor's device**, on the laptop and the Duo: 12- or
  24-hour from their locale (it was always 24-hour); the laptop shows AM/PM
  as macOS does, the Duo leaves it out as a phone's status bar does.
- The apps' menus moved to `components/mac/appMenus.js` (one source for the
  laptop and the Duo); `quadMatrix.js` is shared by both screens;
  `panelStore.js` says which bar panel is open. `npm run hygiene` checks
  `/duo` is 404 in production.
- Checked in the dev server (Chromium, portrait 393×852 and `/duo`, both
  themes, no console errors). Before the push: the production build, unit
  (96/96) and adaptive (14/14) tests and hygiene (with `/duo` a 404) pass;
  `qa` not run, on the owner's call.

## 0.6.29 — 2026-12-10

The dock and menu bar show with the wallpaper at every angle of the lid. Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **One curve** (`MistCanvas.jsx`): the OS's DOM faded as `sm(0.25, 0.85, wake) * sm(0.22, 0.55, facing)` while the wallpaper used `wake`, so at partial angles the wallpaper showed without the dock. It now fades as `wake`, with only a short ramp at the edge (`facing` 0.12 → 0.2, where the quad is culled).
- **Fetched on the way down** (`LaptopScreen.jsx`): the OS's code loads once `desk` passes 0, not when the screen first wakes, so the first opening has no wait for the dock.
- Checked against a production build: `screen` 4/4, `startup` passed (first load unchanged, 154.1 KB gz); at `?desk=0.675`, lid part-open, the wallpaper and dock show together.

## 0.6.28 — 2026-12-10

Real menus for the apps, windows that open from their icons, and a dock that hides over full-screen apps. Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **App menus** (`appControls.js`, `MenuBar.jsx`): an app publishes its state and commands (`setControls`), and the menu bar gives it its own items (`OWN_MENUS`), falling back to the shared ones. The Browser: File (New Tab, Open Location, Open Page in Your Browser, Close Tab), Edit (Copy Address, Copy Page Title, Find a Project), View (Reload, Favourites Bar, Full Screen), History (Back, Forward, Start Page, visited sites, Clear History), Bookmarks (Show Favourites, Open All in Tabs, every project), Window (next/previous tab, the tabs), Help. Mail: File (New Message, Send), Edit (Copy Abhinav's Address, Clear Message), Message (Send, go to a field, Discard), Help (Write from Your Own Mail App: copies the address, then opens `mailto:`). Checked by driving every item in Chromium.
- **Open and close from the icon** (`Window.jsx`, `windowStore.js`): a window grows out of its dock icon and shrinks back into it on close (the Web Animations API; the old CSS open animation held `transform`, which kept transitions from running). A closing window stays in the store, marked `closing`, for the animation (290 ms); its GL glass turns off at once, so the rim leaves with it.
- **Dock auto-hide** (`Dock.jsx`, `MacDesktop.jsx`): while an app is full screen the dock slides below the screen and comes back over the app at the bottom edge; its glass is off while hidden. Full-screen windows reach the screen's bottom gap (`area.fh`).
- **No flash on the menu-bar panels** (`glassStore.js`): glass switches on or off before paint (`useLayoutEffect`), so a panel opened over a full-screen app no longer shows the wallpaper for a frame.
- **Rule** (`CLAUDE.md`): adding a project to the Browser takes the entry, a favicon, its framing, `llms.txt` and the repo's homepage together; every app gets real menus.

## 0.6.27 — 2026-12-10

The Browser in Safari's compact layout, and fixes from using it. Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Compact layout** (`BrowserApp.jsx`): one row: back and forward, the tabs, Start page and new tab. The active tab is the address field, with the site's icon at its left and reload at its right; other tabs shrink to an icon and title. Switching animates the tabs' widths (only flex-grow changes, so it interpolates) and fades their contents; off with reduced motion. Close sits at every tab's left, over its icon, on hover. The favourites bar stays below.
- **Opens zoomed:** an app can open filling the desktop (`size.max`, `windowStore.openApp`); the Browser does.
- **Framed sites own their scroll** (`SmoothScroll.jsx`): a wheel or swipe over a frame, or the Browser's page (`data-owns-scroll`), never carries on into a glide to the house. Checked on the home page: 40 hard wheel ticks over a framed site, the page didn't move.
- **Panels close on any outside click** (`MenuBar.jsx`): inside is now the open panel or a control in the bar, not the bar's empty stretch; captured, so a window can't swallow it; and a click into a framed site (the page losing focus to it) closes it too.
- **More projects:** GridCalc now frames (its own release allows abgupta.me); Sasti Dawai and Brew & Bites added, with favicons designed for both and pushed to their repos. The GitHub page shows a Live link on repos with a homepage and refreshes every ten minutes. `llms.txt` lists them.
- Fixed: a PNG favicon (Rangaayan's) drawn at full size in the address field; the reload arrow drawn as a dot.

## 0.6.26 — 2026-12-10

The OS's first apps: Mail and the Browser. Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Mail** (`components/mac/MailApp.jsx`, `app/api/mail/route.js`): a new message to Abhinav that really sends, through Resend's HTTP API (no SDK), to hello@abgupta.me with the visitor as reply-to. Asks only for an email and a message (name and subject optional), says next to Send what the address is for; nothing is stored. Spam guards with no third party: a honeypot field, a 3 s minimum on the form, a same-origin check and 5 messages per IP an hour (in memory, per instance). Hovering the To chip shows hello@abgupta.me as a mailto link (always shown without hover). Needs `RESEND_API_KEY` (`.env.example`); without it Send says Mail isn't set up. Verified with a real send.
- **Browser** (`components/mac/BrowserApp.jsx`, `browserSites.mjs`): tabs (up to 8, each with its own history; pages stay loaded in the background), back/forward/reload, an address bar, a bookmarks bar and a Favourites start page. Opens the owner's deployed projects live in a sandboxed frame: Gullak, PRO, Product Explorer, FocusFlow and Rangaayan; GridCalc refuses framing (`X-Frame-Options: DENY`) and opens as a card with Open in new tab. GitHub, which refuses framing, is a page of its own: the public repos from GitHub's API (`app/api/github`, cached an hour). Each site's favicon is copied into `public/browser/` (the CSP serves images from `'self'` only). A frame shows a loading veil until it loads; while the pointer is over one, the page's own scroll is locked, so a framed site running out of scroll no longer glides the camera on to the house.
- **CSP:** `frame-src` lists exactly the framed projects' origins, built from `browserSites.mjs` (`'none'` when there are none).
- **Glass in windows:** the address bar and Send are glass drawn in CSS (gold glass for Send). The WebGL glass sees only the wallpaper, so inside a window it read as a hole through the body.
- `llms.txt` lists the projects; the README, PRODUCT.md and ROADMAP note the apps.
- Checked locally: production `next build`; the mail route's guards (422, 403, 429, the honeypot and fill-time paths); a real send; the Browser's tabs, cards, GitHub page and framed sites in Chromium.

## 0.6.25 — 2026-12-08

Redesigned the OS's app and dock icons with dimensional colour SVGs. Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Dimensional app icons** (`components/mac/apps.jsx`): replaced the flat two-tone wireframe glyphs with original layered colour SVGs on continuous squircle silhouettes — translucent luminous-glass tiles for Finder, About, Mail, Notes, Browser and Photos (with a miniature of the site's dusk mountain peaks), brushed anodized aluminum/titanium for Terminal and Settings (10-tooth machined gear), and an open fluted smoked-obsidian & champagne-gold bin for Trash. All gradient/clip IDs are scoped via React `useId()` so simultaneous instances across the Dock, Window placeholders, Dynamic Island and Notifications never collide; shadows use layered geometry rather than SVG `<filter>` passes to keep 120 fps dock magnification free of offscreen filter rasterization.
- **CSS cleanup** (`components/mac/Dock.module.css`, `Window.module.css`, `Notifications.module.css`, `DynamicIsland.module.css`): removed duplicated `.tile` / `.rim` / `.glyph` colour rules (`-95` lines).
- Checked locally: `test:adaptive` (14/14), `test:unit` (96/96), isolated production `next build`, and visual verification on `/mac` in both Night and Day themes (`0` console errors).

## 0.6.24 — 2026-12-08

Adaptive quality reads slow GPUs, and the site's crawler files catch up. Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Adaptive quality** (`adaptiveQuality.js`): only gaps over 1 s are pauses; a slow GPU's 250 ms–1 s frames now count (before, a phone at 2–4 fps never registered as slow). Ten busy frames in a row over 3 refreshes step down at once instead of waiting two 60-frame windows (~24 s at 5 fps); the run resets on any rest, pause or break. The first-scroll warm-up ends after 60 busy frames or 2 s of them. Starting DPR and the levels (1, 0.875, 0.75) unchanged. `test:adaptive` 14/14.
- **Crawler and metadata files:** `app/manifest.js` (web manifest); robots allows Perplexity-User, Google-CloudVertexBot, Amazonbot, Meta's agents, DuckAssistBot and MistralAI-User; the sitemap carries `lastModified`; the 404 has its own description; llms.txt describes the glide, letterbox and the OS as built; hygiene checks extended.

## 0.6.23 — 2026-12-06

Indexed `drawElementsInstanced` conversion for `trees`, `grass`, and `flowers` (eliminating the iOS 16 Safari `drawArraysInstanced` stall with zero visual change). Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Indexed `trees` geometry (`-61%` wood vertices, `-33%` leaf vertices)** (`components/gradient/gl/treeShader.js`, `components/gradient/gl/MistCanvas.jsx`): replaced unindexed `drawArraysInstanced` (all `divisor=1` attributes, zero `divisor=0` VBO) with static `divisor=0` `aVtx` (`location 3`) + `Uint16` index buffer (`drawElementsInstanced`): wood tubes `36 unindexed → 14 indexed verts / 36 indices` (`807,732 → 314,118` verts), leaves and shadows `6 → 4 indexed verts / 6 indices` (`306,708 → 204,472` verts), bit-exact geometry and seam UVs.
- **Indexed `grass` & `flowers` geometry (`-50%` flower vertices, real `location 0` VBO)** (`components/gradient/gl/grassShader.js`, `components/gradient/gl/flowerShader.js`, `components/gradient/gl/MistCanvas.jsx`): replaced `drawArraysInstanced(TRIANGLE_STRIP)` and unindexed flower `TRIANGLES` with static `divisor=0` `aVtx` (`location 0`) + `Uint16` index buffers across both moving runs and transform-feedback live-list VAOs (`grass`: 9 verts / 21 `TRIANGLES` indices matching exact strip winding; `flowers`: 24 unindexed → 12 indexed verts / 24 indices, 8 stem + 4 head).
- **Verified on real BrowserStack iPhone 13 (iOS 16, `780×1490`, `adapt=0`) vs `v0.6.21`**: `deskToScreen` `11.5 → 32.2 fps` (`2.8×`, `p50 90 → 32 ms`), `climb` night `8.5 → 21.9 fps` (`2.6×`, `p50 124 → 46 ms`, CPU `14.7 → 5.5 ms`), `climb` day `8.8 → 22.3 fps` (`2.5×`, `p95 151 → 62 ms`), `climbHouse` `8.5 → 19.9 fps` (`2.3×`), `flight` `29.8 → 40.6 fps` (`p95 108 → 45 ms`), `whole` `26.9 → 36.4 fps`, `intro` hold `3,509 → 1,121 ms`, `house` ready `7.9 → 3.2 s`, Pool rest `46.8 fps → 21.4 draws/s` (30 Hz nap), Duo screen idle `8.3 → 4.0 redraws/s`.
- Checked locally: `test:adaptive` (`9/9`), `test:unit` (`96/96`), production `next build` (`1.64 s`), and real BrowserStack iPhone 13 iOS 16 profile (`0` errors, `0` context losses).

## 0.6.22 — 2026-12-06

Real-device mobile performance fixes (full settled-still parity), benchmark harness upgrades, and security package updates. Pushed without full `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Opening main-thread freeze elimination (`1.4–2.7 s` long tasks on Pixel 7 / OnePlus 11R / Galaxy S21)** (`components/gradient/gl/MistCanvas.jsx`): split `warmDeskPipelines()` (previously 17 shader PSOs in 1 synchronous tick) into 5 micro-steps and `warmHousePipelines()` from 4 steps into 7 micro-steps (at most 1 heavy shader PSO per idle turn, yielding between steps on mobile before approaching the house, and relaxing `requestIdleCallback` timeout `16 → 50 ms` on touch devices).
- **Faster mobile `intro.hold`** (`MistCanvas.jsx`): skips full-screen `peaks-lit` / `peaks-mix` rendering during `intro.hold` while the canvas stays hidden behind the matching CSS sky backdrop until `peaksShown && outerReady` (`?introhold=1` untouched); batches up to 3 heightmap bake bands within a 6 ms budget on touch devices during hold.
- **Mobile idle GPU & battery trims** (`MistCanvas.jsx`): caps Pool at rest on touch devices to `POOL_REST_TOUCH_HZ = 30` (accumulating `waterRestDt` so wave speed stays identical, letting 90/120 Hz phones nap between pool draws; desktop stays 60 Hz); lowers portrait Duo idle screen redraws `SCREEN_REST_HZ = 10 → TABLET_SCREEN_REST_HZ = 4` (`-56%` idle 4× MSAA + mipmap work; desktop Laptop stays 10 Hz).
- **Exact `houseShader.js` lamp shortcuts & reflection letterbox cull** (`components/gradient/gl/houseShader.js`, `MistCanvas.jsx`): passes precomputed `d` and `r2` into `lampAt()`, checks `LD(3, i).w < 0.5` before `L_P(i)` in the front-rooms loop, simplifies `fall`, and replaces `normalize(Ld + V)` + `ggx()` with exact `ra²·0.05/π` when `dot(N, Ld + V) <= 0` (`useFrame` runtime only; shipped lightmap stays byte-identical). Culls `drawPoolReflection()` when the pool rect lies completely behind active letterbox bars while scrolling.
- **Budget mobile GPU tier** (`components/gradient/gl/deviceProfile.js`, `MistCanvas.jsx`): adds `initDeviceGpu(gl)` / `isBudgetGpu()` (Adreno 3xx–63x, Mali-G3x/G5x/G68/T-series, PowerVR GE8xxx) for `0.35×` moving `peaks` `moveScale` while keeping settled stills at full `1.0×` across all devices.
- **Benchmark harness & deterministic trees** (`components/gradient/treeSeed.js`, `scripts/compare.mjs`, `scripts/device-profile.mjs`): adds `?seed=<int>` support; updates `compare.mjs` and `device-profile.mjs` to all real `0.6.19` viewpoints, moving journeys, both night & day Pool benchmarks, apples-to-apples thermal repeat, long-task/hit-rate/budget metrics, and waits for `[data-renderer="gl"] canvas` before installing GL counters.
- **Security updates (`npm audit` → 0 vulnerabilities)** (`package-lock.json`): updated `next` (`16.3.6 → 16.5.0`), `sharp` (`0.35.6`), and `source-map-js` (`1.3.0`).
- Checked locally: `test:adaptive` (`9/9`), `test:unit` (`96/96`), `hygiene` (`23/23`), `intro` (`4/4`), `startup` (`passed`), `screen` (`4/4`: Duo rest `4/s`, Laptop `8.7–9/s`), `compare.mjs` (`0.6.21` vs `0.6.22`, `--runs 3`: Phone climb `101.5 → 118.8 fps`, late `109 → 4`; Phone Pool GPU `10.10 → 7.20 ms`; Duo GPU `4.30 → 3.10 ms`; House ready `1.51 → 1.41 s`), and production `next build` pass.

## 0.6.21 — 2026-12-06

Pool rest regression fix, lazy-loaded letterbox, and reflection/glass/tree GPU trims.
Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Fixed `0.6.20` Pool at-rest draw-call regression (`107 / 103 → 11` calls/frame)**
  (`components/gradient/gl/MistCanvas.jsx`): gated `lbShare` on `!restFrame` instead
  of gating `stillOk` on `lbShare === 0`, so active glides keep letterbox scissoring
  while resting views (`?contact=0.6` and reduced-motion pauses) keep `still`/`stillWorld`
  caching cleanly.
- **Lazy-loaded `Letterbox` & `SpeedLines` (`152.8 → 151.9 KB` first-load JS gz)**
  (`components/scroll/LetterboxLoader.jsx`, `app/page.jsx`): kept film bars and speed
  lines out of initial JS and off the intro mount path; loads on first non-zero scroll/pin
  or as soon as the intro releases its lock.
- **Skip empty `drawPoolReflection()`** (`MistCanvas.jsx`): checks cached `solidRanges`
  and `leafRangesFor` against `mirrorRect` before binding/clearing `reflect.fbo`; skips
  the entire offscreen pass and sets `uReflectOn = 0` when nothing projects into the water
  reflection (e.g. straight down over the pool).
- **Tighter `copyFrame()` glass/water copy rect** (`MistCanvas.jsx`): projects only the
  visible glass/water boxes (`windowsBox`, `POOL_BOX`, `railsBox`, +28 CSS px refraction
  margin) instead of all `HOUSE_BOUNDS`.
- **Tree GPU trims** (`MistCanvas.jsx`, `components/gradient/gl/treeShader.js`): culls
  tree copses whose projected 2D AABB lies strictly behind the opaque laptop screen quad
  (`screenUi > 0.9`, `zp > 1.5 m`); gates `TREE_FRAGMENT`'s 4×4 Bayer dither lookup inside
  `if (vFade < 1.0)`.
- Checked locally: `test:adaptive` (9/9), `test:unit` (96/96), stripped WebGL2 shader
  compile/link (60/60), `compare.mjs --only downloads,rest` (`151.9 KB` first-load,
  `Pool` rest `11` calls), and production `next build` pass.

## 0.6.20 — 2026-12-05

Scroll & OS polish, `0.6.15` follow-ups closed, and strict-parity GPU speedups.
Pushed without `qa`, on the owner's call (CI runs the unit tests, build and hygiene).

- **Dropped Lenis & tightened viewpoint glides** (`components/SmoothScroll.jsx`,
  `package.json`): removed `lenis` (wheel smoothing was unused under viewpoint glides;
  native `requestAnimationFrame` eases glides identically). Wheel/touch gestures inside
  the OS (`[data-screen]`), lamp drags (`[data-lamp-toggle]`) and pinch-zoom pass
  through cleanly; handled `touchcancel`, `Home`/`End`, and mid-glide resets.
- **Letterbox & SpeedLines fixes + WebGL journey scissoring** (`components/scroll/letterbox.js`,
  `Letterbox.jsx`, `Letterbox.module.css`, `SpeedLines.jsx`, `MistCanvas.jsx`):
  paused `rush` and hid film bars & speed lines at rest (zero idle compositor ticks or
  GPU layers), fixed `.bar` inline `visibility: visible` override, and scissored
  `peaks-coarse`, `peaks-geo`, `peaks-hor`, `peaks-lit`, `peaks-behind`, `drawHouseDepth`,
  and main journey passes strictly inside the visible band between the `#000` bars
  (up to ~34% fewer shaded pixels on the Valley Flight and Pool Climb, `0.00` visual diff).
- **OS & Glass hot-path upgrades** (`MistCanvas.jsx`, `components/mac/glassShader.js`,
  `Window.jsx`, `Dock.jsx`, `ControlCentre.jsx`, `Notifications.jsx`):
  reused cached `screenPaneList` at Laptop rest (eliminated 24/s full-OS layout reflows);
  padded dock shadow scissor to `96·dpr` (`0.6.15` follow-up); skipped 4 SDF evaluations +
  `normalize()` on flat window interiors and skipped `generateMipmap` when `n === 0`;
  snapshotted sibling window rects on drag; fixed `Dock` reduced-motion hover wakeups and
  timer cleanup; replaced manual `rAF` glass kick loops with `glassLiveFor`.
- **House, Pool, Peaks & Tree strict-parity GPU upgrades** (`houseShader.js`,
  `houseGlass.js`, `MistCanvas.jsx`, `peaksShader.js`, `treeShader.js`, `scripts/compare.mjs`):
  corrected `slopeTex` half-texel UV (`0.6.15` follow-up); fixed `compare.mjs` Opening rest
  wait past background house warm-up (`0.6.15` follow-up); stripped 16 dead indoor/below-pool
  materials + AO + probes + caustics from `HOUSE_MIRROR_FRAGMENT`; skipped empty `curtains`
  VAO/draw calls; blitted `DEPTH_BUFFER_BIT` only over `poolRectPx()` at Pool rest; added
  `drawSun()` starburst early-out (`up > 0.001 && d < 30`), hardware `gl.LINEAR` `uG1` +
  flat-depth fast-path in `readG()`, `ambientAt()` sub-pixel radius early-out, and
  `treeShader.js` leaf-card early-outs.
- Checked locally: `test:adaptive` (9/9), `test:unit` (96/96), stripped WebGL2 shader
  compile/link (60/60), and production `next build` pass.

## 0.6.19 — 2026-12-05

The scroll as film. Pushed without `qa`, on the owner's call (CI runs the
unit tests, build and hygiene).

- **Four viewpoints** (`components/scroll/viewpoints.js`): the peaks, the
  desk top, the laptop and the pool. A wheel, swipe or key glides all the
  way to the next one, at one pace (1.35 screen heights a second, short
  ramps at each end); the page never rests between them. Input during a
  glide, and a trackpad's inertia after it, is swallowed; a scroll left
  between viewpoints (the scrollbar) glides to the nearest. The house's
  loading holds still apply. Reduced motion keeps free scrolling and the
  old stops.
- **Letterbox** (`components/scroll/Letterbox.jsx`): the peaks-to-desk and
  laptop-to-pool journeys close to 2.39:1 (portrait capped at 17% a bar),
  open before each rest. A pure function of scroll; no clock of its own.
- **Speed lines** (`SpeedLines.jsx`): white wedges in from the frame's
  edges, streaming outward, strength from screen heights a second times
  the letterbox, so both journeys draw the same shade. Hidden under
  reduced motion.
- **No lingering between viewpoints:** the contact path's 0.17 and 0.66
  keys went (a near-still stretch over the desk and facing the house read
  as pauses at one pace); the flight from the peaks hands off to the
  desk's path still moving (its end and `DESK_PATH_3D`'s start keep their
  segment's slope); the reading position holds from desk 0.97, not 0.92.
  `housePvs.js` regenerated for the new path.
- Not measured: `regress` will differ between viewpoints (the camera's
  path changed there), so its baseline wants a fresh `npm run baseline`.

## 0.6.18 — 2026-12-05

Docs only. Pushed without `qa`, on the owner's call.

- **CLAUDE.md:** "Delegate big sweeps to a subagent" replaced by the
  owner's rule from 2026-10-01: subagents sparingly, only when asked or when
  a job is too big to do inline, briefed with exact files.

## 0.6.17 — 2026-12-05

Every doc checked line by line against the code, and two derived surfaces
brought up to `0.6`. Pushed without `qa`, on the owner's call (a clean
production build, `hygiene` 23/23).

- **The crash page** (`global-error`, `ErrorScreen`): the opening's sky as
  a still (`public/intro/`, the intro's backdrop) in place of the 2D
  recipes' skies, and the visitor's theme read again (its own `<html>` never
  got `data-theme`, so night visitors saw day).
- **`llms.txt`:** the flight down the valley, the laptop's OS and the
  foldable phone on portrait screens.
- **Docs:** CLAUDE.md trimmed to the current state (1,327 → ~450 lines; the
  per-release notes are here), with the gotchas the code relies on; its
  structure tree, `qa` tiers and open tasks corrected. `docs/optimization-*.md`
  removed (in git at their tags; links repointed). `docs/parts/house.md`'s
  module list and mirrors, `atmosphere.md`'s renderer overview, parity
  state, hooks (every flag), cameras under the 3D opening, laptop and rest
  drawing; the README's architecture, stack and accessibility; ROADMAP's
  privacy state, the pool, loading and device tiers; PRODUCT.md's stack;
  DESIGN.md's windows; `scripts/README.md`.

## 0.6.16 — 2026-12-05

The device screen's windows get a new look, and the docs catch up with
0.6.15. Pushed without `qa`, on the owner's call (a clean production build).

- **Windows** (`Window.jsx`, `Window.module.css`, `glassShader.js`): a
  near-solid body like Finder's, white by day and black by night, inside a
  thin (3.5 px) glass rim drawn by the screen's glass pass (a pane's new
  `body`, passed by `MistCanvas.jsx` and `MacStandaloneCanvas.jsx`); bigger,
  matte traffic lights, concentric with the window's corner; no shake when a
  dragged window is dropped.
- **Docs:** README, CLAUDE.md, PRODUCT.md, DESIGN.md, ROADMAP.md,
  `docs/parts/` and `scripts/README.md` brought up to 0.6.15: the 3D opening,
  the Duo, the device screen's OS, the prebuilt house for every visitor on a
  fast link, every check and script. PRODUCT.md's copied changelog (~37 KB)
  is gone; the history lives here.

## 0.6.15 — 2026-12-04

A lighter, quicker house and cheaper frames. Pushed on the owner's call
without `qa` or house parity (`test:unit` 96/96 earlier in the batch; a
clean production build). Some changes trade exactness for speed and are
not bit-identical: the lightmap at `R11F_G11F_B10F`, the pool's water from
the caustics slope grid, the wallpaper's one-pass bloom.

- **The house's download** (`houseBlob.js`, `houseVertices.js`): normals as
  oct16 (an `RG16I` table), the lightmap in a lossless planar-predicted codec
  (LMB2); the worker fetches the prebuilt house first and the shipped
  lightmap alongside, the builder lazy-loaded (`houseWorker.js`).
- **Memory at load:** the lightmap decoded straight to `R11F_G11F_B10F`
  (`decodeLightmapR11`, upload 7.2 → 1.5 ms); the trees' layout left to
  `treeWorker` on live visits (`treeProgram(frozen)`); the desk's warm-up held
  back on a direct house entry, desktop warm-up capped at 3 compiles and 2
  probe faces a slot.
- **Frames:** grass, flower and house shaders with multipliers worked out
  per vertex; the house's AO taps precomputed; the pool's tiles and mirror
  scissored; birds culled; the laptop and Duo screens drawn only on a change;
  the wallpaper's ribbons instanced; the dock's glass scissored to its
  dirty rect.
- **Fixes in the batch:** the house's depth-solid pass back on
  `HOUSE_DEPTH_VERTEX` (an own vertex shader broke Metal's early-Z invariance:
  black blocks on ceilings and floors), the caustics' `invIor`/`flat0` in
  `prepare()`.
- **`scripts/compare.mjs`** (`npm run compare -- --bases label=url,…`):
  downloads, loading (desktop and phone), frames at rest and GPU time per
  view, builds side by side.

Measured against 0.6.14 (`npm run compare`, median of 3, interleaved):

| | 0.6.14 | 0.6.15 |
|---|---|---|
| house + lightmap (gz) | 2.69 MB | 1.84 MB |
| first-load JS (gz) | 151.0 KB | 151.1 KB |
| house ready at the pool | 2.35 s | 1.91 s |
| same, 393×852@3 touch | 2.04 s | 1.61 s |
| intro done | 3.10 s | 2.74 s |
| JS heap, house ready | 42.6 MB | 14.5 MB |
| rest: opening (calls) | 13.2/s (5) | 10.2/s (8) |
| rest: laptop (calls), screen redraws | 24/s (24), 24/s | 24/s (11), 8/s |
| rest: pool by day | 59.9/s | 47.1/s |
| GPU ms: laptop night | 8.6 | 3.6 |
| GPU ms: desk day | 6.9 | 5.0 |
| GPU ms: pool night / day | 17.4 / 15.0 | 15.5 / 15.3 |
| GPU ms: Duo 393×852@3 | 4.7 | 2.8 |

Open: the opening at rest draws 8 calls a frame (5 in 0.6.14); the dock's
shadow scissor pads 52·dpr where the shadow reaches 96·dpr; the slope grid's
UV is half a texel off.

## 0.6.14 — 2026-12-04

Two WebGL errors gone; the same picture. Pushed on the owner's call without
`qa` (`test:unit` 96/96; a clean production build loads the pool by day and
night and the desk by night with no console errors or warnings).

- **Unit 9 in the desk's warm-up** (`MistCanvas.jsx` `warmDeskPipelines`):
  the laptop's and tablet's 1×1 warm draws sampled `uScreenTex` on unit 9
  while it held the sun's shadow map (a compared depth texture), failing
  ("Mismatch between texture format and sampler type", once a visit, from
  0.6.1 on; that warm-up was lost). They take the screen's guard
  (`bindScreenUnit`/`restoreShadowUnit`), as the real draws do.
- **Programs deleted mid-link** (`passPreparation.js` `deleteWhenLinked`):
  React's development double mount tore down the first mount's parallel
  links, and Chrome's GPU side then queried the deleted programs
  ("glGetProgramiv: Program object expected", 72–96 a cold load, dev only;
  0 with StrictMode off). A program still linking is deleted once its link
  completes (polled every 50 ms, never waited on); linked or failed ones at
  once, as before.

## 0.6.13 — 2026-12-04

Fixes 0.6.12's Control Centre crash and smooths the OS. Pushed on the owner's
call without `qa` (`test:unit` 96/96; a production build with the GLSL
stripper loads the pool, desk and opening with the shipped lightmap).

- **Control Centre crash:** `ControlCentre.jsx` called `useEffect` without
  importing it; lazy since 0.6.12, it threw on the first click and the page
  fell to the error screen. Imported; no other component uses a hook it
  doesn't import.
- **Dock:** the swell is worked out from where the icons sit at rest (it read
  them mid-swell, which moved under the pointer and fed back), and follows the
  pointer frame for frame (`data-track`: no transition while the pointer is in;
  a 0.18 s transition restarted on every move trailed the cursor); coming in
  and leaving still ease, the glass kept redrawn while they do
  (`glassLiveFor`).
- **Glass pills on their buttons:** both canvases read the panes' boxes exact
  (`beginLayoutReads`/`layoutBoxIn`: `getBoundingClientRect` with the
  laptop's `matrix3d` lifted for the reads), not from `offsetLeft`/`offsetWidth`,
  which round to whole px: Control Centre's pill was drawn 0.56 px right, the
  battery's 0.52 px left, both ~0.5 px wide.
- **Battery:** its body centred in the pill, the cap hanging past it.
- **Shaders shipped without comments** (`scripts/glsl-strip-loader.cjs`,
  production builds only): the loader now also strips declaration-only
  snippets (`PUSH_SUM`) and templates nested in a GLSL template's
  interpolations; a clean build keeps only `// @defines`. The shipped
  lightmap is keyed on its shaders without comments or whitespace
  (`glslKey`, `lightmap-baked-3`, hash `133c013fc0e8c1e5`, the same bake), so
  the stripped build still fetches it. A loader change needs a clean build
  (Turbopack's cache doesn't see it).
- Known, not from this release: one `GL_INVALID_OPERATION` (texture format vs
  sampler type) at the pool, also on the unstripped build.

## 0.6.12 — 2026-12-04

Follow-up fixes for 0.6.6–0.6.11 plus four strict-parity optimisation waves
(wire compression, GPU shader ALU, `MistCanvas` CPU/VRAM/leaks, and macOS/app
shell). Full `qa` not run, on the owner's call (`test:unit` 96/96,
`test:adaptive` 9/9, 53/53 WebGL2 shaders compile & link, production build clean).

- **0.6.6–0.6.11 bug fixes & hardening:**
  - `meadowTexture()` (`MistCanvas.jsx`): guards on `D` (`deskSubsystem.js`)
    before allocating `TEXTURE5` and assigns `meadowTex` only after `texImage2D`
    succeeds; `scheduleQueue` step 1 waits (`'pending'`) until `loadDeskSub()`
    resolves.
  - `treeProgram(false)` (`MistCanvas.jsx`): waits while `treeWorker` is in
    flight instead of terminating it and falling back to synchronous main-thread
    `treeLayout()`, resuming `preparation` when the worker answers or errors.
  - `?adapt=0` & `device-profile.mjs`: `adaptiveQuality` stays active for
    refresh-rate sampling under `?adapt=0` (locking only `level` to `0`), so
    `perf.mjs` and `device-profile.mjs` exercise 0.6.6 rest naps; records
    `restState.opening` in `device-profile.mjs`.
  - `screenPtr` snap (`MistCanvas.jsx`): snaps within `1e-4` so OS Reduce
    Motion stops redrawing the screen cleanly instead of decaying through
    subnormals; `restoreShadowUnit()` restores `TEXTURE0` when no shadow map
    exists yet; `decodeHouseStream` cancels its reader on mid-stream error;
    `startup.mjs` checks idle-at-top to `3.5 s` and asserts the first-scroll
    house fetch occurs strictly before the `8 s` idle fallback.
- **Wave A — Lossless wire compression (−4.06 MB gz, bit-exact):**
  - `houseBlob.js`, `houseWorker.js`, `lightmap-bake.mjs`, `lightmapBaked.js`:
    column-deinterleave + optional per-column zigzag-delta + byte-plane shuffle
    before gzip-9, decoded bit for bit via native `DecompressionStream('gzip')`
    with single-array lazy scratch buffers during streaming:
    - `public/house/house.bin.gz`: `5.61 → 2.0 MB` gz (−64%).
    - `public/lightmap/lightmap.bin.gz`: `1.25 → 0.80 MB` gz (−36%,
      `lightmap-baked-2`).
  - `app/icon.svg`: stripped Photoshop EXIF/ICC and resized embedded payload to
    `128×128` (`27.5 → 11.6 KB`).
- **Wave B — Pixel-identical GPU shader ALU cuts:**
  - `laptopShader.js` & `tabletShader.js`: skips brushed-metal + `noise2` +
    `shine()` on laptop screen and Duo outer-screen pixels, and gates
    rim/keycap/well/trackpad/logo/foil `shine()` on nonzero weights.
  - `peaksShader.js`: drops 8 unused `uConsts` fetches/px (+ 4 sky-only fetches
    on ground pixels) and dead `lowSun`; hoists `airmass`/`ext`/`oz` in
    `skyRaw()` and skips below-horizon bodies (`L.y <= -0.18`); gates `ground()`
    strata/pine/lawn/grass/snow/sink/crop noise; moves `viewRay()` inside the
    mist branch in `PEAKS_MIX_FS`.
  - `wallpaperShader.js` & `glassShader.js`: uniform Day/Night branching in
    `RIBBON_FRAG`, shared `L1` strip basis, removed `pow(nv, 1.0)`; AABB pane
    reject, `fres > 0 && fr < 1` `env` guard, and zero-alloc typed-array fills
    in `glassShader.js`.
  - `tabletShape.js`, `deskShader.js`, `houseGlass.js`, `houseShader.js`,
    `meadowShader.js`, `grassShader.js`, `flowerShader.js`: deduplicated
    `duoP()` `atan` calls, gated screen glow on `uGlow > 0`, skipped 3-channel
    refraction on `!face` glass edges & `uWater` taps when `uWaterOn <= 0.5`,
    gated `houseShader` specular on `sun > 0` / skipped `envAt` on mirrors /
    `if/else` `P.stone`, skipped dead `rayOf(v)` in `MEADOW_PAINT`, wrapped
    `PUSH_SUM` in `if (uPrintN > 0)`, and marked per-instance grass/flower
    varyings `flat`.
- **Wave C — `MistCanvas` CPU, VRAM & cleanup:**
  - `uniformCache.js`: raised `MAX` (`16 → 96`) and removed `...[]` spread
    allocations; `adaptiveQuality.js`: zero-alloc `Float64Array` ring buffer
    recomputing median every 15 calm frames once refresh is known.
  - `MistCanvas.jsx`, `poolWater.js`, `bloom.js`: zero-alloc `printsNow()`,
    skipped `uPrints`/`uFoot` uploads when `p.n === 0`, memoized `targetNow()`,
    moved `uSkyT`/`veils`/`uVeil`/`printsNow` out of skipped rest & 3D peaks
    frames, checked `amt <= 0.001` before `screenLayoutBox()`, cached
    `canvasRect` and `EXT_color_buffer_float`/`EXT_texture_filter_anisotropic`,
    freed `peaksGeo.prev`/`prevHor` only when `!peaksNow` (kept allocated across
    scroll/settle per 0.5.31), deleted `meadowTex` on unmount, and detached +
    deleted `WebGLShader` objects after `linkProgram`.
- **Wave D — macOS UI, React & App Shell:**
  - Split dev-only `/mac` WebGL bootstrap into `MacStandaloneCanvas.jsx`
    (with `--os-n` after `readPanes()`, pointer snap, and Reduce Motion sleep)
    and dynamically imported `Window`, `ControlCentre`, and `Notifications` in
    `MacDesktop.jsx` / `MenuBar.jsx`.
  - Decoupled Display/Sound slider drags from 120 Hz React state and added
    unmount rAF/timeout cleanups in `ControlCentre.jsx`; isolated `<MenuClock />`
    and fixed `useBattery()` unmount race in `MenuBar.jsx`; switched
    `Window.jsx` to `React.memo` + `translate3d` drag.
  - `ThemeProvider.jsx`: ref-based hydration guard (no second mount re-render on
    default theme) + memoized context; `SmoothScroll.jsx`: skipped redundant
    mount `[pathname]` `measure()`; `SunToggle`: compositor `transform` tracking;
    `LaptopScreen`: dynamic `will-change` + `if (show) setSeen(true)`;
    `AtmosphereField`/`MistCanvas`: writes `--intro-p` directly to
    `[data-intro-fill]` instead of `:root`.

## 0.6.11 — 2026-12-04

Wave 4 of the optimisation, finished: what 0.6.10 left out.
`qa` stopped after parity (47/47, worst mean 0.00), on the owner's call;
house parity 70/104 exact, the rest subpixel lavender; `startup` passed,
`screen` 4/4, unit tests 95/95. `device-profile` not run.

- **The lavender's stems as instances.** The 840 stems are now instances
  of a template that stretches (`leafInstances.js` `STEM`, `stemTemplate`):
  meshKit.js `tube`'s profile held linear in the stem's length and radius,
  its lathe normal worked out in the shader from the profile's neighbours
  at the instance's own size (`LEAF_GLSL` `leafStem`, marked by
  `aLeafV.x` 19). The leaf test covers them, within 1e-5.
- **Hidden undersides gone** (`houseMesh.js` `dropHidden`, on the float32
  mesh the GPU gets): a flat down-facing triangle lying wholly inside one
  flat up-facing triangle at the same height (a book on its shelf, a box
  on the floor) is left out, and so is any triangle whose corners meet
  once in float32 (apart in float64, so `quad` kept it: 2,490 in the house,
  24 in the desk things, `meshKit.js` `float32Mesh`).
- The house: 517,164 → 457,460 triangles; its prebuilt download 6.49 →
  5.61 MB gz. `housePvs.js` regenerated, the lightmap's hash rebaked (the
  same bytes).
- **The lamp's drag, four times quicker.** meshKit.js `lathe` works out
  its ring's directions once and each vertex without small arrays, in the
  same order, so the same bits (the house, lamp and desk things hashed);
  the lamp's foot, the same in every pose, is made once
  (`lampShader.js` `footMesh`). A drag's rebuild goes from 9.7 to 2.3 ms
  (M4, Node), and the house's layout from 999 to ~570 ms. The pose moves
  every arm, spring and the shade, so joint uniforms on the GPU would
  have needed stretching templates in the lamp's shader as well; at
  2.3 ms the rebuild fits in a frame.
- **Dead code:** seven exports nothing used (`PEAKS_GONE`, `HOUSE_BYTES`,
  `CURTAIN_BYTES`, `wristOf`, `CASCADE_CANOPY`, `rgb01f`, `windowState`)
  and four unused imports.
- **The checks catch up with 0.6.x** (they hadn't since 0.5.x):
  - `qa`'s full tier adds `startup` (what loads when: the first-load JS
    budget, 160 KB gz; no lamp button at the opening; the desk's chunk
    after the intro; the house not fetched at the top until a first
    scroll) and `screen` (the device screen drawn on the laptop and the
    Duo, not blank, the OS's menu bar, dock and Control Centre on the
    laptop's).
  - `hygiene` checks `/mac` and `/house` are 404 in production; `perf`'s
    rests add the open laptop and the screen's redraws a second.
  - `device-profile` replaces `devices` for phones: the house's load
    timed from its own start (0.6.7 starts it on a first scroll), a rest
    at the open device's screen, the rests' own state (0.6.6's naps), the
    desk's chunk and the lamp's button, and stills of the front garden,
    the pool and the screen per GPU.
  - Unit tests: the streamed house decode (any chunks, cut short), no
    triangle with its corners at one point in the house, lamp, desk
    things or laptop, no hidden underside left, every leaf template's
    triangles whole, the desk's chunk exporting all `MistCanvas.jsx`
    reads from it (and none of it imported statically), and the
    worker's lightmap key and lights' data matching the page's.
  - `regress`' baseline saved again from 0.6.10 (it was 0.5.36's, from
    before the OS and the Duo).
- House parity against 0.6.10: 70/104 exact. The other 34 are views with
  the lavender in them, or its reflection in the pool: up to 221 pixels,
  mean at most 1.2e-3, its stems (3.6 mm) and whorls smaller than a
  pixel moved by float rounding, as in 0.6.10.

## 0.6.10 — 2026-12-04

Wave 4 of the optimisation, its second part. `qa` not run, on the owner's
call (unit 88/88).

- **The lavender's flowers as instances.** Its 5,880 whorls (meshKit.js
  `ball`s, a fifth of the house's triangles) are now instances of one
  rigid template (`leafInstances.js` `WHORL`, `rigidTemplate`: 22
  vertices, 20 triangles), drawn through the leaves' path (`LEAF_GLSL`,
  told apart by `aLeafV.x` 9). The house's mesh goes from 634,764 to
  517,164 triangles and its prebuilt download from 7.58 to 6.49 MB gz.
  `housePvs.js` is regenerated and the lightmap's hash rebaked (the same
  bytes). The leaf test now covers a lavender too (within 1e-5).
  House parity against 0.6.9: 79/104 exact; in the 25 outdoor views up to
  167 pixels of the lavender differ (max 73/255, mean under 5e-4): its
  whorls are smaller than a pixel there, so float rounding (the GPU's sum
  against the CPU's) moves which pixels they cover. Side by side the crops
  look the same. 0.4.48's leaves took the same trade-off.
- **The mesh kit works each vertex out once** (`once`, and the lathe's
  rows up front), not once for every quad round it, and pushes triangles
  without a 27-number spread. The output is byte for byte the same (house,
  lamp and desk things hashed). A lamp drag's rebuild goes from 9.7 to
  4.0 ms, the house's layout from 999 to 582 ms (M4, Node).
- **Not done, and why:**
  - Hidden furniture faces: only 8,972 flat down-facing triangles in the
    house (1.7%), most of them undersides that can be seen.
  - The lamp's drag on the GPU: its tubes stretch with the pose, so it
    needs stretchable templates in the lamp's shader; the faster rebuild
    takes most of the cost away instead.

## 0.6.9 — 2026-12-04

Wave 4 of the optimisation, its first part: the opening's GL chunk. `qa`
not run, on the owner's call (intro 4/4; unit 88/88; adaptive 9/9).

- **The desk's half in its own chunk** (`deskSubsystem.js`, `D` in
  `MistCanvas.jsx`): the shaders and mesh builders of the meadow, grass,
  flowers, trees, desk, laptop, Duo, lamp and the things on the desk, and
  the device screen's wallpaper and glass. The renderer's chunk, fetched
  before the opening's first 3D frame, goes from 113.8 to 89.8 KB gz; the
  desk's is 27.5 KB, loaded once the intro is done, or at once when the
  page opens lower. Every pass that needs it waits (`deskSubProgram`
  returns null) until it's in, as the house's passes wait for theirs. The
  small constants (strides, ranges, `FOOT_MIST`) stay where they're used.
  The plan's estimate (−95–105 KB) counted the whole desk; most of what's
  left is the renderer's own logic.
- Not yet: instancing the lavender, pruning hidden furniture faces and
  moving the lamp's drag to the GPU. Each changes a mesh or a shader, so
  each needs its own parity run.

## 0.6.8 — 2026-12-04

Wave 3 of the optimisation: the house's mesh and the glass. `qa` not
run, on the owner's call. House parity against 0.6.7: 103/104 views
equal, and in the one that isn't (`contact-0.56`, day) 63 lawn pixels
differ, by at most 4/255.

- **No zero-area triangles.** `meshKit.js` (`quad`) leaves out any
  triangle with two corners at one point: a lathe's or a surface's
  poles, a leaf's tip and base, where the profile closes. They drew no
  pixels, but each cost the GPU a triangle. The leaves' templates
  (`leafInstances.js`) drop the same ones, and a width under 1e-9 now
  counts as none, so a tip meets at exactly one point. The house:
  742,762 → 634,764 triangles (−14.5%); its prebuilt download 7.90 →
  7.58 MB gz. The path's visible set (`housePvs.js`) is regenerated. The
  shipped lightmap is rebaked: the same bytes, a new hash, because the
  hash reads the visible set.
- **The glass's mirrored horizon:** the far and near ridges never reach
  past 0.105 up, so above that no `atan` and no four noise reads.
- **Left out, because they'd change the picture:** skipping the
  caustics by night (the moon makes them), a coarser caustics grid, and
  face culling on the glass, the lamp and the trees (the lamp's shade
  and the leaf cards are seen from both sides). The other shader cuts on
  the list had already landed in 0.5.x.

## 0.6.7 — 2026-12-04

Wave 2 of the optimisation: the start and the first download. The same
picture; `qa` not run, on the owner's call (the intro check: 4/4).

- **21 KB less JavaScript up front** (first-load gzip 169.9 → 149.2 KB):
  the lamp's hit target (`LampToggle`), with the lamp's, laptop's and
  Duo's shapes it reads, loads once the desk first shows the lamp; it was
  hidden until then anyway.
- **The house waits for the visitor.** Its subsystem and the worker that
  fetches and builds it (7.9 MB) start on a first scroll, or 8 s at the top
  once the intro is done (`houseMayLoad`), not at mount; entering further
  down or approaching it starts it as before. Measured: idle at the top
  the fetch goes at 11.2 s (was 4.5 s), after a scroll at once.
- **Off the main thread:**
  - The trees' layout (`treeLayout`, ~120–180 ms) runs in its own worker
    (`treeWorker.js`), asked for with the house; the page lays them out
    itself only if it hasn't answered in time. The layout itself is ~30%
    quicker (sort keys worked out once, packed straight into its buffer),
    byte for byte the same.
  - The lights' data (`houseLightData`, ~70 ms) and both lightmap keys (the
    stored bake's and the shipped bake's check, ~14 ms each over 1.3 MB)
    are worked out by the house worker and sent back with the mesh
    (`setHouseLightData`, `lightmapHashOf`); with the house now starting
    on a first scroll, they'd otherwise stall that scroll.
- **Less held at once:** the house worker decodes the prebuilt house as it
  unzips, into each array's own buffer (`decodeHouseStream`), never holding
  the 22.3 MB blob beside its arrays; the same arrays, checked byte for
  byte.
- **The opening's first 3D frame waits on fewer programs:** the two
  far-plane peaks programs (the mountains behind the desk and the house,
  the climb's depth test) compile in the background queue after the intro
  (`peaksFar`), and the first frame that needs them waits if it must.
- The background queue's idle slots get their deadline (it was dropped, so
  a step never waited for 4 ms of idle), and the intro's skies are cached
  a day (`/intro/`, as the moon).

## 0.6.6 — 2026-12-04

The first of the optimisation waves (Wave 1: the device screen and the
loops at rest). The same picture; `qa` not run, on the owner's call.

- **The device screen** (`drawDeviceScreen` in `MistCanvas.jsx`):
  - Redrawn only when something changed: the wallpaper's clock, the
    night, the pointer, the size and every glass pane are compared with
    the last draw, so under Reduce Motion, `?freeze=1` or a stopped clock
    the screen keeps its texture (no wallpaper, glass or mipmaps).
  - With no glass panes (the Duo, always) the wallpaper composes straight
    into the screen's texture: no glass pass, one mipmap chain, and the
    glass target never allocated.
  - Its targets (~60–75 MB with the wallpaper's 4× MSAA) are freed once
    the desk has been out of view for 1.5 s (`releaseDeviceScreen`;
    `release()` on the wallpaper and the glass keeps their programs), and
    remade when it's back.
  - The wallpaper's multisampled colour is invalidated after its resolve
    (a tiled GPU needn't write it back), and each ribbon's key light is
    normalised once.
  - Each pane's corner radius is read once per size and class
    (`paneRadius` in `glassStore.js`, re-read for 0.6 s after a change,
    as a card's radius transitions), not with `getComputedStyle` every
    frame, here and in `/mac`.
- **The house's draws no longer fail while the desk is in view.** The
  screen's texture used unit 9, which is also the house's sun shadow
  (`uShadow`); from 0.6.1, a frame with both failed the house's draws
  ("Mismatch between texture format and sampler type": 17–22 per climb
  on the M4). The shadow map is put back after each use of unit 9
  (`restoreShadowUnit`).
- **The loops at rest:**
  - The renderer sleeps between its throttled rest draws (≤ 40 ms, under
    `dt`'s 50 ms clamp, so every clock advances as before) where they're
    at least 2.5 refreshes apart: the opening's 4 Hz, the desk's 30 Hz on
    a 120 Hz screen. It wakes half a refresh past due (a frame asked for
    between vsyncs runs stamped with the vsync before it), and those
    rates get half a refresh's tolerance, so the wake draws at once. Only
    once the refresh is known (`adaptiveQuality`'s new `refresh`); a
    nap's gap isn't sampled. `window.__debugRest()` shows the state.
  - Lenis runs its frames only while it animates (its `autoRaf` woke every
    vsync for good); the wheel and the snaps start them.
  - Measured at rest, 1440×900@2 on a 120 Hz screen, frames requested a
    second (0.6.5 → 0.6.6): the opening 240 → 33 (main thread 49 → 20
    ms/s); the desk, the Duo and the pool 240 → 120 (their 60 Hz rates
    don't nap).
- **No warnings on the climb.** A grass or flower list dropped unread
  (the camera moved on) had Chrome warn on every rewrite ("READ-usage
  buffer was written, then fenced, but written again before being read
  back", 237–257 a round trip to the pool, from 0.5.26); its buffer now
  gets fresh storage first. A round trip from the desk to the pool and
  back logs nothing, laptop and Duo.
- **The OS:** the dock reads every icon's box before writing any (a write
  between reads forced a layout per icon on each pointer move); the
  battery menu's panel keeps one ref callback (an inline one re-registered
  its glass pane every render).
- **The kept frame follows the lamp:** its key read the lamp pose's
  `base, a, b, c`, which don't exist (`yaw, s, y`), so a dragged lamp
  never changed it.
- `npm run devices` compiles the wallpaper's and the glass's programs on
  the phones too (`WALLPAPER_PROGRAMS`, `GLASS_PROGRAMS`; the unit test
  checks them).

## 0.6.5 — 2026-12-04

- **The iPhone Duo** replaces the 13-inch tablet on portrait frames
  (`gradient/gl/tabletShape.js`, `tabletShader.js`; the names stay the
  tablet's). It's built to Apple's specs (164.6 × 117.8 × 5.2 mm open,
  the inner screen 7.6", the outer 5.4") in Night Sky titanium, in two
  halves meeting at a soft crease, with its camera bar and logo on the
  back.
  - It moves with the scroll, timed off the laptop's lid (`duoPose`,
    `DUO_POSE_GLSL`). In the top-down view it lies shut in the middle of
    the desk, upright as a phone, its fold on the left. It turns a quarter
    onto its side as it unfolds like a book, still lying, then stands up
    against the books. The shadow follows every step.
  - The stack is three books (76 mm), so it rests just under the fold.
  - At 393×852 the screen is ~85% of the frame's width (the tablet's
    ~40%): `TABLET_END` closer, `SCREEN_FIT.tablet` re-measured.
  - The outer screen stays dark while shut, as the inner one does
    (`drawDeviceScreen` draws no picture with the lid shut).
- **The laptop framed closer** at the reading position: its screen ~78%
  of a 16:10 frame's width, lawn over the lid, half the F-key row below
  (`READ` pitch 16.5°, zoom 3.0). Frames wider than ~1.85:1 (a phone on
  its side) come closer still, the screen ~92% of the height.
- **Control Centre:**
  - Wi-Fi and Bluetooth as on macOS: the disc switches it; the rest of
    the card grows into its menu (its real box animates, so the glass
    follows): a switch, the networks or devices to join, a chevron on
    hover. Easter eggs in `EasterEggs.md`.
  - Everything that's on is gold glass (a per-pane `tint` in
    `glassShader.js`, eased in the frame loop), not gold paint over it:
    the toggles' discs, the round buttons, the menus' switches and rows,
    and the battery menu's Reduce Motion (now Control Centre's icon).
  - The sliders move at once (the wash and value set directly, the value
    handed on once a frame; no transitions on the wash or the dimming).
  - The glass pass takes 24 panes (was 16).
- **The OS's colours switch at the wallpaper's pace**, not at once:
  `--os-n` (0 day … 1 night), set each frame by the wallpaper's renderer,
  blends every OS colour with `color-mix` (older Safari steps).
- The battery menu is clear glass like Control Centre's cards, its
  headings stronger; its percentage label is centred in the icon.
- Unit tests updated for the closer framing (16.5°, lawn at the frame's
  top).
- **A new mark and share image.** The favicon and Apple touch icon are
  "AbG" in Unbounded over the OS's night wallpaper (`app/icon.svg`,
  `app/apple-icon.png`). The favicon's image is now 256 px, sharp at
  every size a browser draws it. The share image is the dark wallpaper's
  ribbons across the name (`app/opengraph-image.jpg` and its alt text).
- Review fixes: the screen loop reads the OS's root from the cached
  screen element (no per-frame `querySelector`); the Wi-Fi and Bluetooth
  menus measure their height only when it can change, and under Reduce
  Motion their glass shows at once; the Duo's screen light moves with it
  as it turns, unfolds and stands.
- `qa` not run for this push, on the owner's call; the production build
  passed.

## 0.6.4 — 2026-12-04

- **Control Centre** opens from its icon in the menu bar
  (`components/mac/ControlCentre.jsx`). Laid out like Notification
  Centre, with no panel or backdrop: each module is its own card of clear
  WebGL glass (no frost; CSS frost over a window), on a four-column grid
  62 mm wide whose rows are as tall as a column is wide, so every gap is
  1.6 mm and the round buttons fill their cells. One curve for all: half a
  row.
  - Wi-Fi ("Meadow") and Bluetooth ("Desk Lamp") as separate cards, and
    Focus; each icon on its own small glass disc, gold-tinted when on.
  - Reduce Motion (the same setting as the battery menu's) and Dark Mode
    (the site's real day/night switch) as round glass buttons.
  - Now Playing, two rows tall: art, track, progress, controls (music
    comes later).
  - Display and Sound: the whole card is the slider, a wash of light with
    a bright edge at the level. Display really dims the screen (a veil,
    `--os-dim`, to 85%).
- **Easter egg:** push Sound against its end twice and it reads a gold
  "11" (`EasterEggs.md`, now in the repo).
- The battery no longer takes over on hover while Control Centre is open.
- `qa` and `devices` not run for this push, on the owner's call; a
  production build and `/mac` checked by hand (night, no errors).

## 0.6.3 — 2026-12-04

- **Fixed:** the closed laptop on the desk (the top view) drew as a black
  slab since 0.6.1: with the OS screen not drawn, texture unit 9 could
  hold another pass's integer texture, and the whole laptop draw failed
  ("Mismatch between texture format and sampler type"). A 1×1 float
  texture now sits there (`bindScreenUnit`). The OS's wallpaper and glass
  also create their textures on unit 0, not whichever unit is active (they
  were overwriting the laptop's keys and logo on 6).
- **Battery** left of the clock: the visitor's own level (Battery Status
  API; full where the browser doesn't tell), green, yellow under Reduce
  Motion; no outline. Its menu, on real WebGL glass (lightly smoked to
  read; CSS frost over a window): the level, "Power Source:" where the site
  runs (worked out in `next.config.mjs` at build: the host from its
  variables, e.g. Vercel; else the machine, e.g. "MacBook Pro"), and
  Energy Mode with **Reduce Motion** in place of Low Power.
- **Reduce Motion** really works (`motionStore.js`): the wallpaper's clock
  eases to a stop (on `/mac` and the laptop), the dock stops magnifying,
  and keyframes, transforms and sizes snap while colours and fades still
  ease.
- **Easter eggs:** seven quick clicks overclock the battery to 101% (gold);
  remarks at 42%, 1%, 5% and below, and full.
- **Control Centre** icon between the battery and the clock (opens nothing
  yet).

Pushed without `qa` or `devices`, on the owner's call.

## 0.6.2 — 2026-12-04

The OS's next pass, on `/mac` and the desk laptop:

- **Notification Centre** (`components/mac/Notifications.jsx`), opened
  from the clock, after macOS: no panel and no date, the menu bar left
  clear; a subtle blur behind just the notifications, feathered at every
  edge (a blur-only pane in `glassShader.js`, `frost` 2); the
  notifications as cards of the dock's real WebGL glass, one below
  another, each opening its app; a × on each card's corner arc on hover;
  the heading's × growing into "Clear all" under the pointer, and folding
  back in stages as it leaves (the glass following the pill each frame).
  Over a window everything falls back to CSS frost, as the dock does.
- **Glass:** the menu bar's hover pills (and the clock) are now the
  cards' clear glass, not matte frost; panes draw in `layer` order
  (`glassStore.js`), so the blur sits under the cards and a card's × over
  it; up to 16 panes.
- **Radii:** the dock 5 mm (`--os-r-dock`, concentric with the screen at
  1.6 mm in), the menus 3.6 mm (`--os-r-menu`) with 2.6 mm rows.
- **Island:** no longer expands on an app's launch or shows the theme on
  load.
- **Fixed:** every CSS `backdrop-filter` in the OS was dropped (the build
  kept only the `-webkit-` copy, which Chrome ignores); only the standard
  property is written now.

Pushed without `qa` or `devices`, on the owner's call.

## 0.6.1 — 2026-12-04

The laptop on the desk runs its own OS: the shell (menu bar, Dynamic
Island, dock, window manager) built on `/mac`, and the laptop's screen
drawing it in the scene.

- **The screen is the laptop's own (`MistCanvas.jsx`, `laptopShader.js`,
  `tabletShader.js`):** the live wallpaper and the glass render inside the
  scene's one WebGL2 context, on GL's frame loop, into a texture (unit 9)
  the laptop and tablet shaders read behind their cover glass: a slight
  roll-off at the edges and off-axis, a recess at the bezel, the glass's
  reflection over it. The old placeholder ramp is gone (the screen wakes
  from black), and the screen's light on the deck and desk is a warm gold.
- **The OS as real DOM on the screen (`components/mac/LaptopScreen.jsx`,
  `components/gradient/screenSpot.js`):** `MacDesktop` at the 14-inch
  MacBook Pro's 1512-point width, mapped onto the screen's projected corners
  with a `matrix3d`, fading in as the lid wakes and the screen faces the
  camera; crawlable, clickable text. Loaded in its own chunk once the laptop
  wakes. The renderer publishes the corners each rebuild.
- **Menu bar (`MenuBar.jsx`):** no bar and no mark (the owner's call); the
  front app's name and menus, working app, File, View and Window menus, the
  clock. Hovering a title raises a pill of frosted, matte glass. No
  day/night switch: the OS follows the site's theme.
- **Dynamic Island (`DynamicIsland.jsx`, `islandStore.js`):** the laptop's
  own island (11.8 × 5.9 mm, from `laptopShader.js`), camera and all; it
  grows around it to peek at the front app on hover and to show activity
  (an app opening, the theme switching), and the camera never moves.
- **Dock (`Dock.jsx`):** a slab of real glass drawn in WebGL
  (`glassShader.js`): refraction at its bevel, dispersion (chromatic
  aberration), frosting, Fresnel reflection, rim highlights and a contact
  shadow. Magnification, running dots, a bounce on launch, the Trash; its
  own icon set. Over a window it falls back to frosted CSS glass.
- **Window manager (`windowStore.js`, `Window.jsx`):** one window per app;
  drag, resize from every edge, zoom, minimise into the dock, focus order;
  each app a placeholder until its release.
- **One geometry (`screen.js`):** every size in the laptop's millimetres
  (`--mm`); one radius for the whole OS, the screen's 6.6 mm corner
  (`--os-r`). Glass panes are read from layout offsets, so they stay put
  under the screen's projection.
- **`/mac`** stays the dev-only full-screen preview (its own context there).

Not run: `devices` (BrowserStack) for the new screen pass.

## 0.6.0 — 2026-12-01

Starts the `0.6.x` device-screen line with the procedural 3D WebGL2 live
wallpaper and its dev-only `/mac` full-screen preview (`app/mac/page.jsx`,
`components/mac/MacDesktop.jsx`, `components/mac/MacDesktop.module.css`,
`components/mac/wallpaperShader.js`), plus BrowserStack opening-mount
profiling recorded in `ROADMAP.md`.

- **Sculpted 3D ribbon wallpaper (`wallpaperShader.js`):** 5 curved 3D glass
  ribbons sweeping through a shared focal pinch with strict opaque
  back-to-front depth hierarchy (zero overlap bleed-through; every sheet
  enters and exits cleanly off-screen) and slow macOS-screensaver wave flow.
  - **Night:** deep OLED obsidian with silky champagne-gold & cool
    platinum-silver sheens and crisp glowing rims.
  - **Day:** sunlit champagne-gold gradient backdrop with glossy
    obsidian-espresso ribbons, a smoked-gunmetal titanium accent blade, and
    molten-gold rims.
- **Light GPU & VRAM footprint (`wallpaperShader.js`, `MacDesktop.jsx`):**
  single 4× MSAA HDR render pass (zero mid-frame resolves, no depth
  renderbuffer), shared static `140 × 8` indexed grid mesh, eighth-resolution
  separable optical bloom, ACES filmic tonemap + IGN dither, `1600 px` max
  internal preview width, and `precision highp int` across all 5 shaders.
  `createWallpaper(gl)` accepts any WebGL2 context so it can render directly
  into the laptop and tablet screen textures in later `0.6.x` releases.
- **Pointer light reaction & dev preview (`MacDesktop.jsx`,
  `app/mac/page.jsx`):** subtle damped cursor tracking shifts the studio
  light angles and adds gentle depth parallax (paused under
  `prefers-reduced-motion` and `?freeze=1`); initial pre-paint
  `dataset.theme` sync prevents a white flash on night load. `/mac` returns
  `notFound()` in production (`robots: noindex, nofollow`).
- **Roadmap profiling note (`ROADMAP.md`):** recorded BrowserStack cold vs.
  warm reload intro timings on Moto G71 5G, Galaxy Tab A9+, and OnePlus 11R
  (`v0.5.45`), showing the 18-step heightmap bake is only `1.09–1.68 s`
  (`10–27%` of hold) while `MistCanvas` mount accounts for `75–90%` — ruling
  out a 56 MiB IndexedDB heightmap cache in favor of deferring non-opening
  shaders and `loadHouseSub` after the intro lands.
- **Verified:** `/mac` `1440×900@2` Night & Day renders clean with `0`
  errors, **`115.4 fps`** (`p50 8.3 ms`, `p95 9.2 ms` on Apple M4 Battery
  Power), `test:unit 88/88`, `test:adaptive 9/9`, and clean `npm run build`.

## 0.5.45 — 2026-11-27

Eliminates the 0.5.37–0.5.39 scroll FPS regression (`MistCanvas.jsx`,
`peaksShader.js`, `SmoothScroll.jsx`, `docs/parts/atmosphere.md`), restoring
`v0.5.35`-level scroll performance with bit-identical resting frames (`0.00`
parity diff).

- **Coasting-only scroll rungs (`MistCanvas.jsx`):** 0.5.39's deceleration
  rungs treated steady scrolling as "slowing" (`movePx <= prevMovePx * 1.05`)
  and pinned `peaksGeo.scale = 1.0` (`uMotion = 0`, 190-step unbanded march)
  for `285–383` moving frames in the `0–30%` mountain flight — accounting for
  `95–97%` of all `>20 ms` frames. Rungs now only advance during Lenis's
  coasting tail (`>140 ms` after the last passive `wheel` event, `emaGap < 12 ms`,
  strictly decelerating) and cap at `+30% → +62%` (`uMotion = 1`) so the
  TDR-safe banded settle finishes `1.0×` cleanly at rest. Active scrolling
  stays at `baseScale`.
- **Restored `uMotion` fast path & `milkyWay()` early-outs (`peaksShader.js`,
  `MistCanvas.jsx`):** restored `v0.5.35`'s motion march (`128` steps,
  `(1. + t * .0024)` floor, `aaMid`/`aaFine` skipped in motion), `8` moving
  mist steps while keeping `0.5.39`'s smooth `dt`-gated Interleaved Gradient
  Noise jitter, and `650_000 px` motion cap above `5.2M px`. Added bit-exact
  early-outs in `stars()` (`rd.y <= .02`) and `milkyWay()` (`abs(lat) > .48`),
  lifting `1728×1117@2` night switch `95.2 → 110.8 fps`. Widened
  `syncThemeColor()` throttling (`diff >= 5`, `180 ms`).
- **Scoped intro input blockers (`SmoothScroll.jsx`):** non-passive `wheel`,
  `touchmove`, and `keydown` listeners are now attached only while
  `isIntroLocked()` is true and removed immediately when the intro ends.
- **Verified:** `test:unit 88/88`, `test:adaptive 9/9`, `hygiene 21/21`,
  `npm run intro` `4/4` (`1440×900@2` `76.7 / 77.9 fps`, `393×852@2`
  `120.0 / 119.1 fps`, worst tilt frame `48.6 ms`), day `parity` `6/6`
  (`mean 0.00, p99 0`, `settle after a scroll: shape 1 at rest`), and M4
  Battery Power A/B `perf.mjs`:

  | Build (Apple M4, Battery Power) | `1440×900@2` GL scroll | `1728×1117@2` GL scroll | `393×852@2` GL scroll |
  |---|---|---|---|
  | **0.5.44 (before)** | `82.5 fps` (`194 >20 ms`, `max 58.5 ms`) | `74.9 fps` (`275 >20 ms`, `max 48.9 ms`) | `119.6 fps` (`0 >20 ms`) |
  | **0.5.35 (A/B baseline)** | `107.4 fps` (`5 >20 ms`, `max 26.8 ms`) | `101.4 fps` (`2 >20 ms`, `max 33.0 ms`) | — |
  | **0.5.45 (after)** | `106.9 fps` (`1 >20 ms`, `max 24.3 ms`) | `97.9–98.5 fps` (`2 >20 ms`, `max 25.0 ms`) | `119.9 fps` (`1 >20 ms`) |

## 0.5.44 — 2026-11-27

Fixes from a read of the whole codebase.

- **Shader integer precision.** `precision highp int` in 35 shaders across
  15 files. The trees' and desk's pcg hashes (`v * 747796405u`) and the
  dither indices ran under the fragment default, mediump, which phone GPUs
  may run in 16 bits (the class of 0.4.41's dark garden).
  `houseLightmap.js` is unchanged: the shipped lightmap's hash covers its
  shader text.
- **House worker.** A failed build now posts `{ error }` (and `onerror`),
  and the page falls back to the main-thread build instead of waiting
  forever. The IndexedDB connection is closed after each read and write.
  Records carry `v: MESH_CACHE_V` (old ones rebuild once), and the cache is
  used in production only.
- **Intro lock.** It no longer swallows Space and arrow keys on controls,
  and does nothing under reduced motion.
- **Headers.** CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy` and `X-Frame-Options` on every route.
- **Derived surfaces.** A new share image, the 3D opening at 1200×630 (with
  new alt text in the image file and the README), a current `llms.txt`,
  "Back to the start" on the error pages, an `@graph` JSON-LD (Person and
  WebSite), `en_US` OpenGraph locale, and no per-request `lastModified` in
  the sitemap.

`qa` (full, against 0.5.44):
- parity: pass.
- switch: 12/12 (worst ×2.9).
- intro: 4/4.
- perf: FAIL, scroll 82.5 fps at 1440×900@2 and 74.9 fps at 1728×1117@2.
  This is accepted, and it isn't from this release (it was 118+ at 0.5.35).
- regress: FAIL against the 25 Nov baseline, which predates 0.5.39–0.5.43.

## 0.5.43 — 2026-11-26

Fixes touch-device intro tilt flicker, slow-phone unbanded landing, and
premature mid-bake tilts, verified on real BrowserStack phones & tablets
(`MistCanvas.jsx`, `components/scroll/intro.js`, `docs/parts/atmosphere.md`).

- **Fixed intro quality decision (`MistCanvas.jsx`):** 0.5.42 re-evaluated
  `emaGap < 24` on every frame of the intro tilt and on landing, which created
  two feedback-loop bugs on touch devices: borderline phones could oscillate
  between `1.0×` and `0.5×` mid-tilt, and slow phones running the tilt at
  `0.5×` pulled `emaGap` under `24 ms` and triggered an unbanded `1.0×` landing
  march. Real-device BrowserStack profiling also showed that `hold`'s sky-only
  `emaGap` misclassifies flagship phones (OnePlus 11R Adreno 730 read `13 ms`
  in sky, then dropped to `77–155 ms` frames once full `1.0×` mountains rose
  into view). `intro.full` is now fixed once to `!touchDevice`: desktops keep
  full `1.0×` + full march through the tilt and a fresh `1.0×` landing march,
  while touch devices run `hold` and `tilt` at `moveScale` (`0.5×`, `0` scale
  switches) and refine to `1.0×` in TDR-safe bands (`prev` + `prevHor`) after
  landing.
- **No wasted hold / frame-0 refinement (`MistCanvas.jsx`):** guarded the
  resting `peaksGeo.scale < 1` refinement branch with `!intro` so `hold` and
  frame 0 of `tilt` (`k = 0`) never start a `1.0×` refinement right before the
  tilt marches at `0.5×`.
- **Wait for compile + bake on slow mobile GPUs (`MistCanvas.jsx`,
  `components/scroll/intro.js`, `scripts/intro.mjs`):** raised `INTRO_HOLD_MS`
  (`4000 → 12000 ms`, `HOLD_CAP_MS` matched in `scripts/intro.mjs`) and
  `LOCK_CAP_MS` (`8000 → 18000 ms`, leaving margin past a 12 s hold plus a
  slow-frame 2.2 s tilt). On Adreno 619 (Moto G71 5G & Galaxy Tab A9+), the
  `4 s` hold cap previously expired before shader compile and the 18 heightmap
  bake slices finished, causing the camera to tilt onto unready (`!peaksShown`)
  mountains; fast devices still exit hold in ~1–3 s as soon as
  `peaksShown && outerDone`. Added read-only `window.__debugIntro()`.
- **Verified:** `test:unit 88/88`, `test:adaptive 9/9`, `hygiene 21/21`,
  `npm run intro` `4/4` (`1440×900@2` `74.8 / 70.6 fps`, `393×852@2`
  `106.7 / 119.5 fps`, worst tilt frame `58.8 ms`), and BrowserStack real
  devices:

  | Device | GPU / Hz | Before (`emaGap` gate + 4 s hold) | After (`!touchDevice` + 12 s hold + `!intro` guard) |
  |---|---|---|---|
  | **iPhone 13** | Apple A15 · 60 Hz | `hold 2559 ms`, `60 fps` (`max 19 ms`), `sw=1` | `hold 1102 ms`, `60 fps` (`p50 17 / p95 17 / max 18 ms`), `scales=[0.5] sw=0`, settles to `1.0×` |
  | **OnePlus 11R** | Adreno 730 · 90 Hz | `full=true`, `43.6 fps` (`p95 77.7 / max 155.2 ms`) | `hold 3095 ms`, `56 fps` (`p50 11.2 / p95 44.4 / max 55.6 ms`), `scales=[0.5] sw=0`, settles to `1.0×` |
  | **Moto G71 5G** | Adreno 619 · 60 Hz | tilted mid-bake (`land.ready=false`, `settle.ready=false`) | finishes all 18 bake steps before tilting (`shown=true, outer=true, land.ready=true`), settles in bands |
  | **Galaxy Tab A9+** | Adreno 619 · 60 Hz | tilted mid-bake (`land.ready=false`, `settle.ready=false`) | finishes all 18 bake steps before tilting (`shown=true, outer=true, land.ready=true`), settles in bands |

## 0.5.42 — 2026-11-26

Fixes a slow-touch contradiction introduced in 0.5.41 and aligns the intro's
tilt and landing quality gates (`MistCanvas.jsx`, `docs/parts/atmosphere.md`).

- **Unified intro quality gate (`MistCanvas.jsx`):** 0.5.41 set
  `keepFull = introLand || !!intro` while `introLand` was gated by
  `emaGap < 24 || !coarsePointer`. On slow touch GPUs (e.g. Adreno 619), that
  forced unbanded `1.0×` during the tilt (risking GPU TDR and choppiness) and
  then dropped to `0.5×` on the landing frame before refining back to `1.0×` in
  bands. Both `keepFull` and `introLand` now share `!touchDevice || emaGap < 24`
  (with `touchDevice` cached from `(hover: none) and (pointer: coarse)`):
  desktops and fast touch GPUs keep full `1.0×` + full march (`uMotion = 0`)
  with temporal reprojection throughout the tilt and a fresh `1.0×` march on
  landing, while slow touch GPUs stay on rung 0 (`moveScale`) through the tilt
  and refine cleanly to `1.0×` in TDR-safe bands (`prev` + `prevHor`) once the
  tilt lands.
- **Cleanup & docs (`MistCanvas.jsx`, `docs/parts/atmosphere.md`):** removed
  the unreachable intro-rung ramp and contradictory comments in
  `MistCanvas.jsx`, and updated the `?intro=0` hook docs in
  `docs/parts/atmosphere.md` to document both the intro full-quality/banded
  split and the 0.5.39 scroll deceleration rungs.
- **Verified** (M4, production build): `test:unit 88/88`, `test:adaptive 9/9`,
  `hygiene 21/21`, `npm run intro` `6/6` (all landings `≤ drift`:
  1440×900@2 `76.3` day / `65.2` night fps, 1728×1117@2 `52.1` / `59.3`,
  393×852@2 `120.0` / `119.1`), and day `parity` spot-check (`6/6`,
  `1440×900@2` `s0`/`s1`/`d0.6` and `393×852@2` `s1`/`d0.6` all `mean 0.00,
  p99 0`; `393×852@2` `s0` `mean 0.23, p99 1`; `settle after a scroll: shape 1
  at rest`).

## 0.5.41 — 2026-11-26

The intro's tilt looks like the frame it lands on (the owner still saw it
change between moving and stopped): the mountains are drawn full size with
the full march through the whole tilt, never `moveScale` or the `uMotion`
fast path (`MistCanvas.jsx`, `keepFull` while `intro`). Reprojection stays
on while it moves (full-size texels, sub-pixel resampling), and the landing
is always a fresh march (0.5.40), so nothing approximate is left at rest.

- Costed with `?skip=` (1440×900@2 night): the tilt's cost is the light pass
  (≥ 12 ms) and the shape march (~10 ms); coarse and horizons are small.
  Fully fresh frames with no reprojection were tried: 30–65 fps.
- **Measured** (M4, `npm run intro`, 6/6 landing ≤ drift): tilt 1440×900@2
  `78.2` day / `65.2` night fps (0.5.40 `80–86` / `83–85`), 1728×1117@2
  `69.8` / `52.5`, 393×852@2 `110–120`. `qa` and phones still to run.

## 0.5.40 — 2026-11-26

The intro's landing no longer changes when it comes to rest, the intro gets a
loading line and a real first frame, the night sky a Milky Way, and the intro
its own check.

- **Landing unchanged at rest (`MistCanvas.jsx`):** the tilt's full-size rungs
  were reprojected (approximate) and, below the `emaGap < 24 ms` gate, the
  landing kept one; the fresh march then replaced it on screen. 0.5.39 failed
  3 of 4 runs of the new check (landing mean 4.0–4.6 by day vs the mist's own
  drift 0.2–0.45; with `?reproj=0` 4/4 passed). No reprojection for the
  intro's `1.0×` frames, and a fresh landing march on any desktop (slow touch
  GPUs keep the banded settle). Also keeps the working-tree settle change:
  a `reprojDirty`/`use` refresh on the first still frame (no 12-frame wait).
- **Hold until ready (`MistCanvas.jsx`, `intro.js`):** the hold waits for the
  mountains to a `4 s` cap (was `2.5 s`); the lock's fail-safe `6 → 8 s`.
  Background preparation resumes `900 ms` after the landing.
- **Loading line (`AtmosphereField.jsx`/`.module.css`):** a hairline at the
  bottom centre filling with real progress (`--intro-p`: programs, the
  ground's 18-step bake, the first shape), gone as the tilt starts; the
  fallback renderer ends it at once.
- **Real first frame (`scripts/intro-backdrop.mjs`, `public/intro/`):** the
  backdrop before WebGL is the 3D up-sky itself, rendered per theme
  (`npm run intro-backdrop`, `?introhold=1` holds in the sky; day 35 KB,
  night 19 KB), over the 0.5.38 gradient. Rerun when the sky or `INTRO_LIFT`
  changes.
- **Milky Way (`peaksShader.js`):** a patchy band with dust lanes and crowding
  faint stars on a great circle across the up-sky (low at rest by night).
- **Checks:** `npm run intro` (`scripts/intro.mjs`, in `qa`'s full tier):
  hold, tilt fps, landing vs drift (`≤ max(0.8, drift × 1.6)`), scroll held,
  console; `--query` for flags. `device-profile` gains an intro phase.
- Tried and dropped: a slower-tailed easing (1440×900@2 tilt `81 → 41 fps`).
- **Measured** (M4, `npm run intro`, 2 runs): 8/8, 1440×900@2 tilt
  `80–86 fps` (0.5.39 `76–84`), 393×852@2 `120 fps`, hold `0.9–1.1 s`.

## 0.5.39 — 2026-11-25

Made the opening intro pan silky smooth on phones and tablets, replaced abrupt
post-scroll resolution snaps with gradual deceleration sharpening, eliminated
the close moving-mist diagonal weave, and wired dynamic scene-matched browser
toolbar tinting.

- **Silky-smooth intro pan on mobile & desktop (`MistCanvas.jsx`):**
  - Paused the background `preparation` shader-compile and PSO warm-up queue
    while `intro` is running (`canRun()` returns `false` while `intro` is active;
    `endIntro()` calls `preparation.resume()`), eliminating main-thread and GPU
    stalls during the 2.2 s sky-to-mountains tilt.
  - Completed `peaksBake.outer` during `'hold'` (driven at display refresh via
    `bakePending` in `peaksWork`) so zero terrain baking or `prevCam` cache
    wipes interrupt the pan.
  - Rendered the fast middle of the tilt (`k < 0.72`) at `moveScale` (`4×` fewer
    pixels on phones and tablets), then stepped smoothly through progressive
    rungs (`base → +30% → +62% → 1.0×`) over the final smootherstep ease-out on
    fast GPUs (`emaGap < 24 ms`), while keeping slow mobile GPUs on TDR-safe
    banded `1.0×` post-landing refinement.
- **Gradual deceleration settle (`MistCanvas.jsx`):**
  - Replaced the abrupt post-stop `0.5× → 1.0×` snap with frame-time-normalized
    progressive rungs (`base → +30% → +62% → 1.0×`, at most one rung every 3
    frames while decelerating on fast GPUs) so mountains sharpen little by
    little as Lenis coasts to rest, with `canReproj` guarded by
    `pc.gw >= nextGW && pc.gh >= nextGH` (never upsampling coarse texels) and
    `stillWait >= 12` before silent `reprojDirty`/`use` background refreshes.
- **Silky close moving mist (`peaksShader.js`):**
  - Gated the moving Interleaved Gradient Noise jitter by
    `smoothstep(150., 600., dt)` so close mist plumes stay completely smooth (no
    `2×2` diagonal weave) while grazing far-valley mist remains free of
    horizontal slicing bands and resting `uMotion == 0` stays bit-identical.
- **Dynamic browser toolbar colour (`MistCanvas.jsx`, `app/layout.jsx`, `ThemeProvider.jsx`):**
  - Added throttled `syncThemeColor()` (60 ms cadence with trailing flush, zero
    GPU readbacks) updating `<meta name="theme-color">` and root
    `backgroundColor` to match the top edge of the viewport across scroll beats
    and day/night switches: sky blue (`#3f68a6 → #5f88b8`) → meadow green
    (`#4a6f28`) → sky blue (`#5f88b8`) → warm walnut pool deck (`#473124`) by
    day, and `#161b2a → #1b2234` → `#152218` → `#1d1511` by night.
- **Verified:** Headless Chromium phone `393×852@3` intro (`120.0 fps`, `p95
  9.0 ms`, `max 9.3 ms`), desktop Lenis deceleration trace (`1 → 0.5 → 0.65 →
  0.81 → 1`, zero bounce), all 8 day/night `theme-color` beats,
  `npm run test:unit` **`88/88`**, `npm run test:adaptive` **`9/9`**,
  `npm run hygiene` **`21/21`**.

## 0.5.38 — 2026-11-25

Added a one-shot opening sky-to-mountains intro tilt on GL's frame loop, fixed
the landing resolution drop and mid-tilt fade, eliminated the multi-frame
horizon-shadow glitch during mountain scroll settles, and cleaned up moving
valley mist and granite detail.

- **Opening sky-to-mountains intro (`intro.js`, `SmoothScroll.jsx`, `MistCanvas.jsx`, `peaks.js`, `scene.js`, `AtmosphereField.module.css`, `docs/parts/atmosphere.md`):**
  - Fresh loads at the top start pitched `+52°` up into the sky over a matching
    day/night pre-3D sky backdrop, hold scroll (swallowing wheel, touchmove, and
    scroll keys plus `lenis.stop()`, with a `6 s` fail-safe unlock cap) up to
    `2.5 s` until the 3D peaks are ready, fade the canvas in over `0.4 s`, then
    ease down onto the peaks via smootherstep over `2.2 s` (`0.9 s` on same-tab
    revisits via `sessionStorage['abg-intro-seen']`, written when tilt starts so
    dev StrictMode double-mounts don't shorten fresh loads).
  - Skipped under `?intro=0`, `?freeze=1`, `?peaks=0`, pinned scrolls, reduced
    motion, or loads below the top; automated harnesses pass `?intro=0`
    (`scripts/lib/harness.mjs`, `device-profile.mjs`, `house-readiness-browser.mjs`).
  - Kept `peaksGeo.scale = 1` (`uMotion = 0`) across both the tilt and the final
    `lift = 0` landing frame (`introLand`, with `canReproj` disabled on landing
    for a fresh `1.0×` raymarch) and forced `peaksReveal = 1` when the intro
    runs so mountains never look washed-out mid-tilt or drop to `0.5×` on landing.
- **Glitch-free `0.5× → 1.0×` mountain settles (`MistCanvas.jsx`):**
  - Lazily double-buffered `peaksGeo.prevHor` alongside `peaksGeo.prev` so the 4
    `HBANDS` passes refining `peaksGeo.hor` to `1.0×` never overwrite the `0.5×`
    horizon shadows still displayed by `showPrev` (`?framegrab=1` confirmed `0`
    pixels changed by `> 2` across all 10 banded refine frames before the single
    atomic `1.0×` swap).
- **Clean moving mist & consistent granite detail (`peaksShader.js`):**
  - Kept all `14` mist steps in `uMotion` (with `tau > 6.5` early out) and
    replaced white-noise `hash(gl_FragCoord.xy)` with low-variance Interleaved
    Gradient Noise `(.25 + .5 * ign) * dt` during motion, eliminating both
    chunky `2×2` salt-and-pepper mist static and horizontal slicing bands while
    leaving resting `uMotion == 0` frames bit-identical.
  - Kept `aaMid`/`aaFine` granite normal sculpting active during motion (`pxW`
    already scales with `uRes.y` for distance anti-aliasing) and tightened
    `uMotion` raymarch (`152` max steps, `0.0016` step floor) so distant horizon
    ridges stay solid while scrolling.
- **Verified:** Headless Chromium intro trace (`hold → tilt 2225 ms → done`,
  `peaksScale = 1` throughout), `?framegrab=1` mid-flight settle diff,
  `npm run test:unit` **`88/88`**, `npm run test:adaptive` **`9/9`**,
  `npm run hygiene` **`21/21`**.

## 0.5.37 — 2026-11-25

Restored instant BFCache Back-button navigation across all devices and lifted
the `>5.2M px` moving mountain budget by `2.3×` (`560_000 → 1_300_000 px`) so
opening flight stays crisp on 16" Retina, 5K@2, and 6K@2 displays.

- **Instant BFCache restores (`MistCanvas.jsx`):**
  - Removed the `0.5.36` `onPageHide` (`WEBGL_lose_context`) / `onPageShow`
    (`window.location.reload()`) handlers so visitors returning via the Back
    button from a same-tab external link get an instant BFCache restore instead
    of a full page reload and house rebuild.
  - Verified on BrowserStack that **Motorola Moto G71 5G (`Adreno 619`)** and
    **Samsung Galaxy Tab A9 Plus (`Adreno 619`)** still pass **`2/2`** cleanly
    (night house, `/?desk=0.6` grass list, and 2nd WebGL2 probe) via
    `probeFence` + `beforeHouse()` + incremental `warmHousePipelines()` alone.
- **Sharper moving flight on large high-DPI displays (`MistCanvas.jsx`):**
  - Raised the `>5.2M px` moving `peaksGeo` pixel budget from `560_000` to
    `1_300_000 px` (matching `1440×900@2`'s exact `1,296,000 px` 120 fps fill
    budget: `~1418×917` on `1728×1117@2` and `~1521×856` on 4K-capped
    `5K@2`/`6K@2`, `2.32×` more pixels than `560k`, while avoiding the `-11 fps`
    drop measured when lifting the cap to `1.93M px` on `1728×1117@2`).
  - Ran `npm run sharp` at `2560×1440@2` and `3008×1692@2` (`min ratio 0.74`)
    and visually inspected a live moving `5K@2` opening-flight frame
    (`peaksScale = 0.396`, `1521×856` inside `3840×2160` buffer) — crests,
    strata, snow flutes, and mist stay sharp in motion and snap to `1.0×` at
    rest.
- **Verified:** `npm run test:unit` **`88/88`**, `npm run test:adaptive`
  **`9/9`**, `npm run build` clean, BrowserStack Adreno 619 **`2/2` PASS**.

## 0.5.36 — 2026-11-25

Fixed Apple Silicon Metal early-Z black checkerboard corruption across all
house interiors and exterior views, restored strict `52/52` night house parity
(`max <= 2, mean < 0.2`), and eliminated Adreno 619 `/?desk=0.6`
`webglcontextlost` on both Motorola Moto G71 5G and Samsung Galaxy Tab A9 Plus.

- **Metal early-Z invariance & night house parity (`houseShader.js`, `meadowShader.js`):**
  - Added `invariant gl_Position;` to `HOUSE_VERTEX`, `HOUSE_DEPTH_VERTEX`, and
    `MEADOW_LAWN_VERTEX`, eliminating 1-ULP `gl.LEQUAL` Hi-Z tile rejection
    (black stripes and 16×16/32×32 blocks in `living`, `bedroom`, `stair`,
    `wc`, `porch`, and `terrace` on Apple M4 Metal / Chromium 148).
  - Restored exact additive `spec` evaluation in `lampAt()` (reverting the
    `0.5.33` `NdotL <= 0.0` skip that dropped non-zero `0.05/π` and grazing
    `ggx` terms) and removed `#define HS_LSPEC` from `HOUSE_MIRROR_FRAGMENT`
    for exact pool reflection and mirror parity.
- **Adreno 619 desk & probe stability (`MistCanvas.jsx`):**
  - Extended tiny warm-up targets from `onOpeningHero()` to `beforeHouse()`
    (`contact <= 0 && desk < 0.85`), keeping `aoPass` (`1×1`), `glass.tex`
    (`1×1`), and `bloom` (`4×4`) compact across the desk stop (`-51 MB` VRAM
    overlap).
  - Added `pagehide`/`pageshow` WebGL context release (`WEBGL_lose_context`) so
    Android 14 Chrome BFCache releases previous-page VRAM immediately on
    navigation.
  - Split `warmHousePipelines()` into incremental per-variant idle steps with
    `gl.flush()` and paced `warmProbes()` with a non-blocking `probeFence`
    (`gl.fenceSync` + `gl.flush()`) so Adreno 619 finishes one 384×384 probe
    face before queuing the next (eliminating `house=mesh:probes` GPU watchdog
    TDRs), and added `warmStage` to the context-loss diagnostic string.
- **Regression determinism & Retina motion headroom (`MistCanvas.jsx`):**
  - Forced `peaksReveal = 1` when `frozen` (`?freeze=1`) so SwiftShader
    `regress` captures never catch mid-550ms reveal fades, and tightened the
    `>5.2M px` motion cap from `650_000` to `560_000` px.
- **Verified (`npm run test:unit` `88/88`, `npm run test:adaptive` `9/9`, `npm run hygiene` `21/21`):**
  - **`house-parity` night:** **`52/52` PASS** (`max <= 2, mean < 0.2`) against
    `v0.5.31` (with the 3 `invariant gl_Position;` lines applied to the
    reference to isolate our changes from Chromium 148 Metal's pre-existing
    `v0.5.31` Hi-Z holes).
  - **BrowserStack `devices`:** **Moto G71 5G (`Adreno 619`) PASS**, **Samsung
    Galaxy Tab A9 Plus (`Adreno 619`) PASS** (both full WebGL2 night house +
    `/?desk=0.6` grass list + 2nd WebGL2 probe), **iPhone 13 (iOS 16) PASS**.
    (`iPhone SE 2022` iOS 15 remains the pre-existing `0.5.24` Safari hang.)
  - **Apple M4 (`1728×1117@2` GL `perf --gate` on AC power):** `119.0 fps, p95
    9.0 ms, max 17.3 ms, 0 > 20 ms` PASS.

## 0.5.35 — 2026-11-23

Eliminated Moto G71 5G (`Adreno 619`, Android 11) opening-hero VRAM OOM
(`-72 MB` peak VRAM at `scroll = 0`) while keeping 100% of background shader
and PSO warm-up intact — Moto G71 now stays on WebGL2 across all phases with
`0` context losses and `0` errors, and desktop GL `perf --gate --house` holds
`0` frames `> 20 ms` on both `1440×900@2` and `1728×1117@2`.

- **Opening-hero VRAM reduction (`MistCanvas.jsx`):**
  - `warmDeskPipelines()` now uses a disposable `1×1` `RGBA8 + DEPTH24` scratch
    FBO instead of allocating full-res `deskFrame` (`-21 MB` on Moto G71) and
    removes its leftover `vertexAttribI4ui`/`vertexAttrib4f` calls.
  - While on the opening hero (`onOpeningHero()`), background `warmHouse()` and
    `syncHouseReadiness()` keep all shader compiles and Metal/ANGLE PSO
    warm-ups active using matched-format tiny targets (`aoPass` `1×1`,
    `glass.tex` `1×1`, `bloom` `4×4` — `-51 MB` on Moto G71), upgrading
    `aoPass` to full resolution in `rebuild()` once `desk > 0.3 || contact > 0`
    (after opening-only `peaksKept` is freed).
- **Verified (`npm run test:unit` `88/88`, `npm run test:adaptive` `9/9`, `npm run hygiene` `21/21`):**
  - **Moto G71 5G (`Adreno 619`, Android 11, `dpr 2.625`):** `0` context
    losses / `0` errors across all phases (WebGL2 throughout), `house mesh
    15.7 s, ready 31.1 s` (`38 MB` heap), `rest` `4/s×1` / `24.5/s×6` /
    `27.9/s×11`, `flight` `4.0 fps` (`max 518 ms`, down from `1303 ms`),
    `whole` `6.0 fps`, `switch` `7.6 fps`.
  - **iPhone 13 (`Apple A15`, iOS 16, `dpr 3`):** `house ready 10.5 s`,
    `flight` `60.2 fps (max 29 ms)`, `switch` `60.2 fps (max 31 ms, late 1)`,
    `desk` CPU `16.6 → 13.4 ms`, `rest.pool` `37.7 → 24.3/s`, `0` errors.
  - **Apple M4 (`perf --gate --house`):** `1440×900@2` GL `118.9 fps` scroll /
    `119.6 fps` house (`0 > 20 ms`) PASS; `1728×1117@2` GL `118.1 fps` scroll /
    `118.7 fps` house (`0 > 20 ms`) PASS.

## 0.5.34 — 2026-11-23

Fixed the post-scroll missing-mountains bug behind the desk/house, passed both
desktop GL `perf --gate` viewports (`1440×900@2` `119.8 fps` and `1728×1117@2`
`118.4 fps`) with zero resting visual drift (`regress 21/21, mean 0.00`), and
accelerated mountain flight on mobile (`OnePlus 11R` `+47%`, `Galaxy Tab A9+`
`2.0×` on `whole`).

- **Fixed missing mountains behind desk/house (`MistCanvas.jsx`):**
  - `stillOk` and `peaksPrepare()` now wait for `peaksSettled` (`peaksGeo.ready
    && scale === 1 && !use && !refining`) before baking `still`, preventing
    `stillHit && stillHasPeaks` from freezing unready (`uReady = 0`) or
    half-res mountains permanently after scrolling to the desk or house.
  - Added `peaksWork` to `tick()` rest-throttling, draw, and rAF-continuation
    conditions so banded `1.0×` refinement always completes (including under
    reduced motion).
- **Desktop `120 fps` GL scroll gate & mobile mountain flight speedup (`peaksShader.js`, `MistCanvas.jsx`):**
  - Fixed `tryReproj()` float32 `cos()` cancellation and sub-pixel diagonal
    cutoff (`dot(dDir, dDir) >= pxAng * pxAng` at `1.4 px`), relaxed `RGBA16F`
    slope-quantization and coarse-cone halo (`1.35×`) thresholds, and enabled
    reprojection across `pk.behind` transitions.
  - Added a motion-only `uMotion` fast path in `TERRAIN_GEO` (`uMotion = 1`
    only while scrolling at `< 1.0×`; 100% bit-identical at rest `1.0×`): 8 mist
    steps with `tau > 6.5` early out, 128 max march / 3 binary-search steps,
    and skipping sub-pixel `aaMid`/`aaFine` micro-crag noise.
  - Capped moving `peaksGeo` at `650k px` on `> 5.2M px` Retina displays
    (`1728×1117@2`, `5K`, `6K`), leaving `1440×900@2`, phones (`0.5×`), and all
    resting `1.0×` frames untouched.
- **Mobile VRAM & Metal VAO cleanup (`MistCanvas.jsx`):**
  - Freed `peaksKept` (`~20–24 MB`) early before `aoTarget()` allocates
    `aoPass.frame` and before `prepOnly` returns in `drawPeaks()`, and banded
    direct jumps to an unloaded house (`pk.behind && !houseComplete &&
    camJump > 200`).
  - Replaced per-frame `vertexAttribI4ui`/`vertexAttrib4f` calls in `drawGrass`
    and `drawFlowers` with a shared 96-byte static zero `Uint32Array` VAO
    buffer (cleaned up on unmount).
- **Verified (`npm run test:unit` `88/88`, `npm run test:adaptive` `9/9`, `npm run hygiene` `21/21`, `regress` `21/21` `mean 0.00 / p99 0`, `switch` `4/4`):**
  - **Apple M4 (`perf --gate`):** `1440×900@2` GL `112.1 → 119.8 fps (0 > 20 ms)`
    PASS; `1728×1117@2` GL `96.0 → 118.4 fps (51 → 1 > 20 ms)` PASS.
  - **OnePlus 11R (`Adreno 730`, `dpr 3.5`):** `flight` `30.6 → 45.1 fps`
    (`+47%`, `p95 66.4 → 33.4 ms`), `desk` `66.6 → 70.2 fps`, `climb`
    `40.1 → 42.5 fps`, `whole` `52.3 → 58.7 fps`, `house ready` `17.1 → 13.0 s`,
    `switch` `90.2 fps (0 late)`.
  - **Galaxy Tab A9+ (`Adreno 619`, `dpr 1.5`):** `flight` `1.4 → 2.1 fps`
    (`max 2762 → 1731 ms`), `desk` `5.2 → 6.9 fps`, `whole` `1.7 → 3.4 fps`
    (`2.0×`), `wholeAgain` `2.1 → 3.5 fps`, `0` context losses / `0` errors.

## 0.5.33 — 2026-11-23

Fixed all 3 QA `switch` seam failures (`PEAKS_LIT_FS` opening clamp),
eliminated Adreno 619 `webglcontextlost` across both Moto G71 5G and Galaxy Tab
A9+ (lazy `peaksGeo.prev`, `deskFrame` release ordering, banded `1.0×` settle
refinement), cut climb draw calls `-42/frame`, and lifted iPhone 15 Night climb
by `+76%`.

- **Seamless opening `switch` (`peaksShader.js`):**
  - Clamped `base` and `mist` to `[0, 1]` before `compose()` in `PEAKS_LIT_FS`
    at the opening (`uNear <= 0`) to match `PEAKS_FS` (`RGBA8` `peaksKept`) +
    `PEAKS_MIX_FS`, eliminating the 1-frame highlight seam when `changing`
    toggles: `scroll 0 day→night` `peak ×3.8 → ×2.5`, `scroll 0 night→day`
    `peak ×4.1 → ×2.5`, `scroll 0.5 night→day` `peak ×3.1 → ×2.2` (`4/4` GL
    pass, `regress mean 0.00, p99 0`).
- **Adreno 619 stability, VRAM & diagnostics (`MistCanvas.jsx`, `peaksShader.js`, `AtmosphereField.jsx`, `scripts/device-profile.mjs`):**
  - Lazy-allocated `peaksGeo.prev` (`~28 MB`) on the first scroll move instead
    of at `scroll = 0`, and deleted `deskFrame` *before* allocating
    `aoPass.frame` (`-18 MB` peak VRAM overlap).
  - Banded post-move `1.0×` `peaksGeo` refinement into 8 geometry + 4 horizon
    bands (displaying the completed `0.5×` frame from `peaksGeo.prev` until
    `1.0×` completes, with per-band `aoPass.depth` culling behind the house) so
    budget mobile GPUs never trip Android's GPU TDR watchdog.
  - Scoped temporal reprojection in `PEAKS_GEO_FS` into a separate `tryReproj()`
    helper to reduce register overlap with `geo()`.
  - Warmed `P.geoFar` in `warmHousePipelines` with a matched `1×1`
    `RGBA16F + RGBA8 + DEPTH24` scratch target (no `checkFramebufferStatus` GPU
    sync stall).
  - Logged `[gl-fallback]` and `webglcontextlost` descent/house state into
    `window.__errors`, and added `--out <file>`, end-of-session `ctxLostAt`,
    `finalRenderer`, and `window.__errors` capture to `scripts/device-profile.mjs`.
- **Climb draw-call reduction & Night GPU speedup (`MistCanvas.jsx`, `houseShader.js`, `bloom.js`):**
  - Coalesced contiguous variant-split runs in `drawSolid()` for single-shader
    passes (`aoPass` depth, `poolReflection`).
  - Cached culled leaf ranges across `aoPass` + `solid` and per-offset leaf
    VAOs (`leafVaoAt`, replacing mid-frame `vertexAttribPointer` mutations)
    with full unmount disposal.
  - Removed 5 redundant per-frame `gl.useProgram(vp.prog)` switches in
    `drawHouse()` (lazily updating `mirrorUniforms` on variant switch) and
    skipped unchanged `HouseFrame` UBO `bufferData` uploads on `lawn`/`under`.
  - Skipped `normalize` + `ggx()` when `NdotL <= 0` in `lampAt()` (keeping
    `HOUSE_LIGHT_GLSL` lightmap byte-identical), enabled `HS_LSPEC` on
    quarter-res `HOUSE_MIRROR_FRAGMENT`, and unrolled `bloom.js` `BLUR`.
- **Measured (real BrowserStack phones & Apple M4 `1440×900@2`):**
  - **Moto G71 5G (`Adreno 619`, Android 11):** `layers` fallback (`house: never ready`) → **`house ready 33.2 s` (`mesh 17.9 s`, `38 MB` heap), `0` context losses, `0` errors** across the full profile.
  - **Galaxy Tab A9+ (`Adreno 619`, Android 14):** `webglcontextlost` at `flight`/`wholeAgain` → **`house ready 31.9 s`, `0` context losses, `0` errors** across the full profile.
  - **iPhone 15 (`Apple A16`, `dpr 3`):** Night `climb` **`16.1 → 28.3 fps` (`+76%`, CPU `6.3 → 3.5 ms`)**, Night `whole` **`20.9 → 36.9 fps` (`+77%`, max `164 → 54 ms`)**, Day `wholeAgain` **`34.5 → 43.3 fps` (`+26%`)**, `rest.opening` **`3.7/s×1` (`cpu 0.4 ms`)**, `switch` **`59.9 fps`**.
  - **iPhone 13 (`Apple A15`, iOS 16):** `climb` draw calls **`185 → 143` (`-42/frame`)**, `climb` max **`285 → 180 ms` (`-37%`)**, `rest.opening` **`56.6 → 59.5 fps` (`max 210 → 44 ms`)**, `rest.desk` **`39.6 → 45.0 fps`**.
  - **M4 `1440×900@2`:** house climb up to **`119.6 fps` (`0 > 20 ms`)**, `switch` `4/4` GL pass, `regress` `11/11` (`mean 0.00, p99 0`), `test:unit` `88/88`, `test:adaptive` `9/9`, `hygiene` `21/21`.

## 0.5.32 — 2026-11-23

Real-phone BrowserStack profiling (`scripts/device-profile.mjs`), self-hosted
Latin fonts (`app/fonts/`), Adreno 619 VRAM context-loss fix, ANGLE sampler &
PSO warm-up fixes (`MistCanvas.jsx`, `bloom.js`), overlapped house shader
compilation during worker download, and night light-cell early-reject in
`houseShader.js`.

- **Real-phone profile & self-hosted fonts (`scripts/device-profile.mjs`, `app/fonts.js`, `app/fonts/`):**
  - Added `scripts/device-profile.mjs` to measure refresh rate, load
    (`meshReady`, `ready`, JS heap), rest draw rates, flight/desk/climb/whole
    scroll, and opening day/night switch across 10 BrowserStack phones/tablets:
    Galaxy S21 (`Mali-G78`, 60 Hz) completes the house in `18.9 s` (`51 MB`
    heap) and runs at `56.1` (flight), `57.0` (desk), `41.2` (climb), and
    `57.7 fps` (switch); Pixel 10 (`PowerVR DXT`, 60 Hz) runs desk at
    `59.3 fps` and climb at `58.2 fps`; OnePlus 11R (`Adreno 730`, 90 Hz) runs
    switch at `90.6 fps` (`0` late) and desk at `62.9 fps`.
  - Self-hosted `unbounded-latin.woff2` and `jetbrains-mono-latin.woff2` in
    `app/fonts/` via `next/font/local` so builds never depend on fetching
    Google Fonts.
- **Adreno 619 VRAM & context-loss fix (`MistCanvas.jsx`):**
  - Removed eager `stillTarget()` and `stillWorldTarget()` allocations from
    `warmHouse` at `scroll = 0`, allocating them only on demand at rest and
    freeing `still` and `stillWorld` when returning to the 3D opening
    (`peaksNow?.a >= 1 && !peaksNow.behind`) so budget Adreno 619 devices
    (`Moto G71`, `Galaxy Tab A9+`) never hold `still` + `stillWorld` +
    `peaksGeo.prev` + `aoPass` in VRAM simultaneously.
- **ANGLE sampler validation, PSO warm-up & overlapped house compiles (`MistCanvas.jsx`, `bloom.js`):**
  - Initialized valid non-zero camera projection (`uPitch`, `uYaw`, `uScreen`,
    `uDepthAB`, `uLightVP`) in `house.ubo`, `glass`, `aoPass`, and desk/meadow
    programs plus distinct sampler units (`uScene = 11`, `uWater = 8`,
    `uReflect = 12`, `uMeadow = 5`, `uGrain = 2`, `uDeck = 6`, `uBack = 7`) so
    `1×1` warm draws never fail ANGLE's `validateSamplers()` or produce `NaN`
    `gl_Position` in `project()`.
  - Bound unit `15` via `mirrorProbes()` and unbound FBO textures on units
    `12/13/21–23` during `warmHousePipelines` to prevent WebGL feedback loops.
  - Added `1×1` scissored PSO warm-up draws for `bloom` (`bright`, `blur`,
    `add` blended & unblended) inside `bloom.prepare()`, and pre-warmed
    `peaksMoonFace()` (`/moon.jpg` decode & mipmap) in `warmDeskPipelines`.
  - Pre-started `startHouseAsync()` and `startShadowAsync()` as soon as
    `houseSubsystem.js` loads while `houseWorker` downloads
    `/house/house.bin.gz`.
  - Deferred post-switch `queueStaleProbes()` while at the opening
    (`about <= 0.35`) so opening switches never trigger house cubemap probe
    rendering during the switch window.
- **Night climb light-cell early-reject (`houseShader.js`):**
  - In `HOUSE_LIGHT_UBO_GLSL` (`lampsAt`), early-exits empty light cells
    (`cell.y < 0.5 && cell.w < 0.5`) before fetching `L_RANGE(room)`, fetches
    `L_P(i)` first to reject out-of-radius lights (`dot(d, d) > lp.w * lp.w`)
    before fetching `L_K(i)` / `L_W(i)` / `LD(3, i)`, and skips `stripsAt()`
    when `cell.w < 0.5` (keeping `HOUSE_LIGHT_GLSL` for `houseLightmap.js`
    byte-identical).
- **Measured (`1440×900@2` on Apple M4, production build):**
  - Full scroll (`0 → 1 → 0`): `100.1 fps`, `p95 16.8 ms`, `>20 ms` frames
    `61 → 34`, `0` long tasks, `RecalcStyleDuration` `114.2 → 94.8 ms`
  - House climb (`--house`): `97.7 fps`, `p50 8.4 ms`, `p95 16.7 ms`,
    `>20 ms` frames `4 → 2`
  - Day/night switch (`4×`): `120.1 fps`, `p50 8.3 ms`, `p95 9.1 ms`,
    `max 9.4 ms`, `0 > 20 ms`, `TaskDuration` `1,936.6 → 503.4 ms` (`-74%`)
  - Idle & at-rest draws: `120.0–120.2 fps` (`0 > 20 ms`, `8.4–12.5 ms/s` task
    time), `opening 4.0/s (1 call)`, `desk 25.7/s (5 calls)`,
    `pool-night 26.0/s (12 calls)`, `pool-day 51.7/s (10 calls)`,
    `pool-frozen 0.0/s`
  - Checks: `test:unit` 88/88, `test:adaptive` 9/9, `hygiene` 21/21, `parity`
    47/47 passed.

## 0.5.31 — 2026-11-22

Trace-driven frame-spike & load-time overhaul: 1×1 scissored offscreen
Metal/ANGLE PSO warm-up, non-blocking meadow shader linking, early house
worker + `scroll=0` probe baking, shared `aoPass.frame` / `deskFrame` (`-62.2 MB`
VRAM), persistent FBOs across scroll, and shader/CPU/DOM hygiene.

- **Non-blocking shader link & Metal/ANGLE PSO warm-up (`MistCanvas.jsx`, `poolWater.js`):**
  - `meadowPrograms()` only waits synchronously on `meadowPaint` during live
    scroll while polling `meadowPaintFlat`, `meadowFlowers`,
    `meadowFlowersFlat`, `meadowLawn` and `meadowFoot` non-blockingly and
    starting `startMeadowLawnAsync()` in `warmHouse` step 1 (eliminating a
    `74.8 ms` flight stall).
  - Added `1×1` scissored offscreen PSO warm-up draws in `warmDeskPipelines`
    (every desk/meadow pass + `P.direct`/`P.behind` into `deskFrameTarget()`)
    and `warmHousePipelines` (all 3 house VAOs — `house.vao`,
    `house.leaves[0].vao`, `house.curtains.vao` — across `aoPass.solidProg`,
    `aoPass.prog`, `P.geoFar`, `house.mirrorProg`, `house.prog`,
    `house.variants[0..4]`, `meadowLawn.prog`, `glass.prog`, and
    `glass.waterProg`), plus `caus.slopeProg` and all 3 RGB `gl.colorMask`
    passes of `caus.prog` in `water.prepare()`.
- **House readiness & background preparation (`MistCanvas.jsx`):**
  - Starts `loadHouseSub(true)` on mount with streaming `/house/house.bin.gz`
    decompression in production (`houseWorker.js` still builds from source in
    `next dev` and on slow/Save-Data links).
  - Fixed `ensureWarmHouse()` downgrading `'mesh-ready'` back to `'loading'`
    when `houseBuilt` had already finished before the desk queue reached
    `warmHouse`.
  - Added `houseLighting()` computing exact `about = 1, desk = 1` lighting so
    `shadowNow` and all 18 mirror probe faces bake while the visitor is still
    at `scroll = 0`.
  - Configured `createPreparationQueue` with `backoffDelay: 16`, wrapped
    `() => next()` idle callbacks (preventing 200 ms `timeRemaining() < 4`
    spins during active `rAF`), and `orbit || !settled()` pause + post-orbit
    background probe refresh in `stepOrbit()`.
- **Persistent FBOs & VRAM savings (`MistCanvas.jsx`):**
  - Shared `aoPass.frame` (`RGBA8 + DEPTH24`) with `deskFrameTarget()` and
    freed `deskFrame` once `aoPass.frameOk` is ready (`-62.2 MB` VRAM).
  - Pre-allocated `stillTarget()` and `stillWorldTarget()` in `warmHouse` and
    kept `still`, `stillWorld` and `peaksGeo.prev` allocated across scroll
    (eliminating `67–149 ms` mid-scroll FBO deletion and
    `checkFramebufferStatus` stalls).
  - Skipped compiling inactive device geometry (`tabletProgram` on landscape,
    `laptopProgram` on portrait) during idle warm-up.
- **Shader, CPU & DOM hygiene (`meadowShader.js`, `peaksShader.js`, `MistCanvas.jsx`, `SunToggle.jsx`):**
  - Added early `discard` after `dFdx`/`dFdy` in `MEADOW_PAINT` and
    `MEADOW_LAWN_FRAGMENT` when `dist >= uPaintNear.y` (`240 m`) or alpha is
    zero, and bounded `meadowAt.top` scissor rows to `< 242 m` when
    `peaksNow.behind` is true.
  - Guarded `skyRaw()` in `haze()` when `amt <= 1e-4`, `mistLit()` in
    `lightParts()` when `g.T >= .9999`, and `uG2` horizon fetch in `readG()`
    when `g.hit <= 0.`.
  - Discarded obsolete transform-feedback fences immediately on camera motion in
    `grassListPoll()` and `flowerListPoll()`, gated and cached `lampHitOn` on
    `deskSeen`, and skipped `--spot-x`/`--spot-y` DOM writes in `SunToggle.jsx`
    while off-screen.
- **Measured (`1440×900@2` on Apple M4, production build):**
  - House `mesh-ready`: `5,034 ms → 963 ms` (`5.2×` faster)
  - House full `ready`: `20,303 ms → 2,547 ms` (`8.0×` faster)
  - Full scroll (`0 → 1`): `98.2 fps`, `p95 17.4 ms`, `max 86.0 → 33.3 ms`,
    `0` long tasks, `RecalcStyleDuration` `149.1 → 114.2 ms`
  - House climb (`--house`): `94.1 fps`, `p50 8.4 ms`, `p95 16.9 ms`,
    `max 183.1 → 41.7 ms`, `>20 ms` frames `8 → 4`, `0` long tasks
  - Day/night switch: `120.0 fps`, `p50 8.3 ms`, `p95 9.3 ms`, `max 9.4 ms`,
    `0 > 20 ms`, `0` long tasks
  - Idle & at-rest draws: `120.0 fps` (`0 > 20 ms`), `opening 4.0/s (1 call)`,
    `desk 25.9/s (5 calls)`, `pool-night 25.9/s (12 calls)`,
    `pool-day 52.4/s (10 calls)`, `pool-frozen 0.0/s`
  - Checks: `test:unit` 88/88, `test:adaptive` 9/9, `hygiene` 21/21 passed.

## 0.5.30 — 2026-11-22

Temporal mountain reprojection while scrolling, Mali / Galaxy S21 shader
slimming, scroll CPU & spike cleanup, and measured at-rest redraw throttling.

- **Temporal mountain reprojection & horizon scissor (`peaksShader.js`, `MistCanvas.jsx`, `?reproj=0` off):**
  - Ping-pong `peaksGeo` / `peaksGeo.prev` FBOs (zero copy, disposed on resize
    & unmount) reuse valid interior mountain pixels during scroll with 2-step
    rotation + parallax refinement, 4-neighbor silhouette edge guards,
    pre-reprojection analytic meadow checks, `coarseT` foreground occlusion
    rejection, and a 1-fetch `H()` surface drift guard — snapping to a fresh
    native `1.0×` march on the first still frame.
  - Added height-scaled `horizonClipY` + strictly-in-rim `READ_G` analytic
    meadow fast-path to scissor below-horizon rays on desk and house views
    while staying off during the high descent over the valley.
- **Mali / Galaxy S21 shader slimming (`peaksShader.js`, `crestShader.js`):**
  - Split `COMMON_TERRAIN` into minimal per-pass chunks (`TERRAIN_BASE`,
    `TERRAIN_BAKE`, `TERRAIN_COARSE`, `TERRAIN_HOR`, `TERRAIN_GEO`), moved
    `PEAK[12]` out of `COMMON_CAM` (keeping `HERO_XZ` in light passes), and
    split `SHADE_ATMO` for `PEAKS_CONSTS_FS`: `PEAKS_BAKE_FS` `-50%` (14.2 KB),
    `PEAKS_COARSE_FS` `-53%` (13.1 KB), `PEAKS_HOR_FS` `-54%` (12.8 KB),
    `PEAKS_CONSTS_FS` `-68%` (9.8 KB).
  - Rewrote `CREST_FRAGMENT` with hoisted per-ridge scalar uniforms and a
    non-unrolled `uLoop4` loop (~4× smaller compiled IR on Mali).
- **Scroll CPU & spike cleanup (`MistCanvas.jsx`, `grassShader.js`):**
  - Camera-motion-gated `preparation.canRun()` (pauses background compiles only
    while camera coordinates actually change, never deadlocking on readiness
    holds) + `peaksNow.skipGeo` in `openingFirst()`.
  - Zero-allocation `ringRanges()` with row-level frustum early reject in
    `grassShader.js` + `grassRangeCache` in `MistCanvas.jsx` (`grass` CPU
    `1.2–2.6 ms → 0.3 ms`).
  - Preallocated scratch `Float32Array`s in `rebuild()`, skipped hidden 2D
    ridge math under 3D peaks, cached `dataset.*` DOM writes (`setDs`),
    replaced `JSON.stringify(lampPoseNow())` in `stillKeyNow()`, and skipped
    empty bird buffer uploads.
- **Measured at-rest redraw throttling (`MistCanvas.jsx`, `?restthrottle=0` off):**
  - Syncs pool rest draws to 60 Hz water/firefly ticks and desk/house rest
    draws to 30 Hz wind ticks (60 Hz when birds are active), keeping native
    `1.0×` quality and `stillWorld` (15 Hz) limited to tree leaves + meadow.
- **Verified (M4, `1440×900@2`):**
  - House climb (`contact` stretch): **`72.0 → 101.1 fps`** (`p50 8.3 ms`,
    `>20 ms` `74 → 8`, `max 533 → 183 ms`).
  - Laptop top-down → open sweep: **`115.5 fps`** (`p95 10.0 ms`, `>14 ms`
    `17 → 3`, `peaks-coarse 8.49 → 0.62 ms`, `peaks-geo 10.27 → 1.54 ms`).
  - Switch: **`120.0 fps`** (`max 9.3 ms`, `0 > 20 ms`).
  - At rest: `desk` **`117.6 → 26.0 drawn/s`**, `pool-night`
    **`120.2 → 26.0 drawn/s`**, `pool-day` **`120.2 → 51.5 drawn/s`**,
    `opening` `5.7 drawn/s`, `pool-frozen` `0.0 drawn/s`.
  - End-to-end wheel scroll past open laptop to pool verified (`0` errors);
    `test:unit` 88/88, `test:adaptive` 9/9, `hygiene` all passed.

## 0.5.29 — 2026-11-22

3D mountain rock, geological strata & snow-flute craft pass, taller balanced
central hero massif, and laptop closed top-down → open scroll speedup.

- **Alpine granite strata, tangent-space sculpting & snow flutes (`peaksShader.js`):**
  - Replaced world-space `(dx, 0, dz)` rock perturbation (which cancelled out
    vertical strata on `±Z` faces) with 3-scale pixel-footprint anti-aliased
    tangent-space `(tg, bt)` normal sculpting (macro vertical couloir flutes +
    diagonal fracture ribs, mid-scale angular cleavage, close-range granite
    micro-crag, and softer wind-fluted snow drifts; `n.y >= 0.05` safe for
    packed `(n.x, n.z)` normal reconstruction).
  - Added aperiodic alpine granite geology (`geoBand`, vertical `rib`, diagonal
    `joint`) driving `g.strata`, curvature-based couloir snow (`gully`), and
    high-altitude glacier snow flutes (`highCling`, `fluteSnow`) with steep
    cliff cutoffs so snow sweeps cleanly up upper ridges while dark granite
    buttresses punch through.
  - Upgraded `ground()` with layered dark slate / mid & pale granite, warm
    mineral streaks, dark fracture clefts, scree aprons, directional warm-vs-cool
    sky hemisphere fill (`skyDir`), softer subsurface-scattered snow crevice AO
    (`effAO`), and a soft highlight shoulder above `0.74` so sunlit snow behind
    the house preserves 3D ridge/flute relief instead of clipping flat white.
- **Taller, balanced central hero massif (`peaks.js`, `peaksShader.js`):**
  - Raised `PEAKS[0]` from `[300, 3300, 1500, 1500]` to
    `[300, 3300, 1820, 1850]`, bumped `CEILING` to `4900.`, and widened the
    hero clarity/moonlight radius (`2200..780`) so the central peak rises into
    the lower ~35–40% of the sky with wide open sky flanks for typography while
    keeping the sun, moon, misty valley, and right snow range unobstructed.
- **Laptop closed top-down → open scroll speedup (`peaksShader.js`, `MistCanvas.jsx`):**
  - Added analytic meadow plateau short-circuit to `coneReach()` (skipping
    wasted raymarch steps over the bottom ~75% of the frame) and replaced its
    4-corner ray loop with a single conservative wide-cone center ray (96 max
    steps).
  - Scoped `.24` close-spire march stride strictly behind the house
    (`t < 2600 && p.z < SHELF.z - 200`), keeping the right-hand summit behind
    the house notch-free while restoring full `.42` stride toward the desk.
  - Deduplicated granite/strata/flute noise evaluations in `geo()`
    (`~34 → ~15` noise calls/px) and used `0.55×` motion scale (`~1584×990` on
    Retina) for `pk.behind` while scrolling, snapping straight back to native
    `1.0×` at rest with generalized `uPeakAOScale` occlusion culling.
- **Verified (M4, `1440×900@2`):**
  - Laptop top-down → open wheel sweep: **`89.7 → 113.9 fps`** (`p50 8.3 ms`,
    `>14 ms` frames `88 → 17`, **`0 > 20 ms`**).
  - `npm run test:unit` 88/88, `npm run test:adaptive` 9/9, `hygiene` all
    passed, zero console/WebGL errors across opening, desk, and house day/night.

## 0.5.28 — 2026-11-22

Tier 1 & Tier 2 GPU/CPU optimizations, crisp `1.0×` climb mountains, healed
near-spire raymarch, and GPU unmount cleanup.

- **Lighter 15 Hz `stillWorld` rebuild (`MistCanvas.jsx`, `treeShader.js`):**
  Moved 100% static world passes (tree trunks/branches, lawn, sky/peaks, desk
  shadow, tree shadows) into `0 Hz` `still` when `stillWorldOk`, leaving only
  tree leaf cards and meadow wind/cloud tint at 15 Hz.
- **Pool-only `house-under` caustics (`MistCanvas.jsx`, `?poolruns=0` off):**
  Precomputes the few house runs overlapping the pool basin (`y < POOL.at[1]`)
  so 120 Hz at-rest caustics no longer resubmits the whole house + 15k leaves.
- **Hardware Early-Z restored in house depth & solid variants (`houseShader.js`):**
  Split discard-free `HOUSE_DEPTH_SOLID_FRAGMENT` (passing `vZ` from VS) from
  frayed-edge `HOUSE_DEPTH_FRAGMENT`, and moved the pool-reflection clip
  `discard` into dedicated `HOUSE_MIRROR_FRAGMENT` (`#define HS_MIRROR`).
- **Wildflowers TF live-list & early reject (`flowerShader.js`, `?flowerlist=0` off):**
  Transform-feedback live-list at rest culls ~92–94% of dead flower slots
  (`15,360 → 1,139` at desk, `984` at pool) and splits near stem+head
  (24 verts) from far head-only (6 verts), plus early `dot(vUV, vUV) > 1.0`
  reject before `atan`/`pow` and cached `flowerRanges`.
- **Glass, water, bloom & probes (`houseGlass.js`, `poolWater.js`, `bloom.js`, `mirrorProbe.js`):**
  Split `GLASS_PANE` (guarded `edgeCol` fetch on <1% edge pixels, hoisted `si`
  and inline Fresnel) from indexed `GLASS_WATER` (`82,080 → 13,937` verts,
  6× fewer VS invocations); switched `glass.tex` to native `RGBA8`; exact
  4-tap bilinear `BRIGHT` downsample (-55.6% taps) + TBDR `invalidateFramebuffer`
  in `bloom.js`; `RG16F` water heightfield + 1-pass precomputed caustics slope
  (`water-caustics-slope`, cutting 3× `waveSlope` + 5× `uField` gradient
  recomputation); one-time static `mirrorUniforms` uploads and unit-15 atlas
  rebind fixing probe feedback loops.
- **Peaks shader & climb sharpness (`peaksShader.js`, `MistCanvas.jsx`):**
  `coneReach` now reads `BAKE.outer` (`Hm`), `strata` packs into `o1.w`
  (removing 5 duplicate 2D noises/px in `ground`), dead `reach()` removed from
  `drawSun`, moon tint & 3 cloud atmospheric integrals hoisted into `20×1`
  `PEAKS_CONSTS_FS`, steep near-spire march step tightened (`0.24` within
  3.5 km, healing the sliced right-hand summit behind the house), and
  `pk.behind` restored to crisp `1.0×` with hardware `aoPass.depth` culling.
- **Cleanup:** Disposes grass/flower TF GPU resources and indexed water glass
  buffers on unmount; marks 3 completed `ROADMAP.md` rows done (`0.5.10`,
  `0.5.13`, `0.4.59`/`0.5.16`).
- **Measured (M4 `1440×900@2`, production build):**
  - `perf --house`: Day climb `109.2 fps` (`p50 8.3 ms`, `max 17.6 ms`,
    `0 > 20 ms`), Night climb `109.2 fps` (`p50 8.4 ms`, `max 24.9 ms`).
  - Rest views: opening `4.5/s` (`1` call), desk `5` calls (`1.9–2.5 ms` bench),
    pool-night `8` calls, pool-day `9` calls (`p50 8.3 ms`, `p95 9.2–9.3 ms`).
  - `test:unit` 88/88, `test:adaptive` 9/9, `hygiene` all passed, zero console
    errors or WebGL warnings.

## 0.5.27 — 2026-11-21

`devices` checks 0.5.26's grass list on the phones.

- The probe links the grass as the site does (its `vLive` read back by
  transform feedback), runs one liveness pass of 64 blades and reads it
  back; a GL error or a failed read fails the program.
- Each phone opens the desk at rest (`/?desk=0.6`) and must build the grass
  list (the site now sets `data-grass-list` to its size); screenshotted as
  `<device>-desk.png`. Not in `--climb` runs.
- Five phones: the iPhone 13 (iOS 16), OnePlus 11R (Adreno 730) and Moto G71
  (Adreno 619) pass, each building a 37,227-blade list. The Galaxy S21 builds
  it too and runs on GL, but its probe failed: its compiler ran out of
  memory at peaks-bake, before the grass, and every program after failed
  (to look into). The iPhone SE 2022 (iOS 15) still hangs (open since 0.5.24).

## 0.5.26 — 2026-11-21

At rest, only the grass blades that grow are drawn, with the same picture.

- When the camera holds, one pass of the grass's own program (`uLive`,
  transform feedback, the rasterizer off) records which blades survive its
  culls; read back behind a fence (no stall), the list then drives each
  frame's draw by blade number (`aId`, `uList`), in the runs' order. A new
  view makes a new list; `?grasslist=0` off.
- Blades through the vertex shader a frame: desk 87k → 47k, pool 65k → 28k.
  `bench` (M4 1440×900@2, 300 draws, three runs): desk by night 4.0 → 3.2 ms.
  Live GPU time at rest too noisy on the M4 to show it.
- Same picture: pool views compared against `?grasslist=0` under `freeze=1`
  matched exactly in 10 of 12 runs (the two misses changed the whole frame:
  timing, not grass); the desk varies per load (the boot prints).
- Found: the grass costs vertex work, not fill (flat at `dpr=1`), so drawing
  only the moving region would save little; far grass at 15 Hz fails the
  0.5 px rule beyond ~50 m. `bench` at the pool doesn't reuse the kept
  frame (a full redraw), and the 15 Hz rebuild of the kept world takes
  11–14 GPU ms on the M4: the next target.
- Pushed without `qa` or `devices`, on the owner's call. Transform feedback
  is new to the site: check it on the phones.

## 0.5.25 — 2026-11-21

Tooling only; the site is unchanged from 0.5.24.

- `perf`'s views at rest now wait until two 1 s windows in a row draw at
  the same rate (up to 15 s) and count for 4 s (was a fixed 3 s wait and a
  2 s window under `--gate`). The load's tail (the mirrors' last faces, the
  opening's build) was being read as redraws: 0.5.23's qa showed the opening
  at 7/s, the pool at night 41.8/s × 79 calls and the frozen pool 1/s × 168.
- `--rest-only` runs just those views, no sweeps.
- Measured on 0.5.24 (M4, 1440×900@2, `--rest-only`): opening 4.0/s × 1
  call, desk 117.3/s × 28, pool by night 120.2/s × 26, pool by day
  120.1/s × 27, pool frozen 0. The desk and pool redraw every frame by
  design (the grass's wind, the water, the steam), drawing over the kept
  frame.

## 0.5.24 — 2026-11-21

Fixes 0.5.22's desk culling on iOS 16: with the laptop, lamp and props all
left out of a frame, Safari on the iPhone 13 hung on the pool climb (no
reply for 120 s, `devices`' "unknown error"). Found on BrowserStack by
culling one part at a time; the desk, its shadows and the steam stay
culled, the laptop, lamp and props are drawn always. iPhone 13 climb
~13 fps again; iPhone 15 and Pixel 9 unchanged. The iPhone SE 2022
(iOS 15) still hangs with culling off: older, separate, open.

`qa` on 0.5.23 (full tier, run alongside `devices`): parity 47/47 (42
known gaps), switch 12/12; regress failed with no baseline (`scripts/out`
cleared); perf 4/6, scroll 64.5 fps at 1440×900@2 and 45.8 at
1728×1117@2 under the 118 gate, possibly from the parallel run. `devices
-- --climb` on 0.5.23: 11/29.

## 0.5.23 — 2026-11-21

Fixes 0.5.22's trees: the opaque tree pass failed to link (its fragment
shader read `vKind` without `flat`, the vertex shader writes it `flat`),
so the trees weren't drawn. Pushed without `qa`, on the owner's call.

## 0.5.22 — 2026-11-21

Lower GPU, CPU and startup cost at rest, on the pool climb, and on initial load — full quality at rest.

- **At rest (`A1`–`A6`):**
  - Opening 4 Hz rest fix: `peaksCovers2D()` skips 2D ridge drift, GPU crests, sky bake and ridge uniform uploads when 3D peaks cover the frame (`3.95 Hz` actual rest rate, down from `30 Hz`).
  - `stillHit` skips `peaksPrepare()` when peaks are in the kept frame and invalidates dead attachments before blitting.
  - Bloom glow cache (`bloom.js`, `?bloomcache=0` off): reuses blurred glow at rest, running only the composite pass.
  - Desk hold `still` (0 Hz static: desk, device, lamp, props, peaks) + `15 Hz` `stillWorld` (trees, lawn, shadows, meadow; bypassed while footprints are active; `?stillworld=0` off).
  - Pool-only `copyFrame` at rest (`?poolcopy=0` off): copies the full house rect once per still build, then updates only the pool rect.
  - 60 Hz `water.caustics()` synced to `water.step()` (`?causticssync=0` off).
- **Moving & climb (`M1`–`M8`):**
  - Frustum-culled all 7 desk passes (laptop/tablet, lamp, props, desk, desk shadow, steam) during the pool climb (`?deskcull=0` off).
  - Early-Z mesh-based `MEADOW_LAWN_PAINT` + `MEADOW_FLOWERS_FLAT` (`meadowShader.js`, `?meadowmesh=0` off): keeps flat ground on `MEADOW_PAINT_FLAT` with zero `gl_FragDepth` writes and tints the lawn mesh directly with `gl.LEQUAL` and matching fray discard (`-5.20 ms` / `-31%` at Pool Night `?still=0`).
  - Narrowed peaks G-buffer (`peaksGeo.texs[1]` `RGBA16F → RGBA8`, `peaksGeo.coarse` `RGBA16F → R16F`) and split `peaksShader.js` `COMMON` into `COMMON_CAM` + `COMMON_TERRAIN` (removing dead `flankAt()`).
  - Grass CPU cliff-rim culling (`chunkPastRim` in `grassShader.js`) when 3D peaks are behind the house.
  - `treeShader.js` early leaf-card corner reject, `tv * tv`, and discard-free `TREE_OPAQUE_FRAGMENT` for Early-Z on trunks/shadows.
  - Zero-allocation memoized `rgb01()` (`colour.js`), precomputed `uNightOn` in `HOUSE_FRAGMENT` (preserving `HOUSE_LIGHT_GLSL` hash for the shipped lightmap), and shared `std140` `HouseFrame` UBO (`gl.bindBufferBase` + `gl.bufferData(..., gl.STREAM_DRAW)`) with one-time sampler binds across all house variants.
  - `0.5×` moving `peaks-behind` only while scrolling (house remains `1.0×`).
- **Load & memory (`L1`–`L4`):**
  - Single-pass `terrain2(p)` in `PEAKS_BAKE_FS` computing `vec2(h8, h3)` across 5.24M heightmap texels.
  - Lazy-loaded `components/gradient/gl/houseSubsystem.js` via dynamic `import()` on `ensureWarmHouse()`, keeping 14 house/pool/probe/bloom/lightmap modules and `lightCellGrid()` out of the hero chunk.
  - Deferred `crestGpu` compile & `hashTex` allocation; `peaksKept` freed past the opening.
- **Measured (M4 `1440×900@2`, `?bench=60`, net GPU ms):**
  - Desk Day at rest: `5.20` (`?still=0`) → **`2.50 ms`** (`-52%`); `stillCheck()` `[0, 0, true]`.
  - Desk Night at rest: `5.30` (`?still=0`) → **`2.20 ms`** (`-58%`); `stillCheck()` `[0, 0, true]`.
  - Pool Day at rest: `7.30` (`?still=0`) → **`4.80 ms`** (`-34%`).
  - Pool Night: `16.80` (`?still=0&meadowmesh=0`) → `11.60` (`?still=0`) → **`6.60 ms`** at rest (`-61%`; `stillCheck()` `[0, 0, true]` with `?stillworld=0`).
  - Verified: `test:unit` (88/88), `test:adaptive` (9/9), `build`, `hygiene`, and 112-frame Day/Night scroll-flicker sweep (0 black frames, 0 console/page errors).

## 0.5.21 — 2026-11-21

No late frames at the pool at rest.

- The kept still frame has no timed refresh (it cost a whole frame every
  2 s): it's rebuilt only when its key changes, which now also holds the
  mountains' build behind the house.
- The lamp's light and pose count in the key only while the desk can be in
  the frame: a flicker at the pool no longer rebuilds the house.
- `?framegrab=1` (harness): `window.__grab(n)` reads back each frame as
  it's drawn and counts the pixels that changed. Per frame at the desk by
  day: the grass ~10% (1.4% by more than 2 levels), the meadow's paint
  0.3% (none by more than 2), the trees none; at the pool by night the
  trees 0.3%, the meadow 0.3–0.6%.
- Pool at rest, 10 s at 120 Hz (M4 1440×900@2): by night 0 frames over
  12 ms (103 with `?still=0`), worst 11.6 ms; by day 1, worst 12.5.
- Same picture: 0 pixels differ, full vs kept frame, at 10 pool views.
- Pushed on the owner's call without `qa`.

## 0.5.20 — 2026-11-21

The pool climb full size again, and less at rest.

- The climb's frame at half size while it moves (0.5.17) is off, on the
  owner's call: too soft on the desk-to-pool scroll. `?climbres=1` turns it
  on for measuring. The M4 night climb is back to 0.5.16's ~36–50 fps.
- The mountains behind the house go into the kept still frame: from the
  pool not one of their pixels changes in 20 s at rest, day or night.
- The opening alone redraws 4 times a second at rest, not 10: its mist
  thickens and thins in place (no measurable slide), at most ~3 levels a
  second at its fastest pixel.
- Same picture: 0 pixels differ, full vs kept frame, at 10 pool views.
- GPU ms at rest, kept frame on vs off (M4 1440×900@2, interleaved,
  median of three): pool by night ~6.4 vs ~12.3, by day ~5.8 vs ~9.6.
- Pushed on the owner's call without `qa`.

## 0.5.19 — 2026-11-21

The frame at rest draws less, with the same picture.

- The 3D opening alone on screen redraws 10 times a second at rest, not
  120 (`PEAKS_REST_HZ`): its mist changes 4% of pixels by at most 5 levels a
  second, so each step is at most a level.
- The pool at rest keeps a still frame (`MistCanvas.jsx`, `still`): the
  house, the desk and what's on it drawn once with their depth and kept;
  each frame starts from a copy and draws only what moves. The shadow map,
  the AO's depth and the pool's reflection are skipped while it holds. By
  day the house is drawn again inside the water's rectangle (its caustics
  move), in its own order so ties at equal depth go as before. Kept by a
  key (size, night, the lamp's light and pose, the house's readiness),
  never across a scroll, switch or probe step, redrawn every 2 s at most;
  one buffer, freed when the house leaves the view and on unmount.
  `?still=0` off; `?stillcheck=1` gives `window.__stillCheck()`, the same
  instant drawn both ways and compared.
- Same picture: 0 pixels differ between the full and kept frame at 10 pool
  views by day and by night (1440×900@2).
- GPU ms at rest (M4 1440×900@2, less the bench's readback): pool by night
  10.6 → 8.9, by day 8.7 → 7.5; the opening 0.9 ms at 10 Hz, not 120.
- Pushed on the owner's call without `qa`.

## 0.5.18 — 2026-11-21

The switch's one ×3.1 step, fixed.

- On the frame a switch lands, the moon's glow in the layered fallback went
  from opacity 0.99985 to exactly 1 (same pixels, 0.02 px of movement), and
  Chrome draws an element at 1 by another route: a ~0.9/255 step on the
  glow's top edge. Its opacity now stops at 0.999 (`LayeredScene.jsx`).
  Found by logging the body layers inside `switch`'s own capture.
- `switch` (layers, every scroll, both ways): 6/6; scroll 0 day → night
  ×3.1 → ×1.3, its worst step now mid-switch.

## 0.5.17 — 2026-11-21

The pool climb at half size while it moves (the owner's motion rule), with
the same still frames.

- The climb draws at half size each way while the camera moves: its
  passes draw into the corner of the full-size targets (the house's early
  depth, the frame, the pool's reflection, the peaks behind the house) and
  the frame is scaled up onto the canvas (`showFrame`, the bloom). The
  frame the scroll stops on is full size, and so is every frame under
  `?freeze=1` (the harnesses' stills). Only where the frame has its own
  target; `?motionres=0` off (with the flight's). M4 1440×900@2, night
  climb (paired sweeps, 3 each): 36–50 → 93–101 fps.
- The sky's per-frame terms (the bodies' transmittance and light) move into
  the constants pass (`PEAKS_CONSTS_FS`, 12 → 16 texels).
- The switch's one ×3.1 step (the fallback at scroll 0, day → night)
  stays open, located but not fixed: on the frame the switch lands, the
  top edge of the moon's glow (around (1088, 112) at 1440×900) moves by a
  worst 32 px block of 0.88/255, after steps of 0.57 and 0.36. It's in
  the harness's frames, not in a capture stepped the same way by hand
  (the moon there eases out 0.33 → 0.07 → 0). Two fixes were tried and
  reverted (the rims' paint, the glow on its own layer); neither was the
  cause.
- The fonts aren't preloaded (`app/fonts.js`, `preload: false`): no text
  shows on the first screen yet, so Safari warned both preloads unused,
  ~53 KB fetched for nothing. Fetched when text first needs them.
- `perf` times the frame at rest (info, not gated; `--rest 0` skips it):
  GL holding still at the opening, the desk and the pool, frames a second
  that drew and their draw calls. M4 1440×900@2: the opening and the desk
  hold 120 (1 and 37 calls), the pool by night 71 fps (174 calls, the whole
  scene redrawn for the wind, the water and the fireflies), by day 78;
  frozen, 0.5 frames a second (the loop idles). The pool at rest is the
  next speed item.
- Found on the way, fixed before release: the half-size frame's scene
  resolution was sent before its size was decided (the sky drawn as
  ground), the house's early depth stayed full size, and the peaks behind
  the house read their shape at a quarter.
- P2 (reprojection) measured, not built: at half size the moving climb is
  already ~2× faster on the M4, which is the frames reprojection would
  help; it stays in `ROADMAP.md`.
- Checks (M4): regress 39/39 (worst mean 0.00), house parity 104/104 against
  0.5.16.

## 0.5.16 — 2026-11-20

H1: the house's lightmap shipped baked, with the same picture.

- `npm run lightmap-bake` bakes it on the M4 against a production server
  into `public/lightmap/lightmap.bin.gz` (8.4 MB of half floats → 1.25 MB
  gzipped, cached for good by its hash). The house worker fetches it where
  the browser has no bake of its own, in place of two compiles, the bake
  and its ~22 s read-back to store it (M4). Kept as half floats, not
  RGB9_E5: bit for bit the bake. Its hash (`lightmapBaked.js`) names the
  shaders, bounds, lights and mesh; the unit test fails when it's stale,
  and a stale one bakes on the device. `?lmbaked=0` bakes, `=1` downloads.
- The same picture: shipped against baked on the device, mean 0.156, max
  10, the same as either against itself (frame noise).
- `deviceProfile.js`: one place for loading choices (download or compute,
  never what's drawn). Universal today: the shipped bake but on Save-Data or
  a slow link. The device tiers plug in there (ROADMAP.md, "Device tiers").

## 0.5.15 — 2026-11-20

The checks fixed; no change to the site. 0.5.14 draws the same picture as
0.5.12 (regress: worst mean 0.04, p99 0, every scroll and desk position,
1440×900@2 and 393×852@2, day and night).

- `devices`: the Galaxy S21 was never on the 2D fallback. Its Mali compiler
  gives up (~5.5 s, empty log) only on `peaks-all`, the one-pass fallback
  the site uses only without float targets; the S21 has them and runs the
  split passes in 3D. The probe now goes on in a fresh context after a
  failed program (the ~35 after it had failed with it), and a `peaks-all`
  rejection beside float targets is a note. On iOS 15 the probe's compiles
  left Safari unable to run the site's page ("site renderer none"): the
  site is now read first (renderer and errors, a small retried read, up to
  2 min for the renderer), the probe after on a blank page, and a probe that
  takes the session down is noted, not failed. S21 and iPad 9th pass; the
  iPhone SE 2022 fails at BrowserStack's end before the page (also on
  0.5.12).
- `parity`: a regress run with no baseline fails (it saved one and passed);
  the known gap allows the painted sun's place too (2D and 3D suns differ);
  the sun-button check is off at desk positions (the lamp is the switch).
- `qa` on 0.5.14 (full): perf flat against the last run (gate 4/6 as
  through 0.5.x), switch's one ×3.1 step as before.

## 0.5.14 — 2026-11-20

A fix to 0.5.13 (from the owner's review).

- **Full size again after a scroll** (`MistCanvas.jsx`): 0.5.13 drew the
  flight's shape at half size while moving but left its scale at ½ when the
  view settled, so after any real scroll the still frame stayed half size
  and was marched again every idle frame. Pinned stills (parity) never
  scrolled, so they never saw it; parity's new settle check is for this.
- **No seam at half size**: the horizons' filtered reads stop half a texel
  inside the corner they fill (`uHorMax`; 1 at full size, so stills are
  unchanged).
- **Freed on unmount**: the far-plane shape and constants programs and the
  constants' target.
- Pushed while `qa` runs, on the owner's call.

## 0.5.13 — 2026-11-20

Faster again, with the same picture at rest (0.5.12 against 0.5.13 on
the flight, every stop, day and night, laptop and phone: 22/22 at mean
0.00, p99 0), and checks that catch a broken part.

- **The climb's peaks before the frame** (`MistCanvas.jsx` `peaksPrepare`):
  the shape behind the house is worked out before the frame's own pass
  starts (phones' tile GPUs no longer store and reload the frame mid-way),
  only where the house's depth leaves the far plane (`?peaksprep=0`,
  `?peakscull=0` off).
- **The light's per-frame terms once a frame** (`PEAKS_CONSTS_FS`): the
  sky, sun and exposure terms every pixel worked out, now in a 12-texel
  pass the light passes read (`?pconsts=0` off); the same GLSL, so the
  same values.
- **The horizons toward the bearings the light reads** while the camera
  moves; all four once it settles (`?bearuse=0` off).
- **The flight's shape at half size while it moves**, full size from the
  first still frame (`?motionres=0` off; the owner's call, CLAUDE.md:
  lower resolution in motion only).
- **The moon's disc skipped off the disc**; the mountain shaders compiled
  in parallel from load; the kept light's memory freed at the desk; the
  moon decoded before it's uploaded; the water's and bloom's programs two
  at a time; the outdoor lamp scan started where the room's ended.
- **The shape pass's terrain compiled once, not nine times** (the
  normal's four heights and the two marches in loops): for the Galaxy
  S21's compiler, to be confirmed on the phone.
- **The house builder out of the opening's chunk** (an unused re-export
  in `houseShader.js` pulled it in), and the prebuilt house cached a year.
- **Fixed before the push:** the desk vanished from the top-down view to
  the open laptop (the pre-frame pass left a 12 × 1 viewport).
- **Measured and left out:** sRGB storage for the kept light (2.31 →
  2.25 ms, in the noise, not bit-exact); Brotli for the house (Vercel
  doesn't compress `application/octet-stream`; the browser can't stream
  Brotli); a WebP moon (lossy changes it, lossless is bigger).
- **The checks** (`scripts/README.md`): parity reports the fallback's
  known gap as a gap; `qa` runs `regress` (GL against the last release's
  stills, the flight's and the desk's stops; `npm run baseline` after each
  push); parity checks the shape is full size after a scroll; `freeze`
  stops the sky's clock (a build now matches itself in `house-parity`);
  `devices` compiles on a blank page first (iPhone 15, M32 and SE 2022
  were the probe's failure, not the site's), keeps each run's logs and
  gains `--climb --costs`; perf shows the change against the last run.
- Pushed on the owner's call before a full `qa` (stopped partway:
  parity's only failures the known gap).

## 0.5.12 — 2026-11-20

The first load, lighter; the same picture (0.5.11 against 0.5.12: 0/255).

- **One WebGL2 context** (`AtmosphereField.jsx`): the renderer is picked
  by asking whether the browser knows WebGL2, not by making a throwaway
  context (30–100 ms on phones); where the real one fails, the renderer
  falls back itself, as before (`onFail`). A context lost mid-visit still
  probes before trying again.
- **The renderer's chunk asked for as the page loads**, not after
  hydration and the pick.
- **Unbounded at its one weight** (`app/fonts.js`: only the `h1` uses it,
  at 800): the preloaded fonts 82 → 53 KB.

## 0.5.11 — 2026-11-20

The flight over the peaks ~1.5× faster, with the same picture (0.5.10
against 0.5.11, every scroll stop, day and night, phone and laptop:
25/26 within mean 0.5 and p99 3, the last p99 4, mean 0.31).

- **Measured first** (`?skip=peaks-geo,…`, new: each opening pass can be
  skipped to cost it): the slow frames were all in the flight, all in the
  shape pass, and most of that in rays past the far bake box, where every
  step worked the noise terrain out (the top of the flight 68 → 31 ms
  without them).
- **The outer bake** (`peaks.js` `BAKE.outer`, `gl/peaksShader.js` `Hm`):
  the march's ground (five octaves) out to ±90 km at 88 m a texel, baked
  in eight bands after the opening shows, read while a ray is well above
  it (60 m + 0.4% of its distance); near the ground and for the final
  refine the noise itself, so the crests are where they were (`?outer=0`
  off).
- **Measured** (M4, scroll through the descent, GL; 0.5.9 → 0.5.11):
  1440×900@2 44.8 → 71.9 fps, 1728×1117@2 34.2 → 58.2, 393×852@2 90.0 →
  107.4.
- **Tried and left out** (measured, no gain): a max-height pyramid to skip
  empty cells (P5c; slower: in this ground most steps sit below their
  cell's top), marching only what shows behind the house on the climb
  (no change on the Moto, OnePlus or Pixel 7). A terrain mesh (P5a) wasn't
  built: the cost was the far rays, which a mesh of the bake boxes
  wouldn't reach.
- **Found:** the pool climb is slower in 0.5.x on the Moto G71 (~3 fps,
  ~7 at 0.4.59; the peaks lit behind the house cost ~2) and the OnePlus
  11R (~55, ~65); the Galaxy S21 (Mali-G78, Android 11) can't compile the
  opening's shape shader and falls back to the 2D scene.

## 0.5.10 — 2026-11-20

Speed, with the same picture (0.5.9 against 0.5.10, every scroll stop,
day and night, phone and laptop: equal once settled), and the 0.5.0
carry-overs.

- **The opening's shape** (`gl/peaksShader.js`, `gl/MistCanvas.jsx`): a
  block the coarse pass saw as sky marches nothing (it marched twice);
  the light's per-frame terms (the air's depth, the body's and the sky's
  light) worked once a pixel, not at every use; the stars only by night,
  the sun and moon only above −7°; a new view drawn in one pass once the
  opening is up, not eight bands and four; its uniform locations looked
  up once; dead targets dropped before they're redrawn (`?invalidate=0`);
  its targets, textures and programs freed on unmount.
- **Loading in the order things are met:** nothing else is prepared until
  the mountains are up (or 5 s), then the meadow, desk and things on it,
  then the house in the background, so nobody waits at any of them.
- **Smaller costs:** the camera's spline tangents worked once (`peaks.js`);
  the sun and lamp targets write only what changed and never read layout
  in a frame (`SunToggle.jsx`, `LampToggle.jsx`); the caustics' indices
  16-bit (`poolWater.js`).
- **Carry-overs:** the ridge scratch arrays reused only at their length;
  0.4.66's two shell variants out (the pool climb with and without them on
  the Moto G71, Pixel 6 and Pixel 7: no difference); 0.4.60's vertex
  tables kept (0.4.59 against 0.4.60 on the Moto G71, OnePlus 11R and
  Pixel 7: 7.2/7.4, 65.5/65.6, 44.5/43.0 fps).
- **Measured** (M4, scroll through the descent, GL): 1440×900@2 44.8 →
  48.5 fps, 1728×1117@2 34.2 → 40.0, 393×852@2 90.0 → 97.9.
- **Found:** the Moto G71's pool climb is ~3 fps from 0.5.x (~7 at 0.4.59);
  the OnePlus and Pixels are unchanged. For 0.5.11.
- **`parity`:** `--base-b` compares two servers (a build against a build).

## 0.5.9 — 2026-11-20

- **The hero peak apart by day too** (`gl/peaksShader.js`): within ~1.9 km
  of its summit, a soft sky fill on its faces in shade, a touch more
  light, and 70% less haze, so it stands forward of the range; by night
  it stays the one moonlit peak (now on the same narrower reach).

## 0.5.8 — 2026-11-20

- **A white day** (the owner: "WHITE, not dull"): the sun 9° up, its light
  near white, its glow white with a touch of gold, the mist, clouds and
  the sun's veil white (`peaks.js`, `gl/peaksShader.js`).
- **The hero peak alone lit by night:** a cool moonlit fill on its faces
  (within ~2 km of its summit), the snow catching most; the rest of the
  range keeps the night. Text is planned beside the peak.
- **`devices`:** a probe that returns without an errors list (the iPhone
  SE 2022) is logged, not thrown.

## 0.5.7 — 2026-11-20

The day and the switch, remade (`peaks.js`, `gl/peaksShader.js`,
`gl/MistCanvas.jsx`), to the owner's references.

- **Golden-hour day.** The sun rests 4.5° up on the left (the moon in the
  same place by night). Deep blue overhead and away from the sun, gold
  only toward it; white snow lit warm against cool blue shade; a thinner,
  bluer aerial haze; a light day grade (`uGrade`) that fades out as the
  sun sets.
- **The sun melts into the sky:** a white core, the sky round it paling
  to its warm white, a gold glow mixed in (not added over the blue, which
  went beige), and a soft starburst of uneven rays. The mist and the
  clouds glow gold only toward it.
- **A full gold moon**, its seas from the real map in one tone, its
  light lifting the sky round it.
- **A timelapse switch.** The body going crosses the sky inside the frame
  and sets at the right-hand corner of the skyline; the other rises from
  the left-hand corner into its place. The night (exposure, stars, tint)
  follows the sun's height, not the switch's clock, so it's one sky
  darkening, not two crossfading. The clouds sweep with the switch from
  its first moment and come back to the first load's at rest. The Milky
  Way (a white streak that outlasted the dawn) is gone; the clouds no
  longer fade out by night; the stars show only once it's dark.

Open: the 2D scene (grass, trees, house) isn't graded or relit with it;
the button's hit target is the old size.

## 0.5.6 — 2026-11-20

The plateau as a real mountaintop (`peaks.js`, `gl/peaksShader.js`,
`gl/meadowShader.js`, `gl/grassShader.js`, `gl/treeShader.js`).

- **One rim for everything.** `RIM_GLSL` (its lobes mirrored across
  the desk's line, since the meadow's passes run in a frame mirrored in x)
  is the plateau's edge for the terrain, the meadow's paint, and the grass.
  The flat 2D meadow no longer runs past it over the 3D terrain (the
  "invisible layer").
- **Smaller, to the trees.** The edge stands ~10 m past the farthest trees:
  90 m in front, 115 to the sides, 162 behind (`SHELF`). The woodland belt
  behind the house is gone; its trees are scattered in clumps over the
  plateau.
- **A real edge.** Gullies and crags just past the rim, rock breaking
  through the grass in outcrops, no snow on it, no knolls above the
  rim's line, a moat round the mountain so nothing near stands higher.
- **No white line.** Rays skimming the plateau from eye height spent their
  steps over the grass and missed the mountains (a row of sky). They now
  start at the rim.
- **Grass to the edge.** Seven rings, reach 104 m (were six, 56 m).
- **One mist.** Its top and density no longer change with the camera's
  height, so the flight sees the same banks throughout.
- **Snow in the trough** (the line 240 m lower there), five closer peaks
  behind the house, ground under the mist fading in drifts, and the sun
  and moon sized by angle (they shrank against the scene as the lens
  widened).

Open: the grass ring's cost (up to ~33k more instances) and the phones,
the night view, `npm run qa`, the desk camera's perspective as it pitches
to the laptop (the owner's question, 2026-11-20).

## 0.5.5 — 2026-11-20

Mountains all round (`peaks.js`, `gl/peaksShader.js`).

- The trough holds no floor to see: lesser peaks and spurs (650–1900 m) rise into and through the mist; the ground fades softly into the mist well below its floor.
- The snow line drops ~380 m over the valley, so the lesser peaks carry snow.
- The desk moves to z −1200 (from −4100): ~4.5 km from the hero's summit, ~3 km from the range's feet; the flight's middle keys follow.
- Four peaks stand 2–3 km behind and beside the house (`PEAKS`, at full scale), the valley ends close behind it, and the near bake reaches there (`BAKE.near` from z −7400), so they're detailed, not the far bake's blobs.
- The plateau hazes into distance as the mountains do (no bright line where they meet, unchecked at that view).

Open: grass blades reach 56 m (the plateau beyond is textured ground); trees not moved; perf and phones not measured.

## 0.5.4 — 2026-11-20

The meadow on its own mountain, among others (`peaks.js`, `gl/peaksShader.js`).

- The valley's floor drops from ~980 m to ~120–200 m, under the mist: the range's walls now rise from deep in it, with no green plain in the opening.
- The plateau is the top of our own mountain: past its lip (`SHELF.lip`, 120 m toward the peaks) a grass shoulder rolls over at ~7° and steepens into cliffs down to the trough; the rim is uneven, with knolls on it, and holds no snow. The meadow's paint fades out before the lip (`uPaintNear` 110–165 m).
- The plateau's ground has tufts, blade streaks and mottled patches, so it isn't plain green before the grass comes in.
- The valley ends 1.1–2.6 km behind the desk, so the range closes in around the house; the 3D mountains are now drawn on turned views too (skipped only looking steeply down).

Open: the lip still reads sharp at the desk stretch's start; the mountains behind the house are washed out and low (the far bake's ~64 m texels); perf and phones not measured.

## 0.5.3 — 2026-11-20

One world from the peaks to the house, a first cut (work in progress; the owner continues it).

- **The valley:** a meadow valley carved through the range from the hero's foot (`peaks.js` `VALLEY`), its walls the range's own mountains; the desk stands on its floor about 3.8 km from the hero (`SHELF`), the 3D floor level with the meadow's ground round it.
- **The flight:** the whole `about` stretch (now 300 lvh) flies back and down the valley facing the peaks (`DROP`), no hold at the top, easing into the desk path's first camera with no cut (`FLIGHT_JOIN`, `DESK_PATH_3D`); under the 3D opening the pull-back's stop is gone (`DESK_STOPS_3D`).
- **The 3D mountains behind the desk, the house and the pool,** in place of the 2D ridges: the desk camera as a 3D one on the valley floor (`deskPeaksCamera`, its shifted lens as `uShift`), drawn on the far plane behind the meadow scene; the 2D foot mist off there, the meadow's paint faded past 25–60 m (`uPaintNear`).
- **The terrain baked** into two textures at load (`PEAKS_BAKE_FS`; heights split for exact filtering, the mist's noise), marched with a safe margin and finished on the exact ground; the coarse pass conservative (`coneReach`), misses retried, rays skimming a valley floor taken as ground, rays from the desk starting past the meadow (`uNear`).
- **The mist** clear under its floor, thin from under it and over the valley floor; integrated only within its layer.
- **Open:** the valley floor's blur on the low glide, the hero's size from the desk, a faint line at the horizon, moving frames ~80 ms on the M4 @2 (8.3 the budget), the phones, the fallback's stills, `npm run qa`, the 0.5.0 carry-overs.

## 0.5.2 — 2026-11-19

The bodies and the ground read real.

- **The sun and moon change with height,** through the air's own light (`reach`): the sun high is a white-hot core with a tight and a wide halo and faint rays; low it stays the brightest thing in the sky, keeps its own hue (orange, then red), shows its darker rim and flattens at the horizon. The moon rises amber, through honey to silver, flattened low, its halo following. Twilight after sunset darkens.
- **The backlit faces:** light bounced off the sunlit mist and snowfields before them fills the shade facing the viewer (warm, strongest low down); shaded snow takes the sky's light paler. The sun rests a little higher (13°, was 9°), still in frame.
- **The mist:** bright (its tops lit by the body and the sky, grey-blue only in its depths, glowing toward the body), heaped (banks up to four times the low parts, no level top), lower (its floor 1050 m, was 1480), its wind one way at three scales turned to unrelated angles (no visible repeat; a switch speeds it, never reverses part of it).
- **The snow:** matte (no sheen; a faint glitter), its breakup and strata laid along steep faces rather than from above (no smears down cliffs), fine relief in the light (rough rock, soft snow); the normals central again.
- **Open:** a trace of vertical grain on the steepest cliffs (the heightfield's own detail; 0.5.3), the phones, the fallback's stills, `npm run qa`, the 0.5.0 carry-overs.

## 0.5.1 — 2026-11-19

The opening comes to life and gets light.

- **The mist drifts:** a wind field (`flowNoise`, a 128² tiling noise texture made once on the CPU) thickens and thins the mist where each ray crosses it, rolling on the sky's clock and faster through a switch (the timelapse); it only ever drifts forward.
- **A real sky's turn:** the sky turns rigidly about a pole at 42°, the camera facing south, so the sun and moon set and rise on arcs tilted to the horizon, always the same way: a dusk turns it on until the sun is down and the moon up; a dawn turns it on round (the moon setting on the right, the sun rising on the left, crossing and coming down to the afternoon), never back. Shadows follow a body across: horizons toward four bearings, blended.
- **Light:** at rest a frame is only a composite (the kept light in two parts, the ground or sky and the mist before it, and the mist's motion: three texture reads a pixel); while the light changes (a switch) one pass a frame. The sky's cirrus and Milky Way read the same noise texture instead of summing noise.
- **The first load:** the sky shows at once; the shape is built a step a frame (coarse distances at a quarter size, so the full pass starts near the ground; the full pass in eight bands; the horizons at half size in four), then the mountains fade in over half a second. No blank screen and no long frame for it (the longest is ~150 ms, compiling the shaders).
- **Measured (M4, 1512×982 @2):** rest 8.3 ms median with the mist moving; switch 8.3 ms; the shape ~150 ms of GPU work (was ~300), spread over 13 frames; sky on screen ~0.35 s after navigation, mountains in by ~0.7 s.
- **Still open:** the phones (BrowserStack), the fallback's stills, `npm run qa`, and the 0.5.0 carry-overs.

## 0.5.0 — 2026-11-19

The page opens on the hills in 3D (`ROADMAP.md`, "0.5 — the opening hills in 3D: the look brief", agreed with the owner over a run of sketches and rounds of feedback).

- **The opening:** a hero peak with its range round it, raymarched from maths (`peaks.js`, `gl/peaksShader.js`), their lower slopes lost in valley mist, snow lit warm toward the body and cool in shade with rock bands through it. In `sceneAt` as `peaks`; `?peaks=0` gives the 2D opening.
- **The sky:** real light: Rayleigh and Mie scattering with ozone (blue overhead, orange-pink-violet sunsets, the Belt of Venus, a blue twilight), cirrus and altocumulus on a layer 9 km up; by night a navy sky, three layers of stars and the Milky Way, with a blue (Purkinje) shift.
- **The bodies:** the sun a disc the toggle's size, flattened at the horizon; the moon the real moon (`public/moon.jpg`, NASA LRO, public domain, 23 KB, loaded only by night) in a waxing gibbous phase. The click is a timelapse dusk or dawn: the outgoing body sets on a curve behind the range, the incoming one rises on the other side, the high cloud sweeps across. The toggle goes straight to the incoming body. Into night now takes 3.5 s (was 1.5 s) to play it.
- **The drop:** scrolling dives into the mist (a white-out) and hands over to the 2D scene until 0.5.3.
- **Cost (M4, 1512×982 @2):** the shape and the mist are marched once per view into three float targets; a frame at rest copies the lit frame; a switch only relights: 8.3 ms median, 17 ms worst (120 fps). Without float targets one pass does both. The first shape pass after load or resize is the heavy one (~0.1 s on the M4); not yet measured on phones.
- **Devices:** BrowserStack retired four phones on 2026-11-12; `scripts/devices.mjs` swaps them (Galaxy S22 Ultra, Pixel 8, Tab S8, iPhone 16e; no budget Adreno, PowerVR or iOS 13 left). The three new shaders are in `PROGRAMS`. Not run yet.
- **Known gaps:** the layered fallback still draws the 2D opening (its stills are open), so parity at the opening fails; `npm run qa` and the phones haven't run; the 0.5.0 carry-overs (lawn MIN blend on phones, the 0.4.60/0.4.66 A/B, the fScratch guard) and the iPhone SE harness crash are open.

## 0.4.69 — 2026-11-19

Docs: the README trimmed to what's current. The per-release notes (0.4.40–0.4.68) are replaced by a short "Where it stands" section pointing to this changelog; the house's features no longer list the curtains (out since 0.4.47) and name the prebuilt house; the browser table matches `browserslist` (Safari and iOS 13 on); `npm run devices` is listed.

## 0.4.68 — 2026-11-19

- Docs only. The open items from the 0.4.60–0.4.64 audits as Planned in `ROADMAP.md` (no version yet): the vertex tables on phones, the lawn's edge on Adreno and Mali, cheaper mirror probes (measured first), the lamp loops' second scan.
- The version lines move on (the owner): `0.5.x` is the opening hills rebuilt in 3D, next from `0.5.0`; the device screen is now `0.6.x`, the header `0.7.x`, the real content `0.8.x`.

## 0.4.67 — 2026-11-19

- `hexToLms` keeps what it's converted (pure in the string; a fresh array each call), and `rgbToHex` builds its string from a table, the same result: `sceneAt` on the climb 0.16 → 0.078 ms a frame (M4, Node). A memo of `skyRamp` was slower (its stops change every frame) and was left out.
- Same picture: house parity subset 24/24 against 0.4.66; unit and adaptive tests pass.
- Phones on 0.4.66 (BrowserStack climb, median of 3): Moto G71 8.3 fps, ready 26.4 s; OnePlus 11R 66.8 fps, ready 15.9 s; iPhone 15 45.1 fps, ready 14.1 s: flat against 0.4.65 within noise (the lamp lists and the shell variants measured nothing on these three).
- Phones on 0.4.67 (measured after its push): Moto G71 8.1 fps, ready 27.2 s; OnePlus 11R 67.0 fps, ready 15.2 s; iPhone 15 44.7 fps, ready 12.4 s: flat within noise.

## 0.4.66 — 2026-11-19

- The lamps' and strips' loops fetch the light list's texel once per four entries (four ids a texel), not once an entry.
- Two shader variants for the shell, the surfaces filling most of the climb's frame: stone, render, plaster, ceiling and slab; deck, timber, paver, roof, tile, oak and frame. Compiled after ready, as the others (0.4.61).
- Same picture: house parity subset 24/24 against 0.4.65 (the same one pixel as 0.4.65's run flickered once, passed on rerun).
- Phones on 0.4.65 (BrowserStack climb, median of 3): Moto G71 8.3 fps (as 0.4.64), ready 27.7 s; OnePlus 11R 67.3 fps, ready 16.2 s; iPhone 15 45.5 fps (p95 ~25 ms), ready 11.1 s.

## 0.4.65 — 2026-11-19

- The caustics grid indexed (Uint32): each corner shaded once, not up to six times, the same uv bit for bit.
- The water's and the bloom's six programs linked in parallel during preparation (`startProgram`), before they're made, so making them doesn't stall on the driver.
- `rebuild()` packs the ridges' uniforms into arrays kept across frames, and sends the sky's texture only when a texel changed.
- Same picture: house parity subset 24/24 against 0.4.64 (one pixel flickered once, passed on rerun).
- Phones on 0.4.64 (BrowserStack climb, median of 3): Moto G71 7.4 → 8.3 fps; OnePlus 11R 66.4 → 67.4 fps; iPhone 15 35 → 44 fps (p95 38 → 27 ms).

## 0.4.64 — 2026-11-19

- The house's fragment shader skips work nothing reads: the sun's shadow taps on faces turned from the sun (all but the lawn, curtains and thin leaves, lit from behind), the lawn's ambient occlusion where no lamp lights it (by day), the indoor reflection's second `envAt`, and `envAt` at all where indoors it's only the walls; one shell test before `roomOf`'s eight boxes; `pow(x, 2.0)` and `pow(x, 5.0)` as multiplies; the lamp kinds as `else if`; the normal normalised once.
- The glass's mirrored ranges (`atan`, four noise calls) only above the horizon, facing the mountains.
- Grass blades wholly behind the eye (over 0.5 m; a blade is at most 0.42 m) rejected before their wind and shading.
- Same picture: house parity subset 24/24 against 0.4.63.

## 0.4.63 — 2026-11-19

- The house's depth pass (AO) has its own vertex shader (`HOUSE_DEPTH_VERTEX`): only the position and part its fragment reads, so the normal and ST tables aren't fetched there.
- The bloom's add pass reads the night's frame on texture unit 20, used by nothing else: no `getParameter` or rebind each night frame.
- 0.4.61's entry corrected: readiness doesn't wait on the variants.
- Same picture: house parity subset 24/24 against 0.4.62.
- Phones (BrowserStack climb on 0.4.63, median of 3 sweeps): OnePlus 11R 90 Hz ~66 fps, p95 22 ms (0.4.46: ~57.5), ready 13.1 s; Moto G71 60 Hz ~7.4 fps (unchanged), ready 25.0 s; iPhone 15 59 Hz ~35 fps (24–45 across sweeps, first measured), ready 12.2 s. Loading's build ~8–9 s on all three (the prebuilt house through BrowserStack's tunnel, likely).

## 0.4.62 — 2026-11-19

- The lamps' lightmap (0.4.45) now rasterises the lawn from its own mesh, as intended: its triangle count was passed as `lawnChunk[1]` of an object (undefined), so only the analytical fill ever ran. The stored lightmap's key moves to `lightmap-2`, so bakes kept before are dropped.
- Same picture: house parity 24/24 against 0.4.61.

## 0.4.61 — 2026-11-19

- The house's preparation, faster with the same picture: the house's own program first and the lightmap's beside it as the queue has room (none when it's kept, 0.4.59); the shader variants compiled once the first frame's programs are linked, each slotted in as it links (its vertex tables' samplers set then); the mirrors' probe faces drawn back to back (a queue result `'again'`, no idle wait between faces); readiness waits only on the mirrors the contact path can see (all four are, today), not on the variants (the house's own shader draws until each links).
- Fixes a race the faster probes exposed, which main had in milder form: a probe face could be drawn before the light's shadow map, so a mirror showed its room unshadowed; `probeStep` now draws the map for the light as it is first.
- M4, open to the house ready (median of 3, noisy): cached ~9.5 → 3.3 s, uncached ~9.2 → 6.1 s; GPU preparation ~5 → 2.2 s. Phones to be measured.
- Same picture: house parity 24/24 twice against 0.4.60.

## 0.4.60 — 2026-11-19

- The house's vertices packed 36 → 20 bytes: positions stay float32; a normal index (20 bits) and part index (12 bits) share a uint32, s and t are uint16 indices, into tables the vertex shader reads with `texelFetch` (141,939 normals, RGB32F; 909 parts and 20,488 st values, R32F; `houseVertices.js`). Every value the shaders read is the same to the bit. The prebuilt house 29.1 → 22.3 MB raw, 8.3 → 7.9 MB gzipped.
- Measured and dropped first: rounded normals without tables (10-bit 39/104, 16-bit 96/104 on full parity), 16-bit positions, half-float texture coordinates.
- Same picture: house parity 24/24 and 104/104 against 0.4.59; night screenshots right on the OnePlus 11R (Adreno), Pixel 7 (Mali) and Moto G71. Phone frame rate not yet measured (each vertex now reads four table texels).

## 0.4.59 — 2026-11-19

- The lamps' lightmap (0.4.45) is read back once after its bake (without waiting on the GPU) and kept in IndexedDB beside the mesh; a return visit uploads it, skipping its two programs and the bake. Keyed by the worker's URL, the lightmap's shaders, bounds and lights, the bake's code, the GPU and the browser; any failure bakes as before; `?lmcache=0` off (`lightmapCache.js`, unit-tested).
- Same picture: identical to a fresh bake (diff 0); house parity 24/24 against 0.4.58 (one view's single-pixel flicker passed on two reruns). M4: no measurable gain (the bake was never its cost); phones to be measured.

## 0.4.58 — 2026-11-19

- The lawn goes into the AO pass over the solid part's depth without writing it, keeping its nearest fragment by blending to the minimum (R16F, MIN): the second full-size depth buffer and its per-frame copy (0.4.49) are gone. `?earlyz=0` keeps the old path.
- Same picture: house parity 24/24 against 0.4.57.

## 0.4.57 — 2026-11-19

- The prebuilt house (0.4.56) only on touch-first devices, where building takes 5–8 s; a desktop builds it again (~1.4 s on the M4), as 0.4.56's download made its first scroll to the house slower. `?prebuilt=1` forces it, `?prebuilt=0` never.
- Phone GPUs told what they needn't load or store (`invalidateFramebuffer`, `?invalidate=0` off): the frame target's old colour at the start (the sky covers every pixel), its depth once shown, the lawn copy's depth, the pool reflection's depth.
- By night, with the frame in its own target, the bloom's last pass writes the frame and the glow onto the canvas at once, blending off: one full-screen copy and one blend fewer (`?bloommerge=0` off).
- The uniform cache allocates nothing after a location's first value (fixed-arity wrappers, values updated in place).
- House parity (`scripts/house-parity.mjs`) ~15× faster: one page per side, viewport and theme, views switched without a reload, reference and candidate in parallel; the room views run on production builds (104/104 in ~5.5 min).
- Tried and dropped: grouping the leaves by place (the visible set still keeps 59–61 of 61 leaf runs: they're outdoors, in view all climb).
- Same picture: house parity 24/24 against 0.4.56.

## 0.4.56 — 2026-11-19

- The house ships prebuilt: `npm run build`'s prebuild (`scripts/house-prebuild.mjs`) builds the same meshes the worker would (`houseBuild.js`) into one blob (`houseBlob.js`, byte for byte, unit-tested), gzipped to `public/house/house.bin.gz` (29.1 → 8.3 MB). Made fresh every build, never committed, so it can't go stale. The worker fetches and unzips it (`DecompressionStream`) in place of building (Moto G71: 7.8 s to build), past any HTTP cache by its own content-hashed URL; it builds instead in dev, on Save-Data or a slower link than 4G, without `DecompressionStream`, on any failure, or with `?prebuilt=0`. The IndexedDB copy (0.4.44) still serves return visits.
- Deferred: tighter vertex data (quantised positions and normals change every pass's input: the house, depth, shadow, AO, lightmap and the visible set), for a session of its own.

## 0.4.55 — 2026-11-19

- The house's fragment shader holds its directions (normal, sun) and its material (albedo, roughness, F0, metal, its own light) at mediump: fewer registers on phone GPUs. Positions, depth, shadow lookups, hashes, the lights' sums and every int stay highp (0.4.41).
- Same picture: house parity 22/24 against 0.4.49 (the two desk views differ by the new MacBook only); night screenshots fine on the OnePlus 11R (Adreno), Pixel 7 (Mali) and Moto G71. Moto G71 climb 7.2 fps (within noise of 0.4.48's 7.5): kept on the owner's call, as one of many small gains.

## 0.4.54 — 2026-11-19

- The MacBook remeasured off Apple's straight-on and side product images of the 14-inch PROLED model (0.4.53's photo read the lid too wide off its edge's highlight): the lid's corners 11 mm, the screen's 6.6 mm (concentric), bezels 4.4 mm at the sides and 4.8 at the top, the Dynamic Island a pill 11.8 × 5.9 mm, its middle 4.8 mm under the screen's top; the base 10.7 mm thick, its top edge near sharp and its underside rounded under (5.5 mm), the lid 3.5 mm.
- CI green again: the variant unit test expected brass in no variant; since 0.4.51 the fittings' variant holds it.

## 0.4.53 — 2026-11-19

- The desk's MacBook measured off Apple's straight-on product photo (the lid's 310.8 mm for scale): the screen the whole 3024 × 1986 panel (303.4 × 198.2 mm), even bezels (~3.7 mm at the sides, 3.6 at the top), its corners rounded concentric with the lid's (5.8 mm in a 9.5 mm corner), and the Dynamic Island inside the screen: 10 × 5.5 mm, its middle 4.2 mm under the top edge, the camera 2.3 mm right of its middle. Fixes 0.4.52's estimated island (too wide, too thin).

## 0.4.52 — 2026-11-19

- The desk's laptop is the 14-inch MacBook Pro with the PROLED XDR display (Apple's tech specs): 310.8 × 216.3 × 15 mm (was 312.6 × 221.2 × 15.5), the screen the 3024 × 1986 panel's shape at 14.2" with all four corners rounded, slimmer bezels (top 7.5 → 5.8 mm), and the camera in a Dynamic Island just inside the screen's top edge in place of the notch (its size estimated: Apple doesn't give it). Space Black as before.
- A deliberate change to the desk's look: no parity against 0.4.51 on the desk.

## 0.4.51 — 2026-11-19

- Fixes 0.4.50: making the frame's texture left texture unit 0 unbound, so a later upload failed and the night's picture was wrong (house parity 0/24 on 0.4.50; 24/24 with the fix). The unit's texture is restored.
- Three more house shader variants (`HOUSE_VARIANTS`): fabrics, cushions and rugs; books with their pages, spines and ceramics; and the walnut, brass, steel and lamp fittings, the commonest runs after the leaves.
- Measured and dropped: skipping runs under a pixel (0–5 of ~24,000 run views on the contact path are). Moved to the quality-rule list: baking the paving's lamp light (its roughness varies, so its highlight depends on the view).

## 0.4.50 — 2026-11-19

- The frame target's colour is a texture (`aoTarget`'s `frame.tex`): by night the bloom reads it in place of a full-screen copy of the canvas (`?earlyz=0` keeps the copy).
- The pool's reflection is culled to the water's part of the screen, padded a tenth of the frame each way for the ripples (`poolRect`; `?housecull=0` off).
- The path's visible set covers the leaves' runs too (`HOUSE_PVS.leaf`, by each run's box). It keeps 58–61 of 61 runs: the runs follow the order leaves are made, so they span the house; grouping them by place is a later step.
- Uniforms are sent only when a location's value changes (`uniformCache.js`; `?ucache=0` off).
- Same picture: house parity against 0.4.49. Pushed on the owner's call before `npm run qa` and the phones.

## 0.4.49 — 2026-11-19

The house's depth drawn once a frame, not twice.

- The house was drawn three times a frame: its depth for the AO, its depth
  again on the canvas (so the colour pass shades each pixel once), then
  its colour. The canvas's depth can't be copied into (the M4 refuses the
  blit: its format isn't exposed), so the frame now draws into its own
  colour target sharing the AO pass's depth, copied onto the canvas at the
  end (`showFrame`, before the bloom, which reads it there).
- The AO pass draws the solid part into that depth, then the lawn into the
  AO over a copy of it, since the frame's lawn is drawn after the grass
  (with the lawn's depth in first, blade roots moved by a pixel).
- `?earlyz=0` keeps the old path. Same picture: house parity against
  0.4.48, max 0.
- The Moto G71's climb costed by pass first (0.4.48, `--query`): skipping
  the scene, the meadow or the shadows gains nothing; the house's colour
  7.5 → 12 fps; the lamps (`hskip=lamps`) → 9.5; the trees, grass and
  flowers → 8.8; `dpr=1` → 12.7; no AO (`hao=0`) is slower (5.3).

## 0.4.48 — 2026-11-19

The house's plants' leaves as instances, as the meadow's trees are drawn.

- Every leaf `plantMesh.js` made (15,000: the olive, fig, lavender,
  coneflowers, trailing plants, bouquet) is now an instance of one of four
  templates, its shape cut as before (`leafInstances.js`): 0.84 MB of
  instances in place of 21.6 MB of the packed house (15.4 MB vertices,
  6.2 MB indices), so less to build, send from the worker, keep in
  IndexedDB and hold on the GPU.
- The house's vertex shader and the shadow map's compute each leaf vertex
  and `grid`'s normal from its instance (`LEAF_GLSL`, behind `uLeaf`), so
  every pass draws them with its own program: colour (the leaf variant),
  depth, reflection, probes and the sun's shadow. Checked on the CPU against
  the meshed leaves: all 723,600 vertices within float32 rounding (3.8 µm,
  normals 4e-8); everything else unchanged (`scripts/leaf-instance-test.mjs`).
- Leaves draw after the solid runs, culled in runs of 256 to the view (not
  by the path's visible set); `housePvs.js` regenerated (359 runs).
- Committed before house parity and the phones, on the owner's call.

## 0.4.47 — 2026-11-19

Shader variants for the house, and the curtains and clothes taken out on
the owner's call.

- **Shader variants (`houseShape.js` `HOUSE_VARIANTS`, `houseShader.js`
  `houseVariant`):** the house's fragment shader is compiled again for the
  lawn's pass and for runs of only leaves and bark, every other material's
  branch dropped at compile time, so phone GPUs need fewer registers there.
  Each run carries its variant (`houseRuns`), ranges merge only within one,
  and the draw order is unchanged. `?variants=0` draws all with the full
  shader. Variants on and off: 24/24 path views equal.
- **Removed (the owner, 2026-11-19):** the curtains and their tracks, the
  garments on the hall's hooks and in the wardrobe, its folded stacks, and
  the pool's robe (its hook stays). The towels stay. Mesh 659 → 476 runs;
  `housePvs.js` remade.
- **Pushed before the full checks** (the owner's call, to try it on their
  phone at once); `npm run qa` and the phones follow.

## 0.4.46 — 2026-11-08

Less drawn and shaded on the pool climb, with the same picture. Record:
`docs/optimization-0.4.46.md` (in git at `v0.4.46`).

- **Patterns only where seen:** the house's sub-centimetre material detail
  is computed only where its `detail()` fade is above 0.
- **The meadow's hill test only with the lawn in view:** `MEADOW_PAINT_FLAT`
  skips the mound's ray march and `gl_FragDepth`, keeping early depth; the
  painted flowers are scissored to the rows past the 3D flowers' fade.
- **Culled to the frame:** grass and flower chunks inside the finer ring,
  under the house or out of reach; trees in 18 sectors (`treeRanges`); the
  windows, water and rails each by its box.
- **Pass order for tiled GPUs:** the sun's shadow map and the pool's
  reflection before the frame's own pass, the lawn before the ground's
  shadows; the lightmap's programs compiled in parallel.
- **Phones** (BrowserStack, night, two alternating runs): OnePlus 11R
  ~52.5/49/53 → 57.5/53.7/57.4 fps, p95 33 → 22 ms; Moto G71 7.1/4.1/6.7 →
  7.5/4.0/7.4; GPU preparation 0.5–0.9 s shorter on both.
- **Checks:** house parity against 0.4.45 104/104 (the owner's
  52/52, and 52/52 at 393×852@2); night
  screenshots on Adreno and Mali match but for what moves; `npm run qa`
  full tier passed (parity 46/46, perf 6/6 at min 119.4 fps, switch 12/12).

## 0.4.45 — 2026-11-07

The lamps' light on the lawn and the roof baked on the device, and tighter
light cells, with the same picture. Record: `docs/optimization-0.4.45.md` (in git at `v0.4.45`).

- `houseLightmap.js` (new): a 1024² RGBA16F lightmap drawn on the GPU as the
  house is prepared (the lawn from its own triangles, the roof's deck); by
  night they read it instead of walking their lamps (`?lightmap=0` off).
- `houseShader.js`: the lamps' highlight in closed form at roughness 1
  (exact, so the lawn can be baked); mirrors and outdoor metal skip the
  lamps (their result was never seen); the strips' loop in its own function.
- `houseLights.js`: a cell lists a lamp only where it can light: its room
  (front rooms outdoors only through their glass), inside its cone, in
  front of a strip; lamps switched off dropped.
- Checked: 104/104 against 0.4.44 at 2/255; mid-switch (night 0.3, 0.5,
  0.7) on 11 path and garden views; OnePlus 11R and Pixel 7 night
  screenshots. Moto G71 6.5/3.3/6.1 → 6.7/4.1/6.9 fps, OnePlus 11R
  unchanged; the Moto's GPU preparation +0.7 s (the bake).

## 0.4.44 — 2026-11-07

The built house kept in the browser for return visits, and the house's
shading costed on phones. Record: `docs/optimization-0.4.44.md` (in git at `v0.4.44`).

- `houseWorker.js`: stores the built house and curtains in IndexedDB,
  keyed by the worker's content-hashed URL (a changed house rebuilds;
  older entries dropped; any failure just builds; `?housecache=0` off).
  M4 return visit: ready 7.8 → 1.6 s. Cached against uncached: 8/8 equal.
- `houseShader.js`, `MistCanvas.jsx`: `?hskip=lamps,shadow,ao,env,mat,lspec`
  compiles the house's shader without that part, for profiling (off by
  default). On the OnePlus 11R the house's shading is ~4.6 ms (lamps
  ~2.9); with all of it off, 69 fps of 90; the Moto G71 11 of 60.
- The lamps' highlights can't be baked: without them, 2/26 night views
  hold 2/255 (max 188). They need the walk over the lamps that a bake was
  to remove, so no lossless lamp bake; 0.4.45 doesn't bake.
- Checked: unit 71/71, adaptive 9/9; `devices --climb` on the OnePlus 11R
  and Moto G71. `npm run qa` skipped on the owner's call.

## 0.4.43 — 2026-11-06

The house drawn only where the camera can see it from its path, with the
same picture. Record: `docs/optimization-0.4.43.md` (in git at `v0.4.43`).

- Profiled with `?skip=` on the phones: the house is ~6 ms of the OnePlus
  11R's frame, every other pass ~1 ms; the Moto G71 is slow every frame.
- `scripts/house-pvs.mjs` (new): for 401 points of the contact path per
  device, which of the house's 659 runs can be seen, any way the camera
  looks; only large surfaces occlude, so leaves and slivers are kept.
  Writes `components/gradient/gl/housePvs.js` (~11 KB); rerun when the
  house changes (`scripts/house-pvs-test.mjs` fails otherwise).
- `MistCanvas.jsx`, `houseLights.js`: the AO depth, pre-pass and colour pass
  skip runs outside the set on the contact path (`?pvs=0` off); the house
  counts as seen by its built extent too, which reaches the stepping stones.
- Checked: 140/140 equal with and without the set (14 points, 5 screens
  including 6K and the iPad both ways, day and night). OnePlus 11R
  48.8 → 53.6 fps, Moto G71 unchanged, loading unchanged. `npm run qa`
  skipped on the owner's call.

## 0.4.42 — 2026-11-06

The plan for the rest of the speed work, and a flag to cost it on phones.

- `ROADMAP.md`: 0.4.44–0.4.48, after 0.4.43's smaller steps: the camera's
  path's visible set, the house shipped prebuilt with its shader compiled
  early, baked lighting in textures, deferred shading, reuse of the last
  frame, and WebGPU later as an added path.
- `MistCanvas.jsx`: `?skip=<pass,…>` leaves named passes out of the frame
  (the house's passes now go through the same timer), since phone GPU
  timers aren't available to web pages. Off by default: no visible change.
- The sky is already drawn after the solid things and only where none
  stands (since 0.3.7), so that step of the plan is left to the meadow.

## 0.4.41 — 2026-11-06

The garden lit again by night on phones. 0.4.40 left the front wall, the
steps and the garden dark on Adreno and Mali GPUs (found by the owner on a
Xiaomi 12 Pro): the house's fragment shaders declared no
`precision highp int`, so their ints were 16-bit on phones and the light
cells' indices (to ~58,000) overflowed. The M4 keeps them 32-bit, so the
parity matrix couldn't show it.

- `houseShader.js`: `precision highp int` in both house fragment shaders.
- `devices.mjs`: the screenshot waits until the house is ready, so a phone
  GPU's lighting can be checked by eye.
- Checked: BrowserStack night screenshots against 0.4.40 on the OnePlus 11R
  (Adreno 730) and Pixel 7 (Mali-G710): wall, steps and stepping stones lit
  on both. Unit tests 69/69. `npm run qa` was skipped on the owner's call;
  0.4.40's full QA result (perf 0/6, the layered renderer failing as well)
  is now in `docs/optimization-0.4.40.md` (in git at `v0.4.41`).

## 0.4.40 — 2026-10-30

The pool climb on real phones: each pixel walks only the lights that can
reach it, hidden house pixels are no longer shaded, and the house is drawn
only where a view can see it. Same picture. Detail and every measurement:
`docs/optimization-0.4.40.md` (in git at `v0.4.41`).

- **Light cells (`houseLights.js`, `houseShader.js`).** A 1 m grid over all
  of the lights' reach lists, per cell, the lamps and strips that meet it;
  a pixel walks its cell's lists (still by its room, in the lights' order)
  instead of its room's whole ranges (up to 29 lamps and 36 strips). 1.2 MB
  in the light data texture, built in ~16 ms when the house's program is
  made. Light baking per vertex wasn't built: it couldn't hold 2/255 on
  large triangles, for 12–24 MB.
- **No depth written twice (`MistCanvas.jsx`).** The colour pass reuses the
  pre-pass's depth instead of writing it again, so phone GPUs keep their
  early depth test despite the shader's `discard`.
- **The house culled to each view in runs (`houseLights.js`).** 2,048
  triangles a run, in the mesh's own order, each pass drawing only the runs
  in its view; the pool's reflection also skips runs below the water or
  inside a room, which it discarded anyway.
- **Load timing.** `__debugHouse().times`, and `devices --climb` prints the
  house's build and its GPU preparation.
- **Flags:** `?housecull=0` and `?earlyz=0` restore 0.4.39's drawing.

Measured:

| Phone (night climb, fps) | 0.4.39 | 0.4.40 |
|---|---|---|
| OnePlus 11R (90 Hz) | 36.1 / 30.4 / 36.1 | 51.2 / 47.6 / 51.5 |
| Moto G71 (60 Hz) | 5.0 / 1.4 / 3.6 | 6.7 / 4.3 / 6.9 |

Load: build 6.7 s and GPU preparation 5.7 s on the OnePlus; 10.1 s and
15.5 s on the Moto. The M4's paired sweeps (before the light cells) showed
no change beyond noise. Image parity: 104/104 views within 2/255 of the prepared 0.4.35 reference (worst 1/255, worst mean 0.00002), and 10/10 again after the profiling flag was removed. Not yet at the screens' rates
(90 and 60): the base scene (sky, meadow, the house's shape) costs ~11 ms a
frame on the OnePlus by itself.

QA: 0.4.39's full run was stopped after parity passed (46/46, worst mean
0.96, p99 3), on the owner's call, superseded by 0.4.40's. 0.4.40 was pushed
on the owner's call after the house parity matrix and the unit tests (69/69);
`npm run qa` follows.

## 0.4.39 — 2026-10-30

The house matches the 0.4.35 reference again, and the pool climb is drawn
once a frame, with only the plants the camera can see. Detail and every
measurement: `docs/optimization-0.4.39.md` (in git at `v0.4.39`).

- **The fitting glow, per pixel where it must be (`houseLights.js`,
  `houseShader.js`).** Since 0.4.36 each lamp triangle took one fitting's
  glow (its centre's nearest). In 705 of 22,964 lamp triangles, the stair's
  tread strips mostly, the nearest fitting changes inside the triangle, so
  parts of them glowed as a neighbouring strip: the five night failures of
  the first full comparison (living room max 8/255, porch 5, two single
  pixels). Those 705 are now tagged `FITTING_PER_PIXEL` and run 0.4.35's
  per-pixel search; every other one keeps its single tag, which matches the
  per-pixel rule at every sampled point. A triangle is sampled only when the
  winner's lead is under twice its radius: tagging costs 168 ms in the
  worker.
- **Each frame drawn once (`MistCanvas.jsx`).** `frame()` cleared `raf` on
  entry; a `kick()` during the frame (readiness and preparation callbacks)
  scheduled the next frame, and the end of `frame()` scheduled another over
  it. Two callbacks a vsync, each drawing the whole scene: 33 million
  vertices a frame at contact .6. 0.4.38 had it too. The water's and sky's
  clocks had run ~3% fast at 30 fps (the second callback's clamped 1 ms);
  they keep real time now.
- **Grass and flowers culled to the view (`grassShader.js` `ringRanges`,
  `flowerShader.js`).** All 196,608 blades and 15,360 flowers were drawn
  every frame. Each ring's rows are now tested in chunks against `boxSeen`,
  padded by a cell and the plant's reach, and the surviving runs drawn in
  their original order with a `uFirst` offset: the same instances, ids and
  picture.
- **Codex's work, kept:** the owner-approved prepared 0.4.35 reference
  (`scripts/prepare-house-reference.mjs`, now checking each insertion point),
  `house-parity.mjs --prepared-reference`, Float32 mirror uniforms reused,
  one contiguous AO depth draw, and frozen/reduced-motion views polling only
  an outstanding GPU fence.
- **Real phones measured (`devices --climb`).** `scripts/devices.mjs
  --climb [--theme] [--query]` times the pool climb on BrowserStack's real
  devices against each screen's rate (read on a blank page), with the CPU
  time inside the frame callbacks. `?dpr=` caps the pixel ratio and
  `?profileevery=` samples the pass profiler more often (profiling only).
- **Measured, image:** the full 104-view matrix against the prepared 0.4.35
  reference, 104/104, worst channel 1/255, worst mean 0.00002/255, no console
  errors (`house-parity-039-full-cull`). Unit 65/65 (three new), adaptive 9/9.
- **Measured, Mac** (pool climb `.35`–`.80`, median of three interleaved
  runs against 0.4.38 in the same session, M4, quiet machine):

  | Climb | 0.4.38 | 0.4.39 | >20 ms frames |
  |---|---:|---:|---|
  | Night 1440×900@2 | 40.4 fps | 75.8 | 855 → 317 |
  | Night 1728×1117@2 | 28.4 | 57.2 | 754 → 567 |
  | Night 393×852@2 | 61.7 | 112.9 | 491 → 0 |
  | Day 1440×900@2 | 46.5 | 88.0 | 690 → 235 |
  | Day 1728×1117@2 | 36.7 | 73.8 | 820 → 395 |
  | Day 393×852@2 | 71.5 | 117.3 | 205 → 0 |

- **Measured, real phones** (night, three sweeps; before the culling, after
  the single-frame fix): OnePlus 11R (Adreno 730, 90 Hz) ~30 → 36.7 / 31.5 /
  37.2 fps; Pixel 7 (Mali-G710, 90 Hz) ~14 → 25.2 / 23.9 / 24.6; Moto G71
  (Adreno 619, 60 Hz) 3.9 → 4.5 / 1.2 / 3.3. All GPU-bound (CPU 4–9 ms a
  frame on the newer two, 15–21 on the Moto). **Not the goal:** the owner's
  target is the screen's rate on normal phones, and 120 fps on the M4 with
  headroom. That is 0.4.40.
- **Pushed on the owner's call before `npm run qa`**, which runs straight
  after.

## 0.4.38 — 2026-10-27

- Restored full vertex sharing: house/curtain buffers total 55.15 MB,
  down from the 70.89 MB checkpoint, retaining every original vertex
  attribute and triangle.
- Prepared scene-copy/bloom target storage earlier; cached repeated
  uniform lookups, including absent locations. Warmed water passes without
  changing their state and added asynchronous GPU-completion readiness.
  Added opt-in CPU/GPU pass diagnostics and paired,
  uninstrumented pool-climb measurements. Tightened capture readiness.
- 61 unit tests, 9 adaptive tests and wheel/touch-emulated/reduced-motion
  readiness flows pass. Eight warm-up image controls are bit-identical.
  FPS runs are provisional because another active application shared system
  resources; no performance gain is claimed. Existing reference-image
  failures remain. The owner explicitly approved publishing this batch and
  moving image-parity fixes, remaining pool-climb optimization and clean
  benchmarks to **0.4.39**. Evidence: 0.4.38 record (`docs/optimization-0.4.38.md` (in git at `v0.4.38`), in git at `v0.4.38`);
  follow-up: 0.4.39 plan (`docs/optimization-0.4.39.md` (in git at `v0.4.39`), in git at `v0.4.39`).
- Production build passes. Full QA: standard GL/layered parity **46/46
  passes**; performance/memory-stress stage stopped after 21 minutes and
  marked incomplete (the process-close error is from that interruption).
  Theme-switch QA was stopped when the owner explicitly requested pushing
  immediately. These are not passes; completing QA is assigned to 0.4.39.
  Static JavaScript gzip total: 473,031 → 474,094 bytes (+1,063 bytes).

## 0.4.37 — 2026-10-27 (local development checkpoint)

Committed at the owner's request before compacting and starting 0.4.38.
This snapshot is not a verified deployment; no push is requested for it.

- Corrected fitting tags to one ID per triangle, passed as a flat integer.
- Indexed house and curtains with bit-identical Float32 attributes and
  original triangle order. Retained all original geometry; the experimental
  geometry cleanup is not included. Cleared CPU mesh-array references after
  upload, without claiming a measured process-RAM reduction.
- Deferred house generation to approach/direct entry. Added mesh/graphics
  readiness milestones for the overhead-desk/laptop holds and a sky-colour
  veil for direct house entries. Complete first-use GPU preparation is still
  pending; holds have no fixed duration.
- Added packing/readiness unit tests, raw module-attribution tooling and
  cross-version house comparison tooling. **55/55 unit tests and 9/9
  adaptive tests pass.** Documentation links/version metadata and diff
  whitespace checks pass; production checks remain pending.
- **Exact current buffers:** house 146,615,832 raw bytes → 67,325,040 packed;
  curtains 14,478,480 → 3,565,872. Combined 161,094,312 → **70,890,912 bytes
  (56.0% less)**. These are geometry buffers, not total browser memory.
  Architectural IDs 0–13 still have sharing disabled by an unsuccessful
  diagnostic; removing it is the first 0.4.38 task. The earlier ~43–46 MB
  cleanup result is not this checkpoint. Full counts are in the plan below.
- **Known visual failure:** night contact=0.50 at 1440x900@2, max 7/255,
  mean 0.000023919753/255, 34 pixels above 2/255, around a frame/wall edge.
  The expanded unindexed diagnostic reaches max 1/255. Root cause remains
  unresolved. Earlier pool-above/foyer smoke images reached max 1/255;
  foyer also reported dev preload warnings. These are partial diagnostics,
  not a completed 104-view pass.
- **Performance/QA pending:** owner reports renewed jank on the second
  climb toward the pool. No comparable current FPS improvement is claimed.
  Fresh production build/QA, full visual matrix, median-of-three performance
  and physical phone checks remain outstanding. Older 120 FPS results do
  not establish the checkpoint's performance.
- **Next:** 0.4.38 profiles the climb, completes GPU preparation and tests
  lossless rendering/memory improvements. No implementation before the
  owner's compact. Plan, evidence and continuation record (`docs/optimization-0.4.38.md` (in git at `v0.4.38`), in git at `v0.4.38`).

## 0.4.36 — 2026-10-26

Phones and the turn to the pool: $O(1)$ lamp fitting lookup, precomputed constant room fills, locked adaptive resize during motion, and warm mirror probes in idle queue.

- **$O(1)$ lamp fitting glow tagging (68,892 vertices):** Every fragment where `vPart == P.lamp` previously iterated through all 75 lights and 134 LED strips (209 iterations per lamp fragment) to compute `fittingGlow(vWorld)`. In `tagLampFittings(data)`, all 68,892 lamp vertices are pre-tagged with their matching light fixture or strip index directly in `aST.x` during mesh generation. Replaced the 209-iteration loop in the fragment shader with an instant $O(1)$ lookup, matching the original geometry with 0 mismatches across all 68,892 vertices (0.00% difference).
- **Precomputed constant room fills:** Ambient bounce fills ($L_C \cdot k \cdot 0.04$ and cove fills $S_C \cdot S_K.y \cdot sf$) depend purely on room zone and night transition, not fragment coordinates $p$, normal $N$, or eye vector $V$. Precomputed these invariant fills into rows 13–16 of `HOUSE_LIGHT_DATA` (`ROOM_CONSTANT_FILLS`) for each zone across day and night categories ($cat_0, cat_1, cat_2$). This freed `lampAt` and strip loops to cull non-reaching lights ($r^2 > reach^2$) immediately without computing GGX specular, normal vectors, or distance square roots.
- **Motion-locked adaptive resolution:** Wrapped `quality = adaptiveQuality(...)` resize triggers in `pendingResize` so resolution buffer re-allocations are strictly deferred until the camera is at rest (`!dirty && settled()`). Eliminates GPU reallocation hitches mid-turn.
- **Probe face background warmup & motion elimination:** Moved mirror cubemap probe rendering into the idle `scheduleQueue` (`warmProbes`) once house and backdrop shaders compile, pre-allocating reflection and AO targets. Restricted active probe face stepping during rendering to camera rest (`probing = !dirty && settled() && ...`), eliminating 2 extra redundant house draw calls per frame while turning.
- **Verification:** 42/42 unit tests pass, 9/9 adaptive quality tests pass, and parity passed 46/46 (worst mean 0.96, p99 3).
- **Measured** (`scripts/perf.mjs --renderers gl --viewports 1440x900@2,393x852@2 --house`):
  - **House stretch alone:** **120.0 fps**, p50 **8.3 ms**, p95 **9.3 ms**, max **9.4 ms**, **0 frames > 20 ms** on both desktop (`1440x900@2`) and mobile (`393x852@2`).
  - **Full scroll sweep:** 118.8 fps (desktop) and 119.2 fps (mobile) with only 2 frames > 20 ms.
  - **Switch & idle:** Pinned to **120.0 fps** with 0 frames > 20 ms.

## 0.4.35 — 2026-10-26

Zero-delta spatial light pruning, glass-penetration culling, and normal early-outs for house fragment shader.

- **Glass-penetration lamp culling (39 → 5 lamps):** In the exterior view (`room == 0`), the fragment shader previously evaluated all 39 interior lamps across front rooms for every fragment. Geometric and light reach analysis ($l_z + r \le \text{glassZ}$) proved 34 of those lamps physically terminate inside solid walls or deep room interiors without penetrating the glass opening. Pruned `FRONT_LAMPS` to the 5 valid lamps that can actually spill through the glass (`[36, 40, 41, 56, 71]`).
- **Foreground distance bounding:** No interior lamp reaches past $z = -60.62$, and all 19 outdoor LED strips terminate at $z \le -53.45$. For pixels in the foreground ($p.z > -60.62$ for lamps, $p.z > -53.45$ for strips), the loops are completely skipped.
- **Zero-falloff specular and normal culling:** Added early exit `if (fall <= 0.0) return sum;` in `lampAt` before computing GGX specular or eye vectors, and guarded strip texture fetches behind positive diffuse alignment ($N \cdot L_d > 0$).
- **Parity verification:** Mathematically verified exact 0.00% difference across 100,000 random points. All 19 outdoor strips, stone base grazers, step lights, and interior glows remain bit-for-bit identical with zero load time impact.
- **Measured** (`scripts/perf.mjs --renderers gl --viewports 1728x1117@2 --house`): Day/night switch p95 frame time dropped from 16.6 ms to **9.4 ms** (-43%). House sweep framerate on retina desktop increased from 94.5 fps to **99.6 fps** (+5.1 fps).

## 0.4.34 — 2026-10-26

Compile concurrency limiter, deadlock resolution, direct entry house prioritization, and measured performance.

- **Compile concurrency limiter (< 2 in flight) & deadlock fix:** Added `countInFlight(gl, ext, handles)` to actively poll pending program handles non-blocking via `COMPLETION_STATUS_KHR` before counting. Previously, handles started without immediate polling remained unready in userland, locking `canStartCompile()` forever at $\ge 2$ in flight and forcing all remaining shaders into synchronous compile stalls on scroll. With polling inside `countInFlight`, completed compiles immediately free their slots, strictly capping concurrent driver compiles to 2 while keeping the queue moving smoothly.
- **Direct entry house prioritization (`addFirst`):** Added `addFirst()` to `createPreparationQueue` using `tasks.unshift()`. On direct links to `/house` or `?contact=`, house shaders and shadow preparation are prepended to the head of the idle queue rather than waiting behind the desk and meadow sequence.
- **Queue robustness & Safari cadence:** Wrapped preparation queue task execution in `try ... catch` to warn and proceed with subsequent tasks rather than permanently halting the queue if a single step throws. Increased the fallback timer cadence for browsers lacking `requestIdleCallback` (Safari / iOS) from 16 ms to 1000 ms to avoid per-frame link stalls during the opening sweep. Removed unused `startHouseCompiles`.
- **Verification:** 42/42 unit tests pass (including passPreparation lifecycle, non-blocking in-flight tracking, and retry fairness checks), 9/9 adaptive quality tests pass, and 21/21 production hygiene checks pass.
- **Measured** (`scripts/perf.mjs --renderers gl --viewports 1440x900@2,1728x1117@2`; `scripts/out/perf/perf-2026-10-26T08-08-43-584Z.json`): P50 frame times are fully restored to **8.3–8.4 ms** (120 Hz vsync restored from the 16.6 ms compile-contention drop). Stutter during scroll is dramatically reduced:

  | Renderer | Viewport | Scroll fps | p50 | p95 | Over 20 ms | Long tasks | Worst frame |
  |---|---|---|---|---|---|---|---|
  | GL | 1440×900@2 | **111.6** | **8.3 ms** | 16.4 ms | **4** (was 119) | 1 (207 ms) | 200.1 ms |
  | GL | 1728×1117@2 | **93.3** | **8.4 ms** | 16.8 ms | **10** (was 605) | 2 (302 ms) | 225.1 ms |

## 0.4.33 — 2026-10-26

Shader compilation pacing, non-blocking queue backoff, and pop-in elimination.

- **Blocking draws on active frames (`wait = true`):** Restored `wait = false` parameter to `pollPassProgram(gl, ext, handle, wait = false)` and threaded `wait` through all pass getters. During `draw()`, active frames block synchronously on program link status if needed rather than skipping passes, ensuring the desk, grass, trees, and house never pop in or render as missing on rapid scrolls or direct links. The idle preparation queue polls with `wait = false` (non-blocking).
- **Staggered idle shader compilation:** Replaced the monolithic burst of 14 simultaneous shader compiles at page load with lazy, staggered starters. Secondary passes kick off compilation 1–2 per idle slot ordered by scroll approach (meadow paint/flowers/foot -> grass/flowers -> trees -> desk -> active orientation device -> second device -> lamp -> props -> steam -> birds). Prevents compiler contention in Chrome's GPU process on ANGLE Metal backends. Pass getters lazily start their own compilation on-demand if invoked before their idle turn.
- **100ms backoff on pending idle steps:** In `createPreparationQueue`, steps that return `'pending'` while shaders compile in the driver now back off by 100ms before scheduling the next idle slot, eliminating tight rIC wake loops and redundant `cleanGL()` state cleans during multi-second compile windows.
- **Early house compilation approach trigger:** Extended `rebuild()` to start house compilation earlier on the descent (`desk > 0.05 || contact > 0 || houseSeen || lawnSeen`), allowing heavy house shaders and shadows ample time to complete before the camera turns toward the house.
- **Verification:** 39/39 unit tests pass (including passPreparation lifecycle and retry fairness checks), 9/9 adaptive quality tests pass, and 21/21 production hygiene checks pass.

## 0.4.32 — 2026-10-26

Full-quality loading and optimization: non-blocking parallel shader compilation, lived-in style consolidation, and analytics.

- **Non-blocking parallel shader compilation:** `KHR_parallel_shader_compile` integration. Shaders and programs compile and link on background driver threads starting at page load. Program completion is polled each frame non-blocking via `COMPLETION_STATUS_KHR`, eliminating main-thread stalls during the hero day/night switch (0 long tasks, 0.0 ms) and cutting scroll long-task stall time by up to 74%. Passes draw as their programs complete without freezing the main thread.
- **Deferred house compilation:** Heavy house, shadow, glass, and depth shader compilations and idle queue preparation are deferred until reaching the desk stretch (`desk > 0.1 || contact > 0`) or navigating directly to `/house` or `?contact=`. Visitors who stay on the opening mountain view never compile house shaders, protecting lower-end mobile GPUs (e.g. Vivo Y21 context loss). Independent subpass tracking guarantees meadow effects (paint, flowers, foot mist) are never permanently cached as missing.
- **Compare tool removed:** Removed the 0.4.28 vs 0.4.31 HUD toggle on `/house`, deleted `houseStyling.js`, and eliminated all 30 `isLivedIn()` conditional branches across `furniture.js`, `homeDetails.js`, `houseRooms.js`, `washrooms.js`, and `houseMesh.js`, permanently adopting the 0.4.31 lived-in look and reducing worker code size and execution overhead.
- **Idle queue & device warming:** `scheduleQueue` yields when frame slices are busy (`deadline.timeRemaining() < 4`) and requeues pending driver compiles without busy-waiting. Laptop vs tablet warming order respects viewport orientation (portrait warms tablet first, landscape warms laptop first).
- **Vercel Analytics:** Mounted `<Analytics />` from `@vercel/analytics/next` in `app/layout.jsx` gated on `process.env.VERCEL` to prevent 404s and console errors during local QA and tunneling; paired with planned `/privacy` route in documentation.
- **Shader constant & memory reuse:** Reused `AO_DISC` in `houseShader.js`, cached `L_P(i)` in `lampAt`, and preallocated persistent TypedArrays for ridge veils in `MistCanvas.jsx`.
- **Devices** (`npm run devices`, `/?contact=0.6&theme=night`): **31/31 devices pass** on BrowserStack Automate. The Vivo Y21 (PowerVR GE8320) passes cleanly by night with zero WebGL context loss.
- **Measured** (`scripts/perf.mjs --gate --dropout 0 --house`; `scripts/out/perf/perf-2026-10-26T05-44-23-294Z.json`): **Perf gate 3/6** (118 fps, at most 3 frames over 20 ms). The day/night switch stall is completely eliminated (0 long tasks, 0.0 ms across all viewports; worst frame 9.4 ms at 120.0 fps). On desktop GL (`1440×900@2`), scroll long-task time fell from 724 ms to 188 ms and worst frame was cut from 274.9 ms to 108.3 ms; on phone GL (`393×852@2`), scroll long-task time fell from 339 ms to 50 ms and worst frame fell from 183.7 ms to 66.6 ms.

  | Renderer | Viewport | Scroll fps | Over 20 ms | Long tasks | Worst frame | Switch fps |
  |---|---|---|---|---|---|---|
  | GL | 1440×900@2 | 67.3 | 119 | 2 (188 ms) | 108.3 ms | 120.0 |
  | GL | 1728×1117@2 | 49.7 | 605 | 3 (296 ms) | 133.3 ms | 110.7 |
  | GL | 393×852@2 | 113.1 | 4 | 1 (50 ms) | 66.6 ms | 120.0 |
  | Layers | 1440×900@2 | 119.8 | 1 | 0 (0 ms) | 24.9 ms | 120.0 |
  | Layers | 1792×1120@2 | 119.9 | 1 | 0 (0 ms) | 24.9 ms | 120.0 |
  | Layers | 393×852@2 | 120.0 | 0 | 0 (0 ms) | 16.7 ms | 120.0 |

  House contact stretch sweep (`perf -- --house`, GL):
  - 1440×900@2: 25.8 fps, worst frame 200.8 ms
  - 1728×1117@2: 15.8 fps, worst frame 258.1 ms
  - 393×852@2: **118.2 fps**, p50 8.3 ms, max 17.0 ms, **0 frames > 20 ms**

## 0.4.31 — 2026-10-26

Styling: the lived-in pass across the house.

- **Foyer:** floating walnut shelf under the mirror with turned-brass key tray; stoneware umbrella stand by the door; coir matting set flush in a brass frame at the threshold.
- **Living:** fluted walnut acoustic slats floor-to-ceiling behind the TV; coffee table group of three (plain oversized books stacked off-angle with ribbon marker, ribbed smoked-glass candle with dark wick, soapstone bowl with brass spheres); corner-draped sofa throw with fringe.
- **Dining:** brushed-brass napkin rings; ribbed crystal water tumbler by each wine glass; arching olive branch in table roses.
- **Kitchen:** fluted walnut island tambour on knee-side; turned walnut salt cellar with brass spoon; secondary prep tap on island; dimpled organic lemons.
- **Study:** stitched saddle-leather blotter; turned brass pen cup with steel ruler; open linen sketchbook with ribbon marker.
- **WC & En-suite:** champagne-bronze cross-handle taps; amber apothecary soap bottle; rolled waffle towels in walnut basket; 3 folded white bath sheets in open vanity cubby; slatted teak bath bridge with waffle washcloth, sponge, and candle.
- **Stair & Landing:** 5 mm dark wall recess shadow gap per tread; charred-wood plinth with bronze sculpture on landing.
- **Bed & Closet:** crystal bedside carafe with upturned tumbler + brass valet tray on left nightstand; open hardcover book face-down on right nightstand; open wardrobe drawer with segmented velvet watch/jewellery organizer; angled shoe shelf with brass heel stops.
- **Terrace & Bar:** limestone drum table with chilled tumblers and lime wedges; clear ice cubes and real lemons in bar.
- **Compare tool (`/house`):** interactive HUD toggle button in the dev `/house` viewer to live hot-swap buffers between 0.4.31 (Lived-in) and 0.4.28 (Classic).
- **Measured** (`npm run perf`, the full run before the commit, about
  1.5 h; `scripts/out/perf/perf-2026-10-25T20-19-49-442Z.json`): the
  baseline for `0.4.32`. **Perf gate 2/6** (118 fps, at most 3 frames
  over 20 ms):

  | Renderer | Viewport | Scroll fps | Over 20 ms | Long tasks | Worst frame | Switch fps |
  |---|---|---|---|---|---|---|
  | GL | 1440×900@2 | 87.5 | 18 | 4 (724 ms) | 274.9 ms | 118.7 |
  | GL | 1728×1117@2 | 73.7 | 34 | 4 (723 ms) | 290.7 ms | 96.7 |
  | GL | 393×852@2 | 116.9 | 3 | 2 (339 ms) | 183.7 ms | 120.0 |
  | Layers | 1440×900@2 | 110.4 | 9 | 1 (61 ms) | 792.5 ms | 114.7 |
  | Layers | 1792×1120@2 | 118.3 | 0 | 0 | 17.4 ms | 120.0 |
  | Layers | 393×852@2 | 119.9 | 0 | 0 | 16.7 ms | 120.3 |

  At rest every case holds 120 fps (main thread 52–56 ms/s for GL, 70–87
  for layers). Dropout 6/6 clean; the 5K and 6K sharpness crops were
  taken. Most of the GL sweeps' misses are their four long tasks (about
  720 ms together), the stalls `0.4.32` is for. The house sweep
  (`perf -- --house`) wasn't run.

## 0.4.30 — 2026-10-25

The house's lights fixed on Adreno phones, and `0.4.29` undone.

- **The lights on Adreno (`houseShader.js`, `MistCanvas.jsx`):** on
  Qualcomm's GPUs `0.4.28` lit the garden green, the upstairs yellow and
  a spot by the door violet. Reproduced on a real OnePlus 11R (Adreno
  730) on BrowserStack. The cause: the shader held its 134 lights and
  strips in `const` arrays indexed in a loop, which Adreno's compiler gets
  wrong. They're now one RGBA32F texture (`HOUSE_LIGHT_DATA`, a row per
  array, read with `texelFetch`) on unit 16, since 0–15 are taken (bloom
  holds 14). The look is unchanged: by night on the Mac it matches
  `0.4.28` but for the fireflies (mean difference 1.3/255).
- **`0.4.29` reverted.** Its repacking into `vec4` arrays left the
  dynamic indexing in place (on the owner's Adreno phone it turned the
  house and its lawn white), dropped each light's night share and each
  strip's own colour, and shipped the lived-in styling untested. The
  styling waits on the branch `styling-0.4.31`, for `0.4.31`.
- **Kept from it:** `?theme=day|night` (`ThemeProvider.jsx`, the theme
  script in `app/layout.jsx`) and `devices --path`, which opens each phone
  where a change is; its default is the house by night.
- **Devices** (`npm run devices`, the house at `?contact=0.64`): by day
  31/31 pass; by night 30/31. The Vivo Y21 (PowerVR GE8320, 2019) loses
  its context compiling the house's fragment shader, 2 of 3 runs at night
  on this build, 3 of 3 on `0.4.28`: an old limit of the shader's size,
  not this fix, left for `0.4.32`.

## 0.4.29 — 2026-10-25

Reverted in `0.4.30`: the lived-in styling and a repacking of the house's
light arrays meant to fix Adreno, which made it worse there.

## 0.4.28 — 2026-10-25

The house lit to the lighting brief (`ROADMAP.md`, "Lighting brief
(`0.4.28`)"), agreed with the owner over eight rounds of questions after
research into how luxury homes are lit and what the perception research
supports; built on a dev route beside the shipped lighting, compared, and
made the only lighting ("V2 is peak").

- **One light format, by room.** The brief's lights are data
  (`houseLightPlan.js`); `houseLights.js` sorts them by room, so a pixel
  weighs only its own room's lights (outside, its own and the front
  rooms' through the glass): far fewer per pixel than every light in the
  house. Each light: its reach, strength, kind, colour, its share on by
  day and by night, when it comes on in the switch, its fitting's glow;
  each strip: its line, direction, fall-off, spread and how much of it is
  bounced round its room. Before the old tables went, the refactor drew
  the shipped lighting pixel for pixel (indoors identical; outside only
  the wind, fireflies, water and grain moved).
- **Floating ceilings** in the main rooms, their coves washing the band of
  ceiling round each panel and filling the room; downlights few, each a
  baffled spot aimed at something (a table's centre, the canvas at 30°,
  the island's flowers, a door, the stair's head), fading out past its
  beam as a real one does (no rim).
- **Statement pieces:** opal globes cascading through the stair's void,
  both floors; a brushed-brass linear pendant over the dining table;
  brass sconces with reading arms by the bed, aimed onto each side of it;
  a brass ring with an opal diffuser in the walk-in closet.
- **Every corner:** the living room's bookcase lit down its uprights, the
  TV wall grazed, side tables with lamps, the fig (it was never placed)
  lit from its pot; the kitchen with its cooking done; the foyer's front
  wall washed, its mirror backlit, the door's frame lit; the stair's step
  lights and a line in its rail; the study a library; the washrooms'
  bookmatched walls grazed, light either side of their mirrors, the bath's
  cove, the shower's floor wash, the vanities' glow; the bedroom's
  picture light, reading lamp, backlit mirror and the glow under the bed,
  hidden at the base's edge so it floats; the closet lit down every bay;
  the guest room winding down; the upper passage's skirting, picture light
  and lit door frames.
- **Outside**, a step under the rooms' glow: the stone base grazed from its
  foot, the timber by the door washed, a line along each cantilever, a
  faint one under the roof's coping, the entrance steps lit, moonlight
  dappled from the trees by the house, the pool's coping glowing,
  lanterns by the loungers, a line at the balustrade's foot.
- **The switch:** the coves and lamps come on first, the accents next, the
  facade and the garden last. **By day** the statement pieces low, the
  washrooms' mirrors and grazing, the coves softly on.
- **Exposure** checked against the owner's frames: a fifth down at night, a
  lamp's light softened close to its shade (one by a wall burned a spot
  into it), the coves a third down.
- Optimisation is now the last `0.4` release, after the walk and the
  contact form (the owner).

## 0.4.27 — 2026-10-25

The interiors' design pass (`.impeccable/critique`, the owner's choice of
four, and the details): light by room, a table for two, the art, the
marble, and the washroom's window.

- **Lighting by room.** Each room lit for its use, each its own colour
  (`ROOM_TONE`: about 2700 K through the house, 2200 K in the bedrooms,
  3000 K in the washrooms, the bar 2400 K), so from the meadow the house
  reads lived in, not a lit box: the living room the brightest, its
  reading lamp the focus; the dining table under its pendant; the kitchen
  down to its under-cabinet light; the bedroom's ceiling off and its
  bedside lamps low; the study only its desk lamp; the wardrobe and the
  guest room nearly dark. The bar has two narrow spots in the soffit (a new
  kind, a tight cone) and its shelf strips throw tight pools on the
  bottles. Every fitting glows as its own light is set (an off one dark).
  By day the rooms in use keep their lamps, pendants and strips on at part
  strength (`ROOM_DAY`), the downlights off but the washrooms'.
- **The table laid for two**, across its end toward the garden: their
  chairs pushed back and turned, a glass of red each; the rest bare but
  the flowers.
- **The art varied by composition, not colour:** five kinds of picture
  (soft fields, stacked fields, ridges into haze under a low sun, a
  survey's contours, a disc over a horizon), each drawn true to its shape;
  a large painting on canvas in a black float frame over the dining table,
  a pair of small contour maps in the study, a tall print on the landing,
  a long one over the bed.
- **Marble cut on purpose:** slabs with their veins along their length;
  the island's veins folding over its waterfall ends; cladding set out
  from each room's centre, the walls floor-to-ceiling slabs with no join
  across, each bookmatch centred on its vanity or the shower's rain head;
  the vanities and tops one piece, not crossed by the cladding's joins.
- **The WC's slot window** was covered by its marble: cut round it, the
  vanity, its mirror's light and its downlight centred under it.
- **Walnut's pores** ran across the grain (close to, dashes cut through
  it): now long along it and fine across.

## 0.4.26 — 2026-10-25

The owner's review of `0.4.16`–`0.4.25`, and the flicker from afar.

- **No flicker as the camera turns to the house.** The picture frames'
  layers sat 1–3 mm apart (a back board behind the print, the print under
  the mount, each box's own back behind its face), which the depth buffer
  can't separate from 35 m: rebuilt with nothing within a centimetre. The
  brass rails over the terrace glass are about two pixels tall from the
  desk, their highlight flipping orange to grey frame to frame: the house
  shader widens a highlight by how far the normal turns within a pixel and
  bends that normal toward the eye (geometric specular anti-aliasing). The
  bar's shelf strips hung a centimetre under their shelves and their light
  lines lit the shelves' own undersides: the strips are set into the
  shelves, the lines moved to them, a strip lights nothing behind its
  face, and a strip thinner than a pixel gives only its share of it.
  Checked frame to frame with 2 cm camera steps at 30 m, day and night.
- **The roof** restyled flat: a deck of large pale porcelain pavers on
  pedestals, open-jointed, in a dark basalt gravel margin, two frameless
  skylights (the sedum read as a fungus).
- **Marble** veins as Calacatta's: the level lines of a folded field,
  meandering and forking, bold with a soft halo, finer veins and hairlines
  between (they were bent sine waves).
- **Mirrors** see the outdoors past the windows, softly: each probe draws
  the hill's lawn, then a backdrop of sky, the woods' crowns and the
  meadow (it was the sky's colour).
- **Fireflies** by night, a fifth kind in the birds' pass: 108 glows round
  the desk, along the way and in the garden, flashing each on its own
  rhythm. (Declaring `uKind` in the bird vertex shader needed `highp` in
  both stages, or the pass doesn't link.)
- **Flowers** in the dining vase: garden roses, cream to blush, and
  eucalyptus.
- **By the pool:** a striped towel over a lounger, white towels rolled on
  the table, a robe on a hook by the bar.
- `ROADMAP.md`: this release written in, the optimisation renumbered
  `0.4.27`, and future plans (the owner's real wardrobe, a bar redesign,
  the walker redesigned together, the contact form later).
- Not measured: the owner asked to push without QA for this release.

## 0.4.25 — 2026-10-25

The pool framed for every screen.

- **The pool fits the frame:** the hold over the pool was one framing for
  every frame shape (a portrait one from higher up), so the pool was small
  on a short desktop or a phone held sideways (a third of the height) and
  nothing reserved room for the contact form. The hold now zooms so the
  pool and its coping span up to a share of the frame's width (88 % of a
  narrow frame's, 60 % of a wide one's, running smoothly with the aspect,
  no step) and at most half its height (`POOL_FRAME`, `poolFit` in
  `deskCamera.js`). On a phone held upright it spans nearly the width; on
  a phone held sideways or a short desktop it fills half the height with
  deck round it; on a laptop it's as before. The zoom eases in over the
  approach (`poolFit` 0 before the hold's keys), so the path stays
  continuous and reversible.
- **Open:** where the contact form sits against the pool is still to
  design; the camera and geometry stay as they were otherwise (the
  plan's other options, a lower camera or a reshaped pool, weren't
  needed).
- **Measured:** unit tests 28/28.

## 0.4.24 — 2026-10-25

Butterflies, and the walker designed.

- **Butterflies** (`butterflies.js`), a fourth kind in the birds' pass on
  the same clock: a slim body with antennae, a forewing and a hindwing a
  side (each a fan from its root, both faces, hinged on the body's axis).
  Four species by seed: a painted lady (orange, black tips spotted white),
  a cabbage white, a common blue, a brimstone. 36 of them: gathered by the
  flowers round the desk, strung along the way to the house, and round
  its forecourt planters and hill. Each wanders low on its own path,
  bobbing, beating at 8–11 Hz out of step with the rest, gliding now and
  then, and every 9–15 s it settles on a flower for a while, its wings
  opening and closing slowly. By day only (none by night, none under
  reduced motion), like the birds.
- **The walker's design** (`personMesh.js`): stylised, small in the
  frame and seen from behind, never a likeness. 1.78 m, about seven and a
  half heads; an off-white linen shirt untucked with its sleeves rolled to
  the forearm and the collar open, navy chinos to the ankle, tan leather
  shoes, short dark hair. Built on a skeleton: every limb a tapered form
  between two joints of a pose (pelvis, spine, neck, head, shoulders,
  elbows, wrists, hips, knees, ankles, toes), the clothes over them, so
  the walk to come only moves the joints. Three poses: standing, and a
  stride's contact and passing keys. Lit by the house's pass.
- **Not the walk yet:** the figure isn't on the page; `?person=x,z,yaw,pose`
  stands it anywhere to judge it in place (checked beside the desk, along
  the way and before the house, by day and by night). The scroll-driven
  walk and the pool sequence need their own scope.
- **Open:** butterflies' night treatment (none for now; moths?), the
  robe/towel for the pool, the character's palette.
- **Measured:** unit tests 28/28.

## 0.4.23 — 2026-10-25

Marble washrooms.

- **Italian marble throughout** both washrooms (`washrooms.js`): slabs a
  little proud of every wall and the floor, cut 1.2 × 2.4 m on the walls
  and 1.2 m square on the floor with a fine join between, the floor honed,
  the wall behind each vanity bookmatched (each pair of slabs mirrored
  about its join). The marble's veins follow each face's own plane now
  (they ran in streaks down a wall, being read from the floor's), and are
  softened and broken along their length (they were inked lines).
- **A toilet in each** (one wasn't apparent; the en-suite had none): a
  wall-hung bowl, hollow, its rim rolled, the seat and hinges, the lid up,
  on a marble-clad ledge to a metre that hides the cistern, a brass flush
  plate with two buttons.
- **The vanities:** a floating walnut unit with doors, a marble top,
  vessel basins with brass taps from the wall; a mirror three times as
  wide as it's tall over it (1.2 × 0.4 m in the WC, 1.8 × 0.6 m over the
  en-suite's two basins), lit from behind its top and bottom edges, a glow
  under the unit. Each mirror has its probe (`0.4.18`).
- **The en-suite's shower:** a walk-in in the far corner, a marble wet
  wall with a lit niche (bottles in it), a rain head flush in the ceiling,
  a hand shower on a slide rail with its hose to the mixer, a linear drain
  along the wet wall, glass on two sides, the corner open to walk in. The
  bath stands by the front wall, clear of it (the old fittings
  overlapped).
- **Warm, strong light:** downlights over every fitting (three in the WC,
  five in the en-suite, stronger), strips behind the mirrors and in the
  niche (three new `HOUSE_STRIPS`), and both rooms keep their lights partly
  on by day, since they've only a slot of window.
- **Open:** the marble's variety and the fittings' finish (brass) were a
  pick; the veining could go further toward a real Calacatta's.
- **Measured:** unit tests 28/28.

## 0.4.22 — 2026-10-25

The bar, and the house lived in.

- **A mini-bar on the terrace** (`homeDetails.js`), against the timber
  wall beside the bedroom's glass, facing the pool, clear of the way into
  the bedroom: a walnut counter on a recessed plinth with a stone top
  overhanging it, doors with brass bar pulls, a glass-fronted wine fridge
  at its end; two floating walnut shelves on the timber over it with
  bottles (wine's and spirits', green and amber glass) and stemmed
  glasses, each lit by a strip under its front (two new `HOUSE_STRIPS`,
  outside); a tray with tumblers and a shaker, a bowl of lemons; two
  stools before it. Two of the terrace's uplights stood where it is; one
  moved beside it.
- **Sockets and switches:** one family of plates, 86 mm square, brushed
  brass, a socket's face a dark well with its pins' holes, a switch's a
  rocker. Sockets where things plug in: by the TV's console and the sofa,
  the dining wall, over the kitchen's counter, the study's and the guest
  room's desks, over each nightstand. Switches by the front door and the
  bedroom's and en-suite's doors.
- **The Home display:** a slim tablet on a wall mount in the foyer, by
  the front door, its screen the house's controls drawn in the shader
  (rooms as tiles over a deep wallpaper, a few lit warm, a climate tile
  with its dial), glowing day and night. Not interactive.
- **Open:** the bar's design, the plate finish, the display's placement
  and what it shows were picks (the plan left them to agree).
- **Measured:** unit tests 28/28.

## 0.4.21 — 2026-10-25

The entrance's coats and the walk-in wardrobe.

- **Garments made as garments** (`garments.js`; they were soft rounded
  slabs, one shape for everything): each is cut to its kind (a shirt, a
  knit, a coat, a dress, trousers), a front and a back round a fullness
  that thins to the seams, shoulders following the hanger's slope, soft
  folds running down and deepening toward the hem, sleeves hanging at the
  sides and tapering to the cuff, a collar, a coat's buttons, trousers
  folded over the bar. Each hangs on a hanger: a walnut bar shaped to the
  shoulders, a brass hook over the rail.
- **The entrance:** a walnut hook rail on the wall with three brass
  hooks; two coats (navy, camel) on hangers and a knit scarf over the
  middle hook, its ends falling either side, fringed. Clear of the mirror
  and the bench (they crowded them as one mass on a rail).
- **The walk-in wardrobe:** a run of walnut cabinetry along its back wall,
  60 cm deep and 2.4 m tall on a recessed plinth: bays of long hanging
  (coats, dresses), double hanging (shirts and knits over trousers), and
  shelves of folded knitwear (each piece with its rolled fold at the
  front) over three drawers with brass pulls. Brass rails; a light strip
  under the shelf over each rail and under each shelf, lighting the
  clothes by night (two new `HOUSE_STRIPS`). Garments spaced as they're
  kept, each a touch off the line.
- **Open:** the garments, colours and finishes are a pick (the plan left
  them to discuss).
- **Measured:** unit tests 28/28.

## 0.4.20 — 2026-10-25

Shelves, frames and the dining table.

- **The bookcase styled:** its single things were a shallow bowl or a
  cup-like blob. They're now a tall stoneware bottle beside a small round
  vessel, a polished brass sphere on a stone block, or a print propped
  against the back, leaning. About one compartment in five is left to one
  of them (one in eight before), so the case has room in it, and the
  stacks laid flat have something on top (a brass dish, a small pot).
- **Frames made as frames are:** a stepped walnut moulding 4 cm wide (a
  raised outer lip, then two steps down toward the picture), a brass slip
  inside it, a white mount with its window cut on a bevel (its white core
  showing round the opening), the print set behind the window, then the
  back board; each layer still millimetres clear of the next, so nothing
  flickers. The prints had a hard seam down their middle (a pattern
  bug); each is now its own soft abstract (two colours drifting, a band of
  a third, three palettes by its variant), under a faint glass sheen.
  Still abstract: no photographs, nothing personal.
- **The dining table:** the angular bottle in the middle is a thrown
  stoneware vase (a full belly, a short neck, a turned-out lip, hollow down
  the neck), and each of the eight seats has a place: a white plate on a
  stoneware charger, a fork (four tines) on a folded linen napkin to the
  left, a knife and a spoon to the right, in brushed stainless, each
  turned to its chair.
- **Open:** flowers in the vase and glassware weren't added (left to
  discuss).
- **Measured:** unit tests 28/28.

## 0.4.19 — 2026-10-25

Upholstery and the curtains' ties.

- **Pillows and cushions rest where they're held** (the owner: the same
  downward shift and flattening on the beds and the sofa): every one of
  them was tilted the wrong way, its top toward the foot of the bed or the
  front of the seat, so its lower edge sank into the mattress or the seat
  and it seemed to slide forward. Each now stands with its foot on the
  surface under it and leans back against what's behind it: the beds'
  euro pillows on the panel, the sleeping pillows on the euros, the accent
  cushion on those (each a hair off square), the sofa's and the lounge
  chair's scatter cushions on the seat against the back cushions.
- **The sofa's throw clears the arm:** it lay on the arm's own face, so
  the grey upholstery broke through the brown. It follows the arm's section
  now (its faces, rounded corners and top) a centimetre off, as thick as a
  folded wool throw (two faces 8 mm apart, the hems rolled), down to rest
  on the seat inside. Built in five pieces, each faced out from the arm,
  so its shading never turns inside out (a single grid flipped normals
  block by block).
- **The curtains' ties:** a thick rigid ring of rope (18 mm, a perfect
  ellipse standing off the cloth) is now a slim braided cord (9 mm, its
  three strands plaited) wrapped round the gathered waist from the hook
  on the wall's side, sagging a little at the front, knotted at the hook
  with a few turns, a small tassel (a wrapped head, thirty fine threads)
  hanging from it. By night it still shrinks into the hanging stack.
- **Open:** the beds' duvets already lie on their mattresses; nothing
  moves, so the shift was the poses alone.
- **Measured:** unit tests 28/28.

## 0.4.18 — 2026-10-25

Doors, hardware and reflections.

- **No banding on the doors:** the walnut's rings followed a face's
  second coordinate, which on a door is its height, so every door was
  striped across at an even 2.4 cm. A door's grain runs up it now (walnut
  `.6`, also on the front door and the tall cabinet doors), and the rings
  wander unevenly, as a sawn board's do.
- **Real hardware:** the doors' levers were rods floating 3 cm off the
  leaf. Each is now a lever on a rose each side, its neck out from the
  rose and the lever bending off it toward the hinge, at a metre up
  (`lever()`, `meshKit.js`). Every drawer and cabinet pull was a flat
  block; they're brass bar pulls on two posts, each post on a small foot,
  with rounded ends (`barPull()`; `pullOn()` in `furniture.js`). The front
  door has a long one each side; the sliders' meeting stiles have slim
  black ones on posts, on the face away from the other track so they
  clear it.
- **Mirrors reflect the room** (they were a grey shine, the env's):
  every mirror gets a probe (`mirrorProbe.js`), its room seen from a metre
  in front of it as six 384 px faces drawn by the house's own pass into
  one atlas. A mirror's pixel follows its reflected ray to its room's box
  and reads what the probe saw there (box-projected), so the reflection
  shifts with the viewing angle. The faces are drawn one a frame while
  the house is in view and that mirror is within 28 m, nearest first, and
  again as the switch relights the house, so they match by day and by
  night. Inside a probe the mirrors are plain glass (no mirror in a
  mirror). All five mirrors are covered (foyer, WC, bedroom, en-suite's
  two); `?mirror=0` turns them off. The layered fallback has no house, so
  nothing changes there.
- **Open:** what's past a window shows in a mirror as the sky's colour
  (the probes draw only the house). The probes are a fixed 384 px; their
  cost (a house draw per face while they're drawn, 21 MB of atlas) is for
  `0.4.26`.
- **Measured:** unit tests 28/28.

## 0.4.17 — 2026-10-25

Exterior architecture, the pool and the railings.

- **A roof built up as one is** (it was a plain slab): the slab; a fascia
  all round in two layers, a deep band of render under a bronzed metal
  coping that stands up as a low parapet, with a dark shadow gap between;
  a soffit of timber boards recessed into the overhang over the terrace
  and round the sides, the downlights in it; inside the parapet a sedum
  roof in drifts (greens, olive, rust) with a margin of pale gravel (a new
  `roof` part); two scuppers at the back into downpipes that run back
  under the soffit and down the wall, on brackets, to gratings.
- **The olive's pot:** a thrown stoneware pot in a dark glaze, wide at the
  shoulder, a rolled lip and a foot, soil 6 cm down inside it (it was a
  plain block). Its uplight sat on the old block's rim; it's on the deck
  beside the pot now, throwing up into the tree.
- **The pool inside the glass:** at 3.8 m front to back its coping ran
  15 cm past the terrace's edge and through the glass. It's 9 × 3.1 m, its
  far side where it was, so a strip of deck runs between its coping and
  the glass. (Moving it back instead would have put its basin into the
  living room's ceiling.)
- **Gold rails:** a brushed-brass handrail caps the terrace's glass (the
  panes seated in its slot), with a knuckle at each corner and a rounded
  end at the walls, and the landing's glass round the stair's void the
  same. The stair's sloped rail over its glass is brass too (walnut
  before), to meet them.
- **The stair's rail meets its posts:** it ran on its own line, a slope
  off the posts', so it floated 14 cm over the lowest. It's laid through
  every post's top now, with a rounded end at the foot and a knuckle where
  it turns flat at the landing.
- **The stair's lights by night:** each tread's LED, a 5 mm sliver, is an
  opal diffuser 1.2 cm deep, and the light it throws is brighter and wider
  (1.0 strength, 1.7 m, from 0.45 and 1.2 m), so the treads glow.
- **Open:** the roof's profile stays flat (the plan left it to discuss);
  the sedum and gravel are a pick. The stair's wall rail stays black steel.
- **Measured:** unit tests 28/28.

## 0.4.16 — 2026-10-25

Landscape and planting, the first of the owner's feedback batch
(`ROADMAP.md`, "Upcoming patch releases").

- **Flowers the whole way to the house:** the meadow's 3D flowers grew in
  three rings round the camera to 13 m, and the painted ones drop out once
  a flower is under a pixel, so on the approach they filled only the
  bottom of the frame. Six rings now, out to 64 m (10 slots a cell, not
  6). A ring's cells keep about the same density on screen at any
  distance, and far off the drifts set the share that grow, so they keep
  their shape. A stem that would have to widen past three times its own
  width is left out (the head stays, two pixels at least).
- **Grass as full round the house as at the desk:** blades grew in five
  rings to 32 m at 1600/d² a m², so the hill was bare paint from the
  approach, and the hill's grass was mown to under half height. Six rings
  to 56 m, 32 blades a cell, 5000/d², the hill's grass the meadow's height.
  None is drawn with the camera over 32 m up (`GRASS.over`), as before.
- **Branches end in twigs:** every twig ended blunt, a tube cut flat at
  70 % of its width poking through the leaves. Twigs now taper to a point
  and fork two to four fine twiglets off their outer half, which carry
  the leaves. Branches still narrow 30 % to where their leader carries on.
- **The entrance planters planted properly:** they were solid blocks, the
  steel coping a plate over the whole top, so no soil showed. They're
  hollow shells now, the coping a rim round their walls, with a heaped bed
  of dark mulch (bark chips catching the light) 7 cm down. The clipped
  box balls at each end (the owner's "circle with pokey things": 420 tiny
  leaves on a sphere) gave way to coneflowers, with leaves at the soil,
  stems with a leaf or two, rust cones and drooping pink petals. The bed is
  planted in drifts (grass, then lavender or coneflowers by a slow wave,
  each spot nudged off the line) rather than a repeat.
- **Land behind the house:** six clumps of trees past the hill, with gaps,
  their crowns under the roof from the approach, and a belt of woodland
  175–220 m out. Trees away from the mountains haze as the ground does
  there (`TURNED_HAZE`) instead of toward the mountains' mist (purple
  silhouettes otherwise).
- **Open:** gentle terrain behind the house and a distant ridge (the
  plan's suggestion) aren't built; the ground is still one plane past the
  hill. Perf isn't re-measured: more grass, flowers and trees cost frame
  time, left for `0.4.26`.
- **Measured:** unit tests 28/28.

## 0.4.15 — 2026-10-25

- **CI's hygiene passes again:** Turbopack writes an empty source map (no
  sources) for a web worker's chunk group, the house's, even with browser
  source maps off (`experimental.turbopackSourceMaps: false` doesn't stop
  it), and hygiene fails on any `.map` under `.next/static`. A `postbuild`
  step (`scripts/strip-empty-maps.mjs`) deletes only maps with no sources,
  so a real one would still fail.
- **Hygiene reads the build the server runs** (`NEXT_DIST_DIR`): locally it
  read `.next/static`, a stale build, while QA served `.next-qa`, which is
  how the 0.4.14 push passed `qa` and failed CI.
- **perf `--house`:** the contact stretch swept alone and reported apart
  (info, not gated, not in `qa` for now: the owner). At 1728 × 1117 @2:
  65.4 fps, p95 25.2 ms, 200 frames over 20 ms; the whole-page sweep in the
  same run 94.3 fps.
- **Measured:** unit tests 28/28; hygiene 21/21 on the production build.

## 0.4.14 — 2026-10-25

- **No flicker on the kitchen and the pictures** (the owner: the same
  glitch as the door frames): surfaces a millimetre or less apart, which
  the depth buffer can't tell apart from across the garden, are now built
  as the real things are. Cabinet and drawer fronts (the kitchen run, its
  wall units, the island, the tall unit, the console, the nightstands, the
  bedside table, the dresser) are 19 mm doors standing 2 mm off their
  carcasses (`DOOR`, `HINGE`), their pulls on their faces; the sink's rim
  and the hob stand 5–8 mm proud of the marble; a picture is a 3 cm
  walnut moulding round a back board, its mount laid in it and the print
  5 mm proud of the mount; a mirror's glass sits in its frame's rebate;
  the TV's glass sits in its bezel, 6 mm clear of its body.
- **The upstairs glass opens in the middle** (the owner): its middle
  panel slid over the one on its left, like the ground floor's.
- **The curtains untie by night instead of closing** (the owner): the
  tie-back comes off and the stack hangs straight from the head in deep
  folds at the same end, a little fuller at the hem; tied again by day.
- **The house appears as soon as it's built:** a frame at rest redraws
  when the worker's mesh arrives (0.4.13 left a still frame without it).
- **Measured:** unit tests 28/28.

## 0.4.13 — 2026-10-25

- **No stall on the first turn to the house** (the owner: "crazy lag when
  the camera spins", after a hard refresh): the house's mesh took 6 s of
  main-thread JavaScript the first time it was needed, mid-turn. It's now
  built in a worker (`houseWorker.js`) as the page loads, and its programs,
  the shadow map, the water, the birds and the bloom are made one to an
  idle moment while the reader is still at the desk. A fresh load scrolled
  through the turn: worst frame 508 ms before, 58–67 ms after (dev server,
  1440 × 900).
- **The house's passes run only when it's in the frame** (`boxSeen`): they
  ran from the moment the camera had turned 50° toward it, so the top-down
  turn over the desk paid for the house's shadow, depth, glass and lawn
  unseen. GPU ms over the turn (contact 0.25, 1728 × 1117 @2): 32.1 → 14.6.
- **Small leaves in fewer pieces:** a leaf under 8 cm (the lavender's, the
  creeping fig's) is a 3 × 2 grid, not 6 × 4, and a lavender floret 3
  rings, not 6; their outline and curve the same, the planter close up
  unchanged. The house's mesh: 5.10 → 2.97 million vertices, 6.0 → 2.0 s.
- **Measured:** unit tests 28/28. No QA run.

## 0.4.12 — 2026-10-25

- **The meadow goes on behind the house** (the owner: the house looked
  placed on an island in fog): turned away from the mountains' painted
  plane, the ground used to haze into the sky within 58 m. Now the meadow
  runs on to the horizon, hazing into the air as distance thickens
  (`TURNED_HAZE`: from 60 m, 1 − e^(−d/350)).
- **The hill's lawn is the meadow's grass:** its colour taken as the ground
  under the camera takes it (between the blades near, the grass from afar
  farther, about the meadow pass's tint), unmown (no stripes), hazed the
  same, and its foot dithered over its first metre of height so it gives
  way to the meadow over metres of ground instead of at a ragged edge.
- **The meadow's paint goes up the hill** (the owner: "why did we remove
  the grass around the house?"): the lawn is drawn after the grass and the
  ground, and the meadow pass finds where each ray meets the hill (marched
  over its foot, then halved down onto it) and writes the hill's depth
  there, so its clumps, strokes, prints and painted flowers carry on up to
  the house. The wildflowers grow on the hill too now, at its height, and
  the grass and flowers stop only at the stone base and its steps
  (`underHouse` fitted to them; it reached 1.8 m past the base).
- **Measured:** unit tests 28/28. No QA run.

## 0.4.11 — 2026-10-25

- **The camera turns while looking down** (the owner: not the walker's
  eyes, and no turn that sweeps the sides): 0.4.10's first-person walk is
  gone. The camera rises back over the desk to look straight down at it,
  and only then turns, slowly: the ground turns 180° under it as it
  drifts back and up, the desk staying in the frame. Facing the house, it
  tilts up to it along the path, comes up to it, and goes up and over onto
  the pool as before (the hold's top toward the house again). The path is
  where the person from the desk will walk, in a later version.
- **Kept from 0.4.10:** the landing's open panel, its bench on the bedroom
  wall, the curtains by both open panels tied by night (the person's way
  in), and the house and pool drawn whenever the camera is up at the house.
- **`contact` is 500 lvh** (was 800).
- **Measured:** unit tests 28/28 (the 0.4 camera test checks it turns only
  while looking straight down). No QA run.

## 0.4.10 — 2026-10-25

- **The camera walks to the house** (the owner: "follow a man leaving the
  desk and entering the house"): from the reading position it stands up
  looking down at the desk, turns round looking at the grass at its feet
  (so the meadow's sides never sweep past), lifts its eyes to the house
  and walks the path at eye height (1.65 m over the ground under it), up
  the steps, in through the open glass, behind the sofa to the stair, up
  it, round on the landing, out onto the terrace with the mountains ahead,
  to the pool's edge, then rises off it to look straight down at the pool
  (the hold, its top now toward the mountains). The walk is a spline
  through waypoints (`WALK`, `deskCamera.js`), paced evenly, looking a
  stride ahead; the camera gains an `x` channel.
- **The way through:** the landing's glass panel is the one open now (onto
  the terrace), its bench moved to the bedroom wall; the curtains by both
  open panels stay tied back by night. The house and the pool draw
  whenever the camera is up at the house, whichever way it faces.
- **`contact` is 800 lvh** (was 400): the walk's length.
- **Measured:** unit tests 28/28 (the 0.4 camera test now checks the walk's
  heading and eye height). No QA run.

## 0.4.9 — 2026-10-25

- **Limestone** (`paver`): the forecourt paved in honed 90 × 60 slabs in
  stretcher bond, each its own tone, pitting and bedding, sunk dirty
  joints, a slight lippage and eased arrises; the steps' treads 4 cm
  slabs of it overhanging their set-back risers by 3 cm, the nose rounded.
- **A creeping fig** (`trailing`) over the planters' fronts: stems over the
  lip and down, thick with small rounded leaves in two ranks, turned out
  to the light (it replaces the rosemary's bare stems).
- **Daylight indoors:** a room with a wall of glass is lit by its bounce
  everywhere, not only near the glass (`open` 0.55 at least; the indoor
  sky light ×1.6).
- **Tied curtains:** seven deep folds in the gathered column, a soft blouse
  over the tie, pinched at it, flaring to the hem; the tassel a wrapped head
  and 26 threads.
- **The stair's handrail:** walnut, sloped with the stair, on a steel post
  clamped to each glass panel's top (the panels a little lower), turning
  flat at the landing.
- **Measured:** unit tests 28/28. No QA run.

## 0.4.8 — 2026-10-25

- **Fix:** a lamp fitting floated 6.85 m up over the path: the porch's
  ceiling fittings were drawn for every kind-1 light, and the bollards are
  kind 1; now only those under the cantilever.
- **Books** (`book`): a page block (`pages`, its leaves' lines), boards
  proud of it, a rounded spine with headcaps (`spine`): each its own
  design (a dark or paper label, gilt or ink title and author, a
  publisher's mark, head and tail rules); stacks and leaners too.
- **Pillows** (`pillow`): two faces sewn at a welt, full in the middle and
  thinning to the seam, the sides drawn in to ears, creased from the edge;
  every pinched cushion (the sofa's, the beds', the chairs') is one.
- **Marble** on the kitchen's run and the island (and its waterfall ends).
- **The stair's open side:** frameless laminated glass, a panel a tread,
  two steel clamps each (the balusters and the walnut rail gone).
- **The landing's bench** moved clear of the void's glass.
- **Forecourt planters:** board-formed concrete (plank marks, tie holes),
  a steel coping, mulch; a mixed bed (`grassClump` feather reed with
  plumes, `lavender`, a clipped box at each end, `trailing` rosemary over
  the front); step lights in the cheek walls.
- **Curtains tied back** like a real tie-back: the width gathered to a
  column, cinched at two thirds down by a twisted jute rope (`rope`) with
  a tassel, bloused over it, flaring to the floor in rounder folds.
- **Day and night in the house** (`houseNight`) follow the scene's own
  switch, not the sky's brightness (a dusk sky read half dark by day, so
  the curtains half closed and the lamps half lit).
- **Measured:** unit tests 28/28. No QA run.

## 0.4.7 — 2026-10-25

- **The stair:** 7 cm walnut treads cantilevered from a 4.5 cm walnut
  stringer on the wall, an LED under each nosing (the strip that ran
  through the middle of the stair now only lights, `hidden`); black steel
  balusters from every tread to a walnut handrail up the open side; the
  wall rail on brackets.
- **Bookcases** (`bookcase`): compartments of ~0.8 m bays between
  full-height uprights, shelves offset bay to bay, a plinth and a top;
  books standing, some leaning on the last, some stacks laid flat, and only
  now and then a single thing (a bowl, a vase, a propped print); their LED
  strips hidden.
- **Walnut:** straight grain with cathedral figure, sap streaks, pores.
- **Birds:** the painted ones are gone entirely; the swallows' near flock
  hunts round the desk (centre 11 m out, 1.3 m up at least).
- **Measured:** unit tests 28/28. No QA run.

## 0.4.6 — 2026-10-24

The house's lighting by night (the owner: "fancier").

- **LED strips** (`HOUSE_STRIPS`, line lights from their nearest point,
  each shining one way, by room): under the kitchen's wall units, along
  its toe-kicks and the island's, under the stair's treads, washing the
  wall behind each bed's panel, under the nightstands, along the bookcase;
  each a thin bright line where it's fitted.
- **Outside:** uplights (kind 4, a narrow beam up) at the columns' feet,
  under the timber panels, along the stone base from the lawn, into the
  olive; four bronze bollards down the path.
- **Exposure:** interior lamps toned down to pools; by night the house's
  shading rolls off toward white (a film's shoulder) instead of clipping.
- **Bloom** (`bloom.js`): by night round the house, what burns (past 0.9)
  taken to a quarter size, blurred in two widening passes, added back.
  `?bloom=0` leaves it out.
- **Fix:** the living room's bookcase faced the study's wall.
- **Measured:** unit tests 28/28. No QA run.

## 0.4.5 — 2026-10-24

Overlaps, and finer furniture (the owner: "elite and finer design and
taste").

- **Overlaps:** partitions stop 4 mm inside their door frames (they shared
  the frames' planes and z-fought); window frames sit 2 mm in from their
  openings; doors hang 12 mm in from the jamb, short of the floor and the
  head.
- **Dining chairs** after Wegner's wishbone: back legs curving into a
  steam-bent top rail that sweeps round into the arms, a Y splat of bent
  plywood, turned front legs, a woven paper-cord seat (`cord`) dished on
  round rails.
- **The dining table:** a Calacatta marble top (`marble`: veined, threaded,
  polished) on two oval walnut pedestals.
- **Beds:** a channel-tufted wall panel behind the bed and its stands, an
  upholstered base on a recessed plinth, a welted mattress, a 4 cm duvet
  (both faces) draped over the sides and foot and turned back, a wool
  throw, euro, sleeping and scatter pillows, floating walnut nightstands,
  glass globe pendants (the bedside lights moved to them).
- **Measured:** unit tests 28/28. No QA run.

## 0.4.4 — 2026-10-24

The birds (the owner: the painted ones were "1/10"), the glass that
slides, the curtains that tie back.

- **Birds in 3D** (`birdShape.js`, `birdFlight.js`, `birdShader.js`):
  meshed per species (a body, a head and bill, eyes, a tail, two wings of
  an arm and a hand, their trailing edges feathered or, for the kite and
  the goose, fingered), drawn instanced; the arm turns about the shoulder
  and the hand about the wrist (lagging it) as they beat, both sweep back
  as they glide; banked into their turns by speed² / radius. Swallows (15:
  low over the meadow and round the house, ~10 m/s, ~7 Hz in bursts), a
  pair of red kites circling a drifting thermal (rare slow beats), a
  skein of seven geese in a V every ~2 minutes (2.9 Hz, each a beat behind
  the one ahead). All a pure function of the sky's clock; thinned with the
  sky's life, none by night or under reduced motion. Lit by the sun and
  sky, the light through their wings, hazed with distance. Under the desk
  camera only the far flocks among the ridges are still painted.
- **Sliding glass**: the front glazing as panels in their own frames on
  two tracks; one on each floor slid open over its neighbour.
- **Curtains** (`curtainMesh`): each built twice, tied back (a gathered
  stack pinched at a tie-back, swagged below) and drawn closed, the house's
  shader moving between them with the night (`uMorph`): tied by day,
  closed by night, closing with the switch.
- **Measured:** unit tests 28/28. No QA run.

## 0.4.3 — 2026-10-24

The house, carried further (the owner: perfect the house before any
cuts; no QA until the push).

- **Caustics** (`poolWater.js`): the sun through the surface onto the
  floor, Evan Wallace's area method on a 420 × 178 grid, once per colour
  at water's index for it (so the net splits at its edges), from the
  field plus the wind's ripples (`WAVES_GLSL`: six trains, 11 – 47 cm, at
  deep water's speeds) and a constant chop of small drops.
- **The pool mirrors the house**: the house drawn again reflected in the
  water's plane (at half the canvas), shown by Fresnel and
  rippled by the surface.
- **Grass on the mound**: the blades rise with it (`MOUND_GLSL`), mown
  shorter, none under the stone base; no flowers on the lawn.
- **Ambient occlusion**: a full-size depth pass of the house each frame;
  the house's shader darkens its ambient and bounced light where
  neighbours stand within 30 cm in front (corners, seams, under things).
  The same pass is a depth pre-pass: each pixel of the house shaded once.
- **Fixes:** the en-suite's cladding z-fighting its walls; the bath an
  open bowl with a rolled rim (`soft`'s `lower`); the stair's downlight off
  the void; the wardrobe's door off the bed's wall; pillows without welts;
  shadow taps turned by interleaved gradient noise and offset more where
  the light grazes.
- **Furniture:** dining chairs in solid walnut (tapered splayed legs, raked
  back legs into the posts, apron, stretchers, a welted crowned seat, a
  bowed upholstered back); tops as true slabs (flat, a bullnose edge).
- **The sky turned away:** past the plane the ridges and bodies aren't
  computed at all (20 → 8.9 GPU ms at the house hold, 1728×1117@2, no
  house). Profiling switches `?hao=0`, `?glass=0`, `?mirror=0`,
  `?caustics=0`.
- **Measured:** unit tests 28/28; GPU at 1728×1117@2 with the house, 20 ms
  at the house hold and 31 ms over the pool (over budget: the owner chose
  to perfect first). No QA run.

## 0.4.2 — 2026-10-24

The house rebuilt (the owner, 2026-10-24: 0.4.1 was "2/10"; every surface
lit as its material, every room real), with the pool's water. The plan
is `docs/parts/house.md`.

- **Plan:** ground floor (foyer and front door, open living and dining,
  floating stair, kitchen, study, WC), upper floor (landing over the
  stair's void, main bedroom, walk-in wardrobe, en-suite, guest room);
  partitions with framed, open doors; band windows at the back. The
  terrace cantilevers 4.4 m over a porch, the pool in it, its basin the
  porch's roof on two steel columns.
- **Meshes:** walls with thickness and openings (`houseMesh.js`); rooms
  (`houseRooms.js`); furniture as made (`furniture.js`: stuffed piped
  cushions, a draped duvet, eased tops, lathed ceramics, brass, a TV);
  the house's own plants (`plantMesh.js`: olive, fiddle-leaf fig,
  boxwood); `meshKit.js` gains `soft` (superellipsoids) and `obox`.
- **Light:** a sun shadow map (`houseShadow.js`, a rotated Poisson
  filter); physical materials (GGX, Fresnel, per-part roughness, procedural
  patterns filtered by their footprint); daylight in through the front or
  back glass; by night 41 lights by room (`ZONES`), out only through the
  front openings, with bounce.
- **Glass and water** (`houseGlass.js`), over copies of the frame: glass at
  n 1.52 with dispersion, Fresnel per angle for a two-faced slab, roller
  wave, laminated tint, edges to the millimetre; the scenery reflected
  (sky, ranges, meadow). Water from a GPU height field (`poolWater.js`,
  256 × 112, pointer drops), per-colour refraction (n 1.331–1.337) to the
  basin, pure water's absorption.
- **`/house`** (dev only, never built for production): a free camera
  through the house (`freeCam.js`, `HouseExplorer.jsx`), with jump points
  to every room.
- **Measured:** unit tests 28/28; no console errors at every jump point.
  No QA run (the owner: QA before the push).

## 0.4.1 — 2026-10-24

The house in 3D (the owner, 2026-10-24: built like the desk, not
painted).

- **The mound** (`houseShape.js` `MOUND`, `moundY`): a dome 3.2 m high,
  68 × 56 m, meshed in rings; a mown lawn in faint stripes, lit like the
  meadow round it (the grass's far colour under the sky, a little haze), its
  foot frayed into the meadow so there's no line round it. No blades on it.
- **The house** (`HOUSE_BOXES`, `RAILING`): a coursed stone base half sunk
  in the mound with a forecourt and ten steps; a ground floor of white
  render, glass in dark frames and a timber panel; the terrace slab round
  the pool's hole, its decking, the coping, the tiled basin and the water;
  a set-back upper floor and its roof over the terrace; a steel railing
  round the terrace's open sides. One mesh (`houseShader.js`), lit live
  like the things on the desk, the glass and water mirroring the sky
  (`METAL_GLSL`); shadows traced per pixel against its five big boxes
  (`HOUSE_OCCLUDERS`). By night the panes glow, each its own, and the pool
  is lit from under the water.
- **The pool** moves with the terrace (9 × 4 m, its water at 6.75 m); the
  pool hold follows it.
- **Measured:** unit tests 28/28; stills at 1440×900 by day and night. No
  QA run (the owner: QA before the push).

## 0.4.0 — 2026-10-24

The contact line opens, ahead of the device screen (the owner,
2026-10-24: the lines are now `0.4` contact, `0.5` the device screen,
`0.6` the header, `0.7` content). Like `0.3.0`, the camera first, over
grey boxes.

- **The camera turns.** It gains a yaw (`pitchOf`'s `yc`, `ys`; every
  desk-camera shader's `viewOf`, the lamp's hit outline). The far scene is
  painted on a plane only the mountains' side has: turned away, rays
  divide by a depth blended from their z to their length across the
  ground (`planeDepth`), so the sky goes on round by height, and the
  ridges, bodies and foot mist fade off the plane (`face`; the sun's hit
  target goes past `YAW_OFF`). At no yaw every pass is as before.
- **The contact stretch** (`CONTACT_PATH`, a third `DescentTrack` of 400
  lvh, `?contact=` pins it): from the reading position back up to look
  straight down at the desk, round 180° drawing back to face the house on
  the hill, then up and over onto the pool on its balcony, held looking
  straight down (higher on portrait frames, so the pool fits). The scroll
  rests on the reading position and the pool (`CONTACT_STOPS`).
- **The house and the pool** as grey boxes (`houseShape.js`,
  `houseShader.js`): a hill, two floors, a roof, the balcony's deck and the
  water, lit by the sky, no shadows. The real house is built in 3D like the
  desk (the owner, 2026-10-24; the roadmap's painted silhouette dropped).
- **The mug** holds tea by day and coffee by night (the owner), the other
  way round from `0.3.12`.
- **Measured:** unit tests 28/28, adaptive 9/9; stills along the path at
  1440×900 day and night and 393×852. No QA run (the owner: QA before the
  push).

## 0.3.14 — 2026-10-23

A closer final shot (the owner, 2026-10-23, after the home-page critique:
more of the laptop's screen, since it will hold the projects).

- **The reading position** (`DESK_PATH`, `deskCamera.js`): zoom 1.7 → 2.2,
  the eye 1.07 → 1.0 m and the pitch 13° → 10.5°, so the mountains stay
  over the lid. The screen takes about 57% of a 16:10 frame's width (was
  41%), 52% at 16:9 and 70% at 4:3; the lamp's shade stays partly in frame
  as the switch. The tablet keeps its eye (`TABLET_END`), so portrait
  frames are unchanged.
- **Roadmap:** the mountains move to stylised 3D, to match the meadow and
  the desk (not scheduled); the device screen moves to `0.3.15`+.
- **`npm run qa`** leaves the checks CI runs on every push (both test
  suites, hygiene) to CI (the owner, 2026-10-23); `--ci` runs them locally
  too.
- **Measured** (`qa --full`): parity 46/46 (worst mean 0.96, p99 3), switch
  12/12 (×2.9), both suites and hygiene pass. **Perf failed, pushed on the
  owner's call:** gate 2/6, min scroll 82.3 fps at 1728×1117@2 (6 frames
  > 20 ms); 114.1 at 1440×900@2, 116.7 at 393×852@2, 117.1 for the layered
  fallback at 1440×900@2; dropout 5/6 (1 of 2616 frames at 3440×1440@1
  night). Not yet traced to `0.3.12`, `0.3.13` or this release.

## 0.3.13 — 2026-10-14

A brighter lamp (the owner, 2026-10-14).

- **The lamp's light** is 1.6× what it was (`LAMP.power`, `lampShape.js`):
  its pool on the desk and the things in it, the shade's lit lip and the
  bulb.
- **Roadmap:** a hidden easter egg on the sticky notes ("If you are reading
  this, visit another website"), not scheduled.
- **Not measured:** `npm run qa` skipped on the owner's call, for this
  release and `0.3.12`.

## 0.3.12 — 2026-10-08

The stationery and accessories (the owner, 2026-10-08: a notebook and pen,
a mug swapped per theme, sticky notes and glasses).

- **The things on the desk** (`gl/propsShader.js`, `gl/propsShape.js`),
  built in code like the lamp, one static mesh drawn under the same
  camera and depth, clear of the laptop, the tablet's books, the lamp's
  base and each other on both kinds of frame:
  - **an open notebook** front left, cloth-bound, its pages rising from
    the gutter, ruled, the left page written on and a few lines on the
    right, with a black fountain pen across it (a brass clip, band and nib);
  - **a mug** front right, stoneware glazed sea green outside and cream
    inside, its handle to the user's right: **coffee by day** (a ring of
    crema), **tea by night** with its tag over the rim. This is the one
    thing swapped per theme (`ROADMAP.md`, "Theming"): the recipe's `tea`
    (on in `moonlit.js`); mid-switch the drink turns with the sky and the
    tag dissolves in or out, speckled, not faded;
  - **steam** off the mug: three wisps curling up on the frame loop's
    clock (still under reduced motion and `?freeze=1`), lit by the sky and
    the lamp;
  - **sticky notes** behind on the left: a pad with its top sheet's
    corner lifting, a short list on it (one line struck through), and one
    note torn off beside it;
  - **folded glasses** right of the device, in the lamp's pool:
    tortoiseshell, the front leaning back on the folded arms, the lenses
    mirroring the sky over the wood under them.
- **Lit like the rest:** the scene's light and the sky's tint, the lamp's
  light (blocked by the lid, the tablet, the laptop's base or the books, as
  on the desk), shine on the glaze, the drink, the pen, the brass and the
  lenses; darker by night than the lamp's enamel so the paper doesn't
  glow against the night's wood.
- **Their shadows** on the desk (`PROPS_SHADE_GLSL`): the mug as an
  upright capsule cast along the light, each flat thing's outline swept up
  the light from its height, a contact dark round each; the mug blocks
  the lamp's light on the desk (`PROPS_BLOCK_GLSL`).
- **The lamp keeps clear of them:** a drag stops short of every one
  (their boxes join `LAMP_KEEP_OUT`).
- **They stand on the planks' top** (`PROPS_LIFT`, 1.6 mm over
  `DESK_BOX.h`): the planks sit up to 1.5 mm proud, and one was hiding half
  the loose note (a unit test keeps every plank under them).
- **`meshKit.js`:** the lathe, rod, swept tube, box, surface and placing
  primitives, shared by the lamp and the things on the desk (the lamp's
  vertices gain a ninth float).
- `?props=0` leaves them, their shadows and the steam out (profiling).
  Two more shaders (`props`, `steam`) in `PROGRAMS` for `npm run devices`.

## 0.3.11 — 2026-10-06

The lamp (the owner, 2026-10-04 and 2026-10-06).

- **The lamp** (`gl/lampShader.js`, `gl/lampShape.js`): an anglepoise in
  the desk's back right corner (the owner's pick of style and place),
  built in code from turned and tubed parts: a weighted round base, a
  turret, twin-rod arms with knuckles, springs, and a bell shade with a
  rolled lip round an opal bulb. Warm ivory enamel, steel fittings. Its
  shade's pool falls by the device's right side, where both closing shots
  (laptop and tablet) see it.
- **Its light** (`LAMP_LIGHT_GLSL`): a spot from the bulb through the
  shade's mouth, falling off with distance, on the desk (the wood's own
  colour, `LAMP_WOOD`, not the night's blue), the laptop, the tablet and
  its books, never through the device: the lid's or the tablet's plane
  and the laptop's base or the stack of books (`LAMP_BLOCK_GLSL`, a ray
  to the bulb against their boxes) shade it. Inside
  the shade glows and its lip catches the light. On by night, off by day.
- **Its shadow** on the desk (`lampShade`): the turret, the arms and the
  shade as capsules cast along the scene's light, softening and fading as
  they run, and a contact halo round the base.
- **A theme toggle** (`LampToggle.jsx`, `lampSpot.js`): click anywhere on
  the lamp and night turns to day, day to night. The hit area is the
  lamp's own outline on screen (each part's convex shape, clipped with
  `clip-path: path()`), at least 44 px round the shade when it's small,
  live wherever the lamp is in the frame, not only at the holds (the
  owner, 2026-10-06). Off the frame it's hidden and out of the tab order.
- **Drag the top half** (the owner, 2026-10-06): the arms and head follow
  the pointer as far as they reach, over the desk (`poseToward`,
  `screenToWorld`), stopping where it would meet the device or the desk
  (`lampClear`, `poseFree`, against `LAMP_KEEP_OUT`); the mesh, the light,
  the pool and the shadows follow. A kept pose that would stand in this
  frame's device (after a rotation) is drawn as the first pose.
  The pose is kept per browser (`lampPose.js`, `abg-lamp`). Focused, the
  arrow keys turn it and raise or lower the head. A press moves 5 px
  before it's a drag, so a click still switches.
- **With the switch, not a snap** (the owner, 2026-10-06): the bulb comes
  up as night falls and fades as day comes back, on the switch's clock.
  The desk's light direction (every shadow on the desk, grass and trees,
  every highlight on the devices and the lamp) now swings from the
  outgoing body's resting spot to the incoming one's on the same clock;
  it used to jump to the incoming one's at the switch's first frame.
- **Flicker** (`makeFlicker`): by night, at rest, an occasional stutter of
  a few fast dips, each spell random (exponential, ~25 s apart on
  average), on GL's frame loop. Never under reduced motion, `?freeze=1`
  or mid-switch.
- **The copses move on a hard refresh** (the owner, 2026-10-06,
  `treeSeed.js`): each moves up to 5 m and gains or loses a tree, and
  grows its own trees, from a seed kept per browser (`abg-trees`); the
  lone tree stays where it frames the closing shot, and the line over the
  desk stays open. A plain refresh or a revisit keeps them; a hard refresh
  (told by the page and its first scripts coming over the network whole)
  draws a new seed. `?freeze=1` keeps the copses as first placed.
- **A reload starts at the top** (the owner, 2026-10-06): the head script
  turns off the browser's scroll restoration; the theme is still kept.
- **The sun's hit target** leaves the page and the tab order when the
  descent has taken the body off the frame (the audit, 2026-10-04).
- **Fixed:** both toggles could ignore clicks for a while after load
  (the busy flag was set by the stored theme's read and Strict Mode's
  second run); they now mark busy only on a real switch.
- `?lamp=0` leaves the lamp out (profiling). Unit tests: every drag pose
  keeps the arms whole and the head over the desk, the outline and the
  drag agree with the shaders' projection, the flicker is seeded and
  rare.

## 0.3.10 — 2026-10-06

The tablet (the owner, 2026-10-06).

- **One device per frame shape** (`deviceFor`): a portrait frame gets a
  tablet in the laptop's place, anything else the laptop; never both on
  the desk. It's chosen every frame, so rotating mid-scroll swaps it.
- **The tablet** (`gl/tabletShader.js`, `gl/tabletShape.js`): a 13-inch
  3:4 slab in the laptop's space black aluminium, the logo and camera
  island on its back, black glass to the edge over the screen's glow,
  waking as the laptop's lid would open. It leans at 72° on a stack of
  five cloth hardbacks (the owner's pick over a stand), cream page edges
  and foil spines, the stack off to one side so it shows.
- **On the desk:** the stack's and the tablet's shadows, a contact halo
  and the screen's light by night (`tabletShade`, `tabletGlow`).
- **The path's end on portrait:** it looks down 19° onto the tablet's
  screen, which spans up to 74% of a phone's width (`SCREEN_FIT`,
  `TABLET_END`).
- **Shared, unchanged on screen:** the laptop's `slab`, metal light
  (`METAL_GLSL`) and logo path (`appleLogo`) are exported for the tablet.
  The device now draws before the desk, so the desk isn't shaded behind it.
- **Measured** (`?bench`, 390×844@3, 11 rounds, against `laptop=0`): the
  GPU's clocks swung the medians ±2 ms both ways on this run, so the
  floors are the comparison: closing shot 2.8 vs 2.7 ms, top-down 2.7 vs
  3.0 ms. The book shadow on the desk was first an `if` chain of ~75 box
  tests a pixel; it's unrolled to 15 and bounded to the stack's shadow.

## 0.3.9 — 2026-10-06

The laptop made real, in one finish (the owner, 2026-10-05).

- **One finish, space black, by day and by night** (`LAPTOP.metal`): no
  recipe colour, so nothing swaps on a switch; the night lights it less
  and bluer (`uNight`). The roadmap's per-theme finish rule is dropped for
  the tablet too.
- **Anodised aluminium:** shaded as a metal under a dye, mostly what it
  mirrors (GGX, Schlick Fresnel, F0 0.22; 0.55 on the polished edges), a
  broad satin sheen, a bead-blast mottle. The mirrored sky has a horizon
  band, a glow round the body and an uneven compass; the base mirrors
  the lit screen.
- **Sitting on the desk, not stuck to it:** a soft contact shadow all
  round (the top and left edges had none, so it read as a sticker), the
  shut laptop's shadow cast from the lid's top (it was a third short),
  softening away from it; the lid's edge rolled over and a dark seam
  between lid and base, the base's sides a shade lighter than its top.
- **The logo** is a dark grey mirror; it had mirrored the sky at full
  colour and read blue.
- **The screen:** a notch with a camera lens, a rubber rim, the glass
  mirroring the sky and the body. As a light (`laptopGlow`) it falls on
  the deck and on the desk in front, faint by day, a pool by night.
- **The keyboard:** each cap's bevel read from the texture's slope, legends
  on the caps, and by night the backlight through them and round the keys.
- **The front scoop** under the lid's edge.

GPU ms (`?bench`, 11 rounds, `laptop=0` against the same build): the
closing shot 4.7 (4.4 without the laptop), in close 5.1 (4.9), top-down
3.8 (4.2): within the bench's noise.

## 0.3.8 — 2026-10-05

The laptop: shut under the top-down shot, opening as the camera comes
round, and the end of the descent.

- **Built in code, like the desk** (`gl/laptopShader.js`, the owner's pick
  over a Spline model): the base and the lid are two rounded aluminium
  slabs, meshed once (~1.8 k triangles), drawn in the same context and
  depth as the desk. One 1024×724 texture, drawn once on a canvas, carries
  the keys in their well, the speaker grilles, the trackpad and the logo.
- **The lid** (`deskCamera.js` `lidAt`): shut through the top-down hold, it
  opens over 15–90% of arc 2 to 108°, easing out so the screen faces the
  camera before the camera gets low.
- **The finish follows the theme:** the recipes' `metal` (silver by day,
  space black by night) blends on the switch like their other colours. It's
  lit live by the scene and mirrors the sky at grazing angles. The logo on
  the lid is polished to a mirror.
- **The screen** is a placeholder glow in the recipe's `screenTop` →
  `screenFoot` under black glass, waking as the lid lifts (20–80°). At
  night it lights the keys a little. The project cards come later.
- **Shadows:** the open lid shades the deck, and the whole laptop shades
  the desk's top (`gl/laptopShape.js`, shared by both shaders).
- **The reading position moves in** (the owner's call): the screen now
  spans about 42% of a 16:10 frame, against 16% before, with the mountains
  over the lid. A narrow frame zooms out until the screen fits 80% of its
  width (`pitchOf`, the `fit` key), until the tablet takes portrait in
  `0.3.9`.
- **The Apple logo is on the lid,** at the owner's request, overriding
  the earlier rule in `ROADMAP.md`. The page still never names the product.
- **Measured** (`?bench`, 1728×1117@2, interleaved rounds, `?laptop=0`
  against the same build, 11 rounds): the closing shot 4.1 GPU ms (4.2
  without it; 5.8 in `0.3.7`, since the screen now covers sky the scene
  would shade), the top-down shot 3.7 (3.5), mid-arc (desk .72) 5.1 (5.1):
  the laptop itself is within the bench's noise.

## 0.3.7 — 2026-10-04

Headroom before the laptop: the same picture, drawn in less time.

- **The scene goes last under the desk camera.** It used to be drawn first,
  on every pixel, then the desk, the grass, the flowers and the trees
  painted over most of the lower frame, throwing that work away. Now they
  draw first, writing depth, and the scene's triangle (on the far plane)
  follows with `LEQUAL`, so the depth test skips its shader wherever one of
  them stands. The trees' and the desk's shadows, multiplied into the
  scene's colour, come after it, pinned to the far plane
  (`depthRange(1, 1)`) so they land only on the scene's ground, as before,
  never on the buried foot of a trunk.
- **Measured** (`?bench`, 1728×1117@2, 11 interleaved rounds against the
  `0.3.6` build): the closing shot 8.3 → 5.8 GPU ms, the top-down shot
  4.2 → 3.4, the way down (desk .2) 5.0 → 4.5. Pixels against `0.3.6` with the
  grain off: 3 of 1.9 M differ at the closing shot (edge samples, at most
  12 levels); with the grain on, every shot (day and night, laptop and
  phone) sits at the grain's own load-to-load noise.
- The laptop moves to `0.3.8`, the lamp to `0.3.9`+ (`ROADMAP.md`).

## 0.3.6 — 2026-10-04

The desk stands on the meadow, and the trees fill in.

- **The desk** (`gl/deskShader.js`): a wooden trestle table, built in code
  rather than modelled (the owner's pick, 2026-10-04; `ROADMAP.md`). Five
  top planks with gaps between, each a little off its neighbours, on two
  A-frame trestles (splayed legs, a cleat under the top, a foot on the
  ground) joined by a stretcher. Drawn right after the scene, writing
  depth, so the grass, flowers and trees stand behind it and the blades
  grow round its feet. The wood is lit live like the bark (warm and low by
  evening, the moon's cool light at night; the recipes' new `wood`), its
  grain in the shader: growth rings drifting along each board into
  arches, streaks, each board its own tone, worn lighter edges. No
  lightmaps and no asset: the sky's light is the day and the night (the
  lamp's pool comes with the lamp). Its shadow falls long, away from the
  light, with a soft dark under it, on the ground and on the blades and
  flowers (`DESK_SHADE_GLSL`). `?table=0` leaves it out.
- **The grey box is gone**, and with it the ray–box test in the scene and
  meadow shaders; the scene's triangle now sits on the far plane instead
  of writing `gl_FragDepth` on every pixel.
- **Fuller trees:** more and larger leaf clusters, round the twigs and
  along the branches below them (~13,600 clusters, from ~7,200), so the
  crowns close instead of showing a clump per limb.
- **Measured:** `qa` full tier all passed: parity 46/46 (worst mean 0.96,
  p99 3), perf gate 6/6 (min scroll 118.3 fps), dropout 6/6 clean, switch
  12/12 (worst ×2.9). Closing shot at 1728×1117@2: 8.2 GPU ms with the
  desk and without it alike (its wood cut from four noise lookups to two),
  the fuller trees ~1.2 ms of it.

## 0.3.5 — 2026-10-04

Flowers and trees in the meadow, birds among the mountains, and the site
back on older iPhones and iPads.

- **Wildflowers** (`gl/flowerShader.js`): real flowers among the blades
  within ~13 m of the camera, instanced like the grass and drawn against
  its depth. Daisies (cream round a yellow eye), glossy five-petalled
  buttercups, each kind in patches of its own, and taller pom-poms in the
  recipe's new `petal` colour. They grow in the drifts the painted flowers
  keep to (the meadow texture's A), sway in the grass's wind and are
  pressed flat by the boot prints; the heads face up and turn partly toward
  the eye, so they're open faces from above and from the side. The painted
  flowers fade out where these fade in.
- **Trees** (`gl/treeShader.js`): one lone tree by the desk, off to the
  left, its crown overhanging the closing shot, and five copses out on
  the meadow, all within the closing shot's view. Each tree is grown from
  its seed, not shaped: a trunk flared at the roots splits into limbs,
  branches and twigs, every split its own angle and length, bending toward
  the light, and leaves grow only at the twigs, so every crown is its own
  airy outline with sky showing through. Leaves are clusters of five
  pointed leaves, swaying in place in the wind, lit in three cel tones and
  translucent against the low light; trunks and branches are six-sided
  tubes, the trunk one smooth curve flared at its roots, the bark ridged
  and fissured, lit by its own surface, mossy at the foot. Everything is
  fixed in the world: seen from above, a tree shows its top, from the
  front its front, and nothing turns or slides as the camera moves. Each lays a long soft
  shadow away from the low light (the lone tree's also on the grass and
  flowers). They dither in with the meadow's paint, never over the
  pull-back's mountains, and out past where the meadow meets the
  mountains' foot. Colours in `desk.grass` (`leafShade`, `leaf`,
  `leafLit`, `bark`). `?trees=0` leaves them out. The depth's far plane
  moves from 160 m to 400 m.
- **Birds among the mountains.** A near flock passes in front of every
  ridge; a far one flies low among them, behind one to four (the ridge
  loop records how much each ridge covers the pixel).
- **Older iPhones and iPads.** iOS 13 to 16.3 showed only the CSS sky:
  Next 16 compiles for Safari 16.4. `browserslist` now targets Safari and
  iOS 13; `instrumentation-client.js` adds what Safari lacks before 15.4
  (`.at`, `Object.hasOwn`), 14 (`MediaQueryList` change listeners) and
  13.1 (`ResizeObserver`); the layered fallback's mist holds still without
  Web Animations (before 13.1). The head script keeps the page's errors
  (at most 20; React's own reports included) for `npm run devices` to
  name.
- **Every shader on real devices.** `scripts/lib/programs.mjs` lists every
  program for `npm run devices`; a unit test fails if an exported shader
  is missing from it. iPhone 7 and iPad 6th (iOS 10, 11; below the floor
  and no longer starting on BrowserStack) gave way to iPhone 12 and iPad
  Pro 12.9 2020 (iOS 14).
- **Measured.** The trees cost 0.7 ms a frame in the closing shot
  (`?bench`, 1728×1117@2: 7.6 against 6.9 without; leaves thinned where
  they're small on screen, cheaper leaf and bark shading): `perf --query
  desk=…` holds 119.2–120 fps at 1728×1117@2 and 393×852@2 at 0.25, 0.36
  and 0.92. `npm run devices`: 31/31 (iOS 13 to 27 among them). `qa` full
  tier: parity 46/46 (worst mean 0.96, p99 3), perf gate 6/6 at min scroll
  119.0 fps, dropout 6/6 clean, switch 12/12 (×2.9).

## 0.3.4 — 2026-10-04

The grass on Android phones. On a Xiaomi 12 Pro (Adreno 730, Chrome) the
meadow under the desk camera was bare: no blades, no painted ground, no
mist at the mountains' foot, since 0.3.1.

- **The cause.** The grass's program failed to link, with an empty log.
  Bisected on the phone over a LAN build: Adreno's linker rejects any
  vertex-shader loop whose result moves the vertex (the footprints' bend
  and squash), even 4 iterations, a single accumulator, or a `vec4`-packed
  one; a loop that only feeds a varying links. The shader is valid GLSL
  (desktop ANGLE, SwiftShader and Apple GPUs all link it).
- **The fix.** The footprints are written out print by print (`printPush`,
  24 calls, each behind `uPrintN`): the same maths, no loop. It links on the
  Adreno 730.
- **Fail alone.** The grass's throw had taken the meadow paint and the
  foot mist down with it (the frame stopped after the main pass). Each
  extra pass is now built through `passProgram`: a GPU that can't build one
  leaves that pass out with a console warning, and the rest still draws
  (without the blades, the painted ground still reads as grass).
- **Real phones.** `npm run devices` (run as needed, not in `qa`)
  compiles and links every program the atmosphere builds on 31 real
  devices, old and new in each GPU family (Adreno 610 to 840, Mali G52 to
  G925, Xclipse, PowerVR, Tensor, Apple A10 to A20 on iOS 10 to 27, phones
  and tablets, Samsung Internet), on BrowserStack Automate, through a Local
  tunnel to the production build, and screenshots the desk's end. Devices
  before iOS 15 (no WebGL2) must get the layered fallback. Dev-only
  dependencies: `selenium-webdriver`, `browserstack-local`.
- **Measured.** OnePlus 11R (Adreno 730, BrowserStack): every program
  links and the grass draws. `qa` full tier: parity 46/46 (worst mean
  0.96, p99 3), perf gate 6/6 at min scroll 119.4 fps, dropout 6/6 clean,
  switch 12/12 (×2.9).

## 0.3.3 — 2026-10-03

The mountains' foot: no more ruled line where the ridges met the ground.

- **The pull-back ends on the mountain.** Its new front ridge sits nearer
  (z 0.78 → 0.66), so at the end of the stretch its foot is just under the
  frame's: the thin strip of meadow under it is gone, on every aspect. Its
  height (0.4 → 0.36) and a new per-range `haze` (0.079) keep the size and
  the exact colours it had (fill `#2f2b6c #3e3873 #52487c`, `t` 0.921, both
  before and after).
- **Mist at the foot.** Under the desk camera a third small meadow pass
  (`MEADOW_FOOT`) lays a bank of mist over the ridges' foot, in the far
  plain's blue leaned to the haze: its top rises and dips along the range
  and drifts with the wind, and it thins up the ridges and across the plain.
  Scissored to its band of rows, fading in with the meadow's paint.
- **The blue plain.** The meadow's paint thins out toward the foot, so the
  far ground lies smooth into the mist instead of stopping on a textured
  edge.
- Parity 46/46 (the pull-back's end changed in both renderers). GPU ms
  at 1728x1117@2, 9 interleaved rounds against 0.3.2, scroll 0.7–1: within
  0.1 ms (4.9–5.2 both). Perf gate 6/6, min scroll 119.4 fps.
- **Builds out of the dev server's way.** `next.config.mjs` takes an
  optional `NEXT_DIST_DIR`, so a local production build (`.next-*`,
  ignored) never touches a running `next dev`'s cache in `.next` (a build
  beside it had broken its Google font lookup).

## 0.3.2 — 2026-10-02

Boot prints, and a meadow that's grass all the way to the mountains: every
footstep is a hiking boot's sole now, drawn fresh on each page load; the
ground is painted as grass at every height; and the grass is thicker seen
from above.

- **The boot** (`gl/bootPrint.js`): a lugged sole as shape distances
  shared by both passes. The outline (a heel and a ball joined, the ball
  leaning toward the big toe, pinched at the arch), a solid toe cap, the
  forefoot's lugs, a gap at the arch, the heel's solid back curving up the
  sides and its own lugs above it. Left and right boots are a mirrored pair.
- **Drawn fresh each load** (`bootOf`): length and widths, three to five
  forefoot rows, straight bars or a chevron of its own slope, one column a
  side or two (the outer staggered or not), the heel's rows and back, the
  toe cap, the arch's gap, the centre groove, and how deep and speckled it
  presses. `?boot=<n>` draws boot n (stills).
- **In the ground** (the meadow pass, below): the whole sole a shallow dent,
  the tread pressed deep and dark, its edges roughened and speckled where the
  ground didn't take the press (left out where that's finer than a pixel).
  It presses in at once, holds, and fades over the print's life.
- **In the grass:** blades rooted under the sole are squashed into it, so
  the tread shows; those round its outline lean away, and all spring back
  over it as before.
- **The meadow, painted** (`gl/meadowShader.js`, `gl/meadowTexture.js`):
  past the blades' reach the ground was one flat gradient from the
  mountains down. Now one tileable texture, read in world space and
  mipmapped, paints it as grass at every height: fields of light and
  shade, warmer and cooler; clumps at three sizes and brush strokes; cloud
  shadows drifting over by day (faint under the moon) and the wind rolling
  across, long waves far off, on the wind's clock; under the blades, the
  undergrowth leaning to the grass's own colours; and wildflowers (cream
  and buttercup by day, pale by night) in drifts. It fades in from where
  the descent starts, so that frame is still the `0.2` meadow, and hazes
  with the ground. Colours in the recipes (`desk.grass`: `flower`, `bloom`,
  `shade`). The texture is built once (~20–30 ms) when the browser is
  idle after load, or when the meadow first needs it: never on the load
  path.
- **Its own pass.** The paint, the prints and the flowers draw in a small
  pass after the grass, not in the scene's shader: anything added there
  slowed every pixel of the frame, sky and all, even unused (the closing
  shot fell from 109 to 95 fps at 1728×1117@2). The paint multiplies the
  ground (×2·src, so it can lighten and darken), the flowers add; both are
  scissored to the rows that can be ground, and the depth test skips every
  pixel a blade covers. `mistShader.js` is unchanged from `0.3.1`.
- **Thicker from above:** looking down, a blade shows only its curl, so the
  grass grows denser the steeper the camera (×3 straight down) and the top
  view no longer shows ground between blades.
- Unit tests for the boot's seeding and ranges, each print's foot and the
  meadow's texture (21).

Measured (M4, GL, warm, `perf --query desk=…`, idle fps, against `0.3.1`
measured the same session): the closing shot at 1728×1117@2 110 (`0.3.1`
109); the top-down shot 120 at 1728×1117@2 and 113 at 3008×1692@2 with
three times the blades. The `0.2` stretch is unchanged (parity).

## 0.3.1 — 2026-10-02

The meadow: under the desk camera the grid is gone, and the ground and the
grass are real.

- **The ground** fades in from the painted `0.2` meadow through the haze as
  the camera comes down (unchanged where the descent starts), green near,
  the colour of a field of grass farther out, tinted by the sky.
- **The grass** (`gl/grassShader.js`): instanced blades in a second pass,
  depth-tested against the desk's box (the canvas gains a depth buffer,
  written only while grass shows). Five rings of world-anchored cells, a
  density falling with distance and crossfaded between rings, blades
  growing in rather than popping, sub-pixel blades culled. Short and even,
  every blade its own shape (kind, height, width, taper, curl, tip, twist)
  and a slight lean in colour, one soft run root to tip into the ground,
  lit by the scene (the body's light glowing through the tips, the sky's
  tint, the moon by night), in rolling wind.
- **Footsteps** (`gl/footsteps.js`, the scene's third clock): the pointer
  cast onto the ground leaves alternating prints a stride apart; a touch
  taps one. Blades press flat into shade, hold, then spring back. Reduced
  motion eases them back and stills the wind.
- Colours live in the recipes (`desk.grass`). Unit tests for the walker,
  the ground cast and the grass's colours (19).

Measured (M4, GL, warm, `perf --query desk=…`): 1728×1117@2 holds
118–120 fps at rest and through a switch from the top-down shot to the
closing one; 3008×1692@2 116–120 at rest, a switch on the low shots
107–108 (as in `0.3.0`). Getting there: blades under a pixel culled, the
grass's reach 45 → 32 m, the density right by the camera capped (600 per
m²), no noise on the ground. The `0.2` stretch is unchanged (parity 46/46,
worst mean 0.96, p99 4).

## 0.3.0 — 2026-10-01

The first of the `0.3` line: the camera's whole path from the pull-back down
onto the desk, the scroll's stops, and the closing shot's sky. The desk is a
grey box over a 1 m ground grid until the meadow (`0.3.1`) and the table
(`0.3.2`).

- **The `0.3` camera** (`deskCamera.js`): a second scroll track, `desk`
  (four screens), drives keyframes of distance, height, pitch, framing and
  zoom on monotone cubics, from about 64 m up over the mountains, down to
  look straight down on the desk, then round to a low shot facing it with
  the mountains on the horizon behind. The pitch maps each pixel back onto
  the `0.2` camera's image plane (a homography), so everything far away is
  painted exactly as before; the ground grid and the box are traced. The
  join with `0.2` is exact (unit-tested), and `0.2` frames are unchanged.
- **Stops:** the scroll glides onto the pull-back's end (the sun half set)
  and the top-down shot when it comes to rest near one; the camera holds
  still around each. Reduced motion keeps the holds, not the snap.
- **The closing sky:** behind the desk the sky shows more of its ramp, with
  two hazy cloud banks drifting and changing shape, irregular flocks of
  hazy birds by day and twinkling stars at night, on GL's frame loop.
- `qa` counts `.gitignore` and a version-only `package.json`/lockfile bump
  as docs (quick tier). `llms.txt` describes the descent.
- **Not yet:** the layered fallback holds the pull-back's end through the
  `desk` stretch, reduced motion runs the full path, and parity, perf and
  switch measure the `0.2` stretch only.

Measured at the closing shot (`?desk=1`, GL, `perf --query desk=1`, M4):
at rest with the birds flying (a redraw every frame) 117.3 fps at
1728×1117@2 and 119.2 at 3008×1692@2, no frame over 20 ms; a day/night
switch there 118.2 fps (p95 10.3 ms) and 109.4 at 3008×1692@2 (p95 16.4,
max 17.6 ms), the one place under the 120 fps budget, to look at with the
`0.3` perf sweep. The `0.2` stretch is unchanged: parity 46/46 (worst mean
0.96, p99 4), perf gate 6/6 (min scroll 119.7 fps).

## 0.2.13 — 2026-10-01

Two of the `0.2.8` audit's owner decisions, settled. Docs and `.gitignore`
only; the scene is unchanged.

- `.impeccable/surfaces/home.md` stays local and is no longer cited as the
  visual contract; `DESIGN.md` is the committed design record.
- `.claude/agents/impeccable-*` is untracked and gitignored, so the
  impeccable agents and their skill are both local.
- Still open: fallback parity under the camera (decide before `0.3`) and
  whether an admin surface is wanted.

## 0.2.12 — 2026-10-01

The design audit's fixes, `DESIGN.md`, and the docs brought up to date. The
scene is unchanged.

- **Audit** (`/impeccable audit`): 17/20, then 19/20 after the fixes
  below (accessibility 4, performance 3, responsive 4, theming 4,
  implementation 4). Performance stays at 3 for the 1728×1117@2 scroll
  sitting at the 118 fps gate.
- **Focus on the sun:** the 70% white outline vanished on the pale day glow
  (about 1:1). It's now a two-tone ring (warm ink inside a charcoal rim)
  that shows on both skies, with a transparent outline for forced-colors
  mode.
- **Semantics:** the sun's button sits in an `aside` labelled "Time of day"
  instead of loose in `<body>`; its `title`, which repeated the label, is
  gone.
- **Browser surfaces:** `color-scheme: dark` and a scrollbar in the ink at
  35%.
- **Tokens:** the error screens' text and underline use `--ink` through
  `color-mix` instead of copied rgba; the link hover keeps warm ink (no
  `#fff`) and the focus outline is square, as `DESIGN.md` says.
- **`DESIGN.md`** (new): north star "The Descent", both scene palettes,
  the type scale, layout, depth and the two components that exist, with
  four named rules. Its sidecar is `.impeccable/design.json` (local), and
  the direction brief's world is refreshed to `0.2.11`.
- **Docs:** `PRODUCT.md`'s history caught up to `0.2.11`, `CLAUDE.md`'s
  open tasks, a stale "next" line in `docs/parts/atmosphere.md`, and
  `npm run sharp` in the README. `ROADMAP.md` gains the sky lanterns (the
  favourite for the about-me content, not final), cues to scroll and to
  touch the sun (around `0.4`), and primitive as a reference.
- **Not taken:** the scroll and sun cues (the owner builds the whole scroll
  first).
- **QA:** full tier, all passed in 17.7 min: both test suites, hygiene
  21/21, parity 46/46 (worst mean 0.96, p99 4), perf gate 6/6 (min scroll
  118.1 fps, dropout 6/6 clean), switch 12/12 (worst step ×2.9). WebKit
  stays a manual check.

## 0.2.11 — 2026-10-01

Sharpness on large high-DPI displays, and the docs split per part.

- **Measured** (`npm run sharp`, new; `?cap=0` lifts the 4K pixel cap):
  5K@2 and 6K@2, day and night, scroll 0, .5 and 1, grain on and off, the
  cap (75% and 64% per axis) against native. Without grain, crest and sky
  crops are as sharp as native (gradient ratio 0.99–1.01, diff mean 0.1).
  With grain, 12/24 cases read soft (0.65–0.79): the one-CSS-px grain,
  resampled up, is the only thing the cap softens. Native costs 2–3× the
  GPU time (9–17 ms against about 5), past a 120 Hz frame.
- **The fix:** whenever GL draws below the device's pixels, the grain
  leaves the shader for an overlay canvas at device pixels, the same blend
  the layered fallback uses (now shared, `grainLayer.js`). After: 24/24 as
  sharp as native (worst 0.99), the scene still capped.
- **Not shipped:** a quality step above the cap (native where there's
  headroom). It could rarely hold at 120 Hz and would buy only the grain.
- `sharp.mjs` finds crest rows on band-averaged rows, so grain no longer
  hides them.
- **Docs:** `CLAUDE.md` keeps the rules and an index of parts; the
  atmosphere's internals move to `docs/parts/atmosphere.md` (629 → about
  300 lines loaded every session).
- QA (full): tests, hygiene, parity 46/46 (worst mean 0.96, p99 4), switch
  pass. Perf passed 5/6 on the full run: GL scroll at 1728×1117@2 ran at
  115.7 fps (the gate is 118). That case also needed a retry in `0.2.10`,
  and it never draws the overlay (it's under the cap). One cold rerun
  failed at 66.9 fps; two warm reruns passed at 119.7.

## 0.2.10 — 2026-10-01

Docs only: the custom domain, and a reference for later.

- **Domain:** the site lives at [abgupta.me](https://abgupta.me), the
  primary production domain since 2026-09-30 (www.abgupta.me and the
  earlier `*.vercel.app` domains redirect to it). README, PRODUCT.md and
  `.env.example` (`SITE_URL`) updated; no code change, since `app/site.js`
  reads `SITE_URL`, else Vercel's primary production domain.
- **Roadmap:** a reference note on shan-shui-inf's objects on the terrain
  (trees, pavilions, bridges, figures), not planned. Sharpness on large
  high-DPI displays moves from `0.2.10` to `0.2.11`.
- `package-lock.json`'s version, left at `0.2.8`, caught up.

## 0.2.9 — 2026-09-30

The layered fallback's tile dropout in Chrome, live since `0.2.6`.

- **The bug.** `0.2.6` gave nearly every ridge part its own composited layer
  (97 layers, about 537 MB at 1792×1120@2), and the palette repainted them
  every scroll frame. Past Chrome's GPU memory budget, tiles dropped out
  mid-scroll. Reproduced headless with `--force-gpu-mem-available-mb`.
- **The fix** (`LayeredScene.jsx`, `ridgeMasks.js`):
  - Colour in small canvases the compositor stretches, so a scroll frame
    rasters no tiles; the colour stagger is gone and colours are exact every
    frame.
  - Two masks per ridge (fill band, rim) instead of three; masked layers
    keep their full width, so a mask never re-rasters mid-scroll.
  - The ridge light is now exactly the shader's (`screen`/`multiply` blend
    layers and a transform).
  - The world ranges stay posed at rest, so the first scroll frame reveals
    nothing at once; grain is a canvas at device pixels; opaque canvases
    let Chrome skip covered tiles.
- **Measured** (by the fix's agent, on a machine shared with two other
  agents' runs):
  - Tiled layers 73 → 20; live tile memory 222 → 60 MB at 1792×1120@2;
    decoded masks 293 → 108 MB.
  - Dropout under a 256 MB cap: 0 bad frames at 1792×1120@2 and
    3440×1440@1, both themes (the old code dropped 5–366).
  - Parity 42/42, worst mean 0.96 and p99 4 (from 1.06 and 10). Switch
    12/12 (worst ×2.9).
  - Layered scroll: 1440×900@2 111–118 fps, 1792×1120@2 119–120,
    393×852@2 107–120, with 0–1 frames over 20 ms; the old code dipped as
    far or further in the same runs.
- **Not re-checked before this push, at the owner's call:** the full `qa`
  on a quiet machine, WebKit, and a switch's main-thread cost (about 2.2 s
  against 1.2–1.8 s over perf's four switches, measured under load).
  3440×1440@1 keeps about 155 MB of live tiles, passing with less margin.
- **Quality control:**
  - **`npm run qa`** (`scripts/qa.mjs`) runs every check against a
    production server and prints one line per check. It takes about 1.7 min
    for docs-only pushes and about 20 min for anything else.
  - **Checks moved into existing harnesses,** so none is duplicated:
    - console errors, the 404 page and overflow in parity (shared helper
      `lib/console.mjs`);
    - the fps gate (`--gate`), the tile-dropout pass (`lib/dropout.mjs`)
      and a sharpness report (5K and 6K, info only) in perf.
  - **Harnesses** take `--quiet`.
- **Docs:** `0.2.10` added (sharpness on large high-DPI displays), plus the
  standing rule that quality holds on every display, and "Testing: only what
  a change touches" (`ROADMAP.md`).

## 0.2.8 — 2026-09-30

The repo audit's low-risk clean-up. No change to the look.

- **Removed:** the unused GSAP primitives (`SplitText`, `Reveal`,
  `MagneticCard`) and `gsap`; the `npm test` script (it had no specs and
  failed); the recipes' dead studio fields (`version`, `name`, `type`,
  `animated`, `width`/`height` (the recipes' `aspect` carries the studio
  canvas), `startT`, `blur`, `fieldBlur`, `mesh` and the other non-MIST
  fields); the callerless
  `airAt` (`bodyDrop` is now private to `camera.js`); the `--line` token and
  the `h2, h3` rules in `globals.css`; `themes.js`'s unread `id`/`label`;
  `AtmosphereField`'s `className` prop; stale comments.
- **One of each:** the colour maths (hex/RGB, gamma-encoded `mixRgb`, oklab
  `mix`, the cube-root LMS space) is one module,
  `components/gradient/colour.js`, instead of copies in `mistGeometry.js`
  and `skyRamp.js`. The sky-colour lookup is `rampAt(ramp, f)` in
  `skyRamp.js` on a prebuilt ramp (it was `orbit.js`'s `skyAt`, which
  rebuilt the ramp per call); the camera's sky redraw is now `skyUnder`.
  `MAX_DPR`, `GRAIN_SIZE` and `grainTexels` are shared from
  `mistGeometry.js`; the `--sky-day`/`--sky-night` variables are one
  `SKY_VARS` (`sky.js`) for `AtmosphereField` and `ErrorScreen`.
- **One frame, two renderers:** `sceneAt` (`components/gradient/scene.js`)
  is the pure per-frame chain both renderers ran separately, from the
  descent's camera and palette through the bodies, ridge light and meadow;
  GL maps its result to uniforms, the fallback to CSS.
- **Unit tests:** `npm run test:unit` (`scripts/unit-test.mjs`, with
  `scripts/lib/resolve-js.mjs` resolving the components' extensionless
  imports under `node --test`) covers the colour module's round trips,
  `paletteAt` (hits every keyframe, never overshoots) and `sceneAt` (rest,
  `about` 1, reduced motion, mid-switch). CI runs it after
  `test:adaptive`.
- **Fonts:** Unbounded loads without a weight list (one variable file).
  JetBrains Mono keeps `400/500/600`, since its whole axis is 9 KB more to
  preload.
- **Share cards:** `app/twitter-image.jpg` (+ `.alt.txt`), a byte-identical
  copy of the OG image, is gone; Next fills `twitter:image` and its alt
  from `opengraph-image`.
- **Docs:** this changelog takes the release history and measurements out
  of `CLAUDE.md` and `ROADMAP.md`; the hook table (CLAUDE.md), the version
  lines (ROADMAP.md) and the parity state (CLAUDE.md) each live in one
  place; stale claims fixed (Next 16 prints no route sizes, the scripts
  launch only Chromium, the finished "(once built)" checks).
- **Verified unchanged** (prod build, headless M4): parity 42/42 (worst
  mean 1.06, p99 10, sun ≤ .02 px), `npm run switch` 12/12, `test:adaptive`
  9/9 and `test:unit` 12/12, hygiene all pass, console clean in Chromium and
  WebKit. Perf level with `0.2.7` (1440×900@2 / 393×852@2): GL switches and
  scroll 119.6–120 fps; layered scroll 117.6–119.5 fps, switches 115.9–118.8
  fps; no frame over 20 ms except one on layered at 393×852. Static JS
  230 KB gzip against 231 (`gsap` never shipped); fonts unchanged.

## 0.2.7 — 2026-09-30

The switch cut. The owner saw the layered mountains change all at once on a
switch, both ways and at any scroll. Frame-by-frame captures cleared the
masks; three things were at fault:

- **Layered: the ridge light snapped at landing.** `ridgeLightAt` took
  "mid-switch" from `orbit?.scene`, which only GL's orbit has, so the
  layered light acted as at rest through the switch and jumped to the
  incoming body's full light on landing (night → day at scroll 1: strength
  .28 → 1.0, a step ×22.7 its neighbours). It now keys on `orbit` with
  `e = orbit.e ?? 0` and hands over as GL's does.
- **GL, scrolled: the ridges jumped on a switch's first frame.** The idle
  drift went into the start seed as a bare `+offset`, ignoring the
  per-ridge scroll gains, so distant ranges jumped by `offset × (gain − 1)`
  (×3.7–6.7 at scroll .5/1, hidden under `?freeze=1`). The drift is now kept
  per ridge and fades on the switch's clock (`orbit.drift`); the landing
  seed is unchanged and scroll 0 is frame-identical.
- **Both: the veils' swing jumped at the start.** Its amplitude
  (`mist.drift`, 55 day, 40 night) now blends between the scenes on `e`.
- **`npm run switch`** (`scripts/switch.mjs`) steps every switch on a fake
  clock, both renderers at scroll 0/.5/1 (1440×900@1). Worst step ×2.9 of
  its neighbours against a limit of ×3; the smallest cut it caught before
  the fix was ×3.2. Before → after, day → night / night → day: layers
  ×7.0/3.2 → 1.5/2.8 at scroll 0, ×6.6/4.6 → 1.7/2.4 at .5, ×7.0/22.7 →
  2.1/2.0 at 1; GL 1.3–2.9, unchanged; GL `--live` ×3.7/2.9 → 1.2/1.4 at .5,
  ×6.7/4.4 → 1.3/1.5 at 1.
- Parity still 42/42 (worst mean 1.06, p99 10). Layered switches
  116.8–119.6 fps, ~2.0 s main thread over four (~.25 s more: the ridge
  light now runs mid-switch); GL unchanged.

## 0.2.6 — 2026-09-30

The fallback catches up: the layered renderer takes on `0.2.1`–`0.2.3` and
`0.2.5`, and all 42 parity cases pass (was 14/42).

- **The camera.** `descentAt`/`frameAt` and `layout`'s `ranges` replace
  `CAMERA`/`cameraAt` and `extra`: the conveyor, with the world ranges
  rising into place by geometry. Masks are built once for all nine ridges
  over their widest span, never while scrolling. Also ported: the sky
  redraw, `scrollHaze`, the painted colours (`descentPaint`/`blendPaint`),
  the far-range haze steps, the thinner veils and air, and the `hiddenAt`
  line. Removed: `CAMERA`, `cameraOf`, `cameraAt`, `widestScales`, `extra`
  (`MAX_RANGES`, `EXTRA_LOW`), the `scroll.camera` recipe field,
  `descentAt`'s `more`, and an unused `LAYERS` import in `MistCanvas.jsx`.
- **The ridge light**, at rest and scrolled, from one shared pure
  `ridgeLightAt` in `camera.js` that GL uses too (identical to its old
  inline code over 200,000 random cases). Each ridge gets a glow mask baked
  in ridge space, screened over the fill (`background-blend-mode`, no
  backdrop reads); the cool shade folds into the fill's gradient; the
  light's column is one fixed mask moved by a transform. 27 masks at load
  (was 18).
- **The setting sun and moon** from shared helpers in `sunLook.js`: halo
  shape, setting disc, bloom and the horizon wash over the sky, rims and
  crests. The moon glow is the smoothstep in both renderers (`MOON_GLOW`'s
  17 stops in CSS).
- **Scroll cost.** The ridge light first cut the fallback's scroll at
  1440×900@2 from about 100 to 57 fps. Fixed by putting whatever moves on
  its own transformed layer, cropping ridges hidden behind an opaque nearer
  one, and staggering colour repaints while scrolling (each layer's colour
  at most `STAGGER_MS`, 30 ms, old; one full paint when it settles).
  (This layer count is what causes `0.2.9`'s tile dropout in Chrome.)
- **Results** (1440×900@2, 393×852@2, 3440×1440@1, against a `0.2.5` build
  the same day): parity 42/42, worst mean 1.06, p99 10; the hit target
  within .02 px everywhere (the painted suns had been 3–29 px apart at
  `about` .5 and 1). Layered scroll sweeps 118.8–119.7 fps, p95 8.5 ms, none
  over 20 ms (was 111–119, 0–5 over); switches 116–120 fps, at most one
  frame over 20 ms, 1.7–1.75 s main thread over four (was 1.3–1.6); idle
  54–80 ms/s (was 40–77, from the extra layers). GL is unchanged apart from
  the shared helper, which is pixel-identical.

## 0.2.5 — 2026-09-30

Ridge light at rest (GL). `0.2.2`'s ridge light (the body's column, the
parallax slant) lights the resting scene too, softer (`RIDGE_LIGHT.rest`:
.4 of the light, .15 of the shadow), deepening to its full setting
strength as the body sinks, so the end of the scroll is unchanged. By day
it's halfway from the sun's colour to the sunset one (`rest.warm` .5), so it
reads as warm light rather than greying the violet; the moon's is `rest.moon`
.7 × the sun's (its full-set .35 didn't show at rest). A switch still hands
it from body to body.

- The resting scene moved by a mean of about .5 by day and .9 at night
  (1440×900) against `0.2.4`; scroll-0 parity still passed (14/14; day worst
  mean .77, night 1.81, p99 7), so the expected scroll-0 failure didn't
  happen.
- Against a `0.2.4` build the same day, 1728×1117@2 at scroll 0: GPU 7.0 /
  6.6 ms (day / night) against 6.5 / 6.6, inside run-to-run noise.
  `npm run perf` (`?adapt=0`; 1728×1117@2, 1440×900@2, 393×852@2): switches
  120 fps, p95 9.3 ms, 1.5–1.7 s main thread over four (was 1.6–1.9); idle
  32–38 ms/s (was 37–42); scroll sweeps 118.8–120 fps, none over 20 ms.

## 0.2.4 — 2026-09-26

Performance headroom (GL only). At `0.2.3`, 1728×1117@2 (a 16" laptop's
default) scrolled at 76–77 fps against a 120 budget: every device pixel ran
the whole ridge loop, though ridges are opaque and painted back to front.

- **Profiling hooks:** `?off=a,b` compiles shader features out
  (`OFF_FLAGS`); `?bench=N` times the settled frame on the GPU. The profile
  at `0.2.3`, GPU ms at scroll 0 / 1: 1728×1117@2 6.6–7.6 / 11.9–13.4;
  1440×900@2 4.8 / 8.3; 3440×1440@1 4.3 / 8.0; 393×852@2 .9 / 1.8. The ridge
  loop was 80–90% of a frame (rims 2.6 ms, ridge light 1.4, veils 1.3,
  bodies 1.3, slope 1.0, meadow .7, wash .5, air and grain about 0). Scroll
  1 cost about double scroll 0: nine ridges instead of five, plus the
  scroll-only light, meadow and wash.
- **Hidden ridges skipped:** a front-to-back pre-pass starts the loop at the
  nearest ridge that fully covers the pixel, plus exact trims for fill, rim
  and veil. Pixel-identical to `0.2.3`: 76/76 cases (5 viewports, both
  themes, seven scroll positions, with and without drift). GPU/CPU crest
  parity 42/42 at 0.00.
- **A resolution cap** by pixel count (`MAX_PIXELS`, 4K) beside `MAX_DPR` 2.
- **Adaptive quality** (`adaptiveQuality.js`, `npm run test:adaptive`).
  Earlier rules (the fastest interval, p90/p75 over 30 frames) dropped a
  level on ordinary sweeps at 1728×1117@2, from bunched missed vsyncs in
  headless Chromium; the shipped rules held level 1 through repeated full
  sweeps at 1728×1117@2 (9 fresh loads), 1440×900@2 and 393×852@2, stepped
  down under a forced overload (`?off=skip`) and climbed back after a
  resize, with no blank frame at a change.
- **Fewer redraws at rest:** drift, wind and veils share one 30 Hz tick
  (`IDLE_HZ`; was 60 for the crests and every frame for a moving veil),
  about 48 → 26 draws a second.
- **Results,** GPU ms at scroll 0 / 1: 1728×1117@2 6.8 → 5.2 / 12.8 → 6.0;
  1440×900@2 4.5 → 3.4 / 8.1 → 4.3; 393×852@2 .9 → .7 / 1.9 → .5;
  3440×1440@1 4.4 → 3.2 / 7.8 → 3.7. `npm run perf` (`?adapt=0`): scroll at
  1728×1117@2 from 70–73 fps with 12–15 frames over 20 ms to 117–118 fps,
  p95 9.1 ms, none over 20 ms; 1440×900@2 from 89–112 to 120 fps. Idle
  about 50 → 43 ms/s; switches level. Not yet run on a mid-range phone or an
  older Intel Mac.

## 0.2.3 — 2026-09-25

The sun and moon at any scroll (GL; the fallback shared the first two).

- **Clickable at any scroll.** The renderers publish where the body is
  painted (`sunSpot.js`) and the hit target follows it; mid-switch it still
  jumps to the landing spot and sits out the switch. The fade and `inert`
  past 10% of the track are gone.
- **Switching and scrolling combine on every frame:** the setting look is a
  weight (outgoing body 1 − e, incoming e); the arc's `hidden` line follows
  the far ridge as the camera moved it (GL); the ridge light follows the
  outgoing body out and the incoming one in.
- **A clean landing:** the GL spring lands on the target when a switch ends,
  removing a small whole-sky step.
- **A narrower arc on portrait frames** (`REACH_ASPECT` 1.2): at 393×852 it
  spans .24–.80 of the width (was .17–.87).
- A scripted switch-and-scroll harness on a fake clock: the largest frame
  step against its neighbours fell from 167–175 at `about` 1 and 28–33 at .5
  to 2.0–4.4; scrolling 0 → .7 at night during a switch, from 10–13 to
  2.1–2.5. The hit target within .02 px of the painted body at every scroll,
  both renderers.
- Back to back with a `0.2.2` build (1440×900@2): scroll 109.6–112.2 fps
  against 111.3–112.5 (both p95 16.6 ms, none over 20 ms); idle 53–57 ms/s
  against 71–75; switches 120 fps, p95 9.3 ms; a switch at the bottom of the
  track 105–120 fps. First-load JS +12 B.

## 0.2.2 — 2026-09-24

The look (GL only). Same layout as `0.2.1`; new lighting and paint.

- **Idle drift visible at every scroll:** a per-ridge drift gain (up to
  2.5). Mean motion per .1 seed at 1440×900: 5.26 px at rest, 4.40 at the
  end (3.61 in `0.2.1`; about 1 px on the far ranges before).
- **Distance reads as air:** far ranges step into the haze by depth with
  softer edges and shallower veils; the sky is redrawn under the camera;
  the haze thins toward evening.
- **Painted ridge colours:** a clean ramp from the near ridge to the haze,
  blended over the studio's colours as the camera moves, veils and air
  thinned, so the near ridges stay violet rather than grey.
- **Ridge light** (scroll only): warm crest light in the body's column,
  slanted per depth, over a cool shadow.
- **The sun sets** into the ridges (half to two thirds hidden by the end at
  1440×900), round and the same size, with a hot core, warm limb, bloom and
  a horizon wash; the moon sinks and warms to amber. The moon's glow fades
  on a smoothstep (its edge at 3.4r is gone; GL only until `0.2.6`).
- **Palettes:** day reads as golden hour into sunset; night ends deeper and
  cooler, the distant ranges paling step by step.
- The top of the page pixel-identical to `0.2.1` by day; at night the moon
  glow differs by a mean of .15. Scroll 118.8–119.5 fps, p95 9.0–9.3 ms,
  none over 20 ms; idle 62–65 ms/s with drift; switches 120 fps. First-load
  JS +6 B. Known: the drift slows near zero at the ends of its 60 s sine,
  and the moon's warmth shows clearly only late in the scroll.

## 0.2.1 — 2026-09-24

Ridges that behave like terrain (GL only). `0.2.0` morphed rather than
pulled back (feet spread by (1 + rise)·s, extra ranges faded in place).

- **Fixed silhouettes:** scroll only moves a ridge and scales it evenly
  (`DESCENT`, s = z/(z + back)).
- **A conveyor:** the front ridge recedes toward the second slot, and so on,
  while a new front ridge (depth .78) slides up from below the frame.
- **Distant ranges rise into view** (depths 13, 20, 32) from behind the far
  ridge. Nothing fades; distance reads through colour (`slotT`). Nine
  ridges, no crest row recycled.
- Idle drift and the veils run at every scroll.
- **Phones:** Lenis no longer loads on touch-first devices; the scene is
  sized to `100lvh` and `Stage` to `100svh`, so the toolbar should stop
  popping in and out (not yet confirmed on a real phone).
- The top of the page pixel-identical to `0.2.0`; crest parity still 0;
  scroll 119.7–120 fps, p95 8.8–9.2 ms, none over 20 ms.

## 0.2.0 — 2026-09-24

The camera pulls back. Scrolling the home page's `about` track draws the
camera back from the mountains with a slight tilt and rise: more ranges fade
in, the sky thins to a strip, a band of meadow shows. Time of day moves on
top as recipe data (`scroll`): by day the sun sinks toward sunset, by night
the moon climbs.

- Scroll layer: Lenis (loaded when idle; native scroll under reduced
  motion) publishes progress through a small store (`components/scroll`),
  with a `?scroll=` pin for tests. `camera.js` holds the shared maths.
- The sun toggle faded out past 10% of scroll (lifted in `0.2.3`).
- Reduced motion: 30% of the camera move, the colour change in full.
- Parity covers scroll 0, .5 and 1 (42 cases): worst mean .67, p99 3.
  Layered: switches 120 fps, p95 8.4 ms; scroll 119.4–119.7 fps, at most
  one frame over 20 ms; idle 86–103 ms/s.
- README rewritten; LICENSE (all rights reserved) and `.env.example` added.

## 0.1.x — the atmosphere

- **0.1.11** (2026-09-24) — `SITE.url` from `SITE_URL`, else Vercel's
  primary production domain, else localhost; `llms.txt` becomes a route
  built from `SITE`.
- **0.1.10** (2026-09-24) — Docs: the descent from the mountains to the desk
  planned in ROADMAP.md; the repo-reading rule added to CLAUDE.md.
- **0.1.9** (2026-09-24) — The scene is mounted once in the root layout and
  keeps running across routes; page content over it needs a z-index.
- **0.1.8** (2026-09-24) — The layered DOM fallback replaces the generated
  SVG engine (in git history before this, with its patches in the `0.1.7`
  CLAUDE.md). The moon gets a face (`moonFace.js`), the sun its look
  (`sunLook.js`); GL switches only move the seed forward (1.5/s). Layered:
  switches 109–120 fps, p95 9.1–16.7 ms, ~0.9–1.4 s main thread over four
  (GL 1.5–1.9 s; the SVG engine ~3.3 s, dropping 52 frames per run at
  3440×1440); idle 31–63 ms/s; parity with GL about .4.
- **0.1.7** (2026-09-24) — Switches turn the sky: the sun sets down-left as
  the moon rises (1.5 s, through a blue hour); the moon fades with the
  morning as the sun crosses the sky (4 s). `orbit.js` shared by both
  renderers. GL switches 120 fps, p95 ~9.5 ms, max 10.4 ms.
- **0.1.6** (2026-09-24) — Idle drift (the seed ±0.5 on a 60 s sine) and
  crests on the GPU from a precomputed hash table, pixel-identical to the
  CPU path. Idle at 1440×900@2 / 393×852@2 / 3440×1440@1: drift off
  36/35/42 ms/s, GPU crests 56/39/59, CPU crests 92/72/91 (at a 60 Hz tick).
- **0.1.5** (2026-09-24) — The sun colour springs with the scene instead of
  popping mid-switch.
- **0.1.4** (2026-09-24) — The WebGL2 renderer (default) and one shared
  monotone-cubic oklab sky ramp; the `parity`/`perf` harness. Parity with
  the SVG engine .33–.49; 2–3× lower idle cost.
- **0.1.3** (2026-09-24) — Error pages, share cards, JSON-LD, favicon,
  robots/sitemap/llms.txt, the pre-paint backdrop and theme script, CSS
  Modules.
- **0.1.2** (2026-09-23) — Ridge proportions locked to the recipe's aspect
  on every viewport; the sun clamp; the studio's oklab sky.
- **0.1.1** (2026-09-23) — The page rebuilt as one day/night atmosphere
  scene from recipes.
- **0.1.0** (2026-09-23) — The scroll-driven Next.js rebuild replacing the
  earlier desktop-OS build.
