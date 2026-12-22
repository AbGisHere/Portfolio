/** Shader ownership and idle preparation, independent of scene detail. */
const releaseShaders = (gl, handle) => {
  if (handle.fence) {
    gl.deleteSync(handle.fence);
    handle.fence = null;
  }
  for (const key of ['vs', 'fs']) {
    if (!handle[key]) continue;
    if (handle.prog) gl.detachShader(handle.prog, handle[key]);
    gl.deleteShader(handle[key]);
    handle[key] = null;
  }
};

export function disposePassProgram(gl, handle) {
  if (!handle || handle.disposed) return;
  releaseShaders(gl, handle);
  if (handle.prog) deleteWhenLinked(gl, handle.prog, handle.ready || handle.failed);
  handle.prog = null;
  handle.disposed = true;
}

/**
 * (0.6.14) Deletes a program once its link has finished. One deleted while
 * it still links in parallel (KHR_parallel_shader_compile) left Chrome's GPU
 * side querying it ("glGetProgramiv: Program object expected", one per
 * pending link): React's development double mount tore down the first
 * mount's programs mid-link. Polled, never waited on; a lost context needs
 * nothing deleted.
 */
export function deleteWhenLinked(gl, prog, linked = false) {
  const ext = linked ? null : gl.getExtension?.('KHR_parallel_shader_compile');
  let tries = 0;
  const step = () => {
    if (gl.isContextLost?.()) return;
    if (ext && tries++ < 200 && !gl.getProgramParameter(prog, ext.COMPLETION_STATUS_KHR)) {
      setTimeout(step, 50);
      return;
    }
    gl.deleteProgram(prog);
  };
  step();
}

const parallelExts = new WeakMap();
const parallelExt = gl => {
  if (!parallelExts.has(gl)) parallelExts.set(gl, gl.getExtension?.('KHR_parallel_shader_compile') || null);
  return parallelExts.get(gl);
};

export function startPassProgram(gl, name, vs, fs, varyings = null, attrib = 'aPos') {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const handle = { name, prog: null, vs: null, fs: null, ready: false, failed: false, startedAt: now };
  try {
    handle.prog = gl.createProgram();
    if (!handle.prog) throw new Error('program allocation failed');
    handle.prog.__pass = name; // (0.6.53) its name, for device probes
    for (const [key, type, source] of [['vs', gl.VERTEX_SHADER, vs], ['fs', gl.FRAGMENT_SHADER, fs]]) {
      handle[key] = gl.createShader(type);
      if (!handle[key]) throw new Error(`${key} allocation failed`);
      gl.shaderSource(handle[key], source);
      gl.compileShader(handle[key]);
      gl.attachShader(handle.prog, handle[key]);
    }
    gl.bindAttribLocation(handle.prog, 0, attrib);
    // (0.5.26) Outputs a transform feedback pass reads back (the grass's vLive).
    if (varyings) gl.transformFeedbackVaryings(handle.prog, varyings, gl.SEPARATE_ATTRIBS);
    gl.linkProgram(handle.prog);
    // (0.6.53) Without parallel compiles, a fence behind the link: Chrome
    // runs the link on its GPU side in order, so once the fence is through,
    // asking for LINK_STATUS no longer waits on it (createCompilePacer).
    if (!parallelExt(gl) && typeof gl.fenceSync === 'function') {
      handle.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    }
  } catch (err) {
    console.warn(`[atmosphere] the ${name} pass failed to start:`, err.message || 'no log');
    handle.failed = true;
    disposePassProgram(gl, handle);
  }
  return handle;
}

// Idle preparation polls; a pass required for the current picture waits for
// linking instead of temporarily omitting objects or effects from that picture.
export function pollPassProgram(gl, ext, handle, wait = false, minAgeMs = 0) {
  if (!handle || handle.failed || handle.disposed || !handle.prog) return null;
  if (handle.ready) return handle.prog;
  if (!wait) {
    if (ext) {
      if (!gl.getProgramParameter(handle.prog, ext.COMPLETION_STATUS_KHR)) return null;
    } else if (minAgeMs > 0) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - (handle.startedAt ?? 0) < minAgeMs) return null;
    }
  }
  if (!gl.getProgramParameter(handle.prog, gl.LINK_STATUS)) {
    const logs = [gl.getProgramInfoLog(handle.prog),
      handle.vs && gl.getShaderInfoLog(handle.vs), handle.fs && gl.getShaderInfoLog(handle.fs)];
    console.warn(`[atmosphere] the ${handle.name} pass failed to link:`, ...logs.filter(Boolean));
    handle.failed = true;
    disposePassProgram(gl, handle);
    return null;
  }
  releaseShaders(gl, handle);
  handle.ready = true;
  return handle.prog;
}

