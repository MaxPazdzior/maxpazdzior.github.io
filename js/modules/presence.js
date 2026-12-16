import { select } from "../utils/dom.js";
import { workerUrl, workerFetch, proxiedImage } from "../utils/worker.js";
import { createPresenceDialog } from "./presence-dialog.js";

// Live-Status über Lanyard (https://github.com/Phineas/lanyard). Der eigene Worker fragt Lanyard ab,
// damit die IP-Adressen der Besucher dort nicht ankommen. Bilder laufen ebenfalls über den Worker.
const POLL_MS = 10_000;
const TICK_MS = 1000;
// So lange bleibt die Kachel nach der letzten Aktivität noch groß, damit sie zwischen zwei Liedern nicht springt.
const SHRINK_DELAY_MS = 30_000;
const SPOTIFY_ART_PREFIX = "https://i.scdn.co/";
const ACTIVITY_PLAYING = 0;
const ACTIVITY_STREAMING = 1;
const ACTIVITY_LISTENING = 2;
const ACTIVITY_WATCHING = 3;
const ACTIVITY_CUSTOM = 4;
const ACTIVITY_COMPETING = 5;
// Programme, die als "codet" statt "spielt" angezeigt werden.
const CODING_APPS = /visual studio|^code$|cursor|intellij|pycharm|webstorm|rider|clion|android studio|zed|vim|sublime|godot/i;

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
let dialog = null;
let contactPill = null;
let faviconLogo = null;
let faviconStatus = null;
let lastActiveAt = -Infinity;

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

/** Bild einer Rich Presence (z. B. das Dateisymbol von VS Code), nur von Discord-Servern. */
function activityArt(activity) {
  const image = activity.assets?.large_image || "";
  if (image.startsWith("mp:external/")) return `https://media.discordapp.net/${image.slice(3)}`;
  if (/^\d+$/.test(image) && /^\d+$/.test(activity.application_id || "")) {
    return `https://cdn.discordapp.com/app-assets/${activity.application_id}/${image}.png?size=160`;
  }
  return null;
}

/** Doppelte und leere Zeilen weglassen, für die Großansicht. */
function uniqueLines(...lines) {
  return lines.filter((line, index) => line && lines.indexOf(line) === index);
}

function spotifyActivity(spotify) {
  const { song, artist, album, album_art_url: art, track_id: trackId, timestamps } = spotify;
  const artists = artist.replace(/;/g, ",");
  return {
    kind: "spotify",
    icon: "fa-brands fa-spotify",
    label: "Hört auf Spotify",
    name: song,
    title: `Hört ${song}`,
    detail: `von ${artists}`,
    lines: uniqueLines(`von ${artists}`, album && album !== song ? `Album: ${album}` : null),
    linkLabel: "Auf Spotify anhören",
    art: art?.startsWith(SPOTIFY_ART_PREFIX) ? proxiedImage(art) : null,
    link: trackId ? `https://open.spotify.com/track/${encodeURIComponent(trackId)}` : null,
    start: timestamps?.start,
    end: timestamps?.end,
  };
}

function richActivity(activity) {
  const { type, name } = activity;
  const base = {
    name,
    detail: [activity.details, activity.state].filter(Boolean).join(" · "),
    lines: uniqueLines(activity.details, activity.state, activity.assets?.large_text, activity.assets?.small_text).filter((line) => line !== name),
    art: proxiedImage(activityArt(activity)),
    start: activity.timestamps?.start,
  };
  if (type === ACTIVITY_PLAYING && CODING_APPS.test(name)) {
    return { ...base, kind: "coding", icon: "fa-solid fa-code", label: "Codet gerade", title: `Codet in ${name}` };
  }
  if (type === ACTIVITY_PLAYING) return { ...base, kind: "game", icon: "fa-solid fa-gamepad", label: "Spielt gerade", title: `Spielt ${name}` };
  if (type === ACTIVITY_STREAMING) {
    const link = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com)\//.test(activity.url || "") ? activity.url : null;
    const lines = uniqueLines(activity.state, name);
    return { ...base, kind: "stream", icon: "fa-solid fa-tower-broadcast", label: "Streamt live", title: `Streamt ${activity.details || name}`, detail: activity.state || "", lines, link, linkLabel: "Stream ansehen" };
  }
  if (type === ACTIVITY_LISTENING) {
    const lines = uniqueLines(activity.state, activity.assets?.large_text, name);
    return { ...base, kind: "listening", icon: "fa-solid fa-headphones", label: "Hört gerade", title: `Hört ${activity.details || name}`, detail: activity.state || "", lines };
  }
  if (type === ACTIVITY_WATCHING) return { ...base, kind: "watching", icon: "fa-solid fa-tv", label: "Schaut gerade", title: `Schaut ${name}` };
  if (type === ACTIVITY_COMPETING) return { ...base, kind: "game", icon: "fa-solid fa-trophy", label: "Tritt an", title: `Tritt an in ${name}` };
  return null;
}

