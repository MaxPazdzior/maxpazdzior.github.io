import { wakatime } from "../data/profile.js";
import { select } from "../utils/dom.js";

// Coding-Zeit der letzten 7 Tage über WakaTime-Share-Links (Einstellungen in js/data/profile.js).
const REFRESH_MS = 30 * 60 * 1000;
const TOP_LANGUAGES = 3;
const SHARE_PREFIX = "https://wakatime.com/share/";
const weekdayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "short" });
const dayFormat = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "numeric" });

function formatDuration(totalSeconds) {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 1) return "0 Min.";
  const hours = Math.floor(minutes / 60);
  if (!hours) return `${minutes} Min.`;
  return minutes % 60 ? `${hours} Std. ${minutes % 60} Min.` : `${hours} Std.`;
}

function parseDay(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

async function loadJson(url) {
  if (!url?.startsWith(SHARE_PREFIX)) return null;
  try {
    const response = await fetch(url);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function renderActivity(card, days) {
  const total = days.reduce((sum, day) => sum + day.seconds, 0);
  const max = Math.max(...days.map((day) => day.seconds), 1);
  const today = days.at(-1);

  select(".coding-total", card).textContent = formatDuration(total);
  select(".coding-today", card).textContent = `heute ${formatDuration(today.seconds)}`;

  const chart = select(".coding-chart", card);
  chart.replaceChildren(
    ...days.map((day, index) => {
      const bar = document.createElement("i");
      bar.style.setProperty("--height", `${Math.max(6, (day.seconds / max) * 100).toFixed(1)}%`);
      bar.dataset.day = weekdayFormat.format(day.date).slice(0, 2);
      bar.title = `${dayFormat.format(day.date)}: ${formatDuration(day.seconds)}`;
      if (index === days.length - 1) bar.className = "is-today";
      return bar;
    }),
  );
}

function renderLanguages(card, languages) {
  const list = select(".coding-languages", card);
  list.replaceChildren(
    ...languages.map((language) => {
      const item = document.createElement("span");
      const dot = document.createElement("i");
      if (/^#[0-9a-f]{3,8}$/i.test(language.color || "")) dot.style.background = language.color;
      item.append(dot, `${language.name} ${Math.round(language.percent)} %`);
      return item;
    }),
  );
  list.hidden = !languages.length;
}

async function refresh(card) {
  if (document.hidden) return;
  const [activity, languages] = await Promise.all([loadJson(wakatime.activity), loadJson(wakatime.languages)]);

  const days = (activity?.data || [])
    .filter((entry) => entry.range?.date)
    .map((entry) => ({ date: parseDay(entry.range.date), seconds: entry.grand_total?.total_seconds || 0 }));
  if (days.length) {
    renderActivity(card, days);
    card.hidden = false;
  }

  const topLanguages = (languages?.data || [])
    .filter((language) => language.name && language.percent >= 1)
    .slice(0, TOP_LANGUAGES);
  renderLanguages(card, topLanguages);
}

export function initCodingTime() {
  const row = select("#hero-live");
  if (!row || !wakatime.activity) return;

  const card = document.createElement("a");
  card.className = "coding-time";
  card.href = `https://wakatime.com/@${wakatime.user || ""}`;
  card.target = "_blank";
  card.rel = "noopener";
  card.hidden = true;
  card.innerHTML = `
    <i class="coding-time-icon fa-solid fa-laptop-code"></i>
    <span class="coding-body">
      <span class="coding-head"><span><b class="coding-total"></b> gecodet in 7 Tagen</span><small class="coding-today"></small></span>
      <span class="coding-chart" aria-hidden="true"></span>
      <span class="coding-languages" hidden></span>
    </span>`;
  if (!wakatime.user) card.removeAttribute("href");
  row.appendChild(card);

  refresh(card);
  setInterval(() => refresh(card), REFRESH_MS);
}
