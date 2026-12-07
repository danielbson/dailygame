// Research agent: given a game question with no data yet, searches the web for
// polls/surveys/market data and submits a top-five answer breakdown.
//
// One Messages API conversation: Claude runs web_search / web_fetch on
// Anthropic's servers, then calls our strict `submit_answers` tool. We validate
// the submission and hand problems back as a tool error so Claude can fix them.

import Anthropic from "@anthropic-ai/sdk";
import { AGE_RANGES, DAILY_QUESTIONS, LIFE_STAGES, REGIONS } from "../shared/survey-schema.js";

// Only questions still being asked: a retired one gets no new answers.
const MAPPABLE_FIELDS = DAILY_QUESTIONS.map((q) => q.id);
import { answerKey } from "./normalize.js";

export const RESEARCH_MODEL = process.env.RESEARCH_MODEL || "claude-opus-5-5";
const MAX_TURNS = 8; // API round trips, including pause_turn resumes and fix-up retries
const LABEL_MAX = 32;
const ALIAS_MAX = 22; // the game's guess input maxlength

export class ResearchError extends Error {
  constructor(message, { code = "research_failed", usage = null } = {}) {
    super(message);
    this.code = code;
    this.usage = usage;
  }
}

const SYSTEM_PROMPT = `You research answers for a daily "survey says" guessing game. Each day players see one question, such as "Name the most eaten breakfast items by New Yorkers", and try to guess the five most common answers. Each answer is shown with the share of people who gave it, for example "Bagel & cream cheese 44%".

Your job is to find real data on how the population named in the question would answer, then call submit_answers once with the top five.

How to work:
- Look for polls, surveys, market research, sales or delivery-app data, and reporting on them. Prefer sources with a stated sample and date, the specific population in the question (its city, age group, region or life stage) over national figures, and recent data over old.
- Fetch and read a source when its search snippet doesn't give the numbers.
- A percentage means: if you asked 100 people from this population and each gave one answer, how many would land in this bucket. Sources often report multi-select figures ("62% eat eggs weekly"). Convert them into one-answer shares so the five total 100 or less, and explain the conversion in the summary.
- When nothing answers the question directly, combine what you found into an estimate and set method to "blended_sources" or "estimate". Never present an estimate as a poll result.
- If the question gives an example ("e.g., grits"), it sets how specific answers are: make every bucket that specific, and never use the example itself as a bucket.
- Buckets must be distinct and phrased the way a player would type them: "Coffee", not "Hot caffeinated beverages". Merge near-duplicates (bagel / bagel with cream cheese) into one bucket.
- Labels are at most 24 characters. Aliases are 3 to 8 lowercase alternatives a player might type for the same bucket (singular/plural, slang, common brand names), each at most 22 characters.
- Use about 8 searches at most, then submit even if the data is thin; say so in the summary and the confidence.
- survey_mapping: our own player survey will back this question later. Pick the survey field whose answers fit the question best, and the filters the question implies (empty when it implies none): city players live in, age ranges, US region they grew up in, and life stages (a working parent counts as both). Use "none" if no field fits.`;

const SUBMIT_TOOL = {
  name: "submit_answers",
  description:
    "Submit the final top five answers for the question, with supporting sources. Call this exactly once, after your research.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["answers", "method", "confidence", "summary", "sources", "survey_mapping"],
    properties: {
      answers: {
        type: "array",
        description: "Exactly five answers, most popular first.",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["label", "pct", "aliases", "evidence"],
          properties: {
            label: { type: "string", description: "Display label, at most 24 characters." },
            pct: { type: "integer", description: "Whole-number share (1-100) of people whose single answer falls in this bucket." },
            aliases: {
              type: "array",
              items: { type: "string" },
              description: "3-8 lowercase guesses that should count as this answer, each at most 22 characters.",
            },
            evidence: { type: "string", description: "One sentence: which source supports this number, or how it was estimated." },
          },
        },
      },
      method: {
        type: "string",
        enum: ["direct_poll", "blended_sources", "estimate"],
        description: "direct_poll: a poll asked this population this question. blended_sources: combined from related data. estimate: mostly judgment.",
      },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      summary: {
        type: "string",
        description: "2-4 sentences for the game team: what data was found, how the percentages were derived, caveats.",
      },
      sources: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "url", "finding"],
          properties: {
            title: { type: "string" },
            url: { type: "string" },
            finding: { type: "string", description: "The specific figure or fact used from this source." },
          },
        },
      },
      survey_mapping: {
        type: "object",
        additionalProperties: false,
        required: ["field", "city", "age_ranges", "regions", "life_stages"],
        properties: {
          field: { type: "string", enum: [...MAPPABLE_FIELDS, "none"] },
          city: { type: "string", description: "City the question is about, or empty string." },
          age_ranges: { type: "array", items: { type: "string", enum: AGE_RANGES } },
          regions: { type: "array", items: { type: "string", enum: REGIONS }, description: "Region players grew up in." },
          life_stages: { type: "array", items: { type: "string", enum: LIFE_STAGES } },
        },
      },
    },
  },
};

