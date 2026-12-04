/**
 * Build-time GLSL comment & whitespace stripper (production builds only).
 * Keeps source files and `next dev` completely untouched, while stripping
 * comments, blank lines and indentation from GLSL template literals in the
 * deployed bundle.
 *
 * Preserves:
 *  - `// @defines` sentinel (MistCanvas.jsx runtime define injection)
 *  - `#version 300 es\n`, `precision highp int;\n`, and all `#...` directives on their own lines
 *  - Spaces around operators (e.g. `vPart == 12` for houseShader.js variant rewriting)
 */

const GLSL_MARKER = /#version\s+300\s+es|\b(?:precision\s+(?:highp|mediump|lowp)|void\s+main\s*\(|layout\s*\(|sampler2D(?:Shadow|Array)?|gl_Position|gl_FragCoord|gl_FragDepth)\b|\b(?:uniform|varying|in|out|const)\s+(?:highp\s+|mediump\s+|lowp\s+)?(?:float|int|uint|bool|vec[234]|ivec[234]|uvec[234]|bvec[234]|mat[234]|sampler2D(?:Shadow|Array)?)\b|\b(?:vec[234]|mat[234]|float|int|uint|void)\s+[A-Za-z_]\w*\s*\(|\b(?:[iu]?vec[234]|mat[234]|float|uint|bool)\s+[A-Za-z_]\w*\s*=[^=]/;
const NON_GLSL = /https?:\/\/|data:|<svg\b|<!DOCTYPE/i;

function looksLikeGlsl(joined) {
  if (!joined || NON_GLSL.test(joined)) return false;
  if (joined.includes('#version 300 es')) return true;
  if (!joined.includes('\n')) return false;
  return GLSL_MARKER.test(joined);
}

function stripGlslBody(text) {
  // Strip /* ... */ block comments, replacing with a space if between two
  // non-whitespace characters so adjacent tokens never merge.
  let s = text.replace(/\/\*[\s\S]*?\*\//g, (m, off, full) => {
    const prev = off > 0 ? full[off - 1] : '';
    const next = off + m.length < full.length ? full[off + m.length] : '';
    return /\S/.test(prev) && /\S/.test(next) ? ' ' : '';
  });

  const lines = s.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const c = line.indexOf('//');
    if (c !== -1) {
      const comment = line.slice(c).trim();
      if (comment === '// @defines') {
        const before = line.slice(0, c).trim();
        if (before) out.push(before.replace(/[ \t]+/g, ' '));
        out.push('// @defines');
        continue;
      }
      line = line.slice(0, c);
    }
    line = line.trim().replace(/[ \t]+/g, ' ');
    if (line) out.push(line);
  }
  const hadLeadingNl = /^\s*\n/.test(text);
  const hadTrailingNl = /\n\s*$/.test(text);
  if (!out.length) return hadLeadingNl || hadTrailingNl ? '\n' : '';
  return (hadLeadingNl ? '\n' : '') + out.join('\n') + (hadTrailingNl ? '\n' : '');
}

// Determine whether a `/` at position `i` starts a regex literal vs division,
// using the previous non-whitespace token character.
function prevNonSpaceChar(src, idx) {
  for (let k = idx - 1; k >= 0; k--) {
    const ch = src[k];
    if (ch !== ' ' && ch !== '\t' && ch !== '\n' && ch !== '\r') return { ch, idx: k };
  }
  return { ch: '', idx: -1 };
}

function canStartRegex(src, idx) {
  const { ch, idx: k } = prevNonSpaceChar(src, idx);
  if (!ch) return true;
  if ('([{:;,=!?&|+-*%^~<>'.includes(ch)) return true;
  // Keywords that can precede a regex literal (return, typeof, case, etc.)
  if (/[A-Za-z0-9_$]/.test(ch)) {
    let start = k;
    while (start > 0 && /[A-Za-z0-9_$]/.test(src[start - 1])) start--;
    const word = src.slice(start, k + 1);
    return /^(?:return|case|throw|in|of|typeof|void|delete|new|else|do|yield|await)$/.test(word);
  }
  return false;
}

