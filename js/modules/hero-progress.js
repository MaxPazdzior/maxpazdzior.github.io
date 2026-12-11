import { select, onFirstVisible } from "../utils/dom.js";
import { formatDaysUntil } from "../utils/dates.js";
import { trainingProgress } from "./umschulung.js";
import { nextLek } from "./lek-tracker.js";

// Kleiner Fortschrittsbalken der Umschulung ganz oben, mit der nächsten LEK darunter.
export function initHeroProgress() {
  const row = select("#hero-live");
  if (!row) return;

  const { currentDay, totalDays, percent } = trainingProgress;
  const chip = document.createElement("a");
  chip.className = "hero-card hero-progress";
  chip.href = nextLek ? "#lek" : "#umschulung";
  chip.innerHTML = `
    <i class="hero-card-icon fa-solid fa-graduation-cap"></i>
    <span class="hero-card-body">
      <span class="hero-card-head">
        <span class="hero-card-title">Umschulung · Tag <b class="hero-progress-day"></b> von ${totalDays}</span>
        <b class="hero-card-value">${percent} %</b>
      </span>
      <span class="hero-card-bar"><i></i></span>
      <small></small>
    </span>`;
  row.appendChild(chip);

  select(".hero-progress-day", chip).textContent = currentDay > 0 ? String(currentDay) : "–";

  const lekLine = select("small", chip);
  if (nextLek) {
    const when = formatDaysUntil(nextLek.date);
    lekLine.textContent = `Nächste LEK: ${nextLek.subject} · ${when}`;
    chip.classList.toggle("is-urgent", when === "heute" || when === "morgen");
  } else {
    lekLine.textContent = "Gerade keine LEK geplant";
  }

  const fill = select(".hero-card-bar i", chip);
  onFirstVisible(chip, () => requestAnimationFrame(() => (fill.style.width = `${percent}%`)));
}
