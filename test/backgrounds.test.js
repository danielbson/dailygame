import { test } from "node:test";
import assert from "node:assert/strict";
import { TEMPLATES, DEFAULT_BACKGROUND } from "../visuals/backgrounds/library.js";
import {
  BACKGROUND_IDS,
  resolveBackground,
  renderBackground,
  promptFor,
  recolor,
  backgroundFromSearch,
} from "../visuals/backgrounds/index.js";
import { edges } from "../visuals/backgrounds/painters/frame.js";
import { PUZZLES } from "../puzzles.js";

// Full screens in art pixels (see artPixelSize): laptop, phone, small phone,
// phone on its side, tablet, 1440p monitor.
const SIZES = [
  [256, 180],
  [130, 282],
  [107, 190],
  [282, 130],
  [154, 205],
  [366, 206],
];

const MIXES = [
  { scene: "place-nyc", palette: "era-genz" },
  { scene: "group-gamers", palette: "era-millennial" },
];

test("every template fills the fields its type needs", () => {
  for (const [id, t] of Object.entries(TEMPLATES)) {
    const colors = Object.values(t.palette);
    assert.ok(colors.every((c) => /^#[0-9A-F]{6}$/i.test(c)), `${id}: palette hex`);
    assert.ok(t.avoid || t.type === "E", `${id}: avoid`);
    if (t.type === "A" || t.type === "C") {
      assert.ok(t.setting, `${id}: setting`);
      assert.ok(t.props.length >= 2 && t.props.length <= 3, `${id}: 2 or 3 props`);
      assert.ok(colors.length >= 3 && colors.length <= 5, `${id}: 3 to 5 colors`);
    }
    if (t.type === "B") {
      assert.equal(t.setting, undefined, `${id}: an era has no scene`);
      assert.ok(t.texture, `${id}: texture`);
      assert.ok(colors.length >= 3 && colors.length <= 5, `${id}: 3 to 5 colors`);
    }
    if (t.type === "E") assert.ok(t.texture, `${id}: texture`);
  }
});

test("nothing but backdrop in the middle 50% of the frame, at every size", () => {
  for (const spec of [...BACKGROUND_IDS, ...MIXES]) {
    const resolved = resolveBackground(spec);
    for (const [w, h] of SIZES) {
      const buf = renderBackground(resolved, w, h);
      const e = edges(w, h);
      // Guards the check itself: every background draws some detail.
      assert.ok(buf.mask.some(Boolean), `${resolved.id} at ${w}x${h}: no detail drawn`);
      const hits = [];
      for (let y = e.top; y < e.bottom; y++) {
        for (let x = e.left; x < e.right; x++) if (buf.mask[y * w + x]) hits.push(`${x},${y}`);
      }
      assert.deepEqual(hits.slice(0, 5), [], `${resolved.id} at ${w}x${h}`);
    }
  }
});

test("every pixel is painted", () => {
  for (const id of BACKGROUND_IDS) {
    const buf = renderBackground(resolveBackground(id), 122, 150);
    assert.ok(buf.data.every((v) => v !== 0), id);
  }
});

test("a background looks the same on every load", () => {
  for (const id of BACKGROUND_IDS) {
    const a = renderBackground(resolveBackground(id), 140, 110);
    const b = renderBackground(resolveBackground(id), 140, 110);
    assert.deepEqual(a.data, b.data, id);
  }
});

test("every puzzle names a background that exists", () => {
  for (const p of PUZZLES) {
    const scene = typeof p.background === "string" ? p.background : p.background?.scene;
    assert.ok(TEMPLATES[scene], `${p.id}: ${scene}`);
    const resolved = resolveBackground(p.background);
    assert.equal(resolved.sceneId, scene, p.id);
  }
});

test("unknown or missing backgrounds fall back to the neutral default", () => {
  assert.equal(resolveBackground(undefined).id, DEFAULT_BACKGROUND);
  assert.equal(resolveBackground("place-atlantis").id, DEFAULT_BACKGROUND);
  assert.equal(resolveBackground({ scene: "nope", palette: "era-genz" }).sceneId, DEFAULT_BACKGROUND);
});

test("a scene in an era palette keeps its color names and takes the era's colors", () => {
  const mixed = resolveBackground({ scene: "place-nyc", palette: "era-genz" });
  assert.equal(mixed.id, "place-nyc+era-genz");
  assert.deepEqual(Object.keys(mixed.palette), Object.keys(TEMPLATES["place-nyc"].palette));
  const era = new Set(Object.values(TEMPLATES["era-genz"].palette));
  assert.ok(Object.values(mixed.palette).every((c) => era.has(c)));
  // People see the era's color names, each once.
  const prompt = promptFor(mixed);
  assert.doesNotMatch(prompt, /brick|slate|sidewalk/);
  assert.match(prompt, /Palette: [^.]*(lilac|pink|baby blue|mint) #/);
  // Only an era can set the palette.
  assert.equal(resolveBackground({ scene: "place-nyc", palette: "place-texas" }).id, "place-nyc");
});

test("?bg= picks a background to try in the game", () => {
  assert.equal(backgroundFromSearch("?day=2&bg=group-gamers"), "group-gamers");
  assert.deepEqual(backgroundFromSearch("?bg=place-nyc%2Bera-genz"), { scene: "place-nyc", palette: "era-genz" });
  assert.equal(backgroundFromSearch("?day=2"), null);
});

test("recolor keeps light and dark in order", () => {
  const out = recolor({ dark: "#202020", mid: "#808080", light: "#e0e0e0" }, { a: "#ffeeee", b: "#110000", c: "#777777" });
  assert.deepEqual(out, { dark: "#110000", mid: "#777777", light: "#ffeeee" });
});

test("prompts follow the doc's template", () => {
  const nyc = promptFor(resolveBackground("place-nyc"));
  assert.match(nyc, /^Pixel art background, 16-bit style, muted low-saturation colors\./);
  assert.match(nyc, /Setting: Brownstone street corner, with yellow cab, hot dog cart and fire escape placed around the edges of the frame\./);
  assert.match(nyc, /Palette: brick #9C6B5A, slate #6E7A86/);
  assert.match(nyc, /Lighting: Late afternoon, soft shadows\./);
  assert.match(nyc, /No text, no letters, no numbers, no signs with writing, no logos, no brand names, no faces\./);
  assert.match(nyc, /Avoid: Statue of Liberty/);
  assert.doesNotMatch(nyc, /Texture:/);

  const genz = promptFor(resolveBackground("era-genz"));
  assert.doesNotMatch(genz, /Setting:/);
  assert.match(genz, /Plain backdrop in lilac #C7B6DE, .*, with Y2K pastel gradient in dithered bands/);
  assert.match(promptFor(resolveBackground("era-boomer")), /, with warm 70s stripes/);
});
