(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI, TAU = 2 * PI;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

/* ================================================================ glyphs
   Five rows. Rows 0, 2, 4 are bars, rows 1 and 3 are counters. A column filled in three or more rows is a stem.
   .  empty   #  square   o  dot   1–4 curve, round at TL TR BR BL   5–8 triangle, cut at TL TR BR BL */
const G = {
  A: ['1#2','#.#','###','#.#','#.#'], B: ['##2','#.#','###','#.#','##3'], C: ['1#2','#..','#..','#..','4#3'],
  D: ['##2','#.#','#.#','#.#','##3'], E: ['###','#..','##.','#..','###'], F: ['###','#..','##.','#..','#..'],
  G: ['1#2','#..','#.#','#.#','4##'], H: ['#.#','#.#','###','#.#','#.#'], I: ['#','#','#','#','#'],
  J: ['..#','..#','..#','#.#','4#3'], K: ['#..','#..','#..','#..','#..'], L: ['#..','#..','#..','#..','###'],
  M: ['#...#','#...#','#...#','#...#','#...#'], N: ['#.#','#.#','#.#','#.#','#.#'], O: ['1#2','#.#','#.#','#.#','4#3'],
  P: ['##2','#.#','##3','#..','#..'], Q: ['1#2','#.#','#.#','#.#','4#3'], R: ['##2','#.#','##3','#..','#..'],
  S: ['1##','#..','4#2','..#','##3'], T: ['###','.#.','.#.','.#.','.#.'], U: ['#.#','#.#','#.#','#.#','4#3'],
  V: ['...','...','...','...','...'], W: ['#...#','#...#','#...#','#...#','#...#'], X: ['...','...','...','...','...'],
  Y: ['...','...','...','.#.','.#.'], Z: ['###','...','...','...','###'],
  0: ['1#2','#.#','#.#','#.#','4#3'], 1: ['1#','.#','.#','.#','.#'], 2: ['1#2','..#','1#3','#..','###'],
  3: ['##2','..#','.##','..#','##3'], 4: ['#.#','#.#','4##','..#','..#'], 5: ['###','#..','##2','..#','##3'],
  6: ['1#2','#..','##2','#.#','4#3'], 7: ['###','...','...','...','...'], 8: ['1#2','#.#','###','#.#','4#3'],
  9: ['1#2','#.#','4##','..#','##3'],
  '.': ['.','.','.','.','#'], ',': ['.','.','.','#','7'], '!': ['#','#','#','.','#'], '?': ['1#2','..#','.#3','...','.#.'],
  '-': ['..','..','##','..','..'], '+': ['...','.#.','###','.#.','...'], ':': ['.','#','.','#','.'], "'": ['#','7','.','.','.'],
  '=': ['...','###','...','###','...'], '/': ['...','...','...','...','...'],
};
/* Grid versions of the diagonal letters, for when letters are built from circles, diamonds and the other single shapes.
   A shape can't sit halfway between two cells without hitting its neighbours, so these step their diagonals
   cell by cell, like a dot-matrix font. B, D, R, S and 5 also get notched corners here, because once curves
   turn into plain shapes they'd look the same as 8, O, A and 5. Outer columns are stems; the inside ones are counters. */
const GP = {
  K: ['#..#','#.#.','##..','#.#.','#..#'],
  M: ['#...#','##.##','#.#.#','#...#','#...#'],
  N: ['#..#','##.#','#.##','#..#','#..#'],
  Q: ['1#2.','#.#.','#.#.','#.#.','4###'],
  R: ['##.','#.#','##.','#.#','#.#'],
  B: ['##.','#.#','##.','#.#','##.'],
  D: ['##.','#.#','#.#','#.#','##.'],
  S: ['.##','#..','.#.','..#','##.'],
  5: ['###','#..','##.','..#','##.'],
  V: ['#...#','#...#','.#.#.','.#.#.','..#..'],
  W: ['#...#','#...#','#.#.#','##.##','#...#'],
  X: ['#...#','.#.#.','..#..','.#.#.','#...#'],
  Y: ['#...#','.#.#.','..#..','..#..','..#..'],
  Z: ['#####','...#.','..#..','.#...','#####'],
  7: ['####','...#','..#.','.#..','.#..'],
  0: ['1##2','#..#','#.##','##.#','4##3'],
  '/': ['...#','..#.','.##.','.#..','#...'],
};
const ROLESP = {};
for (const k in GP) { const w = GP[k][0].length; ROLESP[k] = [...GP[k][0]].map((_, x) => x === 0 || x === w - 1); }
// The letter as it's built right now: grid cells, which columns are stems, and any diagonal strokes.
const useGrid = () => st.shape !== 'Modular';
const glyphG = ch => useGrid() && GP[ch] ? GP[ch] : G[ch];
const rolesOf = ch => useGrid() && GP[ch] ? ROLESP[ch] : ROLES[ch];
const strokesOf = ch => useGrid() && GP[ch] ? null : STROKES[ch];
/* Diagonal strokes, drawn as real strokes with the stem weight instead of stretched triangles.
   [x0, y0, x1, y1] in grid units: x counts columns, y counts rows, 0.5 is the middle of a cell.
   An x of 0 or the full column count sits the stroke flush against that side of the letter. */
const STROKES = {
  K: [[1, 2.5, 3, 0], [1, 2.5, 3, 5]],
  M: [[0, 0, 2.5, 3.4], [5, 0, 2.5, 3.4]],
  N: [[0, 0, 3, 5]],
  Q: [[1.5, 3.3, 3, 5]],
  R: [[1.3, 2.6, 3, 5]],
  V: [[0, 0, 1.5, 5], [3, 0, 1.5, 5]],
  W: [[0, 5, 2.5, 1.6], [5, 5, 2.5, 1.6]],
  X: [[0, 0, 3, 5], [3, 0, 0, 5]],
  Y: [[0, 0, 1.5, 3.25], [3, 0, 1.5, 3.25]],
  Z: [[3, .6, 0, 4.4]],
  7: [[3, .6, 1.1, 5]],
  '/': [[3, 0, 0, 5]],
  0: [[2.5, 1, .5, 4]],
};
const ROLES = {};
// A column is a stem when a vertical stroke runs through it: it has a square in one of the two counter rows (rows 1 and 3).
// Columns that only hold bars, arms or curve ends are counters. One-column glyphs are always a stem.
for (const k in G) { const g = G[k], w = g[0].length; ROLES[k] = [...g[0]].map((_, x) => w === 1 || g[1][x] === '#' || g[3][x] === '#' || g.some(r => r[x] >= '1' && r[x] <= '4')); }
const norm = s => s.replace(/[’‘`]/g, "'").toUpperCase();
const ALPHABET = 'ABCDEFG HIJKLMN OPQRSTU VWXYZ!? 0123456789';

/* ================================================================ module shapes (unit cell, clockwise) */
const RECT = [[0, 0], [1, 0], [1, 1], [0, 1]], TRI = [[0, 1], [1, 0], [1, 1]];
const ELL = Array.from({ length: 48 }, (_, i) => { const a = -PI / 2 + TAU * i / 48; return [.5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a)]; });
const PLUS = (() => { const a = 1 / 3, b = 2 / 3; return [[a, 0], [b, 0], [b, a], [1, a], [1, b], [b, b], [b, 1], [a, 1], [a, b], [0, b], [0, a], [a, a]]; })();
const STAR = Array.from({ length: 16 }, (_, i) => { const a = -PI / 2 + PI * i / 8, r = i % 2 ? .2 : .5; return [.5 + r * Math.cos(a), .5 + r * Math.sin(a)]; });
const HEX = Array.from({ length: 6 }, (_, i) => { const a = -PI / 2 + TAU * i / 6; return [.5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a)]; });
const ROUNDSQ = (() => { const p = [], r = .3, c = [[1 - r, r, -PI / 2], [1 - r, 1 - r, 0], [r, 1 - r, PI / 2], [r, r, PI]]; for (const [cx, cy, a0] of c) for (let i = 0; i <= 8; i++) { const a = a0 + PI / 2 * i / 8; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; })();
const LEAF = (() => { const p = []; for (let i = 0; i <= 16; i++) { const a = PI + PI / 2 * i / 16; p.push([1 + Math.cos(a), 1 + Math.sin(a)]); } for (let i = 0; i <= 16; i++) { const a = PI / 2 * i / 16; p.push([Math.cos(a), Math.sin(a)]); } return p; })();
const MODULES = [
  { id: 'Modular', label: 'Squares and curves', icon: '<path d="M0 7A7 7 0 0 1 7 0V7Z"/><rect x="8" width="7" height="7"/><path d="M0 15 7 8V15Z"/><circle cx="11.5" cy="11.5" r="3.5"/>' },
  { id: 'Square', label: 'Squares', icon: '<rect x="1" y="1" width="13" height="13"/>', pts: RECT },
  { id: 'Rounded', label: 'Rounded squares', icon: '<rect x="1" y="1" width="13" height="13" rx="4"/>', pts: ROUNDSQ },
  { id: 'Circle', label: 'Circles', icon: '<circle cx="7.5" cy="7.5" r="6.5"/>', pts: ELL },
  { id: 'Diamond', label: 'Diamonds', icon: '<path d="M7.5 0 15 7.5 7.5 15 0 7.5Z"/>', pts: [[.5, 0], [1, .5], [.5, 1], [0, .5]] },
  { id: 'Triangle', label: 'Triangles', icon: '<path d="M7.5 1 14.5 14H.5Z"/>', pts: [[.5, 0], [1, 1], [0, 1]] },
  { id: 'Hexagon', label: 'Hexagons', icon: '<path d="M7.5 0 14 3.75V11.25L7.5 15 1 11.25V3.75Z"/>', pts: HEX },
  { id: 'Plus', label: 'Crosses', icon: '<path d="M5 0h5v5h5v5h-5v5H5v-5H0V5h5Z"/>', pts: PLUS },
  { id: 'Star', label: 'Stars', icon: '<path d="M7.5 0 9.4 5.6 15 7.5 9.4 9.4 7.5 15 5.6 9.4 0 7.5 5.6 5.6Z"/>', pts: STAR },
  { id: 'Leaf', label: 'Leaves', icon: '<path d="M1 14A13 13 0 0 1 14 1 13 13 0 0 1 1 14Z"/>', pts: LEAF },
];
// More shapes. Each is fitted to the unit cell and kept clockwise so it joins its neighbours cleanly.
const unitBox = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return pts.map(([x, y]) => [(x - x0) / (x1 - x0 || 1), (y - y0) / (y1 - y0 || 1)]); };
const clockwise = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; } return a < 0 ? [...pts].reverse() : pts; };
const polar = (n, r) => clockwise(unitBox(Array.from({ length: n }, (_, i) => { const a = -PI / 2 + TAU * i / n, rr = r(a); return [rr * Math.cos(a), rr * Math.sin(a)]; })));
const param = (n, f) => clockwise(unitBox(Array.from({ length: n }, (_, i) => f(TAU * i / n))));
const EXTRA_SHAPES = [
  ['Octagon', 'Octagons', (() => { const t = .2929; return [[t, 0], [1 - t, 0], [1, t], [1, 1 - t], [1 - t, 1], [t, 1], [0, 1 - t], [0, t]]; })()],
  ['Squircle', 'Squircles', polar(64, a => 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 1 / 4))],
  ['Arch', 'Arches', clockwise((() => { const p = [[1, 1], [0, 1]]; for (let i = 0; i <= 24; i++) { const a = PI + PI * i / 24; p.push([.5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a)]); } return p; })())],
  ['Bar', 'Upright bars', [[.3, 0], [.7, 0], [.7, 1], [.3, 1]]],
  ['Dash', 'Flat dashes', [[0, .3], [1, .3], [1, .7], [0, .7]]],
  ['Slash', 'Slanted blocks', [[.4, 0], [1, 0], [.6, 1], [0, 1]]],
  ['Chevron', 'Chevrons', [[0, 0], [.5, .4], [1, 0], [1, .6], [.5, 1], [0, .6]]],
  ['Hourglass', 'Hourglasses', [[0, 0], [1, 0], [.58, .5], [1, 1], [0, 1], [.42, .5]]],
  ['Flower', 'Flowers', polar(72, a => .55 + .45 * Math.cos(4 * (a + PI / 2)))],
  ['Blob', 'Blobs', polar(64, a => 1 + .14 * Math.sin(3 * a + 1) + .09 * Math.cos(5 * a))],
  ['Heart', 'Hearts', param(72, t => [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))])],
  ['Drop', 'Drops', param(64, t => [Math.sin(t) * Math.sin(t / 2), -Math.cos(t)])],
];
const iconOf = pts => `<path d="M${pts.map(([x, y]) => (.5 + x * 14).toFixed(2) + ' ' + (.5 + y * 14).toFixed(2)).join('L')}Z"/>`;
for (const [id, label, pts] of EXTRA_SHAPES) MODULES.push({ id, label, pts, icon: iconOf(pts) });
const MOD = Object.fromEntries(MODULES.map(m => [m.id, m]));
const NONE = { id: 'None', label: 'None' };

/* ================================================================ controls definition */
const LETTER_SLIDERS = [
  { key: 'width',    label: 'Width',    min: .15, max: 3,  step: .01, def: 1, fmt: v => v.toFixed(2) + '×' },
  { key: 'height',   label: 'Height',   min: .2,  max: 3,  step: .01, def: 1, fmt: v => v.toFixed(2) + '×' },
  { key: 'weight',   label: 'Weight',   min: .15, max: 3,  step: .01, def: 1, fmt: v => v.toFixed(2) + '×' },
  { key: 'contrast', label: 'Contrast', min: -1,  max: 1,  step: .01, def: 0, fmt: v => Math.abs(v) < .005 ? 'Even' : v > 0 ? `Heavier stems ${Math.round(v * 100)}%` : `Heavier bars ${Math.round(-v * 100)}%` },
  { key: 'waist',    label: 'Crossbar', min: .1,  max: .9, step: .01, def: .5, fmt: v => Math.abs(v - .5) < .005 ? 'Middle' : v < .5 ? `High ${Math.round((.5 - v) * 200)}%` : `Low ${Math.round((v - .5) * 200)}%` },
  { key: 'slant',    label: 'Slant',    min: -.4, max: .4, step: .005, def: 0, fmt: v => Math.round(Math.atan(v) * 180 / PI) + '°' },
  { key: 'spacing',  label: 'Letter spacing', min: 0, max: 3, step: .01, def: 1, fmt: v => v.toFixed(2) },
];
const SHAPE_SLIDERS = [
  { key: 'corners', label: 'Corners', min: 0, max: 1, step: .005, def: 2 / 3, fmt: v => cornerName(v) },
  { key: 'gap',     label: 'Module gap', min: 0, max: .45, step: .005, def: 0, fmt: v => Math.round(v * 100) + '%' },
  { key: 'rotate',  label: 'Turn modules', min: -180, max: 180, step: 1, def: 0, fmt: v => v + '°' },
  { key: 'jitter',  label: 'Jitter', min: 0, max: 1, step: .01, def: 0, fmt: v => Math.round(v * 100) + '%' },
];
const STOPS = [[0, 'Pinched'], [1 / 3, 'Chamfer'], [2 / 3, 'Round'], [1, 'Square']];
function cornerName(v) { const n = STOPS.reduce((a, b) => Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a); return Math.abs(n[0] - v) < .03 ? n[1] : `${Math.round(v * 100)}%`; }
function expo(c) { if (c < 1 / 3) return lerp(.38, 1, c * 3); if (c < 2 / 3) return lerp(1, 2, (c - 1 / 3) * 3); return 2 * Math.pow(12, (c - 2 / 3) * 3); }
const PATTERNS = ['Checker', 'Rows', 'Columns', 'Curves', 'Stems', 'Random'];
const ANIMS = [
  ['Off', ''], ['Wave', 'A swell runs through the modules'], ['Spin', 'Each module turns a full circle in quarter steps'], ['Breathe', 'Letters swell heavy and thin out again'],
  ['Stretch', 'Letters widen and narrow'], ['Lean', 'Letters rock back and forth'], ['Build', 'Modules pop in, hold, and pop out'],
  ['Morph', 'Every module changes into another shape and back'], ['Drift', 'Modules float loose and settle'],
  ['Flip', 'Every module flips over like a card and back'], ['Hop', 'Letters jump one after another'], ['Swing', 'Modules swing like pendulums'],
  ['Explode', 'Modules burst outward from the center and fly back'], ['Fall', 'Modules drop in from above and fall away'], ['Glitch', 'Modules jump out of place in sudden bursts'],
  ['Type on', 'Letters type on one by one, then delete'], ['Twist', 'Rows of modules turn in a wave'], ['Squash', 'Letters squash down wide and stretch up tall'], ['Pulse', 'Modules beat like a heart'],
];
const ORDERS = ['Left to right', 'Center out', 'Diagonal', 'Random', 'By letter'];
const EASES = { Linear: [0, 0, 1, 1], 'Ease in': [.55, 0, 1, .45], 'Ease out': [0, .55, .45, 1], Smooth: [.65, 0, .35, 1], Snappy: [.87, 0, .13, 1], Bounce: [.34, 1.56, .64, 1] };
const FORMATS = [['Screen', 0, 0], ['4:5', 1080, 1350], ['1:1', 1080, 1080], ['16:9', 1920, 1080], ['9:16', 1080, 1920]];

const DEFAULT = {
  text: 'SHAPE TYPE', view: 'Text', format: 'Screen', grid: false, widths: 'Even',
  breaks: 'Auto', align: 'Center', valign: 'Middle', sizing: 'Same size', arrange: 'Straight', arrAmount: .5, pad: .06, size: 1,
  width: 1, height: 1, weight: 1, contrast: 0, waist: .5, slant: 0, spacing: 1, leading: .22,
  shape: 'Modular', corners: 2 / 3, gap: 0, rotate: 0, jitter: 0, seed: 1,
  shapeB: 'None', pattern: 'Checker', mix: .4, accentB: false,
  inner: 'None', innerSize: .45, innerMode: 'Cut out',
  fill: 'Solid', line: 6, shapes: '#FFFFFF', background: '#000000', accent: '#FF4876',
  anim: 'Off', dur: 3, amount: .5, stagger: .5, order: 'Left to right', curve: [.65, 0, .35, 1], morphTo: 'Circle',
};
let st = { ...DEFAULT };
try { const s = JSON.parse(store.get('typestudio-v5') || 'null'); if (s) st = { ...st, ...s }; } catch {}
const ed = { t: 0, playing: !REDUCE, exporting: false, tab: 'letters' };

/* ================================================================ easing */
function bezier([x1, y1, x2, y2]) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = t => ((ax * t + bx) * t + cx) * t, Y = t => ((ay * t + by) * t + cy) * t, dX = t => (3 * ax * t + 2 * bx) * t + cx;
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x; for (let i = 0; i < 8; i++) { const e = X(t) - x, d = dX(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
    if (t < 0 || t > 1 || Math.abs(X(t) - x) > 1e-4) { let lo = 0, hi = 1; t = x; for (let i = 0; i < 30; i++) { if (X(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } }
    return Y(t);
  };
}
const EASE_FN = {}; const ease = c => { if (!Array.isArray(c) || c.length !== 4) c = EASES.Smooth; const k = c.join(','); return EASE_FN[k] || (EASE_FN[k] = bezier(c)); };

/* ================================================================ geometry */
const SN = 18;
const cornerCache = {};
function cornerPts(c) {
  const k = c.toFixed(3); if (cornerCache[k]) return cornerCache[k];
  const n = expo(c), pts = [];
  for (let i = 0; i <= SN; i++) { const a = PI + PI / 2 * i / SN, x = Math.cos(a), y = Math.sin(a); pts.push([1 + Math.sign(x) * Math.pow(Math.abs(x), 2 / n), 1 + Math.sign(y) * Math.pow(Math.abs(y), 2 / n)]); }
  pts.push([1, 1]); return cornerCache[k] = pts;
}
// r: 0 TL, 1 TR, 2 BR, 3 BL. One mirror reverses the order so every shape stays clockwise.
const orCache = new WeakMap();
function orient(pts, r) { let e = orCache.get(pts); if (!e) { e = []; orCache.set(pts, e); } return e[r] || (e[r] = orient0(pts, r)); }
function orient0(pts, r) { const fx = r === 1 || r === 2, fy = r === 2 || r === 3; const o = pts.map(([x, y]) => [fx ? 1 - x : x, fy ? 1 - y : y]); if (fx !== fy) o.reverse(); return o; }
const DOT = ELL.map(([x, y]) => [.5 + (x - .5) * .55, .5 + (y - .5) * .55]);
function unitShape(id, code) {
  if (id !== 'Modular') return MOD[id].pts;
  return code === '#' ? RECT : code === 'o' ? DOT : code <= '4' ? orient(cornerPts(st.corners), code - 1) : orient(TRI, code - 5);
}
// Resample to 48 points by length, starting near the top-left, so any two shapes can morph point for point.
const RS = 48, rsCache = new Map();
function resample(pts) {
  if (rsCache.has(pts)) return rsCache.get(pts);
  if (rsCache.size > 400) rsCache.clear();
  const out = resampleOnce(pts); rsCache.set(pts, out); return out;
}
function resampleOnce(pts) {
  let s = 0, best = 1e9; pts.forEach(([x, y], i) => { const d = x + y; if (d < best - 1e-9) { best = d; s = i; } });
  const p = [...pts.slice(s), ...pts.slice(0, s)]; p.push(p[0]);
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const tot = L[L.length - 1], out = []; let j = 0;
  for (let i = 0; i < RS; i++) { const d = tot * i / RS; while (j < p.length - 2 && L[j + 1] < d) j++; const f = (d - L[j]) / ((L[j + 1] - L[j]) || 1); out.push([lerp(p[j][0], p[j + 1][0], f), lerp(p[j][1], p[j + 1][1], f)]); }
  return out;
}
function metrics(mw = 1, mwt = 1, mh = 1) {
  const w = st.weight * mwt, stem = w * Math.pow(2, st.contrast), bar = w * Math.pow(2, -st.contrast);
  return { stem, bar, width: st.width * mw, height: 2 * st.height * mh, track: st.spacing, cap: 3 * bar + 2 * st.height * mh };
}
// Column widths for a glyph. With even widths, a glyph's counter columns stretch or shrink so it matches the standard
// letter of the same column count (stem, counter, stem for three columns), so A, B and C come out the same width.
function colWidths(ch, m) {
  const roles = rolesOf(ch), n = roles.length, natural = roles.map(r => r ? m.stem : m.width);
  if (st.widths !== 'Even' || n < 2) return natural;
  const target = n % 2 ? Math.ceil(n / 2) * m.stem + Math.floor(n / 2) * m.width : 2 * m.stem + (n - 2) * m.width;
  const stems = roles.filter(Boolean).length, counters = n - stems, room = target - stems * m.stem;
  if (counters && room > counters * .05 * m.width) return roles.map(r => r ? m.stem : room / counters);
  const k = target / natural.reduce((a, b) => a + b, 0); return natural.map(v => v * k);
}
const gw = (ch, m) => colWidths(ch, m).reduce((a, b) => a + b, 0);

// Which shape and colour a filled cell gets once a second shape is mixed in.
function pick(ch, r, c, code) {
  if (st.shapeB === 'None') return { id: st.shape, b: false };
  const k = ch.charCodeAt(0) * 131 + r * 17 + c * 7;
  let useB;
  switch (st.pattern) {
    case 'Rows': useB = r % 2 === 1; break;
    case 'Columns': useB = c % 2 === 1; break;
    case 'Curves': useB = code !== '#'; break;
    case 'Stems': useB = rolesOf(ch)[c]; break;
    case 'Random': useB = hash(k + st.seed * 977) < st.mix; break;
    default: useB = (r + c) % 2 === 1;
  }
  return useB ? { id: st.shapeB, b: true } : { id: st.shape, b: false };
}

/* One glyph as polygons. ox, base: its left edge and baseline. fx: animation for each module (or null).
   Returns modules [{pts, col, hole}], where col 0 is the shape colour and 1 the accent. */
function glyphMods(ch, m, u, ox, base, slant, fx, li, cells) {
  const g = glyphG(ch), roles = rolesOf(ch), cols = colWidths(ch, m), rows = [m.bar, m.height * st.waist, m.bar, m.height * (1 - st.waist), m.bar];
  const out = [], occ = []; let y = base - (3 * m.bar + m.height) * u;   // occ: boxes already taken by shapes
  const rot0 = st.rotate * PI / 180;
  for (let r = 0; r < 5; r++) {
    const rh = rows[r] * u; let cx = ox;
    for (let c = 0; c < roles.length; c++) {
      const cw = cols[c] * u, code = g[r][c];
      if (cells) cells.push([cx, y, cw, rh, base, slant]);
      if (code !== '.') {
        const p = pick(ch, r, c, code), k = ch.charCodeAt(0) * 131 + r * 17 + c * 7 + st.seed * 7919;
        let unit = unitShape(p.id, code), inner = st.inner !== 'None' ? unitShape(st.inner, code) : null;
        const f = fx ? fx(cx + cw / 2, y + rh / 2, li, k) : null;
        if (f && f.morph > 0) {
          const A = resample(unit), B = resample(unitShape(st.morphTo, code)), t = f.morph;
          unit = A.map((a, i) => [lerp(a[0], B[i][0], t), lerp(a[1], B[i][1], t)]);
        }
        const g2 = st.gap * Math.min(cw, rh) / 2, sw = Math.max(.01, cw - 2 * g2), sh = Math.max(.01, rh - 2 * g2);
        occ.push([cx + g2, y + g2, sw, sh]);
        const ccx = cx + cw / 2, ccy = y + rh / 2;
        const j = st.jitter, jx = j ? (hash(k + 1) - .5) * cw * .35 * j : 0, jy = j ? (hash(k + 2) - .5) * rh * .35 * j : 0, jr = j ? (hash(k + 3) - .5) * PI / 3 * j : 0;
        const sc = f ? f.scale : 1, fsx = f && f.sx != null ? f.sx : 1, ang = rot0 + jr + (f ? f.rot : 0), cs = Math.cos(ang), sn = Math.sin(ang);
        const dx = jx + (f ? f.dx * cw + (f.ax || 0) : 0), dy = jy + (f ? f.dy * rh + (f.ay || 0) : 0);
        if (sc < .005) { cx += cw; continue; }
        const place = (pts, k2) => pts.map(([px, py]) => {
          let x = (px - .5) * sw * sc * k2 * fsx, yy = (py - .5) * sh * sc * k2;
          if (ang) { const t = x * cs - yy * sn; yy = x * sn + yy * cs; x = t; }
          x += ccx + dx; yy += ccy + dy;
          return [x + (base - yy) * slant, yy];
        });
        const mod = { pts: place(unit, 1), col: p.b && st.accentB ? 1 : 0, hole: null, top: null };
        if (inner) { const ip = place(inner, st.innerSize); if (st.innerMode === 'Cut out') mod.hole = ip.reverse(); else mod.top = ip; }
        out.push(mod);
      }
      cx += cw;
    }
    y += rh;
  }
  if (strokesOf(ch)) out.push(...strokeMods(ch, m, u, ox, base, slant, fx, li, cols, rows, occ));
  return out;
}
// Clip a polygon to a rectangle (Sutherland–Hodgman), so strokes end flush with the letter's edges.
function clipRect(poly, x0, y0, x1, y1) {
  const edges = [[p => p[0] >= x0, (a, b) => { const t = (x0 - a[0]) / (b[0] - a[0]); return [x0, a[1] + t * (b[1] - a[1])]; }],
    [p => p[0] <= x1, (a, b) => { const t = (x1 - a[0]) / (b[0] - a[0]); return [x1, a[1] + t * (b[1] - a[1])]; }],
    [p => p[1] >= y0, (a, b) => { const t = (y0 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), y0]; }],
    [p => p[1] <= y1, (a, b) => { const t = (y1 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), y1]; }]];
  for (const [inside, cut] of edges) {
    const res = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
      if (ia) res.push(a); if (ia !== ib) res.push(cut(a, b));
    }
    poly = res; if (!poly.length) break;
  }
  return poly;
}
// Diagonals: a stroke with the stem's weight in Squares and curves, or a run of the chosen shape in the other modes.
function strokeMods(ch, m, u, ox, base, slant, fx, li, cols, rows, occ = []) {
  const nc = cols.length, capPx = (3 * m.bar + m.height) * u, top = base - capPx, out = [];
  const ce = [0], re = [0]; cols.forEach(w => ce.push(ce[ce.length - 1] + w * u)); rows.forEach(h => re.push(re[re.length - 1] + h * u));
  const gW = ce[nc], at = (e, v) => { const n = e.length - 1; v = clamp(v, 0, n); const i = Math.min(n - 1, Math.floor(v)); return e[i] + (e[i + 1] - e[i]) * (v - i); };
  const stemPx = m.stem * u, w = stemPx * .92 * (1 - st.gap * .6), modular = st.shape === 'Modular';
  STROKES[ch].forEach(([gx0, gy0, gx1, gy1], si) => {
    const y0 = at(re, gy0), y1 = at(re, gy1), dyAbs = Math.max(1e-3, Math.abs(y1 - y0));
    let x0 = at(ce, gx0), x1 = at(ce, gx1), h = 0;
    for (let it = 0; it < 3; it++) {   // half the stroke's width measured across, which depends on its angle
      h = w / 2 * Math.hypot(x1 - x0, y1 - y0) / dyAbs;
      if (gx0 <= 0) x0 = h; else if (gx0 >= nc) x0 = gW - h;
      if (gx1 <= 0) x1 = h; else if (gx1 >= nc) x1 = gW - h;
    }
    const k = ch.charCodeAt(0) * 131 + 900 + si * 37 + st.seed * 7919;
    // Same treatment as a grid module: Turn modules, Jitter, then the animation, all about the piece's own centre.
    const finish = (pts, cx0, cy0, cw0, ch0, f, kk) => {
      const j = st.jitter, jx = j ? (hash(kk + 1) - .5) * cw0 * .35 * j : 0, jy = j ? (hash(kk + 2) - .5) * ch0 * .35 * j : 0, jr = j ? (hash(kk + 3) - .5) * PI / 3 * j : 0;
      const sc = f ? f.scale : 1, fsx = f && f.sx != null ? f.sx : 1, ang = st.rotate * PI / 180 + jr + (f ? f.rot : 0), cs = Math.cos(ang), sn = Math.sin(ang);
      const dx = jx + (f ? f.dx * cw0 + (f.ax || 0) : 0), dy = jy + (f ? f.dy * ch0 + (f.ay || 0) : 0);
      return pts.map(([x, y]) => { let a = (x - cx0) * sc * fsx, b = (y - cy0) * sc; if (ang) { const q = a * cs - b * sn; b = a * sn + b * cs; a = q; } a += cx0 + dx; b += cy0 + dy; return [a + (base - b) * slant, b]; });
    };
    if (modular) {
      // Cut the stroke into module-sized pieces. Still, they join without a seam; in motion each one turns,
      // scales and moves on its own, the same as the squares and curves around it.
      let quad = clockwise([[x0 - h, y0], [x0 + h, y0], [x1 + h, y1], [x1 - h, y1]]);
      quad = clipRect(quad, 0, 0, gW, capPx); if (quad.length < 3) return;
      const ya = Math.max(0, Math.min(y0, y1)), yb = Math.min(capPx, Math.max(y0, y1));
      const n = Math.max(1, Math.round((yb - ya) / ((m.stem + m.bar) / 2 * u)));
      for (let i = 0; i < n; i++) {
        const piece = clipRect(quad, -1e9, ya + (yb - ya) * i / n, 1e9, ya + (yb - ya) * (i + 1) / n); if (piece.length < 3) continue;
        const abs = piece.map(([x, y]) => [ox + x, top + y]);
        let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; for (const [x, y] of abs) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
        const cx0 = (bx0 + bx1) / 2, cy0 = (by0 + by1) / 2, bw = bx1 - bx0, bh = by1 - by0, kk = k + i * 13;
        const f = fx ? fx(cx0, cy0, li, kk) : null; if (f && f.scale < .005) continue;
        let pts = abs;
        if (f && f.morph > 0) {   // Morph: the piece turns into the target shape sized to the piece
          const A = resampleOnce(abs), B = resampleOnce(unitShape(st.morphTo, '#').map(([px, py]) => [bx0 + px * bw, by0 + py * bh]));
          pts = A.map((a, q) => [lerp(a[0], B[q][0], f.morph), lerp(a[1], B[q][1], f.morph)]);
        }
        out.push({ pts: finish(pts, cx0, cy0, bw, bh, f, kk), col: 0, hole: null, top: null });
      }
      return;
    }
    // A run of shapes along the diagonal. Each sits in a module-sized box; boxes are spaced so they never overlap
    // each other, and a box that would land on a shape already placed (a stem, a bar, another diagonal) is left out.
    const bw = stemPx, bh = capPx / 5, L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = Math.abs(x1 - x0) / L, uy = Math.abs(y1 - y0) / L;
    const step = Math.min(ux > 1e-6 ? bw / ux : 1e9, uy > 1e-6 ? bh / uy : 1e9) * 1.02, n = Math.max(1, Math.floor(L / step) + 1);
    const overlaps = (a, b) => { const ix = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), iy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return ix > 0 && iy > 0 && ix * iy > .18 * Math.min(a[2] * a[3], b[2] * b[3]); };
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : .5, cx = clamp(lerp(x0, x1, t), bw / 2, gW - bw / 2), cy = clamp(lerp(y0, y1, t), bh / 2, capPx - bh / 2);
      { const gg = st.gap * Math.min(bw, bh) / 2, box = [ox + cx - bw / 2 + gg, top + cy - bh / 2 + gg, bw - 2 * gg, bh - 2 * gg];
        if (occ.some(o => overlaps(o, box))) continue;
        occ.push(box); }
      const useB = st.shapeB !== 'None' && (st.pattern === 'Curves' || (st.pattern === 'Random' ? hash(k + i * 13) < st.mix : st.pattern !== 'Stems' && i % 2 === 1));
      const id = useB ? st.shapeB : st.shape, g2 = st.gap * Math.min(bw, bh) / 2, sw = Math.max(.01, bw - 2 * g2), sh = Math.max(.01, bh - 2 * g2);
      const acx = ox + cx, acy = top + cy, f = fx ? fx(acx, acy, li, k + i) : null; if (f && f.scale < .005) continue;
      const place = (pts, k2) => finish(pts.map(([px, py]) => [acx + (px - .5) * sw * k2, acy + (py - .5) * sh * k2]), acx, acy, bw, bh, f, k + i * 13);
      const mod = { pts: place(MOD[id].pts || RECT, 1), col: useB && st.accentB ? 1 : 0, hole: null, top: null };
      if (st.inner !== 'None') { const inner = MOD[st.inner].pts || RECT, ip = place(inner, st.innerSize); if (st.innerMode === 'Cut out') mod.hole = ip.reverse(); else mod.top = ip; }
      out.push(mod);
    }
  });
  return out;
}

/* ================================================================ layout */
function linesOf() {
  const text = st.view === 'Alphabet' ? ALPHABET : norm(st.text);
  const words = []; let cur = [];
  for (const ch of text.replace(/\n/g, ' ')) { if (ch === ' ') { if (cur.length) words.push(cur); cur = []; } else if (G[ch]) cur.push(ch); }
  if (cur.length) words.push(cur);
  return words;
}
// Peak sizes during the loop, so animated letters never leave the frame.
function peak() {
  const a = st.amount;
  if (st.anim === 'Breathe') return { mw: 1, mwt: Math.pow(2, a * 1.3) };
  if (st.anim === 'Stretch') return { mw: Math.pow(2, a * 1.5), mwt: 1 };
  if (st.anim === 'Squash') return { mw: Math.pow(2, a * 1.1), mwt: 1, mh: Math.pow(2, a * 1.1) };
  return { mw: 1, mwt: 1 };
}
function lineWidth(items, m, mFor) {
  let w = 0, prev = false;
  for (const it of items) { if (it === null) { w += m.stem + m.width; prev = false; continue; } const mm = mFor ? mFor(it) : m; if (prev) w += m.track; w += gw(it.ch || it, mm); prev = true; }
  return w;
}
const wordsIn = str => { const ws = []; let cur = []; for (const ch of str) { if (ch === ' ') { if (cur.length) ws.push(cur); cur = []; } else if (G[ch]) cur.push(ch); } if (cur.length) ws.push(cur); return ws; };
const joinWords = ws => ws.flatMap((w, j) => j ? [null, ...w] : w);
/* Layout. Works in design units (one unit = one default module), then picks a pixel size per unit for each line.
   Returns the lines, each line's unit size and top edge, and what the arrangement needs. */
function plan(W, H) {
  const words = linesOf(), pk = peak(), m = metrics(pk.mw, pk.mwt, pk.mh || 1), base = metrics();
  if (st.anim === 'Hop') m.cap += st.amount * 2.2;
  const pad = Math.min(W, H) * st.pad, sl = Math.abs(st.slant) + (st.anim === 'Lean' ? st.amount * .35 : 0), a = st.arrAmount, cap = m.cap;
  const shiftOf = k => st.arrange === 'Cascade' ? k * a * cap * .9 : st.arrange === 'Zigzag' ? (k % 2) * a * cap * 1.6 : 0;
  const extraOf = ls => st.arrange === 'Wave' ? a * cap * .7 : st.arrange === 'Stairs' ? (Math.max(1, ...ls.map(l => l.filter(Boolean).length)) - 1) * a * cap * .12 : 0;
  const blockOf = ls => { const ex = extraOf(ls), mw = Math.max(0, ...ls.map((l, k) => lineWidth(l, m) + shiftOf(k))) + sl * cap, th = ls.length * (cap + ex) + (ls.length - 1) * st.leading * cap; return { mw, th, ex }; };
  const scaleOf = ls => { const b = blockOf(ls); return b.mw ? Math.min((W - 2 * pad) / b.mw, (H - 2 * pad) / b.th) : 0; };
  const text = st.view === 'Alphabet' ? ALPHABET : norm(st.text), mode = st.view === 'Alphabet' ? 'Auto' : st.breaks;
  let best = words.length ? [words[0]] : [];
  if (mode === 'As typed') best = text.split('\n').map(l => joinWords(wordsIn(l))).filter(l => l.length);
  else if (mode === 'One line') best = words.length ? [joinWords(words)] : [];
  else if (mode === 'Each word') best = words.map(w => [...w]);
  else if (words.length > 1 && words.length <= 12) {
    let bu = -1;
    for (let mask = 0; mask < 1 << (words.length - 1); mask++) {
      const ls = [[...words[0]]];
      for (let i = 1; i < words.length; i++) { if (mask >> (i - 1) & 1) ls.push([...words[i]]); else ls[ls.length - 1].push(null, ...words[i]); }
      if (ls.length > 7) continue;
      const uu = scaleOf(ls); if (uu > bu * 1.001) { bu = uu; best = ls; }
    }
  } else if (words.length > 12) { best = []; for (let i = 0; i < words.length; i += 3) best.push(joinWords(words.slice(i, i + 3))); }
  if (!best.length) return { lines: [], us: [], tops: [], u: 0 };
  const { ex, mw } = blockOf(best), n = best.length;
  let us;
  if (st.sizing === 'Fill width') {
    // Each line gets its own size so every line runs the full width; then everything shrinks together if it's too tall.
    us = best.map((l, k) => (W - 2 * pad) / (lineWidth(l, m) + shiftOf(k) + sl * cap));
    const tall = us.reduce((s, u, k) => s + (cap + ex) * u + (k ? st.leading * cap * Math.min(u, us[k - 1]) : 0), 0);
    if (tall > H - 2 * pad) { const f = (H - 2 * pad) / tall; us = us.map(u => u * f); }
  } else us = best.map(() => scaleOf(best));
  us = us.map(u => u * st.size);
  const tops = []; let y = 0;
  us.forEach((u, k) => { if (k) y += st.leading * cap * Math.min(u, us[k - 1]); tops.push(y); y += (cap + ex) * u; });
  const y0 = st.valign === 'Top' ? pad : st.valign === 'Bottom' ? H - pad - y : (H - y) / 2;
  const maxShift = Math.max(...best.map((_, k) => shiftOf(k)));
  const fullW = Math.max(...best.map(l => lineWidth(l, base)));
  return { lines: best, us, tops: tops.map(t => t + y0), capMax: cap, base, ex, pad, shiftOf, maxShift, fullW, u: us[0] };
}

/* ================================================================ motion: every frame is a function of p in [0, 1) */
function makeFx(p, W, H, nLetters) {
  if (st.anim === 'Off' || p == null) return { fx: null, letter: null };
  const A = st.amount, S = st.stagger, E = ease(st.curve);
  const order = (x, y, li, k) => {
    switch (st.order) {
      case 'Center out': return clamp(Math.hypot(x / W - .5, (y / H - .5) * H / W) * 2, 0, 1);
      case 'Diagonal': return clamp((x / W + y / H) / 2, 0, 1);
      case 'Random': return hash(k + 5);
      case 'By letter': return nLetters > 1 ? li / (nLetters - 1) : 0;
      default: return clamp(x / W, 0, 1);
    }
  };
  const tri = q => { const h = .18, r = .5 - h; q = ((q % 1) + 1) % 1; return q < h ? 0 : q < .5 ? E((q - h) / r) : q < .5 + h ? 1 : 1 - E((q - .5 - h) / r); };
  let fx = null, letter = null;
  const F = o => ({ scale: 1, rot: 0, dx: 0, dy: 0, morph: 0, ...o });
  switch (st.anim) {
    case 'Wave': fx = (x, y, li, k) => { const w = .5 - .5 * Math.cos(TAU * (p - order(x, y, li, k) * S)); return { scale: 1 - A * .9 * w, rot: 0, dx: 0, dy: 0, morph: 0 }; }; break;
    case 'Spin': fx = (x, y, li, k) => { const q = (((p - order(x, y, li, k) * S * .5) % 1) + 1) % 1 * 4, i = Math.floor(q); return { scale: 1, rot: PI / 2 * (i + E(clamp((q - i) / Math.max(.2, 1 - A * .8), 0, 1))), dx: 0, dy: 0, morph: 0 }; }; break;
    case 'Build': fx = (x, y, li, k) => { const o = order(x, y, li, k) * S * .5, q = p - o; const s = q < 0 ? 0 : q < .25 ? E(q / .25) : q < .5 ? 1 : q < .75 ? 1 - E((q - .5) / .25) : 0; return { scale: s, rot: (1 - Math.min(1, s)) * A * PI, dx: 0, dy: 0, morph: 0 }; }; break;
    case 'Morph': fx = (x, y, li, k) => ({ scale: 1, rot: 0, dx: 0, dy: 0, morph: tri(p - order(x, y, li, k) * S) }); break;
    case 'Drift': fx = (x, y, li, k) => { const ph = TAU * p; return { scale: 1, rot: A * .9 * Math.sin(ph + TAU * hash(k + 9)), dx: A * .6 * Math.sin(ph + TAU * hash(k + 7)), dy: A * .6 * Math.cos(ph + TAU * hash(k + 8)), morph: 0 }; }; break;
    case 'Flip': fx = (x, y, li, k) => F({ sx: Math.cos(PI * tri(p - order(x, y, li, k) * S)) }); break;
    case 'Hop': fx = (x, y, li, k) => { const o = st.order === 'Random' ? hash(li * 31 + 3) : nLetters > 1 ? li / (nLetters - 1) : 0, q = (((p - o * S) % 1) + 1) % 1; return F({ ay: q < .4 ? -A * H * .16 * Math.sin(PI * q / .4) : 0 }); }; break;
    case 'Swing': fx = (x, y, li, k) => F({ rot: A * 1.1 * Math.sin(TAU * (p - order(x, y, li, k) * S)) }); break;
    case 'Explode': fx = (x, y, li, k) => { const v = tri(p - order(x, y, li, k) * S * .5), vx = x - W / 2, vy = y - H / 2, d = Math.hypot(vx, vy) || 1; return F({ ax: vx / d * v * A * Math.min(W, H) * .6 * (.6 + .4 * hash(k + 4)), ay: vy / d * v * A * Math.min(W, H) * .6 * (.6 + .4 * hash(k + 6)), rot: v * (hash(k + 3) - .5) * TAU }); }; break;
    case 'Fall': fx = (x, y, li, k) => { const q = p - order(x, y, li, k) * S * .4; let ay; if (q < 0) ay = -(y + H * .25); else if (q < .3) ay = -(y + H * .25) * (1 - E(q / .3)); else if (q < .55) ay = 0; else if (q < .85) ay = (H - y + H * .25) * E((q - .55) / .3); else ay = H - y + H * .25; return F({ ay, rot: (hash(k + 3) - .5) * A * PI * Math.min(1, Math.abs(ay) / H * 2) }); }; break;
    case 'Glitch': fx = (x, y, li, k) => { const step = Math.floor(p * 16), r = hash(k * 3 + step * 101); if (r > A * .45) return F({}); const w = hash(k + step * 7) - .5; return F({ ax: w * Math.min(W, H) * .12, scale: hash(k + step * 11) < .3 ? 0 : 1 }); }; break;
    case 'Type on': fx = (x, y, li, k) => { const n = Math.max(1, nLetters); let s; if (p < .45) s = clamp(p / .45 * n - li, 0, 1); else if (p < .55) s = 1; else if (p < .95) s = clamp(n - li - (p - .55) / .4 * n, 0, 1); else s = 0; return F({ scale: E(s) }); }; break;
    case 'Twist': fx = (x, y, li, k) => F({ rot: A * PI * Math.sin(TAU * (p - (y / H) * S - (st.order === 'Left to right' ? 0 : order(x, y, li, k) * S * .5))) }); break;
    case 'Pulse': fx = (x, y, li, k) => { const q = (((p - order(x, y, li, k) * S * .3) % 1) + 1) % 1, b = Math.exp(-Math.pow((q - .1) / .04, 2)) + .6 * Math.exp(-Math.pow((q - .28) / .05, 2)); return F({ scale: 1 + A * .45 * b - A * .12 }); }; break;
    case 'Breathe': case 'Stretch': case 'Lean': case 'Squash': letter = (li, x) => { const o = st.order === 'Random' ? hash(li * 31 + 3) : st.order === 'Center out' ? Math.abs(x / W - .5) * 2 : nLetters > 1 ? li / (nLetters - 1) : 0; return Math.sin(TAU * (p - o * S)); }; break;
  }
  return { fx, letter };
}

/* Builds every module for a frame. p: loop position, or null for the still design. */
function build(W, H, p) {
  const P = plan(W, H), { capMax, base, ex, pad } = P;
  if (!P.u) return { mods: [], cells: [], u: 0 };
  const nL = P.lines.flat().filter(Boolean).length, { fx, letter } = makeFx(p, W, H, nL);
  const mods = [], cells = [], A = st.amount; let li = 0;
  P.lines.forEach((items, k) => {
    // Per-letter metrics while Breathe, Stretch or Lean run.
    const lis = []; let n = li; items.forEach(it => { if (it !== null) lis.push(n++); else lis.push(-1); });
    const xGuess = idx => (idx + .5) / Math.max(1, items.length) * W;
    const mOf = idx => {
      if (!letter || st.anim === 'Lean') return base;
      const s = letter(lis[idx], xGuess(idx));
      if (st.anim === 'Squash') return metrics(Math.pow(2, A * 1.1 * s), 1, Math.pow(2, -A * 1.1 * s));
      return st.anim === 'Breathe' ? metrics(1, Math.pow(2, A * 1.3 * s)) : metrics(Math.pow(2, A * 1.5 * s), 1);
    };
    const ms = items.map((it, i) => it === null ? null : mOf(i)), u = P.us[k];
    let lw = 0, prev = false, gaps = 0; items.forEach((it, i) => { if (it === null) { lw += base.stem + base.width; prev = false; gaps++; return; } if (prev) { lw += base.track; gaps++; } lw += gw(it, ms[i]); prev = true; });
    // Justify: share the leftover width out between the letters and words of every line.
    const extra = st.align === 'Justify' && gaps && st.sizing !== 'Fill width' ? Math.max(0, P.fullW - lw) / gaps : 0;
    if (extra) lw += extra * gaps;
    const sh = P.shiftOf(k) * u, slw = st.slant * capMax * u;
    let x = st.align === 'Right' ? W - pad - lw * u - sh - Math.max(0, slw)
      : st.align === 'Center' ? (W - lw * u) / 2 + sh - P.maxShift * u / 2 - slw / 2
      : pad + sh + Math.max(0, -slw);
    const baseline = P.tops[k] + capMax * u + (st.arrange === 'Wave' ? ex * u / 2 : 0);
    let j = 0; prev = false;
    items.forEach((ch, i) => {
      if (ch === null) { x += (base.stem + base.width + extra) * u; prev = false; return; }
      if (prev) x += (base.track + extra) * u; prev = true;
      const off = st.arrange === 'Wave' ? Math.sin(j * .9 + k * 1.3) * ex / 2 : st.arrange === 'Stairs' ? j * st.arrAmount * capMax * .12 : 0;
      const sl = st.slant + (letter && st.anim === 'Lean' ? A * .35 * letter(lis[i], x) : 0);
      mods.push(...glyphMods(ch, ms[i], u, x, baseline + off * u, sl, fx, lis[i], cells));
      x += gw(ch, ms[i]) * u; j++;
    });
    li = n;
  });
  return { mods, cells, u: P.u };
}

/* ================================================================ drawing */
function tracePath(mods, col, withHoles = true, key = 'pts') {
  const path = new Path2D();
  const add = pts => { path.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]); path.closePath(); };
  for (const m of mods) { if (col != null && m.col !== col) continue; const pts = m[key]; if (!pts) continue; add(pts); if (withHoles && m.hole && key === 'pts') add(m.hole); }
  return path;
}
function draw(c, W, H, p, unit = 1) {
  const { mods, cells } = build(W, H, p), lw = st.line * Math.min(W, H) / 1080, cols = [st.shapes, st.accent];
  c.fillStyle = st.background; c.fillRect(0, 0, W, H);
  for (const col of [0, 1]) {
    if (!mods.some(m => m.col === col)) continue;
    const path = tracePath(mods, col);
    if (st.fill === 'Outline') {
      c.lineJoin = 'round'; c.lineWidth = lw * 2; c.strokeStyle = cols[col]; c.stroke(path);
      c.fillStyle = st.background; c.fill(path);
    } else { c.fillStyle = cols[col]; c.fill(path); }
  }
  if (mods.some(m => m.top)) {
    const tp = tracePath(mods, null, false, 'top');
    if (st.fill === 'Outline') { c.strokeStyle = st.accent; c.lineWidth = lw; c.stroke(tp); } else { c.fillStyle = st.accent; c.fill(tp); }
  }
  if (st.grid && cells.length) {
    c.save(); c.strokeStyle = st.shapes; c.globalAlpha = .28; c.lineWidth = Math.max(.6, unit); c.beginPath();
    for (const [x, y, w, h, base, sl] of cells) { const k = yy => (base - yy) * sl; c.moveTo(x + k(y), y); c.lineTo(x + w + k(y), y); c.lineTo(x + w + k(y + h), y + h); c.lineTo(x + k(y + h), y + h); c.closePath(); }
    c.stroke(); c.restore();
  }
}
function toSVG(W, H, p) {
  const { mods, cells } = build(W, H, p), f = v => +v.toFixed(2), lw = st.line * Math.min(W, H) / 1080, cols = [st.shapes, st.accent];
  const d = list => list.map(pts => 'M' + pts.map(([x, y]) => f(x) + ' ' + f(y)).join('L') + 'Z').join('');
  let body = '';
  for (const col of [0, 1]) {
    const ms = mods.filter(m => m.col === col); if (!ms.length) continue;
    const dd = d(ms.flatMap(m => m.hole ? [m.pts, m.hole] : [m.pts]));
    body += st.fill === 'Outline' ? `<path d="${dd}" fill="none" stroke="${cols[col]}" stroke-width="${f(lw * 2)}" stroke-linejoin="round"/><path d="${dd}" fill="${st.background}"/>` : `<path d="${dd}" fill="${cols[col]}"/>`;
  }
  const tops = mods.filter(m => m.top).map(m => m.top);
  if (tops.length) body += st.fill === 'Outline' ? `<path d="${d(tops)}" fill="none" stroke="${st.accent}" stroke-width="${f(lw)}"/>` : `<path d="${d(tops)}" fill="${st.accent}"/>`;
  if (st.grid) body += `<path d="${cells.map(([x, y, w, h, base, sl]) => { const k = yy => (base - yy) * sl; return `M${f(x + k(y))} ${f(y)}L${f(x + w + k(y))} ${f(y)}L${f(x + w + k(y + h))} ${f(y + h)}L${f(x + k(y + h))} ${f(y + h)}Z`; }).join('')}" fill="none" stroke="${st.shapes}" stroke-opacity=".28" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${st.background}"/>${body}</svg>`;
}

/* ================================================================ font */
function buildFont(name) {
  const m = metrics(), u = 700 / m.cap, track = m.track * u, glyphs = [];
  glyphs.push(new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 500, path: new opentype.Path() }));
  glyphs.push(new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: Math.round((m.stem + m.width) * u + track) }));
  const pathOf = list => { const p = new opentype.Path(); for (const pts of list) { pts.forEach(([x, y], i) => i ? p.lineTo(x, -y) : p.moveTo(x, -y)); p.close(); } return p; };
  const solidOf = mods => mods.flatMap(md => [md.pts, ...(md.hole ? [md.hole] : []), ...(md.top ? [] : [])]);
  for (const ch of Object.keys(G)) {
    const mods = glyphMods(ch, m, u, track / 2 + Math.max(0, -st.slant) * 0, 0, st.slant, null, 0, null);
    const code = ch.charCodeAt(0), name = /[A-Z]/.test(ch) ? ch : /[0-9]/.test(ch) ? ['zero','one','two','three','four','five','six','seven','eight','nine'][+ch] : 'uni' + code.toString(16).toUpperCase().padStart(4, '0');
    const g = new opentype.Glyph({ name, unicode: code, advanceWidth: Math.round(gw(ch, m) * u + track), path: pathOf(solidOf(mods)) });
    if (/[A-Z]/.test(ch)) g.unicodes = [code, code + 32];
    glyphs.push(g);
  }
  // Curly apostrophe uses the straight one.
  const ap = glyphs.find(g => g.unicode === 39); if (ap) ap.unicodes = [39, 8217];
  const font = new opentype.Font({ familyName: name, styleName: 'Regular', unitsPerEm: 1000, ascender: 900, descender: -250, glyphs });
  return font.toArrayBuffer();
}

