// Type A (and D) backgrounds: one recognizable setting, props at the edges.

import { mix, shade, spriteSize, ramp } from "../pixels.js";
import { WHITE, edges, clamp } from "./frame.js";

// —— New York: brownstone street corner, late afternoon ——

// Side view, facing right. k outline, h roof shine, g glass, y body,
// Y lower body, L tail light, l headlight.
const CAB = [
  "........kkkkkkkkkk........",
  ".......khhhhhhhhhhk.......",
  "......kgggkggggggggk......",
  ".....kggggkgggggggggk.....",
  ".kkkkkyyyykyyyyyyyyykkkk..",
  "khhhhhhhhhhhhhhhhhhhhhhhk.",
  "kLyyyyyyyyykyyyyyyyyyyyyyk",
  "kyyyyyyyyyykyyyyyyyyyyyyll",
  "kYYYYYYYYYYYYYYYYYYYYYYYYk",
  ".kkkkkkkkkkkkkkkkkkkkkkkk.",
];

const WHEEL = [
  ".kkk.",
  "kkrkk",
  "krrrk",
  "kkrkk",
  ".kkk.",
];

// Striped umbrella over a steel cart. a/b umbrella stripes, m lid,
// s steel, S steel shadow, y trim band, w wheel hub.
const CART = [
  ".....kkkkkkkk.....",
  "...kkaabbaabbkk...",
  "..kaabbaabbaabbk..",
  ".kaabbaabbaabbaak.",
  "kkkkkkkkkkkkkkkkkk",
  "........kk........",
  "........kk........",
  "........kk........",
  ".kkkkkkkkkkkkkkkk.",
  ".kmmmmmmmmmmmmmmk.",
  ".kssssssssssssssk.",
  ".kyyyyyyyyyyyyyyk.",
  ".kssssssssssssssk.",
  ".kSSSSSSSSSSSSSSk.",
  ".kkkkkkkkkkkkkkkk.",
  "..kwk.........k...",
  "..kkk.........k...",
];

function brownstone(b, x0, y0, bw, y1, c, { door = "right", cornice = false, fireEscape = false } = {}) {
  b.rect(x0, y0, bw, y1 - y0, c.brick);
  // Brick courses: a mortar row every third line, joints staggered.
  for (let y = y0; y < y1; y++) {
    const row = y - y0;
    if (row % 3 === 2) {
      b.hline(x0, x0 + bw - 1, y, c.mortar);
      continue;
    }
    const off = Math.floor(row / 3) % 2 ? 3 : 0;
    for (let x = x0; x < x0 + bw; x++) if ((x - x0 + off) % 6 === 0) b.px(x, y, c.mortar);
  }
  // The corner that faces the street gets a shadow edge.
  const edgeX = door === "right" ? x0 + bw - 1 : x0;
  b.vline(edgeX, y0, y1 - 1, c.brickDark);

  // Windows, centered on the facade, one row per floor above the door.
  const ww = 5;
  const wh = 7;
  const gap = 3;
  const cols = Math.max(1, Math.floor((bw - 4 + gap) / (ww + gap)));
  const startX = x0 + Math.floor((bw - (cols * ww + (cols - 1) * gap)) / 2);
  const floorH = 13;
  const doorTop = y1 - 11;
  const sills = [];
  for (let wy = (cornice ? y0 + 7 : y0 + 3); wy + wh + 4 < doorTop; wy += floorH) {
    for (let i = 0; i < cols; i++) {
      const wx = startX + i * (ww + gap);
      b.rect(wx - 1, wy - 2, ww + 2, 2, c.stone);
      b.rect(wx, wy, ww, wh, c.glass);
      b.hline(wx, wx + ww - 1, wy + 3, c.stone);
      b.px(wx + 1, wy + 1, c.glassLight);
      b.px(wx + 1, wy + 4, c.glassLight);
      b.rect(wx - 1, wy + wh, ww + 2, 1, c.stone);
    }
    sills.push(wy + wh + 1);
  }

  if (fireEscape && sills.length > 1) {
    // Covers the half of the facade nearest the street corner.
    const half = Math.floor(bw / 2);
    const fx0 = door === "right" ? x0 + half - 1 : x0 + 1;
    const fx1 = door === "right" ? x0 + bw - 2 : x0 + half;
    sills.forEach((sy, i) => {
      b.hline(fx0, fx1, sy, c.iron);
      b.hline(fx0, fx1, sy - 3, c.iron);
      for (let x = fx0; x <= fx1; x += 2) b.vline(x, sy - 3, sy, c.iron);
      // Ladder down to the next landing, alternating direction.
      const next = sills[i + 1];
      if (next) {
        const [ax, bx] = i % 2 ? [fx0 + 1, fx1 - 2] : [fx1 - 2, fx0 + 1];
        b.line(ax, sy + 1, bx, next - 4, c.iron);
        b.line(ax + 1, sy + 1, bx + 1, next - 4, c.iron);
      }
    });
  }

  // Front door with a stone surround and a step.
  const dw = 5;
  const dx = door === "right" ? x0 + bw - dw - 3 : x0 + 3;
  b.rect(dx - 1, doorTop - 1, dw + 2, 11, c.stone);
  b.rect(dx, doorTop + 2, dw, 8, c.door);
  b.hline(dx, dx + dw - 1, doorTop, c.glass);
  b.px(door === "right" ? dx + 1 : dx + dw - 2, doorTop + 6, c.stone);
  b.rect(dx - 2, y1 - 1, dw + 4, 1, c.stoneDark);

  if (cornice) {
    b.rect(x0, y0, bw, 2, c.brickDark);
    b.rect(x0, y0 + 2, bw, 1, c.stone);
    for (let x = x0; x < x0 + bw; x += 2) b.px(x, y0 + 3, c.brickDark);
  }
}

