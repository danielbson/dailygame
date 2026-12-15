// The 1080×1080 share image, drawn on a canvas from the game's result.
// Same grayscale palette and pixel fonts as the end screen. No answer text,
// so it's spoiler-free: ranks, how popular each was, and which were found.

const SIZE = 1080;
const COLOR = {
  paper: "#FFFFFF",
  ink: "#111111",
  mid: "#555555",
  light: "#B8B8B8",
  onDark: "#DCDCDC",
};
const SCORE_FONT = '"Press Start 2P", monospace';
const TEXT_FONT = '"Silkscreen", monospace';

// Inside a 16px black frame and 64px of padding, the content is 920px square:
// header 92 + 44 + score box 264 + 44 + bars 396 + 44 + footer 36 = 920.
const FRAME = 16;
const PAD = 64;
const GAP = 44;
const LEFT = FRAME + PAD;
const RIGHT = SIZE - LEFT;
const WIDTH = RIGHT - LEFT;
const HEADER_H = 92;
const SCORE_H = 264;
const BARS_H = 396;
const FOOTER_H = 36;
const BAR_H = 44;
const BAR_BORDER = 8;
const BOX_BORDER = 12; // double: 4px line, 4px space, 4px line
const BOX_PAD = 40;
const HEART_SCALE = 6; // 7×6 pixel heart → 42×36

// The pixel heart's outline, the same shape as the end screen's hearts.
const HEART = "M1 0h2v1h1v-1h2v1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-2h1z";

function setFont(ctx, size, { bold = false, family = TEXT_FONT } = {}) {
  ctx.font = `${bold ? "700 " : ""}${size}px ${family}`;
}

/** Draw `str` with its capitals centered on `centerY`. Returns its width. */
function text(ctx, str, x, centerY, { size, bold, family, color = COLOR.ink, align = "left" }) {
  setFont(ctx, size, { bold, family });
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  const cap = ctx.measureText("H").actualBoundingBoxAscent;
  ctx.fillText(str, x, Math.round(centerY + cap / 2));
  return ctx.measureText(str).width;
}

/** Largest size from `size` down to `min` at which `str` fits in `maxWidth`. */
function fitSize(ctx, str, maxWidth, size, min, opts) {
  for (let s = size; s > min; s -= 2) {
    setFont(ctx, s, opts);
    if (ctx.measureText(str).width <= maxWidth) return s;
  }
  return min;
}

/** Word-wrap `str` to `maxWidth` at the current font. */
function wrap(ctx, str, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of str.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function heart(ctx, x, y, full) {
  const path = new Path2D(HEART);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(HEART_SCALE, HEART_SCALE);
  ctx.fillStyle = full ? COLOR.ink : COLOR.light;
  ctx.fill(path);
  if (!full) {
    // Outline on the inside, so a lost heart is the same size as a full one.
    ctx.clip(path);
    ctx.strokeStyle = COLOR.mid;
    ctx.lineWidth = 8 / HEART_SCALE;
    ctx.stroke(path);
  }
  ctx.restore();
}

function header(ctx, y, { gameName, dayNumber }) {
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(LEFT, y, WIDTH, HEADER_H);
  const mid = y + HEADER_H / 2;
  text(ctx, gameName.toUpperCase(), LEFT + 28, mid, { size: 36, bold: true, color: COLOR.onDark });
  text(ctx, `DAY ${dayNumber}`, RIGHT - 28, mid, { size: 36, color: COLOR.onDark, align: "right" });
}

function scoreBox(ctx, y, { found, total, rankTitle, heartsLeft, maxHearts }) {
  // 12px double border.
  const third = BOX_BORDER / 3;
  [COLOR.ink, COLOR.paper, COLOR.ink, COLOR.paper].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(LEFT + i * third, y + i * third, WIDTH - 2 * i * third, SCORE_H - 2 * i * third);
  });

  const inset = BOX_BORDER + BOX_PAD;
  const top = y + inset;
  const height = SCORE_H - 2 * inset;
  let x = LEFT + inset;

  // Big score, with "/5" on the same baseline.
  setFont(ctx, 136, { family: SCORE_FONT });
  const digitTop = ctx.measureText("0").actualBoundingBoxAscent;
  const baseline = Math.round(top + (height + digitTop) / 2);
  ctx.fillStyle = COLOR.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(String(found), x, baseline);
  x += ctx.measureText(String(found)).width + 4;
  setFont(ctx, 52, { family: SCORE_FONT });
  ctx.fillText(`/${total}`, x, baseline);
  x += ctx.measureText(`/${total}`).width + 52;

  // Rank title (two lines at most, shrinking if a word is too long) and HP.
  const maxWidth = RIGHT - inset - x;
  let size = 44;
  let lines;
  for (; size >= 24; size -= 4) {
    setFont(ctx, size, { bold: true });
    lines = wrap(ctx, rankTitle.toUpperCase(), maxWidth);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxWidth)) break;
  }
  const lineH = Math.round(size * 1.25);
  const heartH = 6 * HEART_SCALE;
  const blockH = lines.length * lineH + 20 + heartH;
  let rowTop = Math.round(top + (height - blockH) / 2);
  for (const line of lines) {
    text(ctx, line, x, rowTop + lineH / 2, { size, bold: true });
    rowTop += lineH;
  }
  rowTop += 20;
  let hx = x + text(ctx, "HP", x, rowTop + heartH / 2, { size: 32 }) + 20;
  for (let i = 0; i < maxHearts; i++) {
    heart(ctx, hx, rowTop, i < heartsLeft);
    hx += 7 * HEART_SCALE + 12;
  }
}

