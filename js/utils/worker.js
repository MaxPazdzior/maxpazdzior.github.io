import { accounts } from "../data/profile.js";

// Alle Live-Daten (Discord-Status, Spotify-Cover, Wetter, Server-Zahlen, Gästebuch) laufen über den
// eigenen Cloudflare Worker aus worker/. So landen die IP-Adressen der Besucher bei keinem fremden Dienst.
// Ist accounts.workerUrl leer, sind die Live-Funktionen aus.
// Lokal testen: "npm run dev" in worker/ und die Seite mit ?worker=http://localhost:8787 öffnen.
function resolveWorkerUrl() {
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const override = new URLSearchParams(location.search).get("worker") || "";
  if (isLocal && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(override)) return override;
  return (accounts.workerUrl || "").replace(/\/+$/, "");
}

export const workerUrl = resolveWorkerUrl();

export function workerFetch(path, options) {
  return fetch(workerUrl + path, options);
}

/** Bild von Discord oder Spotify über den Worker laden statt direkt. */
export function proxiedImage(url) {
  return url && workerUrl ? `${workerUrl}/api/img?u=${encodeURIComponent(url)}` : null;
}
