import { select } from "../utils/dom.js";

// Countdown bis zum Weihnachtsurlaub (deutsche Zeit, Winterzeit = +01:00).
// Wird auch von der Ortszeit-Karte genutzt: im Urlaub gibt es dort keinen Umschulungs-Countdown.
export const HOLIDAY_START = new Date("2026-12-18T00:00:00+01:00");
// Erster Umschulungstag nach dem Urlaub. Danach verschwindet die Karte wieder.
export const HOLIDAY_HIDE_AFTER = new Date("2027-01-04T00:00:00+01:00");

const UNITS = [
  { label: "Tage", seconds: 86400 },
  { label: "Std", seconds: 3600 },
  { label: "Min", seconds: 60 },
  { label: "Sek", seconds: 1 },
];

export function initHolidayCountdown() {
  const row = select("#hero-live");
  if (!row || Date.now() >= HOLIDAY_HIDE_AFTER) return;

  const chip = document.createElement("div");
  chip.className = "hero-card hero-holiday";
  chip.innerHTML = `
    <i class="hero-card-icon fa-solid fa-tree"></i>
    <span class="hero-card-body">
      <span class="hero-card-head">
        <span class="hero-card-title">Weihnachtsurlaub</span>
        <span class="hero-card-tag">ab Fr, 18.12.</span>
      </span>
      <span class="holiday-units">
        ${UNITS.map((unit) => `<span><b>–</b><small>${unit.label}</small></span>`).join("")}
      </span>
    </span>`;
  row.appendChild(chip);

  const values = [...chip.querySelectorAll(".holiday-units b")];
  const units = select(".holiday-units", chip);

  const tick = () => {
    let remaining = Math.floor((HOLIDAY_START - Date.now()) / 1000);
    if (remaining <= 0) {
      units.outerHTML = `<small class="holiday-done">Endlich Urlaub, frohe Weihnachten!</small>`;
      chip.classList.add("is-started");
      return;
    }
    UNITS.forEach((unit, index) => {
      const amount = Math.floor(remaining / unit.seconds);
      remaining -= amount * unit.seconds;
      values[index].textContent = index === 0 ? String(amount) : String(amount).padStart(2, "0");
    });
    setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  };
  tick();
}
