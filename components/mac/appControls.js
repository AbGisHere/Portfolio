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
