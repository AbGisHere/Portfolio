---
name: AbG — Abhinav Gupta's portfolio
description: One continuous camera move through a 3D mountain scene, from the sky down to a desk, its laptop's own OS, and onward to a house and pool.
colors:
  night-charcoal: "#0c0c0d"
  signal-ember: "#ff5a1f"
  warm-ink: "#f4f1ea"
  ash-dim: "#8b8b8f"
  day-peach-silk: "#FBE7CD"
  day-apricot: "#F5C8A1"
  day-dusty-rose: "#DC9892"
  day-mauve: "#AC6D86"
  day-plum: "#784B71"
  day-inked-violet: "#452F56"
  night-midnight: "#101828"
  night-slate-blue: "#3A4A6B"
  night-dusk-slate: "#3B4060"
  night-deep-slate: "#28314C"
  night-ridge-navy: "#1C2239"
  night-floor: "#111826"
typography:
  display:
    fontFamily: "Unbounded, sans-serif"
    fontSize: "clamp(1.75rem, min(1.2rem + 5vw, 13svh), 5.5rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  body:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "clamp(0.9rem, 0.85rem + 0.25vw, 1.05rem)"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.95rem"
    fontWeight: 500
rounded:
  none: "0"
  round: "50%"
spacing:
  gutter: "max(24px, 6vw)"
  stack-sm: "8px"
  stack-md: "12px"
  inline-lg: "28px"
components:
  action-link:
    textColor: "{colors.warm-ink}"
    typography: "{typography.label}"
    height: "44px"
    rounded: "{rounded.none}"
  action-link-hover:
    textColor: "{colors.warm-ink}"
  sun-toggle:
    backgroundColor: "transparent"
    rounded: "{rounded.round}"
    size: "max(10.4cqh, 44px)"
  lamp-toggle:
    backgroundColor: "transparent"
    size: "the lamp's outline, at least 44px round the shade"
---

# Design System: AbG — Abhinav Gupta's portfolio

## Overview

**Creative North Star: "The Descent"**

The whole site is one camera move. It starts tilted up into the sky and
eases down onto a range of 3D mountains in valley mist (`0.5`), flies back
and down a valley as the visitor scrolls (`0.2`, rebuilt in `0.5`), comes
down onto a desk in a meadow with a laptop, or an iPhone Duo on portrait
screens (`0.3`, the Duo from `0.6.5`), whose screen runs an OS of the
site's own (`0.6`, underway), then turns toward a house and ends over its
terrace pool (`0.4`). The OS's first apps (Mail, the Browser) are built;
the rest, and the contact form over the pool, are still to come.
Every visual decision is staged along that move: a new layer earns its place
by being somewhere the camera passes, not by being a section on a page.

The mood is cinematic, quiet and painterly. The scene leads and the
interface recedes; motion is slow, continuous and driven by the visitor's
scroll, never by timers competing for attention. Light and time of day carry
the identity: a crisp white day, and a blue night under the real moon, the
switch between them a timelapse.

