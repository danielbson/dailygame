import { mountStage } from "./visuals/stage.js";
import { mountBackground } from "./visuals/backgrounds/mount.js";
import { backgroundFromSearch } from "./visuals/backgrounds/index.js";
import { mountLives } from "./hearts.js";
import { createGame, parse, GUESS_SECONDS, MAX_HEARTS } from "./game.js";
import { puzzleForToday, nextPuzzleAt } from "./puzzles.js";
import { mountEndScreen } from "./end-screen.js";
import { loadStats, recordResult, saveStats } from "./results.js";

const form = document.getElementById("guess-form");
const resultsBtn = document.getElementById("results-btn");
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

const params = new URLSearchParams(location.search);
const { day, puzzle } = puzzleForToday(new Date(), location.search);
const game = createGame(puzzle);
// Any day but today (`?day=N` from the archives) leaves stats and streaks alone.
const isToday = day === puzzleForToday(new Date()).day;
// Pause between the board settling and the end screen.
const END_SCREEN_PAUSE_MS = 1400;

document.getElementById("day-label").textContent = `Day ${day}`;
document.getElementById("landing-day").textContent = `DAY ${day}`;
document.getElementById("question-text").textContent = puzzle.question;

// `?bg=group-gamers` tries another background on today's puzzle (see backgrounds.html).
mountBackground(document.getElementById("screen-bg"), backgroundFromSearch(location.search) ?? puzzle.background);
// Match in-game plate crispness: larger stage + denser pixel buffer.
const titleStage = mountStage(document.getElementById("landing-visual"), "title", {
  pixelScale: 2.0,
  shadow: false,
  pad: 1.02,
  // Dead-on; vertical placement is handled by .landing__visual margins.
  viewDir: [0, 0, 1],
  tiltDeg: 0,
  pivotY: 0,
});
const stage = mountStage(document.getElementById("plate-stage"), puzzle.scene);
const lives = mountLives(document.getElementById("lives"));
lives.setRemaining(game.hearts);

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
  // The end screen says how it went.
  clearTimeout(toastTimer);
  toast.classList.remove("toast--show");
  toast.textContent = "";
  const stats = saveResult();
  // Show what they missed, one after another, then the end screen.
  let delay = 300;
  game.answers.forEach((_, i) => {
    if (game.isFound(i)) return;
    revealAnswer(i, { missed: true, delay });
    delay += 200;
  });
  setTimeout(() => {
    showEndScreen({ foundAt: game.isFound, heartsLeft: game.hearts, stats });
  }, delay + END_SCREEN_PAUSE_MS);
}

function storage() {
  try {
    return window.localStorage;
  } catch {
    return null; // storage blocked; stats just don't persist
  }
}

/** Count today's result once and return the player's stats. */
function saveResult() {
  const saved = loadStats(storage());
  if (!isToday) return saved;
  const found = game.answers.filter((_, i) => game.isFound(i)).length;
  const stats = recordResult(saved, { day, found, total: game.answers.length });
  saveStats(storage(), stats);
  return stats;
}

let activeEndScreen = null;
let lastEndScreenProps = null;

function closeEndScreen() {
  if (!activeEndScreen) return;
  activeEndScreen.destroy();
  activeEndScreen = null;
  gameEl.inert = false;
  helpBtn.inert = false;
  menuBtn.inert = false;
  resultsBtn.focus();
}

/** Open the end-of-game popup over the finished board, keeping the game state visible behind it. */
function showEndScreen({ foundAt, heartsLeft, stats, rareDrop = null, beatPercent = null }) {
  lastEndScreenProps = { foundAt, heartsLeft, stats, rareDrop, beatPercent };
  form.hidden = true;
  resultsBtn.hidden = false;
  if (activeEndScreen) activeEndScreen.destroy();
  gameEl.inert = true;
  helpBtn.inert = true;
  menuBtn.inert = true;
  landing.inert = true;
  activeEndScreen = mountEndScreen(document.getElementById("stage"), {
    dayNumber: day,
    answers: puzzle.answers.map((a, i) => ({ label: a.label, percent: a.pct, found: foundAt(i) })),
    heartsLeft,
    maxHearts: MAX_HEARTS,
    ranks: puzzle.ranks,
    stats,
    // Per-player numbers (who found what) need server data we don't collect
    // yet; the end screen hides these lines while they're null.
    rareDrop,
    beatPercent,
    shareUrl: `${location.origin}${location.pathname}`,
    emoji: puzzle.emoji,
    nextPuzzleAt: nextPuzzleAt(new Date()),
    onClose: closeEndScreen,
  });
  activeEndScreen.focus();
}

