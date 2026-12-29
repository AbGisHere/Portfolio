import { asTyped } from './typed';

/**
 * (2026-12-25) Spotlight's sums and conversions: "15% of 85", "120 × 1.08",
 * "√144", "32°F in Celsius", "5 miles in km". A small parser of its own,
 * never `eval`. Currency isn't here: it would need the day's rates.
 */
const OPS = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };

function tokens(text) {
  const s = asTyped(text)
    .toLowerCase()
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/(\d),(?=\d{2,3}\b)/g, '$1')
    .replace(/\bof\b/g, '*')
    .replace(/[×x](?=\s*[\d.(√])/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/\bsqrt\b/g, '√')
    .replace(/\bpi\b/g, 'π')
    .replace(/=\s*$/, '');
  const out = [];
  const re = /\s*(\d+\.?\d*|\.\d+|[-+*/^()%√π])/y;
  let at = 0;
  while (at < s.length) {
    if (!s.slice(at).trim()) break;
    re.lastIndex = at;
    const m = re.exec(s);
    if (!m) return null;
    out.push(m[1]);
    at = re.lastIndex;
  }
  return out;
}

/** The value of a sum, or null when it isn't one. */
export function calc(text) {
  const t = tokens(text);
  if (!t || t.length < 2 || !t.some(x => /[\dπ]/.test(x)) || !t.some(x => /[-+*/^%√]/.test(x))) return null;
  let i = 0;
  const atom = () => {
    const x = t[i++];
    let v;
    if (x === '-') return -expr(3);
    if (x === '+') return expr(3);
    if (x === '√') return Math.sqrt(expr(5));
    if (x === '(') {
      v = expr(1);
      if (t[i++] !== ')') throw new Error('open');
    } else if (x === 'π') v = Math.PI;
    else if (x !== undefined && /[\d]/.test(x)) v = Number(x);
    else throw new Error('atom');
    while (t[i] === '%') {
      v /= 100;
      i += 1;
    }
    return v;
  };
  const expr = min => {
    let a = atom();
    while (OPS[t[i]] >= min) {
      const op = t[i++];
      const b = expr(op === '^' ? OPS[op] : OPS[op] + 1);
      a = op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : op === '/' ? a / b : a ** b;
    }
    return a;
  };
  try {
    const v = expr(1);
    return i === t.length && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

export function numText(v) {
  const n = Number(v.toPrecision(10));
  if (n !== 0 && (Math.abs(n) >= 1e15 || Math.abs(n) < 1e-6)) return n.toExponential(4).replace(/\.?0+e/, 'e');
  return n.toLocaleString('en-US', { maximumFractionDigits: Math.abs(n) >= 1 ? 6 : 8 });
}

// Each unit: [what it measures, its size in that measure's base, how it's written, …its names].
const UNITS = [
  ['length', 0.001, 'mm', 'mm', 'millimetre', 'millimeter'],
  ['length', 0.01, 'cm', 'cm', 'centimetre', 'centimeter'],
  ['length', 1, 'm', 'm', 'metre', 'meter'],
  ['length', 1000, 'km', 'km', 'kilometre', 'kilometer'],
  ['length', 0.0254, 'in', 'inch', 'inches', 'in', '"'],
  ['length', 0.3048, 'ft', 'ft', 'foot', 'feet', "'"],
  ['length', 0.9144, 'yd', 'yd', 'yard'],
  ['length', 1609.344, 'mi', 'mi', 'mile'],
  ['weight', 0.001, 'g', 'g', 'gram'],
  ['weight', 1, 'kg', 'kg', 'kilo', 'kilogram'],
  ['weight', 1000, 't', 't', 'tonne'],
  ['weight', 0.45359237, 'lb', 'lb', 'pound'],
  ['weight', 0.028349523125, 'oz', 'oz', 'ounce'],
  ['volume', 0.001, 'ml', 'ml', 'millilitre', 'milliliter'],
  ['volume', 1, 'L', 'l', 'litre', 'liter'],
  ['volume', 3.785411784, 'gal', 'gal', 'gallon'],
  ['volume', 0.2365882365, 'cups', 'cup'],
  ['speed', 1 / 3.6, 'km/h', 'km/h', 'kmh', 'kph'],
  ['speed', 0.44704, 'mph', 'mph'],
  ['speed', 1, 'm/s', 'm/s'],
  ['time', 1, 's', 's', 'sec', 'second'],
  ['time', 60, 'min', 'min', 'minute'],
  ['time', 3600, 'h', 'h', 'hr', 'hour'],
  ['time', 86400, 'days', 'day'],
  ['time', 604800, 'weeks', 'week'],
  ['data', 1, 'KB', 'kb', 'kilobyte'],
  ['data', 1000, 'MB', 'mb', 'megabyte'],
  ['data', 1e6, 'GB', 'gb', 'gigabyte'],
  ['data', 1e9, 'TB', 'tb', 'terabyte'],
  ['heat', 'c', '°C', 'c', 'celsius', '°c', 'centigrade'],
  ['heat', 'f', '°F', 'f', 'fahrenheit', '°f'],
  ['heat', 'k', 'K', 'k', 'kelvin'],
].map(([of, size, sign, ...names]) => ({ of, size, sign, names }));

const unitOf = name => {
  const n = name.trim().toLowerCase().replace(/^degrees?\s+/, '').replace(/^°\s+/, '°');
  return UNITS.find(u => u.names.includes(n) || (n.length > 3 && u.names.includes(n.replace(/s$/, ''))) || (/^(kms|lbs|hrs|mins|secs|cups|days|cms)$/.test(n) && u.names.includes(n.slice(0, -1))));
};
const toC = { c: v => v, f: v => ((v - 32) * 5) / 9, k: v => v - 273.15 };
const fromC = { c: v => v, f: v => (v * 9) / 5 + 32, k: v => v + 273.15 };

/** "5 miles in km" → { from: '5 mi', to: '8.04672 km' }, or null. */
export function convert(text) {
  const m = /^\s*(-?[\d.,]+)\s*([a-z°"'/\s]+?)\s+(?:in|to|as|into)\s+([a-z°"'/\s]+?)\s*\??\s*$/i.exec(text);
  if (!m) return null;
  const v = Number(m[1].replace(/,/g, ''));
  const a = unitOf(m[2]);
  const b = unitOf(m[3]);
  if (!Number.isFinite(v) || !a || !b || a.of !== b.of) return null;
  const out = a.of === 'heat' ? fromC[b.size](toC[a.size](v)) : (v * a.size) / b.size;
  return { from: `${numText(v)} ${a.sign}`, to: `${numText(Number(out.toPrecision(7)))} ${b.sign}` };
}

/** A sum or a conversion: { of, value }, or null. */
export function workOut(text) {
  if (!/\d|π|\bpi\b/i.test(text)) return null;
  const c = convert(text);
  if (c) return { of: c.from, value: c.to };
  const v = calc(text);
  return v === null ? null : { of: text.trim().replace(/\s*=\s*$/, ''), value: numText(v) };
}
