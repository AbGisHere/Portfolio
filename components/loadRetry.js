/**
 * (0.6.64) A lazy part's import, tried again when its file doesn't arrive.
 * next/dynamic throws a failed one into the tree, and the nearest boundary
 * is the whole page's: on a weak connection one lost 3 KB file (the film
 * bars) put "Lost the trail" in place of the site. After the last try the
 * part is `otherwise`: nothing by default, so the page carries on without.
 *
 *   dynamic(loadRetry(() => import('./Part')), { ssr: false })
 */
const WAITS = [600, 2000, 5000]; // ms before each further try

const Nothing = () => null;

export function loadRetry(load, otherwise = Nothing, waits = WAITS) {
  return async () => {
    for (let i = 0; ; i++) {
      try {
        return await load();
      } catch (err) {
        if (i >= waits.length) {
          console.warn('[site] a part of the page failed to load:', err?.message || err);
          return { default: otherwise };
        }
        await new Promise(r => setTimeout(r, waits[i]));
      }
    }
  };
}