/** Alle Aktivitäten gleichzeitig, z. B. Spotify und VS Code. Spotify steht vorne. */
function currentActivities(data) {
  const list = [];
  if (data.listening_to_spotify && data.spotify) list.push(spotifyActivity(data.spotify));
  for (const activity of data.activities || []) {
    // Spotify kommt schon über data.spotify, der eigene Status wird unten extra behandelt.
    if (activity.type === ACTIVITY_CUSTOM || activity.id === "spotify:1") continue;
    const entry = richActivity(activity);
    if (entry) list.push(entry);
  }
  if (list.length) return list;

  const custom = data.activities?.find((activity) => activity.type === ACTIVITY_CUSTOM && activity.state);
  if (custom) return [{ kind: "custom", icon: "fa-regular fa-comment", name: custom.state, title: custom.state, detail: "" }];
  return [];
}

/** Eigener Discord-Status, z. B. "🎮 Heute Abend Siege", nur mit normalen Emojis. */
function customStatus(data) {
  const custom = data.activities?.find((activity) => activity.type === ACTIVITY_CUSTOM);
  if (!custom) return null;
  const emoji = custom.emoji && !custom.emoji.id ? custom.emoji.name : "";
  return [emoji, custom.state].filter(Boolean).join(" ") || null;
}

function normalize(data) {
  const user = data.discord_user || {};
  const hasAvatar = /^\d+$/.test(user.id || "") && /^(a_)?[0-9a-f]+$/.test(user.avatar || "");
  const activities = currentActivities(data);
  return {
    status: STATUS_LABELS[data.discord_status] ? data.discord_status : "offline",
    avatar: hasAvatar ? proxiedImage(`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=96`) : null,
    activity: activities[0] || null,
    activities,
    name: user.global_name || user.display_name || user.username || null,
    customStatus: customStatus(data),
    devices: ["desktop", "mobile", "web"].filter((device) => data[`active_on_discord_${device}`]),
  };
}