/* ================================================================ preview */
const out = $('out'), ctx = out.getContext('2d');
const isScreen = () => st.format === 'Screen';
function dims() {
  if (isScreen()) { const r = $('wrap').getBoundingClientRect(); return [Math.max(2, Math.round(r.width)), Math.max(2, Math.round(r.height))]; }
  const f = FORMATS.find(f => f[0] === st.format); return [f[1], f[2]];
}
function fit() {
  const [W, H] = dims();
  if (isScreen()) { out.style.width = W + 'px'; out.style.height = H + 'px'; return; }
  const r = $('wrap').getBoundingClientRect(), k = Math.max(.05, Math.min(r.width / W, r.height / H));
  out.style.width = Math.round(W * k) + 'px'; out.style.height = Math.round(H * k) + 'px';
}
let dirty = true, last = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  const anim = st.anim !== 'Off';
  if (anim && ed.playing && !ed.exporting) { ed.t = (ed.t + dt) % st.dur; dirty = true; }
  if (dirty && !ed.exporting) {
    const [W, H] = dims(), dpr = isScreen() ? Math.min(2, devicePixelRatio || 1) : 1;
    if (out.width !== Math.round(W * dpr) || out.height !== Math.round(H * dpr)) { out.width = Math.round(W * dpr); out.height = Math.round(H * dpr); fit(); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, W, H, anim ? ed.t / st.dur : null, isScreen() ? 1 : W / (parseFloat(out.style.width) || W));
    $('spec').textContent = `${W} × ${H}`;
    if (anim) { $('time').innerHTML = `<b>${ed.t.toFixed(2)}</b> / ${st.dur.toFixed(1)}s`; if (document.activeElement !== $('scrub')) $('scrub').value = ed.t / st.dur; }
    dirty = false;
  }
  requestAnimationFrame(frame);
}
new ResizeObserver(() => { fit(); dirty = true; }).observe($('wrap'));
const ICO_PLAY = '<path d="M2 .5 11 6 2 11.5z"/>', ICO_PAUSE = '<rect x="1" y="0" width="3.5" height="12"/><rect x="7.5" y="0" width="3.5" height="12"/>';
function setPlaying(v) { ed.playing = v; $('play-ico').innerHTML = v ? ICO_PAUSE : ICO_PLAY; $('play').setAttribute('aria-label', v ? 'Pause' : 'Play'); }
$('play').addEventListener('click', () => setPlaying(!ed.playing));
$('scrub').addEventListener('input', e => { setPlaying(false); ed.t = +e.target.value * st.dur; dirty = true; });

