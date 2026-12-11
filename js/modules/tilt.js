import { selectAll, prefersReducedMotion } from "../utils/dom.js";

const MAX_TILT_DEG = 5;
const CARD_SELECTOR = ".project-card, .contact-card";

// Die Kartengröße wird nur beim Hineinfahren gemessen. Bei jeder Mausbewegung neu zu messen,
// zwingt den Browser nach jeder Stiländerung zu einer Neuberechnung.
const boundsByCard = new WeakMap();

function setTilt(card, event) {
  const bounds = boundsByCard.get(card);
  if (!bounds) return;
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  card.style.setProperty("--tilt-x", `${((0.5 - y) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
  card.style.setProperty("--tilt-y", `${((x - 0.5) * 2 * MAX_TILT_DEG).toFixed(2)}deg`);
  // Pixel statt Prozent: der Lichtschein wird per transform verschoben, nicht neu gemalt.
  card.style.setProperty("--sheen-x", `${(x * bounds.width).toFixed(1)}px`);
  card.style.setProperty("--sheen-y", `${(y * bounds.height).toFixed(1)}px`);
}

function enableTilt(card) {
  card.classList.add("tilt-card");
  const sheen = document.createElement("span");
  sheen.className = "tilt-sheen";
  sheen.setAttribute("aria-hidden", "true");
  card.appendChild(sheen);

  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    // Messen, bevor die Neigung einsetzt, sonst verzerrt die Drehung die Werte.
    const { left, top, width, height } = card.getBoundingClientRect();
    boundsByCard.set(card, { left, top, width, height });
    card.classList.add("is-tilting", "has-tilted");
    setTilt(card, event);
  });
  card.addEventListener("pointermove", (event) => {
    if (card.classList.contains("is-tilting")) setTilt(card, event);
  });
  card.addEventListener("pointerleave", () => {
    card.classList.remove("is-tilting");
    boundsByCard.delete(card);
  });
}

// Beim Scrollen verschiebt sich die Karte unter der Maus, also neu messen.
addEventListener(
  "scroll",
  () => {
    for (const card of document.querySelectorAll(".tilt-card.is-tilting")) {
      const { left, top, width, height } = card.getBoundingClientRect();
      boundsByCard.set(card, { left, top, width, height });
    }
  },
  { passive: true },
);

export function initCardTilt() {
  const hasFinePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!hasFinePointer || prefersReducedMotion) return;
  selectAll(CARD_SELECTOR).forEach(enableTilt);
}
