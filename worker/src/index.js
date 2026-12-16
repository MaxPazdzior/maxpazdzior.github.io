// Backend für maxpazdzior.github.io als Cloudflare Worker.
//
// Gästebuch und Besucherzähler:
//   POST   /api/visit               zählt einen Seitenaufruf, Antwort: { visitor, total }
//   GET    /api/guestbook           Gesamtzahl und freigegebene Nachrichten: { total, messages }
//   POST   /api/messages            neue Nachricht { name?, text }, wartet auf Freigabe
//   GET    /api/admin/messages      offene Nachrichten (nur mit Passwort)
//   POST   /api/admin/messages/:id  Nachricht freigeben (nur mit Passwort)
//   DELETE /api/admin/messages/:id  Nachricht löschen (nur mit Passwort)
//
// Weiterleitung von Live-Daten, damit die IP-Adressen der Besucher bei keinem fremden Dienst landen:
//   GET    /api/presence            Discord-Status von Lanyard
//   GET    /api/weather             Wetter in Gelsenkirchen von Open-Meteo
//   GET    /api/weather/hamburg     Wetter in Hamburg von Open-Meteo
//   GET    /api/discord-server      Mitglieder und Online-Zahl des Discord-Servers
//   GET    /api/img?u=<url>         Bilder von Discord und Spotify
//
// Secrets: ADMIN_PASSWORD ("Authorization: Bearer <passwort>") und IP_SALT (für die gehashten IPs).

const MAX_NAME = 32;
const MIN_TEXT = 2;
const MAX_TEXT = 500;
const MESSAGES_SHOWN = 50;
const HOUR_MS = 60 * 60 * 1000;
const MESSAGE_LIMIT = 3;
const VISIT_LIMIT = 30;
const MAX_PENDING = 30;

const IMAGE_HOSTS = ["cdn.discordapp.com", "media.discordapp.net", "i.scdn.co"];
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    try {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

      if (request.method === "GET") {
        if (url.pathname === "/api/guestbook") return json(await readGuestbook(env), 200, cors);
        if (url.pathname === "/api/presence") return json(await readPresence(env), 200, cors);
        if (url.pathname === "/api/weather") return json(await readWeather(env.WEATHER_LATITUDE, env.WEATHER_LONGITUDE), 200, cors);
        if (url.pathname === "/api/weather/hamburg") {
          return json(await readWeather(env.WEATHER_HAMBURG_LATITUDE, env.WEATHER_HAMBURG_LONGITUDE), 200, cors);
        }
        if (url.pathname === "/api/discord-server") return json(await readDiscordServer(env), 200, cors);
        if (url.pathname === "/api/img") return await proxyImage(url.searchParams.get("u"));
      }

      if (!cors["Access-Control-Allow-Origin"]) return json({ error: "Nicht erlaubt" }, 403, cors);
      if (url.pathname === "/api/visit" && request.method === "POST") return json(await countVisit(request, env), 200, cors);
      if (url.pathname === "/api/messages" && request.method === "POST") return await submitMessage(request, env, ctx, cors);

      const admin = /^\/api\/admin\/messages(?:\/(\d+))?$/.exec(url.pathname);
      if (admin) {
        if (!(await isAdmin(request, env))) return json({ error: "Falsches Passwort" }, 401, cors);
        return await handleAdmin(request.method, Number(admin[1]), env, cors);
      }
      return json({ error: "Nicht gefunden" }, 404, cors);
    } catch (error) {
      console.error(error);
      return json({ error: "Da ist etwas schiefgelaufen" }, 502, cors);
    }
  },
};

/* ---------- Hilfsfunktionen ---------- */

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((entry) => entry.trim());
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

