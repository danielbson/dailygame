import { resolveBackground, renderBackground } from "./index.js";

/**
 * How many CSS pixels one art pixel covers on a screen this size: about 190
 * art pixels across the short side (a phone's width counts 1.5×), so the art
 * stays equally chunky from phone to big monitor. Whole numbers keep edges crisp.
 */
export function artPixelSize(cssW, cssH) {
  return Math.max(3, Math.min(7, Math.round(Math.min(cssW * 1.5, cssH) / 190)));
}

/**
 * Paint a puzzle's background into `container` (the full screen), redrawing
 * when its size changes. Returns { resolved, dispose }.
 */
export function mountBackground(container, spec) {
  const resolved = resolveBackground(spec);
  const canvas = document.createElement("canvas");
  canvas.className = "bg-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);
  container.dataset.background = resolved.id;
  const ctx = canvas.getContext("2d");

  let last = "";
  const draw = () => {
    const cssW = container.clientWidth;
    const cssH = container.clientHeight;
    if (!cssW || !cssH) return;
    const px = artPixelSize(cssW, cssH);
    const w = Math.ceil(cssW / px);
    const h = Math.ceil(cssH / px);
    const key = `${w}x${h}@${px}`;
    if (key === last) return;
    last = key;
    const buf = renderBackground(resolved, w, h);
    canvas.width = w;
    canvas.height = h;
    // Center the art; any extra art pixel is cropped evenly at the edges.
    canvas.style.width = `${w * px}px`;
    canvas.style.height = `${h * px}px`;
    canvas.style.left = `${Math.floor((cssW - w * px) / 2)}px`;
    canvas.style.top = `${Math.floor((cssH - h * px) / 2)}px`;
    ctx.putImageData(new ImageData(buf.bytes(), w, h), 0, 0);
  };

  draw();
  const observer = new ResizeObserver(draw);
  observer.observe(container);

  return {
    resolved,
    dispose() {
      observer.disconnect();
      canvas.remove();
    },
  };
}