/* ================================================================ history, saving */
const hist = { stack: [], i: -1 }; let histT, saveT;
const snap = () => JSON.stringify(st);
function pushHist() { const s = snap(); if (hist.stack[hist.i] === s) return; hist.stack = hist.stack.slice(0, hist.i + 1); hist.stack.push(s); if (hist.stack.length > 150) hist.stack.shift(); hist.i = hist.stack.length - 1; syncUndo(); }
function syncUndo() { $('undo').disabled = hist.i <= 0; $('redo').disabled = hist.i >= hist.stack.length - 1; }
function restore(s) { st = { ...DEFAULT, ...JSON.parse(s) }; rebuild(); store.set('typestudio-v5', snap()); }
$('undo').addEventListener('click', () => { if (hist.i > 0) { clearTimeout(histT); hist.i--; restore(hist.stack[hist.i]); syncUndo(); } });
$('redo').addEventListener('click', () => { if (hist.i < hist.stack.length - 1) { hist.i++; restore(hist.stack[hist.i]); syncUndo(); } });
function changed() {
  dirty = true; rsCache.clear();
  clearTimeout(saveT); saveT = setTimeout(() => store.set('typestudio-v5', snap()), 250);
  clearTimeout(histT); histT = setTimeout(pushHist, 400);
}
let toastT; function toast(m, long) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), long ? 6000 : 2800); }

