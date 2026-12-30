/**
 * (0.6.81) The OS's `color-mix()` colours for Safari before 16.2, which drops
 * the whole declaration: windows over windows had no body, chips and the picked
 * row no fill, the middle light wasn't there. MacDesktop.module.css gives those
 * browsers the OS's own tokens; this works out the rest from them and writes
 * each result into its own rule, so the cascade stays as it was. Fetched only
 * where it's needed (MacDesktop.jsx).
 */
const MIX = 'color-mix(';

/** Splits on `by`, but not inside brackets. */
function split(text, by) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === by && !depth) {
      out.push(text.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(text.slice(from).trim());
  return out.filter(Boolean);
}

/** `[r, g, b, a]` from a computed colour (`color(srgb …)` counts to 1: newer
 * browsers', trying this out). */
const parts = c => {
  const n = c.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
  const k = c.startsWith('color(') ? 255 : 1;
  return [n[0] * k, n[1] * k, n[2] * k, n[3] ?? 1];
};

/** Two colours mixed as CSS does in sRGB (its oklab ones too: close enough). */
export function mix([r1, g1, b1, a1], p, [r2, g2, b2, a2], q) {
  const sum = p + q || 1;
  const w1 = (p / sum) * a1;
  const w2 = (q / sum) * a2;
  const a = w1 + w2;
  const at = (x, y) => (a ? Math.round((x * w1 + y * w2) / a) : 0);
  return `rgba(${at(r1, r2)}, ${at(g1, g2)}, ${at(b1, b2)}, ${Math.round(a * Math.min(1, sum) * 1000) / 1000})`;
}

/** Every mix in `value` worked out, or null where one can't be. */
export function unmix(value, colourOf, night) {
  let v = value;
  for (let turn = 0; v.includes(MIX); turn++) {
    if (turn > 40) return null;
    const at = v.lastIndexOf(MIX); // the innermost: nothing mixed inside it
    let end = at + MIX.length;
    for (let depth = 1; depth && end < v.length; end++) depth += v[end] === '(' ? 1 : v[end] === ')' ? -1 : 0;
    const [, one, two] = split(v.slice(at + MIX.length, end - 1), ',');
    if (!two) return null;
    const read = arg => {
      const words = split(arg, ' ');
      const i = words.findIndex(w => /^[\d.]+%$/.test(w) || w === 'var(--os-k)');
      const share = i < 0 ? null : words[i] === 'var(--os-k)' ? (night ? 1 : 0) : parseFloat(words[i]) / 100;
      return [colourOf(words.filter((_, j) => j !== i).join(' ')), share];
    };
    const [a, p] = read(one);
    const [b, q] = read(two);
    if (!a || !b) return null;
    v = v.slice(0, at) + mix(a, p ?? (q === null ? 0.5 : 1 - q), b, q ?? (p === null ? 0.5 : 1 - p)) + v.slice(end);
  }
  return v;
}

/** Works them out for the OS under `root`, again at each switch of day and
 * night and as each app's styles arrive. Returns how to stop. */
export function mixColours(root) {
  const probe = root.appendChild(document.createElement('i'));
  probe.hidden = true;
  const known = new Map();
  const colourOf = text => {
    if (/currentcolor/i.test(text)) return null;
    if (!known.has(text)) {
      // Not set, or no colour: the probe keeps its own.
      probe.style.color = '';
      probe.style.color = text.replace(/^var\((--[\w-]+)\)$/, 'var($1, rgb(1, 2, 3))');
      const c = probe.style.color ? getComputedStyle(probe).color : '';
      known.set(text, !c || c === 'rgb(1, 2, 3)' ? null : parts(c));
    }
    return known.get(text);
  };
  const kept = new Map(); // a rule's own declarations, as written
  const visit = rules => {
    for (const rule of rules) {
      if (rule.cssRules) visit(rule.cssRules);
      if (!rule.style) continue;
      if (!kept.has(rule)) {
        const mixed = rule.style.cssText.includes(MIX)
          ? split(rule.style.cssText, ';').map(d => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]).filter(([k, v]) => v.includes(MIX) && !k.startsWith('--os-'))
          : [];
        kept.set(rule, mixed);
      }
      for (const [k, v] of kept.get(rule)) {
        const bang = /\s*!important$/.test(v);
        const now = unmix(v.replace(/\s*!important$/, ''), colourOf, root.dataset.tone !== 'day');
        if (now) rule.style.setProperty(k, now, bang ? 'important' : '');
      }
    }
  };
  const all = () => {
    known.clear();
    for (const sheet of document.styleSheets) {
      try {
        visit(sheet.cssRules);
      } catch {} // one still on its way
    }
  };
  all();
  const tone = new MutationObserver(all);
  tone.observe(root, { attributes: true, attributeFilter: ['data-tone'] });
  const late = e => e.target.rel === 'stylesheet' && all();
  document.addEventListener('load', late, true); // a sheet's load doesn't bubble
  return () => {
    tone.disconnect();
    document.removeEventListener('load', late, true);
    probe.remove();
  };
}
