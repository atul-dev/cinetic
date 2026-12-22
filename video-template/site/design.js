// The design, shared by the website and make.mjs. One panel does everything: it opens as the whole screen,
// shrinks into a picture window, slides across to swap each message, then closes into the logo.
// Times are in frames, 60 to the second. The music runs at 120 beats a minute, so a beat is 30 frames.
export const FPS = 60, OPEN = 180, POINT = 180, CLOSE = 240;
export const SHAPES = { wide: [1920, 1080], vertical: [1080, 1920], square: [1080, 1080] };
export const ART = ['ripples', 'waves', 'growth', 'route', 'mosaic', 'sunrise', 'dots'];
export const LIMITS = { points: 5, brand: 28, opening: 60, point: 48, closing: 60, contact: 60, words: 10 };
const BOLD = 'VideoBold', MEDIUM = 'VideoMedium';

const clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, p) => a + (b - a) * p;
const go = (f, a, b) => { const p = clamp((f - a) / (b - a)), k = 2.15; return p ** k / (p ** k + (1 - p) ** k); }; // slow, fast, slow
const out = (f, a, b) => 1 - (1 - clamp((f - a) / (b - a))) ** 3;
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h ^ (h >>> 15)) >>> 0; };
const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- rules for one video
const plain = (s) => s.replace(/\*/g, '');
const initial = (s) => { s = plain(s).trim(); return (Intl.Segmenter ? [...new Intl.Segmenter().segment(s)][0].segment : [...s][0]).toUpperCase(); };
/** Returns what is wrong with a row, in words a person can act on. An empty list means it can be made. */
export function check(row) {
  const bad = [], need = (text, name, max) => {
    const t = (text ?? '').trim(), v = plain(t);
    if (!v.trim()) return `${name} is empty`;
    if ([...v].length > max) return `${name} is ${[...v].length} characters; the most is ${max}`;
    if (v.trim().split(/\s+/).length > LIMITS.words) return `${name} has more than ${LIMITS.words} words, too many to read in time`;
    if ((t.match(/\*/g) ?? []).length % 2) return `${name} has a single *; put one on each side of the words to highlight`;
    const odd = v.match(/[^\u0020-\u007e\u00a0-\u024f\u0900-\u097f\u2010-\u2022\u2026\u20ac\u20b9\u2122\u200c\u200d]/u);
    if (odd) return `${name} contains "${odd[0]}", which the font cannot draw (English, European and Hindi letters work; emoji do not)`;
  };
  const add = (x) => x && bad.push(x);
  add(need(row.brand, 'brand', LIMITS.brand)); add(need(row.opening, 'opening', LIMITS.opening));
  if (!row.points?.length) bad.push('point_1 is empty');
  if (row.points?.length > LIMITS.points) bad.push(`there are more than ${LIMITS.points} points`);
  row.points?.forEach((p, i) => add(need(p.text, `point_${i + 1}`, LIMITS.point)));
  for (const k of ['closing', 'contact']) if ((row[k] ?? '').trim()) add(need(row[k], k, LIMITS[k]));
  for (const k of ['color', 'accent']) if ((k === 'color' || row[k]) && !/^#[0-9a-f]{6}$/i.test(row[k] ?? '')) bad.push(`${k} should look like #1F6F54`);
  if (row.look && !['light', 'dark'].includes(row.look)) bad.push('look should be light or dark');
  return bad;
}

// ---------------------------------------------------------------- colour
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const blend = (a, b, p) => a.map((x, i) => mix(x, b[i], p));
const light = (c) => c.reduce((s, v, i) => s + [.2126, .7152, .0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), 0);
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => p - q); return (y + .05) / (x + .05); };
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;
const WHITE = [1, 1, 1], BLACK = [0, 0, 0];
/** Moves a colour toward black or white until it reads on the given background. */
function readable(c, on, ratio) {
  const end = contrast(BLACK, on) > contrast(WHITE, on) ? BLACK : WHITE;
  for (let i = 0; i <= 40; i++) { const q = blend(c, end, i / 40); if (contrast(q, on) >= ratio) return q; }
  return end;
}
function partner(c) { // a lively accent across the colour wheel, for when none is chosen
  const mx = Math.max(...c), mn = Math.min(...c), d = mx - mn; let h = 0;
  if (d) h = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  h = (h / 6 + .47) % 1; const l = .62, s = .8, q = l + s - l * s, p = 2 * l - q;
  return [h + 1 / 3, h, h - 1 / 3].map((t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; });
}
function palette(row) {
  const brand = rgb(row.color), accent = row.accent ? rgb(row.accent) : partner(brand), dark = row.look === 'dark';
  const deep = readable(blend(brand, BLACK, .25), WHITE, 11), paper = dark ? blend(deep, BLACK, .35) : blend(WHITE, brand, .055);
  const on = contrast(WHITE, brand) >= 3.4 ? WHITE : deep; let hiOn = readable(accent, brand, 3.4);
  const near = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) < .22; if (near(hiOn, on)) hiOn = on; // no half-visible emphasis
  return { brand, accent, deep, paper, on, hiOn, ink: dark ? WHITE : readable(deep, paper, 10), hi: readable(accent, paper, 3.1), small: readable(accent, paper, 4.5),
    grounds: (k) => [[brand, blend(brand, WHITE, .24), deep, accent], [deep, brand, blend(brand, WHITE, .4), accent], [blend(accent, WHITE, .12), blend(accent, WHITE, .5), brand, deep]][k % 3] };
}

