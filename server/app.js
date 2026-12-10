import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { AGE_RANGES, LIFE_STAGES, REGIONS, SURVEY_FIELDS, validateSurvey } from "../shared/survey-schema.js";

const BODY_LIMIT = 16 * 1024;
const SURVEY_LIMIT_PER_HOUR = 20;

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * Build the API server.
 *
 * Admin routes (listing/creating questions, triggering research, survey stats)
 * need `Authorization: Bearer <adminToken>`. Without an adminToken they are
 * only served to loopback clients, which is fine for local dev only.
 */
export function createApp({ repo, service, adminToken = "", trustProxy = false, log = console }) {
  const submissions = new Map(); // ip → timestamps (ms) in the last hour

  const routes = [
    ["GET", /^\/api\/health$/, () => ({ ok: true })],

    ["POST", /^\/api\/survey$/, async (req) => {
      const ip = clientIp(req, trustProxy);
      rateLimit(submissions, ip);
      const body = await readJson(req);
      // Honeypot: real players never see the "website" field.
      if (typeof body.website === "string" && body.website.trim()) return [201, { ok: true }];
      const check = validateSurvey(body);
      if (!check.ok) throw new HttpError(400, "Invalid survey", check.errors);
      const saved = repo.saveSurveyResponse(check.value);
      return [saved.updated ? 200 : 201, { ok: true, updated: saved.updated }];
    }],

    ["GET", /^\/api\/questions\/([\w-]+)\/answers$/, (req, [id]) => {
      const question = repo.getQuestion(id);
      if (!question) throw new HttpError(404, "No such question");
      return service.answersFor(question, { autoResearch: true });
    }],

    ["GET", /^\/api\/questions$/, (req) => {
      requireAdmin(req, adminToken);
      return { questions: repo.listQuestions().map((q) => ({ ...q, ...service.answersFor(q) })) };
    }],

    ["POST", /^\/api\/questions$/, async (req) => {
      requireAdmin(req, adminToken);
      const input = validateQuestion(await readJson(req));
      const id = uniqueId(repo, slugify(input.prompt));
      repo.createQuestion({ id, ...input });
      const question = repo.getQuestion(id);
      service.startResearch(question);
      return [201, { ...question, ...service.answersFor(question) }];
    }],

    ["POST", /^\/api\/questions\/([\w-]+)\/research$/, (req, [id]) => {
      requireAdmin(req, adminToken);
      const question = repo.getQuestion(id);
      if (!question) throw new HttpError(404, "No such question");
      if (service.isResearching(id)) throw new HttpError(409, "Research is already running for this question");
      service.startResearch(question);
      return [202, service.answersFor(question)];
    }],

    ["GET", /^\/api\/survey\/summary$/, (req) => {
      requireAdmin(req, adminToken);
      return repo.surveySummary();
    }],
  ];

  return http.createServer(async (req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    try {
      const match = routes.find(([method, re]) => method === req.method && re.test(path));
      if (!match) {
        const pathExists = routes.some(([, re]) => re.test(path));
        throw new HttpError(pathExists ? 405 : 404, pathExists ? "Method not allowed" : "Not found");
      }
      const out = await match[2](req, match[1].exec(path).slice(1));
      const [status, body] = Array.isArray(out) ? out : [200, out];
      send(res, status, body);
    } catch (err) {
      if (err instanceof HttpError) {
        send(res, err.status, { error: err.message, ...(err.details ? { details: err.details } : {}) });
      } else {
        log.error?.(err);
        send(res, 500, { error: "Internal error" });
      }
    }
  });
}

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(json),
  });
  res.end(json);
}

async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers["content-type"] ?? "")) {
    throw new HttpError(415, "Send JSON (content-type: application/json)");
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new HttpError(413, "Body too large");
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("not an object");
    return value;
  } catch {
    throw new HttpError(400, "Body must be a JSON object");
  }
}

function clientIp(req, trustProxy) {
  if (trustProxy) {
    const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress ?? "unknown";
}

function rateLimit(store, ip) {
  const now = Date.now();
  const recent = (store.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= SURVEY_LIMIT_PER_HOUR) throw new HttpError(429, "Too many submissions; try again later");
  recent.push(now);
  store.set(ip, recent);
  if (store.size > 10_000) store.delete(store.keys().next().value); // bound memory
}

function requireAdmin(req, adminToken) {
  if (adminToken) {
    const given = Buffer.from(String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, ""));
    const expected = Buffer.from(adminToken);
    if (given.length === expected.length && timingSafeEqual(given, expected)) return;
    throw new HttpError(401, "Admin token required");
  }
  const addr = req.socket.remoteAddress ?? "";
  if (addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1") return;
  throw new HttpError(403, "Admin routes are local-only until ADMIN_TOKEN is set");
}

function validateQuestion(body) {
  const errors = {};
  const prompt = typeof body.prompt === "string" ? body.prompt.replace(/\s+/g, " ").trim() : "";
  if (prompt.length < 10 || prompt.length > 200) errors.prompt = "10-200 characters";
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "";

  let survey_field = body.survey_field || null;
  if (survey_field !== null && !SURVEY_FIELDS.includes(survey_field)) errors.survey_field = `One of: ${SURVEY_FIELDS.join(", ")}`;

  const f = body.filters && typeof body.filters === "object" ? body.filters : {};
  const city = typeof f.city === "string" ? f.city.trim().slice(0, 40) : "";
  const listOf = (key, allowed) => {
    const list = Array.isArray(f[key]) ? f[key] : [];
    if (!list.every((v) => allowed.includes(v))) errors[key] = `Only: ${allowed.join(", ")}`;
    return list;
  };
  const age_ranges = listOf("age_ranges", AGE_RANGES);
  const regions = listOf("regions", REGIONS);
  const life_stages = listOf("life_stages", LIFE_STAGES);

  if (Object.keys(errors).length) throw new HttpError(400, "Invalid question", errors);
  return { prompt, notes, survey_field, filters: { city, age_ranges, regions, life_stages } };
}

export function slugify(text) {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .split(/[\s-]+/)
    .filter((w) => !["name", "the", "a", "an", "of", "by", "what", "are", "is"].includes(w))
    .join("-")
    .slice(0, 48)
    .replace(/-+$/, "");
  return slug || "question";
}

function uniqueId(repo, base) {
  if (!repo.getQuestion(base)) return base;
  for (let i = 2; ; i++) if (!repo.getQuestion(`${base}-${i}`)) return `${base}-${i}`;
}