/** Steuerzeichen raus, Leerzeichen zusammenfassen, höchstens zwei Leerzeilen am Stück. */
function cleanText(value, multiline) {
  let text = String(value ?? "").normalize("NFC");
  text = multiline
    ? text.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n")
    : text.replace(/\s+/g, " ");
  return text.replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, "").trim();
}

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** IP-Adresse nur gesalzen und gehasht speichern. Ohne das geheime Salz lässt sich die IP nicht zurückrechnen. */
async function hashIp(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unbekannt";
  const digest = await sha256(`${env.IP_SALT || "bitte-npm-run-setup-ausfuehren"}:${ip}`);
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function isAdmin(request, env) {
  const given = (request.headers.get("Authorization") || "").replace(/^Bearer /, "");
  if (!env.ADMIN_PASSWORD || !given) return false;
  // Über die Hashes vergleichen, damit die Laufzeit nichts über das Passwort verrät.
  const [a, b] = await Promise.all([sha256(given), sha256(env.ADMIN_PASSWORD)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/* ---------- Live-Daten weiterleiten ---------- */

// Kurzer Zwischenspeicher, damit nicht jeder Besucher eine eigene Anfrage an Lanyard und Co. auslöst.
const memory = new Map();

// Fehler werden ebenfalls kurz gemerkt, damit ein gedrosselter Dienst (z. B. Discord mit 429) nicht weiter angefragt wird.
async function cachedJson(url, ttlMs, failTtlMs = 30_000) {
  const hit = memory.get(url);
  if (hit && hit.expires > Date.now()) {
    if (hit.error) throw hit.error;
    return hit.data;
  }
  try {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok && response.status !== 404) throw new Error(`${url}: ${response.status}`);
    const data = await response.json();
    memory.set(url, { data, expires: Date.now() + ttlMs });
    return data;
  } catch (error) {
    memory.set(url, { error, expires: Date.now() + failTtlMs });
    throw error;
  }
}

function readPresence(env) {
  return cachedJson(`https://api.lanyard.rest/v1/users/${encodeURIComponent(env.DISCORD_USER_ID)}`, 5_000);
}

function readWeather(latitude, longitude) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude,
    longitude,
    current: "temperature_2m,weather_code,is_day",
    // Sonnenauf- und -untergang für die Dämmerung im animierten Wetter-Hintergrund
    daily: "sunrise,sunset",
    forecast_days: "1",
    timeformat: "unixtime",
    timezone: "Europe/Berlin",
  });
  return cachedJson(url.toString(), 10 * 60_000);
}

async function readDiscordServer(env) {
  // Discord drosselt Anfragen von Cloudflare-Servern manchmal (429). Dann einfach keine Zahlen, die Website blendet sie aus.
  const data = await cachedJson(
    `https://discord.com/api/v10/invites/${encodeURIComponent(env.DISCORD_INVITE)}?with_counts=true`,
    5 * 60_000,
    5 * 60_000,
  ).catch(() => null);
  if (!data) return {};
  // Nur die Zahlen weitergeben, nicht die übrigen Angaben aus der Einladung.
  return {
    guild: { name: data.guild?.name || "" },
    approximate_member_count: data.approximate_member_count,
    approximate_presence_count: data.approximate_presence_count,
  };
}

