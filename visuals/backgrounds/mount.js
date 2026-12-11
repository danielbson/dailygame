import { resolveBackground, renderBackground } from "./index.js";

/**
 * Paint a puzzle's background into `container`, redrawing at the new size
 * when it changes. Art pixels are whole CSS pixels (3 on phones, 4 elsewhere)
 * so edges stay crisp. Returns { resolved, dispose }.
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
    const px = cssW < 480 ? 3 : 4;
    const w = Math.ceil(cssW / px);
    const h = Math.ceil(cssH / px);
    const key = `${w}x${h}@${px}`;
    if (key === last) return;
    last = key;
    const buf = renderBackground(resolved, w, h);
    canvas.width = w;
    canvas.height = h;
    // Center the art so the empty middle lines up with the 3D visual.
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
