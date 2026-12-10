// Today's one-question survey, asked on the game screen once a game ends.
// The first answer also asks "About you" (city, age, region grown up in, life
// stage) in a dialog; after that it's remembered on this device, so every
// later day is a single question.

import {
  AGE_RANGES,
  ANSWER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  CITY_SUGGESTIONS,
  LIFE_STAGES,
  REGIONS,
  surveyQuestionForDay,
  validateSurvey,
} from "./shared/survey-schema.js";

const RESPONDENT_KEY = "dailygame.respondentId";
const ABOUT_KEY = "dailygame.aboutYou";
const ANSWERED_KEY = "dailygame.surveyAnswered";
const ABOUT_FIELDS = ["city", "age_range", "region"];

// Storage can be blocked (private browsing); the survey still works without it.
const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Nothing to remember it in.
    }
  },
};

// One anonymous id per browser, so answering again updates the same row
// instead of counting the same person twice.
function respondentId() {
  let id = store.get(RESPONDENT_KEY);
  if (!id) {
    id = crypto.randomUUID();
    store.set(RESPONDENT_KEY, id);
  }
  return id;
}

function loadAbout() {
  try {
    const about = JSON.parse(store.get(ABOUT_KEY));
    const valid =
      typeof about?.city === "string" &&
      about.city.trim().length >= 2 &&
      AGE_RANGES.includes(about.age_range) &&
      REGIONS.includes(about.region);
    if (!valid) return null;
    const stages = Array.isArray(about.life_stages) ? about.life_stages : [];
    return { ...about, life_stages: LIFE_STAGES.filter((s) => stages.includes(s)) };
  } catch {
    return null;
  }
}

function renderChoices(container, { name, type, options }) {
  for (const option of options) {
    const label = document.createElement("label");
    label.className = "about-chip";
    const input = document.createElement("input");
    input.type = type;
    input.name = name;
    input.value = option;
    const text = document.createElement("span");
    text.textContent = option;
    label.append(input, text);
    container.append(label);
  }
}

/**
 * Wire up the survey. `say(message)` shows a toast; `onDone()` runs once the
 * answer is saved. Call `show()` when the game ends, unless `answered`.
 */
export function mountDailySurvey({ day, say, onDone }) {
  const question = surveyQuestionForDay(day);
  const answeredKey = `${day}:${question.id}`;

  const answerForm = document.getElementById("daily-survey");
  const answerInput = document.getElementById("survey-answer");
  const answerSubmit = answerForm.querySelector("button[type=submit]");
  const dialog = document.getElementById("about-dialog");
  const aboutForm = document.getElementById("about-form");
  const aboutSubmit = aboutForm.querySelector("button[type=submit]");
  const aboutError = document.getElementById("about-form-error");

  document.getElementById("survey-question").textContent = question.prompt;
  answerInput.placeholder = question.placeholder;
  answerInput.maxLength = ANSWER_MAX_LENGTH;

  const city = document.getElementById("about-city");
  city.maxLength = CITY_MAX_LENGTH;
  const cityList = document.getElementById("about-city-list");
  for (const name of CITY_SUGGESTIONS) {
    const option = document.createElement("option");
    option.value = name;
    cityList.append(option);
  }
  renderChoices(document.getElementById("age_range"), { name: "age_range", type: "radio", options: AGE_RANGES });
  renderChoices(document.getElementById("region"), { name: "region", type: "radio", options: REGIONS });
  renderChoices(document.getElementById("life_stages"), { name: "life_stages", type: "checkbox", options: LIFE_STAGES });

  function readAbout() {
    const data = new FormData(aboutForm);
    return {
      city: data.get("city") ?? "",
      age_range: data.get("age_range") ?? "",
      region: data.get("region") ?? "",
      life_stages: data.getAll("life_stages"),
    };
  }

  function showAboutErrors(errors = {}) {
    for (const key of ABOUT_FIELDS) {
      const message = errors[key] ?? "";
      document.getElementById(`${key}-error`).textContent = message;
      const control = key === "city" ? city : document.getElementById(key);
      control.setAttribute("aria-invalid", message ? "true" : "false");
    }
    const first = ABOUT_FIELDS.find((k) => errors[k]);
    if (first) document.getElementById(`${first}-error`).scrollIntoView({ block: "nearest" });
  }

  // Errors go in the dialog while it's open (the toast is behind it).
  function report(message) {
    if (dialog.open) aboutError.textContent = message;
    else say(message);
  }

  function setBusy(busy) {
    answerSubmit.disabled = busy;
    aboutSubmit.disabled = busy;
    aboutSubmit.textContent = busy ? "SENDING..." : "SEND ANSWER";
  }

  /** Returns false (and shows why) if the submission can't be sent. */
  function handleErrors(errors) {
    if (ABOUT_FIELDS.some((k) => errors[k])) {
      if (!dialog.open) dialog.showModal();
      showAboutErrors(errors);
    } else if (errors.answers) {
      if (dialog.open) dialog.close();
      say(errors.answers);
      answerInput.focus();
    } else {
      report("Couldn't send your answer. Try again.");
    }
  }

  async function send(about) {
    aboutError.textContent = "";
    const check = validateSurvey({ respondent_id: respondentId(), ...about, answers: { [question.id]: answerInput.value } });
    if (!check.ok) {
      handleErrors(check.errors);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/survey", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(check.value),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 400 && body.details) {
        handleErrors(body.details);
        return;
      }
      if (!res.ok) {
        report(res.status === 429 ? "Too many answers from here. Try again later." : "Couldn't send your answer. Try again.");
        return;
      }
      const { city: savedCity, age_range, region, life_stages } = check.value;
      store.set(ABOUT_KEY, JSON.stringify({ city: savedCity, age_range, region, life_stages }));
      store.set(ANSWERED_KEY, answeredKey);
      if (dialog.open) dialog.close();
      answerForm.hidden = true;
      onDone();
    } catch {
      report("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  answerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!answerInput.value.trim()) {
      say("Type an answer first");
      answerInput.focus();
      return;
    }
    const about = loadAbout();
    if (about) {
      send(about);
      return;
    }
    aboutError.textContent = "";
    showAboutErrors({});
    dialog.showModal();
  });

  // Clear a field's error as soon as it's fixed.
  const clearError = (event) => {
    const key = event.target.name;
    if (!ABOUT_FIELDS.includes(key)) return;
    document.getElementById(`${key}-error`).textContent = "";
    (key === "city" ? city : document.getElementById(key)).setAttribute("aria-invalid", "false");
  };
  aboutForm.addEventListener("input", clearError);
  aboutForm.addEventListener("change", clearError);

  aboutForm.addEventListener("submit", (event) => {
    event.preventDefault();
    send(readAbout());
  });

  document.getElementById("about-close").addEventListener("click", () => dialog.close());

  return {
    get answered() {
      return store.get(ANSWERED_KEY) === answeredKey;
    },
    show() {
      answerForm.hidden = false;
    },
  };
}
