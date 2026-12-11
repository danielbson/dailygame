import { mountStage } from "./visuals/stage.js";
import { mountBackground } from "./visuals/backgrounds/mount.js";
import { backgroundFromSearch } from "./visuals/backgrounds/index.js";
import { mountLives } from "./hearts.js";
import { createGame, parse, GUESS_SECONDS } from "./game.js";
import { puzzleForToday } from "./puzzles.js";
import { mountDailySurvey } from "./daily-survey.js";

const form = document.getElementById("guess-form");
const input = document.getElementById("guess-input");
const submit = form.querySelector(".submit-btn");
const timerEl = document.getElementById("guess-timer");
const toast = document.getElementById("toast");
const slots = [...document.querySelectorAll(".answer[data-rank]")];
const landing = document.getElementById("landing");
const landingMenu = document.getElementById("landing-menu");
const landingOptions = [...landingMenu.querySelectorAll(".landing__option")];
const landingPanel = document.getElementById("landing-panel");
const landingPanelTitle = document.getElementById("landing-panel-title");
const landingPanelBody = document.getElementById("landing-panel-body");
const landingPanelBack = document.getElementById("landing-panel-back");
const gameEl = document.getElementById("game");
const helpBtn = document.querySelector(".icon-btn--help");
const menuBtn = document.querySelector(".icon-btn--menu");

const { day, puzzle } = puzzleForToday(new Date(), location.search);
const game = createGame(puzzle);

document.getElementById("day-label").textContent = `Day ${day}`;
document.getElementById("landing-day").textContent = `DAY ${day}`;
document.getElementById("question-text").textContent = puzzle.question;

// `?bg=group-gamers` tries another background on today's puzzle (see backgrounds.html).
mountBackground(document.getElementById("screen-bg"), backgroundFromSearch(location.search) ?? puzzle.background);
const stage = mountStage(document.getElementById("plate-stage"), puzzle.scene);
const lives = mountLives(document.getElementById("lives"));
lives.setRemaining(game.hearts);

// Once the survey answer is saved, the guess box comes back, still closed.
const survey = mountDailySurvey({
  day,
  say,
  onDone() {
    gameEl.classList.remove("game--survey");
    form.hidden = false;
    input.placeholder = "Come back tomorrow";
    say("Thanks! Your answer is in", { stay: true });
  },
});

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

slots.forEach((slot, i) => {
  slot.replaceChildren(el("span", "sr-only", `Answer ${i + 1}, hidden`));
});

function revealAnswer(index, { missed = false, delay = 0 } = {}) {
  const answer = game.answers[index];
  const slot = slots[index];
  slot.classList.remove("answer--blank");
  slot.classList.add("answer--reveal");
  slot.classList.toggle("answer--missed", missed);
  slot.style.animationDelay = `${delay}ms`;
  slot.replaceChildren(
    el("span", "sr-only", `#${index + 1}${missed ? ", missed" : ""}:`),
    el("span", "answer-label", answer.label),
    el("span", "answer-pct", `${answer.pct}%`)
  );
  if (answer.model) stage.reveal(answer.model);
}

let toastTimer = 0;
function say(message, { stay = false } = {}) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("toast--show");
  if (!stay) toastTimer = setTimeout(() => toast.classList.remove("toast--show"), 1800);
}

function shake() {
  form.classList.remove("guess--shake");
  void form.offsetWidth; // restart the animation if it's already running
  form.classList.add("guess--shake");
}

function heartsLeftMessage() {
  return game.hearts === 1 ? "1 heart left" : `${game.hearts} hearts left`;
}

function endGame(status) {
  stopTimer();
  input.disabled = true;
  submit.disabled = true;
  input.placeholder = "Come back tomorrow";
  // End-of-game result copy is deferred to a later results popup.
  clearTimeout(toastTimer);
  toast.classList.remove("toast--show");
  toast.textContent = "";
  // Ask today's one-question survey in place of the guess box, unless this
  // player already answered it.
  if (!survey.answered) {
    form.hidden = true;
    gameEl.classList.add("game--survey");
    survey.show();
  }
  if (status === "won") return;
  // Show what they missed, one after another.
  let delay = 300;
  game.answers.forEach((_, i) => {
    if (game.isFound(i)) return;
    revealAnswer(i, { missed: true, delay });
    delay += 200;
  });
}