/** Kurzer Text für das Terminal, z. B. "online · hört Lied von Gzuz · codet in Visual Studio Code". */
export function describePresence() {
  if (!presence) return "";
  const label = STATUS_LABELS[presence.status].toLowerCase();
  const parts = presence.activities.map((activity) => {
    const title = activity.kind === "custom" ? activity.title : activity.title.charAt(0).toLowerCase() + activity.title.slice(1);
    return activity.kind === "spotify" ? `${title} ${activity.detail}` : title;
  });
  return [label, ...parts].join(" · ");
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
        <i class="live-expand fa-solid fa-up-right-and-down-left-from-center" title="Alle Details anzeigen"></i>
      </div>
      <div class="live-activity">
        <img class="live-art" alt="" width="34" height="34" hidden><i class="live-icon fa-brands fa-discord"></i>
        <span class="live-text"><b>Status wird geladen</b><small></small></span>
      </div>
      <div class="live-progress" hidden><i></i><span></span></div>
      <div class="live-more" hidden></div>
    </div>`;
  select("#hero-live").prepend(root);

  // Die ganze Kachel öffnet die Großansicht mit allen Infos.
  root.tabIndex = 0;
  root.setAttribute("role", "button");
  root.setAttribute("aria-haspopup", "dialog");
  root.setAttribute("aria-label", "Discord-Status, alle Details anzeigen");
  root.addEventListener("click", () => dialog.open(presence));
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    dialog.open(presence);
  });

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
    more: select(".live-more", root),
    moreRows: [],
  };
}

function createMoreRow() {
  const row = document.createElement("div");
  row.className = "live-more-item";
  row.innerHTML = `<img class="live-more-art" alt="" width="22" height="22" hidden><i class="live-more-icon"></i>
    <span class="live-more-text"><b></b><small></small></span>`;
  return {
    row,
    art: select(".live-more-art", row),
    icon: select(".live-more-icon", row),
    title: select("b", row),
    meta: select("small", row),
  };
}

/** Weitere Aktivitäten unter der ersten, eine Zeile pro Aktivität. */
function renderMore(activities) {
  const rows = hero.moreRows;
  while (rows.length < activities.length) {
    const row = createMoreRow();
    hero.more.append(row.row);
    rows.push(row);
  }
  while (rows.length > activities.length) rows.pop().row.remove();

  activities.forEach((activity, index) => {
    const row = rows[index];
    row.row.dataset.kind = activity.kind;
    setImage(row.art, activity.art);
    row.icon.className = `live-more-icon ${activity.icon}`;
    row.title.textContent = activity.title;
    row.meta.textContent = [activity.detail, activity.start ? formatElapsed(activity.start) : ""].filter(Boolean).join(" · ");
  });
  hero.more.hidden = activities.length === 0;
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
  const { status, avatar, activity, activities } = presence;
  const shown = activity || { ...IDLE_ACTIVITY[status], title: IDLE_ACTIVITY[status].text, kind: "idle", detail: "" };

  hero.root.classList.remove("is-loading");
  hero.root.dataset.presence = status;
  hero.root.dataset.kind = shown.kind;
  // Groß nur, wenn gerade etwas läuft, sonst so klein wie die anderen Karten (Anordnung in css/hero.css).
  if (activities.some(({ kind }) => kind !== "custom")) lastActiveAt = Date.now();
  else if (status === "offline") lastActiveAt = -Infinity;
  hero.root.classList.toggle("is-active", Date.now() - lastActiveAt < SHRINK_DELAY_MS);
  setImage(hero.avatar, avatar);
  hero.state.textContent = `${STATUS_LABELS[status]} auf Discord`;

  setImage(hero.art, shown.art);
  hero.icon.className = `live-icon ${shown.icon}`;
  hero.title.textContent = shown.title;
  const elapsed = shown.kind !== "spotify" && shown.start ? formatElapsed(shown.start) : "";
  hero.meta.textContent = [shown.detail, elapsed].filter(Boolean).join(" · ");

  const hasProgress = shown.kind === "spotify" && shown.start && shown.end > shown.start;
  hero.progress.hidden = !hasProgress;
  if (hasProgress) {
    const played = Math.min(Date.now() - shown.start, shown.end - shown.start);
    hero.progressFill.style.setProperty("--progress", `${((played / (shown.end - shown.start)) * 100).toFixed(2)}%`);
    hero.progressTime.textContent = `${formatTrackTime(played)} / ${formatTrackTime(shown.end - shown.start)}`;
  }

  renderMore(activities.slice(1));
}

/* ---------- Tab-Titel und Favicon ---------- */

function tabTitle() {
  const { status, activity } = presence;
  if (activity?.kind === "spotify") return `🎵 Max hört ${activity.name}`;
  if (activity?.kind === "game") return `🎮 Max spielt ${activity.name}`;
  if (activity?.kind === "coding") return `💻 Max codet in ${activity.name}`;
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
  dialog.render(presence);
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
  dialog = { render() {}, open() {} };
  contactPill?.pill.remove();
}

/* ---------- Verbindung ---------- */

async function fetchPresence() {
  if (document.hidden) return "skipped";
  try {
    const response = await workerFetch("/api/presence");
    const json = await response.json();
    if (!json.success) return "unmonitored";
    update(json.data);
    return "ok";
  } catch {
    return "error";
  }
}

export async function initDiscordPresence() {
  if (!workerUrl || !select("#hero-live")) return;

  dialog = createPresenceDialog({ statusLabels: STATUS_LABELS, idleActivity: IDLE_ACTIVITY, formatElapsed, formatTrackTime });
  hero = buildHero();
  contactPill = buildContactPill();

  const result = await fetchPresence();
  if (result === "unmonitored") {
    removeAll();
    return;
  }

  setInterval(fetchPresence, POLL_MS);
  document.addEventListener("visibilitychange", () => {
    updateTitle();
    fetchPresence();
  });

  // Spielzeit und Spotify-Fortschritt laufen auch ohne neue Daten weiter.
  setInterval(() => !document.hidden && render(), TICK_MS);
}
