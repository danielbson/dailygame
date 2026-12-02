import { mountPlate } from "./plate.js";
import { mountLives } from "./hearts.js";

const form = document.getElementById("guess-form");
const input = document.getElementById("guess-input");
const charCount = document.querySelector(".char-count");
const plateStage = document.getElementById("plate-stage");
const lives = document.getElementById("lives");

mountPlate(plateStage);
mountLives(lives);

input.addEventListener("input", () => {
  const remaining = input.maxLength - input.value.length;
  charCount.textContent = String(remaining);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = input.value.trim();
  if (!value) return;
  input.value = "";
  charCount.textContent = String(input.maxLength);
  input.focus();
});
