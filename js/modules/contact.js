import { accounts } from "../data/profile.js";
import { select } from "../utils/dom.js";
import { copyToClipboard } from "../utils/feedback.js";

export function initContact() {
  select("#copy-discord").addEventListener("click", () => copyToClipboard(accounts.discord, "Discord-Name kopiert"));
}
