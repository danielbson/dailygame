import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_RANKS,
  EMPTY_STATS,
  STATS_KEY,
  formatCountdown,
  loadStats,
  rankLine,
  rankTitle,
  recordResult,
  saveStats,
  shareText,
  shortUrl,
  statRows,
  winPercent,
} from "../results.js";
import { PUZZLES, nextPuzzleAt } from "../puzzles.js";

const play = (stats, day, found) => recordResult(stats, { day, found, total: 5 });

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
  };
}

test("rank lines follow the score, with 0 sharing 1's line", () => {
  assert.equal(rankLine(5), DEFAULT_RANKS[5]);
  assert.equal(rankLine(3), "SOLID HAUL.");
  assert.equal(rankLine(1), "TOUGH ONE.");
  assert.equal(rankLine(0), "TOUGH ONE.");
});

test("a puzzle's own rank lines replace only the ones it sets", () => {
  const breakfast = PUZZLES.find((p) => p.id === "nyc-breakfast");
  assert.equal(rankLine(5, breakfast.ranks), "PERFECT PLATE!");
  assert.match(rankLine(4, breakfast.ranks), /^BREAKFAST EXPERT\./);
  assert.equal(rankLine(3, breakfast.ranks), "SOLID HAUL.");
  assert.equal(rankLine(0, breakfast.ranks), "TOUGH ONE.");
});

test("every puzzle has an uppercase rank line for every score, none about another puzzle", () => {
  for (const puzzle of PUZZLES) {
    for (const key of Object.keys(puzzle.ranks ?? {})) {
      assert.ok(["1", "2", "3", "4", "5"].includes(key), `${puzzle.id}: rank key ${key}`);
    }
    for (let found = 0; found <= 5; found++) {
      const line = rankLine(found, puzzle.ranks);
      assert.ok(line, `${puzzle.id}: ${found}`);
      assert.equal(line, line.toUpperCase(), `${puzzle.id}: ${found}`);
      if (puzzle.id !== "nyc-breakfast") assert.doesNotMatch(line, /BREAKFAST|PLATE/, `${puzzle.id}: ${found}`);
    }
  }
});

test("share text: the exact format, spoiler-free", () => {
  const answers = [true, true, true, true, false].map((found, i) => ({ label: `answer ${i}`, found }));
  const text = shareText({ gameName: "COPYCAT", day: 1, emoji: "🍳", answers, heartsLeft: 2, url: "https://example.com" });
  assert.equal(text, "COPYCAT Day 1 🍳\n⬛⬛⬛⬛⬜ 4/5\n❤️❤️🖤\nhttps://example.com");
  assert.doesNotMatch(text, /answer/);
});

test("share text: squares in rank order, always three hearts, no emoji when unset", () => {
  const answers = [false, true, false, true, false].map((found) => ({ found }));
  const lines = shareText({ gameName: "COPYCAT", day: 3, answers, heartsLeft: 0, url: "https://example.com" }).split("\n");
  assert.deepEqual(lines, ["COPYCAT Day 3", "⬜⬛⬜⬛⬜ 2/5", "🖤🖤🖤", "https://example.com"]);
  const won = shareText({ gameName: "COPYCAT", day: 3, answers: answers.map(() => ({ found: true })), heartsLeft: 3, url: "u" });
  assert.equal(won.split("\n")[2], "❤️❤️❤️");
});

test("every puzzle's emoji, when set, is one short emoji", () => {
  for (const puzzle of PUZZLES) {
    if (puzzle.emoji === undefined) continue;
    assert.match(puzzle.emoji, /^\p{Extended_Pictographic}/u, puzzle.id);
    assert.ok([...puzzle.emoji].length <= 3, puzzle.id);
  }
});

test("rank title is the rank line's first sentence, minus its period", () => {
  const breakfast = PUZZLES.find((p) => p.id === "nyc-breakfast");
  assert.equal(rankTitle(4, breakfast.ranks), "BREAKFAST EXPERT");
  assert.equal(rankTitle(5, breakfast.ranks), "PERFECT PLATE!");
  assert.equal(rankTitle(3), "SOLID HAUL");
  assert.equal(rankTitle(2), "CLOSE!");
});

