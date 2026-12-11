// Background template library, from "Background strategy for daily survey
// questions" (Dec 2026).
//
// Who was surveyed decides the background; what was asked decides the main
// visual (the 3D scene). To pick a puzzle's background, ask in order and stop
// at the first answer that fits:
//
//   1. Does the question ask about a specific place?  → D. Subject place:
//      use that place's scene (a place-* template).
//   2. Is a group of people named? No                  → E. Neutral.
//   3. What kind of group answered?
//        city, state, region or country               → A. Place   (place-*)
//        age or generation                            → B. Era     (era-*)
//        shared interest or role                      → C. Group   (group-*)
//        broad ("Americans"), gender, or sensitive    → E. Neutral
//
// More than one kind of group: a place sets the scene, an era sets the
// palette, a group sets the props. In a puzzle, write a scene with an era
// palette as { scene: "place-nyc", palette: "era-genz" }. A place with a
// group's props needs its own template (e.g. place-texas-parents).
//
// Every background: pixel art, muted colors, nothing in the middle 50% of the
// frame, no text, no logos or brands, no faces, one setting or era only.
//
// Fields follow the doc's template. `palette` lists 3–5 named colors; painters
// draw only with these (plus lighter and darker shades of them), so an era
// palette can recolor a place scene.

export const TEMPLATES = {
  "place-nyc": {
    type: "A",
    setting: "Brownstone street corner",
    props: ["yellow cab", "hot dog cart", "fire escape"],
    palette: { brick: "#9C6B5A", slate: "#6E7A86", "cab yellow": "#D9B84A", sidewalk: "#BDB6AA" },
    light: "Late afternoon, soft shadows",
    avoid: "Statue of Liberty, Times Square billboards, readable signs",
  },
  "place-texas": {
    type: "A",
    setting: "Open highway through flat ranch land",
    props: ["cactus", "windmill", "wooden fence"],
    palette: { sand: "#D8C39A", sage: "#9AA58A", rust: "#A8613F", sky: "#B7CBD3" },
    light: "Low golden sun",
    avoid: "Cowboy caricatures, state flag, oil-baron clichés",
  },
  "place-california": {
    type: "A",
    setting: "Beach boardwalk",
    props: ["palm tree", "lifeguard tower", "surfboard"],
    palette: { ocean: "#7FA6B5", sand: "#E0CFA8", coral: "#D49A86", palm: "#7D946E" },
    light: "Hazy morning light",
    avoid: "Hollywood sign, Golden Gate Bridge",
  },
  "era-genz": {
    type: "B",
    palette: { lilac: "#C7B6DE", "baby blue": "#B6D3E3", pink: "#E8C1CF", mint: "#BFE0D2" },
    texture: "Y2K pastel gradient in dithered bands, scattered sparkle pixels",
    avoid: "Phones, selfies, TikTok-style UI",
  },
  "era-millennial": {
    type: "B",
    palette: { "web blue": "#6F8FB8", silver: "#B9BEC6", lime: "#B5C98A", white: "#F2F2EE" },
    texture: "Early-2000s web: glossy bevel stripes, faint pixel scanlines",
    avoid: "Avocado toast, laptops, hipster props",
  },
  "era-genx": {
    type: "B",
    palette: { teal: "#5E8C8A", magenta: "#A86A8C", mustard: "#C9A84E", charcoal: "#4A4A4E" },
    texture: "80s/90s geometric confetti shapes, light VHS noise",
    avoid: "Cassette tapes front and center, grunge clichés",
  },
  "era-boomer": {
    type: "B",
    palette: { "burnt orange": "#C27A4A", brown: "#8A6A4F", "harvest gold": "#D1AE62", cream: "#EFE3CB" },
    texture: "Warm 70s stripes and wood-grain pixel pattern",
    avoid: "Rocking chairs, retirement jokes",
  },
  "group-gamers": {
    type: "C",
    setting: "Desk at night",
    props: ["monitor glow", "controller", "energy can (no brand)"],
    palette: { navy: "#2F3A56", violet: "#6A5A8C", "glow cyan": "#7FB8C4" },
    light: "Dark room, screen glow from the side",
    avoid: "Real consoles or game characters, readable screens",
  },
  "group-parents": {
    type: "C",
    setting: "Family kitchen counter",
    props: ["lunchbox", "crayon drawing on fridge", "coffee mug"],
    palette: { butter: "#E6D7A8", sage: "#A9B79A", "warm wood": "#B28E6A" },
    light: "Bright morning",
    avoid: 'Crying babies, "tired mom" jokes, readable notes',
  },
  "group-students": {
    type: "C",
    setting: "Dorm room desk",
    props: ["stack of books", "desk lamp", "string lights"],
    palette: { "dusty blue": "#8597AE", ochre: "#C7A35F", cream: "#EAE1CC" },
    light: "Warm lamp light at night",
    avoid: "School logos, pennants with text",
  },
  "neutral-default": {
    type: "E",
    palette: { "off-white": "#F4F1EA", "light gray": "#DAD7D0" },
    texture: "Faint pixel grid, a few dust pixels",
    avoid: "Anything that competes with the main visual",
  },
};

export const DEFAULT_BACKGROUND = "neutral-default";

export const TYPE_NAMES = {
  A: "Place",
  B: "Era",
  C: "Group",
  D: "Subject place",
  E: "Neutral",
};
