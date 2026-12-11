// Type C backgrounds: the place where a group is most itself, without people.

import { mix, shade, spriteSize, dither, ramp } from "../pixels.js";
import { WHITE, edges, clamp } from "./frame.js";

// —— Gamers: desk at night, screen glow from the side ——

// Generic gamepad, front view: v body, V body shade, d d-pad, c buttons.
const PAD = [
  "...kkkkkkkkkk...",
  ".kkvvvvvvvvvvkk.",
  "kvvvdvvvvvvcvvvk",
  "kvvdddvvvvcvcvvk",
  "kvvvdvvvvvvcvvvk",
  "kVVVVkkkkkkVVVVk",
  ".kkkk......kkkk.",
];

// Unbranded can: t top rim, v body, c stripe.
const CAN = [
  ".kkk.",
  "kttTk",
  "kvvvk",
  "kccck",
  "kvvvk",
  "kvvvk",
  "kccck",
  "kvvvk",
  ".kkk.",
];

export function paintGamers(b, pal) {
  const { w: W, h: H } = b;
  const navy = pal.navy;
  const violet = pal.violet;
  const cyan = pal["glow cyan"];
  const ink = shade(navy, -0.55);
  const e = edges(W, H);
  const S = Math.min(W, H);
  const deskY = Math.round(H * 0.8);

  // Dark wall, lit from the left by the monitor.
  b.fill(navy);
  b.columns(0, Math.round(W * 0.4), ramp([mix(navy, cyan, 0.22), mix(navy, cyan, 0.1), navy], 2), { y1: deskY });
  b.rect(0, deskY, W, 2, mix(violet, WHITE, 0.15));
  b.bands(deskY + 2, H, [shade(violet, -0.3), shade(violet, -0.45)]);

  b.detail(() => {
    // Monitor, half out of frame on the left, glowing toward the room.
    // Wider than its band on small frames, so it runs off the left edge.
    const mw = clamp(Math.round(W * 0.26), 22, 40);
    const mh = Math.max(16, Math.round(S * 0.2));
    const mx = e.left - 2 - mw;
    const my = deskY - 4 - mh;
    b.rect(mx, my, mw, mh, ink);
    b.bands(my + 2, my + mh - 2, [mix(cyan, WHITE, 0.25), cyan, mix(cyan, navy, 0.25)], { x0: mx + 2, x1: mx + mw - 2 });
    // Abstract light bars, nothing readable.
    for (let y = my + 4; y < my + mh - 4; y += 3) b.hline(mx + 4, mx + mw - 6 - ((y * 7) % 5), y, mix(cyan, WHITE, 0.4));
    b.rect(mx + mw / 2 - 2, deskY - 4, 4, 3, ink);
    b.rect(mx + mw / 2 - 5, deskY - 1, 10, 1, ink);
    // Glow spilling onto the desk.
    b.glaze(0, deskY, mx + mw + 6, 2, mix(cyan, WHITE, 0.3), 0.5);

    // Controller and a can on the right side of the desk.
    const can = spriteSize(CAN);
    const canX = W - can.w - Math.max(2, Math.round(W * 0.03));
    b.sprite(canX, deskY - can.h + 1, CAN, {
      k: ink,
      t: mix(violet, WHITE, 0.5),
      T: mix(violet, WHITE, 0.2),
      v: violet,
      c: cyan,
    });
    const pad = spriteSize(PAD);
    const padX = Math.max(e.right, canX - pad.w - 3);
    b.sprite(padX, deskY - pad.h + 1, PAD, {
      k: ink,
      v: mix(violet, navy, 0.25),
      V: shade(violet, -0.3),
      d: ink,
      c: cyan,
    });

    // Night window in the top-right corner.
    const ww = clamp(Math.round(W * 0.14), 12, W - e.right - 2);
    const wh = Math.max(10, Math.round(S * 0.16));
    const wx = W - ww - 3;
    // Low enough to clear the corner menu button.
    const wy = Math.max(3, Math.round(S * 0.13));
    b.rect(wx - 1, wy - 1, ww + 2, wh + 2, ink);
    b.rect(wx, wy, ww, wh, shade(navy, -0.35));
    b.vline(wx + Math.floor(ww / 2), wy, wy + wh - 1, ink);
    b.hline(wx, wx + ww - 1, wy + Math.floor(wh / 2), ink);
    b.px(wx + 2, wy + 2, mix(cyan, WHITE, 0.5));
    b.px(wx + ww - 3, wy + 3, mix(violet, WHITE, 0.5));
    b.px(wx + 3, wy + wh - 3, mix(cyan, WHITE, 0.3));
  });
}

