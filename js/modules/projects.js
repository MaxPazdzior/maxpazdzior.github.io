import { select, selectAll, restartAnimation, prefersReducedMotion } from "../utils/dom.js";

const EXIT_MS = 180;
const MOVE_MS = 550;
const MOVE_EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const cards = selectAll(".project-card", select("#project-grid"));
const filterButtons = selectAll(".filter-button");

let filterRun = 0;

function cardMatches(card, filter) {
  return filter === "alle" || card.dataset.tags.split(" ").includes(filter);
}

// FLIP: alte Positionen merken, Layout ändern, Karten von alt nach neu gleiten lassen.
function rearrangeCards(filter) {
  const before = new Map(cards.filter((card) => !card.hidden).map((card) => [card, card.getBoundingClientRect()]));

  cards.forEach((card) => {
    card.getAnimations().forEach((animation) => animation.cancel());
    const matches = cardMatches(card, filter);
    card.hidden = !matches;
    if (matches) card.classList.add("is-visible");
  });

  cards.forEach((card) => {
    if (card.hidden) return;
    const oldRect = before.get(card);
    if (!oldRect || prefersReducedMotion) {
      restartAnimation(card, "is-popping");
      return;
    }
    const newRect = card.getBoundingClientRect();
    const dx = oldRect.left - newRect.left;
    const dy = oldRect.top - newRect.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
      duration: MOVE_MS,
      easing: MOVE_EASING,
    });
  });
}

function applyFilter(activeButton) {
  filterButtons.forEach((button) => button.classList.toggle("is-active", button === activeButton));
  const filter = activeButton.dataset.filter;
  const run = ++filterRun;
  const leaving = cards.filter((card) => !card.hidden && !cardMatches(card, filter));

  if (prefersReducedMotion || !leaving.length) {
    rearrangeCards(filter);
    return;
  }

  leaving.forEach((card) =>
    card.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "scale(0.96)" },
      ],
      { duration: EXIT_MS, easing: "ease-in", fill: "forwards" },
    ),
  );
  setTimeout(() => {
    if (run === filterRun) rearrangeCards(filter);
  }, EXIT_MS);
}

function trackPointer(card, event) {
  const bounds = card.getBoundingClientRect();
  card.style.setProperty("--pointer-x", `${event.clientX - bounds.left}px`);
  card.style.setProperty("--pointer-y", `${event.clientY - bounds.top}px`);
}

export function initProjects() {
  filterButtons.forEach((button) => button.addEventListener("click", () => applyFilter(button)));
  cards.forEach((card) => card.addEventListener("pointermove", (event) => trackPointer(card, event)));
}
