// (0.6.19) Pure film-bar math shared by Letterbox.jsx (DOM bars),
// SpeedLines.jsx, and MistCanvas.jsx (WebGL journey scissor).

const FILM = 2.39;
// On portrait frames 2.39:1 would leave a strip: cap each bar's share.
const MAX_BAR = 0.17;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How closed the bars are, 0 (full frame) to 1 (film), at a progress. */
export function letterboxAt({ about = 0, desk = 0, contact = 0 }) {
  if (contact > 0) {
    return smooth(0.03, 0.12, contact) * (1 - smooth(0.84, 0.94, contact));
  }
  if (desk > 0) return 1 - smooth(0.36, 0.48, desk);
  return smooth(0, 0.1, about);
}

/** Share of viewport height covered by each black bar (top and bottom). */
export function letterboxShare(w, h, descent) {
  if (!w || !h) return 0;
  const film = Math.max(0, (h - w / FILM) / 2 / h);
  return Math.min(film, MAX_BAR) * letterboxAt(descent);
}

/**
 * (2026-12-30) The bars' depth for the 3D scene, as a share of its canvas. The
 * page's bars are shares of the screen that shows; on a phone the canvas is
 * taller by the browser's own bar (it's `lvh`), so a share of that ended the
 * scene's black a few px below the page's, with the speed lines drawn over the
 * strip between. Letterbox.jsx tells the screen's size (`seeScreen`); the
 * shortest it has been counts, so the scene's black always ends under the bar.
 */
const BROWSER_BAR = 160; // px: a taller change is a resized window
const screen = { w: 0, h: 0 };
export function seeScreen(w, h) {
  screen.h = w === screen.w && h > screen.h && h - screen.h < BROWSER_BAR ? screen.h : h;
  screen.w = w;
}
export function sceneBarShare(w, h, descent) {
  if (!h) return 0;
  const seen = Math.min(screen.h || h, h);
  return (letterboxShare(w, seen, descent) * seen) / h;
}
