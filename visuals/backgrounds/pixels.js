// Pixel buffer and color helpers for the background painters.
//
// Painters draw into a small buffer (one entry per art pixel) instead of a
// canvas, so the same code runs in the browser and in tests. Every write is
// either backdrop (flat fills, dithered bands, faint textures) or detail
// (props and scenery). Detail is tracked in `mask`, which lets a test check
// that the middle of the frame stays empty.

const hexCache = new Map();

/** "#9C6B5A" → [156, 107, 90] */
export function rgb(hex) {
  let v = hexCache.get(hex);
  if (!v) {
    const n = Number.parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    hexCache.set(hex, v);
  }
  return v;
}

const toHex = (r, g, b) =>
  "#" + [r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("");

/** Blend two colors; t = 0 gives a, t = 1 gives b. */
export function mix(a, b, t) {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return toHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** Lighten (amt > 0) toward white or darken (amt < 0) toward a warm near-black. */
export function shade(hex, amt) {
  return amt >= 0 ? mix(hex, "#ffffff", amt) : mix(hex, "#1a1418", -amt);
}

/**
 * Add `steps` in-between shades between each pair of colors, for a stepped
 * gradient: more bands, each a small change, like a 16-bit sky.
 */
export function ramp(colors, steps) {
  const out = [];
  colors.forEach((c, i) => {
    out.push(c);
    if (i < colors.length - 1) for (let s = 1; s <= steps; s++) out.push(mix(c, colors[i + 1], s / (steps + 1)));
  });
  return out;
}

/** Relative luminance, 0–1. */
export function luma(hex) {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Small deterministic PRNG, so a background looks the same on every load. */
export function rng(seed) {
  let s = typeof seed === "string" ? [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) : seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 4×4 ordered-dither thresholds, 0–15.
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** True if a pixel at (x, y) should take the second color at blend t (0–1). */
export const dither = (x, y, t) => t * 16 > BAYER[y & 3][x & 3] + 0.5;

export function createBuffer(w, h) {
  const data = new Uint32Array(w * h);
  const mask = new Uint8Array(w * h);
  let detail = false;

  const pack = (hex) => {
    const [r, g, b] = rgb(hex);
    return (255 << 24) | (b << 16) | (g << 8) | r;
  };

  const buf = {
    w,
    h,
    data,
    mask,

    /** Everything drawn inside `fn` counts as detail (props, scenery). */
    detail(fn) {
      const was = detail;
      detail = true;
      try {
        fn();
      } finally {
        detail = was;
      }
    },

    px(x, y, color) {
      x |= 0;
      y |= 0;
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = y * w + x;
      data[i] = pack(color);
      if (detail) mask[i] = 1;
    },

    rect(x, y, rw, rh, color) {
      for (let yy = Math.max(0, y | 0); yy < Math.min(h, (y | 0) + rh); yy++) {
        for (let xx = Math.max(0, x | 0); xx < Math.min(w, (x | 0) + rw); xx++) buf.px(xx, yy, color);
      }
    },

    fill(color) {
      buf.rect(0, 0, w, h, color);
    },

    hline(x0, x1, y, color) {
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) buf.px(x, y, color);
    },

    vline(x, y0, y1, color) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) buf.px(x, y, color);
    },

    /** Straight pixel line (Bresenham). */
    line(x0, y0, x1, y1, color) {
      x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1;
      const sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        buf.px(x0, y0, color);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },

    /** Filled circle. */
    disc(cx, cy, r, color) {
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          if (x * x + y * y <= r * r + r * 0.6) buf.px(cx + x, cy + y, color);
        }
      }
    },

    /** Filled ellipse. */
    oval(cx, cy, rx, ry, color) {
      for (let y = -ry; y <= ry; y++) {
        for (let x = -rx; x <= rx; x++) {
          if ((x * x) / (rx * rx + 0.3) + (y * y) / (ry * ry + 0.3) <= 1) buf.px(cx + x, cy + y, color);
        }
      }
    },

    /** Blend toward `color` over a rectangle with ordered dither, at strength t. */
    glaze(x, y, rw, rh, color, t) {
      for (let yy = y; yy < y + rh; yy++) {
        for (let xx = x; xx < x + rw; xx++) if (dither(xx, yy, t)) buf.px(xx, yy, color);
      }
    },

    /**
     * Vertical bands, top to bottom, from y0 to y1. Each color holds solid for
     * most of its band, with a short ordered-dither seam into the next, so the
     * result reads as pixel bands, not a smooth gradient. A seam is `seam` of
     * a band, but never more than `maxSeam` art pixels, so full-screen bands
     * don't turn into wide checkerboards.
     */
    bands(y0, y1, colors, { x0 = 0, x1 = w, seam = 0.45, maxSeam = 6 } = {}) {
      const n = colors.length;
      if (n === 1) return buf.rect(x0, y0, x1 - x0, y1 - y0, colors[0]);
      const blend = seamBlend(y1 - y0, n, seam, maxSeam);
      for (let y = y0; y < y1; y++) {
        const [i, k] = blend(y - y0);
        for (let x = x0; x < x1; x++) buf.px(x, y, dither(x, y, k) ? colors[i + 1] : colors[i]);
      }
    },

    /** Same as `bands`, left to right. */
    columns(x0, x1, colors, { y0 = 0, y1 = h, seam = 0.45, maxSeam = 6 } = {}) {
      const blend = seamBlend(x1 - x0, colors.length, seam, maxSeam);
      for (let x = x0; x < x1; x++) {
        const [i, k] = blend(x - x0);
        for (let y = y0; y < y1; y++) buf.px(x, y, dither(x, y, k) ? colors[i + 1] : colors[i]);
      }
    },

    /**
     * Draw a sprite from text rows. Each character is looked up in `key`;
     * "." and " " are transparent. `flip` mirrors it left-right.
     */
    sprite(x, y, rows, key, { flip = false } = {}) {
      const sw = Math.max(...rows.map((r) => r.length));
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          const ch = row[rx];
          if (ch === "." || ch === " ") continue;
          const color = key[ch];
          if (!color) continue;
          buf.px(x + (flip ? sw - 1 - rx : rx), y + ry, color);
        }
      });
    },

    /** RGBA bytes for an ImageData. */
    bytes() {
      return new Uint8ClampedArray(data.buffer);
    },
  };
  return buf;
}

/**
 * For a run of `span` pixels split into n colors: at offset d, which color
 * pair applies and how far to blend into the second (0–1).
 */
function seamBlend(span, n, seam, maxSeam) {
  const step = span / (n - 1);
  const frac = Math.min(seam, maxSeam / step);
  const lo = 0.5 - frac / 2;
  return (d) => {
    const t = ((d + 0.5) / span) * (n - 1);
    const i = Math.min(n - 2, Math.floor(t));
    const k = Math.min(1, Math.max(0, (t - i - lo) / frac));
    return [i, k];
  };
}

/** Width and height of a text sprite. */
export const spriteSize = (rows) => ({ w: Math.max(...rows.map((r) => r.length)), h: rows.length });
