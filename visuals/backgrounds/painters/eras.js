// Type B backgrounds: no scene. An era is felt through palette and texture,
// with at most a few small details at the edges.

import { mix, shade, dither } from "../pixels.js";
import { WHITE, edges, inCenter } from "./frame.js";

/** Random spots outside the empty middle, at least `pad` pixels from it. */
function edgeSpots(W, H, rand, count, pad = 0) {
  const e = edges(W, H);
  const spots = [];
  for (let tries = 0; spots.length < count && tries < count * 40; tries++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() * H);
    if (x >= e.left - pad && x < e.right + pad && y >= e.top - pad && y < e.bottom + pad) continue;
    if (spots.some(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) < 10)) continue;
    spots.push([x, y]);
  }
  return spots;
}

// —— Gen Z: Y2K pastel gradient in dithered bands, sparkles ——

const SPARKLE = [
  "..s..",
  "..s..",
  "ssWss",
  "..s..",
  "..s..",
];
const TWINKLE = [
  ".s.",
  "sWs",
  ".s.",
];

export function paintGenZ(b, pal, rand) {
  const { w: W, h: H } = b;
  const lilac = pal.lilac;
  const blue = pal["baby blue"];
  const pink = pal.pink;
  const mint = pal.mint;
  b.bands(0, H, [lilac, pink, blue, mint], { seam: 0.6 });

  b.detail(() => {
    for (const [x, y] of edgeSpots(W, H, rand, Math.round((W * H) / 600), 3)) {
      const big = rand() < 0.35;
      const s = mix(WHITE, lilac, 0.25);
      b.sprite(x - (big ? 2 : 1), y - (big ? 2 : 1), big ? SPARKLE : TWINKLE, { s, W: WHITE });
    }
    // Loose single-pixel glitter.
    for (const [x, y] of edgeSpots(W, H, rand, Math.round((W * H) / 450), 1)) b.px(x, y, mix(WHITE, pink, 0.3));
  });
}

// —— Millennial: early-2000s web, glossy bevel stripes, scanlines ——

function glossBar(b, y0, h, c, { flip = false } = {}) {
  const { w: W } = b;
  const half = Math.ceil(h / 2);
  // Top half shiny, bottom half the base color: the classic glossy button.
  b.bands(y0, y0 + half, [mix(c.blue, WHITE, 0.55), mix(c.blue, WHITE, 0.35)]);
  b.rect(0, y0 + half, W, h - half, c.blue);
  b.hline(0, W - 1, y0 + h - 2, mix(c.blue, WHITE, 0.15));
  b.hline(0, W - 1, flip ? y0 + h - 1 : y0, mix(c.blue, WHITE, 0.75));
  b.hline(0, W - 1, flip ? y0 : y0 + h - 1, shade(c.blue, -0.3));
  // Lime pinline just inside the frame.
  b.hline(0, W - 1, flip ? y0 - 2 : y0 + h + 1, c.lime);
}

function orb(b, cx, cy, r, color) {
  b.disc(cx, cy, r + 1, shade(color, -0.35));
  b.disc(cx, cy, r, color);
  b.disc(cx, cy + 1, r - 2, mix(color, WHITE, 0.2));
  b.rect(cx - Math.ceil(r / 2), cy - r + 1, Math.max(2, r - 1), 2, mix(color, WHITE, 0.75));
  b.px(cx - Math.ceil(r / 2) - 1, cy - r + 3, mix(color, WHITE, 0.6));
}

export function paintMillennial(b, pal) {
  const { w: W, h: H } = b;
  const c = { blue: pal["web blue"], silver: pal.silver, lime: pal.lime, white: pal.white };
  const e = edges(W, H);

  // Silver-white page with faint diagonal pinstripes.
  b.bands(0, H, [mix(c.white, c.silver, 0.15), c.white, mix(c.white, c.silver, 0.2)]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) if ((x + y) % 6 === 0) b.px(x, y, mix(c.white, c.silver, 0.32));
  }
  // Faint scanlines: every other row a touch darker.
  for (let y = 1; y < H; y += 2) {
    for (let x = 0; x < W; x++) if ((x + y) % 6 !== 0) b.px(x, y, mix(c.white, c.silver, 0.1));
  }

  b.detail(() => {
    const barH = Math.max(6, Math.min(e.top - 4, Math.round(H * 0.11)));
    glossBar(b, 0, barH, c);
    const lowH = Math.max(5, Math.round(barH * 0.8));
    glossBar(b, H - lowH, lowH, c, { flip: true });

    // A pair of glossy orbs tucked into opposite corners.
    const r = Math.max(4, Math.round(Math.min(W, H) * 0.06));
    orb(b, Math.min(e.left - r - 3, r + 5), H - lowH - r - 6, r, c.lime);
    orb(b, Math.max(e.right + r + 2, W - r - 6), barH + r + 6, r, c.blue);
    orb(b, Math.max(e.right + r + 2, W - r - 6) - r - 4, barH + 2 * r + 9, Math.max(2, r - 2), c.silver);
  });
}

// —— Gen X: 80s/90s geometric confetti, light VHS noise ——

