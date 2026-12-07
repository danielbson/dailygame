import { SURVEY_QUESTIONS } from "./shared/survey-schema.js";

const TOKEN_KEY = "dailygame.adminToken";
const POLL_MS = 4000;

const els = {
  summary: document.getElementById("summary"),
  questions: document.getElementById("questions"),
  tokenForm: document.getElementById("token-form"),
  token: document.getElementById("token"),
  newForm: document.getElementById("new-question"),
  newError: document.getElementById("nq-error"),
  field: document.getElementById("nq-field"),
};

let pollTimer = 0;

async function api(method, path, body) {
  const headers = {};
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.authorization = `Bearer ${token}`;
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) {
    els.tokenForm.hidden = false;
    throw new Error(data.error || "Not authorized");
  }
  if (!res.ok) {
    const details = data.details ? ` (${Object.entries(data.details).map(([k, v]) => `${k}: ${v}`).join("; ")})` : "";
    throw new Error((data.error || `Request failed (${res.status})`) + details);
  }
  return data;
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key === "style") node.setAttribute("style", value);
    else node[key] = value;
  }
  for (const child of children.flat()) if (child != null && child !== false) node.append(child);
  return node;
}

const safeUrl = (url) => (/^https?:\/\//i.test(url) ? url : null);
const fieldPrompt = (id) => SURVEY_QUESTIONS.find((q) => q.id === id)?.prompt ?? id;
const when = (iso) => (iso ? new Date(iso).toLocaleString() : "");

function statusBadges(q) {
  const badges = [];
  if (q.source === "survey") badges.push(el("span", { class: "badge badge--solid" }, `Survey · n=${q.survey.n}`));
  if (q.source === "research") {
    badges.push(el("span", { class: "badge badge--solid" }, "Web research"));
    badges.push(el("span", { class: "badge" }, `${q.research.method.replace("_", " ")} · ${q.research.confidence} confidence`));
  }
  if (q.status === "researching") badges.push(el("span", { class: "badge" }, "Researching…"));
  if (q.status === "no_data") badges.push(el("span", { class: "badge" }, "No data yet"));
  if (q.status === "failed") badges.push(el("span", { class: "badge badge--error" }, "Research failed"));
  if (q.status === "ready" && q.research_status?.status === "running") badges.push(el("span", { class: "badge" }, "Re-researching…"));
  return badges;
}

function bars(answers) {
  return el(
    "div",
    { class: "bars" },
    answers.map((a) =>
      el(
        "div",
        { class: "bar" },
        el(
          "div",
          { class: "bar-label" },
          el("div", { class: "bar-fill", style: `width:${Math.max(0, Math.min(100, a.pct))}%` }),
          el("span", {}, a.label, el("span", { class: "bar-aliases" }, (a.aliases ?? []).join(" · "))),
        ),
        el("div", { class: "bar-pct" }, `${a.pct}%`),
      ),
    ),
  );
}

function surveySection(q) {
  if (!q.survey) {
    return el("p", { class: "muted" }, "Not linked to a survey answer yet (the research agent suggests one).");
  }
  const { n, needed, field, filters } = q.survey;
  const scope =
    [
      filters.city,
      ...(filters.age_ranges ?? []),
      ...(filters.regions ?? []).map((r) => `grew up: ${r}`),
      ...(filters.life_stages ?? []),
    ]
      .filter(Boolean)
      .join(", ") || "everyone";
  const done = Math.min(100, Math.round((n / needed) * 100));
  return el(
    "div",
    {},
    el("p", { class: "stat" }, `Survey: ${n} / ${needed} answers to “${fieldPrompt(field)}” from ${scope}`),
    el("div", { class: "progress", role: "progressbar", ariaValueNow: done, ariaValueMin: 0, ariaValueMax: 100 }, el("div", { style: `width:${done}%` })),
    q.source !== "survey" && q.survey.answers.length
      ? el("details", {}, el("summary", {}, "Survey so far"), bars(q.survey.answers))
      : null,
  );
}

function researchSection(q) {
  const r = q.research;
  const status = q.research_status;
  const parts = [];
  if (status?.status === "failed") parts.push(el("p", { class: "form-error", style: "text-align:left" }, `Last research run failed: ${status.error}`));
  if (!r) return parts;
  parts.push(
    el(
      "details",
      { class: "support" },
      el("summary", {}, `Research sources (${r.sources.length})`),
      el("p", {}, r.summary),
      el(
        "ol",
        { class: "sources" },
        r.sources.map((s) => {
          const href = safeUrl(s.url);
          return el("li", {}, href ? el("a", { href, target: "_blank", rel: "noopener noreferrer" }, s.title || href) : s.title, s.finding ? ` — ${s.finding}` : "");
        }),
      ),
      q.source === "survey" ? el("div", {}, el("p", { class: "stat" }, "Research answers"), bars(r.answers)) : null,
      el("p", { class: "muted" }, `${r.model} · ${when(r.finished_at)}`),
    ),
  );
  return parts;
}

function card(q) {
  const running = q.status === "researching" || q.research_status?.status === "running";
  const button = el("button", { class: "secondary-btn", type: "button", disabled: running }, q.research ? "RESEARCH AGAIN" : "RESEARCH");
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await api("POST", `/api/questions/${encodeURIComponent(q.id)}/research`);
    } catch (err) {
      alert(err.message);
    }
    load();
  });

  return el(
    "article",
    { class: "block question-card" },
    el("h2", {}, q.prompt),
    el("div", { class: "question-meta" }, el("span", { class: "muted" }, q.id), statusBadges(q)),
    q.answers.length ? bars(q.answers) : el("p", { class: "muted" }, running ? "The research agent is looking this up. This usually takes a minute or two." : "No answers yet."),
    surveySection(q),
    researchSection(q),
    el("div", { class: "card-actions" }, button),
  );
}

async function load() {
  clearTimeout(pollTimer);
  try {
    const [{ questions }, summary] = await Promise.all([api("GET", "/api/questions"), api("GET", "/api/survey/summary")]);
    const cities = summary.top_cities.slice(0, 3).map((c) => `${c.city} ${c.n}`).join(", ");
    els.summary.textContent = `${summary.total} survey ${summary.total === 1 ? "response" : "responses"}${cities ? ` · ${cities}` : ""}`;
    els.questions.replaceChildren(...questions.map(card));
    if (questions.some((q) => q.status === "researching" || q.research_status?.status === "running")) {
      pollTimer = setTimeout(load, POLL_MS);
    }
  } catch (err) {
    els.summary.textContent = err.message;
  }
}

els.field.append(
  el("option", { value: "" }, "Let the agent pick"),
  SURVEY_QUESTIONS.map((q) => el("option", { value: q.id }, q.prompt)),
);

els.tokenForm.addEventListener("submit", (event) => {
  event.preventDefault();
  localStorage.setItem(TOKEN_KEY, els.token.value.trim());
  els.tokenForm.hidden = true;
  load();
});

els.newForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  els.newError.textContent = "";
  const submit = els.newForm.querySelector("button[type=submit]");
  submit.disabled = true;
  try {
    await api("POST", "/api/questions", {
      prompt: document.getElementById("nq-prompt").value,
      notes: document.getElementById("nq-notes").value,
      survey_field: els.field.value || null,
      filters: { city: document.getElementById("nq-city").value },
    });
    els.newForm.reset();
    load();
  } catch (err) {
    els.newError.textContent = err.message;
  } finally {
    submit.disabled = false;
  }
});

load();
