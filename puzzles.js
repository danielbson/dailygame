// Daily puzzles. Each has a question about a specific group of people and its
// top five survey answers, ranked. `aliases` are other ways people might say
// the same answer. Spacing, punctuation, plurals and small typos are handled
// automatically (see game.js), so only list genuinely different words.
// A guess that contains an answer ("BLT on a bagel") already counts, so aliases
// only need specific kinds that don't say the answer ("lox", "flat white").
// `broader` lists categories above an answer ("carbs" for bagels). Guessing
// one doesn't cost a heart; the player is asked to be more specific.
//
// Background: who was surveyed. `background` is a template id from
// visuals/backgrounds/library.js (which explains how to pick one), or a scene
// in an era's palette: { scene: "place-nyc", palette: "era-genz" }.
// Left out, it's the neutral default.
//
// End screen: `ranks` themes the line under the result, by answers found
// (`1` covers 0). Any left out use DEFAULT_RANKS in results.js. The share
// image uses each line's first sentence as its title. `emoji` goes after the
// day in the shared result ("COPYCAT Day 1 🍳"). Left out, there's no emoji.
//
// Visuals: `scene` picks a composition from visuals/scenes/. Each answer's
// `model` is a prop-bank id (see visuals/bank/catalog.js). Prefer reusing an
// existing bank id over inventing a new mesh. Abstract answers (names, etc.)
// map to the closest tangible stand-in.
//
// PLACEHOLDER DATA: these percentages are made up for prototyping, not real
// survey results.

export const PUZZLES = [
  {
    id: "nyc-breakfast",
    scene: "breakfast",
    background: "place-nyc",
    question: "What type of food do New Yorkers eat or drink most for breakfast? (e.g., grits)",
    emoji: "🍳",
    ranks: {
      5: "PERFECT PLATE!",
      4: "BREAKFAST EXPERT. YOUR PLATE IS NEARLY CLEAN.",
    },
    answers: [
      {
        label: "Bagels and cream cheese",
        pct: 44,
        model: "bagel",
        aliases: ["bagel", "schmear", "bagel with schmear", "everything bagel", "lox", "bialy"],
        broader: ["bread", "carbs", "baked goods"],
      },
      {
        label: "Pastries",
        pct: 20,
        model: "croissant",
        aliases: [
          "croissant", "danish", "muffin", "scone", "donut", "doughnut", "bear claw",
          "pain au chocolat", "cinnamon roll", "babka", "rugelach", "cruller", "turnover",
        ],
        broader: ["baked goods", "carbs", "sweets"],
      },
      {
        label: "Coffee",
        pct: 14,
        model: "coffee",
        aliases: [
          "latte", "espresso", "cappuccino", "cold brew", "iced coffee", "americano", "cortado",
          "flat white", "macchiato", "mocha", "red eye",
        ],
        broader: ["drink", "beverage", "hot drink", "caffeine"],
      },
      {
        label: "Bacon, egg & cheese",
        pct: 9,
        model: "bec",
        aliases: ["egg sandwich", "breakfast sandwich", "bodega sandwich", "egg and cheese", "sausage egg and cheese"],
        broader: ["sandwich"],
      },
      {
        label: "Eggs",
        pct: 5,
        model: "eggs",
        aliases: ["scrambled eggs", "fried eggs", "omelet", "omelette", "egg", "eggs benedict", "frittata"],
        broader: ["protein"],
      },
    ],
  },
  {
    id: "us-seniors-activity",
    scene: "seniors",
    // 70+ in 2026 is mostly boomers (born 1946–56) plus the generation before.
    background: "era-boomer",
    question: "What type of activity do US seniors (70+) most like to do in their free time? (e.g., skateboarding)",
    emoji: "🧓",
    ranks: {
      5: "FULL CALENDAR!",
      4: "PASTIME EXPERT. ONE HOBBY GOT AWAY.",
    },
    answers: [
      {
        label: "Gardening",
        pct: 28,
        model: "watering-can",
        aliases: ["garden", "plants", "yard work", "flowers", "planting", "weeding", "houseplants"],
        broader: ["outdoors", "being outside", "nature"],
      },
      {
        label: "Reading",
        pct: 22,
        model: "book",
        aliases: ["read", "books", "book club", "newspaper", "novels", "magazines", "mysteries"],
        broader: ["learning", "relaxing"],
      },
      {
        label: "Watching TV",
        pct: 18,
        model: "tv",
        aliases: [
          "tv", "shows", "game shows", "the news", "movies",
          "jeopardy", "wheel of fortune", "soap operas", "netflix",
        ],
        broader: ["entertainment", "screen time", "media", "relaxing"],
      },
      {
        label: "Walking",
        pct: 14,
        model: "sneakers",
        aliases: ["walk", "going for walks", "hiking", "mall walking", "stroll"],
        broader: ["exercise", "fitness", "staying active", "outdoors", "being outside"],
      },
      {
        label: "Time with grandkids",
        pct: 10,
        model: "toy-blocks",
        aliases: [
          "grandkids", "grandchildren", "family", "visiting family", "babysitting",
          "grandson", "granddaughter", "grandbabies",
        ],
        broader: ["socializing", "loved ones"],
      },
    ],
  },
  {
    id: "texas-dog-names",
    scene: "dogs",
    background: "place-texas",
    question: "What are the most popular dog names among Texans?",
    emoji: "🐶",
    ranks: {
      5: "BEST IN SHOW!",
      4: "TOP DOG. ONE NAME SLIPPED THE LEASH.",
      1: "RUFF ONE.",
    },
    answers: [
      { label: "Bella", pct: 31, model: "dog-maltese" },
      { label: "Max", pct: 24, model: "dog-pomeranian" },
      { label: "Luna", pct: 17, model: "dog-shiba" },
      { label: "Charlie", pct: 12, model: "dog-corgi" },
      { label: "Cooper", pct: 8, model: "dog-golden" },
    ],
  },
];

// Day 1 of the game. Each day after advances to the next puzzle.
const LAUNCH = new Date(2026, 11, 4);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Today's day number and puzzle. `?day=N` in the URL overrides the date,
 * which is handy for testing a specific puzzle.
 */
export function puzzleForToday(now = new Date(), search = "") {
  const override = Number.parseInt(new URLSearchParams(search).get("day"), 10);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Round, not floor: a DST shift makes one "day" 23 or 25 hours long.
  const sinceLaunch = Math.round((today - LAUNCH) / MS_PER_DAY);
  const day = Math.max(1, override > 0 ? override : sinceLaunch + 1);
  return { day, puzzle: PUZZLES[(day - 1) % PUZZLES.length] };
}

/** When the next puzzle comes out: the next local midnight, the same day boundary puzzleForToday uses. */
export function nextPuzzleAt(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
}