let secondsLeft = GUESS_SECONDS;
let timerId = 0;

function renderTimer() {
  timerEl.textContent = String(secondsLeft);
  timerEl.setAttribute("aria-label", `${secondsLeft} seconds left`);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = 0;
}

function startTimer() {
  stopTimer();
  secondsLeft = GUESS_SECONDS;
  renderTimer();
  timerId = setInterval(() => {
    secondsLeft -= 1;
    renderTimer();
    if (secondsLeft <= 0) {
      stopTimer();
      onTimeout();
    }
  }, 1000);
}

function applyResult(result) {
  switch (result.kind) {
    case "correct":
      revealAnswer(result.index);
      say(`#${result.index + 1}: ${game.answers[result.index].label}`);
      break;
    case "duplicate":
      say(`Already found: ${game.answers[result.index].label}`);
      break;
    case "repeat":
      say("You already tried that");
      break;
    case "broad":
      say("Be more specific!");
      break;
    case "wrong":
      lives.setRemaining(game.hearts);
      shake();
      say(`Not on the board · ${heartsLeftMessage()}`);
      break;
    case "timeout":
      lives.setRemaining(game.hearts);
      shake();
      say(`Time's up · ${heartsLeftMessage()}`);
      break;
    case "empty":
      return;
  }

  if (result.status !== "playing") endGame(result.status);
  else {
    startTimer();
    input.focus();
  }
}

function submitGuess(value) {
  input.value = "";
  const result = game.guess(value);
  applyResult(result);
  // Too broad: hand the guess back, selected, so they can refine or replace it.
  if (result.kind === "broad") {
    input.value = value;
    input.select();
  }
}

function onTimeout() {
  if (game.status !== "playing") return;
  const value = input.value.trim();
  input.value = "";
  const result = parse(value).key ? game.guess(value) : null;
  // A guess that's still too broad when time runs out doesn't save the heart.
  applyResult(result && result.kind !== "broad" ? result : game.timeout());
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = input.value.trim();
  // Enter / submit with nothing typed does nothing — empty only counts on timeout.
  if (!parse(value).key) return;
  submitGuess(value);
});

const PANEL_COPY = {
  howto: { title: "HOW TO PLAY", body: "COMING SOON" },
  archives: { title: "ARCHIVES", body: "COMING SOON" },
};

let selectedIndex = 0;
let gameStarted = false;

function setSelected(index) {
  selectedIndex = (index + landingOptions.length) % landingOptions.length;
  landingOptions.forEach((option, i) => {
    option.classList.toggle("is-selected", i === selectedIndex);
  });
}

function openPanel(action) {
  const copy = PANEL_COPY[action];
  if (!copy) return;
  landingPanelTitle.textContent = copy.title;
  landingPanelBody.textContent = copy.body;
  landingPanel.hidden = false;
  landingPanelBack.focus();
}

function closePanel() {
  landingPanel.hidden = true;
  landingOptions[selectedIndex]?.focus();
}

function startGameFromLanding() {
  if (gameStarted) return;
  gameStarted = true;
  landing.hidden = true;
  gameEl.hidden = false;
  helpBtn.hidden = false;
  menuBtn.hidden = false;
  startTimer();
  input.focus();
}

function activateOption(action) {
  if (action === "play") {
    startGameFromLanding();
    return;
  }
  openPanel(action);
}

landingOptions.forEach((option, index) => {
  option.addEventListener("click", () => {
    setSelected(index);
    activateOption(option.dataset.action);
  });
  option.addEventListener("mouseenter", () => setSelected(index));
});

landingPanelBack.addEventListener("click", closePanel);

landing.addEventListener("keydown", (event) => {
  if (landing.hidden || gameStarted) return;

  if (!landingPanel.hidden) {
    if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      closePanel();
    }
    return;
  }

  if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
    event.preventDefault();
    setSelected(selectedIndex + 1);
    return;
  }
  if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
    event.preventDefault();
    setSelected(selectedIndex - 1);
    return;
  }
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    activateOption(landingOptions[selectedIndex].dataset.action);
  }
});

setSelected(0);
landingOptions[0].focus();
