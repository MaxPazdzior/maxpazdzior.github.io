import { profile } from "../data/profile.js";
import { select } from "../utils/dom.js";
import { workerUrl, workerFetch } from "../utils/worker.js";
import { HOLIDAY_START, HOLIDAY_HIDE_AFTER } from "./holiday-countdown.js";
import { createWeatherScene } from "./weather-scene.js";

// Uhrzeit bei Max (Deutschland), egal wo die Besucher gerade sind.
const TIME_ZONE = "Europe/Berlin";
// Wetter von Open-Meteo für Gelsenkirchen, abgefragt über den eigenen Worker (siehe worker/).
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

// Umschulung: Mo–Fr von 08:00 bis 16:00 Uhr, in der Zeit bin ich nicht erreichbar.
// Ausnahmen: Wochenende, gesetzliche Feiertage in NRW und der Urlaub aus holiday-countdown.js.
const BUSY_START_HOUR = 8;
const BUSY_END_HOUR = 16;

// Gesetzliche Feiertage in Nordrhein-Westfalen
const FIXED_HOLIDAYS = {
  "1-1": "Neujahr",
  "5-1": "Tag der Arbeit",
  "10-3": "Tag der Deutschen Einheit",
  "11-1": "Allerheiligen",
  "12-25": "Weihnachten",
  "12-26": "Weihnachten",
};
// Bewegliche Feiertage, in Tagen nach Ostersonntag
const EASTER_HOLIDAYS = [
  [-2, "Karfreitag"],
  [1, "Ostermontag"],
  [39, "Christi Himmelfahrt"],
  [50, "Pfingstmontag"],
  [60, "Fronleichnam"],
];

const timeFormat = new Intl.DateTimeFormat("de-DE", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
  hourCycle: "h23",
  weekday: "short",
});

const pad = (value) => String(value).padStart(2, "0");

/** Ostersonntag nach der Gaußschen Osterformel (anonymer gregorianischer Algorithmus), als UTC-Zeitstempel. */
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}

function holidayName(year, month, day) {
  const fixed = FIXED_HOLIDAYS[`${month}-${day}`];
  if (fixed) return fixed;
  const daysAfterEaster = Math.round((Date.UTC(year, month - 1, day) - easterSunday(year)) / 86_400_000);
  return EASTER_HOLIDAYS.find(([offset]) => offset === daysAfterEaster)?.[1] ?? null;
}

function localParts(date) {
  const parts = Object.fromEntries(partsFormat.formatToParts(date).map((part) => [part.type, part.value]));
  const isWeekend = parts.weekday === "Sat" || parts.weekday === "Sun";
  const holiday = holidayName(Number(parts.year), Number(parts.month), Number(parts.day));
  const onVacation = date >= HOLIDAY_START && date < HOLIDAY_HIDE_AFTER;
  // Warum heute keine Umschulung ist – oder null an einem normalen Werktag.
  const dayOff = isWeekend ? "Wochenende" : holiday ? `Feiertag (${holiday})` : onVacation ? "Urlaub" : null;
  return {
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    isWeekend,
    dayOff,
  };
}

function guessActivity({ hour, dayOff, isWeekend }) {
  if (hour < 6) return { icon: "fa-solid fa-moon", text: "schläft hoffentlich" };
  if (dayOff) {
    if (hour < 11) return { icon: "fa-solid fa-mug-hot", text: `${isWeekend ? "Wochenende" : "frei"}, erstmal Kaffee` };
    if (hour < 18) return { icon: "fa-solid fa-cubes", text: "Lego, Backen oder ein neues Projekt" };
    if (hour < 23) return { icon: "fa-solid fa-gamepad", text: "wahrscheinlich am Zocken" };
    return { icon: "fa-solid fa-crosshairs", text: "nur noch eine Runde Siege …" };
  }
  if (hour < 8) return { icon: "fa-solid fa-mug-hot", text: "Kaffee und ab zum IBB" };
  if (hour < 16) return { icon: "fa-solid fa-graduation-cap", text: "in der Umschulung" };
  if (hour < 18) return { icon: "fa-solid fa-code", text: "Feierabend, jetzt wird gecodet" };
  if (hour < 23) return { icon: "fa-solid fa-gamepad", text: "am Zocken oder am Coden" };
  return { icon: "fa-solid fa-crosshairs", text: "nur noch eine Runde Siege …" };
}