/* ================================================================ control builders */
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const sec = t => el('h3', 'sec', t);
const note = t => el('p', 'note', t);
function slider(s, onAfter) {
  const lab = el('label', 'sl'); lab.title = 'Drag to change. Double-click to reset.';
  lab.innerHTML = `<span class="sl-top"><span>${s.label}</span><output></output></span><input type="range" min="${s.min}" max="${s.max}" step="${s.step}">`;
  const inp = lab.querySelector('input'), o = lab.querySelector('output');
  const get = () => st[s.key], show = () => { inp.value = get(); o.textContent = s.fmt(get()); inp.setAttribute('aria-valuetext', o.textContent); };
  inp.addEventListener('input', () => { st[s.key] = +inp.value; o.textContent = s.fmt(get()); inp.setAttribute('aria-valuetext', o.textContent); onAfter && onAfter(); changed(); });
  lab.addEventListener('dblclick', () => { st[s.key] = s.def; show(); onAfter && onAfter(); changed(); });
  show(); return lab;
}
function seg(label, opts, key, after, labels) {
  const w = el('div', 'seg-wrap'); if (label) w.append(el('div', 'seg-l', label));
  const s = el('div', 'seg'); s.setAttribute('role', 'radiogroup'); if (label) s.setAttribute('aria-label', label);
  opts.forEach((o, i) => {
    const b = el('button', null, labels ? labels[i] : String(o)); b.type = 'button'; b.setAttribute('role', 'radio');
    b._on = () => b.setAttribute('aria-checked', st[key] === o);
    b.addEventListener('click', () => { st[key] = o; [...s.children].forEach(x => x._on()); after && after(); changed(); });
    b._on(); s.append(b);
  });
  w.append(s); return w;
}
function iconSeg(label, list, key, after) {
  const w = el('div', 'seg-wrap'); if (label) w.append(el('div', 'seg-l', label));
  const s = el('div', 'seg icons'); s.setAttribute('role', 'radiogroup'); s.setAttribute('aria-label', label);
  list.forEach(o => {
    const b = el('button', null, o.icon ? `<svg viewBox="0 0 15 15" aria-hidden="true">${o.icon}</svg>` : `<span class="none">${o.label}</span>`);
    b.type = 'button'; b.setAttribute('role', 'radio'); b.title = o.label; b.setAttribute('aria-label', o.label);
    b._on = () => b.setAttribute('aria-checked', st[key] === o.id);
    b.addEventListener('click', () => { st[key] = o.id; [...s.children].forEach(x => x._on()); after && after(); changed(); });
    b._on(); s.append(b);
  });
  w.append(s); return w;
}
function colorField(key, name) {
  const l = el('label', 'color', `<input type="color" value="${st[key]}" aria-label="${name} colour"><span>${st[key].toUpperCase()}</span><em>${name}</em>`);
  const inp = l.querySelector('input'); inp.addEventListener('input', () => { st[key] = inp.value; l.querySelector('span').textContent = inp.value.toUpperCase(); changed(); });
  return l;
}
// Draggable easing curve, as in Motion Shelf. Handles can overshoot for bounce and anticipation.
function curveField() {
  const w = el('div', 'curve');
  const X = x => 8 + x * 84, Y = y => 82 - y * 64, unX = px => (px - 8) / 84, unY = py => (82 - py) / 64;
  w.innerHTML = `<div class="curve-top"><span>Easing curve</span><output></output></div>
    <svg viewBox="0 -14 100 128" role="img" aria-label="Easing curve editor. Drag the two handles, or focus one and use the arrow keys.">
      <rect x="${X(0)}" y="${Y(1)}" width="84" height="64" class="cv-box"/>
      <line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" class="cv-diag"/>
      <line class="cv-arm" data-a="1"/><line class="cv-arm" data-a="2"/>
      <path class="cv-path"/>
      <circle r="1.1" cx="${X(0)}" cy="${Y(0)}" class="cv-end"/><circle r="1.1" cx="${X(1)}" cy="${Y(1)}" class="cv-end"/>
      <circle r="1.6" class="cv-dot"/>
      <circle r="2.4" class="cv-h" data-h="1" tabindex="0" aria-label="First handle"/><circle r="2.4" class="cv-h" data-h="2" tabindex="0" aria-label="Second handle"/>
    </svg>
    <div class="seg curve-presets"></div>`;
  const svg = w.querySelector('svg'), o = w.querySelector('output'), presets = w.querySelector('.curve-presets'), dot = w.querySelector('.cv-dot');
  let c = [...(Array.isArray(st.curve) ? st.curve : EASES.Smooth)];
  const r2 = v => Math.round(v * 100) / 100;
  const draw = () => {
    const [x1, y1, x2, y2] = c;
    w.querySelector('.cv-path').setAttribute('d', `M${X(0)} ${Y(0)} C${X(x1)} ${Y(y1)} ${X(x2)} ${Y(y2)} ${X(1)} ${Y(1)}`);
    const a1 = w.querySelector('[data-a="1"]'), a2 = w.querySelector('[data-a="2"]');
    a1.setAttribute('x1', X(0)); a1.setAttribute('y1', Y(0)); a1.setAttribute('x2', X(x1)); a1.setAttribute('y2', Y(y1));
    a2.setAttribute('x1', X(1)); a2.setAttribute('y1', Y(1)); a2.setAttribute('x2', X(x2)); a2.setAttribute('y2', Y(y2));
    const h1 = w.querySelector('[data-h="1"]'), h2 = w.querySelector('[data-h="2"]');
    h1.setAttribute('cx', X(x1)); h1.setAttribute('cy', Y(y1)); h2.setAttribute('cx', X(x2)); h2.setAttribute('cy', Y(y2));
    o.textContent = c.map(v => String(r2(v)).replace(/^(-?)0\./, '$1.')).join(', ');
    const match = Object.keys(EASES).find(k => EASES[k].every((v, i) => Math.abs(v - c[i]) < .005));
    [...presets.children].forEach(b => b.setAttribute('aria-checked', b.textContent === match));
  };
  const commit = () => { st.curve = [...c]; draw(); changed(); };
  Object.keys(EASES).forEach(name => {
    const b = el('button', null, name); b.type = 'button'; b.setAttribute('role', 'radio');
    b.addEventListener('click', () => { c = [...EASES[name]]; commit(); });
    presets.append(b);
  });
  let drag = 0;
  const toLocal = e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  svg.addEventListener('pointerdown', e => { const h = e.target.closest('.cv-h'); if (!h) return; drag = +h.dataset.h; svg.setPointerCapture(e.pointerId); e.preventDefault(); });
  svg.addEventListener('pointermove', e => { if (!drag) return; const q = toLocal(e), i = (drag - 1) * 2; c[i] = r2(clamp(unX(q.x), 0, 1)); c[i + 1] = r2(clamp(unY(q.y), -.6, 1.6)); commit(); });
  const end = () => drag = 0; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', e => {
    const h = e.target.closest('.cv-h'); if (!h) return;
    const i = (h.dataset.h - 1) * 2, s = e.shiftKey ? .1 : .02;
    const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key]; if (!d) return;
    e.preventDefault(); c[i] = r2(clamp(c[i] + d[0], 0, 1)); c[i + 1] = r2(clamp(c[i + 1] + d[1], -.6, 1.6)); commit();
  });
  // A dot rides the curve in time with the loop, so you can see where the easing is.
  const tickDot = () => {
    if (!w.isConnected) return;
    const q = ((ed.t / st.dur) * 4) % 1, E = ease(c);
    dot.setAttribute('cx', X(q)); dot.setAttribute('cy', Y(E(q)));
    requestAnimationFrame(tickDot);
  };
  draw(); requestAnimationFrame(tickDot); return w;
}
function stopsRow(after) {
  const row = el('div', 'stops');
  const sync = () => [...row.children].forEach((b, i) => b.classList.toggle('on', Math.abs(STOPS[i][0] - st.corners) < .03));
  for (const [v, name] of STOPS) { const b = el('button', null, name); b.type = 'button'; b.addEventListener('click', () => { st.corners = v; after(); changed(); }); row.append(b); }
  row._sync = sync; sync(); return row;
}

