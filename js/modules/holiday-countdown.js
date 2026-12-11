import { select } from "../utils/dom.js";

// Countdown bis zum Weihnachtsurlaub (Uhrzeiten in deutscher Zeit, Winterzeit = +01:00).
const HOLIDAY_START = new Date("2026-12-18T00:00:00+01:00");
// Danach verschwindet der Chip wieder.
const HOLIDAY_HIDE_AFTER = new Date("2027-01-04T00:00:00+01:00");

const pad = (value) => String(value).padStart(2, "0");

function formatRemaining(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const time = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  if (days === 0) return time;
  return `${days} ${days === 1 ? "Tag" : "Tage"} ${time}`;
}

export function initHolidayCountdown() {
  const row = select("#hero-live");
  if (!row || Date.now() >= HOLIDAY_HIDE_AFTER) return;

  const chip = document.createElement("div");
  chip.className = "hero-progress hero-holiday";
  chip.innerHTML = `
    <i class="hero-progress-icon fa-solid fa-tree"></i>
    <span class="hero-progress-body">
      <span class="hero-progress-head"><span>Weihnachtsurlaub</span><b class="mono"></b></span>
      <small>beginnt am 18.12., dann ist erstmal Pause</small>
    </span>`;
  row.appendChild(chip);

  const value = select(".hero-progress-head b", chip);
  const label = select("small", chip);

  const tick = () => {
    const remaining = HOLIDAY_START - Date.now();
    if (remaining <= 0) {
      value.textContent = "";
      label.textContent = "Endlich Urlaub, frohe Weihnachten!";
      chip.classList.add("is-started");
      return;
    }
    value.textContent = formatRemaining(remaining);
    setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  };
  tick();
}
