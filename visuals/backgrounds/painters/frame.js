// Shared layout rules for painters.

export const WHITE = "#ffffff";

/**
 * The middle 50% of the frame must stay free of detail. Left-side props end
 * before `left`, right-side props start at `right`; top-edge detail stays
 * above `top`, bottom-edge detail starts at `bottom`.
 */
export function edges(w, h) {
  return {
    left: Math.floor(w * 0.25),
    right: Math.ceil(w * 0.75),
    top: Math.floor(h * 0.25),
    bottom: Math.ceil(h * 0.75),
  };
}

/** True if (x, y) is inside the empty middle of the frame. */
export function inCenter(w, h, x, y) {
  const e = edges(w, h);
  return x >= e.left && x < e.right && y >= e.top && y < e.bottom;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
