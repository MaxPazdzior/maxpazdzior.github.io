import { prefersReducedMotion, select } from "../utils/dom.js";
import { adventSundays, createAdventWreath } from "./advent-wreath.js";
import { createSnowGlobe } from "./snow-globe.js";

// Weihnachtszeit: 1. Dezember bis 6. Januar (Heilige Drei Könige). Danach bleiben nur Schnee, Dorf und Lichterkette.
// Zum Testen gilt wie beim Winter-Theme: ?winter=an
export function isChristmasSeason(date = new Date()) {
  if (["an", "1"].includes(new URLSearchParams(location.search).get("winter"))) return true;
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}

const dayFormat = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long" });

function daysBetween(from, to) {
  const utc = (date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

function describeChristmas(today) {
  if (today.getMonth() === 0) return { title: "Frohes neues Jahr", lead: "Die Deko bleibt noch ein paar Tage stehen." };
  const days = daysBetween(today, new Date(today.getFullYear(), 11, 24));
  if (days > 1) return { title: "Bald ist Weihnachten", lead: `Noch ${days} Tage bis Heiligabend.` };
  if (days === 1) return { title: "Bald ist Weihnachten", lead: "Morgen ist Heiligabend." };
  if (days >= -2) return { title: "Frohe Weihnachten", lead: "Schöne Feiertage dir und deiner Familie." };
  return { title: "Guten Rutsch", lead: "Komm gut ins neue Jahr." };
}

function describeAdvent(today) {
  // Im Januar zählt noch der Kranz vom Vorjahr.
  const sundays = adventSundays(today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear());
  const lit = sundays.filter((sunday) => daysBetween(sunday, today) >= 0).length;
  if (lit === 4) return { lit, text: "Alle vier Kerzen brennen." };
  return { lit, text: `Die ${lit + 1}. Kerze geht am ${dayFormat.format(sundays[lit])} an.` };
}

export function initChristmasCorner() {
  const footer = select(".site-footer");
  if (!footer) return;
  const today = new Date();
  const { title, lead } = describeChristmas(today);
  const advent = describeAdvent(today);

  const section = document.createElement("section");
  section.className = "section christmas-corner";
  section.innerHTML = `
    <div class="container">
      <h2>${title}</h2>
      <p class="lead section-lead">${lead}</p>
      <div class="christmas-items">
        <figure class="christmas-wreath"><figcaption>${advent.text}</figcaption></figure>
        <figure class="christmas-globe"><figcaption>${prefersReducedMotion ? "Ein kleiner Winter im Glas." : "Klick die Schneekugel an, um sie zu schütteln."}</figcaption></figure>
      </div>
    </div>`;
  select(".christmas-wreath", section).prepend(createAdventWreath(advent.lit));
  select(".christmas-globe", section).prepend(createSnowGlobe());
  footer.before(section);
}
