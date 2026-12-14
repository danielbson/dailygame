/**
 * PROP BANK CATALOG
 * -----------------
 * Weekly workflow: you paste 7 questions + answers. Before inventing a new
 * mesh, check this list and reuse an existing id whenever the answer (or a
 * close stand-in) already has a prop. Example: a future "favorite pastries"
 * day should reuse `croissant`, not rebuild it.
 *
 * Scenes compose bank props: always-visible `base` + five reveal `model`s.
 * Abstract answers (names, feelings) map to the closest tangible stand-in.
 *
 * Bases
 *   plate          cream breakfast plate          food.js
 *   dog-bed        oval pet cushion + bone        dogs.js
 *   park-bench     wood + iron bench              seniors.js
 *   black-cat      sitting title mascot           cat.js
 *
 * Food
 *   croissant      flaky pastry                   food.js
 *   bagel          bagel + schmear                food.js
 *   coffee         open mug                       food.js
 *   bec            bacon-egg-cheese biscuit       food.js
 *   eggs           sunny-side-up pair             food.js
 *
 * Dogs (use for pet-name / breed / pet days)
 *   dog-spaniel    long-ear brown                 dogs.js
 *   dog-lab        tall golden lab                dogs.js
 *   dog-husky      white/gray husky               dogs.js
 *   dog-beagle     tri-color beagle               dogs.js
 *   dog-corgi      short-leg corgi                dogs.js
 *
 * Seniors / leisure
 *   watering-can   garden can                     seniors.js
 *   book           hardcover                      seniors.js
 *   tv             small set on stand             seniors.js
 *   sneakers       walking shoes                  seniors.js
 *   toy-blocks     colorful block pile            seniors.js
 */

export const PROP_BANK = {
  bases: ["plate", "dog-bed", "park-bench", "black-cat"],
  food: ["croissant", "bagel", "coffee", "bec", "eggs"],
  dogs: ["dog-spaniel", "dog-lab", "dog-husky", "dog-beagle", "dog-corgi"],
  leisure: ["watering-can", "book", "tv", "sneakers", "toy-blocks"],
};
