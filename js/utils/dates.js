const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function parseDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

export const today = startOfToday();

export function daysBetween(from, to) {
  return Math.round((to - from) / DAY_IN_MS);
}

export function fullYearsSince(date) {
  const anniversaryThisYear = new Date(today.getFullYear(), date.getMonth(), date.getDate());
  const years = today.getFullYear() - date.getFullYear();
  return today < anniversaryThisYear ? years - 1 : years;
}

export function formatDate(date) {
  return date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDaysUntil(date) {
  const days = daysBetween(today, date);
  if (days === 0) return "heute";
  if (days === 1) return "morgen";
  return `in ${days} Tagen`;
}

export function formatDecimal(value, digits = 2) {
  return value.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
