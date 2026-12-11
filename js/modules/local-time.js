import { profile } from "../data/profile.js";
import { select } from "../utils/dom.js";

// Uhrzeit bei Max (Deutschland), egal wo die Besucher gerade sind.
const TIME_ZONE = "Europe/Berlin";

const timeFormat = new Intl.DateTimeFormat("de-DE", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
const partsFormat = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", hourCycle: "h23", weekday: "short" });

function localParts(date) {
  const parts = Object.fromEntries(partsFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return { hour: Number(parts.hour), isWeekend: parts.weekday === "Sat" || parts.weekday === "Sun" };
}

function guessActivity({ hour, isWeekend }) {
  if (hour < 6) return { icon: "fa-solid fa-moon", text: "schläft hoffentlich" };
  if (isWeekend) {
    if (hour < 11) return { icon: "fa-solid fa-mug-hot", text: "Wochenende, erstmal Kaffee" };
    if (hour < 18) return { icon: "fa-solid fa-cubes", text: "Lego, Backen oder ein neues Projekt" };
    if (hour < 23) return { icon: "fa-solid fa-gamepad", text: "wahrscheinlich am Zocken" };
    return { icon: "fa-solid fa-crosshairs", text: "nur noch eine Runde Siege …" };
  }
  if (hour < 8) return { icon: "fa-solid fa-mug-hot", text: "Kaffee und ab zum IBB" };
  if (hour < 16) return { icon: "fa-solid fa-graduation-cap", text: "sitzt gerade in der Umschulung" };
  if (hour < 18) return { icon: "fa-solid fa-code", text: "Feierabend, jetzt wird gecodet" };
  if (hour < 23) return { icon: "fa-solid fa-gamepad", text: "am Zocken oder am Coden" };
  return { icon: "fa-solid fa-crosshairs", text: "nur noch eine Runde Siege …" };
}

export function initLocalTime() {
  const row = select("#hero-live");
  if (!row) return;

  const chip = document.createElement("div");
  chip.className = "local-time";
  chip.innerHTML = `
    <i class="local-time-icon"></i>
    <span><b class="mono"></b> bei Max in ${profile.city}<small></small></span>`;
  row.appendChild(chip);

  const icon = select(".local-time-icon", chip);
  const time = select("b", chip);
  const guess = select("small", chip);

  const tick = () => {
    const now = new Date();
    const activity = guessActivity(localParts(now));
    time.textContent = timeFormat.format(now);
    icon.className = `local-time-icon ${activity.icon}`;
    guess.textContent = activity.text;
    setTimeout(tick, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
  };
  tick();
}
