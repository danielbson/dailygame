import { answerKey, sentenceCase, tokens } from "./normalize.js";

/**
 * Turn raw survey answers into ranked buckets with percentages.
 *
 * `groups` (optional) are known answer buckets, usually the research agent's
 * answers with their aliases: [{ label, aliases: [...] }]. A response joins a
 * group when every token of one of the group's spellings appears in it, so
 * "everything bagel w/ cream cheese" lands in "Bagel & cream cheese".
 *
 * A response that mentions several groups ("bagel and coffee") splits its one
 * vote between them, so percentages are shares of respondents and never total
 * more than 100. Responses that match no group are bucketed by their own
 * normalized text.
 *
 * Returns { n, buckets: [{ label, pct, votes, aliases }] }, most popular first.
 */
export function aggregateAnswers(values, groups = []) {
  const matchers = groups.map((g) => ({
    label: g.label,
    spellings: uniqueTokenSets([g.label, ...(g.aliases ?? [])]),
  }));

  const buckets = new Map(); // key → { label, votes, spellings: Map(raw → count) }
  const bucket = (key, label) => {
    if (!buckets.has(key)) buckets.set(key, { label, votes: 0, spellings: new Map() });
    return buckets.get(key);
  };

  let n = 0;
  for (const raw of values) {
    const responseTokens = new Set(tokens(raw));
    if (!responseTokens.size) continue;
    n += 1;

    const hits = matchGroups(responseTokens, matchers);
    const targets = hits.length
      ? hits.map((label) => bucket(`group:${label}`, label))
      : [bucket(`text:${answerKey(raw)}`, null)];
    for (const b of targets) {
      b.votes += 1 / targets.length;
      const spelling = raw.trim().toLowerCase();
      b.spellings.set(spelling, (b.spellings.get(spelling) ?? 0) + 1);
    }
  }

  const list = [...buckets.values()].map((b) => {
    const bySpelling = [...b.spellings.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    return {
      // Ungrouped buckets are labeled with their most common spelling.
      label: b.label ?? sentenceCase(bySpelling[0][0]),
      votes: b.votes,
      aliases: bySpelling.map(([s]) => s).slice(0, 10),
    };
  });

  // Rank first so rounding leftovers go to earlier ties and the displayed
  // percentages never increase down the list.
  list.sort((a, b) => b.votes - a.votes || a.label.localeCompare(b.label));
  const pcts = largestRemainderPercents(list.map((b) => b.votes), n);
  list.forEach((b, i) => {
    b.pct = pcts[i];
    b.votes = round2(b.votes);
  });
  return { n, buckets: list };
}

function uniqueTokenSets(spellings) {
  const seen = new Set();
  const sets = [];
  for (const s of spellings) {
    const t = [...new Set(tokens(s))];
    const key = t.slice().sort().join(" ");
    if (!t.length || seen.has(key)) continue;
    seen.add(key);
    sets.push(t);
  }
  return sets;
}

/** Labels of the groups a response belongs to (most specific match wins). */
function matchGroups(responseTokens, matchers) {
  const best = []; // [{ label, size, set }]
  for (const m of matchers) {
    let top = null;
    for (const spelling of m.spellings) {
      if (spelling.every((t) => responseTokens.has(t)) && (!top || spelling.length > top.length)) top = spelling;
    }
    if (top) best.push({ label: m.label, set: new Set(top) });
  }
  // Drop a match fully contained in a more specific one: "coffee cake" should
  // not also count as "Coffee" when a "Coffee cake" group exists.
  return best
    .filter((a) => !best.some((b) => b !== a && b.set.size > a.set.size && [...a.set].every((t) => b.set.has(t))))
    .map((a) => a.label);
}

/** Integer percents of `total` that sum to exactly 100 (or 0 when total is 0). */
export function largestRemainderPercents(counts, total) {
  if (!total) return counts.map(() => 0);
  const exact = counts.map((c) => (c / total) * 100);
  const floors = exact.map(Math.floor);
  let remaining = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - Math.floor(e) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remaining <= 0) break;
    floors[i] += 1;
    remaining -= 1;
  }
  return floors;
}

const round2 = (x) => Math.round(x * 100) / 100;
