// Review page for backgrounds (backgrounds.html): every template at game
// sizes, its filled template, and the image prompt the doc's workflow uses.

import { TEMPLATES, TYPE_NAMES } from "./visuals/backgrounds/library.js";
import { BACKGROUND_IDS, resolveBackground, renderBackground, promptFor, paletteEntries } from "./visuals/backgrounds/index.js";
import { PUZZLES } from "./puzzles.js";

// Full screens at laptop (1280×900) and phone (390×844) sizes, in art pixels.
const SIZES = [
  { label: "Laptop", w: 256, h: 180, px: 5 },
  { label: "Phone", w: 130, h: 282, px: 3 },
];

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};

function canvasFor(resolved, { w, h, px }) {
  const buf = renderBackground(resolved, w, h);
  const canvas = el("canvas", { width: w, height: h });
  canvas.style.aspectRatio = `${w * px} / ${h * px}`;
  canvas.getContext("2d").putImageData(new ImageData(buf.bytes(), w, h), 0, 0);
  return canvas;
}

function previews(resolved) {
  return el(
    "div",
    { className: "bg-previews" },
    ...SIZES.map((size) =>
      el(
        "figure",
        { className: "bg-preview" },
        el("div", { className: "bg-frame" }, canvasFor(resolved, size)),
        el("figcaption", { textContent: size.label })
      )
    )
  );
}

function swatches(entries) {
  return el(
    "span",
    { className: "swatches" },
    ...entries.map(([name, hex]) => {
      const chip = el("i");
      chip.style.background = hex;
      return el("span", { className: "swatch" }, chip, `${name} ${hex}`);
    })
  );
}

function fields(resolved) {
  const t = resolved.template;
  const rows = [
    ["Setting", t.setting],
    ["Props", t.props?.join(", ")],
    ["Palette", swatches(paletteEntries(resolved))],
    ["Texture", resolved.eraTexture ? `(skipped in a mix: ${resolved.eraTexture})` : t.texture],
    ["Light", t.light],
    ["Avoid", t.avoid],
  ].filter(([, v]) => v);
  return el("dl", { className: "bg-fields" }, ...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", {}, v)]));
}

function promptBlock(resolved) {
  return el(
    "details",
    { className: "support" },
    el("summary", { textContent: "Image prompt" }),
    el("p", { className: "prompt", textContent: promptFor(resolved) })
  );
}

function usedBy(id) {
  return PUZZLES.map((p, i) => ({ p, day: i + 1 })).filter(({ p }) => {
    const bg = p.background;
    return (typeof bg === "string" ? bg : bg?.scene) === id || bg?.palette === id;
  });
}

function card(id) {
  const resolved = resolveBackground(id);
  const t = TEMPLATES[id];
  const uses = usedBy(id);
  return el(
    "section",
    { className: "block question-card", id },
    el("h2", { className: "block-title", textContent: id }),
    el(
      "div",
      { className: "question-meta" },
      el("span", { className: "badge badge--solid", textContent: `${t.type} · ${TYPE_NAMES[t.type]}` }),
      ...uses.map(({ p }) => el("span", { className: "badge", textContent: p.id })),
      el("a", { className: "badge", href: `/?bg=${id}`, textContent: "Try in game →" })
    ),
    previews(resolved),
    fields(resolved),
    promptBlock(resolved)
  );
}

// —— Page ——

const list = document.getElementById("templates");
list.append(...BACKGROUND_IDS.map(card));

const toggle = document.getElementById("show-middle");
toggle.addEventListener("change", () => document.body.classList.toggle("show-middle", toggle.checked));

const sceneSelect = document.getElementById("mix-scene");
const eraSelect = document.getElementById("mix-era");
const mixPreview = document.getElementById("mix-preview");
for (const id of BACKGROUND_IDS) {
  const type = TEMPLATES[id].type;
  if (type === "A" || type === "C") sceneSelect.append(el("option", { value: id, textContent: id }));
  if (type === "B") eraSelect.append(el("option", { value: id, textContent: id }));
}
function renderMix() {
  const resolved = resolveBackground({ scene: sceneSelect.value, palette: eraSelect.value });
  mixPreview.replaceChildren(previews(resolved), fields(resolved), promptBlock(resolved));
}
sceneSelect.addEventListener("change", renderMix);
eraSelect.addEventListener("change", renderMix);
renderMix();
