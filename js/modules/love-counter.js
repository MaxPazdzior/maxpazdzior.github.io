import { select, prefersReducedMotion } from "../utils/dom.js";

// Seit wann Max und Jessica zusammen sind (Ortszeit, Mitternacht).
const TOGETHER_SINCE = new Date(2020, 8, 29);
const PARTNER = "Jessica";
const FLOATING_HEARTS = 9;
const BURST_HEARTS = 8;

const UNITS = ["Jahre", "Monate", "Tage", "Std", "Min", "Sek"];
const numberFormat = new Intl.NumberFormat("de-DE");

// Zum Ausprobieren ein anderes Datum vortäuschen, z. B. ?heute=2027-09-29 (Jahrestag)
// oder ?heute=2027-01-29 (Monatstag). Die Uhrzeit bleibt die echte.
const DATE_OFFSET_MS = (() => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(location.search).get("heute") || "");
  if (!match) return 0;
  const real = new Date();
  const fake = new Date(real);
  fake.setFullYear(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return fake - real;
})();

function currentDate() {
  return new Date(Date.now() + DATE_OFFSET_MS);
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

/** Datum `months` Monate nach dem Start, am 29. oder am Monatsletzten, falls es den 29. nicht gibt. */
function addMonths(date, months) {
  const year = date.getFullYear() + Math.floor((date.getMonth() + months) / 12);
  const month = (((date.getMonth() + months) % 12) + 12) % 12;
  return new Date(year, month, Math.min(date.getDate(), daysInMonth(year, month)));
}

function calendarDaysBetween(from, to) {
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

/** Jahre, Monate, Tage, Stunden, Minuten, Sekunden seit dem Start – kalendergenau. */
function elapsedSince(start, now) {
  let months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth();
  if (addMonths(start, months) > now) months--;
  const anchor = addMonths(start, months);
  return [
    Math.floor(months / 12),
    months % 12,
    calendarDaysBetween(anchor, now),
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
  ];
}

/** Welcher besondere Tag heute ist: Jahrestag, Monatstag oder keiner. */
function specialDay(now) {
  const [years, months, days] = elapsedSince(TOGETHER_SINCE, now);
  const totalMonths = years * 12 + months;
  if (days !== 0 || totalMonths === 0) return null;
  return months === 0 ? { kind: "anniversary", count: years } : { kind: "monthiversary", count: totalMonths };
}

/** Am Jahrestag regnet es Herzen statt Schnee (siehe main.js). */
export function isAnniversaryToday() {
  return specialDay(currentDate())?.kind === "anniversary";
}

function nextAnniversary(now) {
  let year = now.getFullYear();
  if (new Date(year, TOGETHER_SINCE.getMonth(), TOGETHER_SINCE.getDate()) <= now) year++;
  const date = new Date(year, TOGETHER_SINCE.getMonth(), TOGETHER_SINCE.getDate());
  return { number: year - TOGETHER_SINCE.getFullYear(), days: calendarDaysBetween(now, date) };
}

function burstHearts(card, x, y) {
  for (let n = 0; n < BURST_HEARTS; n++) {
    const heart = document.createElement("i");
    heart.className = "fa-solid fa-heart love-burst";
    heart.style.left = `${x}px`;
    heart.style.top = `${y}px`;
    heart.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 140)}px`);
    heart.style.setProperty("--dy", `${Math.round(-40 - Math.random() * 70)}px`);
    heart.style.setProperty("--spin", `${Math.round((Math.random() - 0.5) * 60)}deg`);
    heart.style.fontSize = `${10 + Math.random() * 10}px`;
    heart.addEventListener("animationend", () => heart.remove());
    card.append(heart);
  }
}

export function initLoveCounter() {
  const row = select("#hero-live");
  if (!row) return;

  const floating = Array.from({ length: FLOATING_HEARTS }, (_, n) => {
    const left = ((n + 0.5) / FLOATING_HEARTS) * 100 + (Math.random() - 0.5) * 8;
    const size = 9 + Math.random() * 10;
    const duration = 6 + Math.random() * 6;
    const delay = -Math.random() * duration;
    return `<i class="fa-solid fa-heart" style="left:${left.toFixed(1)}%;font-size:${size.toFixed(1)}px;--duration:${duration.toFixed(1)}s;--delay:${delay.toFixed(1)}s"></i>`;
  }).join("");

  const card = document.createElement("div");
  card.className = "hero-card hero-love";
  card.title = "Klick mich";
  card.innerHTML = `
    <span class="love-hearts" aria-hidden="true">${floating}</span>
    <i class="hero-card-icon love-icon fa-solid fa-heart"></i>
    <span class="hero-card-body">
      <span class="hero-card-head">
        <span class="hero-card-title">In einer Beziehung mit <b>${PARTNER}</b> <i class="fa-solid fa-heart love-inline" aria-hidden="true"></i></span>
        <span class="hero-card-tag">seit 29.09.2020</span>
      </span>
      <span class="holiday-units love-units">
        ${UNITS.map((unit) => `<span><b>–</b><small>${unit}</small></span>`).join("")}
      </span>
      <small class="love-line love-total"></small>
      <small class="love-line love-next"><i class="fa-solid fa-heart-circle-check" aria-hidden="true"></i><span></span></small>
    </span>`;
  row.appendChild(card);

  const values = [...card.querySelectorAll(".love-units b")];
  const total = select(".love-total", card);
  const next = select(".love-next span", card);
  const nextIcon = select(".love-next i", card);
  let celebrated = "";

  // Einmal pro besonderem Tag ein paar Herzen aus dem Herz-Icon, sobald die Karte sichtbar ist.
  const celebrate = () => {
    if (prefersReducedMotion) return;
    setTimeout(() => {
      const icon = select(".love-icon", card).getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      burstHearts(card, icon.left - bounds.left + icon.width / 2, icon.top - bounds.top + icon.height / 2);
    }, 900);
  };

  const tick = () => {
    const now = currentDate();
    elapsedSince(TOGETHER_SINCE, now).forEach((amount, index) => {
      values[index].textContent = index < 3 ? String(amount) : String(amount).padStart(2, "0");
    });
    const days = numberFormat.format(calendarDaysBetween(TOGETHER_SINCE, now));
    const special = specialDay(now);
    const upcoming = nextAnniversary(now);

    if (special?.kind === "anniversary") {
      total.textContent = `Heute ist unser ${special.count}. Jahrestag! Alles Liebe, ${PARTNER}`;
      next.textContent = `Schon ${days} gemeinsame Tage`;
    } else if (special?.kind === "monthiversary") {
      total.textContent = `Alles Liebe zum ${special.count}. Monatstag, ${PARTNER}!`;
      next.textContent = `Noch ${numberFormat.format(upcoming.days)} Tage bis zum ${upcoming.number}. Jahrestag`;
    } else {
      total.textContent = `Schon ${days} gemeinsame Tage und es werden jeden Tag mehr`;
      next.textContent =
        upcoming.days === 1
          ? `Morgen ist unser ${upcoming.number}. Jahrestag!`
          : `Noch ${numberFormat.format(upcoming.days)} Tage bis zum ${upcoming.number}. Jahrestag`;
    }
    nextIcon.className = `fa-solid ${special?.kind === "anniversary" ? "fa-champagne-glasses" : "fa-heart-circle-check"}`;
    card.classList.toggle("is-special", Boolean(special));
    card.classList.toggle("is-anniversary", special?.kind === "anniversary");

    const key = special ? `${special.kind}-${special.count}` : "";
    if (key && key !== celebrated) celebrate();
    celebrated = key;

    setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  };
  tick();

  if (!prefersReducedMotion) {
    card.addEventListener("click", (event) => {
      const bounds = card.getBoundingClientRect();
      burstHearts(card, event.clientX - bounds.left, event.clientY - bounds.top);
    });
  }
}
