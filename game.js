// Game rules and answer matching. No DOM here, so it can be tested in Node.

export const MAX_HEARTS = 3;
export const GUESS_SECONDS = 25;

// Filler words that shouldn't decide whether a guess matches.
const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "with", "w", "of", "some", "my", "their", "your",
]);

// Shorthand that should count as its long form in every puzzle.
// Puzzle-specific shorthand belongs in that answer's `aliases` instead.
const ABBREVIATIONS = {
  blt: "bacon lettuce tomato",
  bec: "bacon egg cheese",
  pbj: "peanut butter jelly",
  oj: "orange juice",
  tv: "television",
};

/** Plural → singular, tuned so both forms of a word land on the same stem. */
function singular(word) {
  let w = word;
  if (w.length > 3 && !/(ss|us|is)$/.test(w)) {
    if (/(ch|sh|x|z|ss|o)es$/.test(w)) w = w.slice(0, -2); // sandwiches, glasses, potatoes
    else if (w.endsWith("s")) w = w.slice(0, -1); // bagels, eggs, pastries → pastrie
  }
  // pastrie/pastry, cookie/cookies, movie/movies all meet at "-y".
  if (w.length > 3 && w.endsWith("ie")) w = w.slice(0, -2) + "y";
  return w;
}

/**
 * Turn free text into comparable form:
 * - tokens: cleaned, expanded, singular words ("bagel", "cream", "cheese")
 * - key: tokens with the spaces removed, so "cold brew" === "coldbrew"
 * - raw / rawKey: the same before singularizing, so a typo inside a plural
 *   ("pastreis") can still be compared to the plural it was aiming for
 */
export function parse(text) {
  const raw = String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents: café → cafe
    .replace(/[.'’&]/g, "") // B.L.T. → blt, PB&J → pbj, grandma's → grandmas
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .flatMap((w) => (ABBREVIATIONS[w] ?? w).split(" "))
    .filter((w) => w && !STOPWORDS.has(w));
  const tokens = raw.map(singular);
  return { tokens, key: tokens.join(""), raw, rawKey: raw.join("") };
}

/** Edit distance where a swapped pair of letters (bagle/bagel) costs one edit. */
function editDistance(a, b) {
  const d = [];
  for (let i = 0; i <= a.length; i++) d.push([i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** How many typos to forgive: none for short words, so "egg" never matches "eel". */
function typoAllowance(length) {
  if (length >= 9) return 2;
  if (length >= 5) return 1;
  return 0;
}

function isClose(guess, target) {
  if (guess === target) return true;
  const allowance = typoAllowance(target.length);
  if (Math.abs(guess.length - target.length) > allowance) return false;
  // People rarely mistype the first letter, and allowing it lets real
  // different words through ("talking" would count as "walking").
  if (guess[0] !== target[0]) return false;
  return editDistance(guess, target) <= allowance;
}

/** Exact or near-exact (typo) match; no partial credit for containing it. */
function isSameTerm(guess, form) {
  return isClose(guess.key, form.key) || isClose(guess.rawKey, form.rawKey);
}

/** How well a parsed guess fits one form of an answer. 0 = no match. */
function matchScore(guess, form) {
  if (!form.key) return 0;
  if (guess.key === form.key) return 3000;
  if (isSameTerm(guess, form)) return 2000;
  // The guess says the answer plus more ("bagel w/ cream cheese" ⊇ "bagel").
  // Being more specific than needed is still right, so it gets full credit.
  // Longer contained forms win, so "bacon egg and cheese on a bagel" is the BEC.
  const contained = form.tokens.every((t, i) =>
    guess.tokens.some((g, j) => isClose(g, t) || isClose(guess.raw[j], form.raw[i]))
  );
  return contained ? 1000 + form.key.length : 0;
}

export function createGame(puzzle, maxHearts = MAX_HEARTS) {
  const answers = puzzle.answers.map((answer) => ({
    ...answer,
    forms: [answer.label, ...(answer.aliases ?? [])].map(parse),
  }));
  // Categories above an answer ("carbs" for bagels), from every answer.
  const broadForms = puzzle.answers.flatMap((answer) => answer.broader ?? []).map(parse).filter((f) => f.key);
  const found = new Set();
  const misses = [];
  let hearts = maxHearts;

  const status = () => {
    if (found.size === answers.length) return "won";
    if (hearts === 0) return "lost";
    return "playing";
  };

  /** Index of the best-matching answer among those `eligible`, or -1. */
  const bestMatch = (guess, eligible) => {
    let best = -1;
    let bestScore = 0;
    answers.forEach((answer, i) => {
      if (!eligible(i)) return;
      for (const form of answer.forms) {
        const score = matchScore(guess, form);
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      }
    });
    return best;
  };

  /**
   * Resolve one guess. `kind` is one of:
   * correct   — revealed a new answer (`index`)
   * duplicate — matches an answer already on the board (`index`), no penalty
   * broad     — a category above an answer ("carbs" for bagels), no penalty;
   *             the player should try again with something more specific
   * repeat    — same wrong guess as before (typos included), no penalty
   * wrong     — not on the board, costs a heart
   * empty     — nothing meaningful typed (UI should not submit these)
   * over      — game already finished
   */
  const guess = (text) => {
    if (status() !== "playing") return { kind: "over", status: status() };
    const parsed = parse(text);
    if (!parsed.key) return { kind: "empty", status: status() };

    const index = bestMatch(parsed, (i) => !found.has(i));
    if (index >= 0) {
      found.add(index);
      return { kind: "correct", index, status: status() };
    }

    const already = bestMatch(parsed, (i) => found.has(i));
    if (already >= 0) return { kind: "duplicate", index: already, status: status() };

    if (broadForms.some((form) => isSameTerm(parsed, form))) {
      return { kind: "broad", status: status() };
    }

    if (misses.some((miss) => isClose(parsed.key, miss))) {
      return { kind: "repeat", status: status() };
    }

    misses.push(parsed.key);
    hearts -= 1;
    return { kind: "wrong", status: status() };
  };

  /** Timer hit 0 with no answer typed — costs a heart. */
  const timeout = () => {
    if (status() !== "playing") return { kind: "over", status: status() };
    hearts -= 1;
    return { kind: "timeout", status: status() };
  };

  return {
    answers: puzzle.answers,
    guess,
    timeout,
    isFound: (i) => found.has(i),
    get hearts() {
      return hearts;
    },
    get status() {
      return status();
    },
  };
}
