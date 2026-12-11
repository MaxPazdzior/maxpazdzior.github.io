// Animierter Wetter-Hintergrund für die Ortszeit-Kachel, wie in Wetter-Apps:
// Sonne oder Mond (mit der echten Mondphase), Sterne, Wolken, Regen, Schnee, Nebel und Gewitter.
// Alles läuft mit CSS und SVG im Browser, ohne Bilder und ohne weitere Dienste.
//
// Vorschau zum Ausprobieren: ?wetter=CODE oder ?wetter=CODE,nacht (tag, nacht, morgen, abend),
// z. B. ?wetter=61,nacht für Regen in der Nacht. CODE ist ein WMO-Wettercode von Open-Meteo.

const MINUTE = 60;
const DAWN = { before: 40 * MINUTE, after: 30 * MINUTE };
const DUSK = { before: 30 * MINUTE, after: 40 * MINUTE };

// Mondphase: Länge eines Mondmonats und ein bekannter Neumond als Bezugspunkt
const SYNODIC_MONTH_DAYS = 29.530588853;
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

// Anzahl der Regentropfen und Schneeflocken je Stärke (0 = nichts, 3 = stark)
const RAIN_DROPS = [0, 26, 50, 90];
const SNOW_FLAKES = [0, 22, 38, 60];

const PREVIEW_PHASES = { tag: "day", nacht: "night", morgen: "dawn", abend: "dusk" };

const random = (min, max) => min + Math.random() * (max - min);
const percent = (value) => `${value.toFixed(1)}%`;
const seconds = (value) => `${value.toFixed(2)}s`;

/** Alter des Mondes im Mondmonat: 0 = Neumond, 0,5 = Vollmond. */
export function moonAge(date = new Date()) {
  const days = (date - KNOWN_NEW_MOON) / 86_400_000;
  return (((days / SYNODIC_MONTH_DAYS) % 1) + 1) % 1;
}

/** SVG-Pfad der beleuchteten Mondfläche (von der Nordhalbkugel aus gesehen), Kreis um 50/50 mit Radius 50. */
function moonPath(age) {
  const r = 50;
  const rx = (Math.abs(Math.cos(2 * Math.PI * age)) * r).toFixed(2);
  const top = "50 0";
  const bottom = "50 100";
  // Zunehmend leuchtet die rechte Seite, abnehmend die linke.
  if (age < 0.5) return `M${top}A${r} ${r} 0 0 1 ${bottom}A${rx} ${r} 0 0 ${age < 0.25 ? 0 : 1} ${top}Z`;
  return `M${top}A${r} ${r} 0 0 0 ${bottom}A${rx} ${r} 0 0 ${age < 0.75 ? 0 : 1} ${top}Z`;
}

/** Tag, Nacht, Morgen- oder Abenddämmerung, nach Sonnenauf- und -untergang (Unix-Sekunden). */
function dayPhase({ isDay, sunrise, sunset }, now) {
  if (!sunrise || !sunset) return isDay ? "day" : "night";
  if (now >= sunrise - DAWN.before && now < sunrise + DAWN.after) return "dawn";
  if (now >= sunset - DUSK.before && now < sunset + DUSK.after) return "dusk";
  return now >= sunrise && now < sunset ? "day" : "night";
}

/** Übersetzt einen WMO-Wettercode in das, was im Bild zu sehen ist. */
function describeSky(code) {
  const sky = { clouds: 0, rain: 0, snow: 0, fog: false, storm: false, overcast: false };
  const overcast = (clouds) => Object.assign(sky, { clouds, overcast: true });

  if (code === 1) sky.clouds = 1;
  else if (code === 2) sky.clouds = 3;
  else if (code === 3) overcast(5);
  else if (code === 45 || code === 48) Object.assign(sky, { fog: true, overcast: true });
  else if (code >= 51 && code <= 57) Object.assign(overcast(4), { rain: 1 });
  else if (code === 61 || code === 63 || code === 66) Object.assign(overcast(4), { rain: 2 });
  else if (code === 65 || code === 67) Object.assign(overcast(5), { rain: 3 });
  else if (code === 71 || code === 77) Object.assign(overcast(4), { snow: 1 });
  else if (code === 73) Object.assign(overcast(4), { snow: 2 });
  else if (code === 75) Object.assign(overcast(5), { snow: 3 });
  // Schauer: Zwischen den Wolken kommen Sonne oder Mond durch.
  else if (code === 80 || code === 81) Object.assign(sky, { clouds: 3, rain: 2 });
  else if (code === 82) Object.assign(sky, { clouds: 4, rain: 3 });
  else if (code === 85) Object.assign(sky, { clouds: 3, snow: 2 });
  else if (code === 86) Object.assign(sky, { clouds: 4, snow: 3 });
  else if (code >= 95) Object.assign(overcast(5), { rain: 3, storm: true });
  return sky;
}

function particles(count, render) {
  return Array.from({ length: count }, (_, index) => render(index, count)).join("");
}

function sunHtml() {
  return `<i class="ws-sun"></i>`;
}

function moonHtml(age) {
  return `
    <svg class="ws-moon" viewBox="0 0 100 100">
      <circle class="ws-moon-dark" cx="50" cy="50" r="50"/>
      <path class="ws-moon-lit" d="${moonPath(age)}"/>
    </svg>`;
}