/* ================================================================ panes */
function textNote() {
  const bad = [...new Set([...norm(st.text)].filter(c => c !== ' ' && c !== '\n' && !G[c]))];
  return bad.length ? `No glyph yet for ${bad.join(' ')}, so it’s left out.` : 'Capitals, numbers and . , ! ? - + = : / ’ Line breaks and alignment are on the Layout tab.';
}
function buildLetters() {
  const p = $('tab-letters'); p.innerHTML = '';
  const ta = el('textarea', 'txt'); ta.rows = 2; ta.spellcheck = false; ta.value = st.text; ta.setAttribute('aria-label', 'Your text');
  const n = note(textNote());
  ta.addEventListener('input', () => { st.text = ta.value; n.textContent = textNote(); changed(); });
  const g = el('div', 'group'); LETTER_SLIDERS.forEach(s => g.append(slider(s)));
  g.append(seg('Letter widths', ['Even', 'Natural'], 'widths', buildLetters, ['Even', 'Natural']),
    note(st.widths === 'Even' ? 'Every three-column letter is the same width, so A, B and C line up.' : 'Each letter is as wide as its strokes and gaps add up to, so C and E run wider than A.'));
  const row = el('div', 'row-2');
  const rnd = el('button', 'btn-ghost', 'Randomise'); rnd.type = 'button'; rnd.title = 'A random design (R). Undo brings yours back.'; rnd.addEventListener('click', randomise);
  const rst = el('button', 'btn-ghost', 'Reset letters'); rst.type = 'button'; rst.addEventListener('click', () => { LETTER_SLIDERS.forEach(s => st[s.key] = s.def); buildLetters(); changed(); toast('Letters reset'); });
  row.append(rnd, rst);
  p.append(sec('Text'), ta, n, sec('Proportions'), g, row);
}
function buildShapes() {
  const p = $('tab-shapes'); p.innerHTML = '';
  const usesCorners = [st.shape, st.shapeB, st.inner, st.anim === 'Morph' ? st.morphTo : ''].includes('Modular');
  const g = el('div', 'group');
  SHAPE_SLIDERS.forEach(s => {
    if (s.key === 'corners' && !usesCorners) return;
    if (s.key === 'corners') { const stops = stopsRow(() => { buildShapes(); }); g.append(slider(s, () => stops._sync()), stops); }
    else g.append(slider(s));
  });
  const combine = el('div', 'group');
  combine.append(iconSeg('Second shape', [NONE, ...MODULES], 'shapeB', buildShapes));
  if (st.shapeB !== 'None') {
    combine.append(seg('Where it goes', PATTERNS, 'pattern', buildShapes, ['Checker', 'Rows', 'Columns', 'Curves', 'Stems', 'Random']));
    if (st.pattern === 'Random') combine.append(slider({ key: 'mix', label: 'How much', min: .05, max: .95, step: .01, def: .4, fmt: v => Math.round(v * 100) + '%' }));
    combine.append(seg('Colour', [false, true], 'accentB', null, ['Same colour', 'Accent colour']));
  }
  const layer = el('div', 'group');
  layer.append(iconSeg('Inner shape', [NONE, ...MODULES], 'inner', buildShapes));
  if (st.inner !== 'None') layer.append(
    slider({ key: 'innerSize', label: 'Inner size', min: .1, max: .95, step: .01, def: .45, fmt: v => Math.round(v * 100) + '%' }),
    seg('Inner shape is', ['Cut out', 'Accent'], 'innerMode', null, ['Cut out', 'Accent colour']));
  const seedRow = el('div', 'row-2');
  const sh = el('button', 'btn-ghost', 'Shuffle random'); sh.type = 'button'; sh.title = 'New random placement for jitter and random mixing';
  sh.addEventListener('click', () => { st.seed = Math.floor(Math.random() * 999) + 1; changed(); });
  const rs = el('button', 'btn-ghost', 'Reset shapes'); rs.type = 'button';
  rs.addEventListener('click', () => { Object.assign(st, { shape: 'Modular', corners: 2 / 3, gap: 0, rotate: 0, jitter: 0, shapeB: 'None', inner: 'None' }); buildShapes(); changed(); toast('Shapes reset'); });
  seedRow.append(sh, rs);
  p.append(sec('Build from'), iconSeg('Main shape', MODULES, 'shape', buildShapes), g,
    sec('Combine'), combine, note('Mix a second shape into the letters, in a pattern or by part of the letter.'),
    sec('Layer'), layer, note('Put a smaller shape inside every module, as a hole or in the accent colour.'),
    seedRow);
}
function buildLayout() {
  const p = $('tab-layout'); p.innerHTML = '';
  const breakNotes = { Auto: 'Lines break wherever the type comes out largest in the frame.', 'As typed': 'Lines break where you press Enter in the text.', 'One line': 'Everything on a single line.', 'Each word': 'Every word gets its own line.' };
  const arr = el('div', 'group');
  arr.append(seg(null, ['Straight', 'Cascade', 'Zigzag', 'Wave', 'Stairs'], 'arrange', buildLayout));
  if (st.arrange !== 'Straight') arr.append(slider({ key: 'arrAmount', label: { Cascade: 'Step', Zigzag: 'Offset', Wave: 'Wave height', Stairs: 'Step down' }[st.arrange], min: .05, max: 1, step: .01, def: .5, fmt: v => Math.round(v * 100) + '%' }));
  p.append(
    sec('Lines'), seg(null, ['Auto', 'As typed', 'One line', 'Each word'], 'breaks', buildLayout), note(st.view === 'Alphabet' ? 'The alphabet view always breaks automatically.' : breakNotes[st.breaks]),
    seg('Line sizes', ['Same size', 'Fill width'], 'sizing', buildLayout), note(st.sizing === 'Fill width' ? 'Each line is scaled on its own so all of them run the full width, like a stacked poster.' : 'Every line is set at the same size.'),
    sec('Alignment'), seg('Across', ['Left', 'Center', 'Right', 'Justify'], 'align', buildLayout), seg('Up and down', ['Top', 'Middle', 'Bottom'], 'valign'),
    sec('Arrangement'), arr,
    sec('Space'), slider({ key: 'pad', label: 'Margin', min: 0, max: .25, step: .005, def: .06, fmt: v => Math.round(v * 100) + '%' }),
    slider({ key: 'size', label: 'Size', min: .2, max: 1, step: .01, def: 1, fmt: v => Math.round(v * 100) + '%' }),
    slider({ key: 'leading', label: 'Line spacing', min: 0, max: 1.5, step: .01, def: .22, fmt: v => Math.round(v * 100) + '%' }));
  if (st.align === 'Justify' && st.sizing === 'Fill width') p.append(note('With Fill width every line is already full, so Justify looks like Left.'));
}
function buildMotion() {
  const p = $('tab-motion'); p.innerHTML = '';
  const on = st.anim !== 'Off', desc = ANIMS.find(a => a[0] === st.anim)[1];
  const animSeg = seg(null, ANIMS.map(a => a[0]), 'anim', () => { ed.t = 0; if (st.anim !== 'Off' && !REDUCE) setPlaying(true); syncTransport(); buildMotion(); if (st.anim === 'Morph') buildShapes(); });
  animSeg.querySelector('.seg').classList.add('grid3');
  p.append(sec('Animation'), animSeg);
  if (!on) { p.append(note('Pick a motion to loop the type. Every loop is seamless, so the video can repeat without a jump.')); return; }
  p.append(note(desc));
  if (st.anim === 'Morph') p.append(iconSeg('Morph into', MODULES, 'morphTo', buildShapes));
  const amountLabel = { Wave: 'Depth', Spin: 'Pause between turns', Breathe: 'Range', Stretch: 'Range', Lean: 'Range', Build: 'Spin as it arrives', Drift: 'Distance',
    Hop: 'Height', Swing: 'Swing', Explode: 'Distance', Fall: 'Tumble', Glitch: 'How much', Twist: 'Twist', Squash: 'Range', Pulse: 'Beat size' }[st.anim];
  const g = el('div', 'group');
  g.append(slider({ key: 'dur', label: 'Loop length', min: 1, max: 12, step: .5, def: 3, fmt: v => v.toFixed(1) + 's' }, () => ed.t = Math.min(ed.t, st.dur - .001)));
  if (amountLabel) g.append(slider({ key: 'amount', label: amountLabel, min: .05, max: 1, step: .01, def: .5, fmt: v => Math.round(v * 100) + '%' }));
  if (!['Drift', 'Glitch', 'Type on'].includes(st.anim)) g.append(slider({ key: 'stagger', label: 'Stagger', min: 0, max: 1, step: .01, def: .5, fmt: v => Math.round(v * 100) + '%' }), seg('Order', ORDERS, 'order', null, ['Left to right', 'Center out', 'Diagonal', 'Random', 'By letter']));
  if (['Spin', 'Build', 'Morph', 'Flip', 'Explode', 'Fall', 'Type on'].includes(st.anim)) g.append(curveField());
  p.append(sec('Timing'), g);
}
function buildCanvas() {
  const p = $('tab-canvas'); p.innerHTML = '';
  const fill = el('div', 'group'); fill.append(seg(null, ['Solid', 'Outline'], 'fill', buildCanvas));
  if (st.fill === 'Outline') fill.append(slider({ key: 'line', label: 'Line weight', min: 1, max: 30, step: 1, def: 6, fmt: v => v + ' px' }));
  const cols = el('div', 'colors'); cols.append(colorField('shapes', 'Shapes'), colorField('background', 'Background'), colorField('accent', 'Accent'));
  const swap = el('button', 'btn-ghost', 'Swap shapes and background'); swap.type = 'button';
  swap.addEventListener('click', () => { [st.shapes, st.background] = [st.background, st.shapes]; buildCanvas(); changed(); });
  p.append(sec('Fill'), fill, sec('Colour'), cols, swap, note('The accent colours a second shape or an inner shape when you choose it on the Shapes tab.'),
    sec('Format'), seg(null, FORMATS.map(f => f[0]), 'format', syncFormat),
    seg('Module grid', [false, true], 'grid', syncGrid, ['Hidden', 'Shown']));
}
function syncTransport() { $('transport').hidden = st.anim === 'Off'; }
function syncGrid() { $('grid').setAttribute('aria-pressed', st.grid); }
function syncFormat() { $('app').dataset.format = st.format; fit(); dirty = true; }
$('grid').addEventListener('click', () => { st.grid = !st.grid; syncGrid(); if (ed.tab === 'canvas') buildCanvas(); changed(); });
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
function setTab(t) { ed.tab = t; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x.dataset.tab === t)); ['letters', 'shapes', 'layout', 'motion', 'canvas'].forEach(k => $('tab-' + k).hidden = k !== t); }
function buildView() { const v = $('view'); v.innerHTML = ''; const s = seg(null, ['Text', 'Alphabet'], 'view'); v.replaceWith(Object.assign(s.querySelector('.seg'), { id: 'view' })); }
function rebuild() { buildLetters(); buildShapes(); buildLayout(); buildMotion(); buildCanvas(); buildView(); syncGrid(); syncFormat(); syncTransport(); dirty = true; }