export function paintNyc(b, pal) {
  const { w: W, h: H } = b;
  const brick = pal.brick;
  const slate = pal.slate;
  const cab = pal["cab yellow"];
  const walk = pal.sidewalk;
  const ink = shade(slate, -0.65);
  const e = edges(W, H);

  const curbY = Math.round(H * 0.8);
  const streetY = curbY + Math.max(5, Math.round(H * 0.07));

  // Late-afternoon sky, warming toward the street.
  // Kept a step darker than a cream plate, so the main visual stays brightest.
  b.bands(0, curbY, ramp([mix(slate, WHITE, 0.3), mix(mix(slate, walk, 0.5), WHITE, 0.15), mix(mix(cab, walk, 0.5), WHITE, 0.1)], 2));
  b.rect(0, curbY, W, streetY - curbY, walk);
  b.rect(0, streetY, W, H - streetY, shade(slate, -0.38));

  const c = {
    brick,
    brickDark: shade(brick, -0.3),
    mortar: shade(brick, -0.1),
    stone: mix(walk, WHITE, 0.25),
    stoneDark: shade(walk, -0.2),
    glass: shade(slate, -0.2),
    glassLight: mix(slate, WHITE, 0.35),
    door: shade(brick, -0.45),
    iron: mix(ink, slate, 0.25),
  };

  b.detail(() => {
    // Sidewalk slabs, curb, lane dashes.
    b.hline(0, W - 1, curbY, mix(walk, WHITE, 0.25));
    for (let x = 4; x < W; x += 9) b.vline(x, curbY + 1, streetY - 2, shade(walk, -0.1));
    b.hline(0, W - 1, streetY - 1, shade(walk, -0.3));
    const laneY = streetY + Math.max(2, Math.round((H - streetY) * 0.6));
    for (let x = 3; x < W; x += 12) b.hline(x, x + 5, laneY, mix(walk, slate, 0.5));

    // Each edge is a row of brownstones: one on a phone, more on wide screens.
    const variants = [brick, mix(brick, walk, 0.18), shade(brick, -0.1)].map((tone) => ({
      ...c,
      brick: tone,
      brickDark: shade(tone, -0.3),
      mortar: shade(tone, -0.1),
    }));
    const bw = clamp(Math.round(W * 0.22), 18, e.left - 1);
    const row = (x0, side) => {
      const n = Math.max(1, Math.round(bw / 36));
      for (let i = 0; i < n; i++) {
        const bx = x0 + Math.round((bw * i) / n);
        const w = x0 + Math.round((bw * (i + 1)) / n) - bx;
        // k = 0 is the building nearest the middle of the screen.
        const k = side === "left" ? n - 1 - i : i;
        const top =
          side === "left"
            ? k === 0 ? 0 : Math.round(H * (0.05 + 0.04 * (k % 2)))
            : Math.round(H * (0.1 + 0.05 * (k % 2)));
        brownstone(b, bx, top, w, curbY, variants[k % variants.length], {
          door: side === "left" ? "right" : "left",
          cornice: top > 0,
          fireEscape: side === "left" && k === 0,
        });
      }
    };
    row(0, "left");
    row(W - bw, "right");

    // Soft late-afternoon shadow along the left side of the street.
    b.rect(0, curbY + 1, bw + 4, streetY - curbY - 2, shade(walk, -0.1));
    for (let x = 4; x < bw + 4; x += 9) b.vline(x, curbY + 1, streetY - 2, shade(walk, -0.18));

    // Cab parked at the left curb.
    const cabW = spriteSize(CAB).w;
    const cabX = clamp(Math.round(W * 0.03), 1, e.left - cabW - 1);
    const cabY = H - 12;
    b.glaze(cabX + 1, cabY + 10, cabW - 2, 2, shade(slate, -0.6), 0.5);
    b.sprite(cabX, cabY, CAB, {
      k: ink,
      h: mix(cab, WHITE, 0.3),
      g: mix(slate, WHITE, 0.15),
      y: cab,
      Y: shade(cab, -0.18),
      L: brick,
      l: mix(cab, WHITE, 0.6),
    });
    const wheelKey = { k: ink, r: mix(walk, slate, 0.4) };
    b.sprite(cabX + 3, cabY + 6, WHEEL, wheelKey);
    b.sprite(cabX + 18, cabY + 6, WHEEL, wheelKey);

    // Hot dog cart on the right sidewalk, in front of the brownstone.
    const cart = spriteSize(CART);
    const cartX = Math.max(e.right, W - cart.w - Math.max(2, Math.round(W * 0.03)));
    const cartY = curbY + 2 - cart.h;
    b.sprite(cartX, cartY, CART, {
      k: ink,
      a: cab,
      b: mix(walk, WHITE, 0.45),
      m: mix(slate, WHITE, 0.6),
      s: mix(slate, WHITE, 0.42),
      S: mix(slate, WHITE, 0.2),
      y: brick,
      w: mix(walk, slate, 0.4),
    });
    b.hline(cartX - 3, cartX, cartY + 10, ink);
  });
}

