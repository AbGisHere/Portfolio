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