function starsHtml() {
  return particles(
    28,
    () => `<i class="ws-star" style="--x:${percent(random(30, 99))};--y:${percent(random(4, 92))};--s:${random(1, 2.4).toFixed(1)}px;--d:${seconds(random(2, 5))};--delay:${seconds(-random(0, 5))}"></i>`,
  );
}

function cloudsHtml(count) {
  // Gleichmäßig über die rechte Hälfte verteilt, mit etwas Zufall
  return particles(count, (index) => {
    const x = 34 + (index / Math.max(count - 1, 1)) * 52 + random(-8, 8);
    return `<i class="ws-cloud" style="--x:${percent(x - 15)};--y:${percent(random(-22, 46))};--w:${random(90, 160).toFixed(0)}px;--o:${random(0.55, 1).toFixed(2)};--dx:${random(-40, 40).toFixed(0)}px;--d:${seconds(random(16, 30))};--delay:${seconds(-random(0, 30))}"></i>`;
  });
}

function rainHtml(strength) {
  const length = [0, 9, 14, 18][strength];
  const duration = [0, 1.1, 0.8, 0.55][strength];
  const drops = particles(
    RAIN_DROPS[strength],
    () => `<i class="ws-drop" style="--x:${percent(random(0, 100))};--y:${random(0, 100).toFixed(1)};--h:${(length * random(0.7, 1.2)).toFixed(1)}px;--o:${random(0.35, 0.8).toFixed(2)};--d:${seconds(duration * random(0.85, 1.25))};--delay:${seconds(-random(0, 2))}"></i>`,
  );
  return `<span class="ws-layer ws-rain">${drops}</span>`;
}

function snowHtml(strength) {
  const flakes = particles(
    SNOW_FLAKES[strength],
    () => `<i class="ws-flake" style="--x:${percent(random(0, 100))};--y:${random(0, 100).toFixed(1)};--s:${random(2, 4.5).toFixed(1)}px;--o:${random(0.45, 0.95).toFixed(2)};--sway:${random(4, 10).toFixed(1)}px;--d:${seconds(random(5, 9))};--delay:${seconds(-random(0, 9))}"></i>`,
  );
  return `<span class="ws-layer ws-snow">${flakes}</span>`;
}

function fogHtml() {
  return particles(3, (index) => `<i class="ws-fog" style="--y:${percent(index * 30 - 5)};--dx:${index % 2 ? -50 : 50}px;--d:${seconds(random(14, 22))}"></i>`);
}

function sceneHtml(phase, sky, age) {
  const night = phase === "night";
  const showBody = !sky.overcast && !sky.fog;
  return [
    night && sky.clouds < 4 && !sky.overcast ? starsHtml() : "",
    showBody ? (night ? moonHtml(age) : sunHtml()) : "",
    sky.fog ? fogHtml() : "",
    cloudsHtml(sky.clouds),
    sky.rain ? rainHtml(sky.rain) : "",
    sky.snow ? snowHtml(sky.snow) : "",
    sky.storm ? `<i class="ws-flash"></i>` : "",
  ].join("");
}

function readPreview() {
  const value = new URLSearchParams(location.search).get("wetter");
  if (!value) return null;
  const [code, phase] = value.split(",");
  if (!/^\d{1,2}$/.test(code)) return null;
  return { code: Number(code), phase: PREVIEW_PHASES[phase] ?? null };
}

/**
 * Erstellt den Hintergrund. update() bekommt die Antwort von /api/weather,
 * danach prüft die Szene jede Minute selbst, ob Dämmerung oder Nacht beginnt.
 */
export function createWeatherScene() {
  const element = document.createElement("span");
  element.className = "weather-scene";
  element.setAttribute("aria-hidden", "true");
  element.hidden = true;

  const preview = readPreview();
  let weather = null;
  let shownKey = "";

  function render() {
    const now = Date.now() / 1000;
    const code = preview?.code ?? weather?.code;
    if (code === undefined) return;
    const phase = preview?.phase ?? (weather ? dayPhase(weather, now) : "day");
    const age = moonAge();
    // Nur neu aufbauen, wenn sich etwas ändert, sonst springen die Animationen.
    const key = [phase, code, Math.round(age * 30)].join("|");
    if (key === shownKey) return;
    shownKey = key;

    const sky = describeSky(code);
    element.className = `weather-scene is-${phase}${sky.overcast || sky.fog ? " is-overcast" : ""}${sky.storm ? " is-storm" : ""}`;
    element.innerHTML = sceneHtml(phase, sky, age);
    element.hidden = false;
  }

  // Außerhalb des Bildschirms pausieren, das spart Akku.
  new IntersectionObserver(([entry]) => element.classList.toggle("is-paused", !entry.isIntersecting)).observe(element);
  setInterval(render, 60_000);
  if (preview) queueMicrotask(render);

  return {
    element,
    update(data) {
      const current = data?.current;
      if (!current) return;
      weather = {
        code: current.weather_code,
        isDay: current.is_day === 1,
        sunrise: data.daily?.sunrise?.[0],
        sunset: data.daily?.sunset?.[0],
      };
      render();
    },
  };
}