function randomise() {
  const r = Math.random, pickOne = a => a[Math.floor(r() * a.length)];
  Object.assign(st, {
    width: +(Math.pow(10, -.5 + r() * .85)).toFixed(2), height: +(.5 + r() * 1.6).toFixed(2), weight: +(Math.pow(10, -.45 + r() * .75)).toFixed(2),
    contrast: r() < .5 ? 0 : +((r() - .5) * 1.4).toFixed(2), waist: r() < .6 ? .5 : +(.25 + r() * .5).toFixed(2), slant: r() < .75 ? 0 : +((r() - .4) * .5).toFixed(3),
    shape: r() < .5 ? 'Modular' : pickOne(MODULES).id, corners: pickOne([0, 1 / 3, 2 / 3, 2 / 3, 1]), gap: r() < .5 ? 0 : +(r() * .3).toFixed(2),
    rotate: r() < .8 ? 0 : pickOne([45, 90, -45]), jitter: r() < .8 ? 0 : +(r() * .6).toFixed(2), shapeB: r() < .6 ? 'None' : pickOne(MODULES).id, pattern: pickOne(PATTERNS),
    inner: r() < .75 ? 'None' : pickOne(MODULES).id, innerSize: +(.3 + r() * .4).toFixed(2), seed: Math.floor(r() * 999) + 1,
  });
  rebuild(); changed(); toast('Randomised. Undo brings yours back.');
}

