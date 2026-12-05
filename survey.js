import {
  AGE_RANGES,
  ANSWER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  CITY_SUGGESTIONS,
  GENDERS,
  MIN_ANSWERS,
  SURVEY_QUESTIONS,
  validateSurvey,
} from "./shared/survey-schema.js";

const RESPONDENT_KEY = "dailygame.respondentId";
const SUBMITTED_KEY = "dailygame.surveySubmittedAt";

const form = document.getElementById("survey-form");
const submitBtn = document.getElementById("submit-btn");
const formError = document.getElementById("form-error");
const thanks = document.getElementById("thanks");

// One anonymous id per browser, so retaking the survey updates the same row
// instead of counting the same person twice.
function respondentId() {
  let id = localStorage.getItem(RESPONDENT_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(RESPONDENT_KEY, id);
  }
  return id;
}

function renderChips(containerId, name, options) {
  const container = document.getElementById(containerId);
  for (const option of options) {
    const label = document.createElement("label");
    label.className = "chip";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = option;
    const text = document.createElement("span");
    text.textContent = option;
    label.append(input, text);
    container.append(label);
  }
}

function renderQuestions() {
  const container = document.getElementById("questions");
  for (const q of SURVEY_QUESTIONS) {
    const field = document.createElement("div");
    field.className = "field";
    const label = document.createElement("label");
    label.className = "field-label";
    label.htmlFor = `q-${q.id}`;
    label.textContent = q.prompt;
    const input = document.createElement("input");
    input.className = "text-input";
    input.id = `q-${q.id}`;
    input.name = `answer:${q.id}`;
    input.maxLength = ANSWER_MAX_LENGTH;
    input.placeholder = q.placeholder;
    input.autocomplete = "off";
    field.append(label, input);
    container.append(field);
  }
  document.getElementById("picks-hint").textContent =
    `Answer at least ${MIN_ANSWERS}. Skip any you like. Short answers work best.`;
}

function renderCities() {
  const list = document.getElementById("city-list");
  for (const city of CITY_SUGGESTIONS) {
    const option = document.createElement("option");
    option.value = city;
    list.append(option);
  }
  document.getElementById("city").maxLength = CITY_MAX_LENGTH;
}

function readForm() {
  const data = new FormData(form);
  const answers = {};
  for (const q of SURVEY_QUESTIONS) answers[q.id] = data.get(`answer:${q.id}`) ?? "";
  return {
    respondent_id: respondentId(),
    gender: data.get("gender") ?? "",
    age_range: data.get("age_range") ?? "",
    city: data.get("city") ?? "",
    answers,
    website: data.get("website") ?? "",
  };
}

function showErrors(errors = {}) {
  for (const key of ["gender", "age_range", "city", "answers"]) {
    const message = errors[key] ?? "";
    document.getElementById(`${key}-error`).textContent = message;
    const control = key === "answers" ? null : document.getElementById(key);
    if (control) control.setAttribute("aria-invalid", message ? "true" : "false");
  }
  const first = ["gender", "age_range", "city", "answers"].find((k) => errors[k]);
  if (first) document.getElementById(`${first}-error`).scrollIntoView({ behavior: "smooth", block: "center" });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";
  const payload = readForm();

  const check = validateSurvey(payload);
  if (!check.ok) {
    showErrors(check.errors);
    return;
  }
  showErrors({});

  submitBtn.disabled = true;
  submitBtn.textContent = "SENDING...";
  try {
    const res = await fetch("/api/survey", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 400 && body.details) {
      showErrors(body.details);
      return;
    }
    if (!res.ok) {
      formError.textContent =
        res.status === 429 ? "Too many submissions from here. Try again later." : "Couldn't send your answers. Try again.";
      return;
    }
    localStorage.setItem(SUBMITTED_KEY, new Date().toISOString());
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus();
    window.scrollTo({ top: 0 });
  } catch {
    formError.textContent = "Couldn't reach the server. Check your connection and try again.";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "SUBMIT";
  }
});

renderChips("gender", "gender", GENDERS);
renderChips("age_range", "age_range", AGE_RANGES);
renderCities();
renderQuestions();
document.getElementById("retake-note").hidden = !localStorage.getItem(SUBMITTED_KEY);
