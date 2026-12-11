import { accounts } from "../data/profile.js";
import { select } from "../utils/dom.js";

// Live-Status über Lanyard (https://github.com/Phineas/lanyard). Funktioniert nur, wenn der
// Discord-Account auf dem Lanyard-Server ist. Zum Testen mit einer anderen ID: ?lanyard=<id>
const REST_URL = "https://api.lanyard.rest/v1/users/";
const SOCKET_URL = "wss://api.lanyard.rest/socket";
const RECONNECT_MS = 5000;
const POLL_MS = 30_000;
const TICK_MS = 1000;
const SPOTIFY_ART_PREFIX = "https://i.scdn.co/";
const ACTIVITY_PLAYING = 0;
const ACTIVITY_CUSTOM = 4;

const STATUS_LABELS = {
  online: "Online",
  idle: "Abwesend",
  dnd: "Bitte nicht stören",
  offline: "Offline",
};
const IDLE_ACTIVITY = {
  online: { icon: "fa-regular fa-circle-check", text: "Gerade am PC, aber nichts los" },
  idle: { icon: "fa-solid fa-mug-hot", text: "Kurz weg vom PC" },
  dnd: { icon: "fa-solid fa-headphones", text: "Gerade beschäftigt" },
  offline: { icon: "fa-regular fa-moon", text: "Nicht online, schreib mir trotzdem" },
};

const ORIGINAL_TITLE = document.title;
const FAVICON_SIZE = 64;
const FAVICON_DOT_COLORS = { online: "#23a55a", idle: "#f0b232", dnd: "#f23f43" };

let presence = null;
let hero = null;
let contactPill = null;
let faviconLogo = null;
let faviconStatus = null;

/* ---------- Daten ---------- */

function formatElapsed(startMs) {
  const minutes = Math.floor((Date.now() - startMs) / 60_000);
  if (minutes < 1) return "gerade gestartet";
  if (minutes < 60) return `seit ${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  return `seit ${hours} Std.${minutes % 60 ? ` ${minutes % 60} Min.` : ""}`;
}

function formatTrackTime(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function currentActivity(data) {
  if (data.listening_to_spotify && data.spotify) {
    const { song, artist, album_art_url: art, track_id: trackId, timestamps } = data.spotify;
    return {
      kind: "spotify",
      icon: "fa-brands fa-spotify",
      text: `${song}`,
      detail: `von ${artist.replace(/;/g, ",")}`,
      art: art?.startsWith(SPOTIFY_ART_PREFIX) ? art : null,
      link: trackId ? `https://open.spotify.com/track/${encodeURIComponent(trackId)}` : null,
      start: timestamps?.start,
      end: timestamps?.end,
    };
  }
  const game = data.activities?.find((activity) => activity.type === ACTIVITY_PLAYING);
  if (game) {
    return {
      kind: "game",
      icon: "fa-solid fa-gamepad",
      text: `Spielt ${game.name}`,
      detail: [game.details, game.state].filter(Boolean).join(" · "),
      start: game.timestamps?.start,
    };
  }
  const custom = data.activities?.find((activity) => activity.type === ACTIVITY_CUSTOM && activity.state);
  if (custom) return { kind: "custom", icon: "fa-regular fa-comment", text: custom.state, detail: "" };
  return null;
}

