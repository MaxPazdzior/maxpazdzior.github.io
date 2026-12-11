import { accounts } from "../data/profile.js";
import { select } from "../utils/dom.js";

// Live-Status über Lanyard (https://github.com/Phineas/lanyard). Funktioniert nur, wenn der
// Discord-Account auf dem Lanyard-Server ist. Zum Testen mit einer anderen ID: ?lanyard=<id>
const LANYARD_URL = "https://api.lanyard.rest/v1/users/";
const REFRESH_MS = 30_000;
const ELAPSED_REFRESH_MS = 60_000;
const SPOTIFY_ART_PREFIX = "https://i.scdn.co/";
const STATUS_LABELS = {
  online: "Online",
  idle: "Abwesend",
  dnd: "Bitte nicht stören",
  offline: "Offline",
};
const ACTIVITY_PLAYING = 0;
const ACTIVITY_CUSTOM = 4;

let presence = null;
let elements = null;

function formatElapsed(startMs) {
  const minutes = Math.floor((Date.now() - startMs) / 60_000);
  if (minutes < 1) return "gerade eben";
  if (minutes < 60) return `seit ${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  return `seit ${hours} Std.${minutes % 60 ? ` ${minutes % 60} Min.` : ""}`;
}

function currentActivity(data) {
  if (data.listening_to_spotify && data.spotify) {
    const { song, artist, album_art_url: art, track_id: trackId, timestamps } = data.spotify;
    return {
      kind: "spotify",
      icon: "fa-brands fa-spotify",
      text: `Hört ${song} von ${artist.replace(/;/g, ",")}`,
      art: art?.startsWith(SPOTIFY_ART_PREFIX) ? art : null,
      link: trackId ? `https://open.spotify.com/track/${encodeURIComponent(trackId)}` : null,
      start: null,
      end: timestamps?.end,
    };
  }
  const game = data.activities?.find((activity) => activity.type === ACTIVITY_PLAYING);
  if (game) {
    return { kind: "game", icon: "fa-solid fa-gamepad", text: `Spielt ${game.name}`, start: game.timestamps?.start };
  }
  const custom = data.activities?.find((activity) => activity.type === ACTIVITY_CUSTOM && activity.state);
  if (custom) {
    return { kind: "custom", icon: "fa-regular fa-comment", text: custom.state, start: null };
  }
  return null;
}

/** Kurzer Text für das Terminal, z. B. "online · Spielt Rainbow Six Siege". */
export function describePresence() {
  if (!presence) return "";
  const label = STATUS_LABELS[presence.status] || STATUS_LABELS.offline;
  return presence.activity ? `${label.toLowerCase()} · ${presence.activity.text}` : label.toLowerCase();
}

function buildElements(card) {
  const name = select("strong", card);
  const pill = document.createElement("span");
  pill.className = "presence-pill";
  pill.innerHTML = '<i class="presence-dot"></i><span class="presence-label"></span>';
  name.after(pill);

  const activity = document.createElement("a");
  activity.className = "presence-activity";
  activity.target = "_blank";
  activity.rel = "noopener";
  activity.hidden = true;
  activity.innerHTML =
    '<img class="presence-art" alt="" width="40" height="40"><i class="presence-icon"></i>' +
    '<span class="presence-text"><b></b><small></small></span>';
  select(".contact-text", card).after(activity);

  return {
    card,
    pill,
    label: select(".presence-label", pill),
    activity,
    art: select(".presence-art", activity),
    icon: select(".presence-icon", activity),
    title: select("b", activity),
    meta: select("small", activity),
  };
}

function render() {
  if (!presence) return;
  const { status, activity } = presence;
  elements.card.dataset.presence = status;
  elements.label.textContent = STATUS_LABELS[status] || STATUS_LABELS.offline;
  elements.pill.classList.add("is-ready");

  elements.activity.hidden = !activity;
  if (!activity) return;

  elements.activity.dataset.kind = activity.kind;
  elements.icon.className = `presence-icon ${activity.icon}`;
  elements.art.hidden = !activity.art;
  if (activity.art && elements.art.src !== activity.art) elements.art.src = activity.art;
  elements.title.textContent = activity.text;
  elements.meta.textContent = activity.start ? formatElapsed(activity.start) : activity.kind === "spotify" ? "auf Spotify" : "";
  if (activity.link) elements.activity.href = activity.link;
  else elements.activity.removeAttribute("href");
}

async function refresh(userId) {
  if (document.hidden) return;
  try {
    const response = await fetch(LANYARD_URL + encodeURIComponent(userId));
    const json = await response.json();
    if (!json.success) {
      elements.pill.remove();
      elements.activity.remove();
      return false;
    }
    presence = { status: json.data.discord_status, activity: currentActivity(json.data) };
    render();
  } catch {
    // Offline oder Lanyard nicht erreichbar: alten Stand stehen lassen.
  }
  return true;
}

export async function initDiscordPresence() {
  const userId = new URLSearchParams(location.search).get("lanyard") || accounts.discordId;
  const card = select(".contact-card--discord");
  if (!userId || !card) return;

  elements = buildElements(card);
  const isMonitored = await refresh(userId);
  if (isMonitored === false) return;

  setInterval(() => refresh(userId), REFRESH_MS);
  setInterval(render, ELAPSED_REFRESH_MS);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh(userId);
  });
}
