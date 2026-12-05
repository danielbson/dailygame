# Daily Game

A daily "survey says" game: players see a question ("Name the most eaten breakfast items by New Yorkers") and guess the top five answers.

## Running locally

```sh
npm install
ant auth login        # or: export ANTHROPIC_API_KEY=...  (needed for the research agent)
npm run server        # API on :8787, restarts on change
npm run dev           # game on Vite; /api is proxied to the server
npm test
```

| Page | What it is |
|---|---|
| `/` | The game |
| `/survey.html` | The quick player survey |
| `/data.html` | Internal: questions, their answers, and the data behind them (admin) |

## Where answers come from

Each question goes through three stages:

1. **No data.** A new question (added on `/data.html`, or listed in `data/questions.json`) has no answers.
2. **Web research.** The research agent (`server/research.js`) runs automatically the first time a question has no data. Claude (`claude-opus-5-5`) searches for polls, surveys and market data, then submits a top five with percentages, accepted guesses (aliases) for each answer, its sources, and a confidence level. The server rejects submissions that break the game's rules (not exactly five answers, totals over 100%, duplicate buckets) and asks the agent to fix them. Each run costs a few web searches plus tokens. A question is only researched again when someone clicks **Research again**.
3. **Survey.** Each question is linked to one survey answer (e.g. "What's your go-to breakfast?"), optionally filtered by city, gender or age. Once `SURVEY_MIN_RESPONSES` (default 50) matching players have answered, and their answers cover at least five distinct buckets, the survey numbers replace the research numbers. Research stays attached as context.

Survey answers are free text. They are normalized ("Bagels w/ cream cheese" = "bagel and cream cheese") and sorted into the research agent's answer buckets via its aliases. Answers that don't match a bucket form their own. A player who names two things ("bagel and coffee") splits their vote, so percentages are shares of players and never total more than 100. City names are normalized too: "NYC", "Brooklyn" and "New York, NY" all count as New York.

## The survey

Gender, age range, city, and eight one-line favorites (breakfast, food, drink, snack, dessert, hobby, Saturday activity, pizza topping). Players answer at least three. The survey is anonymous: no names, emails or IP addresses are stored. A random id kept in the browser means retaking the survey replaces earlier answers instead of counting twice.

To add a survey question, append it to `SURVEY_QUESTIONS` in `shared/survey-schema.js`. Never rename or reuse an existing `id`, because stored answers are keyed by it. The research agent can then map new game questions to it.

## API

| Route | Access | Purpose |
|---|---|---|
| `GET /api/questions/:id/answers` | public | Answers for the game: `status` (`ready` / `researching` / `no_data` / `failed`), `source` (`survey` / `research`), `answers: [{label, pct, aliases}]`, plus supporting research and survey details. Starts research if the question has never had any. |
| `POST /api/survey` | public, rate-limited | Save a survey response |
| `GET /api/questions` | admin | All questions with their answers |
| `POST /api/questions` | admin | Add a question (`prompt`, optional `notes`, `survey_field`, `filters`) and start research |
| `POST /api/questions/:id/research` | admin | Research again |
| `GET /api/survey/summary` | admin | Response counts |

Admin routes need `Authorization: Bearer $ADMIN_TOKEN`. Without `ADMIN_TOKEN` they only answer requests from localhost, and the server refuses to start with `NODE_ENV=production` unless it is set.

## Configuration

| Variable | Default | |
|---|---|---|
| `PORT` | `8787` | API port |
| `DB_PATH` | `data/game.db` | SQLite file (git-ignored) |
| `ADMIN_TOKEN` | none | Required in production |
| `SURVEY_MIN_RESPONSES` | `50` | Matching survey answers needed before survey data replaces research |
| `RESEARCH_MODEL` | `claude-opus-5-5` | Model for the research agent |
| `TRUST_PROXY` | off | Set to `1` behind a reverse proxy so rate limiting uses `X-Forwarded-For` |

Requires Node 22.13+ (uses the built-in `node:sqlite`).