const TOOLS = [
  { type: "web_search_20260209", name: "web_search", max_uses: 8 },
  { type: "web_fetch_20260209", name: "web_fetch", max_uses: 4, max_content_tokens: 20000 },
  SUBMIT_TOOL,
];

function userPrompt(question) {
  const fields = DAILY_QUESTIONS.map((q) => `- ${q.id}: "${q.prompt}"`).join("\n");
  const notes = question.notes ? `\nNotes from the question author: ${question.notes}\n` : "";
  return `Question shown to players: "${question.prompt}"
${notes}
Survey fields available for survey_mapping:
${fields}`;
}

/**
 * Check a submit_answers payload. Returns { ok: true, value } with cleaned,
 * sorted answers, or { ok: false, error } with a message for the model.
 */
export function validateSubmission(input) {
  const problems = [];
  const answers = Array.isArray(input?.answers) ? input.answers : [];
  if (answers.length !== 5) problems.push(`Submit exactly 5 answers (got ${answers.length}).`);

  const cleaned = answers.map((a) => {
    const label = String(a?.label ?? "").trim();
    const pct = a?.pct;
    if (!label) problems.push("Every answer needs a label.");
    if (label.length > LABEL_MAX) problems.push(`Label "${label}" is too long; keep labels to 24 characters.`);
    if (!Number.isInteger(pct) || pct < 1 || pct > 100) problems.push(`"${label}" has pct ${pct}; use a whole number from 1 to 100.`);
    const aliases = [
      ...new Set(
        [label, ...(Array.isArray(a?.aliases) ? a.aliases : [])]
          .map((s) => String(s).trim().toLowerCase())
          .filter((s) => s && s.length <= ALIAS_MAX),
      ),
    ];
    return { label, pct, aliases, evidence: String(a?.evidence ?? "").trim() };
  });

  const keys = cleaned.map((a) => answerKey(a.label));
  if (new Set(keys).size !== keys.length) problems.push("Two answers are the same bucket; merge them and add the next most popular answer.");

  const total = cleaned.reduce((sum, a) => sum + (Number.isInteger(a.pct) ? a.pct : 0), 0);
  if (total > 100) {
    problems.push(
      `The percentages total ${total}. They are shares of people giving one answer each, so the five must total 100 or less. Convert multi-select figures into one-answer shares.`,
    );
  }

  const method = input?.method;
  const sources = (Array.isArray(input?.sources) ? input.sources : [])
    .map((s) => ({ title: String(s?.title ?? "").trim(), url: String(s?.url ?? "").trim(), finding: String(s?.finding ?? "").trim() }))
    .filter((s) => /^https?:\/\//i.test(s.url));
  if (method !== "estimate" && sources.length === 0) {
    problems.push('Include at least one source with an http(s) URL, or set method to "estimate".');
  }

  if (problems.length) return { ok: false, error: [...new Set(problems)].join("\n") };

  const mapping = input.survey_mapping ?? {};
  return {
    ok: true,
    value: {
      answers: cleaned.sort((a, b) => b.pct - a.pct),
      method,
      confidence: input.confidence,
      summary: String(input.summary ?? "").trim(),
      sources,
      survey_mapping: {
        field: MAPPABLE_FIELDS.includes(mapping.field) ? mapping.field : null,
        filters: {
          city: typeof mapping.city === "string" ? mapping.city.trim() : "",
          age_ranges: Array.isArray(mapping.age_ranges) ? mapping.age_ranges : [],
          regions: Array.isArray(mapping.regions) ? mapping.regions : [],
          life_stages: Array.isArray(mapping.life_stages) ? mapping.life_stages : [],
        },
      },
    },
  };
}

function addUsage(total, response) {
  const u = response.usage ?? {};
  total.input_tokens += u.input_tokens ?? 0;
  total.output_tokens += u.output_tokens ?? 0;
  total.cache_read_input_tokens += u.cache_read_input_tokens ?? 0;
  total.web_search_requests += u.server_tool_use?.web_search_requests ?? 0;
  total.web_fetch_requests += u.server_tool_use?.web_fetch_requests ?? 0;
  total.api_calls += 1;
}

/**
 * Research one question. `client` is injectable for tests; by default the SDK
 * resolves credentials from ANTHROPIC_API_KEY or an `ant auth login` profile.
 *
 * Resolves to { result, usage, model } or throws ResearchError.
 */
export async function researchQuestion(question, { client } = {}) {
  const usage = { api_calls: 0, input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, web_search_requests: 0, web_fetch_requests: 0 };

  try {
    client ??= new Anthropic({ timeout: 5 * 60 * 1000 });
  } catch (err) {
    throw describeApiError(err, usage);
  }

  const messages = [{ role: "user", content: userPrompt(question) }];

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    let response;
    try {
      response = await client.beta.messages.create({
        model: RESEARCH_MODEL,
        max_tokens: 16000,
        // If the model declines on policy grounds, the API retries on its
        // default fallback model inside the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { effort: "high" },
        system: SYSTEM_PROMPT,
        tools: TOOLS,
        messages,
      });
    } catch (err) {
      throw describeApiError(err, usage);
    }
    addUsage(usage, response);

    if (response.stop_reason === "refusal") {
      const why = response.stop_details?.explanation || response.stop_details?.category || "no details";
      throw new ResearchError(`The model declined to research this question (${why}).`, { code: "refused", usage });
    }

    // Always keep the full content (thinking, search results, fallback blocks).
    messages.push({ role: "assistant", content: response.content });

    // Server-side search loop hit its iteration limit; re-send to resume.
    if (response.stop_reason === "pause_turn") continue;

    const call = response.content.find((b) => b.type === "tool_use" && b.name === "submit_answers");
    if (call) {
      const check = validateSubmission(call.input);
      if (check.ok) return { result: check.value, usage, model: response.model ?? RESEARCH_MODEL };
      messages.push({
        role: "user",
        content: [{ type: "tool_result", tool_use_id: call.id, is_error: true, content: `Not accepted:\n${check.error}\nFix these and call submit_answers again.` }],
      });
      continue;
    }

    // Ended (or ran out of tokens) without submitting: ask for the submission.
    messages.push({ role: "user", content: "Call submit_answers now with your best five answers based on what you found." });
  }

  throw new ResearchError(`No valid answer set after ${MAX_TURNS} API calls.`, { code: "no_submission", usage });
}

function describeApiError(err, usage) {
  if (err instanceof ResearchError) return err;
  if (err instanceof Anthropic.CredentialsError) {
    return new ResearchError("No Anthropic credentials. Run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.", { code: "no_credentials", usage });
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return new ResearchError("Anthropic rejected the credentials (401). Check ANTHROPIC_API_KEY.", { code: "auth", usage });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return new ResearchError("Rate limited by the Anthropic API; try again in a minute.", { code: "rate_limited", usage });
  }
  if (err instanceof Anthropic.BadRequestError) {
    return new ResearchError(`Anthropic API rejected the request: ${err.message}`, { code: "bad_request", usage });
  }
  if (err instanceof Anthropic.APIError) {
    return new ResearchError(`Anthropic API error ${err.status ?? ""}: ${err.message}`, { code: "api_error", usage });
  }
  return new ResearchError(err?.message || String(err), { usage });
}