resultsBtn.addEventListener("click", () => {
  if (lastEndScreenProps) showEndScreen(lastEndScreenProps);
});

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

let selectedIndex = 0;
let gameStarted = false;

function setSelected(index) {
  selectedIndex = (index + landingOptions.length) % landingOptions.length;
  landingOptions.forEach((option, i) => {
    option.classList.toggle("is-selected", i === selectedIndex);
  });
  if (landingMenu.contains(document.activeElement)) {
    landingOptions[selectedIndex].focus({ preventScroll: true });
  }
}

function renderHowToBody() {
  const screen = document.createElement("div");
  screen.className = "gb-screen";
  screen.setAttribute("aria-hidden", "true");

  const bezel = document.createElement("div");
  bezel.className = "gb-screen__bezel";

  const lcd = document.createElement("div");
  lcd.className = "gb-screen__lcd gb-woods";

  const sky = document.createElement("div");
  sky.className = "gb-woods__sky";

  const canopy = document.createElement("div");
  canopy.className = "gb-woods__canopy";

  const trees = document.createElement("div");
  trees.className = "gb-woods__trees";
  for (let i = 0; i < 5; i++) {
    const tree = document.createElement("span");
    tree.className = `gb-tree gb-tree--${i + 1}`;
    trees.appendChild(tree);
  }

  const ground = document.createElement("div");
  ground.className = "gb-woods__ground";

  const hearts = document.createElement("div");
  hearts.className = "gb-screen__hearts";
  for (let i = 0; i < MAX_HEARTS; i++) {
    const h = document.createElement("span");
    h.className = "gb-heart";
    hearts.appendChild(h);
  }

  const path = document.createElement("div");
  path.className = "gb-woods__path";

  for (let i = 1; i <= 5; i++) {
    const rank = document.createElement("span");
    rank.className = `gb-rank gb-rank--${i}`;
    rank.textContent = String(i);
    path.appendChild(rank);
  }

  const hero = document.createElement("div");
  hero.className = "gb-hero";
  hero.innerHTML = '<span class="gb-hero__sprite"></span>';
  path.appendChild(hero);

  lcd.append(sky, canopy, trees, ground, hearts, path);
  bezel.appendChild(lcd);
  screen.appendChild(bezel);

  const rule = document.createElement("p");
  rule.className = "howto-rule";
  rule.textContent =
    "Guess the top 5 most popular answers before you lose all 3 hearts.";

  landingPanelBody.replaceChildren(screen, rule);
}

let archiveTargets = [];
let archiveIndex = 0;

function setArchiveSelected(index) {
  if (!archiveTargets.length) return;
  archiveIndex = (index + archiveTargets.length) % archiveTargets.length;
  const target = archiveTargets[archiveIndex];
  for (const el of archiveTargets) el.classList.toggle("is-selected", el === target);
  target.scrollIntoView?.({ block: "nearest" });
}

