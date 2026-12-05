import { test } from "node:test";
import assert from "node:assert/strict";
import { answerKey, normalizeCity, tokens } from "../server/normalize.js";
import { aggregateAnswers, largestRemainderPercents } from "../server/aggregate.js";
import { validateSurvey } from "../shared/survey-schema.js";
import { openDb } from "../server/db.js";

test("answer keys group spelling variants", () => {
  assert.equal(answerKey("Bagels w/ cream cheese"), answerKey("bagel and cream cheese"));
  assert.equal(answerKey("Cream cheese & bagel"), answerKey("bagel with cream cheese"));
  assert.equal(answerKey("Pancakes!"), answerKey("pancake"));
  assert.deepEqual(tokens("Hummus"), ["hummus"]);
  assert.deepEqual(tokens("Berries"), ["berry"]);
  assert.deepEqual(tokens("Café au lait"), ["cafe", "au", "lait"]);
});

test("cities normalize to one canonical name", () => {
  for (const raw of ["NYC", "new york", "Brooklyn", "New York, NY", "new york city", "Queens"]) {
    assert.equal(normalizeCity(raw), "New York", raw);
  }
  assert.equal(normalizeCity("Austin, TX"), "Austin");
  assert.equal(normalizeCity("austin tx"), "Austin");
  assert.equal(normalizeCity("Salt Lake City"), "Salt Lake City");
  assert.equal(normalizeCity("Kansas City"), "Kansas City");
  assert.equal(normalizeCity("Philly"), "Philadelphia");
  assert.equal(normalizeCity("  "), "");
});

test("percentages always total exactly 100", () => {
  assert.deepEqual(largestRemainderPercents([1, 1, 1], 3), [34, 33, 33]);
  assert.deepEqual(largestRemainderPercents([0, 0], 0), [0, 0]);
  const p = largestRemainderPercents([7, 5, 3, 2, 2, 1], 20);
  assert.equal(p.reduce((a, b) => a + b), 100);
});

test("aggregation without groups buckets by normalized text", () => {
  const { n, buckets } = aggregateAnswers(["Bagel", "bagels", "BAGEL!", "Eggs", "egg", "Coffee", "  "]);
  assert.equal(n, 6); // blank answer ignored
  assert.deepEqual(
    buckets.map((b) => [b.label, b.pct]),
    [["Bagel", 50], ["Egg", 33], ["Coffee", 17]],
  );
});

test("aggregation maps answers into research buckets and splits multi-item answers", () => {
  const groups = [
    { label: "Bagel & cream cheese", aliases: ["bagel", "bagels", "everything bagel"] },
    { label: "Coffee", aliases: ["coffee", "latte", "cold brew"] },
    { label: "Coffee cake", aliases: ["coffee cake"] },
  ];
  const values = ["everything bagel w/ lox", "Bagel and coffee", "iced latte", "coffee cake", "Oatmeal"];
  const { n, buckets } = aggregateAnswers(values, groups);
  assert.equal(n, 5);
  const byLabel = Object.fromEntries(buckets.map((b) => [b.label, b]));
  assert.equal(byLabel["Bagel & cream cheese"].votes, 1.5);
  assert.equal(byLabel["Coffee"].votes, 1.5); // "coffee cake" is not also coffee
  assert.equal(byLabel["Coffee cake"].votes, 1);
  assert.equal(byLabel["Oatmeal"].votes, 1);
  assert.equal(buckets.reduce((s, b) => s + b.pct, 0), 100);
});

test("survey validation whitelists and trims fields", () => {
  const ok = validateSurvey({
    respondent_id: "abc12345-xyz",
    gender: "Woman",
    age_range: "25-34",
    city: "  Brooklyn ",
    answers: { breakfast: " Bagel ", food: "Pizza", drink: "Coffee", bogus: "x", hobby: "" },
    extra: "ignored",
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value.answers, { breakfast: "Bagel", food: "Pizza", drink: "Coffee" });
  assert.equal(ok.value.city, "Brooklyn");

  const bad = validateSurvey({ gender: "x", answers: { food: "Pizza" } });
  assert.equal(bad.ok, false);
  assert.deepEqual(Object.keys(bad.errors).sort(), ["age_range", "answers", "city", "gender", "respondent_id"]);
});

test("db: retaking the survey updates instead of double counting; filters apply", () => {
  const repo = openDb(":memory:");
  const base = { gender: "Man", age_range: "25-34", answers: { breakfast: "Bagel", food: "Pizza", drink: "Coffee" } };
  assert.equal(repo.saveSurveyResponse({ ...base, respondent_id: "r1-aaaaaaa", city: "NYC" }).updated, false);
  assert.equal(repo.saveSurveyResponse({ ...base, respondent_id: "r1-aaaaaaa", city: "Brooklyn", answers: { breakfast: "Eggs", food: "Pizza", drink: "Tea" } }).updated, true);
  repo.saveSurveyResponse({ ...base, respondent_id: "r2-aaaaaaa", city: "Chicago", gender: "Woman" });

  assert.deepEqual(repo.surveyValues("breakfast", { city: "new york city" }), ["Eggs"]);
  assert.deepEqual(repo.surveyValues("breakfast", {}).sort(), ["Bagel", "Eggs"]);
  assert.deepEqual(repo.surveyValues("breakfast", { genders: ["Woman"] }), ["Bagel"]);
  assert.deepEqual(repo.surveyValues("breakfast", { age_ranges: ["65+"] }), []);
  assert.equal(repo.surveySummary().total, 2);
  repo.close();
});