function normalize(data) {
  const user = data.discord_user || {};
  const hasAvatar = /^\d+$/.test(user.id || "") && /^(a_)?[0-9a-f]+$/.test(user.avatar || "");
  return {
    status: STATUS_LABELS[data.discord_status] ? data.discord_status : "offline",
    avatar: hasAvatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=96` : null,
    activity: currentActivity(data),
  };
}

/** Kurzer Text für das Terminal, z. B. "online · Spielt Rainbow Six Siege". */
export function describePresence() {
  if (!presence) return "";
  const label = STATUS_LABELS[presence.status].toLowerCase();
  const { activity } = presence;
  if (!activity) return label;
  return `${label} · ${activity.kind === "spotify" ? `hört ${activity.text} ${activity.detail}` : activity.text}`;
}

/* ---------- Anzeige ---------- */

function buildHero() {
  const root = document.createElement("div");
  root.className = "live-status is-loading";
  root.innerHTML = `
    <div class="live-avatar">
      <img alt="" width="52" height="52" hidden><i class="fa-brands fa-discord"></i><span class="live-dot"></span>
    </div>
    <div class="live-body">
      <div class="live-head">
        <span class="live-badge"><i></i>Live</span>
        <span class="live-state">Verbinde mit Discord …</span>
      </div>
      <a class="live-activity" target="_blank" rel="noopener">
        <img class="live-art" alt="" width="34" height="34" hidden><i class="live-icon fa-brands fa-discord"></i>
        <span class="live-text"><b>Status wird geladen</b><small></small></span>
      </a>
      <div class="live-progress" hidden><i></i><span></span></div>
    </div>`;
  select("#hero-live").prepend(root);

  return {
    root,
    avatar: select(".live-avatar img", root),
    state: select(".live-state", root),
    activity: select(".live-activity", root),
    art: select(".live-art", root),
    icon: select(".live-icon", root),
    title: select(".live-text b", root),
    meta: select(".live-text small", root),
    progress: select(".live-progress", root),
    progressFill: select(".live-progress i", root),
    progressTime: select(".live-progress span", root),
  };
}

function buildContactPill() {
  const card = select(".contact-card--discord");
  if (!card) return null;
  const pill = document.createElement("span");
  pill.className = "presence-pill";
  pill.innerHTML = '<i class="presence-dot"></i><span class="presence-label"></span>';
  select("strong", card).after(pill);
  return { card, pill, label: select(".presence-label", pill) };
}

function setImage(image, url) {
  image.hidden = !url;
  if (url && image.getAttribute("src") !== url) image.src = url;
}

function renderHero() {
  const { status, avatar, activity } = presence;
  const shown = activity || { ...IDLE_ACTIVITY[status], kind: "idle", detail: "" };

  hero.root.classList.remove("is-loading");
  hero.root.dataset.presence = status;
  hero.root.dataset.kind = shown.kind;
  setImage(hero.avatar, avatar);
  hero.state.textContent = `${STATUS_LABELS[status]} auf Discord`;

  setImage(hero.art, shown.art);
  hero.icon.className = `live-icon ${shown.icon}`;
  hero.title.textContent = shown.kind === "spotify" ? `Hört ${shown.text}` : shown.text;
  const elapsed = shown.kind === "game" && shown.start ? formatElapsed(shown.start) : "";
  hero.meta.textContent = [shown.detail, elapsed].filter(Boolean).join(" · ");
  if (shown.link) hero.activity.href = shown.link;
  else hero.activity.removeAttribute("href");

  const hasProgress = shown.kind === "spotify" && shown.start && shown.end > shown.start;
  hero.progress.hidden = !hasProgress;
  if (hasProgress) {
    const played = Math.min(Date.now() - shown.start, shown.end - shown.start);
    hero.progressFill.style.setProperty("--progress", `${((played / (shown.end - shown.start)) * 100).toFixed(2)}%`);
    hero.progressTime.textContent = `${formatTrackTime(played)} / ${formatTrackTime(shown.end - shown.start)}`;
  }
}

/* ---------- Tab-Titel und Favicon ---------- */

function tabTitle() {
  const { status, activity } = presence;
  if (activity?.kind === "spotify") return `🎵 Max hört ${activity.text}`;
  if (activity?.kind === "game") return `🎮 Max ${activity.text.replace(/^Spielt/, "spielt")}`;
  const texts = { online: "Max ist online", idle: "Max ist kurz weg", dnd: "Max ist beschäftigt", offline: "Max ist offline" };
  return `${texts[status]} · DropzZ`;
}

function updateTitle() {
  document.title = document.hidden && presence ? tabTitle() : ORIGINAL_TITLE;
}

function drawFavicon() {
  const link = select('link[rel="icon"]');
  const color = FAVICON_DOT_COLORS[faviconStatus];
  if (!link || !faviconLogo?.complete || !faviconLogo.naturalWidth) return;
  link.dataset.originalHref ||= link.href;
  if (!color) {
    link.href = link.dataset.originalHref;
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = FAVICON_SIZE;
  const ctx = canvas.getContext("2d");
  const scale = Math.min(FAVICON_SIZE / faviconLogo.naturalWidth, FAVICON_SIZE / faviconLogo.naturalHeight);
  const width = faviconLogo.naturalWidth * scale;
  const height = faviconLogo.naturalHeight * scale;
  ctx.drawImage(faviconLogo, (FAVICON_SIZE - width) / 2, (FAVICON_SIZE - height) / 2, width, height);

  ctx.beginPath();
  ctx.arc(50, 50, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#0d0f12";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(50, 50, 10, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  link.href = canvas.toDataURL("image/png");
}

function updateFavicon() {
  if (presence.status === faviconStatus) return;
  faviconStatus = presence.status;
  if (!faviconLogo) {
    const link = select('link[rel="icon"]');
    if (!link) return;
    faviconLogo = new Image();
    faviconLogo.addEventListener("load", drawFavicon);
    faviconLogo.src = link.href;
    return;
  }
  drawFavicon();
}

function render() {
  if (!presence) return;
  renderHero();
  updateTitle();
  updateFavicon();
  if (contactPill) {
    contactPill.card.dataset.presence = presence.status;
    contactPill.label.textContent = STATUS_LABELS[presence.status];
    contactPill.pill.classList.add("is-ready");
  }
}

function update(data) {
  if (!data || !data.discord_status) return;
  presence = normalize(data);
  render();
}

function removeAll() {
  hero.root.remove();
  contactPill?.pill.remove();
}

/* ---------- Verbindung ---------- */

async function fetchPresence(userId) {
  try {
    const response = await fetch(REST_URL + encodeURIComponent(userId));
    const json = await response.json();
    if (!json.success) return "unmonitored";
    update(json.data);
    return "ok";
  } catch {
    return "error";
  }
}

function connectSocket(userId) {
  const socket = new WebSocket(SOCKET_URL);
  let heartbeat = 0;

  socket.addEventListener("message", (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    if (message.op === 1) {
      socket.send(JSON.stringify({ op: 2, d: { subscribe_to_id: userId } }));
      heartbeat = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ op: 3 }));
      }, message.d.heartbeat_interval);
    } else if (message.op === 0 && (message.t === "INIT_STATE" || message.t === "PRESENCE_UPDATE")) {
      update(message.d);
    }
  });

  socket.addEventListener("close", () => {
    clearInterval(heartbeat);
    setTimeout(() => connectSocket(userId), RECONNECT_MS);
  });
}

export async function initDiscordPresence() {
  const userId = new URLSearchParams(location.search).get("lanyard") || accounts.discordId;
  if (!userId || !select("#hero-live")) return;

  hero = buildHero();
  contactPill = buildContactPill();

  const result = await fetchPresence(userId);
  if (result === "unmonitored") {
    removeAll();
    return;
  }

  if ("WebSocket" in window) connectSocket(userId);
  else setInterval(() => !document.hidden && fetchPresence(userId), POLL_MS);

  document.addEventListener("visibilitychange", updateTitle);

  // Spielzeit und Spotify-Fortschritt laufen auch ohne neue Daten weiter.
  setInterval(() => !document.hidden && render(), TICK_MS);
}