function renderArchivesBody() {
  const list = document.createElement("ul");
  list.className = "archives-list";
  const rows = [];

  // Newest first so today sits at the top.
  for (let d = day; d >= 1; d--) {
    const item = document.createElement("li");
    item.className = "archives-item";

    const left = document.createElement("span");
    left.className = "archives-item__left";
    const cursor = document.createElement("span");
    cursor.className = "landing__cursor";
    cursor.setAttribute("aria-hidden", "true");

    const rowIdx = rows.length;
    if (d === day) {
      item.classList.add("archives-item--today");
      const label = document.createElement("span");
      label.className = "archives-day";
      label.textContent = `DAY ${d}`;
      const badge = document.createElement("span");
      badge.className = "archives-today";
      badge.textContent = "TODAY";
      left.append(cursor, label);
      item.append(left, badge);
    } else {
      const link = document.createElement("a");
      link.className = "archives-day";
      link.href = `?day=${d}`;
      link.textContent = `DAY ${d}`;
      link.addEventListener("focus", () => setArchiveSelected(rowIdx));
      left.append(cursor, link);
      item.appendChild(left);
    }

    item.addEventListener("pointerenter", () => setArchiveSelected(rowIdx));
    rows.push(item);
    list.appendChild(item);
  }

  archiveTargets = [...rows, landingPanelBack];
  const backIdx = archiveTargets.length - 1;
  landingPanelBack.onpointerenter = () => setArchiveSelected(backIdx);
  landingPanelBack.onfocus = () => {
    if (landingPanel.classList.contains("landing-panel--archives")) {
      setArchiveSelected(backIdx);
    }
  };
  landingPanelBody.replaceChildren(list);
  setArchiveSelected(0);
}

function openPanel(action) {
  if (action === "howto") {
    landingPanelTitle.textContent = "HOW TO PLAY";
    landingPanel.classList.remove("landing-panel--archives");
    landingPanel.classList.add("landing-panel--howto");
    landingPanelBack.onpointerenter = null;
    landingPanelBack.onfocus = null;
    landingPanelBack.classList.add("is-selected");
    renderHowToBody();
    landingPanel.hidden = false;
    landingPanelBack.focus();
  } else if (action === "archives") {
    landingPanelTitle.textContent = "ARCHIVES";
    landingPanel.classList.remove("landing-panel--howto");
    landingPanel.classList.add("landing-panel--archives");
    renderArchivesBody();
    landingPanel.hidden = false;
  } else {
    return;
  }
}

function closePanel() {
  landingPanel.hidden = true;
  landingOptions[selectedIndex]?.focus();
}

function startGameFromLanding() {
  if (gameStarted) return;
  gameStarted = true;
  titleStage.dispose();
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
  option.addEventListener("focus", () => setSelected(index));
});

landingPanelBack.addEventListener("click", closePanel);

landing.addEventListener("keydown", (event) => {
  if (landing.hidden || gameStarted) return;

  if (!landingPanel.hidden) {
    if (landingPanel.classList.contains("landing-panel--archives")) {
      if (event.key === "Escape") {
        event.preventDefault();
        closePanel();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
        event.preventDefault();
        setArchiveSelected(archiveIndex + 1);
        return;
      }
      if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
        event.preventDefault();
        setArchiveSelected(archiveIndex - 1);
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const target = archiveTargets[archiveIndex];
        if (!target || target === landingPanelBack) {
          closePanel();
        } else if (target.classList.contains("archives-item--today")) {
          closePanel();
          startGameFromLanding();
        } else {
          const link = target.querySelector("a");
          if (link) location.href = link.href;
        }
        return;
      }
      return;
    }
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

// `?preview=end` jumps straight to the end screen with made-up results for
// the day's puzzle: every answer but the last, 2 hearts left. Nothing is saved.
if (params.get("preview") === "end") {
  gameStarted = true;
  titleStage.dispose();
  landing.hidden = true;
  gameEl.hidden = false;
  helpBtn.hidden = false;
  menuBtn.hidden = false;
  const foundAt = (i) => i < puzzle.answers.length - 1;
  puzzle.answers.forEach((_, i) => revealAnswer(i, { missed: !foundAt(i) }));
  lives.lose(MAX_HEARTS - 1);
  const last = puzzle.answers.at(-1);
  showEndScreen({
    foundAt,
    heartsLeft: 2,
    stats: { played: 12, wins: 10, currentStreak: 4, bestStreak: 7 },
    rareDrop: { label: last.label, percent: 12 },
    beatPercent: 68,
  });
} else {
  setSelected(0);
  landingOptions[0].focus();
}
