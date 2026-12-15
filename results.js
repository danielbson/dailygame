// End-of-game results: rank lines, the share text, and the player's stats.
// No DOM here, so it can be tested in Node.

export const GAME_NAME = "COPYCAT";

/**
 * The line under the result headline, by how many answers were found.
 * `1` covers 0 too. These suit any question; a puzzle can theme any of them
 * with its own `ranks` (see puzzles.js), and the rest come from here.
 */
export const DEFAULT_RANKS = {
  5: "PERFECT RUN!",
  4: "ALMOST PERFECT.",
  3: "SOLID HAUL.",
  2: "CLOSE!",
  1: "TOUGH ONE.",
};

export function rankLine(found, ranks = {}) {
  const key = Math.min(Math.max(found, 1), 5);
  return ranks[key] ?? DEFAULT_RANKS[key];
}

/**
 * The short rank title for the share image: the rank line's first sentence,
 * without its period. "BREAKFAST EXPERT. YOUR PLATE IS…" → "BREAKFAST EXPERT".
 */
export function rankTitle(found, ranks) {
  const line = rankLine(found, ranks);
  const first = line.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? line;
  return first.replace(/\.$/, "");
}

/** "https://www.example.com/" → "example.com", for the share image. */
export function shortUrl(url) {
  return String(url).replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
}

/**
 * Spoiler-free result text: no answers, just which ranks were found.
 *
 * COPYCAT Day 1 🍳
 * ⬛⬛⬛⬛⬜ 4/5
 * ❤️❤️🖤
 * https://example.com
 */
export function shareText({ gameName = GAME_NAME, day, emoji, answers, heartsLeft, maxHearts = 3, url }) {
  const found = answers.filter((a) => a.found).length;
  const grid = answers.map((a) => (a.found ? "⬛" : "⬜")).join("");
  const left = Math.min(Math.max(heartsLeft, 0), maxHearts);
  return [
    [`${gameName} Day ${day}`, emoji].filter(Boolean).join(" "),
    `${grid} ${found}/${answers.length}`,
    "❤️".repeat(left) + "🖤".repeat(maxHearts - left),
    url,
  ]
    .filter(Boolean)
    .join("\n");
}

/** "05:03:12". Rounds up, so the last second shows 00:00:01, not 00:00:00. */
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
}

// —— Stats, kept in localStorage ——

export const STATS_KEY = "dailygame.stats";

export const EMPTY_STATS = Object.freeze({
  played: 0,
  wins: 0,
  currentStreak: 0,
  bestStreak: 0,
  lastPlayedDay: null,
  history: Object.freeze({}), // day number → answers found
});

/**
 * Stats after finishing `day`. A win is finding every answer. The streak
 * counts wins on back-to-back days: a loss or a skipped day starts it over.
 * Only the first finish of a day counts; replaying it changes nothing.
 */
export function recordResult(stats, { day, found, total }) {
  if (Object.hasOwn(stats.history, day)) return stats;
  const won = found === total;
  const continues = stats.lastPlayedDay === day - 1;
  const currentStreak = won ? (continues ? stats.currentStreak + 1 : 1) : 0;
  return {
    played: stats.played + 1,
    wins: stats.wins + (won ? 1 : 0),
    currentStreak,
    bestStreak: Math.max(stats.bestStreak, currentStreak),
    lastPlayedDay: day,
    history: { ...stats.history, [day]: found },
  };
}

export function winPercent(stats) {
  return stats.played ? Math.round((stats.wins / stats.played) * 100) : 0;
}

/** The STATUS rows: label, value, and how full the bar is (0–1). */
export function statRows(stats) {
  const winPct = winPercent(stats);
  const full = (n) => (n > 0 ? 1 : 0);
  return [
    { label: "PLAYED", value: stats.played, fill: full(stats.played) },
    { label: "WIN %", value: winPct, fill: winPct / 100 },
    {
      label: "STREAK",
      value: stats.currentStreak,
      fill: stats.bestStreak ? Math.min(1, stats.currentStreak / stats.bestStreak) : 0,
    },
    { label: "BEST", value: stats.bestStreak, fill: full(stats.bestStreak) },
  ];
}

const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);

/** Read stats from `storage` (localStorage). Anything missing or broken reads as a fresh start. */
export function loadStats(storage) {
  let saved;
  try {
    saved = JSON.parse(storage.getItem(STATS_KEY) ?? "null");
  } catch {
    saved = null;
  }
  if (!saved || typeof saved !== "object") return EMPTY_STATS;
  const history = {};
  if (saved.history && typeof saved.history === "object") {
    for (const [day, found] of Object.entries(saved.history)) history[day] = count(found);
  }
  return {
    played: count(saved.played),
    wins: count(saved.wins),
    currentStreak: count(saved.currentStreak),
    bestStreak: count(saved.bestStreak),
    lastPlayedDay: Number.isInteger(saved.lastPlayedDay) ? saved.lastPlayedDay : null,
    history,
  };
}

/** Save stats; a full or blocked storage (private browsing) just doesn't save. */
export function saveStats(storage, stats) {
  try {
    storage.setItem(STATS_KEY, JSON.stringify(stats));
    return true;
  } catch {
    return false;
  }
}
