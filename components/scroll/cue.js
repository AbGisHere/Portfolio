/**
 * (2026-12-31) Between the scroll layer (SmoothScroll.jsx) and the cue under
 * the Duo (ScrollCue.jsx): the cue asks for the next viewpoint when tapped,
 * and hears of a swipe the house's preparation held back.
 */
let step = null;
const held = new Set();

/** The scroll layer's way on, `fn(dir)`, or null when it goes. */
export const setStep = fn => {
  step = fn;
};
export const goOn = () => step?.(1);

export const tellHeld = () => {
  for (const fn of held) fn();
};
export const subscribeHeld = fn => {
  held.add(fn);
  return () => held.delete(fn);
};