async function proxyImage(raw) {
  let target;
  try {
    target = new URL(raw || "");
  } catch {
    return new Response("Ungültige Adresse", { status: 400 });
  }
  if (target.protocol !== "https:" || !IMAGE_HOSTS.includes(target.hostname)) {
    return new Response("Nicht erlaubt", { status: 403 });
  }

  const upstream = await fetch(target, { cf: { cacheEverything: true, cacheTtl: 86_400 } });
  const type = (upstream.headers.get("Content-Type") || "").split(";")[0].trim();
  const size = Number(upstream.headers.get("Content-Length") || 0);
  if (!upstream.ok || !IMAGE_TYPES.includes(type) || size > MAX_IMAGE_BYTES) {
    return new Response("Kein Bild", { status: 404 });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
}

/* ---------- Besucherzähler und Gästebuch ---------- */

/** Jeder Aufruf zählt, aber höchstens 30 pro Stunde und IP, damit niemand den Zähler hochtreiben kann. */
async function countVisit(request, env) {
  const now = Date.now();
  const ipHash = await hashIp(request, env);
  const [, recent] = await env.DB.batch([
    env.DB.prepare("DELETE FROM visit_log WHERE created_at < ?").bind(now - HOUR_MS),
    env.DB.prepare("SELECT COUNT(*) AS count FROM visit_log WHERE ip_hash = ?").bind(ipHash),
  ]);
  if (recent.results[0].count >= VISIT_LIMIT) {
    const row = await env.DB.prepare("SELECT value FROM counters WHERE name = 'visits'").first();
    return { visitor: row?.value ?? 0, total: row?.value ?? 0 };
  }
  const [, counter] = await env.DB.batch([
    env.DB.prepare("INSERT INTO visit_log (ip_hash, created_at) VALUES (?, ?)").bind(ipHash, now),
    env.DB.prepare(
      "INSERT INTO counters (name, value) VALUES ('visits', 1) ON CONFLICT(name) DO UPDATE SET value = value + 1 RETURNING value",
    ),
  ]);
  const value = counter.results[0].value;
  return { visitor: value, total: value };
}

function toMessage(row) {
  return { id: row.id, name: row.name || "", text: row.text, date: row.created_at };
}

async function readGuestbook(env) {
  const [counter, messages] = await env.DB.batch([
    env.DB.prepare("SELECT value FROM counters WHERE name = 'visits'"),
    env.DB.prepare(
      "SELECT id, name, text, created_at FROM messages WHERE status = 'approved' ORDER BY created_at DESC, id DESC LIMIT ?",
    ).bind(MESSAGES_SHOWN),
  ]);
  return {
    total: counter.results[0]?.value ?? 0,
    // Älteste zuerst, wie in einem Chat.
    messages: messages.results.reverse().map(toMessage),
  };
}

async function submitMessage(request, env, ctx, cors) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Ungültige Anfrage" }, 400, cors);
  }
  // Verstecktes Feld: Menschen sehen es nicht, Spam-Bots füllen es aus. So tun, als hätte es geklappt.
  if (body.website) return json({ ok: true }, 200, cors);

  const name = cleanText(body.name, false);
  const text = cleanText(body.text, true);
  if (name.length > MAX_NAME) return json({ error: `Der Name darf höchstens ${MAX_NAME} Zeichen haben` }, 400, cors);
  if (text.length < MIN_TEXT) return json({ error: "Die Nachricht ist zu kurz" }, 400, cors);
  if (text.length > MAX_TEXT) return json({ error: `Die Nachricht darf höchstens ${MAX_TEXT} Zeichen haben` }, 400, cors);

  const now = Date.now();
  const ipHash = await hashIp(request, env);
  const [, recent, pending] = await env.DB.batch([
    env.DB.prepare("DELETE FROM submissions WHERE created_at < ?").bind(now - HOUR_MS),
    env.DB.prepare("SELECT COUNT(*) AS count FROM submissions WHERE ip_hash = ?").bind(ipHash),
    env.DB.prepare("SELECT COUNT(*) AS count FROM messages WHERE status = 'pending'"),
  ]);
  if (recent.results[0].count >= MESSAGE_LIMIT) {
    return json({ error: "Du hast gerade schon ein paar Nachrichten geschickt, versuch es später nochmal" }, 429, cors);
  }
  if (pending.results[0].count >= MAX_PENDING) {
    return json({ error: "Gerade warten schon viele Nachrichten, versuch es später nochmal" }, 429, cors);
  }

  const [, inserted] = await env.DB.batch([
    env.DB.prepare("INSERT INTO submissions (ip_hash, created_at) VALUES (?, ?)").bind(ipHash, now),
    env.DB.prepare("INSERT INTO messages (name, text, created_at) VALUES (?, ?, ?) RETURNING id").bind(name || null, text, now),
  ]);
  const id = inserted.results[0].id;

  // Optional: Hinweis in einen Discord-Kanal über einen Webhook (Secret DISCORD_WEBHOOK_URL).
  // Achtung: Wer das einschaltet, muss es in der Datenschutzerklärung ergänzen.
  if (env.DISCORD_WEBHOOK_URL) {
    ctx.waitUntil(
      fetch(env.DISCORD_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `Neue Nachricht im Gästebuch von **${name || "Anonym"}**, wartet auf Freigabe:\n>>> ${text}`,
          allowed_mentions: { parse: [] },
        }),
      }).catch((error) => console.error(error)),
    );
  }

  return json({ ok: true, id }, 201, cors);
}

/* ---------- Freigabe (nur mit Passwort) ---------- */

async function handleAdmin(method, id, env, cors) {
  if (method === "GET" && !id) {
    const { results } = await env.DB.prepare(
      "SELECT id, name, text, created_at FROM messages WHERE status = 'pending' ORDER BY created_at, id",
    ).all();
    return json({ pending: results.map(toMessage) }, 200, cors);
  }
  if (method === "POST" && id) {
    const result = await env.DB.prepare("UPDATE messages SET status = 'approved', approved_at = ? WHERE id = ?")
      .bind(Date.now(), id)
      .run();
    return json({ ok: result.meta.changes > 0 }, result.meta.changes ? 200 : 404, cors);
  }
  // Löschen geht für offene und für schon freigegebene Nachrichten.
  if (method === "DELETE" && id) {
    const result = await env.DB.prepare("DELETE FROM messages WHERE id = ?").bind(id).run();
    return json({ ok: result.meta.changes > 0 }, result.meta.changes ? 200 : 404, cors);
  }
  return json({ error: "Nicht gefunden" }, 404, cors);
}