test("short url drops the scheme, www and trailing slash", () => {
  assert.equal(shortUrl("https://www.copycat.example/"), "copycat.example");
  assert.equal(shortUrl("http://localhost:5173/"), "localhost:5173");
  assert.equal(shortUrl("https://example.com/play"), "example.com/play");
});

test("countdown reads HH:MM:SS and never goes negative", () => {
  assert.equal(formatCountdown((5 * 3600 + 3 * 60 + 12) * 1000), "05:03:12");
  assert.equal(formatCountdown(400), "00:00:01");
  assert.equal(formatCountdown(0), "00:00:00");
  assert.equal(formatCountdown(-5000), "00:00:00");
  assert.equal(formatCountdown(24 * 3600 * 1000), "24:00:00");
});

test("the next puzzle comes out at the next local midnight", () => {
  const next = nextPuzzleAt(new Date(2026, 11, 15, 18, 56, 48));
  assert.deepEqual(next, new Date(2026, 11, 16));
  assert.deepEqual(nextPuzzleAt(new Date(2026, 11, 31, 23, 59)), new Date(2027, 0, 1));
  assert.deepEqual(nextPuzzleAt(new Date(2026, 11, 16, 0, 0, 0)), new Date(2026, 11, 17));
});

test("wins on back-to-back days build a streak; a loss or a skipped day resets it", () => {
  let stats = EMPTY_STATS;
  stats = play(stats, 1, 5);
  stats = play(stats, 2, 5);
  stats = play(stats, 3, 5);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.bestStreak, 3);

  stats = play(stats, 4, 4);
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.bestStreak, 3);

  stats = play(stats, 5, 5);
  assert.equal(stats.currentStreak, 1);

  stats = play(stats, 7, 5); // skipped day 6
  assert.equal(stats.currentStreak, 1);

  assert.equal(stats.played, 6);
  assert.equal(stats.wins, 5);
  assert.equal(winPercent(stats), 83);
  assert.deepEqual(stats.history, { 1: 5, 2: 5, 3: 5, 4: 4, 5: 5, 7: 5 });
});

test("only the first finish of a day counts", () => {
  const once = play(EMPTY_STATS, 1, 2);
  assert.equal(play(once, 1, 5), once);
});

test("status bars: win % is the value, streak is against best, played and best are full", () => {
  const rows = statRows({ played: 12, wins: 10, currentStreak: 4, bestStreak: 7 });
  assert.deepEqual(
    rows.map((r) => [r.label, r.value]),
    [["PLAYED", 12], ["WIN %", 83], ["STREAK", 4], ["BEST", 7]]
  );
  assert.equal(rows[0].fill, 1);
  assert.equal(rows[1].fill, 0.83);
  assert.equal(rows[2].fill, 4 / 7);
  assert.equal(rows[3].fill, 1);
  // Nothing played yet: empty bars, no dividing by zero.
  assert.deepEqual(statRows(EMPTY_STATS).map((r) => r.fill), [0, 0, 0, 0]);
});

test("stats survive a save and load", () => {
  const storage = memoryStorage();
  const stats = play(play(EMPTY_STATS, 1, 5), 2, 3);
  assert.equal(saveStats(storage, stats), true);
  assert.deepEqual(loadStats(storage), stats);
});

test("missing, broken or blocked storage reads as a fresh start", () => {
  assert.deepEqual(loadStats(memoryStorage()), EMPTY_STATS);
  assert.deepEqual(loadStats(memoryStorage({ [STATS_KEY]: "{not json" })), EMPTY_STATS);
  assert.deepEqual(loadStats(null), EMPTY_STATS);
  const partial = loadStats(memoryStorage({ [STATS_KEY]: JSON.stringify({ played: 3, wins: "x" }) }));
  assert.equal(partial.played, 3);
  assert.equal(partial.wins, 0);
  const full = { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); } };
  assert.equal(saveStats(full, EMPTY_STATS), false);
});
