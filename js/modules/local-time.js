import { profile } from "../data/profile.js";
import { select } from "../utils/dom.js";

// Uhrzeit bei Max (Deutschland), egal wo die Besucher gerade sind.
const TIME_ZONE = "Europe/Berlin";
const WEATHER_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=51.5177&longitude=7.0857&current=temperature_2m,weather_code,is_day&timezone=Europe%2FBerlin";
const WEATHER_REFRESH_MS = 15 * 60 * 1000;

// WMO-Wettercodes von Open-Meteo: [Text, Icon am Tag, Icon in der Nacht]
const WEATHER_CODES = [
  [[0], "klar", "fa-sun", "fa-moon"],
  [[1], "überwiegend klar", "fa-sun", "fa-moon"],
  [[2], "teils bewölkt", "fa-cloud-sun", "fa-cloud-moon"],
  [[3], "bedeckt", "fa-cloud"],
  [[45, 48], "Nebel", "fa-smog"],
  [[51, 53, 55, 56, 57], "Nieselregen", "fa-cloud-rain"],
  [[61, 63, 66], "Regen", "fa-cloud-rain"],
  [[65, 67], "starker Regen", "fa-cloud-showers-heavy"],
  [[71, 73, 75, 77], "Schnee", "fa-snowflake"],
  [[80, 81, 82], "Regenschauer", "fa-cloud-showers-heavy"],
  [[85, 86], "Schneeschauer", "fa-snowflake"],
  [[95, 96, 99], "Gewitter", "fa-cloud-bolt"],
];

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

function describeWeather(code, isDay) {
  const match = WEATHER_CODES.find(([codes]) => codes.includes(code));
  if (!match) return null;
  const [, text, dayIcon, nightIcon] = match;
  return { text, icon: `fa-solid ${!isDay && nightIcon ? nightIcon : dayIcon}` };
}

async function updateWeather(element) {
  if (document.hidden) return;
  try {
    const { current } = await (await fetch(WEATHER_URL)).json();
    const weather = describeWeather(current.weather_code, current.is_day === 1);
    if (!weather) return;
    select("i", element).className = weather.icon;
    select("span", element).textContent = `${Math.round(current.temperature_2m)} °C, ${weather.text}`;
    element.hidden = false;
  } catch {
    // Kein Wetter, dann eben nur die Uhrzeit.
  }
}

export function initLocalTime() {
  const row = select("#hero-live");
  if (!row) return;

  const chip = document.createElement("div");
  chip.className = "local-time";
  chip.innerHTML = `
    <i class="local-time-icon"></i>
    <span>
      <span class="local-time-main"><b class="mono"></b> bei Max in ${profile.city}<span class="local-weather" hidden><i></i><span></span></span></span>
      <small></small>
    </span>`;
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

  const weather = select(".local-weather", chip);
  updateWeather(weather);
  setInterval(() => updateWeather(weather), WEATHER_REFRESH_MS);
}
