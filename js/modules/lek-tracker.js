import { leks } from "../data/leks.js";
import { select, escapeHtml } from "../utils/dom.js";
import { today, parseDate, formatDate, formatDaysUntil, formatDecimal } from "../utils/dates.js";

const GRADE_NAMES = ["", "sehr gut", "gut", "befriedigend", "ausreichend", "mangelhaft", "ungenügend"];

const entries = leks
  .map((lek) => ({
    subject: lek.fach,
    date: parseDate(lek.datum),
    grade: lek.note ?? null,
    percent: lek.prozent ?? null,
    isGraded: lek.note != null,
  }))
  .sort((a, b) => a.date - b.date);

const gradedEntries = entries.filter((entry) => entry.isGraded);
const upcomingEntries = entries.filter((entry) => !entry.isGraded && entry.date >= today);
const nextEntry = upcomingEntries[0];

export const nextLek = nextEntry ? { subject: nextEntry.subject, date: nextEntry.date } : null;

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

const averageGrade = average(gradedEntries.map((entry) => entry.grade));
const averagePercent = average(
  gradedEntries.filter((entry) => entry.percent != null).map((entry) => entry.percent),
);

function isUpcoming(entry) {
  return entry.date >= today;
}

export function formatLekReport(highlight) {
  if (!entries.length) return "Noch keine LEKs eingetragen.";

  const columnWidth = Math.max(...entries.map((entry) => entry.subject.length)) + 2;
  const rows = entries.map((entry) => {
    const subject = escapeHtml(entry.subject.padEnd(columnWidth));
    const shortDate = formatDate(entry.date).slice(0, 6);
    let result;
    if (entry.isGraded) {
      const percent = entry.percent != null ? `  ${formatDecimal(entry.percent)} %` : "";
      result = highlight(`Note ${entry.grade}`) + percent;
    } else {
      result = isUpcoming(entry) ? formatDaysUntil(entry.date) : "Note ausstehend";
    }
    return `${subject}${shortDate}  ${result}`;
  });

  if (averageGrade != null) {
    const percent = averagePercent != null ? ` · Ø ${formatDecimal(averagePercent)} %` : "";
    rows.push(`Schnitt: ${highlight(formatDecimal(averageGrade))}${percent}`);
  }
  return rows.join("\n");
}

function renderSummary(container) {
  const cards = [
    { value: averageGrade != null ? formatDecimal(averageGrade) : "–", label: "Notenschnitt", gradient: true },
    { value: averagePercent != null ? `${formatDecimal(averagePercent, 1)} %` : "–", label: "im Schnitt erreicht" },
    { value: `${gradedEntries.length} / ${entries.length}`, label: "LEKs mit Note" },
    {
      value: nextEntry ? escapeHtml(nextEntry.subject) : "–",
      label: nextEntry
        ? `nächste LEK, ${formatDaysUntil(nextEntry.date)} (${formatDate(nextEntry.date)})`
        : "keine LEK geplant",
    },
  ];

  container.innerHTML = cards
    .map(
      (card) =>
        `<div class="metric"><b${card.gradient ? ' class="gradient-text"' : ""}>${card.value}</b><span>${card.label}</span></div>`,
    )
    .join("");
}

function rowState(entry) {
  if (entry.isGraded) return "is-graded";
  if (!isUpcoming(entry)) return "is-pending";
  return entry === nextEntry ? "is-upcoming is-next" : "is-upcoming";
}

function rowInfo(entry) {
  if (entry.isGraded) return GRADE_NAMES[entry.grade] || "bewertet";
  if (isUpcoming(entry)) return `steht an · ${formatDaysUntil(entry.date)}`;
  return "geschrieben · Note ausstehend";
}

function renderRow(entry) {
  const score =
    entry.percent != null
      ? `<span class="lek-bar"><i style="--bar-width:${Math.min(100, entry.percent)}%"></i></span><span class="mono">${formatDecimal(entry.percent)} %</span>`
      : "";
  const gradeLabel = entry.isGraded ? `Note ${entry.grade}` : "noch keine Note";

  return `<li class="lek-row ${rowState(entry)}" data-grade="${entry.isGraded ? entry.grade : ""}">
    <span class="lek-date mono">${formatDate(entry.date)}</span>
    <span class="lek-subject"><b>${escapeHtml(entry.subject)}</b><small>${rowInfo(entry)}</small></span>
    <span class="lek-score">${score}</span>
    <span class="lek-grade" aria-label="${gradeLabel}">${entry.isGraded ? entry.grade : "?"}</span>
  </li>`;
}

export function initLekTracker() {
  const summary = select("#lek-summary");
  const list = select("#lek-list");

  if (!entries.length) {
    summary.remove();
    list.innerHTML = '<li class="lek-row is-pending"><span class="lek-subject"><small>Noch keine LEKs eingetragen.</small></span></li>';
    return;
  }

  renderSummary(summary);
  list.innerHTML = entries.map(renderRow).join("");
}