/* ================================================================ export */
// On a normal website the browser saves files directly.
function downloads() {
  return { async save({ filename, data }) {
    const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    const a = Object.assign(document.createElement('a'), { href: u, download: filename });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
    return { status: 'browser' };
  } };
}
async function save(name, data) {
  const d = await downloads();
  try { const r = await d.save({ filename: name, data }); toast(r.status === 'browser' ? `Downloading ${name}` : `Saved ${name}`); return true; }
  catch (e) { if (e?.code === 'rejected_extension') return 'ext'; toast(e?.code === 'declined' ? 'Export cancelled' : `Couldn’t save ${name}`); return false; }
}
const slug = () => (st.view === 'Alphabet' ? 'alphabet' : norm(st.text).replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()) || 'type';
const xp = { kind: 'PNG', scale: 2, fps: 30, font: 'Shape Type' };
function buildExport() {
  const b = $('xp-body'); b.innerHTML = '';
  const anim = st.anim !== 'Off', kinds = ['PNG', 'SVG', ...(anim ? ['MP4'] : []), 'Font'];
  if (!kinds.includes(xp.kind)) xp.kind = 'PNG';
  const sg = (label, opts, key, labels, after) => { const w = el('div', 'seg-wrap'); w.append(el('div', 'seg-l', label)); const s = el('div', 'seg'); opts.forEach((o, i) => { const x = el('button', null, labels ? labels[i] : String(o)); x.type = 'button'; x.setAttribute('role', 'radio'); x.setAttribute('aria-checked', xp[key] === o); x.addEventListener('click', () => { xp[key] = o; buildExport(); }); s.append(x); }); w.append(s); b.append(w); };
  sg('File', kinds, 'kind', kinds.map(k => ({ PNG: 'Image', SVG: 'Vector', MP4: 'Video', Font: 'Font (OTF)' })[k]));
  const [W, H] = exportSize(1);
  if (xp.kind === 'PNG' || xp.kind === 'MP4') sg('Size', [1, 2], 'scale', [`${W} × ${H}`, `${W * 2} × ${H * 2}`]);
  if (xp.kind === 'MP4') { sg('Frame rate', [30, 60], 'fps', ['30 fps', '60 fps']); b.append(note(`One seamless ${st.dur.toFixed(1)} second loop.`)); }
  if (xp.kind === 'PNG' || xp.kind === 'SVG') b.append(note(anim ? 'Saves the frame you’re looking at. Pause and scrub to choose it.' : 'Saves exactly what’s on the canvas.'));
  if (xp.kind === 'Font') {
    const w = el('label', 'seg-wrap'); w.append(el('div', 'seg-l', 'Font name'));
    const inp = el('input', 'field'); inp.value = xp.font; inp.maxLength = 40; inp.addEventListener('input', () => xp.font = inp.value); w.append(inp); b.append(w);
    b.append(note('Every letter, number and mark with your current shape, as an OpenType font you can install. Lowercase types the same capitals. Colours, outline, accent shapes and motion stay in the app; the font keeps the solid shapes.'));
  }
  $('xp-go').textContent = { PNG: 'Save image', SVG: 'Save SVG', MP4: 'Save video', Font: 'Save font' }[xp.kind];
}
function exportSize(k) { const [W, H] = dims(); return isScreen() ? [W * k, H * k] : [W, H]; }
function openExport() { if (ed.exporting) { exportCancel = true; return; } buildExport(); $('xp').hidden = false; $('xp-go').focus(); }
$('export').addEventListener('click', openExport);
$('xp-cancel').addEventListener('click', () => $('xp').hidden = true);
$('xp').addEventListener('click', e => { if (e.target === $('xp')) $('xp').hidden = true; });
$('xp-go').addEventListener('click', () => { $('xp').hidden = true; runExport(); });
let exportCancel = false;
async function runExport() {
  const p = st.anim !== 'Off' ? ed.t / st.dur : null;
  if (xp.kind === 'SVG') { const [W, H] = exportSize(1); await save(slug() + '.svg', toSVG(W, H, p)); return; }
  if (xp.kind === 'Font') {
    if (!window.opentype) { toast('The font tools didn’t load. Check your connection and reload.'); return; }
    const name = (xp.font || 'Shape Type').trim() || 'Shape Type', file = name.replace(/[^A-Za-z0-9]+/g, '') || 'ShapeType';
    let buf; try { buf = buildFont(name); } catch (e) { console.error(e); toast('The font couldn’t be built from this design.'); return; }
    const r = await save(file + '-Regular.otf', new Blob([buf], { type: 'font/otf' }));
    if (r === 'ext') {
      if (!window.fflate) { toast('Couldn’t package the font here.'); return; }
      const zip = fflate.zipSync({ [file + '-Regular.otf']: new Uint8Array(buf) });
      const ok = await save(file + '.zip', new Blob([zip], { type: 'application/zip' }));
      if (ok === true) toast(`Saved ${file}.zip. Unzip it and open the .otf to install the font.`, true);
    }
    return;
  }
  const k = xp.scale, [W, H] = exportSize(1), c = document.createElement('canvas'); c.width = W * k; c.height = H * k; const x = c.getContext('2d');
  if (xp.kind === 'PNG') { x.setTransform(k, 0, 0, k, 0, 0); draw(x, W, H, p, 1); await save(slug() + '.png', await new Promise(r => c.toBlob(r, 'image/png'))); return; }
  // MP4
  const fps = xp.fps, cfg = await (async () => {
    if (!window.VideoEncoder || !window.VideoFrame || !window.Mp4Muxer) return null;
    const cw = W * k, ch = H * k, codecs = cw * ch > 2097152 ? ['avc1.640033', 'avc1.4d0033'] : ['avc1.640028', 'avc1.640033', 'avc1.4d0028', 'avc1.42e01f'];
    for (const codec of codecs) { const cf = { codec, width: cw, height: ch, bitrate: Math.round(cw * ch * fps * .14), framerate: fps }; try { if ((await VideoEncoder.isConfigSupported(cf)).supported) return cf; } catch {} }
    return null;
  })();
  if (!cfg) { toast('This browser can’t encode MP4. Try Chrome, Edge or Safari, or use the smaller size.'); return; }
  if ((W * k) % 2 || (H * k) % 2) { c.width = (W * k) & ~1; c.height = (H * k) & ~1; cfg.width = c.width; cfg.height = c.height; }
  ed.exporting = true; exportCancel = false; const btn = $('export'); btn.textContent = 'Exporting 0%'; btn.title = 'Click to cancel';
  try {
    const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: c.width, height: c.height }, fastStart: 'in-memory' });
    let err = null; const enc = new VideoEncoder({ output: (ch, m) => muxer.addVideoChunk(ch, m), error: e => err = e }); enc.configure(cfg);
    const n = Math.max(1, Math.round(st.dur * fps));
    for (let f = 0; f < n && !exportCancel; f++) {
      if (err) throw err;
      x.setTransform(k, 0, 0, k, 0, 0); draw(x, W, H, f / n, 1);
      const vf = new VideoFrame(c, { timestamp: Math.round(f * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(vf, { keyFrame: f % (fps * 2) === 0 }); vf.close();
      if (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 0));
      if (f % 4 === 0) { btn.textContent = `Exporting ${Math.round(f / n * 100)}%`; await new Promise(r => setTimeout(r, 0)); }
    }
    await enc.flush(); enc.close(); if (err) throw err;
    if (exportCancel) { toast('Export cancelled'); return; }
    muxer.finalize(); await save(slug() + '.mp4', new Blob([muxer.target.buffer], { type: 'video/mp4' }));
  } catch (e) { console.error(e); toast('The video couldn’t be encoded here. Try 1× size.'); }
  finally { ed.exporting = false; dirty = true; btn.textContent = 'Export'; btn.title = 'Export (E)'; }
}