// —— Texas: open highway through flat ranch land, low golden sun ——

function pricklyPear(b, x, y, s, c) {
  // x, y: base of the plant. s: size, 1 or 2.
  const pads = s > 1
    ? [[0, -5, 4, 5], [-5, -10, 3, 4], [4, -12, 3, 4], [-1, -16, 2, 3]]
    : [[0, -3, 3, 3], [-3, -7, 2, 3], [3, -7, 2, 2]];
  for (const [dx, dy, rx, ry] of pads) b.oval(x + dx, y + dy, rx + 1, ry + 1, c.ink);
  for (const [dx, dy, rx, ry] of pads) {
    b.oval(x + dx, y + dy, rx, ry, c.pad);
    b.px(x + dx - 1, y + dy - 1, c.padLight);
    b.px(x + dx + 1, y + dy + 1, c.padDark);
  }
  // Fruit on the top edges.
  for (const [dx, dy, , ry] of pads.slice(1)) {
    b.px(x + dx, y + dy - ry - 1, c.fruit);
    b.px(x + dx + 1, y + dy - ry, c.fruit);
  }
}

export function paintTexas(b, pal, rand) {
  const { w: W, h: H } = b;
  const { sand, sage, rust, sky } = pal;
  const e = edges(W, H);
  const ink = shade(mix(sage, rust, 0.35), -0.6);

  const S = Math.min(W, H);
  const horizon = Math.round(H * 0.64);
  const roadY = Math.round(H * 0.82);
  const roadH = Math.max(6, Math.round(S * 0.08));

  b.bands(0, horizon, ramp([mix(sky, WHITE, 0.25), sky, mix(sky, sand, 0.55), mix(sand, WHITE, 0.3)], 2));
  b.bands(horizon, H, [mix(sand, sage, 0.45), mix(sand, sage, 0.22), sand]);

  b.detail(() => {
    // Low sun on the right, half behind a far mesa.
    const r = Math.max(4, Math.round(S * 0.05));
    const sx = Math.max(e.right + r + 5, Math.round(W * 0.85));
    const sy = horizon - Math.round(r * 0.6);
    const glow = mix(sand, WHITE, 0.45);
    for (let y = sy - r - 4; y < horizon; y++) {
      for (let x = sx - r - 4; x <= sx + r + 4; x++) {
        const d = Math.hypot(x - sx, y - sy);
        if (d <= r) b.px(x, y, mix(sand, WHITE, 0.6));
        else if (d <= r + 4 && (x + y) % 2 === 0) b.px(x, y, glow);
      }
    }

    // Far mesas at both edges.
    const mesa = mix(rust, sky, 0.6);
    const mesaTop = mix(rust, sky, 0.45);
    const mw = e.left - 2;
    const mh = Math.max(6, Math.round(S * 0.05));
    for (let x = 0; x < mw; x++) {
      const t = x / mw;
      const hgt = t < 0.55 ? mh : Math.round(mh * (1 - (t - 0.55) / 0.45));
      if (hgt > 0) b.vline(x, horizon - hgt, horizon - 1, mesa);
      if (hgt === mh) b.px(x, horizon - hgt, mesaTop);
    }
    const mh2 = Math.round(mh * 0.65);
    for (let x = W - 1; x > W - 1 - mw * 0.7; x--) {
      const t = (W - 1 - x) / (mw * 0.7);
      const hgt = t < 0.5 ? mh2 : Math.round(mh2 * (1 - (t - 0.5) / 0.5));
      if (hgt > 0) b.vline(x, horizon - hgt, horizon - 1, mesa);
    }

    // Windmill standing in the field, left edge.
    const R = Math.max(5, Math.round(S * 0.045));
    const wx = clamp(Math.round(W * 0.12), R + 9, e.left - R - 2);
    const base = horizon + 2;
    const top = base - Math.round(S * 0.34);
    const metal = mix(ink, sage, 0.3);
    b.line(wx - 3, base, wx - 1, top + 3, metal);
    b.line(wx + 3, base, wx + 1, top + 3, metal);
    for (let y = top + 6, flip = 0; y < base - 2; y += 4, flip ^= 1) {
      const span = Math.round(1 + ((y - top) / (base - top)) * 2);
      b.line(wx - span, y, wx + span, y + 3, metal);
      if (flip) b.hline(wx - span, wx + span, y, metal);
    }
    b.hline(wx - 2, wx + 2, top + 3, metal);
    // Tail vane points away from the wheel.
    b.hline(wx - R - 6, wx, top, metal);
    b.rect(wx - R - 9, top - 2, 4, 5, mix(sand, WHITE, 0.2));
    b.hline(wx - R - 9, wx - R - 6, top - 2, metal);
    b.hline(wx - R - 9, wx - R - 6, top + 2, metal);
    const blade = mix(sand, WHITE, 0.4);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      b.line(wx + Math.round(Math.cos(a) * 2), top + Math.round(Math.sin(a) * 2), wx + Math.round(Math.cos(a) * R), top + Math.round(Math.sin(a) * R), blade);
    }
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      b.px(wx + Math.round(Math.cos(a) * R), top + Math.round(Math.sin(a) * R), shade(sand, -0.25));
    }
    b.rect(wx - 1, top - 1, 2, 2, ink);

    // Wooden fence along the field, both edges.
    const fy = horizon + 5;
    const post = shade(rust, -0.25);
    const rail = rust;
    const fence = (x0, x1) => {
      b.hline(x0, x1, fy - 2, rail);
      b.hline(x0, x1, fy, rail);
      for (let x = x0; x <= x1; x += 5) b.vline(x, fy - 3, fy + 1, post);
    };
    fence(0, e.left - 2);
    fence(e.right + 1, W - 1);

    // Grass tufts at the edges of the field.
    const tuft = shade(sage, -0.2);
    for (let i = 0; i < Math.round(W / 6); i++) {
      const x = Math.floor(rand() * W);
      const y = fy + 3 + Math.floor(rand() * Math.max(1, roadY - fy - 4));
      if (x >= e.left - 2 && x < e.right + 2 && y - 1 < e.bottom) continue;
      b.px(x, y, tuft);
      b.px(x - 1, y - 1, tuft);
      b.px(x + 1, y - 1, tuft);
    }

    // The highway runs across the bottom of the frame.
    const asphalt = shade(mix(sage, sky, 0.4), -0.45);
    b.rect(0, roadY, W, roadH, asphalt);
    b.hline(0, W - 1, roadY, mix(sand, asphalt, 0.35));
    b.hline(0, W - 1, roadY + roadH - 1, mix(sand, asphalt, 0.35));
    const midY = roadY + Math.floor(roadH / 2);
    for (let x = 2; x < W; x += 10) b.hline(x, x + 4, midY, mix(sand, WHITE, 0.15));

    // Prickly pear in the near corner.
    const cactus = { ink, pad: sage, padLight: mix(sage, WHITE, 0.3), padDark: shade(sage, -0.25), fruit: rust };
    pricklyPear(b, W - Math.max(9, Math.round(W * 0.07)), roadY - 1, 2, cactus);
    if (H - (roadY + roadH) >= 7) pricklyPear(b, Math.max(5, Math.round(W * 0.05)), H - 1, 1, cactus);
  });
}