function transformSource(src, inGlsl = false) {
  let out = '';
  let i = 0;
  const n = src.length;

  function scanExpr() {
    let expr = '';
    let depth = 1;
    while (i < n && depth > 0) {
      const ch = src[i];
      if (ch === '{') {
        depth++;
        expr += ch;
        i++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          i++;
          break;
        }
        expr += ch;
        i++;
      } else if (ch === "'" || ch === '"') {
        expr += scanString(ch);
      } else if (ch === '`') {
        expr += scanTemplateRaw();
      } else if (ch === '/' && src[i + 1] === '/') {
        const end = src.indexOf('\n', i);
        const stop = end === -1 ? n : end + 1;
        expr += src.slice(i, stop);
        i = stop;
      } else if (ch === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2);
        const stop = end === -1 ? n : end + 2;
        expr += src.slice(i, stop);
        i = stop;
      } else if (ch === '/' && canStartRegex(src, i)) {
        expr += scanRegex();
      } else {
        expr += ch;
        i++;
      }
    }
    return expr;
  }

  function scanString(quote) {
    const start = i;
    i++; // opening quote
    while (i < n) {
      const ch = src[i];
      if (ch === '\\') {
        i += 2;
      } else if (ch === quote) {
        i++;
        break;
      } else {
        i++;
      }
    }
    return src.slice(start, i);
  }

  function scanRegex() {
    const start = i;
    i++; // opening /
    let inClass = false;
    while (i < n) {
      const ch = src[i];
      if (ch === '\\') {
        i += 2;
      } else if (ch === '[') {
        inClass = true;
        i++;
      } else if (ch === ']') {
        inClass = false;
        i++;
      } else if (ch === '/' && !inClass) {
        i++;
        while (i < n && /[a-z]/i.test(src[i])) i++;
        break;
      } else if (ch === '\n') {
        break;
      } else {
        i++;
      }
    }
    return src.slice(start, i);
  }

  // A template inside an interpolation, kept as written: it's transformed
  // with its enclosing expression once the outer template is known to be
  // GLSL or not (a template interpolated into GLSL is GLSL).
  function scanTemplateRaw() {
    const start = i;
    i++; // opening `
    while (i < n) {
      const ch = src[i];
      if (ch === '\\') i += 2;
      else if (ch === '`') {
        i++;
        break;
      } else if (ch === '$' && src[i + 1] === '{') {
        i += 2;
        scanExpr();
      } else i++;
    }
    return src.slice(start, i);
  }

  function scanTemplate() {
    i++; // opening `
    const quasis = [];
    const exprs = [];
    let buf = '';
    while (i < n) {
      const ch = src[i];
      if (ch === '\\') {
        buf += src.slice(i, i + 2);
        i += 2;
      } else if (ch === '`') {
        i++;
        break;
      } else if (ch === '$' && src[i + 1] === '{') {
        quasis.push(buf);
        buf = '';
        i += 2;
        exprs.push(scanExpr());
      } else {
        buf += ch;
        i++;
      }
    }
    quasis.push(buf);

    const staticText = quasis.join('\n');
    // Nested in GLSL, a multi-line template is GLSL; a one-line one is left
    // as written (its edges' spaces may separate tokens mid-line).
    const glsl = inGlsl ? staticText.includes('\n') : looksLikeGlsl(staticText);
    const nestedGlsl = inGlsl || glsl;
    for (let k = 0; k < exprs.length; k++) exprs[k] = transformSource(exprs[k], nestedGlsl);
    if (!glsl) {
      let rebuilt = '`';
      for (let k = 0; k < quasis.length; k++) {
        rebuilt += quasis[k];
        if (k < exprs.length) rebuilt += '${' + exprs[k] + '}';
      }
      return rebuilt + '`';
    }

    // Join with unique identifier-shaped placeholders so comments spanning
    // interpolations (e.g. `// ... ${CONST}`) and surrounding whitespace are
    // handled across the full GLSL string.
    let combined = '';
    for (let k = 0; k < quasis.length; k++) {
      combined += quasis[k];
      if (k < exprs.length) combined += `__GEX_${k}__`;
    }
    const stripped = stripGlslBody(combined);
    const restored = stripped.replace(/__GEX_(\d+)__/g, (_, idx) => '${' + exprs[+idx] + '}');
    return '`' + restored + '`';
  }

  while (i < n) {
    const ch = src[i];
    if (ch === "'" || ch === '"') {
      out += scanString(ch);
    } else if (ch === '`') {
      out += scanTemplate();
    } else if (ch === '/' && src[i + 1] === '/') {
      const end = src.indexOf('\n', i);
      const stop = end === -1 ? n : end + 1;
      out += src.slice(i, stop);
      i = stop;
    } else if (ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      out += src.slice(i, stop);
      i = stop;
    } else if (ch === '/' && canStartRegex(src, i)) {
      out += scanRegex();
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

module.exports = function glslStripLoader(source) {
  return transformSource(source);
};
module.exports.transformSource = transformSource;
