import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../server/db.js";
import { createService } from "../server/service.js";
import { createApp } from "../server/app.js";

const quiet = { info() {}, error() {} };

const researchResult = {
  answers: [
    { label: "Bagel & cream cheese", pct: 44, aliases: ["bagel", "bagels"], evidence: "" },
    { label: "Coffee", pct: 20, aliases: ["coffee", "latte"], evidence: "" },
    { label: "Egg sandwich", pct: 14, aliases: ["egg sandwich", "bec"], evidence: "" },
    { label: "Pastry", pct: 8, aliases: ["croissant", "pastries"], evidence: "" },
    { label: "Yogurt", pct: 5, aliases: ["yogurt"], evidence: "" },
  ],
  method: "blended_sources",
  confidence: "medium",
  summary: "test",
  sources: [{ title: "Poll", url: "https://example.com", finding: "44%" }],
  survey_mapping: { field: "breakfast", filters: { city: "New York", age_ranges: [], regions: [], life_stages: [] } },
};

async function startServer({ research, minResponses = 3, adminToken = "" } = {}) {
  const repo = openDb(":memory:");
  repo.createQuestion({ id: "nyc-breakfast", prompt: "Name the most eaten breakfast items by New Yorkers.", survey_field: "breakfast", filters: { city: "New York" } });
  let calls = 0;
  const service = createService({
    repo,
    minResponses,
    log: quiet,
    research: research ?? (async () => (calls++, { result: researchResult, usage: { web_search_requests: 2 }, model: "claude-opus-5-5" })),
  });
  const server = createApp({ repo, service, adminToken, log: quiet });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { "content-type": "application/json" } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  };
  return { api, service, repo, calls: () => calls, close: () => new Promise((r) => server.close(r)) };
}

const survey = (i, breakfast, city = "NYC") => ({
  respondent_id: `respondent-${i}-xxxx`,
  age_range: "25-34",
  city,
  region: "Northeast",
  answers: { breakfast, food: "Pizza", drink: "Water" },
});

test("no data → research runs once → survey takes over at the threshold", async () => {
  const s = await startServer();
  try {
    // First request finds nothing and starts the agent.
    let r = await s.api("GET", "/api/questions/nyc-breakfast/answers");
    assert.equal(r.status, 200);
    assert.equal(r.body.status, "researching");
    await s.service.settle();

    r = await s.api("GET", "/api/questions/nyc-breakfast/answers");
    assert.equal(r.body.status, "ready");
    assert.equal(r.body.source, "research");
    assert.equal(r.body.answers[0].label, "Bagel & cream cheese");
    assert.equal(r.body.research.sources.length, 1);
    assert.equal(s.calls(), 1);

    // Survey answers outside the city filter don't count.
    assert.equal((await s.api("POST", "/api/survey", survey(99, "Waffles", "Chicago"))).status, 201);
    const nyc = ["Bagels", "everything bagel", "Iced latte", "Oatmeal", "Smoothie", "Pancakes"];
    for (const [i, b] of nyc.entries()) {
      assert.equal((await s.api("POST", "/api/survey", survey(i, b, i % 2 ? "Brooklyn" : "NYC"))).status, 201);
    }
    r = await s.api("GET", "/api/questions/nyc-breakfast/answers");
    assert.equal(r.body.source, "survey");
    assert.equal(r.body.survey.n, 6);
    assert.deepEqual(
      r.body.answers.map((a) => [a.label, a.pct]),
      [["Bagel & cream cheese", 33], ["Coffee", 17], ["Oatmeal", 17], ["Pancakes", 17], ["Smoothie", 16]],
    );
    // Research stays attached as supporting context.
    assert.equal(r.body.research.method, "blended_sources");
    assert.equal(s.calls(), 1); // answered questions are not re-researched
  } finally {
    await s.close();
  }
});

test("survey needs five distinct answers before replacing research", async () => {
  const s = await startServer({ minResponses: 2 });
  try {
    await s.api("GET", "/api/questions/nyc-breakfast/answers");
    await s.service.settle();
    for (let i = 0; i < 3; i++) await s.api("POST", "/api/survey", survey(i, "Bagel"));
    const r = await s.api("GET", "/api/questions/nyc-breakfast/answers");
    assert.equal(r.body.source, "research");
    assert.equal(r.body.survey.n, 3);
    assert.deepEqual(r.body.survey.answers, [{ label: "Bagel & cream cheese", pct: 100, aliases: ["bagel"] }]);
  } finally {
    await s.close();
  }
});

test("failed research is reported and not retried automatically", async () => {
  let calls = 0;
  const s = await startServer({ research: async () => { calls++; throw new Error("No Anthropic credentials"); } });
  try {
    await s.api("GET", "/api/questions/nyc-breakfast/answers");
    await s.service.settle();
    const r = await s.api("GET", "/api/questions/nyc-breakfast/answers");
    assert.equal(r.body.status, "failed");
    assert.match(r.body.research_status.error, /credentials/);
    assert.equal(calls, 1);
  } finally {
    await s.close();
  }
});

test("survey endpoint validates, updates on retake, and drops honeypot spam", async () => {
  const s = await startServer();
  try {
    let r = await s.api("POST", "/api/survey", { age_range: "25-34" });
    assert.equal(r.status, 400);
    assert.ok(r.body.details.city);

    assert.equal((await s.api("POST", "/api/survey", survey(1, "Bagel"))).status, 201);
    r = await s.api("POST", "/api/survey", survey(1, "Eggs"));
    assert.equal(r.status, 200);
    assert.equal(r.body.updated, true);

    assert.equal((await s.api("POST", "/api/survey", { ...survey(2, "Bagel"), website: "http://spam" })).status, 201);
    assert.equal(s.repo.surveySummary().total, 1);
  } finally {
    await s.close();
  }
});

test("admin routes require the token when one is set", async () => {
  const s = await startServer({ adminToken: "secret-token" });
  try {
    assert.equal((await s.api("GET", "/api/questions")).status, 401);
    assert.equal((await s.api("GET", "/api/questions", null, { authorization: "Bearer nope" })).status, 401);
    const auth = { authorization: "Bearer secret-token" };
    let r = await s.api("GET", "/api/questions", null, auth);
    assert.equal(r.status, 200);
    assert.equal(r.body.questions.length, 1);

    // Creating a question starts research and adopts the agent's survey mapping.
    r = await s.api("POST", "/api/questions", { prompt: "Name the most popular breakfast in Chicago." }, auth);
    assert.equal(r.status, 201);
    assert.equal(r.body.id, "most-popular-breakfast-in-chicago");
    await s.service.settle();
    const q = s.repo.getQuestion(r.body.id);
    assert.equal(q.survey_field, "breakfast");
    assert.equal(q.filters.city, "New York"); // whatever the (fake) agent suggested

    r = await s.api("POST", "/api/questions", { prompt: "short" }, auth);
    assert.equal(r.status, 400);
  } finally {
    await s.close();
  }
});
