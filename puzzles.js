// Daily puzzles. Each has a question about a specific group of people and its
// top five survey answers, ranked. `aliases` are other ways people might say
// the same answer. Spacing, punctuation, plurals and small typos are handled
// automatically (see game.js), so only list genuinely different words.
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
    question: "Name the most eaten breakfast items (food and drinks) by New Yorkers.",
    answers: [
      {
        label: "Bagels and cream cheese",
        pct: 44,
        model: "bagel",
        aliases: ["bagel", "schmear", "bagel with schmear", "everything bagel"],
      },
      {
        label: "Pastries",
        pct: 20,
        model: "croissant",
        aliases: ["croissant", "danish", "muffin", "scone", "donut", "doughnut", "bear claw"],
      },
      {
        label: "Coffee",
        pct: 14,
        model: "coffee",
        aliases: ["latte", "espresso", "cappuccino", "cold brew", "iced coffee", "americano", "cortado"],
      },
      {
        label: "Bacon, egg & cheese",
        pct: 9,
        model: "bec",
        aliases: ["egg sandwich", "breakfast sandwich", "bodega sandwich"],
      },
      {
        label: "Eggs",
        pct: 5,
        model: "eggs",
        aliases: ["scrambled eggs", "fried eggs", "omelet", "omelette", "egg"],
      },
    ],
  },
  {
    id: "us-seniors-activity",
    scene: "seniors",
    question: "In the US, what are seniors' (70+) favorite activities?",
    answers: [
      {
        label: "Gardening",
        pct: 28,
        model: "watering-can",
        aliases: ["garden", "plants", "yard work"],
      },
      {
        label: "Reading",
        pct: 22,
        model: "book",
        aliases: ["read", "books", "book club", "newspaper"],
      },
      {
        label: "Watching TV",
        pct: 18,
        model: "tv",
        aliases: ["tv", "shows", "game shows", "the news", "movies"],
      },
      {
        label: "Walking",
        pct: 14,
        model: "sneakers",
        aliases: ["walk", "going for walks", "hiking", "mall walking"],
      },
      {
        label: "Time with grandkids",
        pct: 10,
        model: "toy-blocks",
        aliases: ["grandkids", "grandchildren", "family", "visiting family", "babysitting"],
      },
    ],
  },
  {
    id: "texas-dog-names",
    scene: "dogs",
    question: "What are the most popular dog names among Texans?",
    answers: [
      { label: "Bella", pct: 31, model: "dog-spaniel" },
      { label: "Max", pct: 24, model: "dog-lab" },
      { label: "Luna", pct: 17, model: "dog-husky" },
      { label: "Charlie", pct: 12, model: "dog-beagle" },
      { label: "Cooper", pct: 8, model: "dog-corgi" },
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