function bars(ctx, y, { answers }) {
  const labelW = 96;
  const pctW = 120;
  const barLeft = LEFT + labelW + 24;
  const barMax = RIGHT - pctW - 24 - barLeft;
  const top = Math.max(...answers.map((a) => a.percent), 1);
  const gap = answers.length > 1 ? (BARS_H - answers.length * BAR_H) / (answers.length - 1) : 0;
  answers.forEach((answer, i) => {
    const rowY = Math.round(y + i * (BAR_H + gap));
    const mid = rowY + BAR_H / 2;
    // Regular weight: Silkscreen's bold "#" fills in to a solid block.
    text(ctx, `#${i + 1}`, LEFT, mid, { size: 32 });
    // Width against the #1 answer; never so short that a hollow bar closes up.
    const w = Math.max(2 * BAR_BORDER + 8, Math.round((barMax * answer.percent) / top));
    ctx.fillStyle = COLOR.ink;
    ctx.fillRect(barLeft, rowY, w, BAR_H);
    if (!answer.found) {
      ctx.fillStyle = COLOR.paper;
      ctx.fillRect(barLeft + BAR_BORDER, rowY + BAR_BORDER, w - 2 * BAR_BORDER, BAR_H - 2 * BAR_BORDER);
    }
    text(ctx, `${answer.percent}%`, RIGHT, mid, { size: 32, align: "right" });
  });
}

function footer(ctx, y, { beatPercent, url }) {
  const mid = y + FOOTER_H / 2;
  let room = WIDTH;
  if (beatPercent != null) room -= text(ctx, `BEAT ${beatPercent}% OF PLAYERS`, LEFT, mid, { size: 28 }) + 40;
  if (url) {
    const size = fitSize(ctx, url.toUpperCase(), room, 28, 16, { bold: true });
    text(ctx, url.toUpperCase(), RIGHT, mid, { size, bold: true, align: "right" });
  }
}

/**
 * Draw the image on a 1080×1080 context. `data`:
 *   gameName, dayNumber, found, total, rankTitle, heartsLeft, maxHearts,
 *   answers [{ percent, found }] in rank order, beatPercent (or null), url (short)
 */
export function drawShareImage(ctx, data) {
  ctx.fillStyle = COLOR.ink;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = COLOR.paper;
  ctx.fillRect(FRAME, FRAME, SIZE - 2 * FRAME, SIZE - 2 * FRAME);

  let y = LEFT;
  header(ctx, y, data);
  y += HEADER_H + GAP;
  scoreBox(ctx, y, data);
  y += SCORE_H + GAP;
  bars(ctx, y, data);
  y += BARS_H + GAP;
  footer(ctx, y, data);
}

/** Make sure both pixel fonts are ready; a canvas won't wait for them. */
async function fontsReady() {
  const sample = "COPYCAT DAY 0123456789 #%/!.";
  const faces = [
    `136px ${SCORE_FONT}`,
    `44px ${TEXT_FONT}`,
    `700 44px ${TEXT_FONT}`,
  ];
  await Promise.all(faces.map((font) => document.fonts.load(font, sample).catch(() => [])));
  await document.fonts.ready;
}

/** The share image as a PNG blob. */
export async function renderShareImage(data) {
  await fontsReady();
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  drawShareImage(canvas.getContext("2d"), data);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the share image"))), "image/png");
  });
}