// Polls unready handles non-blocking via COMPLETION_STATUS_KHR (or custom
// poll wrapper when parallel shader compile isn't exposed) and returns the
// count of programs still compiling on background threads.
export function countInFlight(gl, ext, handles, poll = pollPassProgram) {
  let count = 0;
  for (const h of handles) {
    if (!h.ready && !h.failed && !h.disposed) poll(gl, ext, h, false);
    if (!h.ready && !h.failed && !h.disposed) count++;
  }
  return count;
}

/**
 * Adaptive non-parallel shader compile pacer — works on any phone, tablet, or
 * laptop without maintaining a GPU name list. Uses TCP-style slow start when
 * KHR_parallel_shader_compile is absent: starts at 1 in-flight slot so slow
 * GPU drivers (cold Adreno 619, Mali-G5x, weak Chromebooks) never jam Chrome's
 * GPU compositor process with 2–3 simultaneous heavy shaders, then ramps
 * 1 → 2 → 3 slots (600 ms grace) as soon as compiles finish cleanly without
 * blocking LINK_STATUS or stalling rAF. Any blocking link or rAF freeze while
 * compiling immediately drops back to 1 slot and raises graceMs.
 */
export function createCompilePacer({
  extParallel = null,
  touchDevice = false,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  initialGraceMs = 650,
  minGraceMs = 650,
  maxGraceMs = 2600,
  initialCooldownMs = 48,
  fastCooldownMs = 32,
  maxCooldownMs = 100,
} = {}) {
  let graceMs = extParallel ? 0 : initialGraceMs;
  let maxSlots = extParallel ? (touchDevice ? 2 : 3) : 1;
  let cooldownMs = extParallel ? 0 : initialCooldownMs;
  let lastLinkAt = -1e9;
  let cleanStreak = 0;
  let maxGapDuringCompile = 0;
  let congested = false;
  // (0.6.53) Whether a passed fence means the link is done on this GPU
  // (startPassProgram): off for good after two that still blocked.
  let fenceTrusted = true;
  let fenceStrikes = 0;

  function noteFrameGap(gapMs, inFlight) {
    if (extParallel || !inFlight || !(gapMs > 0) || gapMs > 10000) return;
    if (gapMs > maxGapDuringCompile) maxGapDuringCompile = gapMs;
    if (gapMs >= 150) {
      congested = true;
      cleanStreak = 0;
      maxSlots = 1;
      cooldownMs = maxCooldownMs;
      graceMs = Math.min(maxGraceMs, Math.max(graceMs + 300, Math.round(gapMs * 1.2)));
    }
  }

  function observe(blockMs, elapsedMs, isIdle = true) {
    if (extParallel) return;
    const hitched = blockMs >= 70 || (isIdle && maxGapDuringCompile >= 150);
    if (hitched) {
      congested = true;
      cleanStreak = 0;
      const totalMs = Math.max(0, elapsedMs) + blockMs;
      graceMs = Math.min(maxGraceMs, Math.max(graceMs + 400, Math.round(totalMs * 1.25)));
      if (blockMs >= 140 || maxGapDuringCompile >= 150) maxSlots = 1;
      else if (maxSlots > 2) maxSlots = 2;
      cooldownMs = maxCooldownMs;
    } else if (isIdle && blockMs < 40 && maxGapDuringCompile < 100) {
      cleanStreak++;
      if (!congested && maxSlots < 3) {
        maxSlots++;
        if (maxSlots >= 2) {
          graceMs = Math.max(graceMs, minGraceMs);
          cooldownMs = fastCooldownMs;
        }
      } else if (cleanStreak >= 4 && graceMs > minGraceMs) {
        graceMs = Math.max(minGraceMs, Math.round(graceMs * 0.85));
        cleanStreak = 0;
      }
    } else if (isIdle) {
      cleanStreak = 0;
    }
    if (isIdle) maxGapDuringCompile = 0;
  }

  function poll(gl, handle, wait = false) {
    if (!handle || handle.failed || handle.disposed || !handle.prog) return null;
    if (handle.ready) return handle.prog;
    const throttle = !extParallel && !wait;
    const tNow = throttle ? now() : 0;
    // (0.6.53) The grace is a guess at how long a link takes; the fence
    // says when it's done. A congested start (the opening's big links)
    // left every later pass waiting the 2.6 s grace for links of 100 ms,
    // about one a second on Android, so the first glide met the desk's and
    // the screen's still linking.
    const fenced = throttle && fenceTrusted && handle.fence && gl.getSyncParameter(handle.fence, gl.SYNC_STATUS) === gl.SIGNALED;
    // (0.6.61) Nor the pause between links once the fence is through: asking
    // costs nothing then, and up to 100 ms after each of the desk's twenty
    // was most of their wait on phones.
    if (throttle && !fenced && (tNow - lastLinkAt < cooldownMs || tNow - (handle.startedAt ?? 0) < graceMs)) return null;
    const t0 = !extParallel ? now() : 0;
    const p = pollPassProgram(gl, extParallel, handle, wait, 0);
    if (!extParallel && (p || handle.failed)) {
      const t1 = now();
      const blockMs = Math.max(0, t1 - t0);
      if (throttle) lastLinkAt = t1;
      // Two clearly slow ones, not one at the edge (the Pixel 10's 71 ms).
      if (fenced && blockMs >= 120 && ++fenceStrikes >= 2) fenceTrusted = false;
      // A fenced link's short wait says nothing of the GPU's pace: only a
      // slow one feeds the slow start.
      if (!fenced || blockMs >= 120) observe(blockMs, Math.max(0, t0 - (handle.startedAt ?? t0)), throttle);
    }
    return p;
  }

  return {
    poll,
    observe,
    noteFrameGap,
    get graceMs() { return graceMs; },
    /** (0.6.53) Links without parallel compiles polled by their fences. */
    get fences() { return !extParallel && fenceTrusted; },
    get maxSlots() { return maxSlots; },
    get cooldownMs() { return cooldownMs; },
  };
}

