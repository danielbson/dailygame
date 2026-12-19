// The end-of-game screen. Everything on it comes from props, so it can be
// shown with test data (main.js does that for `?preview=end`). Styles are in
// end-screen.css.

import { GAME_NAME, rankLine, rankTitle, shareText, shortUrl, statRows, formatCountdown } from "./results.js";
import { renderShareImage } from "./share-image.js";

const HEART_PATH = "M1 0h2v1h1v-1h2v1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-2h1z";
const ARROW_DOWN_PATH = "M0 0h5v1h-5zM1 1h3v1h-3zM2 2h1v1h-1z";
const CURSOR_PATH = "M0 0h1v7h-1zM1 1h1v5h-1zM2 2h1v3h-1zM3 3h1v1h-1z";
const FLASH_MS = 2000;

let mounted = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A pixel-art icon: `path` on a w×h grid, drawn `scale` px per pixel. */
function pixelIcon(className, w, h, scale, path) {
  const wrap = el("span", className);
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML =
    `<svg viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" ` +
    `shape-rendering="crispEdges" focusable="false"><path d="${path}"/></svg>`;
  return wrap;
}

const heart = (full) => pixelIcon(`end-heart${full ? "" : " end-heart--lost"}`, 7, 6, 3, HEART_PATH);

/** Copy for browsers without the clipboard API: http pages, older in-app browsers. */
function copyWithTextarea(text) {
  const area = el("textarea");
  area.value = text;
  // Read-only so phones don't open the keyboard; 16px so iOS doesn't zoom in.
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;left:-9999px;font-size:16px;border:0;padding:0;margin:0;";
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length); // iOS ignores select() alone
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard API (plain http on a phone during dev) or it was refused.
    return copyWithTextarea(text);
  }
}

/**
 * Show the end screen inside `parent`.
 *
 * props:
 *   dayNumber      today's day number
 *   answers        [{ label, percent, found }], in survey order
 *   heartsLeft     0–maxHearts
 *   maxHearts      default 3
 *   ranks          the puzzle's rank lines (merged over DEFAULT_RANKS)
 *   stats          { played, wins, currentStreak, bestStreak }
 *   rareDrop       { label, percent } or null: share of players who found the rarest answer
 *   beatPercent    share of players this result beat, or null
 *   shareUrl       link at the end of the shared result
 *   emoji          the question's emoji for the shared result, or none
 *   nextPuzzleAt   Date the next puzzle comes out
 *   gameName       default GAME_NAME
 *   onViewStats    VIEW ALL STATS handler; without one the button says "COMING SOON!"
 *   onClose        close handler; adds a close button, backdrop click, and Escape to dismiss
 *
 * Returns { element, focus, destroy }.
 */