// —— California: beach boardwalk, hazy morning ——

// Lifeguard tower: r roof, R roof shade, w walls, g window, d deck, l legs.
const TOWER = [
  "......kkkkkkkk......",
  "....kkrrrrrrrrkk....",
  "..kkrrrrrrrrrrrrkk..",
  ".kRRRRRRRRRRRRRRRRk.",
  "..kwwwwwwwwwwwwwwk..",
  "..kwggggwwwwggggwk..",
  "..kwggggwwwwggggwk..",
  "..kwwwwwwwwwwwwwwk..",
  "..kwwwwwwwwwwwwwwk..",
  "kkkkkkkkkkkkkkkkkkkk",
  "kddddddddddddddddddk",
  "kkkkkkkkkkkkkkkkkkkk",
  "...l............l...",
  "...ll..........ll...",
  "...l.l........l.l...",
  "...l..l......l..l...",
  "...l...l....l...l...",
  "...l....l..l....l...",
  "...l.....ll.....l...",
  "...l....l..l....l...",
  "...l...l....l...l...",
  "..lll.l......l.lll..",
];

export function paintCalifornia(b, pal) {
  const { w: W, h: H } = b;
  const { ocean, sand, coral, palm } = pal;
  const e = edges(W, H);
  const ink = shade(mix(ocean, palm, 0.5), -0.6);
  const S = Math.min(W, H);

  const horizon = Math.round(H * 0.52);
  const shore = Math.round(H * 0.7);
  const walkY = Math.round(H * 0.84);

  // Hazy morning: pale sky, soft sea, a lighter band where they meet.
  b.bands(0, horizon, ramp([mix(ocean, WHITE, 0.6), mix(ocean, WHITE, 0.7), mix(coral, WHITE, 0.68)], 2));
  b.bands(horizon, shore, [mix(ocean, WHITE, 0.4), mix(ocean, WHITE, 0.15), ocean]);
  b.hline(0, W - 1, shore - 1, mix(ocean, WHITE, 0.55));
  b.bands(shore, walkY, [mix(sand, WHITE, 0.25), sand]);

  const wood = shade(mix(sand, coral, 0.4), -0.2);
  b.rect(0, walkY, W, H - walkY, wood);

  b.detail(() => {
    // Boardwalk planks and railing.
    b.hline(0, W - 1, walkY, mix(wood, WHITE, 0.3));
    for (let x = 2; x < W; x += 5) b.vline(x, walkY + 1, H - 1, shade(wood, -0.18));
    const railY = walkY - 4;
    b.hline(0, W - 1, railY, shade(wood, -0.1));
    for (let x = 0; x < W; x += 8) b.vline(x, railY, walkY - 1, shade(wood, -0.1));

    // Foam where the waves reach the sand, edges only.
    const foam = mix(ocean, WHITE, 0.7);
    for (let x = 0; x < W; x += 1) {
      if (x >= e.left && x < e.right) continue;
      if ((x >> 2) % 3 !== 0) b.px(x, shore, foam);
    }

    // Palm tree leaning in from the left edge.
    const tx = Math.max(3, Math.round(W * 0.06));
    const crownX = clamp(Math.round(W * 0.12), tx + 3, e.left - 13);
    const crownY = Math.max(6, Math.round(H * 0.12));
    const trunk = shade(mix(sand, coral, 0.3), -0.3);
    const trunkLight = mix(sand, coral, 0.2);
    for (let y = walkY; y >= crownY; y--) {
      const t = (walkY - y) / (walkY - crownY);
      const x = Math.round(tx + (crownX - tx) * t * t);
      b.hline(x - 1, x + 1, y, trunk);
      b.px(x - 1, y, trunkLight);
      if (y % 3 === 0) b.hline(x - 1, x + 1, y, shade(trunk, -0.25));
    }
    const frond = palm;
    const frondDark = shade(palm, -0.3);
    const fronds = [
      [-12, 5], [-10, 1], [-6, -4], [0, -5], [6, -4], [11, 0], [12, 6], [4, 6], [-4, 7],
    ];
    for (const [dx, dy] of fronds) {
      // Each frond arcs up from the crown, then droops at the tip.
      const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(crownX + dx * t);
        const y = Math.round(crownY + dy * t - Math.sin(t * Math.PI) * 3 + t * t * 2);
        b.px(x, y, frond);
        b.px(x, y + 1, frondDark);
        // Leaflets hang off the frond, longest mid-way along it.
        if (t > 0.2 && i % 2 === 0) {
          const len = 1 + Math.round(Math.sin(t * Math.PI) * 2);
          for (let k = 2; k <= len + 1; k++) b.px(x + Math.sign(dx) * (k > 2 ? 1 : 0), y + k, k === len + 1 ? frondDark : frond);
        }
      }
    }
    b.rect(crownX - 1, crownY - 1, 3, 3, frondDark);
    b.px(crownX - 1, crownY + 2, shade(coral, -0.2));
    b.px(crownX + 1, crownY + 2, shade(coral, -0.2));

    // Surfboard standing in the sand next to the palm.
    const bx = clamp(Math.round(W * 0.2), crownX - 2, e.left - 4);
    const br = Math.max(6, Math.round(S * 0.07));
    const by = walkY - 2 - br;
    b.oval(bx, by, 3, br + 1, ink);
    b.oval(bx, by, 2, br, coral);
    b.vline(bx, by - br + 2, by + br - 2, mix(coral, WHITE, 0.45));
    b.px(bx - 1, by - br + 3, mix(coral, WHITE, 0.3));

    // Lifeguard tower on the sand at the right edge.
    const tw = spriteSize(TOWER);
    const towerX = Math.max(e.right, W - tw.w - Math.max(2, Math.round(W * 0.03)));
    const towerY = walkY - 4 - tw.h + 2;
    b.sprite(towerX, towerY, TOWER, {
      k: ink,
      r: coral,
      R: shade(coral, -0.2),
      w: mix(sand, WHITE, 0.55),
      g: shade(ocean, -0.25),
      d: mix(sand, coral, 0.3),
      l: shade(mix(sand, coral, 0.3), -0.35),
    });
  });
}