// ---------------------------------------------------------------- drawing helpers
const disc = (c, x, y, r, col) => { if (r <= 0) return; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const box = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function round(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

/** A message fitted to a box. *Stars* mark highlighted words. Wraps to the largest size that fits. */
class Block {
  constructor(c, text, [x, y, w, h], { cap, floor, face = BOLD, lines = 3, lead = 1.16, centre = true }) {
    if (/[\u0900-\u097f]/.test(text)) lead = 1.42; // Hindi has marks above and below the letters
    let on = false; this.words = [];
    for (const raw of text.trim().split(/\s+/)) { const hi = on || raw.startsWith('*'); if ((raw.match(/\*/g) ?? []).length % 2) on = !on; if (plain(raw)) this.words.push([plain(raw), hi]); }
    c.font = `100px ${face}`; const unit = this.words.map(([t]) => c.measureText(t).width / 100), gap = .25, n = unit.length;
    const span = (a, b) => unit.slice(a, b).reduce((s, v) => s + v, 0) + gap * (b - a - 1), widest = (q) => Math.max(...q.slice(1).map((b, i) => span(q[i], b)));
    const splits = (from, k) => k === 1 ? [[n]] : Array.from({ length: n - from - k + 1 }, (_, i) => from + 1 + i).flatMap((b) => splits(b, k - 1).map((r) => [b, ...r]));
    let size = 0, cuts;
    for (let k = 1; k <= Math.min(lines, n); k++) {
      const q = splits(0, k).map((r) => [0, ...r]).reduce((a, b) => widest(b) < widest(a) ? b : a), s = Math.min(cap, w / widest(q), h / (k * lead));
      if (s > size * 1.06) [size, cuts] = [s, q];
    }
    Object.assign(this, { size, face, lead, fits: size >= floor, height: (cuts.length - 1) * size * lead }); this.top = y + (h - this.height) / 2; this.placed = [];
    for (let r = 0; r + 1 < cuts.length; r++) {
      let px = centre ? x + (w - span(cuts[r], cuts[r + 1]) * size) / 2 : x; const top = this.top + r * size * lead;
      for (let i = cuts[r]; i < cuts[r + 1]; i++) { this.placed.push([...this.words[i], px, top + size * (lead / 2 + .35), top]); px += (unit[i] + gap) * size; }
    }
  }
  draw(c, ink, hi, rise) {
    c.font = `${this.size}px ${this.face}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    this.placed.forEach(([t, h, x, y, top], i) => {
      const p = rise ? rise(i) : 1; if (p <= 0) return;
      c.fillStyle = css(h ? hi : ink); if (p >= 1) return c.fillText(t, x, y);
      c.save(); c.beginPath(); c.rect(x - this.size, top - .06 * this.size, 1e4, this.size * this.lead * 1.1); c.clip(); c.fillText(t, x, y + (1 - p) * this.size * 1.25); c.restore();
    });
  }
}

// ---------------------------------------------------------------- built-in pictures: (context, width, height, frame, colours, seed)
const art = {
  ripples(c, w, h, f, [bg, a, b, x], seed) {
    box(c, 0, 0, w, h, css(bg)); const s = Math.hypot(w, h) / 7, cx = w * [.12, .88][seed & 1], cy = h * .9, move = (f / 60 * .55) % 2;
    for (let i = 11; i >= -2; i--) disc(c, cx, cy, (i + move) * s, css([a, bg][((i % 2) + 2) % 2]));
    disc(c, cx, cy, s * 1.35, css(b)); disc(c, cx, cy, s * (.72 + .1 * Math.sin(f / 60 * Math.PI)), css(x));
  },
  waves(c, w, h, f, [bg, a, b, x], seed) {
    box(c, 0, 0, w, h, css(bg)); disc(c, w * [.72, .28][seed & 1], h * mix(.5, .22, out(f, 0, 110)), Math.min(w, h) * .13, css(blend(a, WHITE, .55)));
    [blend(bg, a, .6), a, x, b, blend(b, BLACK, .3)].forEach((col, i) => {
      const base = h * (.36 + .135 * i) + h * .3 * (1 - out(f, i * 5, i * 5 + 50)); c.fillStyle = css(col); c.beginPath(); c.moveTo(0, h);
      for (let q = 0; q <= 40; q++) c.lineTo(q / 40 * w, base + h * (.05 + .006 * i) * Math.sin(q / 40 * (5.2 - .5 * i) + f / 60 * (1.5 + .25 * i) * (-1) ** i + i * 1.7 + seed % 97));
      c.lineTo(w, h); c.fill();
    });
  },
  growth(c, w, h, f, [bg, a, b, x]) {
    box(c, 0, 0, w, h, css(bg)); const n = 6, pad = w * .1, g = (w - 2 * pad) / n;
    for (let j = 1; j < 5; j++) box(c, pad, h * (.9 - .18 * j), w - 2 * pad, 2, css(a, .5));
    [.18, .27, .24, .42, .55, .74].forEach((v, i) => {
      const up = h * (v * out(f, 4 + i * 7, 48 + i * 7) + .02 * Math.sin(f / 60 * 2.2 + i) * out(f, 60, 100)); if (up < 1) return;
      round(c, pad + g * (i + .1), h * .9 - up, g * .8, up, g * .16); c.fillStyle = css(i === n - 1 ? x : light(bg) < .3 ? blend(a, WHITE, .12 * i) : blend(a, b, .15 * i)); c.fill();
    });
  },
  route(c, w, h, f, [bg, a, b, x], seed) {
    box(c, 0, 0, w, h, css(bg)); const s = Math.min(w, h) / 6, W = Math.min(w, h) * .05, dx = f * .25 % s;
    for (let i = 0; i <= w / s + 1; i++) box(c, i * s - dx, 0, 2, h, css(a, .28));
    for (let i = 0; i <= h / s; i++) box(c, 0, i * s, w, 2, css(a, .28));
    const P = [[.1, .84], [.36, .66], [.3, .4], [.62, .46], [.88, .16]].map(([u, v]) => [(seed & 1 ? 1 - u : u) * w, v * h]), line = [];
    for (let i = 0; i < 4; i++) for (let q = 0; q < 30; q++) {
      const t = q / 30, [p0, p1, p2, p3] = [P[Math.max(i - 1, 0)], P[i], P[i + 1], P[Math.min(i + 2, 4)]];
      line.push([0, 1].map((k) => (1 - t) ** 3 * p1[k] + 3 * (1 - t) ** 2 * t * (p1[k] + (p2[k] - p0[k]) / 5) + 3 * (1 - t) * t * t * (p2[k] - (p3[k] - p1[k]) / 5) + t ** 3 * p2[k]));
    }
    line.push(P[4]); c.lineCap = c.lineJoin = 'round'; c.lineWidth = W;
    const stroke = (upto, col) => { const e = upto * (line.length - 1); c.strokeStyle = css(col); c.beginPath(); c.moveTo(...line[0]); for (let i = 1; i <= e; i++) c.lineTo(...line[i]); const i = Math.floor(e), r = e - i; if (r > 0) c.lineTo(mix(line[i][0], line[i + 1][0], r), mix(line[i][1], line[i + 1][1], r)); c.stroke(); };
    stroke(1, blend(bg, a, .45)); const p = go(f, 0, 118); if (p > 0) stroke(p, x);
    P.forEach(([u, v], i) => { const q = out(p * 100, i * 25 - 2, i * 25 + 12); disc(c, u, v, W * .95, css(blend(bg, a, .45))); disc(c, u, v, W * 1.5 * q, css(WHITE)); disc(c, u, v, W * .8 * q, css(b)); });
  },
  mosaic(c, w, h, f, [bg, a, b, x], seed) {
    box(c, 0, 0, w, h, css(bg)); const s = Math.min(w, h) / 4, nx = Math.ceil(w / s - .01), ny = Math.ceil(h / s - .01), ox = (w - nx * s) / 2, oy = (h - ny * s) / 2, r = random(seed);
    const cols = [a, b, x, blend(bg, a, .5), blend(bg, b, .5)].map((q) => css(q));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const kind = Math.floor(r() * 4), col = cols[Math.floor(r() * 5)], two = r() < .34; let turn = kind; for (const t of [6, 66, 126]) turn += go(f, t + (i + j) * 4, t + (i + j) * 4 + 26);
      c.save(); c.beginPath(); c.rect(ox + i * s, oy + j * s, s, s); c.clip(); c.translate(ox + (i + .5) * s, oy + (j + .5) * s); c.rotate(turn * Math.PI / 2);
      if (two) { disc(c, -s / 2, 0, s / 2, col); disc(c, s / 2, 0, s / 2, col); } else disc(c, -s / 2, -s / 2, s, col); c.restore();
    }
  },
  sunrise(c, w, h, f, [bg, a, b, x], seed) {
    box(c, 0, 0, w, h, css(bg)); const r = Math.min(w, h) * .27, sx = w * [.6, .4][seed & 1], sy = mix(h * .85, h * .4, out(f, 0, 120));
    for (const i of [3, 2, 1]) disc(c, sx, sy, r * (1 + .36 * i + .03 * Math.sin(f / 60 * 2.5 - i)), css(a, .2)); disc(c, sx, sy, r, css(x));
    [blend(bg, b, .35), blend(bg, b, .68), b].forEach((col, i) => {
      c.fillStyle = css(col); c.beginPath(); c.moveTo(0, h);
      for (let q = 0; q <= 40; q++) { const v = q / 40 * (2.6 + i) + seed % 7 + i * 2.1 + f / 60 * .16 * (i + 1); c.lineTo(q / 40 * w, h * (.62 + .115 * i) - h * .075 * (Math.sin(v) + .45 * Math.sin(2.3 * v))); }
      c.lineTo(w, h); c.fill();
    });
  },
  dots(c, w, h, f, [bg, a, , x], seed) {
    box(c, 0, 0, w, h, css(bg)); const m = Math.min(w, h), s = m / 11, cx = w * [.3, .7][seed & 1], cy = h * .42;
    for (let j = 0; j <= h / s + 1; j++) for (let i = 0; i <= w / s + 1; i++) {
      const u = (i + .5 * (j & 1)) * s, v = j * s, d = Math.hypot(u - cx, v - cy) / m, z = .5 + .5 * Math.sin(d * 9 - f / 60 * 3.6);
      disc(c, u, v, s * (.1 + .36 * z * out(f, d * 34 - 14, d * 34 + 16)), css(d < .27 ? x : a));
    }
  },
};
/** The chosen colours, for the page around the preview. */
export function theme(row) { const p = palette({ ...row, look: 'light' }); return { deep: css(p.deep), main: css(p.brand), paper: css(p.paper), ink: css(p.ink), on: css(contrast(WHITE, p.brand) >= 4.5 ? WHITE : contrast(p.deep, p.brand) >= 4.5 ? p.deep : BLACK) }; }
/** Draws one built-in picture, for thumbnails. */
export const thumbnail = (c, name, w, h, frame, row, k = 0) => art[name](c, w, h, frame, palette(row).grounds(k), hash(name));

// ---------------------------------------------------------------- pictures people supply
/** Copies a photo at the size the film needs. Redrawing also drops everything but the pixels, such as location data. */
export function readPhoto(image, canvas) {
  const k = Math.min(1, 1500 / Math.min(image.width, image.height), 2600 / Math.max(image.width, image.height)), out = canvas(Math.max(1, Math.round(image.width * k)), Math.max(1, Math.round(image.height * k)));
  out.getContext('2d').drawImage(image, 0, 0, out.width, out.height); return out;
}
/** Trims empty edges from a logo, and finds out whether it fills its own background and whether it is light. */
export function readLogo(image, canvas) {
  const k = Math.min(1, 1200 / Math.max(image.width, image.height)), w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k)), a = canvas(w, h), c = a.getContext('2d');
  c.drawImage(image, 0, 0, w, h); const d = c.getImageData(0, 0, w, h).data; let [l, t, r, b, sum, n, solid] = [w, h, -1, -1, 0, 0, true];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i + 3] < 250) solid = false; if (d[i + 3] < 12) continue;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); if (d[i + 3] > 128) { sum += light([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]); n++; }
  }
  if (r < 0) return null; if (solid) return { image: a, solid, light: false };
  const o = canvas(r - l + 1, b - t + 1); o.getContext('2d').drawImage(a, l, t, o.width, o.height, 0, 0, o.width, o.height); return { image: o, solid, light: sum / n > .55 };
}

// ---------------------------------------------------------------- the film
/**
 * row: { file, brand, opening, points: [{ text, picture }], closing, contact, color, accent, look, logo }.
 * picture is a name from ART or a drawable image; logo is { image, solid, light } or nothing.
 * canvas(w, h) returns a blank canvas. frame(ctx, f) draws one instant at fractional frame f.
 */
export class Film {
  constructor(row, shape, canvas) {
    [this.W, this.H] = SHAPES[shape]; const { W, H } = this, wide = this.wide = shape === 'wide', c = canvas(8, 8).getContext('2d'), n = row.points.length;
    Object.assign(this, { row, shape, canvas, n, pal: palette(row), seed: hash(row.brand + row.opening), end: OPEN + POINT * n }); this.frames = this.end + CLOSE; this.seconds = this.frames / FPS;
    this.starts = row.points.map((_, i) => OPEN + POINT * i); const flip = wide ? (this.seed >> 3) & 1 : 0;
    // [panel, message box]. Each message box lies inside the panel's other position, so the panel itself hides every swap.
    const spots = { wide: [[[940, 120, 880, 840], [110, 200, 750, 680]], [[100, 120, 880, 840], [1060, 200, 750, 680]]],
      vertical: [[[70, 690, 940, 920], [90, 250, 900, 400]], [[70, 230, 940, 920], [90, 1190, 900, 380]]],
      square: [[[60, 400, 960, 620], [80, 80, 920, 280]], [[60, 60, 960, 620], [80, 720, 920, 280]]] }[shape];
    this.spots = row.points.map((_, i) => spots[(i + flip) % 2]);
    const t = { wide: [104, 54, 4], vertical: [112, 58, 3], square: [92, 46, 3] }[shape], o = { wide: [168, 80, 1560, 640, 3], vertical: [158, 74, 920, 900, 5], square: [136, 62, 900, 640, 4] }[shape];
    this.blocks = row.points.map((p, i) => new Block(c, p.text, this.spots[i][1], { cap: t[0], floor: t[1], lines: t[2], centre: !wide }));
    this.opening = new Block(c, row.opening, [(W - o[2]) / 2, (H - o[3]) / 2 + 24, o[2], o[3]], { cap: o[0], floor: o[1], lines: o[4], lead: 1.12 });
    this.byline = new Block(c, row.brand, [W * .1, this.opening.top - 108, W * .8, 54], { cap: 46, floor: 24, face: MEDIUM, lines: 1 });
    this.quiet = ['mosaic', 'dots', 'ripples'][this.seed % 3]; this.closing(c);
    this.tooLong = [...(this.opening.fits ? [] : ['opening']), ...this.blocks.flatMap((b, i) => b.fits ? [] : [`point_${i + 1}`]), ...this.tail.flatMap((q) => q.block.fits ? [] : [q.name])];
  }
  closing(c) {
    const { W, H, row, wide } = this, L = row.logo, parts = []; let w = wide ? 230 : 250, h = w, named = true;
    if (L) { const r = L.image.width / L.image.height; named = r < 2; if (r > 1.25) { w = Math.min(h * .92 * r, W * .62); h = L.solid ? w / r : Math.max(h * .74, w / r * 1.3); } }
    if (named) parts.push(['brand', row.brand, wide ? 118 : 112, 50, BOLD, 1, 30]);
    if (row.closing?.trim()) parts.push(['closing', row.closing, 66, 38, MEDIUM, 2, named ? 24 : 54]);
    if (row.contact?.trim()) parts.push(['contact', row.contact, 62, 34, BOLD, 2, 44]);
    let y = 0; this.tail = parts.map(([name, text, cap, floor, face, lines, gap], i) => {
      const fit = { cap, floor, face, lines }, tall = new Block(c, text, [0, 0, W * .84, 1e4], fit).height; y += gap; const at = y; y += tall;
      return { name, text, fit, tall, at, from: name === 'contact' ? 90 : name === 'brand' ? 44 : 62 };
    });
    const top = (H - h - y) / 2 - H * .02; this.mark = [(W - w) / 2, top, w, h];
    for (const q of this.tail) q.block = new Block(c, q.text, [W * .08, top + h + q.at, W * .84, q.tall], q.fit);
  }
  /** The panel's left, top, right and bottom. The leading edge leaves first, so the panel stretches as it travels. */
  panel(f) {
    const edges = ([x, y, w, h]) => [x, y, x + w, y + h], to = (a, b, p) => a.map((v, i) => mix(v, b[i], Array.isArray(p) ? p[i] : p)), full = [0, 0, this.W, this.H], j = this.wide ? 0 : 1; let cur = full;
    this.starts.forEach((s, i) => {
      const next = edges(this.spots[i][0]); if (!i) { cur = to(cur, next, go(f, s - 10, s + 24)); return; }
      const lead = go(f, s - 15, s + 15), trail = go(f, s - 7, s + 25), q = [lead, lead, lead, lead], back = next[j] < edges(this.spots[i - 1][0])[j]; q[j] = back ? lead : trail; q[j + 2] = back ? trail : lead; cur = to(cur, next, q);
    });
    return to(to(cur, full, go(f, this.end - 14, this.end + 12)), edges(this.mark), go(f, this.end + 14, this.end + 50));
  }
  /** What the panel shows: -1 the opening, 0 and up the points, n the logo. */
  content(c, i, w, h, f) {
    const { pal, row, W, H, end } = this;
    if (i < 0) {
      const b = pal.brand; art[this.quiet](c, w, h, f, [b, blend(b, WHITE, .09), blend(b, BLACK, .12), blend(b, WHITE, .05)], this.seed);
      const s = Math.max(w / W, h / H), step = Math.min(8, 74 / this.opening.placed.length); c.save(); c.translate(w / 2, h / 2); c.scale(s, s); c.translate(-W / 2, -H / 2);
      this.byline.draw(c, pal.on, pal.on, () => out(f, 2, 16)); this.opening.draw(c, pal.on, pal.hiOn, (k) => out(f, 8 + k * step, 26 + k * step)); c.restore(); return;
    }
    if (i === this.n) {
      box(c, 0, 0, w, h, css(pal.brand)); const L = row.logo;
      if (!L) { const t = initial(row.brand), size = Math.min(w, h) * .68; c.font = `${size}px ${BOLD}`; c.textAlign = 'left'; const m = c.measureText(t); c.fillStyle = css(pal.on, out(f, end - 4, end + 24)); c.fillText(t, w / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); return; }
      const a = out(f, end + 14, end + 36), k = L.solid ? Math.max(w / L.image.width, h / L.image.height) : Math.min(w / L.image.width, h / L.image.height) * .74, x = k * L.image.width, y = k * L.image.height;
      box(c, 0, 0, w, h, css(L.light ? pal.deep : WHITE, a)); c.save(); c.globalAlpha = a; c.drawImage(L.image, (w - x) / 2, (h - y) / 2, x, y); c.restore(); return;
    }
    const pic = row.points[i].picture, g = f - this.starts[i] + 6;
    if (typeof pic === 'string') { art[pic](c, w, h, Math.max(g, 0), pal.grounds(i + this.seed % 3), this.seed + i); return; }
    const k = Math.max(w / pic.width, h / pic.height) * mix(1.1, 1, out(g, 0, 210)); c.drawImage(pic, (w - k * pic.width) / 2, (h - k * pic.height) / 2, k * pic.width, k * pic.height);
  }
  instant(c, f) {
    const { W, H, pal, n, end } = this; c.save(); box(c, 0, 0, W, H, css(pal.paper));
    this.starts.forEach((s, i) => { if (f >= s - 12 && f < s + POINT + 13) this.blocks[i].draw(c, pal.ink, pal.hi); }); // messages lie still; the panel covers and uncovers them
    for (const q of this.tail) if (f >= end + q.from) q.block.draw(c, q.name === 'contact' ? pal.small : pal.ink, pal.hi, () => out(f, end + q.from, end + q.from + 20));
    const [l, t, r, b] = this.panel(f), w = r - l, h = b - t, full = clamp((Math.min(w / W, h / H) - .9) * 10); round(c, l, t, w, h, mix(Math.min(44, .22 * Math.min(w, h)), 0, full)); c.clip(); c.translate(l, t);
    const marks = [...this.starts, end], i = marks.filter((s) => f >= s - 12).length - 1, q = i < 0 ? 1 : go(f, marks[i] - 12, marks[i] + (i < n ? 16 : 8));
    if (q >= 1) this.content(c, i, w, h, f);
    else { // the next picture pushes the last one out from the panel's trailing side
      const j = this.wide ? 0 : 1, size = j ? h : w, d = i > 0 && i < n && this.spots[i][0][j] > this.spots[i - 1][0][j] ? -1 : 1;
      for (const [k, off] of [[i - 1, -d * q * size * .45], [i, d * (1 - q) * size]]) { c.save(); c.translate(j ? 0 : off, j ? off : 0); c.beginPath(); c.rect(0, 0, w, h); c.clip(); this.content(c, k, w, h, f); c.restore(); }
    }
    c.restore();
  }
  /** One finished frame. Fast panel moves are averaged over several instants, like a camera shutter. */
  frame(c, f, blur = true) {
    const a = this.panel(f - .5), b = this.panel(f + .5), v = Math.max(...a.map((x, i) => Math.abs(x - b[i]))), n = blur && v > 3 ? Math.min(8, Math.ceil(v / 14)) : 1;
    if (n === 1) return this.instant(c, f);
    this.scratch ??= this.canvas(this.W, this.H); const s = this.scratch.getContext('2d');
    for (let k = 0; k < n; k++) { this.instant(s, f + .42 * ((k + .5) / n - .5)); c.save(); c.globalAlpha = 1 / (k + 1); c.drawImage(this.scratch, 0, 0); c.restore(); }
  }
}
