import { selectAll, prefersReducedMotion } from "../utils/dom.js";

const MAX_TILT_DEG = 5;
const CARD_SELECTOR = ".project-card, .contact-card";

function setTilt(card, event) {
  const bounds = card.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  card.style.setProperty("--tilt-x", `${((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
  card.style.setProperty("--tilt-y", `${((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
  card.style.setProperty("--sheen-x", `${(x * 100).toFixed(1)}%`);
  card.style.setProperty("--sheen-y", `${(y * 100).toFixed(1)}%`);
}

function enableTilt(card) {
  card.classList.add("tilt-card");
  const sheen = document.createElement("span");
  sheen.className = "tilt-sheen";
  sheen.setAttribute("aria-hidden", "true");
  card.appendChild(sheen);

  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    card.classList.add("is-tilting", "has-tilted");
    setTilt(card, event);
  });
  card.addEventListener("pointermove", (event) => {
    if (card.classList.contains("is-tilting")) setTilt(card, event);
  });
  card.addEventListener("pointerleave", () => card.classList.remove("is-tilting"));
}

export function initCardTilt() {
  const hasFinePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!hasFinePointer || prefersReducedMotion) return;
  selectAll(CARD_SELECTOR).forEach(enableTilt);
}