// —— Parents: family kitchen counter, bright morning ——

// Kid's lunchbox with a picture panel on the front: p panel, o sun sticker.
const LUNCHBOX = [
  "....kkkkk....",
  "....k...k....",
  ".kkkkkkkkkkk.",
  "khhhhhhhhhhSk",
  "kkkkkklkkkkkk",
  "kspppppppppSk",
  "ksppopppppSSk",
  "kspooopppSSSk",
  "ksppoppqqqSSk",
  "kspqqqqqqqqSk",
  "kSSSSSSSSSSSk",
  "kkkkkkkkkkkkk",
];

const MUG = [
  ".kkkkkk..",
  "kwwwwwwkk",
  "kwwwwwwk.k",
  "kbbbbbbk.k",
  "kwwwwwwkk.",
  "kwwwwwwk..",
  ".kkkkkk...",
];

export function paintParents(b, pal) {
  const { w: W, h: H } = b;
  const butter = pal.butter;
  const sage = pal.sage;
  const wood = pal["warm wood"];
  const ink = shade(wood, -0.6);
  const e = edges(W, H);
  const S = Math.min(W, H);
  const counterY = Math.round(H * 0.8);
  const splashY = Math.max(e.bottom, counterY - Math.max(4, Math.round(H * 0.05)));

  // Sunny wall over a tiled backsplash, wood counter, sage cabinets.
  b.bands(0, splashY, ramp([mix(butter, WHITE, 0.42), mix(butter, WHITE, 0.25)], 2));
  b.rect(0, splashY, W, counterY - splashY, mix(sage, WHITE, 0.5));
  b.rect(0, counterY, W, 3, wood);
  b.rect(0, counterY + 3, W, H - counterY - 3, sage);

  b.detail(() => {
    // Tile grid and cabinet doors.
    for (let x = 0; x < W; x += 4) b.vline(x, splashY, counterY - 1, mix(sage, WHITE, 0.3));
    for (let y = splashY + 3; y < counterY; y += 4) b.hline(0, W - 1, y, mix(sage, WHITE, 0.3));
    b.hline(0, W - 1, counterY, mix(wood, WHITE, 0.3));
    b.hline(0, W - 1, counterY + 3, shade(wood, -0.3));
    const doorW = 14;
    for (let x = 1; x < W; x += doorW + 1) {
      b.rect(x, counterY + 5, doorW - 1, H - counterY - 5, mix(sage, WHITE, 0.12));
      b.vline(x + doorW - 1, counterY + 5, H - 1, shade(sage, -0.2));
      b.px(x + doorW - 4, counterY + 8, shade(sage, -0.45));
    }

    // Fridge on the left, standing on the floor.
    const fw = clamp(Math.round(W * 0.2), 18, Math.min(e.left - 2, 40));
    const fy = Math.round(H * 0.06);
    const body = mix(butter, WHITE, 0.7);
    b.rect(0, fy, fw + 1, H - fy, ink);
    b.rect(0, fy + 1, fw, H - fy - 1, body);
    b.vline(fw - 1, fy + 1, H - 1, shade(body, -0.08));
    const split = fy + Math.round((H - fy) * 0.3);
    b.hline(0, fw, split, ink);
    const handle = shade(sage, -0.35);
    b.vline(fw - 3, fy + 4, split - 4, handle);
    b.vline(fw - 3, split + 4, split + 18, handle);

    // A crayon drawing held by a magnet: sun, house, grass. No faces.
    const px0 = Math.max(1, fw - 16);
    const py0 = split + 6;
    const paper = mix(WHITE, butter, 0.15);
    b.rect(px0, py0, 11, 9, paper);
    b.px(px0 + 5, py0 - 1, wood);
    b.rect(px0 + 4, py0, 3, 1, wood);
    const crayonSun = shade(butter, -0.3);
    b.rect(px0 + 1, py0 + 1, 2, 2, crayonSun);
    b.px(px0 + 3, py0 + 1, crayonSun);
    b.px(px0 + 1, py0 + 3, crayonSun);
    const house = shade(wood, -0.15);
    b.rect(px0 + 5, py0 + 4, 4, 3, house);
    b.hline(px0 + 4, px0 + 9, py0 + 3, shade(sage, -0.3));
    b.hline(px0 + 5, px0 + 8, py0 + 2, shade(sage, -0.3));
    b.px(px0 + 7, py0 + 5, paper);
    b.hline(px0 + 1, px0 + 9, py0 + 7, shade(sage, -0.15));

    // Morning window, top right, with light falling on the wall.
    const ww = clamp(Math.round(W * 0.15), 12, W - e.right - 3);
    const wh = Math.max(12, Math.round(S * 0.18));
    const wx = W - ww - 4;
    const wy = Math.round(H * 0.06);
    b.rect(wx - 2, wy - 2, ww + 4, wh + 4, wood);
    b.bands(wy, wy + wh, [mix(sage, WHITE, 0.75), mix(butter, WHITE, 0.6)], { x0: wx, x1: wx + ww });
    b.vline(wx + Math.floor(ww / 2), wy, wy + wh - 1, wood);
    b.hline(wx, wx + ww - 1, wy + Math.floor(wh / 2), wood);
    b.rect(wx - 3, wy + wh + 1, ww + 6, 1, shade(wood, -0.2));

    // Lunchbox and mug on the counter, right side.
    const box = spriteSize(LUNCHBOX);
    const boxX = W - box.w - Math.max(2, Math.round(W * 0.03));
    b.sprite(boxX, counterY - box.h + 1, LUNCHBOX, {
      k: ink,
      h: mix(sage, WHITE, 0.5),
      s: shade(sage, -0.08),
      S: shade(sage, -0.25),
      l: mix(butter, WHITE, 0.3),
      p: mix(butter, WHITE, 0.45),
      o: shade(butter, -0.25),
      q: mix(sage, WHITE, 0.15),
    });
    const mug = spriteSize(MUG);
    const mugX = Math.max(e.right, boxX - mug.w - 2);
    const mugY = counterY - mug.h + 1;
    b.sprite(mugX, mugY, MUG, { k: ink, w: mix(WHITE, butter, 0.2), b: wood });
    const steam = mix(WHITE, butter, 0.1);
    b.px(mugX + 2, mugY - 2, steam);
    b.px(mugX + 3, mugY - 3, steam);
    b.px(mugX + 2, mugY - 4, steam);
    b.px(mugX + 4, mugY - 2, steam);
  });
}

