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
 *   dog-mat        rectangular pet mat + bone     dogs.js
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
 *   dog-maltese    white floor-length coat + bow  dogs.js
 *   dog-pomeranian orange puffball, big ruff      dogs.js
 *   dog-shiba      red shiba, curled ring tail    dogs.js
 *   dog-corgi      long + low, big upright ears   dogs.js
 *   dog-golden     big golden retriever           dogs.js
 *
 * Seniors / leisure
 *   watering-can   garden can                     seniors.js
 *   book           hardcover                      seniors.js
 *   tv             small set on stand             seniors.js
 *   sneakers       walking shoes                  seniors.js
 *   toy-blocks     colorful block pile            seniors.js
 */

export const PROP_BANK = {
  bases: ["plate", "dog-mat", "park-bench", "black-cat"],
  food: ["croissant", "bagel", "coffee", "bec", "eggs"],
  dogs: ["dog-maltese", "dog-pomeranian", "dog-shiba", "dog-corgi", "dog-golden"],
  leisure: ["watering-can", "book", "tv", "sneakers", "toy-blocks"],
};
