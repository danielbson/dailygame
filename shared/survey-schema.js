// Single source of truth for the player survey. Imported by the game (which
// asks the survey when a game ends) and the API server (validation +
// aggregation), so the form and the data model can never drift apart.
//
// Adding a question: add it to SURVEY_QUESTIONS with a new stable `id`. Never
// rename or reuse an id. Stored answers are keyed by it. To stop asking one,
// mark it `retired` instead of deleting it.

// "About you", asked once per device: city they live in, age range, region
// they grew up in, and life stage. Life stages overlap (a working parent), so
// players pick all that apply, or none if none fit.
export const AGE_RANGES = ["Under 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
export const REGIONS = ["Northeast", "Southeast", "Midwest", "Southwest", "West", "Outside the US"];
export const LIFE_STAGES = ["Student", "Working", "Parent", "Retired"];

// Matches the game's guess input, so survey answers read like game answers.
export const ANSWER_MAX_LENGTH = 22;
export const CITY_MAX_LENGTH = 40;

// The daily survey: players answer one question after each game, in this
// order (day 1 gets the first). Each question names how specific the answer
// should be ("dish", "brand", "item"). The placeholder shows that level with
// ordinary, mid-popularity answers: never likely top answers, which would steer
// people toward them, and never odd ones, which would make people think they
// need a niche answer.
//
// `retired` questions are no longer asked. They stay so answers already stored
// under their ids, and game questions linked to them, keep working.
export const SURVEY_QUESTIONS = [
  { id: "breakfast_dish", prompt: "What dish do you most often eat for breakfast?", placeholder: "oatmeal, waffles..." },
  { id: "game_food", prompt: "Name a food you'd only eat at a sports game.", placeholder: "cotton candy, churros..." },
  { id: "coffee_tea", prompt: "What coffee or tea drink do you order most?", placeholder: "cortado, earl grey..." },
  { id: "chore", prompt: "What household chore do you hate most?", placeholder: "dusting, ironing..." },
  { id: "animal", prompt: "Name the first animal that comes to mind.", placeholder: "owl, zebra..." },
  { id: "morning_app", prompt: "What app do you open first in the morning?", placeholder: "Spotify, Duolingo..." },
  { id: "late_snack", prompt: "What snack do you reach for late at night?", placeholder: "crackers, pretzels..." },
  { id: "forget_pack", prompt: "Name an item people always forget to pack for a trip.", placeholder: "umbrella, sunglasses..." },
  { id: "transit_annoyance", prompt: "What's the most annoying thing other riders do on public transit?", placeholder: "eating, pushing..." },
  { id: "pizza_topping", prompt: "What pizza topping is the best?", placeholder: "olives, jalapeños..." },
  { id: "kid_job", prompt: "Name a job kids say they want when they grow up.", placeholder: "chef, pilot..." },
  { id: "overrated_holiday", prompt: "What holiday is the most overrated?", placeholder: "Easter, 4th of July..." },
  { id: "home_first", prompt: "What's the first thing you do when you get home?", placeholder: "shower, put on music..." },
  { id: "picnic_fruit", prompt: "Name a fruit you'd bring to a picnic.", placeholder: "peaches, plums..." },
  { id: "halloween_candy", prompt: "What brand of candy would you be happiest to get on Halloween?", placeholder: "Milky Way, Nerds..." },
  { id: "traffic", prompt: "Name something people do while stuck in traffic.", placeholder: "eat, do makeup..." },
  { id: "watch_sport", prompt: "What sport is the most fun to watch?", placeholder: "tennis, volleyball..." },
  { id: "ice_cream", prompt: "What ice cream flavor is your favorite?", placeholder: "pistachio, coffee..." },
  { id: "junk_drawer", prompt: "Name an item you'd find in a junk drawer.", placeholder: "twist ties, stamps..." },
  { id: "family_game", prompt: "What board or card game does your family play most?", placeholder: "Rummikub, Clue..." },
  { id: "party_excuse", prompt: "What excuse do people use to leave a party early?", placeholder: "another party, traffic..." },
  { id: "childhood_smell", prompt: "Name a smell that reminds you of childhood.", placeholder: "chlorine, campfire..." },
  { id: "diner_order", prompt: "What dish do you always order at a diner?", placeholder: "patty melt, BLT..." },
  { id: "lose_often", prompt: "Name an item people lose all the time.", placeholder: "hair ties, pens..." },
  { id: "superpower", prompt: "What superpower would you most want?", placeholder: "healing, x-ray vision..." },
  { id: "best_month", prompt: "What month of the year is the best?", placeholder: "April, August..." },
  { id: "hated_vegetable", prompt: "What vegetable do kids hate most?", placeholder: "beets, cauliflower..." },
  { id: "overused_word", prompt: "What word do you overuse?", placeholder: "awesome, totally..." },
  { id: "beach", prompt: "Name something you'd see at a beach.", placeholder: "kites, crabs..." },
  { id: "movie_snack", prompt: "What movie snack is a must?", placeholder: "pretzel, hot dog..." },

  // From the original eight-question survey.
  { id: "breakfast", prompt: "What's your go-to breakfast?", placeholder: "oatmeal, smoothie...", retired: true },
  { id: "food", prompt: "Favorite food, period?", placeholder: "ramen, curry...", retired: true },
  { id: "drink", prompt: "Favorite drink?", placeholder: "lemonade, hot cocoa...", retired: true },
  { id: "snack", prompt: "Go-to snack?", placeholder: "trail mix, granola...", retired: true },
  { id: "dessert", prompt: "Favorite dessert?", placeholder: "tiramisu, pudding...", retired: true },
  { id: "hobby", prompt: "Favorite hobby?", placeholder: "knitting, chess...", retired: true },
  { id: "weekend", prompt: "Perfect Saturday activity?", placeholder: "bowling, thrifting...", retired: true },
];

// A submission needs at least this many answers (the daily survey sends one).
export const MIN_ANSWERS = 1;

/** Questions still asked, in daily order. */
export const DAILY_QUESTIONS = SURVEY_QUESTIONS.filter((q) => !q.retired);

/** The survey question for a game day (1-based, from puzzleForToday). */
export function surveyQuestionForDay(day) {
  const n = DAILY_QUESTIONS.length;
  return DAILY_QUESTIONS[(((Math.max(1, Math.floor(day)) - 1) % n) + n) % n];
}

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

  const city = clean(src.city, CITY_MAX_LENGTH);
  if (city.length < 2) errors.city = "Tell us your city";

  const age_range = clean(src.age_range, 20);
  if (!AGE_RANGES.includes(age_range)) errors.age_range = "Pick one";

  const region = clean(src.region, 40);
  if (!REGIONS.includes(region)) errors.region = "Pick one";

  // Optional, any that apply. Kept in LIFE_STAGES order so equal sets compare equal.
  const picked = Array.isArray(src.life_stages) ? src.life_stages : [];
  const life_stages = LIFE_STAGES.filter((s) => picked.includes(s));

  const answers = {};
  const rawAnswers = src.answers && typeof src.answers === "object" ? src.answers : {};
  for (const id of SURVEY_FIELDS) {
    const v = clean(rawAnswers[id], ANSWER_MAX_LENGTH);
    if (v) answers[id] = v;
  }
  if (Object.keys(answers).length < MIN_ANSWERS) {
    errors.answers = MIN_ANSWERS === 1 ? "Type an answer" : `Answer at least ${MIN_ANSWERS} questions`;
  }

  const respondent_id = clean(src.respondent_id, 64);
  if (!/^[A-Za-z0-9-]{8,64}$/.test(respondent_id)) errors.respondent_id = "Missing respondent id";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { respondent_id, city, age_range, region, life_stages, answers } };
}
