// Text normalization for free-text survey answers and cities.
//
// Grouping works on token sets: "Bagels w/ cream cheese" and
// "bagel and cream cheese" both become {bagel, cream, cheese}.

const STOPWORDS = new Set(["a", "an", "the", "and", "with", "w", "of", "or", "some", "my", "plus"]);

// Words where stripping a trailing "s" would be wrong.
const KEEP_S = new Set(["hummus", "couscous", "asparagus", "molasses", "swiss", "citrus", "bus", "yes", "news", "chess", "fries", "grits", "oats", "chips", "nachos"]);

export function singularize(word) {
  if (word.length <= 3 || KEEP_S.has(word)) return word;
  if (word.endsWith("ss") || word.endsWith("us") || word.endsWith("is")) return word;
  if (word.endsWith("ies") && word.length > 4) return word.slice(0, -3) + "y"; // berries → berry
  if (word.endsWith("oes")) return word.slice(0, -2); // potatoes → potato
  if (word.endsWith("s")) return word.slice(0, -1);
  return word;
}

/** Lowercased, accent-free, punctuation-free tokens with stopwords removed. */
export function tokens(text) {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/w\//g, "with ")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !STOPWORDS.has(t))
    .map(singularize);
}

/** Order-insensitive grouping key: "Cream cheese & bagels" → "bagel cheese cream". */
export function answerKey(text) {
  return [...new Set(tokens(text))].sort().join(" ");
}

/** "BAGEL w/ cream CHEESE" → "Bagel w/ cream cheese" (matches the game's answer style). */
export function sentenceCase(text) {
  const s = String(text).trim().replace(/\s+/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function titleCase(text) {
  return String(text)
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

// Canonical city → spellings and boroughs/neighborhoods people actually type.
const CITY_ALIASES = {
  "New York": ["nyc", "ny", "new york city", "manhattan", "brooklyn", "queens", "bronx", "the bronx", "staten island", "harlem"],
  "Los Angeles": ["la", "l a", "los angeles", "hollywood"],
  "San Francisco": ["sf", "san fran", "frisco"],
  "Washington": ["dc", "d c", "washington dc", "washington d c"],
  "Philadelphia": ["philly"],
  "Las Vegas": ["vegas"],
  "New Orleans": ["nola"],
  "Chicago": ["chi", "chitown", "chi town"],
};

const CITY_LOOKUP = new Map();
for (const [canonical, aliases] of Object.entries(CITY_ALIASES)) {
  CITY_LOOKUP.set(canonical.toLowerCase(), canonical);
  for (const alias of aliases) CITY_LOOKUP.set(alias, canonical);
}

/**
 * Canonical city name for filtering. Drops a ", NY" / " TX" / " USA" style
 * qualifier and maps known aliases ("Brooklyn" → "New York").
 */
export function normalizeCity(raw) {
  let base = String(raw ?? "")
    .split(",")[0]
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!base) return "";
  if (CITY_LOOKUP.has(base)) return CITY_LOOKUP.get(base);
  // "austin tx" → "austin", "boston usa" → "boston"; keep single-word names.
  const stripped = base.replace(/\s+(usa|us|[a-z]{2})$/, "");
  if (stripped && stripped !== base) base = stripped;
  return CITY_LOOKUP.get(base) ?? titleCase(base);
}
