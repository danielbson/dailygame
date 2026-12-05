// API server entry point. `npm run server` (dev, restarts on change) or
// `npm start`. Vite proxies /api here during `npm run dev`.
//
// Environment:
//   PORT                  default 8787
//   DB_PATH               default data/game.db
//   ADMIN_TOKEN           required in production; guards admin routes
//   SURVEY_MIN_RESPONSES  survey answers needed before they replace research (default 50)
//   RESEARCH_MODEL        default claude-opus-5-5
//   TRUST_PROXY=1         use X-Forwarded-For for survey rate limiting
//   ANTHROPIC_API_KEY     or an `ant auth login` profile, for the research agent

import { readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.js";
import { createService } from "./service.js";
import { createApp } from "./app.js";
import { researchQuestion } from "./research.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 8787);
const dbPath = resolve(root, process.env.DB_PATH || "data/game.db");
const adminToken = process.env.ADMIN_TOKEN || "";
const minResponses = Number(process.env.SURVEY_MIN_RESPONSES || 50);

if (process.env.NODE_ENV === "production" && !adminToken) {
  console.error("ADMIN_TOKEN must be set in production.");
  process.exit(1);
}

mkdirSync(dirname(dbPath), { recursive: true });
const repo = openDb(dbPath);

const stale = repo.failStaleResearchRuns();
if (stale) console.warn(`Marked ${stale} interrupted research run(s) as failed.`);

// Seed questions checked into the repo. Existing ids are left untouched.
const seed = JSON.parse(readFileSync(resolve(root, "data/questions.json"), "utf8"));
for (const q of seed) repo.createQuestion(q);

const service = createService({ repo, research: researchQuestion, minResponses });
const app = createApp({ repo, service, adminToken, trustProxy: process.env.TRUST_PROXY === "1" });

app.listen(port, () => {
  console.log(`API on http://localhost:${port}  (db: ${dbPath})`);
  if (!adminToken) console.log("ADMIN_TOKEN not set: admin routes are limited to localhost.");
});

const shutdown = () => {
  app.close();
  repo.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