const CONFETTI = [
  // Filled triangle
  ["...c...", "..ccc..", ".ccccc.", "ccccccc"],
  // Ring
  [".ccc.", "c...c", "c...c", "c...c", ".ccc."],
  // Squiggle
  ["c...c...c", ".c.c.c.c.", "..c...c.."],
  // Plus
  ["..c..", "..c..", "ccccc", "..c..", "..c.."],
  // Dot grid
  ["c.c.c", ".....", "c.c.c"],
  // Bar
  ["cccccc", "cccccc"],
  // Half circle
  ["..ccc..", ".ccccc.", "ccccccc"],
];

export function paintGenX(b, pal, rand) {
  const { w: W, h: H } = b;
  const { teal, magenta, mustard, charcoal } = pal;
  const base = mix(mustard, WHITE, 0.78);
  b.bands(0, H, [mix(teal, WHITE, 0.82), base, mix(magenta, WHITE, 0.84)], { seam: 0.7 });

  // VHS: a soft tracking band near the bottom and a few faint streaks.
  const trackY = Math.round(H * 0.9);
  for (let y = trackY; y < Math.min(H, trackY + 4); y++) {
    for (let x = 0; x < W; x++) if (rand() < 0.45) b.px(x, y, mix(base, charcoal, 0.12));
  }
  const e = edges(W, H);
  for (let i = 0; i < 4; i++) {
    const y = i % 2 ? Math.floor(rand() * e.top) : e.bottom + Math.floor(rand() * (H - e.bottom));
    const x0 = Math.floor(rand() * W * 0.5);
    b.hline(x0, Math.min(W - 1, x0 + 10 + Math.floor(rand() * W * 0.4)), y, mix(base, WHITE, 0.5));
  }
  for (let i = 0; i < (W * H) / 60; i++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() * H);
    b.px(x, y, mix(base, charcoal, 0.08));
  }

  b.detail(() => {
    const colors = [teal, magenta, mustard, charcoal];
    const spots = edgeSpots(W, H, rand, Math.round((W * H) / 460), 5);
    spots.forEach(([x, y], i) => {
      const shape = CONFETTI[Math.floor(rand() * CONFETTI.length)];
      const sw = Math.max(...shape.map((r) => r.length));
      const sh = shape.length;
      const sx = x - Math.floor(sw / 2);
      const sy = y - Math.floor(sh / 2);
      // Never let a shape reach into the middle of the frame.
      for (let yy = sy; yy < sy + sh; yy++) for (let xx = sx; xx < sx + sw; xx++) if (inCenter(W, H, xx, yy)) return;
      b.sprite(sx, sy, shape, { c: colors[i % colors.length] }, { flip: rand() < 0.5 });
    });
  });
}

// —— Boomer: warm 70s stripes, wood-grain paneling ——

export function paintBoomer(b, pal, rand) {
  const { w: W, h: H } = b;
  const orange = pal["burnt orange"];
  const brown = pal.brown;
  const gold = pal["harvest gold"];
  const cream = pal.cream;
  const e = edges(W, H);
  const panelY = Math.max(e.bottom, Math.round(H * 0.8));

  b.bands(0, panelY, [mix(cream, gold, 0.12), cream]);

  b.detail(() => {
    // Four stripes hugging the top and left edges with a rounded corner.
    const m = Math.max(3, Math.round(Math.min(W, H) * 0.05));
    const sw = Math.max(2, Math.round(Math.min(W, H) * 0.03));
    const stripes = [brown, orange, gold, mix(gold, cream, 0.5)];
    const T = stripes.length * sw;
    const R = Math.max(T + 4, Math.round(Math.min(W, H) * 0.2));
    const cx = m + R;
    const cy = m + R;
    for (let y = 0; y < panelY; y++) {
      for (let x = 0; x < W; x++) {
        let r;
        if (x < cx && y < cy) r = Math.hypot(x - cx + 0.5, y - cy + 0.5);
        else if (y < cy) r = cy - y;
        else if (x < cx) r = cx - x;
        else continue;
        const k = Math.floor((R - r) / sw);
        if (k >= 0 && k < stripes.length) b.px(x, y, stripes[k]);
      }
    }

    // Wood paneling along the bottom: chair rail, grooves, grain.
    const wood = mix(brown, gold, 0.3);
    b.rect(0, panelY, W, H - panelY, wood);
    b.rect(0, panelY, W, 2, shade(brown, -0.2));
    b.hline(0, W - 1, panelY, mix(brown, cream, 0.35));
    const grain = shade(wood, -0.14);
    const panelW = 11;
    for (let x0 = 0; x0 < W; x0 += panelW) {
      b.vline(x0, panelY + 2, H - 1, shade(brown, -0.3));
      b.vline(x0 + 1, panelY + 2, H - 1, mix(wood, cream, 0.25));
      const lines = 2 + Math.floor(rand() * 2);
      for (let i = 0; i < lines; i++) {
        const gx = x0 + 3 + Math.floor(rand() * (panelW - 5));
        const phase = rand() * 6;
        for (let y = panelY + 3; y < H; y++) b.px(gx + Math.round(Math.sin(y / 3 + phase) * 0.8), y, grain);
      }
      // An occasional knot.
      if (rand() < 0.3) {
        const ky = panelY + 4 + Math.floor(rand() * Math.max(1, H - panelY - 6));
        b.rect(x0 + 4, ky, 2, 2, shade(wood, -0.3));
      }
    }
  });
}