Anti-references: a stack of sections below a hero (the category's default),
a bare markdown CV (its opposite), and the retired fake desktop OS that
filled the page (its name and branding stay dropped). The OS now lives only
inside the device's screen (the laptop's, or the Duo's), as an object in the
scene (the owner, 2026-12-04).

**Key Characteristics:**
- One full-bleed scene behind every route, mounted once and never cut.
- Scroll is a camera, a pure function of position: it rewinds exactly.
- The palette belongs to the scene's recipes; UI colour borrows from it.
- Type is two voices only: Unbounded for display, JetBrains Mono for the rest.
- Sharp on every display, smooth at every refresh rate.

## Colors

The scene carries two palettes, each a six-stop ramp from the sky down to
the nearest ridge, defined in the recipes (`components/gradient/recipes/`)
and never in a renderer. They are the 2D scene's; the
3D opening lights its own sky physically (`peaksShader.js`). The interface
sits on top with four tokens of its own (`app/globals.css`); the device
screen's OS has its own (see "The device screen's OS" under Components).

### Primary
- **Signal Ember** (#ff5a1f): the only accent. Interactive emphasis
  (link underlines on hover, keyboard focus on error actions, text
  selection). Never a fill, never a background.

### Neutral
- **Night Charcoal** (#0c0c0d): the page under the scene and the dark half
  of the sun's focus ring.
- **Warm Ink** (#f4f1ea): text on the scene, and the light half of the focus
  ring. Softer shades are `color-mix` of it, never a copied rgba.
- **Ash Dim** (#8b8b8f): secondary body text.

### The day scene, "Dusk Ember"
**Peach Silk** (#FBE7CD) overhead, through **Apricot** (#F5C8A1), **Dusty
Rose** (#DC9892), **Mauve** (#AC6D86) and **Plum** (#784B71), down to
**Inked Violet** (#452F56) on the nearest ridge. Under scroll it warms into
sunset: blue-violet overhead, a gold and rose horizon.

### The night scene, "Moonlit"
**Midnight** (#101828) overhead, a faint lilac **Slate Blue** (#3A4A6B) at
the horizon, then **Dusk Slate** (#3B4060), **Deep Slate** (#28314C) and
**Ridge Navy** (#1C2239), down to **Night Floor** (#111826).

### Named Rules
**The Borrowed Light Rule.** Anything laid on the scene takes its tint from
the scene's own stops (the error scrim uses the deepest stop of the current
recipe), so it reads as shadow in the ridges rather than a panel on them.

**The One Signal Rule.** Signal Ember appears only where something answers
the visitor: hover, focus, selection. It never decorates.

## Typography

**Display Font:** Unbounded (800 only, self-hosted via `next/font/local`)
**Body Font:** JetBrains Mono (400–600, self-hosted via `next/font/local`)

Unbounded's wide, rounded geometry is the one loud voice; JetBrains Mono
carries everything that is read or measured. `--font-display` and
`--font-mono` come from `next/font` on `<html>` and are never redefined in
CSS, which would bypass their size-adjusted fallbacks.

### Hierarchy
- **Display** (800, `clamp(1.75rem, min(1.2rem + 5vw, 13svh), 5.5rem)`,
  line-height 0.98, -0.02em, balanced): headlines on the scene. Bound by
  height as well as width, so a short frame never pushes it into the sun.
- **Body** (400, `clamp(0.9rem, 0.85rem + 0.25vw, 1.05rem)`, line-height
  1.6): messages and running text, Warm Ink at 84% on the scene.
- **Label** (500, 0.95rem): actions and annotations.

### Named Rules
**The Two Voices Rule.** No third family, and no system display face
standing in for Unbounded. The one exception is inside the device screen:
its OS speaks in the system UI face, as an OS would.

## Layout

There is no page grid: the scene is the layout. Content is placed against
the scene's landmarks (the near ridges at the foot of the frame, the body in
the sky), with a gutter of `max(24px, 6vw)` that also respects the safe-area
insets, since the scene runs under notches and rounded corners
(`viewport-fit=cover`).

- The scene is `position: fixed` at `100lvh`, so a mobile toolbar moving
  never resizes or reframes it. Page flow uses `svh`.
- Each stretch of the descent gets its scroll length from an empty track
  (`TRACK_LVH`), not from content height.
- Geometry tied to the scene uses container units (`cqh`): the scene is a
  size container, and the sun is sized by its height.
- Portrait, landscape, ultrawide and odd aspects are all first-class; the
  sun's arc narrows on portrait screens.

## Elevation & Depth

Flat. There are no shadows on interface elements. Depth belongs to the
scene: ridges stepping into the haze by distance, the camera's parallax, and
light on the crests. Interface text sits on a tinted scrim that fades in
over a long run, so it has no visible top edge.

### Named Rules
**The No Panels Rule.** No cards, boxes or raised surfaces over the scene.
The device's screen is the one surface that holds them: its OS has glass,
windows and shadows, all inside the screen and lit by its wallpaper.

## Shapes

Square by default (`0`): links are underlined text with no chrome. The only
round shape is the sun's hit target (`50%`), because it is the painted body.
The lamp's hit target takes the lamp's own outline, for the same reason.

## Components

The content layers are not built yet; the visitor will scroll through the
whole descent before the content is designed. The interface components,
desk props and the device screen's shell documented below already exist.

### The sun (signature component)
The painted sun or moon is the day/night switch. Its button is invisible
and sits exactly on the painted body, following it as the camera moves
(`sunSpot.js`). It is never smaller than 44px. It ignores clicks while a
switch runs. Keyboard focus draws a two-tone ring (a Warm Ink ring inside a
Night Charcoal rim), so it shows on the pale day glow and the night sky
alike; forced-colors mode gets a plain outline.

### The lamp (the switch at the desk, 0.3.11)
The desk lamp is the sun's counterpart at the other end of the page: on is
night, off is day. Its button is invisible and clipped to the lamp's own
outline on screen, following it at any scroll where it's in the frame, and
never under 44px round the shade. A press that moves becomes a drag of its
top half (the arrow keys do the same); a click switches. The only hint is a
pointer cursor and a faint warm glow over it on hover. Focus shows the whole
box with the sun's two-tone ring. Its light turns with the sky through a
switch, never cutting on or off.

### The things on the desk (0.3.12)
Real objects, not interface: an open notebook and pen, a mug, sticky notes
and folded glasses, built in code and lit by the scene like the desk, none
of them a control. They make the desk read as someone's, used: handwriting
on the pages and the notes is illegible by design (strokes, never words),
so no copy lives on it. Only the mug changes with the theme, tea by day
and coffee by night (since `0.4.0`), turning with the sky's switch.

### The device screen's OS (0.6)
An OS of the site's own on the laptop's screen (`components/mac/`; `/mac`
in development): real DOM laid onto the screen with the camera's
projection, so it stays live. Everything is sized in the laptop's
millimetres (`--mm`), with one radius (`--os-r`, 6.6 mm) and smaller
concentric ones for the dock (5 mm) and menus (3.6 mm). Day is white and
gold, night black and gold: every OS colour is a `color-mix` on `--os-n`
(1 night, 0 day), which the wallpaper's renderer eases at its own pace so
the OS turns with it. Glass is real: a WebGL pass refracts the wallpaper
under each registered pane (the dock, menus, Control Centre's cards), and
anything switched on is gold glass, never gold paint. Words in gold use
`--os-gold-ink`, darker by day, so they pass 4.5:1 (`0.6.80`). Windows (`0.6.16`)
are the one solid surface: a near-opaque body, white by day and black by
night like Finder's, inside a thin (3.5 px) glass rim, with matte traffic
lights concentric with the corner. A window's main buttons are real glass
too (`GlassButton.jsx`), frosted right through so no shape shows behind the
words; glass is never drawn in CSS where the real pane can be, except in an
app's bar (`0.6.84`): there every control has one height and one even frosting,
since panes side by side each show a different bit of wallpaper. On a solid sheet,
or cut by a scroll's edge, they fall back to a plain frosted fill. Windows open out of their dock icon and
close back into it (`0.6.28`), and every built app has real menus, with no
dud items. The wallpaper is a
live 3D sculpture of glass ribbons, obsidian, platinum and champagne gold.
Every control hides easter eggs, logged in `EasterEggs.md`.

**On the Duo** (`0.6.30`; `/duo` in development) it's the same OS,
not a second one, laid out as the Duo lays itself out, in its own
millimetres. The right edge is one column on the dock's axis: the time, the
status ring as wide as the dock (the battery an arc round Wi-Fi, four
cellular dots closing it), then the dock standing upright; apps fill the
screen beside it. The bar holds only the open app's menus (three, the rest
behind ⋯), and its panels come on swipes down from the top. No camera
cutout. Its wallpaper is its own tall composition of the same ribbons, not
the laptop's squeezed. Where the WebGL glass can't see (over an app), the
app itself blurs behind the open panel, as on a phone, and the panels are
clear tinted tiles with a lit rim, never the laptop's frost. The Duo's OS
has no CSS backdrop filters at all: Chrome on Android drops whole tiles of
its perspective layer when one is inside (`0.6.31`). Nor has the laptop's on
phones and tablets (`0.6.82`), where panels over a window are more solid instead
(88%). Control Centre grows
out of the ring as a phone's does out of its status bar: the Wi-Fi glyph
into the Wi-Fi card, the dots into signal bars, the ring into a battery,
and folds back into it. The time's digits sit as far from the top edge as
from the side, clear of the corner's curve.
Shut, its outer screen shows the wallpaper alone.

### Action links (error screens)
Underlined text in Warm Ink with no background, border or padding, at least
44px tall. The underline sits at 0.3em, half-strength at rest, and turns
Signal Ember on hover; the text stays Warm Ink. Focus is a 2px Signal Ember
outline offset by 4px.

## Do's and Don'ts

### Do:
- **Do** put every look decision in a recipe and the pure `sceneAt`; the
  WebGL renderer and the layered one only map it to pixels.
- **Do** tint anything on the scene from the scene's own stops.
- **Do** keep motion a function of scroll, and give reduced motion a calm
  alternative (no drift, instant switches), not a broken page.
- **Do** keep touch targets at 44px or more and focus visible on both skies.
- **Do** measure any new resolution cap or quality step on 5K and 6K at 2×
  before it ships.

### Full-quality motion contract

Camera movement should feel light through consistent frame delivery, never
by giving up the picture: the established path, full scene detail,
geometry precision and rendering quality hold. Preparation holds release on
readiness, not fixed timers, and reverse travel always works. A pass may
render at lower resolution only while the camera moves; every frame the
scroll stops on is full quality, and checked as such by parity.

### Don't:
- **Don't** stack sections below a hero, or fall back to a plain CV page.
- **Don't** bring back the fake desktop OS as the page, or its "AbG OS" name;
  the OS belongs inside the device's screen.
- **Don't** add another animation loop; the scene has three clocks (the spring, the switch, the footprints), and everything else that moves (the intro's tilt included) ticks on GL's frame loop.
- **Don't** use Signal Ember as a fill, or gradient text anywhere.
- **Don't** put panels, cards or glass over the scene; they belong inside the
  device's screen.
- **Don't** invent facts, metrics or testimonials; the content is real or
  absent.
