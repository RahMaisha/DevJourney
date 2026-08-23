// ── CONTRAST CHECK ───────────────────────────────────────────────────────────
// Softening a palette must not quietly make it unreadable. This resolves every
// palette in both themes and measures the pairs that actually appear on screen.
//
// Thresholds follow WCAG 2.1 AA: 4.5:1 for text, 3:1 for a graphical element
// that carries meaning on its own (a chart series, a state dot).
//
// Usage:  node tools/check-contrast.js [--quiet]

const fs = require('fs');

const srgbToLinear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const hexToRgb = (h) => { const c = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16) / 255); };
const relLum = (h) => { const [r, g, b] = hexToRgb(h).map(srgbToLinear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [relLum(a), relLum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ── RESOLVE ──────────────────────────────────────────────────────────────────
// Read the declarations for one palette in one theme, layering the defaults from
// tokens.css underneath so a palette that only overrides some tokens still
// resolves completely — which is how the CSS actually cascades.

function declarations(block) {
  const out = {};
  const re = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})/g;
  let m;
  while ((m = re.exec(block))) out[m[1]] = m[2];
  return out;
}

function themeBlocks(css) {
  const iMedia = css.indexOf('@media (prefers-color-scheme: dark)');
  const iExp = css.indexOf(':root[data-theme="dark"]');
  return {
    light: css.slice(0, iMedia === -1 ? css.length : iMedia),
    dark: iExp === -1 ? '' : css.slice(iExp),
  };
}

const tokensCss = fs.readFileSync('public/tokens.css', 'utf8');
const palCss = fs.readFileSync('public/palettes.css', 'utf8');

const base = themeBlocks(tokensCss);
const BASE = { light: declarations(base.light), dark: declarations(base.dark) };

const palettes = { forest: { light: {}, dark: {} } };
palCss.split(/(?=:root\[data-palette=)/).forEach((b) => {
  const m = /data-palette="([a-z]+)"/.exec(b);
  if (!m) return;
  const name = m[1];

  // Read the mode off the SELECTOR, not the chunk. Splitting on the palette
  // selector leaves the enclosing `@media (prefers-color-scheme: dark)` line in
  // the previous chunk, so testing the chunk for it reports every dark block as
  // light — and then measures dark text against dark surfaces.
  const selector = b.slice(0, b.indexOf('{'));
  const mode = /\[data-theme="dark"\]|:not\(\[data-theme="light"\]\)/.test(selector) ? 'dark' : 'light';

  palettes[name] = palettes[name] || { light: {}, dark: {} };
  Object.assign(palettes[name][mode], declarations(b));
});

// ── PAIRS THAT MATTER ────────────────────────────────────────────────────────

const TEXT = 4.5, GRAPHIC = 3.0;
const PAIRS = [
  ['--accent', '--surface', TEXT, 'accent text on a card'],
  ['--accent', '--ground', TEXT, 'accent text on the page'],
  ['--accent-ink', '--accent', TEXT, 'label on an accent button'],
  ['--info', '--surface', TEXT, 'info text'],
  ['--warn', '--surface', TEXT, 'warning text'],
  ['--danger', '--surface', TEXT, 'danger text'],
  ['--banner-ink', '--banner-from', TEXT, 'banner text'],
  ['--muted', '--surface', TEXT, 'secondary text'],
  ['--faint', '--surface', TEXT, 'placeholder text'],
  ['--ink', '--surface', TEXT, 'body text'],
  ...[1, 2, 3, 4, 5, 6].map((n) => [`--chart-${n}`, '--surface', GRAPHIC, `chart series ${n}`]),
];

const quiet = process.argv.includes('--quiet');
let fails = 0, checked = 0;
const worst = [];

for (const [pal, modes] of Object.entries(palettes)) {
  for (const mode of ['light', 'dark']) {
    const vars = Object.assign({}, BASE[mode], modes[mode]);
    for (const [fg, bg, min, label] of PAIRS) {
      const a = vars[fg], b = vars[bg];
      if (!a || !b) continue;
      checked++;
      const ratio = contrast(a, b);
      worst.push({ pal, mode, label, ratio, min, fg: a, bg: b });
      if (ratio < min) {
        fails++;
        console.log(`FAIL  ${pal}/${mode}  ${label}: ${ratio.toFixed(2)}:1 (needs ${min}) ${a} on ${b}`);
      }
    }
  }
}

worst.sort((x, y) => x.ratio / x.min - y.ratio / y.min);
if (!quiet) {
  console.log('\nTightest 10 pairs (ratio / requirement):');
  worst.slice(0, 10).forEach((w) =>
    console.log(`   ${(w.ratio / w.min).toFixed(2)}x  ${w.ratio.toFixed(2)}:1  ${w.pal}/${w.mode}  ${w.label}`));
}

console.log(`\n${checked} pairs checked across ${Object.keys(palettes).length} palettes x 2 themes — ${fails} below threshold`);
process.exit(fails ? 1 : 0);
