import { DatabaseSync } from "node:sqlite";
import { normalizeCity } from "./normalize.js";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS survey_responses (
  id            INTEGER PRIMARY KEY,
  respondent_id TEXT NOT NULL UNIQUE,  -- random id kept in the player's browser
  gender        TEXT NOT NULL DEFAULT '', -- no longer asked; kept for older rows
  age_range     TEXT NOT NULL,
  city_raw      TEXT NOT NULL,          -- what they typed
  city          TEXT NOT NULL,          -- canonical, used for filters
  region        TEXT NOT NULL DEFAULT '', -- where they grew up (REGIONS)
  life_stages   TEXT NOT NULL DEFAULT '[]', -- JSON array of LIFE_STAGES
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS survey_responses_city ON survey_responses(city);

CREATE TABLE IF NOT EXISTS survey_answers (
  response_id INTEGER NOT NULL REFERENCES survey_responses(id) ON DELETE CASCADE,
  field       TEXT NOT NULL,
  value       TEXT NOT NULL,
  PRIMARY KEY (response_id, field)
);
CREATE INDEX IF NOT EXISTS survey_answers_field ON survey_answers(field);

CREATE TABLE IF NOT EXISTS questions (
  id           TEXT PRIMARY KEY,
  prompt       TEXT NOT NULL,
  notes        TEXT NOT NULL DEFAULT '',  -- extra context for the research agent
  survey_field TEXT,                      -- which survey answer backs this question
  filters      TEXT NOT NULL DEFAULT '{}',-- {"city", "age_ranges": [], "regions": [], "life_stages": []}
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS research_runs (
  id          INTEGER PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  status      TEXT NOT NULL CHECK (status IN ('running', 'done', 'failed')),
  model       TEXT,
  result      TEXT,   -- JSON: answers, sources, method, confidence, summary, survey_mapping
  usage       TEXT,   -- JSON token / search counts
  error       TEXT,
  started_at  TEXT NOT NULL,
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS research_runs_question ON research_runs(question_id, id);
`;

const now = () => new Date().toISOString();
const parse = (json, fallback) => {
  if (json == null) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
};

function rowToQuestion(row) {
  if (!row) return null;
  return {
    id: row.id,
    prompt: row.prompt,
    notes: row.notes,
    survey_field: row.survey_field ?? null,
    filters: normalizeFilters(parse(row.filters, {})),
    created_at: row.created_at,
  };
}

function rowToRun(row) {
  if (!row) return null;
  return {
    id: row.id,
    question_id: row.question_id,
    status: row.status,
    model: row.model,
    result: parse(row.result, null),
    usage: parse(row.usage, null),
    error: row.error,
    started_at: row.started_at,
    finished_at: row.finished_at,
  };
}

export function normalizeFilters(filters = {}) {
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x) : []);
  return {
    city: typeof filters.city === "string" ? normalizeCity(filters.city) : "",
    age_ranges: list(filters.age_ranges),
    regions: list(filters.regions),
    life_stages: list(filters.life_stages),
  };
}

/** Open (or create) the database and return the data-access functions. */
export function openDb(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  // Databases made before region and life stage were asked.
  const columns = db.prepare("PRAGMA table_info(survey_responses)").all().map((c) => c.name);
  if (!columns.includes("region")) db.exec("ALTER TABLE survey_responses ADD COLUMN region TEXT NOT NULL DEFAULT ''");
  if (!columns.includes("life_stages")) db.exec("ALTER TABLE survey_responses ADD COLUMN life_stages TEXT NOT NULL DEFAULT '[]'");

  const tx = (fn) => {
    db.exec("BEGIN");
    try {
      const out = fn();
      db.exec("COMMIT");
      return out;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  };

  const stmt = {
    upsertResponse: db.prepare(`
      INSERT INTO survey_responses (respondent_id, gender, age_range, city_raw, city, region, life_stages, created_at, updated_at)
      VALUES (?, '', ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(respondent_id) DO UPDATE SET
        age_range = excluded.age_range, city_raw = excluded.city_raw, city = excluded.city,
        region = excluded.region, life_stages = excluded.life_stages, updated_at = excluded.updated_at
      RETURNING id`),
    findRespondent: db.prepare("SELECT id FROM survey_responses WHERE respondent_id = ?"),
    upsertAnswer: db.prepare(`
      INSERT INTO survey_answers (response_id, field, value) VALUES (?, ?, ?)
      ON CONFLICT(response_id, field) DO UPDATE SET value = excluded.value`),
    countResponses: db.prepare("SELECT COUNT(*) AS n FROM survey_responses"),
    topCities: db.prepare("SELECT city, COUNT(*) AS n FROM survey_responses GROUP BY city ORDER BY n DESC, city LIMIT ?"),
    fieldCounts: db.prepare("SELECT field, COUNT(*) AS n FROM survey_answers GROUP BY field"),
    getQuestion: db.prepare("SELECT * FROM questions WHERE id = ?"),
    listQuestions: db.prepare("SELECT * FROM questions ORDER BY created_at DESC, id"),
    insertQuestion: db.prepare(`
      INSERT INTO questions (id, prompt, notes, survey_field, filters, created_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING`),
    setMapping: db.prepare("UPDATE questions SET survey_field = ?, filters = ? WHERE id = ?"),
    startRun: db.prepare("INSERT INTO research_runs (question_id, status, model, started_at) VALUES (?, 'running', ?, ?) RETURNING id"),
    finishRun: db.prepare("UPDATE research_runs SET status = 'done', result = ?, usage = ?, model = ?, finished_at = ? WHERE id = ?"),
    failRun: db.prepare("UPDATE research_runs SET status = 'failed', error = ?, usage = ?, finished_at = ? WHERE id = ?"),
    failStale: db.prepare("UPDATE research_runs SET status = 'failed', error = 'Server restarted during research', finished_at = ? WHERE status = 'running'"),
    latestRun: db.prepare("SELECT * FROM research_runs WHERE question_id = ? ORDER BY id DESC LIMIT 1"),
    latestDone: db.prepare("SELECT * FROM research_runs WHERE question_id = ? AND status = 'done' ORDER BY id DESC LIMIT 1"),
  };

  return {
    close: () => db.close(),

    /**
     * Insert or update (same respondent_id) one survey submission. Answers are
     * merged: a player answers one question a day, so earlier days' answers
     * stay, and answering the same question again replaces that answer.
     */
    saveSurveyResponse({ respondent_id, age_range, city, region = "", life_stages = [], answers }) {
      return tx(() => {
        const t = now();
        const existed = Boolean(stmt.findRespondent.get(respondent_id));
        const row = stmt.upsertResponse.get(
          respondent_id, age_range, city, normalizeCity(city), region, JSON.stringify(life_stages), t, t
        );
        for (const [field, value] of Object.entries(answers)) stmt.upsertAnswer.run(row.id, field, value);
        return { id: row.id, updated: existed };
      });
    },

    /** Raw answers to one survey field from respondents matching the filters. */
    surveyValues(field, filters = {}) {
      const f = normalizeFilters(filters);
      const where = ["a.field = ?"];
      const params = [field];
      if (f.city) {
        where.push("r.city = ?");
        params.push(f.city);
      }
      const placeholders = (list) => list.map(() => "?").join(",");
      if (f.age_ranges.length) {
        where.push(`r.age_range IN (${placeholders(f.age_ranges)})`);
        params.push(...f.age_ranges);
      }
      if (f.regions.length) {
        where.push(`r.region IN (${placeholders(f.regions)})`);
        params.push(...f.regions);
      }
      if (f.life_stages.length) {
        // Matches anyone with at least one of the stages (a working parent counts as a parent).
        where.push(`EXISTS (SELECT 1 FROM json_each(r.life_stages) WHERE value IN (${placeholders(f.life_stages)}))`);
        params.push(...f.life_stages);
      }
      const sql = `SELECT a.value FROM survey_answers a JOIN survey_responses r ON r.id = a.response_id WHERE ${where.join(" AND ")}`;
      return db.prepare(sql).all(...params).map((r) => r.value);
    },

    surveySummary() {
      return {
        total: stmt.countResponses.get().n,
        top_cities: stmt.topCities.all(10).map((r) => ({ city: r.city, n: r.n })),
        answers_per_field: Object.fromEntries(stmt.fieldCounts.all().map((r) => [r.field, r.n])),
      };
    },

    getQuestion: (id) => rowToQuestion(stmt.getQuestion.get(id)),
    listQuestions: () => stmt.listQuestions.all().map(rowToQuestion),

    /** Returns true if inserted, false if the id already existed. */
    createQuestion({ id, prompt, notes = "", survey_field = null, filters = {} }) {
      const res = stmt.insertQuestion.run(id, prompt, notes, survey_field, JSON.stringify(normalizeFilters(filters)), now());
      return res.changes === 1;
    },

    setSurveyMapping(id, survey_field, filters) {
      stmt.setMapping.run(survey_field, JSON.stringify(normalizeFilters(filters)), id);
    },

    startResearchRun: (questionId, model) => stmt.startRun.get(questionId, model, now()).id,
    finishResearchRun(runId, { result, usage, model }) {
      stmt.finishRun.run(JSON.stringify(result), JSON.stringify(usage ?? null), model ?? null, now(), runId);
    },
    failResearchRun(runId, error, usage = null) {
      stmt.failRun.run(String(error).slice(0, 2000), JSON.stringify(usage), now(), runId);
    },
    /** Mark runs orphaned by a crash/restart as failed. Call once at startup. */
    failStaleResearchRuns: () => stmt.failStale.run(now()).changes,
    latestResearchRun: (questionId) => rowToRun(stmt.latestRun.get(questionId)),
    latestCompletedResearch: (questionId) => rowToRun(stmt.latestDone.get(questionId)),
  };
}
