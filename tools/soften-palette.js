// ── PALETTE SOFTENER ─────────────────────────────────────────────────────────
// Pulls the glare out of the palettes without changing what colour anything is.
//
// WHY OKLCH AND NOT HSL
//
// HSL saturation is a poor guide to how loud a colour looks. #F7F4FF reports
// s=100% but is a barely-tinted white, while #00EEFF also reports s=100% and is
// genuinely painful. Capping on HSL would flatten the first and leave the second
// alone — exactly backwards.
//
// OKLCh separates lightness (L), colourfulness (C) and hue (h) the way the eye
// does. Clamping C alone lowers intensity while leaving lightness and hue where
// they were, so contrast ratios hold and every palette keeps its identity: the
// forest stays green, the cyber palette stays purple, it just stops shouting.
//
// Usage:  node tools/soften-palette.js          (report only)
//         node tools/soften-palette.js --write  (rewrite the CSS in place)

const fs = require('fs');

// ── COLOUR SPACE ─────────────────────────────────────────────────────────────

const srgbToLinear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const linearToSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

function hexToRgb(hex) {
  const c = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(c.substr(i, 2), 16) / 255);
}

function rgbToHex(rgb) {
  return '#' + rgb.map((v) => {
    const n = Math.round(Math.min(1, Math.max(0, v)) * 255);
    return n.toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

function rgbToOklab([r, g, b]) {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

function oklabToRgb([L, a, b]) {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
  return [
    linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}

const toLch = (hex) => {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  return { L, C: Math.hypot(a, b), h: Math.atan2(b, a) };
};

// Clamp back into sRGB by reducing chroma until the colour is representable,
// rather than letting the channels clip — clipping shifts the hue.
function fromLch({ L, C, h }) {
  let c = C;
  for (let i = 0; i < 64; i++) {
    const rgb = oklabToRgb([L, Math.cos(h) * c, Math.sin(h) * c]);
    if (rgb.every((v) => v >= -0.0005 && v <= 1.0005)) return rgbToHex(rgb);
    c *= 0.96;
  }
  return rgbToHex(oklabToRgb([L, 0, 0]));
}

// ── CONTRAST ─────────────────────────────────────────────────────────────────

function relLum(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ── THE RULE ─────────────────────────────────────────────────────────────────
// One ceiling per role, because the same chroma reads very differently over a
// large area than it does on a 6px dot.
//
//   Large fills (banner, the accent behind buttons) get the tightest cap: they
//   occupy the most screen and are what makes a UI feel loud.
//   Text and state colours sit a little higher — they have to stay
//   distinguishable from each other at a glance.
//   Small marks (chart dots, tier chips) keep the most, since they are tiny and
//   carry meaning purely through hue.

const CAPS = [
  [/^--banner-(from|mid|to)$/, 0.075],
  [/^--accent(-hover)?$/, 0.095],
  [/^--(info|warn|danger)$/, 0.105],
  [/^--chart-[1-6]$/, 0.115],
  [/^--tier-/, 0.115],
];

// Surfaces, ink and rules are left alone: they are already near-neutral, and
// nudging them is how a palette loses its warmth.
const SKIP = /^--(ground|surface|surface-sunken|surface-hover|ink|ink-2|muted|faint|rule|rule-strong|.*-soft|.*-ink|grain-opacity|banner-line)$/;

function capFor(name) {
  if (SKIP.test(name)) return null;
  for (const [re, cap] of CAPS) if (re.test(name)) return cap;
  return null;
}

// ── RUN ──────────────────────────────────────────────────────────────────────

const WRITE = process.argv.includes('--write');
const FILES = ['public/tokens.css', 'public/palettes.css'];

let touched = 0, scanned = 0;
const changes = [];

for (const file of FILES) {
  let css = fs.readFileSync(file, 'utf8');

  css = css.replace(/(--[a-z0-9-]+)(\s*:\s*)(#[0-9a-fA-F]{6})\b/g, (all, name, sep, hex) => {
    scanned++;
    const cap = capFor(name);
    if (cap === null) return all;

    const lch = toLch(hex);
    if (lch.C <= cap) return all;

    const next = fromLch({ ...lch, C: cap });
    if (next.toUpperCase() === hex.toUpperCase()) return all;

    touched++;
    changes.push({ file, name, from: hex.toUpperCase(), to: next,
                   c0: +lch.C.toFixed(3), c1: +cap.toFixed(3) });
    return name + sep + next;
  });

  if (WRITE) fs.writeFileSync(file, css);
}

console.log(`${scanned} colour tokens scanned, ${touched} softened` + (WRITE ? ' and written' : ' (dry run)'));
console.log();
const byFile = {};
changes.forEach((c) => (byFile[c.file] = byFile[c.file] || []).push(c));
for (const [file, list] of Object.entries(byFile)) {
  console.log(file + '  (' + list.length + ')');
  list.slice(0, 14).forEach((c) =>
    console.log(`   ${c.from} -> ${c.to}   chroma ${c.c0} -> ${c.c1}   ${c.name}`));
  if (list.length > 14) console.log(`   … and ${list.length - 14} more`);
  console.log();
}

module.exports = { contrast, toLch };
