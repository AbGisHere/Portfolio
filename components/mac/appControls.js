/**
 * (0.6.28) Each app's state and commands, for the menu bar. An open app
 * publishes its controller on every render (null once it closes); the menu
 * bar reads it when a menu opens, so it never needs a subscription.
 */
const controls = new Map();

export const setControls = (app, next) => {
  if (next) controls.set(app, next);
  else controls.delete(app);
};

export const getControls = app => controls.get(app) || null;

/**
 * (0.6.40) Opening an app from inside another (the Terminal's `open`): the
 * desktop registers its launcher, which knows the layout (the laptop's
 * windows, the Duo's full-screen apps and split view).
 */
let launcher = null;
export const setLauncher = fn => {
  launcher = fn;
};
export const launchApp = app => launcher?.(app);

/** Opens an app and, once it has published its commands, calls `fn` with them. */
export function whenOpen(app, fn) {
  launchApp(app);
  let tries = 0;
  const go = () => {
    const c = getControls(app);
    if (c) return void fn(c);
    if ((tries += 1) < 120) requestAnimationFrame(go);
  };
  go();
}
