// Single source of truth for the player survey. Imported by the survey page
// (browser) and the API server (validation + aggregation), so the form and the
// data model can never drift apart.
//
// Adding a question: append to SURVEY_QUESTIONS with a new stable `id`. Never
// rename or reuse an id. Stored answers are keyed by it.

export const GENDERS = ["Woman", "Man", "Non-binary", "Another identity", "Prefer not to say"];

export const AGE_RANGES = ["Under 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];

// Matches the game's guess input, so survey answers read like game answers.
export const ANSWER_MAX_LENGTH = 22;
export const CITY_MAX_LENGTH = 40;

// One short free-text answer each. Every one is optional, but a submission
// needs at least MIN_ANSWERS of them.
export const SURVEY_QUESTIONS = [
  { id: "breakfast", prompt: "What's your go-to breakfast?", placeholder: "bagel, eggs, coffee..." },
  { id: "food", prompt: "Favorite food, period?", placeholder: "pizza, tacos, sushi..." },
  { id: "drink", prompt: "Favorite drink?", placeholder: "iced coffee, water..." },
  { id: "snack", prompt: "Go-to snack?", placeholder: "chips, popcorn..." },
  { id: "dessert", prompt: "Favorite dessert?", placeholder: "ice cream, cookies..." },
  { id: "hobby", prompt: "Favorite hobby?", placeholder: "reading, gaming..." },
  { id: "weekend", prompt: "Perfect Saturday activity?", placeholder: "brunch, hiking..." },
  { id: "pizza_topping", prompt: "Best pizza topping?", placeholder: "pepperoni..." },
];

export const MIN_ANSWERS = 3;

export const SURVEY_FIELDS = SURVEY_QUESTIONS.map((q) => q.id);

// Suggestions for the city box. Free text is still accepted.
export const CITY_SUGGESTIONS = [
  "New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia",
  "San Antonio", "San Diego", "Dallas", "Austin", "San Francisco", "Seattle",
  "Denver", "Boston", "Washington", "Nashville", "Atlanta", "Miami",
  "Portland", "Las Vegas", "Detroit", "Minneapolis", "New Orleans", "Toronto",
  "London",
];

/**
 * Validate a raw survey submission. Returns { ok: true, value } with trimmed,
 * whitelisted fields, or { ok: false, errors: { field: message } }.
 */
export function validateSurvey(input) {
  const errors = {};
  const src = input && typeof input === "object" ? input : {};
  const clean = (v, max) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

  const gender = clean(src.gender, 40);
  if (!GENDERS.includes(gender)) errors.gender = "Pick one";

  const age_range = clean(src.age_range, 20);
  if (!AGE_RANGES.includes(age_range)) errors.age_range = "Pick one";

  const city = clean(src.city, CITY_MAX_LENGTH);
  if (city.length < 2) errors.city = "Tell us your city";

  const answers = {};
  const rawAnswers = src.answers && typeof src.answers === "object" ? src.answers : {};
  for (const id of SURVEY_FIELDS) {
    const v = clean(rawAnswers[id], ANSWER_MAX_LENGTH);
    if (v) answers[id] = v;
  }
  if (Object.keys(answers).length < MIN_ANSWERS) {
    errors.answers = `Answer at least ${MIN_ANSWERS} questions`;
  }

  const respondent_id = clean(src.respondent_id, 64);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(respondent_id)) errors.respondent_id = "Missing respondent id";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { respondent_id, gender, age_range, city, answers } };
}