export function mountEndScreen(parent, props) {
  const {
    dayNumber,
    answers,
    heartsLeft,
    maxHearts = 3,
    ranks,
    stats,
    rareDrop = null,
    beatPercent = null,
    shareUrl = "",
    emoji = "",
    nextPuzzleAt,
    gameName = GAME_NAME,
    onViewStats = null,
    onClose = null,
  } = props;
  const id = `end-${++mounted}`;
  const found = answers.filter((a) => a.found).length;
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
    return t;
  };

  const root = el("div", "end-screen");
  const dialog = el("section", "end-screen__dialog");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", `${id}-title`);
  const col = el("div", "end-screen__col");
  dialog.append(col);
  root.append(dialog);

  // 1. Header bar
  const bar = el("header", "end-bar");
  const barRight = el("div", "end-bar__right");
  barRight.append(el("span", "end-bar__day", `DAY ${dayNumber}`));
  if (onClose) {
    const closeBtn = el("button", "end-bar__close", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close results");
    closeBtn.addEventListener("click", () => onClose());
    barRight.append(closeBtn);
  }
  bar.append(el("span", "end-bar__name", gameName), barRight);

  // 2. Result
  const result = el("div", "end-box end-result");
  const title = el(
    "h2",
    "end-result__title",
    heartsLeft <= 0 ? "OUT OF HEARTS!" : `YOU FOUND ${found} OF ${answers.length}!`
  );
  title.id = `${id}-title`;
  title.tabIndex = -1;
  const hp = el("div", "end-hp");
  hp.setAttribute("role", "img");
  hp.setAttribute("aria-label", `${heartsLeft} of ${maxHearts} hearts left`);
  const hearts = el("span", "end-hp__hearts");
  for (let i = 0; i < maxHearts; i++) hearts.append(heart(i < heartsLeft));
  hp.append(el("span", "end-hp__label", "HP"), hearts, el("span", "end-hp__count", `${heartsLeft}/${maxHearts}`));
  const more = el("div", "end-result__more");
  more.append(pixelIcon("end-result__arrow", 5, 3, 2, ARROW_DOWN_PATH));
  result.append(title, el("p", "end-result__rank", rankLine(found, ranks)), hp, more);

  // 3. Items collected
  const items = el("section", "end-section");
  items.setAttribute("aria-labelledby", `${id}-items`);
  const itemsHeading = el("h3", "end-heading", "ITEMS COLLECTED");
  itemsHeading.id = `${id}-items`;
  const list = el("ul", "end-items");
  for (const answer of answers) {
    const row = el("li", `end-item${answer.found ? "" : " end-item--missed"}`);
    const check = el("span", "end-item__check");
    check.setAttribute("aria-hidden", "true");
    const label = el("span", "end-item__label", answer.label);
    label.append(el("span", "sr-only", answer.found ? ", found" : ", missed"));
    row.append(check, label, el("span", "end-item__tag", `${answer.percent}%`));
    list.append(row);
  }
  items.append(itemsHeading, list);
  const notes = [];
  if (rareDrop) notes.push(`RARE DROP: ONLY ${rareDrop.percent}% OF PLAYERS FOUND ${rareDrop.label}.`);
  if (beatPercent != null) notes.push(`YOU BEAT ${beatPercent}% OF PLAYERS.`);
  if (notes.length) items.append(el("p", "end-note", notes.join(" ")));

  // 4. Status
  const status = el("section", "end-section");
  status.setAttribute("aria-labelledby", `${id}-status`);
  const statusHeading = el("h3", "end-heading", "STATUS");
  statusHeading.id = `${id}-status`;
  const statList = el("dl", "end-stats");
  for (const row of statRows(stats)) {
    const item = el("div", "end-stat");
    const meter = el("span", "end-stat__bar");
    meter.setAttribute("aria-hidden", "true");
    const fill = el("span", "end-stat__fill");
    fill.style.width = `${Math.round(row.fill * 100)}%`;
    meter.append(fill);
    const data = el("dd", "end-stat__data");
    data.append(meter, el("span", "end-stat__value", String(row.value)));
    item.append(el("dt", "end-stat__label", row.label), data);
    statList.append(item);
  }
  status.append(statusHeading, statList);

  // 5. Menu. "COPIED!" and friends are also read out through `live`.
  const live = el("p", "sr-only");
  live.setAttribute("role", "status");
  const announce = (message) => {
    live.textContent = "";
    later(() => (live.textContent = message), 50);
  };
  const menu = el("nav", "end-box end-menu");
  menu.setAttribute("aria-label", "Results");
  const menuButton = (text, { primary = false } = {}) => {
    const button = el("button", `end-menu__btn${primary ? " end-menu__btn--primary" : ""}`);
    button.type = "button";
    const icon = primary ? pixelIcon("end-menu__icon", 4, 7, 2, CURSOR_PATH) : el("span", "end-menu__icon");
    const label = el("span", "end-menu__label", text);
    button.append(icon, label);
    let flash = 0;
    button.flash = (message) => {
      clearTimeout(flash);
      timers.delete(flash);
      label.textContent = message;
      announce(message);
      flash = later(() => (label.textContent = text), FLASH_MS);
    };
    return button;
  };
  const share = menuButton("SHARE RESULT", { primary: true });
  // Where the share sheet can't take the image, this downloads it instead.
  const save = el("a", "end-menu__save", "SAVE IMAGE");
  save.download = `${gameName.toLowerCase()}-day-${dayNumber}.png`;
  save.hidden = true;
  const viewStats = menuButton("VIEW ALL STATS");
  menu.append(share, save, viewStats);

  // The share image is drawn as soon as the screen opens. Browsers only allow
  // sharing right after a tap, so it has to be ready before SHARE is pressed.
  let imageFile = null;
  let imageUrl = "";
  const imageReady = renderShareImage({
    gameName,
    dayNumber,
    found,
    total: answers.length,
    rankTitle: rankTitle(found, ranks),
    heartsLeft,
    maxHearts,
    answers,
    beatPercent,
    url: shortUrl(shareUrl),
  })
    .then((blob) => (imageFile = new File([blob], save.download, { type: "image/png" })))
    .catch(() => null); // no image; sharing still sends the text

  share.addEventListener("click", async () => {
    const text = shareText({ gameName, day: dayNumber, emoji, answers, heartsLeft, maxHearts, url: shareUrl });
    const file = imageFile ?? (await imageReady);
    if (file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ text, files: [file] });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return; // they closed the share sheet
        // Any other failure: copy instead.
      }
    }
    share.flash((await copyText(text)) ? "COPIED!" : "COULDN'T COPY");
    if (file && !imageUrl) {
      imageUrl = URL.createObjectURL(file);
      save.href = imageUrl;
      save.hidden = false;
    }
  });
  viewStats.addEventListener("click", () => {
    if (onViewStats) onViewStats();
    else viewStats.flash("COMING SOON!");
  });

  // 6. Countdown
  const footer = el("footer", "end-footer");
  const clock = el("span", "end-footer__time");
  clock.setAttribute("role", "timer");
  footer.append("NEXT QUEST IN ", clock);
  let tick = 0;
  const update = () => {
    const left = nextPuzzleAt - Date.now();
    if (left > 0) {
      clock.textContent = formatCountdown(left);
      // Wake just after the next whole second, so the clock never skips one.
      tick = later(update, (left % 1000) + 20);
    } else {
      footer.replaceChildren("NEW QUEST READY! REFRESH TO PLAY.");
    }
  };
  update();

  col.append(bar, result, items, status, menu, footer, live);
  parent.append(root);

  const onBackdropClick = (e) => {
    if (onClose && e.target === root) onClose();
  };
  const onKeyDown = (e) => {
    if (onClose && e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };
  if (onClose) {
    root.addEventListener("click", onBackdropClick);
    document.addEventListener("keydown", onKeyDown);
  }

  return {
    element: root,
    focus: () => title.focus({ preventScroll: true }),
    destroy() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      clearTimeout(tick);
      if (onClose) {
        root.removeEventListener("click", onBackdropClick);
        document.removeEventListener("keydown", onKeyDown);
      }
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      root.remove();
    },
  };
}