/** Round-robin retries with 100ms backoff on pending compiles; a step that
 * returns 'again' runs first at the next idle slot. */
export function createPreparationQueue({
  schedule,
  cancel,
  restore,
  onReady,
  canRun = () => true,
  backoff = (cb, ms) => setTimeout(cb, ms),
  clearBackoff = id => clearTimeout(id),
  backoffDelay = 100,
}) {
  const tasks = [];
  let scheduled = null;
  let backoffTimer = null;
  let disposed = false;
  const enqueue = () => {
    if (!disposed && scheduled === null && backoffTimer === null && tasks.length) {
      scheduled = schedule(run);
    }
  };
  const run = deadline => {
    scheduled = null;
    if (disposed || !canRun()) return;
    if (deadline && !deadline.didTimeout && typeof deadline.timeRemaining === 'function' && deadline.timeRemaining() < 4) {
      return enqueue();
    }
    const task = tasks.shift();
    if (!task) return;
    let result;
    try {
      result = task();
    } catch (err) {
      console.warn('[atmosphere] preparation step failed:', err?.message || err);
      result = 'failed';
    } finally {
      restore();
    }
    // 'again': it made progress and has more to do: first in line at the
    // next idle slot, without the backoff for a wait.
    if (result === 'again') {
      tasks.unshift(task);
      return enqueue();
    }
    if (result === 'pending') {
      tasks.push(task);
      if (!disposed && backoffTimer === null) {
        let fired = false;
        const timer = backoff(() => {
          fired = true;
          backoffTimer = null;
          enqueue();
        }, backoffDelay);
        if (!fired) backoffTimer = timer ?? true;
      }
      return;
    }
    if (result === 'done' || result === true) onReady();
    enqueue();
  };
  return {
    add(steps) {
      if (disposed) return;
      tasks.push(...steps);
      enqueue();
    },
    addFirst(steps) {
      if (disposed) return;
      tasks.unshift(...steps);
      enqueue();
    },
    resume: enqueue,
    dispose() {
      disposed = true;
      if (scheduled !== null) cancel(scheduled);
      if (backoffTimer !== null && backoffTimer !== true) clearBackoff(backoffTimer);
      scheduled = null;
      backoffTimer = null;
      tasks.length = 0;
    },
  };
}
