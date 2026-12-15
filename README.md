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
| `/` | The game (`/?preview=end` shows the end screen with test data) |
| `/data.html` | Internal: questions, their answers, and the data behind them (admin) |
| `/backgrounds.html` | Internal: every background at laptop and phone sizes, with its template and image prompt |

## Backgrounds

Who was surveyed decides the pixel-art background, which fills the screen behind the game; what was asked decides the 3D visual on top of it. Set a puzzle's `background` in `puzzles.js` by asking, in order:

| Question | Background |
|---|---|
| Does it ask about a specific place? ("best NYC pizza spot") | **D.** That place's scene: `place-nyc` |
| No group named? | **E.** `neutral-default` |
| A city, state, region or country answered | **A.** A place scene: `place-nyc`, `place-texas`, `place-california` |
| An age group or generation | **B.** An era's palette and texture, no scene: `era-genz`, `era-millennial`, `era-genx`, `era-boomer` |
| People sharing an interest or role | **C.** Where the group is most itself: `group-gamers`, `group-parents`, `group-students` |
| A broad ("Americans"), gender, or sensitive group | **E.** `neutral-default` |

A place or group asked of an age group keeps its scene in the era's colors: `{ scene: "place-nyc", palette: "era-genz" }`.

To try a background on today's puzzle, add `?bg=group-gamers` (or `?bg=place-nyc%2Bera-genz`) to the game's URL. `/backgrounds.html` links each one.

The backgrounds are drawn in code (`visuals/backgrounds/painters/`), from the templates in `visuals/backgrounds/library.js`. A new group gets a template there and a painter. Painters draw only with their template's colors, which lets an era recolor any scene. They keep props to the edges, and a test fails if anything but flat backdrop lands in the middle 50% of the screen, at phone through big-monitor sizes. Anything drawn on top of the background sits in its own box (title, question, answers, survey), so it reads on dark scenes too.

## End screen

When a game ends (all five found, or out of hearts) the board shows what was missed, then the end screen opens: the result, a rank line, every answer found or missed, the player's stats, a share button and a countdown to the next puzzle. It is built from the day's puzzle, so new puzzles need nothing extra. To theme the rank line for a question, give its puzzle `ranks` in `puzzles.js` (by answers found, `1` covering 0); any left out use `DEFAULT_RANKS` in `results.js`, which suit any question.

Stats (played, wins, streaks, answers found per day) live in the browser under `dailygame.stats`. Only today's puzzle counts, and only the first finish of the day; archive days (`?day=N`) don't change them. "Rare drop" and "you beat N% of players" need per-player results from the server, which aren't collected yet, so they are hidden.

**Sharing.** SHARE RESULT sends a spoiler-free text (`COPYCAT Day 1 🍳`, then ⬛/⬜ per answer in rank order with the score, then hearts left ❤️ and lost 🖤, then the link) and a 1080×1080 PNG drawn on the device (`share-image.js`). Where the browser can share files (most phones) both go to the share sheet; elsewhere the text is copied and a SAVE IMAGE link downloads the picture. A puzzle's `emoji` goes after the day; without one there's none. The image's title is the first sentence of the rank line.

To see the end screen without playing, open `/?preview=end` (add `&day=N` for another puzzle). It uses made-up results and saves nothing. The screen itself is `end-screen.js` + `end-screen.css`, the share image is `share-image.js`, and the rules behind them (rank lines, share text, stats) are in `results.js`.

## Where answers come from

Each question goes through three stages:

1. **No data.** A new question (added on `/data.html`, or listed in `data/questions.json`) has no answers.
2. **Web research.** The research agent (`server/research.js`) runs automatically the first time a question has no data. Claude (`claude-opus-5-5`) searches for polls, surveys and market data, then submits a top five with percentages, accepted guesses (aliases) for each answer, its sources, and a confidence level. The server rejects submissions that break the game's rules (not exactly five answers, totals over 100%, duplicate buckets) and asks the agent to fix them. Each run costs a few web searches plus tokens. A question is only researched again when someone clicks **Research again**.
3. **Survey.** Each question is linked to one survey answer (e.g. "What's your go-to breakfast?"), optionally filtered by city, age, region grown up in, or life stage. Once `SURVEY_MIN_RESPONSES` (default 50) matching players have answered, and their answers cover at least five distinct buckets, the survey numbers replace the research numbers. Research stays attached as context.

Survey answers are free text. They are normalized ("Bagels w/ cream cheese" = "bagel and cream cheese") and sorted into the research agent's answer buckets via its aliases. Answers that don't match a bucket form their own. A player who names two things ("bagel and coffee") splits their vote, so percentages are shares of players and never total more than 100. City names are normalized too: "NYC", "Brooklyn" and "New York, NY" all count as New York.

## The survey

**Currently off:** the game no longer asks the survey (its screen code was removed; see git history for `daily-survey.js`). The question bank, the `/api/survey` endpoint and the aggregation below are still in place, so it can come back.

When it was on: one question a day, on the game screen: when a game ends, today's question replaces the guess box. The questions are a 30-question bank in `shared/survey-schema.js`, asked in order by game day. With their first answer, players are also asked the city they live in, their age range, the region they grew up in, and their life stage (student, working, parent, retired; any that apply). That's remembered in the browser, so later days are just the question. Each day's answer is added to the player's earlier answers; answering the same question again replaces that one answer.

The survey is anonymous: no names, emails or IP addresses are stored. A random id kept in the browser means retaking the survey replaces earlier answers instead of counting twice.

Each question names how specific the answer should be ("dish", "brand", "item"), and its placeholder shows that level with ordinary answers that are unlikely to be top answers, so the hint doesn't steer people.

To add a survey question, add it to `SURVEY_QUESTIONS`. Never rename or reuse an existing `id`, because stored answers are keyed by it. To stop asking one, mark it `retired: true` instead of deleting it. The research agent maps new game questions only to questions still being asked.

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
