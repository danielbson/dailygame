import { test } from "node:test";
import assert from "node:assert/strict";
import { researchQuestion, validateSubmission, ResearchError } from "../server/research.js";

const goodSubmission = () => ({
  answers: [
    { label: "Coffee", pct: 20, aliases: ["coffee", "cold brew"], evidence: "Poll A" },
    { label: "Bagel & cream cheese", pct: 44, aliases: ["bagel", "bagels"], evidence: "Poll A" },
    { label: "Egg sandwich", pct: 14, aliases: ["bec", "bacon egg and cheese"], evidence: "Poll B" },
    { label: "Pastry", pct: 8, aliases: ["croissant"], evidence: "Estimate" },
    { label: "Yogurt", pct: 5, aliases: ["greek yogurt"], evidence: "Estimate" },
  ],
  method: "blended_sources",
  confidence: "medium",
  summary: "Combined two NYC polls.",
  sources: [{ title: "Poll A", url: "https://example.com/a", finding: "44% bagels" }, { title: "junk", url: "not a url", finding: "" }],
  survey_mapping: { field: "breakfast_dish", city: "New York", age_ranges: [], regions: [], life_stages: ["Working"] },
});

test("valid submissions are cleaned and sorted", () => {
  const out = validateSubmission(goodSubmission());
  assert.equal(out.ok, true);
  assert.deepEqual(out.value.answers.map((a) => a.pct), [44, 20, 14, 8, 5]);
  // The label itself is a valid guess (it fits the 22-char input).
  assert.deepEqual(out.value.answers[0].aliases, ["bagel & cream cheese", "bagel", "bagels"]);
  assert.equal(out.value.sources.length, 1); // non-URL source dropped
  assert.equal(out.value.survey_mapping.field, "breakfast_dish");
});

test("submissions that break game rules are rejected with fixable messages", () => {
  const tooMuch = goodSubmission();
  tooMuch.answers[0].pct = 60;
  assert.match(validateSubmission(tooMuch).error, /total 131/);

  const dupes = goodSubmission();
  dupes.answers[4].label = "Bagels and cream cheese";
  assert.match(validateSubmission(dupes).error, /same bucket/);

  const four = goodSubmission();
  four.answers.pop();
  assert.match(validateSubmission(four).error, /exactly 5/);

  const noSources = goodSubmission();
  noSources.sources = [];
  assert.match(validateSubmission(noSources).error, /source/);
  noSources.method = "estimate";
  assert.equal(validateSubmission(noSources).ok, true);
});

/** Fake SDK client that replays scripted responses and records requests. */
function fakeClient(responses) {
  const requests = [];
  return {
    requests,
    beta: {
      messages: {
        create: async (params) => {
          requests.push(structuredClone(params));
          const next = responses.shift();
          if (!next) throw new Error("no more scripted responses");
          return { model: "claude-opus-5-5", usage: { input_tokens: 10, output_tokens: 5, server_tool_use: { web_search_requests: 1 } }, ...next };
        },
      },
    },
  };
}

test("agent loop resumes pause_turn, retries a rejected submission, and returns", async () => {
  const bad = goodSubmission();
  bad.answers[0].pct = 90;
  const client = fakeClient([
    { stop_reason: "pause_turn", content: [{ type: "server_tool_use", id: "s1", name: "web_search", input: { query: "nyc breakfast poll" } }] },
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "submit_answers", input: bad }] },
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t2", name: "submit_answers", input: goodSubmission() }] },
  ]);

  const { result, usage } = await researchQuestion({ id: "q", prompt: "Name the most eaten breakfast items by New Yorkers.", notes: "" }, { client });
  assert.equal(result.answers[0].label, "Bagel & cream cheese");
  assert.equal(usage.api_calls, 3);
  assert.equal(usage.web_search_requests, 3);

  // pause_turn: resent with the assistant turn appended and no extra user text.
  assert.equal(client.requests[1].messages.length, 2);
  assert.equal(client.requests[1].messages[1].role, "assistant");
  // Rejected submission goes back as an error tool_result for the same call.
  const retry = client.requests[2].messages.at(-1);
  assert.equal(retry.content[0].type, "tool_result");
  assert.equal(retry.content[0].tool_use_id, "t1");
  assert.equal(retry.content[0].is_error, true);
  // Request shape.
  const req = client.requests[0];
  assert.equal(req.model, "claude-opus-5-5");
  assert.deepEqual(req.thinking, { type: "adaptive" });
  assert.equal(req.fallbacks, "default");
  assert.ok(req.tools.some((t) => t.type === "web_search_20260209"));
  assert.ok(!("tool_choice" in req)); // forced tool choice 400s on this model
});

test("agent asks for a submission when the model stops without one", async () => {
  const client = fakeClient([
    { stop_reason: "end_turn", content: [{ type: "text", text: "Here is what I found..." }] },
    { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "submit_answers", input: goodSubmission() }] },
  ]);
  const { result } = await researchQuestion({ id: "q", prompt: "Breakfast?", notes: "" }, { client });
  assert.equal(result.answers.length, 5);
  assert.match(client.requests[1].messages.at(-1).content, /submit_answers/);
});

test("refusals surface as ResearchError", async () => {
  const client = fakeClient([{ stop_reason: "refusal", stop_details: { category: null, explanation: "nope" }, content: [] }]);
  await assert.rejects(researchQuestion({ id: "q", prompt: "x", notes: "" }, { client }), (err) => err instanceof ResearchError && err.code === "refused");
});
