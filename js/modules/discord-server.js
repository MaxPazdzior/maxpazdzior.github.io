import { accounts } from "../data/profile.js";
import { select } from "../utils/dom.js";
import { workerUrl, workerFetch } from "../utils/worker.js";

// Mitglieder und Online-Zahl des Discord-Servers, der eigene Worker fragt die Einladungs-API von Discord ab.
const REFRESH_MS = 5 * 60 * 1000;

let server = null;
const numberFormat = new Intl.NumberFormat("de-DE");

/** Kurzer Text für das Terminal, z. B. "Der Himmel · 23 von 127 online". */
export function describeServer() {
  if (!server) return "";
  return `${server.name} · ${numberFormat.format(server.online)} von ${numberFormat.format(server.members)} online`;
}

async function refresh(code, element) {
  if (document.hidden) return;
  try {
    const response = await workerFetch("/api/discord-server");
    if (!response.ok) return;
    const data = await response.json();
    if (typeof data.approximate_member_count !== "number") return;

    server = {
      name: data.guild?.name || "Mein Server",
      members: data.approximate_member_count,
      online: data.approximate_presence_count ?? 0,
    };
    select(".server-name", element).textContent = server.name;
    select(".server-online", element).textContent = `${numberFormat.format(server.online)} online`;
    select(".server-members", element).textContent = `${numberFormat.format(server.members)} Mitglieder`;
    element.hidden = false;
  } catch {
    // Ohne Zahlen bleibt die Karte einfach wie sie ist.
  }
}

export function initDiscordServer() {
  const code = accounts.discordInvite.split("/").pop();
  const text = select(".contact-card--discord .contact-text");
  if (!code || !text || !workerUrl) return;

  const element = document.createElement("p");
  element.className = "server-stats";
  element.hidden = true;
  element.innerHTML =
    '<i class="fa-solid fa-server"></i><span class="server-name"></span>' +
    '<span class="server-online"></span><span class="server-members"></span>';
  text.after(element);

  refresh(code, element);
  setInterval(() => refresh(code, element), REFRESH_MS);
}
