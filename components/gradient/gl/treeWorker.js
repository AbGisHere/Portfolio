/**
 * (0.6.7) The trees' layout (treeShader.js treeLayout, ~100–170 ms of
 * arithmetic for ~72,000 instances) worked out off the main thread, for the
 * visitor's seed; answers one message, transferring the buffer without
 * copying. The page lays them out itself if this hasn't answered by the
 * time the trees are first drawn.
 */
import { treeLayout } from './treeShader';

// (Only inside a worker: the unit tests import every module here.)
if (typeof self !== 'undefined') {
  self.onmessage = e => {
    try {
      const layout = treeLayout(e.data?.seed ?? null);
      self.postMessage({ layout }, [layout.data.buffer]);
    } catch (err) {
      self.postMessage({ error: String(err?.message || err) });
    }
  };
}