// Werktags 08:00–16:00 Uhr: nicht erreichbar, mit Countdown bis 16:00 Uhr.
// Am Wochenende, an Feiertagen und im Urlaub: den ganzen Tag erreichbar.
function describeAvailability(parts) {
  const { hour, minute, second, isWeekend, dayOff } = parts;
  const activity = guessActivity(parts);

  if (dayOff || hour < BUSY_START_HOUR || hour >= BUSY_END_HOUR) {
    let hint = "";
    if (dayOff && !isWeekend) hint = ` · ${dayOff}`;
    else if (!dayOff && hour < BUSY_START_HOUR) hint = " · ab 08:00 Uhr in der Umschulung";
    return { busy: false, activity, text: `Erreichbar · ${activity.text}${hint}` };
  }

  const total = (BUSY_END_HOUR - BUSY_START_HOUR) * 3600;
  const secondsLeft = BUSY_END_HOUR * 3600 - (hour * 3600 + minute * 60 + second);
  return {
    busy: true,
    activity,
    text: "Nicht erreichbar · Umschulung 08:00–16:00 Uhr",
    countdown: `${pad(Math.floor(secondsLeft / 3600))}:${pad(Math.floor((secondsLeft % 3600) / 60))}:${pad(secondsLeft % 60)}`,
    progress: 1 - secondsLeft / total,
  };
}

function describeWeather(code, isDay) {
  const match = WEATHER_CODES.find(([codes]) => codes.includes(code));
  if (!match) return null;
  const [, text, dayIcon, nightIcon] = match;
  return { text, icon: `fa-solid ${!isDay && nightIcon ? nightIcon : dayIcon}` };
}

async function updateWeather(element, scene) {
  if (document.hidden) return;
  try {
    const data = await (await workerFetch("/api/weather")).json();
    const { current } = data;
    scene.update(data);
    const weather = describeWeather(current.weather_code, current.is_day === 1);
    if (!weather) return;
    select("i", element).className = weather.icon;
    select("span", element).textContent = `${Math.round(current.temperature_2m)} °C`;
    element.title = `${profile.city}: ${weather.text}`;
    element.hidden = false;
  } catch {
    // Kein Wetter, dann eben nur die Uhrzeit.
  }
}

export function initLocalTime() {
  const row = select("#hero-live");
  if (!row) return;

  const chip = document.createElement("div");
  chip.className = "hero-card local-time";
  chip.innerHTML = `
    <i class="hero-card-icon"></i>
    <span class="hero-card-body">
      <span class="hero-card-head">
        <span class="hero-card-title"><b class="local-clock"></b> bei Max in ${profile.city}</span>
        <span class="local-weather" hidden><i></i><span></span></span>
      </span>
      <span class="hero-card-meter local-busy" hidden>
        <span class="hero-card-bar"><i></i></span>
        <span class="hero-card-meter-value"></span>
      </span>
      <small class="local-status"><i class="status-dot"></i><span></span></small>
    </span>`;
  row.appendChild(chip);

  const scene = createWeatherScene();
  chip.prepend(scene.element);

  const icon = select(".hero-card-icon", chip);
  const clock = select(".local-clock", chip);
  const status = select(".local-status", chip);
  const statusText = select(".local-status span", chip);
  const meter = select(".local-busy", chip);
  const meterFill = select(".hero-card-bar i", meter);
  const meterValue = select(".hero-card-meter-value", meter);

  const tick = () => {
    const now = new Date();
    const state = describeAvailability(localParts(now));

    clock.textContent = timeFormat.format(now);
    icon.className = `hero-card-icon ${state.activity.icon}`;
    statusText.textContent = state.text;
    chip.classList.toggle("is-busy", state.busy);
    status.classList.toggle("is-busy", state.busy);

    meter.hidden = !state.busy;
    if (state.busy) {
      meterFill.style.width = `${(state.progress * 100).toFixed(2)}%`;
      meterValue.textContent = `noch ${state.countdown}`;
    }
    setTimeout(tick, 1000 - now.getMilliseconds() + 20);
  };
  tick();

  const weather = select(".local-weather", chip);
  if (!workerUrl) return;
  updateWeather(weather, scene);
  setInterval(() => updateWeather(weather, scene), WEATHER_REFRESH_MS);
}
