// Backgrounds behind the daily 3D visual. See library.js for how a puzzle's
// background is chosen, and backgrounds.html to review them all.

import { createBuffer, luma, rng } from "./pixels.js";
import { TEMPLATES, DEFAULT_BACKGROUND } from "./library.js";
import { paintNyc, paintTexas, paintCalifornia } from "./painters/places.js";
import { paintGenZ, paintMillennial, paintGenX, paintBoomer } from "./painters/eras.js";
import { paintGamers, paintParents, paintStudents } from "./painters/groups.js";
import { paintNeutral } from "./painters/neutral.js";

const PAINTERS = {
  "place-nyc": paintNyc,
  "place-texas": paintTexas,
  "place-california": paintCalifornia,
  "era-genz": paintGenZ,
  "era-millennial": paintMillennial,
  "era-genx": paintGenX,
  "era-boomer": paintBoomer,
  "group-gamers": paintGamers,
  "group-parents": paintParents,
  "group-students": paintStudents,
  "neutral-default": paintNeutral,
};

export const BACKGROUND_IDS = Object.keys(TEMPLATES);

/**
 * Map a scene's palette onto an era's colors by brightness: the scene's
 * darkest color takes the era's darkest, and so on. Keeps the scene's
 * color names, so its painter draws the same picture in the era's colors.
 */
export function recolor(scenePalette, eraPalette) {
  const byLuma = (entries) => [...entries].sort((a, b) => luma(a[1]) - luma(b[1]));
  const scene = byLuma(Object.entries(scenePalette));
  const era = byLuma(Object.entries(eraPalette)).map(([, hex]) => hex);
  const out = {};
  scene.forEach(([name], i) => {
    const j = scene.length === 1 ? era.length - 1 : Math.round((i * (era.length - 1)) / (scene.length - 1));
    out[name] = era[j];
  });
  // Keep the template's own key order.
  return Object.fromEntries(Object.keys(scenePalette).map((k) => [k, out[k]]));
}

/**
 * A puzzle's `background` → what to draw. Accepts a template id
 * ("place-nyc"), or a scene in an era's palette
 * ({ scene: "place-nyc", palette: "era-genz" }). Anything unknown falls back
 * to the neutral default, so a typo never breaks the game.
 */
export function resolveBackground(spec) {
  const { scene, palette } = typeof spec === "string" ? { scene: spec } : spec ?? {};
  const id = TEMPLATES[scene] ? scene : DEFAULT_BACKGROUND;
  const template = TEMPLATES[id];
  const era = palette && TEMPLATES[palette]?.type === "B" && palette !== id ? palette : null;
  return {
    id: era ? `${id}+${era}` : id,
    sceneId: id,
    paletteId: era ?? id,
    template,
    palette: era ? recolor(template.palette, TEMPLATES[era].palette) : template.palette,
    eraTexture: era ? TEMPLATES[era].texture : null,
  };
}

/**
 * `?bg=` in the game's URL tries a background on today's puzzle:
 * "group-gamers", or a scene in an era palette, "place-nyc+era-genz".
 */
export function backgroundFromSearch(search) {
  const value = new URLSearchParams(search).get("bg");
  if (!value) return null;
  const [scene, palette] = value.split("+");
  return palette ? { scene, palette } : scene;
}

/**
 * Paint a resolved background at w × h art pixels. Returns the pixel buffer;
 * `buf.mask` marks detail pixels (props, scenery) for checks.
 */
export function renderBackground(resolved, w, h) {
  const buf = createBuffer(w, h);
  PAINTERS[resolved.sceneId](buf, resolved.palette, rng(resolved.id));
  return buf;
}

const sentence = (label, value) => (value ? `${label}: ${value}.` : "");
const list = (items) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
// "Warm 70s stripes" → "warm 70s stripes", but "Y2K pastel" stays as written.
const midSentence = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);
const paletteText = (entries) => entries.map(([name, hex]) => `${name} ${hex}`).join(", ");

/**
 * Named colors to show people. In a mix the scene's colors are the era's, so
 * they go by the era's names ("charcoal", not "dusty blue").
 */
export function paletteEntries(resolved) {
  if (resolved.paletteId === resolved.sceneId) return Object.entries(resolved.palette);
  const names = new Map(Object.entries(TEMPLATES[resolved.paletteId].palette).map(([name, hex]) => [hex, name]));
  return [...new Set(Object.values(resolved.palette))].map((hex) => [names.get(hex), hex]);
}

/**
 * The doc's fixed image prompt, filled from a resolved background. A person
 * reviews it before anything is generated.
 */
export function promptFor(resolved) {
  const t = resolved.template;
  const palette = paletteEntries(resolved);
  const parts = ["Pixel art background, 16-bit style, muted low-saturation colors."];
  if (t.setting) {
    parts.push(`Setting: ${t.setting}${t.props?.length ? `, with ${list(t.props)} placed around the edges of the frame` : ""}.`);
    parts.push(sentence("Palette", paletteText(palette)));
    parts.push(sentence("Texture", t.texture));
    parts.push(sentence("Lighting", t.light));
  } else {
    // Era and neutral backgrounds have no scene.
    parts.push(`Plain backdrop in ${paletteText(palette)}, with ${midSentence(t.texture)}.`);
  }
  parts.push(
    "The center of the frame is empty and calm, leaving space for a foreground object.",
    "No text, no letters, no numbers, no signs with writing, no logos, no brand names, no faces."
  );
  parts.push(sentence("Avoid", t.avoid));
  return parts.filter(Boolean).join(" ");
}
