import { test } from "node:test";
import assert from "node:assert/strict";
import { createGame, MAX_HEARTS } from "../game.js";
import { PUZZLES } from "../puzzles.js";

const puzzle = (id) => PUZZLES.find((p) => p.id === id);
const labelOf = (game, result) => game.answers[result.index]?.label;

test("guesses more specific than the answer get full credit", () => {
  const cases = {
    "BLT on a bagel": "Bagels and cream cheese",
    "everything bagel with lox": "Bagels and cream cheese",
    "almond croissant": "Pastries",
    "pain au chocolat": "Pastries",
    "flat white": "Coffee",
    "iced oat latte": "Coffee",
    "sausage egg and cheese": "Bacon, egg & cheese",
    "eggs benedict": "Eggs",
  };
  for (const [guess, label] of Object.entries(cases)) {
    const game = createGame(puzzle("nyc-breakfast"));
    const result = game.guess(guess);
    assert.equal(result.kind, "correct", guess);
    assert.equal(labelOf(game, result), label, guess);
    assert.equal(game.hearts, MAX_HEARTS, guess);
  }
});

test("guesses broader than an answer bounce back without costing a heart", () => {
  const game = createGame(puzzle("nyc-breakfast"));
  for (const guess of ["carbs", "Bread", "baked good", "sandwich", "a hot drink", "beverages"]) {
    assert.equal(game.guess(guess).kind, "broad", guess);
  }
  assert.equal(game.hearts, MAX_HEARTS);
  // Still broad after the answer under it is found, and still free.
  assert.equal(game.guess("bagel").kind, "correct");
  assert.equal(game.guess("carbs").kind, "broad");
  assert.equal(game.hearts, MAX_HEARTS);
});

test("broad terms work in other puzzles", () => {
  const game = createGame(puzzle("us-seniors-activity"));
  assert.equal(game.guess("exercise").kind, "broad");
  assert.equal(game.guess("entertainment").kind, "broad");
  assert.equal(labelOf(game, game.guess("Jeopardy")), "Watching TV");
  assert.equal(game.hearts, MAX_HEARTS);
});

test("unrelated guesses still cost a heart", () => {
  const game = createGame(puzzle("nyc-breakfast"));
  assert.equal(game.guess("pancakes").kind, "wrong");
  assert.equal(game.guess("grits").kind, "wrong");
  assert.equal(game.hearts, MAX_HEARTS - 2);
});
