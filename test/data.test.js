import { test } from "node:test";
import assert from "node:assert/strict";
import { answerKey, normalizeCity, tokens } from "../server/normalize.js";
import { aggregateAnswers, largestRemainderPercents } from "../server/aggregate.js";
import { DAILY_QUESTIONS, SURVEY_QUESTIONS, surveyQuestionForDay, validateSurvey } from "../shared/survey-schema.js";
import { openDb } from "../server/db.js";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
    age_range: "25-34",
    city: "  Brooklyn ",
    region: "Midwest",
    life_stages: ["Parent", "bogus", "Working"],
    answers: { breakfast: " Bagel ", food: "Pizza", drink: "Coffee", bogus: "x", hobby: "" },
    extra: "ignored",
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value.answers, { breakfast: "Bagel", food: "Pizza", drink: "Coffee" });
  assert.equal(ok.value.city, "Brooklyn");
  assert.deepEqual(ok.value.life_stages, ["Working", "Parent"]); // known ones, in a fixed order
  assert.equal("extra" in ok.value, false);

  // Life stage is optional; everything else is required.
  const bad = validateSurvey({ region: "Mars", answers: { bogus: "Pizza" } });
  assert.equal(bad.ok, false);
  assert.deepEqual(Object.keys(bad.errors).sort(), ["age_range", "answers", "city", "region", "respondent_id"]);
});

test("db: retaking the survey updates instead of double counting; filters apply", () => {
  const repo = openDb(":memory:");
  const base = { age_range: "25-34", region: "Northeast", life_stages: ["Working"], answers: { breakfast: "Bagel", food: "Pizza", drink: "Coffee" } };
  assert.equal(repo.saveSurveyResponse({ ...base, respondent_id: "r1-aaaaaaa", city: "NYC" }).updated, false);
  assert.equal(repo.saveSurveyResponse({ ...base, respondent_id: "r1-aaaaaaa", city: "Brooklyn", answers: { breakfast: "Eggs", food: "Pizza", drink: "Tea" } }).updated, true);
  repo.saveSurveyResponse({ ...base, respondent_id: "r2-aaaaaaa", city: "Chicago", region: "Midwest", life_stages: ["Working", "Parent"] });
  repo.saveSurveyResponse({ ...base, respondent_id: "r3-aaaaaaa", city: "Austin", region: "Southwest", life_stages: [], answers: { breakfast: "Tacos" } });

  assert.deepEqual(repo.surveyValues("breakfast", { city: "new york city" }), ["Eggs"]);
  assert.deepEqual(repo.surveyValues("breakfast", {}).sort(), ["Bagel", "Eggs", "Tacos"]);
  assert.deepEqual(repo.surveyValues("breakfast", { regions: ["Midwest", "Southwest"] }).sort(), ["Bagel", "Tacos"]);
  // A working parent counts as a parent.
  assert.deepEqual(repo.surveyValues("breakfast", { life_stages: ["Parent"] }), ["Bagel"]);
  assert.deepEqual(repo.surveyValues("breakfast", { life_stages: ["Working", "Retired"] }).sort(), ["Bagel", "Eggs"]);
  assert.deepEqual(repo.surveyValues("breakfast", { age_ranges: ["65+"] }), []);
  assert.equal(repo.surveySummary().total, 3);
  repo.close();
});

test("db: databases from before region and life stage get the new columns", () => {
  const file = join(mkdtempSync(join(tmpdir(), "dailygame-")), "old.db");
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE survey_responses (
    id INTEGER PRIMARY KEY, respondent_id TEXT NOT NULL UNIQUE, gender TEXT NOT NULL, age_range TEXT NOT NULL,
    city_raw TEXT NOT NULL, city TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  old.exec(`INSERT INTO survey_responses VALUES (1, 'old-aaaaaaaa', 'Woman', '25-34', 'NYC', 'New York', 't', 't')`);
  old.close();

  const repo = openDb(file);
  repo.saveSurveyResponse({ respondent_id: "new-aaaaaaa", age_range: "18-24", city: "NYC", region: "West", life_stages: ["Student"], answers: { animal: "Owl" } });
  assert.deepEqual(repo.surveyValues("animal", { regions: ["West"], life_stages: ["Student"] }), ["Owl"]);
  assert.equal(repo.surveySummary().total, 2);
  repo.close();
});

test("daily survey: one question per day, cycling through the bank", () => {
  assert.equal(DAILY_QUESTIONS.length, 30);
  const ids = SURVEY_QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, "survey ids are unique");
  for (const q of SURVEY_QUESTIONS) {
    assert.ok(q.prompt && q.placeholder, q.id);
  }
  assert.equal(surveyQuestionForDay(1), DAILY_QUESTIONS[0]);
  assert.equal(surveyQuestionForDay(30), DAILY_QUESTIONS[29]);
  assert.equal(surveyQuestionForDay(31), DAILY_QUESTIONS[0]);
  assert.ok(!surveyQuestionForDay(5).retired);

  const one = validateSurvey({
    respondent_id: "abc12345-xyz",
    age_range: "35-44",
    city: "Austin",
    region: "Southwest",
    answers: { [surveyQuestionForDay(1).id]: "Oatmeal" },
  });
  assert.equal(one.ok, true);
});

test("db: a day's answer adds to earlier days' answers instead of replacing them", () => {
  const repo = openDb(":memory:");
  const who = { respondent_id: "r1-aaaaaaa", age_range: "18-24", city: "NYC", region: "Northeast" };
  repo.saveSurveyResponse({ ...who, answers: { breakfast_dish: "Oatmeal" } });
  repo.saveSurveyResponse({ ...who, answers: { game_food: "Hot dog" } });
  repo.saveSurveyResponse({ ...who, answers: { game_food: "Nachos" } });
  assert.deepEqual(repo.surveyValues("breakfast_dish", { city: "New York" }), ["Oatmeal"]);
  assert.deepEqual(repo.surveyValues("game_food", {}), ["Nachos"]);
  assert.equal(repo.surveySummary().total, 1);
  repo.close();
});
