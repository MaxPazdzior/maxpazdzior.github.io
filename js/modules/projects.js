import { select, selectAll, restartAnimation } from "../utils/dom.js";

const cards = selectAll(".project-card", select("#project-grid"));
const filterButtons = selectAll(".filter-button");

function applyFilter(activeButton) {
  filterButtons.forEach((button) => button.classList.toggle("is-active", button === activeButton));
  const filter = activeButton.dataset.filter;

  cards.forEach((card) => {
    const matches = filter === "alle" || card.dataset.tags.split(" ").includes(filter);
    card.hidden = !matches;
    if (matches) {
      card.classList.add("is-visible");
      restartAnimation(card, "is-popping");
    }
  });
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