// —— Students: dorm room desk, warm lamp light at night ——

export function paintStudents(b, pal) {
  const { w: W, h: H } = b;
  const blue = pal["dusty blue"];
  const ochre = pal.ochre;
  const cream = pal.cream;
  const ink = shade(blue, -0.6);
  const e = edges(W, H);
  const S = Math.min(W, H);
  const deskY = Math.round(H * 0.8);

  // Night wall, darker at the top, with a warm pool of lamp light on the left.
  b.bands(0, deskY, ramp([shade(blue, -0.32), shade(blue, -0.18), shade(blue, -0.08)], 2));
  const lampX = clamp(Math.round(W * 0.1), 6, e.left - 18);
  const glowX = lampX + 10;
  const glowR = Math.min(e.left + 4, Math.round(S * 0.3));
  for (let y = deskY - glowR; y < deskY; y++) {
    for (let x = 0; x < glowX + glowR; x++) {
      const d = Math.hypot(x - glowX, (y - deskY) * 1.2) / glowR;
      if (d < 1 && dither(x, y, (1 - d) * 0.9)) b.px(x, y, mix(shade(blue, -0.08), ochre, 0.35 * (1 - d) + 0.1));
    }
  }
  b.rect(0, deskY, W, 2, mix(ochre, WHITE, 0.2));
  b.bands(deskY + 2, H, [shade(ochre, -0.3), shade(ochre, -0.45)]);

  b.detail(() => {
    // String lights swagging along the top edge.
    const wire = ink;
    const swags = W > 140 ? 3 : 2;
    const sag = Math.max(3, Math.min(e.top - 6, Math.round(S * 0.07)));
    const bulbs = [mix(ochre, WHITE, 0.35), mix(cream, WHITE, 0.3)];
    let n = 0;
    for (let s = 0; s < swags; s++) {
      const x0 = Math.round((s * W) / swags);
      const x1 = Math.round(((s + 1) * W) / swags);
      for (let x = x0; x < x1; x++) {
        const t = (x - x0) / (x1 - x0);
        const y = 2 + Math.round(Math.sin(t * Math.PI) * sag);
        b.px(x, y, wire);
        if ((x - x0) % 7 === 3) {
          const c = bulbs[n++ % 2];
          b.rect(x, y + 1, 2, 2, c);
          b.px(x - 1, y + 2, mix(c, blue, 0.6));
          b.px(x + 2, y + 2, mix(c, blue, 0.6));
          b.px(x, y + 3, mix(c, blue, 0.5));
          b.px(x + 1, y + 3, mix(c, blue, 0.5));
        }
      }
    }

    // Desk lamp on the left with its cone of light on the desk.
    const metal = mix(ink, blue, 0.3);
    const elbowY = deskY - Math.round(S * 0.2);
    const headX = lampX + 9;
    const headY = elbowY - 3;
    const light = mix(cream, ochre, 0.25);
    for (let y = headY + 4; y < deskY; y++) {
      const t = (y - headY - 4) / (deskY - headY - 4);
      const half = 2 + Math.round(t * 7);
      for (let x = headX + 2 - half; x <= headX + 2 + half; x++) {
        if (x >= e.left - 1) continue;
        const edge = x === headX + 2 - half || x === headX + 2 + half;
        if (!edge || dither(x, y, 0.5)) b.px(x, y, mix(light, shade(blue, -0.1), 0.35 + 0.2 * t));
      }
    }
    b.rect(lampX - 3, deskY - 2, 8, 2, metal);
    b.line(lampX, deskY - 3, lampX - 2, elbowY, metal);
    b.line(lampX - 2, elbowY, headX, headY, metal);
    b.px(lampX - 2, elbowY, ink);
    // Shade: a small cone opening downward.
    b.rect(headX - 1, headY - 1, 5, 2, ochre);
    b.rect(headX - 2, headY + 1, 7, 2, ochre);
    b.rect(headX - 3, headY + 3, 9, 1, shade(ochre, -0.25));
    b.hline(headX, headX + 2, headY + 4, mix(cream, WHITE, 0.4));
    b.glaze(lampX - 4, deskY, 22, 2, mix(cream, WHITE, 0.2), 0.5);

    // Stack of books on the right.
    const colors = [shade(blue, -0.35), ochre, mix(cream, blue, 0.2), shade(ochre, -0.25)];
    const lens = [18, 15, 17, 13];
    let y = deskY;
    const right = W - Math.max(2, Math.round(W * 0.03));
    lens.forEach((len, i) => {
      const bh = 3;
      y -= bh;
      const x0 = Math.max(e.right, right - len - (i % 2) * 2);
      b.rect(x0, y, right - x0 - (i % 2) * 2, bh, colors[i]);
      b.hline(x0, right - 1 - (i % 2) * 2, y, mix(colors[i], WHITE, 0.25));
      b.vline(right - 1 - (i % 2) * 2, y + 1, y + bh - 1, cream);
      b.hline(x0, right - 1 - (i % 2) * 2, y + bh - 1, shade(colors[i], -0.25));
    });
  });
}
