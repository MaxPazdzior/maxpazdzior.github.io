import { profile } from "../data/profile.js";
import { select } from "../utils/dom.js";
import { parseDate, fullYearsSince } from "../utils/dates.js";

export function initAbout() {
  const yearsTogether = fullYearsSince(parseDate(profile.relationshipStart));
  select("#years-together").textContent = String(yearsTogether);
}
