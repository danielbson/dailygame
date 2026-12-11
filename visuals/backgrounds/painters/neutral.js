// Type E: the house default when no group is named (or the group is broad,
// gender, or sensitive). Soft off-white, faint pixel grid, a few dust pixels.

import { mix } from "../pixels.js";
import { edges } from "./frame.js";

export function paintNeutral(b, pal, rand) {
  const { w: W, h: H } = b;
  const off = pal["off-white"];
  const gray = pal["light gray"];
  const e = edges(W, H);

  b.fill(off);
  const grid = mix(off, gray, 0.4);
  // Center the grid so it sits evenly around the main visual.
  const g = 8;
  const ox = Math.floor((W % g) / 2);
  const oy = Math.floor((H % g) / 2);
  for (let x = ox; x < W; x += g) b.vline(x, 0, H - 1, grid);
  for (let y = oy; y < H; y += g) b.hline(0, W - 1, y, grid);

  b.detail(() => {
    const dust = Math.round((W * H) / 900);
    for (let i = 0, placed = 0; placed < dust && i < dust * 30; i++) {
      const x = Math.floor(rand() * W);
      const y = Math.floor(rand() * H);
      if (x >= e.left - 2 && x < e.right + 2 && y >= e.top - 2 && y < e.bottom + 2) continue;
      b.px(x, y, gray);
      if (rand() < 0.3) b.px(x + 1, y, mix(off, gray, 0.6));
      placed++;
    }
  });
}