/* ================================================================ keys and start */
document.addEventListener('keydown', e => {
  const typing = e.target.matches('textarea, input:not([type=range])');
  if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'l') { $('theme').click(); return; }
  if (e.key === 'Escape') { $('xp').hidden = true; return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); $(e.shiftKey ? 'redo' : 'undo').click(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'g') $('grid').click();
  else if (k === 'r') randomise();
  else if (k === 'e') openExport();
  else if (e.key === ' ' && st.anim !== 'Off' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlaying(!ed.playing); }
});
// Light or dark interface. It follows your system until you choose; the canvas colours are separate.
const ICONS = {
  sun: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="2.8"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/></svg>',
  moon: '<svg viewBox="0 0 16 16"><path d="M13.5 9.6A5.6 5.6 0 0 1 6.4 2.5a5.6 5.6 0 1 0 7.1 7.1z"/></svg>',
};
const isDark = () => getComputedStyle(document.documentElement).colorScheme.includes('dark');
function syncTheme() { const d = isDark(), b = $('theme'); b.innerHTML = d ? ICONS.sun : ICONS.moon; b.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode'); }
(() => { const u = store.get('typestudio-ui'); if (u === 'light' || u === 'dark') document.documentElement.dataset.ui = u; syncTheme(); })();
$('theme').addEventListener('click', () => { const next = isDark() ? 'light' : 'dark'; document.documentElement.dataset.ui = next; store.set('typestudio-ui', next); syncTheme(); toast(next === 'dark' ? 'Dark mode' : 'Light mode'); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);
new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
$('reset-all').addEventListener('click', () => {
  const text = st.text; clearTimeout(histT); pushHist(); st = { ...DEFAULT, text }; ed.t = 0;
  rebuild(); changed(); clearTimeout(histT); pushHist(); toast('Back to the original design. Undo brings yours back.');
});
rebuild(); setPlaying(ed.playing); pushHist();
(document.fonts?.ready || Promise.resolve()).then(() => { fit(); dirty = true; });
requestAnimationFrame(frame);
})();
